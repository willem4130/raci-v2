/**
 * Export Router for RACI Matrix Pro
 * 
 * tRPC router for Excel export functionality with TypeScript type safety,
 * progress tracking, file management, and comprehensive error handling.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '../trpc-base';
import {
  ExportOptionsSchema,
  ExportRequestSchema,
  ExportMatrixData,
  ExportProgress,
  ExportResult,
  ExportQueueItem,
  ExportHistoryEntry,
  ExportError,
  ExportErrorType,
  SCEXColors,
} from '../../../types/export';
import {
  createExcelExporter,
  validateExportData,
  generateExportFilename,
  estimateFileSize,
} from '../../../lib/export/excel-exporter';
import { matrixRepository } from '../../db/repositories/matrix.repository';
import { assignmentRepository } from '../../db/repositories/assignment.repository';
import { v4 as uuidv4 } from 'uuid';

// ============================================================================
// In-Memory Storage (In production, use Redis/Database)
// ============================================================================

/** Export queue for tracking active exports */
const exportQueue = new Map<string, ExportQueueItem>();

/** Export results cache for download URLs */
const exportResults = new Map<string, ExportResult>();

/** Progress tracking for active exports */
const progressTracking = new Map<string, ExportProgress>();

/** Export history for user reference */
const exportHistory: ExportHistoryEntry[] = [];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Generate a unique export ID
 */
const generateExportId = (): string => {
  return `export_${Date.now()}_${uuidv4().slice(0, 8)}`;
};

/**
 * Create a mock download URL (in production, use cloud storage)
 */
const createDownloadUrl = (exportId: string, fileName: string): string => {
  return `/api/exports/download/${exportId}/${encodeURIComponent(fileName)}`;
};

/**
 * Progress callback handler for export tracking
 */
const createProgressCallback = (exportId: string) => {
  return (progress: ExportProgress) => {
    progressTracking.set(exportId, progress);
    
    // Update queue item status
    const queueItem = exportQueue.get(exportId);
    if (queueItem) {
      queueItem.progress = progress;
      queueItem.status = progress.status;
      if (progress.status === 'completed') {
        queueItem.completedAt = new Date();
      }
    }
  };
};

/**
 * Transform database data to export format
 */
const transformToExportData = async (matrixId: string): Promise<ExportMatrixData> => {
  try {
    // Get full matrix data
    const matrixData = await matrixRepository.getFullMatrix(matrixId);
    
    // Transform project data
    const matrixWithProject = matrixData as any;
    const project = {
      id: matrixId,
      name: matrixWithProject.project?.name || 'Unnamed Project',
      description: matrixWithProject.project?.description || undefined,
      status: (matrixWithProject.project?.status as any) || 'active',
      startDate: matrixWithProject.project?.startDate || undefined,
      endDate: matrixWithProject.project?.endDate || undefined,
      organizationId: matrixWithProject.project?.organizationId || undefined,
      createdAt: matrixWithProject.project?.createdAt || new Date(),
      updatedAt: matrixWithProject.project?.updatedAt || new Date(),
      totalTasks: matrixData.tasks.length,
      totalStakeholders: matrixData.stakeholders.length,
      totalAssignments: matrixData.assignments.length,
      completionPercentage: calculateCompletionPercentage(matrixData.tasks),
      lastValidated: undefined,
    };

    // Transform tasks
    const tasks = matrixData.tasks.map(task => {
      const taskAny = task as any;
      return {
        id: task.id,
        name: task.name,
        description: task.description || undefined,
        category: task.category || undefined,
        priority: (task.priority as any) || 'medium',
        status: (task.status as any) || 'not_started',
        estimatedHours: taskAny.estimatedHours || undefined,
        actualHours: taskAny.actualHours || undefined,
        startDate: taskAny.startDate || undefined,
        endDate: taskAny.endDate || undefined,
        dueDate: taskAny.dueDate || undefined,
        order: task.order || 0,
        tags: taskAny.tags || [],
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      };
    });

    // Transform stakeholders
    const stakeholders = matrixData.stakeholders.map(stakeholder => ({
      id: stakeholder.id,
      name: stakeholder.name,
      email: stakeholder.email || undefined,
      role: stakeholder.role || 'other',
      department: stakeholder.department || undefined,
      color: stakeholder.color || undefined,
      isActive: stakeholder.isActive ?? true,
      workloadScore: undefined, // Will be calculated if needed
      totalAssignments: undefined,
      createdAt: stakeholder.createdAt,
      updatedAt: stakeholder.updatedAt,
    }));

    // Transform assignments
    const assignments = matrixData.assignments.map(assignment => {
      const assignmentAny = assignment as any;
      return {
        id: assignment.id,
        taskId: assignment.taskId,
        stakeholderId: assignment.stakeholderId,
        role: assignment.role as 'R' | 'A' | 'C' | 'I',
        notes: assignmentAny.notes || undefined,
        confidence: assignmentAny.confidence || undefined,
        createdAt: assignment.createdAt,
        updatedAt: assignment.updatedAt,
      };
    });

    // Get validation results if available
    const validationResults = await matrixRepository.validateAccountabilityRules(matrixId);
    const transformedValidation = validationResults ? {
      isValid: validationResults.isValid,
      totalIssues: validationResults.violations.length,
      errorCount: validationResults.violations.length,
      warningCount: 0,
      issues: validationResults.violations.map(violation => ({
        id: violation.taskId,
        type: 'error' as const,
        message: violation.issue,
        taskId: violation.taskId,
        stakeholderId: undefined,
      })),
      lastValidated: new Date(),
    } : undefined;

    // Calculate workload analysis
    const workloadAnalysis = await Promise.all(
      stakeholders.map(async stakeholder => {
        const workload = await assignmentRepository.getStakeholderWorkload(stakeholder.id);
        const workloadAny = workload as any;
        return {
          stakeholderId: stakeholder.id,
          stakeholderName: stakeholder.name,
          totalTasks: workloadAny?.totalTasks || 0,
          responsibleTasks: workloadAny?.responsibleTasks || 0,
          accountableTasks: workloadAny?.accountableTasks || 0,
          consultedTasks: workloadAny?.consultedTasks || 0,
          informedTasks: workloadAny?.informedTasks || 0,
          workloadScore: workloadAny?.workloadScore || 0,
          isOverallocated: (workloadAny?.workloadScore || 0) > 15,
        };
      })
    );

    return {
      project,
      tasks,
      stakeholders,
      assignments,
      validationResults: transformedValidation,
      workloadAnalysis,
    };
  } catch (error) {
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to transform export data',
      cause: error,
    });
  }
};

/**
 * Calculate project completion percentage
 */
const calculateCompletionPercentage = (tasks: any[]): number => {
  if (tasks.length === 0) return 0;
  const completedTasks = tasks.filter(task => task.status === 'completed').length;
  return Math.round((completedTasks / tasks.length) * 100);
};

/**
 * Clean up expired exports (run periodically)
 */
const cleanupExpiredExports = (): void => {
  const now = new Date();
  for (const [exportId, result] of exportResults.entries()) {
    if (result.expiresAt < now) {
      exportResults.delete(exportId);
      exportQueue.delete(exportId);
      progressTracking.delete(exportId);
    }
  }
};

// ============================================================================
// Export Router
// ============================================================================

export const exportRouter = createTRPCRouter({
  /**
   * Start a new Excel export
   */
  exportMatrix: protectedProcedure
    .input(ExportRequestSchema)
    .mutation(async ({ input, ctx }): Promise<{ exportId: string; estimatedFileSize: number }> => {
      try {
        const exportId = generateExportId();
        
        // Validate matrix exists
        const matrixData = await transformToExportData(input.matrixId);
        if (!validateExportData(matrixData)) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Invalid matrix data for export',
          });
        }

        // Estimate file size
        const estimatedFileSize = estimateFileSize(matrixData);

        // Create queue item
        const queueItem: ExportQueueItem = {
          exportId,
          matrixId: input.matrixId,
          options: input.options,
          requestedBy: ctx.user.id,
          priority: input.priority,
          notifyOnComplete: input.notifyOnComplete,
          notificationEmail: input.notificationEmail,
          status: 'pending',
          createdAt: new Date(),
          progress: {
            exportId,
            status: 'pending',
            progress: 0,
            currentStep: 'Queued for processing',
            totalSteps: 0,
            startedAt: new Date(),
          },
        };

        exportQueue.set(exportId, queueItem);

        // Start export process asynchronously
        setImmediate(async () => {
          try {
            queueItem.status = 'processing';
            queueItem.startedAt = new Date();

            const progressCallback = createProgressCallback(exportId);
            const exporter = createExcelExporter(exportId, progressCallback);
            
            const buffer = await exporter.exportMatrix(matrixData, input.options);
            const fileName = generateExportFilename(matrixData.project.name, input.options);
            const downloadUrl = createDownloadUrl(exportId, fileName);

            // Create result
            const result: ExportResult = {
              exportId,
              status: 'completed',
              fileSize: buffer.length,
              downloadUrl,
              fileName,
              format: input.options.format || 'xlsx',
              options: input.options,
              createdAt: new Date(),
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
              processingTime: Date.now() - queueItem.startedAt!.getTime(),
            };

            exportResults.set(exportId, result);
            queueItem.result = result;
            queueItem.status = 'completed';

            // Add to history
            exportHistory.unshift({
              exportId,
              matrixId: input.matrixId,
              fileName,
              format: input.options.format || 'xlsx',
              fileSize: buffer.length,
              status: 'completed',
              requestedBy: ctx.user.id,
              createdAt: new Date(),
              downloadCount: 0,
              expiresAt: result.expiresAt,
            });

            // Store buffer for download (in production, upload to cloud storage)
            // For now, we'll store it in memory or file system
            
          } catch (error) {
            queueItem.status = 'failed';
            queueItem.progress = {
              ...queueItem.progress,
              status: 'failed',
              error: error instanceof Error ? error.message : 'Unknown error',
            };
          }
        });

        return { exportId, estimatedFileSize };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to start export',
          cause: error,
        });
      }
    }),

  /**
   * Get export progress
   */
  getExportProgress: protectedProcedure
    .input(z.object({ exportId: z.string() }))
    .query(async ({ input, ctx }): Promise<ExportProgress> => {
      const progress = progressTracking.get(input.exportId);
      if (!progress) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Export not found',
        });
      }
      return progress;
    }),

  /**
   * Get export result
   */
  getExportResult: protectedProcedure
    .input(z.object({ exportId: z.string() }))
    .query(async ({ input, ctx }): Promise<ExportResult> => {
      const result = exportResults.get(input.exportId);
      if (!result) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Export result not found or expired',
        });
      }
      return result;
    }),

  /**
   * Get export history for user
   */
  getExportHistory: protectedProcedure
    .input(z.object({
      matrixId: z.string().uuid().optional(),
      limit: z.number().int().positive().max(100).default(20),
      offset: z.number().int().nonnegative().default(0),
    }))
    .query(async ({ input, ctx }): Promise<{
      items: ExportHistoryEntry[];
      total: number;
      hasMore: boolean;
    }> => {
      // Filter by matrix ID if provided
      let filteredHistory = exportHistory.filter(entry => 
        entry.requestedBy === ctx.user.id &&
        (!input.matrixId || entry.matrixId === input.matrixId)
      );

      const total = filteredHistory.length;
      const items = filteredHistory.slice(input.offset, input.offset + input.limit);
      const hasMore = input.offset + input.limit < total;

      return { items, total, hasMore };
    }),

  /**
   * Cancel an active export
   */
  cancelExport: protectedProcedure
    .input(z.object({ exportId: z.string() }))
    .mutation(async ({ input, ctx }): Promise<{ success: boolean }> => {
      const queueItem = exportQueue.get(input.exportId);
      if (!queueItem) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Export not found',
        });
      }

      if (queueItem.requestedBy !== ctx.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot cancel export requested by another user',
        });
      }

      if (queueItem.status === 'completed' || queueItem.status === 'failed') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Cannot cancel completed or failed export',
        });
      }

      queueItem.status = 'failed';
      queueItem.progress = {
        ...queueItem.progress,
        status: 'failed',
        error: 'Cancelled by user',
      };

      return { success: true };
    }),

  /**
   * Get available export templates
   */
  getExportTemplates: protectedProcedure
    .query(async ({ ctx }) => {
      return {
        templates: [
          {
            id: 'standard',
            name: 'Standard Export',
            description: 'Complete RACI matrix with all data',
            options: {
              format: 'xlsx' as const,
              includeMetadata: true,
              includeValidation: true,
              includeWorkload: true,
              useBrandColors: true,
              enableFilters: true,
              autoFitColumns: true,
              freezeHeaders: true,
              includeCharts: false,
            },
          },
          {
            id: 'minimal',
            name: 'Minimal Export',
            description: 'Just the RACI matrix without extras',
            options: {
              format: 'xlsx' as const,
              includeMetadata: false,
              includeValidation: false,
              includeWorkload: false,
              useBrandColors: true,
              enableFilters: true,
              autoFitColumns: true,
              freezeHeaders: true,
              includeCharts: false,
            },
          },
          {
            id: 'comprehensive',
            name: 'Comprehensive Analysis',
            description: 'Full export with charts and detailed analysis',
            options: {
              format: 'xlsx' as const,
              includeMetadata: true,
              includeValidation: true,
              includeWorkload: true,
              useBrandColors: true,
              enableFilters: true,
              autoFitColumns: true,
              freezeHeaders: true,
              includeCharts: true,
            },
          },
        ],
      };
    }),

  /**
   * Get export queue status
   */
  getQueueStatus: protectedProcedure
    .query(async ({ ctx }) => {
      const userExports = Array.from(exportQueue.values())
        .filter(item => item.requestedBy === ctx.user.id)
        .map(item => ({
          exportId: item.exportId,
          matrixId: item.matrixId,
          status: item.status,
          progress: item.progress.progress,
          createdAt: item.createdAt,
        }));

      return {
        activeExports: userExports.filter(e => e.status === 'processing' || e.status === 'pending'),
        recentExports: userExports.slice(0, 10),
        totalInQueue: userExports.filter(e => e.status === 'pending').length,
      };
    }),

  /**
   * Delete export from history
   */
  deleteExport: protectedProcedure
    .input(z.object({ exportId: z.string() }))
    .mutation(async ({ input, ctx }): Promise<{ success: boolean }> => {
      const historyIndex = exportHistory.findIndex(entry => 
        entry.exportId === input.exportId && entry.requestedBy === ctx.user.id
      );

      if (historyIndex === -1) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Export not found in history',
        });
      }

      exportHistory.splice(historyIndex, 1);
      exportResults.delete(input.exportId);
      exportQueue.delete(input.exportId);
      progressTracking.delete(input.exportId);

      return { success: true };
    }),
});

// ============================================================================
// Cleanup Task
// ============================================================================

// Run cleanup every hour
setInterval(cleanupExpiredExports, 60 * 60 * 1000);

// Export types for use in other files
export type ExportRouter = typeof exportRouter;