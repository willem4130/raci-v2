/**
 * CSV Exporter for RACI Matrix Pro
 * 
 * High-performance CSV export engine with advanced formatting,
 * filtering, and customization options for RACI matrix data.
 */

import Papa from 'papaparse';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import type {
  CSVExportOptions,
  CSVExportResult,
  CSVOperationResult,
  CSVOperationStatus,
  ValidatedCSVExportOptions,
  CSVExportOptionsSchema,
} from '@/types/csv';
import type {
  Task,
  Stakeholder,
  RACIAssignment,
  Matrix,
  Project,
  RACIRole,
} from '@/lib/types/raci';

// ============================================================================
// Export Configuration
// ============================================================================

interface CSVExportConfig {
  /** Maximum number of records to export in single operation */
  maxRecords: number;
  /** Enable compression for large exports */
  enableCompression: boolean;
  /** Batch size for processing large datasets */
  batchSize: number;
  /** Memory limit for export operations (bytes) */
  memoryLimit: number;
  /** Temporary file cleanup settings */
  cleanup: {
    enabled: boolean;
    retentionHours: number;
  };
}

const DEFAULT_EXPORT_CONFIG: CSVExportConfig = {
  maxRecords: 50000,
  enableCompression: false,
  batchSize: 1000,
  memoryLimit: 100 * 1024 * 1024, // 100MB
  cleanup: {
    enabled: true,
    retentionHours: 24,
  },
};

// ============================================================================
// CSV Exporter Class
// ============================================================================

export class CSVExporter {
  private config: CSVExportConfig;
  private operationId: string;
  private exportStatus: CSVOperationStatus = 'pending';

  // Progress tracking
  private progressCallbacks: Array<(progress: CSVExportProgress) => void> = [];
  private currentProgress: CSVExportProgress = {
    operationId: '',
    status: 'pending',
    phase: 'preparing',
    progress: 0,
    recordsProcessed: 0,
    totalRecords: 0,
    startedAt: new Date(),
    processingSpeed: 0,
  };

  constructor(config?: Partial<CSVExportConfig>) {
    this.config = { ...DEFAULT_EXPORT_CONFIG, ...config };
    this.operationId = uuidv4();
    this.currentProgress.operationId = this.operationId;
  }

  /**
   * Export complete RACI matrix to CSV
   */
  async exportMatrix(
    matrix: Matrix,
    tasks: Task[],
    stakeholders: Stakeholder[],
    assignments: RACIAssignment[],
    options: CSVExportOptions
  ): Promise<CSVOperationResult<CSVExportResult>> {
    try {
      this.exportStatus = 'processing';
      this.updateProgress({ status: 'processing', phase: 'preparing' });

      // Validate export options
      const validatedOptions = this.validateExportOptions(options);
      if (!validatedOptions.success) {
        return {
          success: false,
          data: null,
          error: validatedOptions.error || 'Invalid export options',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      // Prepare data for export
      const preparedData = await this.prepareMatrixData(
        matrix,
        tasks,
        stakeholders,
        assignments,
        validatedOptions.data!
      );

      this.updateProgress({ 
        phase: 'formatting',
        totalRecords: preparedData.totalRecords,
        progress: 30,
      });

      // Format data according to options
      const formattedData = await this.formatDataForExport(
        preparedData.records,
        validatedOptions.data!
      );

      this.updateProgress({ phase: 'generating', progress: 60 });

      // Generate CSV content
      const csvContent = await this.generateCSVContent(
        formattedData,
        validatedOptions.data!
      );

      this.updateProgress({ phase: 'finalizing', progress: 90 });

      // Create export result
      const exportResult = await this.createExportResult(
        csvContent,
        matrix.name,
        validatedOptions.data!,
        preparedData.totalRecords
      );

      this.updateProgress({ status: 'completed', progress: 100 });
      this.exportStatus = 'completed';

      return {
        success: true,
        data: exportResult,
        error: null,
        warnings: [],
        metadata: this.createMetadata(preparedData.totalRecords, formattedData.length),
      };

    } catch (error) {
      this.exportStatus = 'failed';
      this.updateProgress({ status: 'failed' });

      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Export failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Export tasks only to CSV
   */
  async exportTasks(
    tasks: Task[],
    options: CSVExportOptions
  ): Promise<CSVOperationResult<CSVExportResult>> {
    try {
      this.exportStatus = 'processing';
      this.updateProgress({ 
        status: 'processing', 
        phase: 'preparing',
        totalRecords: tasks.length,
      });

      const validatedOptions = this.validateExportOptions(options);
      if (!validatedOptions.success) {
        return {
          success: false,
          data: null,
          error: validatedOptions.error || 'Invalid export options',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      // Filter and sort tasks
      const filteredTasks = this.filterTasks(tasks, validatedOptions.data!);
      const sortedTasks = this.sortRecords(filteredTasks, validatedOptions.data!.sorting);

      this.updateProgress({ phase: 'formatting', progress: 40 });

      // Convert to export format
      const exportData = sortedTasks.map(task => this.taskToExportRecord(task, validatedOptions.data!));

      this.updateProgress({ phase: 'generating', progress: 70 });

      // Generate CSV
      const csvContent = await this.generateCSVContent(exportData, validatedOptions.data!);

      const exportResult = await this.createExportResult(
        csvContent,
        'tasks',
        validatedOptions.data!,
        exportData.length
      );

      this.updateProgress({ status: 'completed', progress: 100 });
      this.exportStatus = 'completed';

      return {
        success: true,
        data: exportResult,
        error: null,
        warnings: [],
        metadata: this.createMetadata(tasks.length, exportData.length),
      };

    } catch (error) {
      this.exportStatus = 'failed';
      this.updateProgress({ status: 'failed' });

      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Export failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Export stakeholders only to CSV
   */
  async exportStakeholders(
    stakeholders: Stakeholder[],
    options: CSVExportOptions
  ): Promise<CSVOperationResult<CSVExportResult>> {
    try {
      this.exportStatus = 'processing';
      this.updateProgress({ 
        status: 'processing', 
        phase: 'preparing',
        totalRecords: stakeholders.length,
      });

      const validatedOptions = this.validateExportOptions(options);
      if (!validatedOptions.success) {
        return {
          success: false,
          data: null,
          error: validatedOptions.error || 'Invalid export options',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      // Filter and sort stakeholders
      const filteredStakeholders = this.filterStakeholders(stakeholders, validatedOptions.data!);
      const sortedStakeholders = this.sortRecords(filteredStakeholders, validatedOptions.data!.sorting);

      this.updateProgress({ phase: 'formatting', progress: 40 });

      // Convert to export format
      const exportData = sortedStakeholders.map(stakeholder => 
        this.stakeholderToExportRecord(stakeholder, validatedOptions.data!)
      );

      this.updateProgress({ phase: 'generating', progress: 70 });

      // Generate CSV
      const csvContent = await this.generateCSVContent(exportData, validatedOptions.data!);

      const exportResult = await this.createExportResult(
        csvContent,
        'stakeholders',
        validatedOptions.data!,
        exportData.length
      );

      this.updateProgress({ status: 'completed', progress: 100 });
      this.exportStatus = 'completed';

      return {
        success: true,
        data: exportResult,
        error: null,
        warnings: [],
        metadata: this.createMetadata(stakeholders.length, exportData.length),
      };

    } catch (error) {
      this.exportStatus = 'failed';
      this.updateProgress({ status: 'failed' });

      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Export failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Export RACI assignments to CSV
   */
  async exportAssignments(
    assignments: RACIAssignment[],
    tasks: Task[],
    stakeholders: Stakeholder[],
    options: CSVExportOptions
  ): Promise<CSVOperationResult<CSVExportResult>> {
    try {
      this.exportStatus = 'processing';
      this.updateProgress({ 
        status: 'processing', 
        phase: 'preparing',
        totalRecords: assignments.length,
      });

      const validatedOptions = this.validateExportOptions(options);
      if (!validatedOptions.success) {
        return {
          success: false,
          data: null,
          error: validatedOptions.error || 'Invalid export options',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      // Create lookup maps for efficient joins
      const taskMap = new Map(tasks.map(task => [task.id, task]));
      const stakeholderMap = new Map(stakeholders.map(stakeholder => [stakeholder.id, stakeholder]));

      this.updateProgress({ phase: 'formatting', progress: 30 });

      // Convert assignments to export format with joined data
      const exportData = assignments.map(assignment => 
        this.assignmentToExportRecord(assignment, taskMap, stakeholderMap, validatedOptions.data!)
      );

      // Filter and sort
      const filteredData = this.filterAssignments(exportData, validatedOptions.data!);
      const sortedData = this.sortRecords(filteredData, validatedOptions.data!.sorting);

      this.updateProgress({ phase: 'generating', progress: 70 });

      // Generate CSV
      const csvContent = await this.generateCSVContent(sortedData, validatedOptions.data!);

      const exportResult = await this.createExportResult(
        csvContent,
        'assignments',
        validatedOptions.data!,
        sortedData.length
      );

      this.updateProgress({ status: 'completed', progress: 100 });
      this.exportStatus = 'completed';

      return {
        success: true,
        data: exportResult,
        error: null,
        warnings: [],
        metadata: this.createMetadata(assignments.length, sortedData.length),
      };

    } catch (error) {
      this.exportStatus = 'failed';
      this.updateProgress({ status: 'failed' });

      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Export failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Generate CSV template for import
   */
  async generateTemplate(
    type: 'tasks' | 'stakeholders' | 'assignments' | 'full_matrix',
    includeExamples = true
  ): Promise<CSVOperationResult<string>> {
    try {
      const template = this.createTemplate(type, includeExamples);
      const csvContent = Papa.unparse(template.data, {
        header: true,
        delimiter: ',',
        quotes: false,
      });

      return {
        success: true,
        data: csvContent,
        error: null,
        warnings: [],
        metadata: this.createMetadata(template.data.length, template.data.length),
      };

    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Template generation failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Add progress callback
   */
  onProgress(callback: (progress: CSVExportProgress) => void): void {
    this.progressCallbacks.push(callback);
  }

  /**
   * Get current export status
   */
  getStatus(): CSVOperationStatus {
    return this.exportStatus;
  }

  /**
   * Get current progress
   */
  getProgress(): CSVExportProgress {
    return { ...this.currentProgress };
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private validateExportOptions(options: CSVExportOptions): CSVOperationResult<ValidatedCSVExportOptions> {
    try {
      // Basic validation using Zod schema would go here
      // For now, we'll do basic checks
      if (!options.delimiter) {
        return {
          success: false,
          data: null,
          error: 'Delimiter is required',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      return {
        success: true,
        data: options as ValidatedCSVExportOptions,
        error: null,
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };

    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Validation failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  private async prepareMatrixData(
    matrix: Matrix,
    tasks: Task[],
    stakeholders: Stakeholder[],
    assignments: RACIAssignment[],
    options: ValidatedCSVExportOptions
  ): Promise<{
    records: MatrixExportRecord[];
    totalRecords: number;
  }> {
    const records: MatrixExportRecord[] = [];

    // Create lookup maps
    const taskMap = new Map(tasks.map(task => [task.id, task]));
    const stakeholderMap = new Map(stakeholders.map(stakeholder => [stakeholder.id, stakeholder]));

    // Generate combined records for each assignment
    for (const assignment of assignments) {
      const task = taskMap.get(assignment.taskId);
      const stakeholder = stakeholderMap.get(assignment.stakeholderId);

      if (task && stakeholder) {
        records.push({
          // Matrix info
          matrix_id: matrix.id,
          matrix_name: matrix.name,
          matrix_description: matrix.description,
          
          // Task info
          task_id: task.id,
          task_name: task.name,
          task_description: task.description,
          task_category: task.category,
          task_priority: task.priority,
          task_status: task.status,
          task_estimated_hours: task.estimatedHours,
          task_actual_hours: task.actualHours,
          task_start_date: task.startDate,
          task_end_date: task.endDate,
          task_order: task.order,
          task_tags: Array.isArray(task.tags) ? task.tags.join(';') : '',
          
          // Stakeholder info
          stakeholder_id: stakeholder.id,
          stakeholder_name: stakeholder.name,
          stakeholder_email: stakeholder.email,
          stakeholder_role: stakeholder.role,
          stakeholder_department: stakeholder.department,
          stakeholder_is_external: stakeholder.isExternal,
          stakeholder_organization: stakeholder.organization,
          stakeholder_color: stakeholder.color,
          
          // Assignment info
          assignment_id: assignment.id,
          assignment_role: assignment.role,
          assignment_notes: assignment.notes,
          assignment_confidence: assignment.confidence,
          
          // Audit info (if enabled)
          ...(options.includeAuditFields ? {
            task_created_at: task.createdAt,
            task_updated_at: task.updatedAt,
            task_created_by: task.createdBy,
            task_updated_by: task.updatedBy,
            stakeholder_created_at: stakeholder.createdAt,
            stakeholder_updated_at: stakeholder.updatedAt,
            stakeholder_created_by: stakeholder.createdBy,
            stakeholder_updated_by: stakeholder.updatedBy,
            assignment_created_at: assignment.createdAt,
            assignment_updated_at: assignment.updatedAt,
            assignment_created_by: assignment.createdBy,
            assignment_updated_by: assignment.updatedBy,
          } : {}),
        });
      }

      // Update progress
      if (records.length % this.config.batchSize === 0) {
        this.updateProgress({
          recordsProcessed: records.length,
          progress: Math.min(25, (records.length / assignments.length) * 25),
        });
      }
    }

    return {
      records,
      totalRecords: records.length,
    };
  }

  private async formatDataForExport(
    records: any[],
    options: ValidatedCSVExportOptions
  ): Promise<Record<string, any>[]> {
    const formattedRecords: Record<string, any>[] = [];

    for (const record of records) {
      const formattedRecord: Record<string, any> = {};

      // Apply field selection
      const fieldsToInclude = this.getFieldsToInclude(Object.keys(record), options);

      for (const field of fieldsToInclude) {
        let value = record[field];

        // Format dates
        if (value instanceof Date) {
          value = format(value, options.dateFormat);
        }

        // Handle null/undefined values
        if (value === null || value === undefined) {
          value = '';
        }

        // Format arrays
        if (Array.isArray(value)) {
          value = value.join(';');
        }

        // Format booleans
        if (typeof value === 'boolean') {
          value = value ? 'true' : 'false';
        }

        formattedRecord[field] = value;
      }

      formattedRecords.push(formattedRecord);
    }

    return formattedRecords;
  }

  private async generateCSVContent(
    data: Record<string, any>[],
    options: ValidatedCSVExportOptions
  ): Promise<string> {
    const papaConfig: Papa.UnparseConfig = {
      header: options.includeHeaders,
      delimiter: options.delimiter,
      newline: options.lineEnding,
      quotes: this.getQuoteConfig(options.quoteStyle),
    };

    return Papa.unparse(data, papaConfig);
  }

  private async createExportResult(
    csvContent: string,
    baseName: string,
    options: ValidatedCSVExportOptions,
    recordCount: number
  ): Promise<CSVExportResult> {
    const fileName = `${baseName}_${format(new Date(), 'yyyyMMdd_HHmmss')}.csv`;
    const fileSize = new Blob([csvContent]).size;

    return {
      operationId: this.operationId,
      status: 'completed',
      csvContent,
      file: {
        name: fileName,
        size: fileSize,
        // downloadUrl would be generated by the API layer
        // expiresAt would be set by the API layer
      },
      statistics: {
        totalRecords: recordCount,
        exportedRecords: recordCount,
        skippedRecords: 0,
        processingTime: Date.now() - this.currentProgress.startedAt.getTime(),
      },
    };
  }

  private filterTasks(tasks: Task[], options: ValidatedCSVExportOptions): Task[] {
    let filtered = [...tasks];

    // Apply status filter
    if (options.filters.statusFilter && options.filters.statusFilter.length > 0) {
      filtered = filtered.filter(task => options.filters.statusFilter!.includes(task.status));
    }

    // Apply priority filter
    if (options.filters.priorityFilter && options.filters.priorityFilter.length > 0) {
      filtered = filtered.filter(task => options.filters.priorityFilter!.includes(task.priority));
    }

    // Apply date range filter
    if (options.filters.dateRange) {
      const { start, end, field } = options.filters.dateRange;
      filtered = filtered.filter(task => {
        const dateValue = (task as any)[field];
        if (!dateValue) return false;
        const taskDate = new Date(dateValue);
        return taskDate >= start && taskDate <= end;
      });
    }

    // Apply custom filter (if needed in future, add to filter interface)
    // if (options.filters.customFilter) {
    //   filtered = filtered.filter(options.filters.customFilter);
    // }

    // Exclude soft-deleted if requested
    if (!options.includeSoftDeleted) {
      filtered = filtered.filter(task => !task.isDeleted);
    }

    return filtered;
  }

  private filterStakeholders(stakeholders: Stakeholder[], options: ValidatedCSVExportOptions): Stakeholder[] {
    let filtered = [...stakeholders];

    // Apply custom filter (if needed in future, add to filter interface)
    // if (options.filters.customFilter) {
    //   filtered = filtered.filter(options.filters.customFilter);
    // }

    // Exclude soft-deleted if requested
    if (!options.includeSoftDeleted) {
      filtered = filtered.filter(stakeholder => !stakeholder.isDeleted);
    }

    return filtered;
  }

  private filterAssignments(assignments: any[], options: ValidatedCSVExportOptions): any[] {
    let filtered = [...assignments];

    // Apply custom filter (if needed in future, add to filter interface)
    // if (options.filters.customFilter) {
    //   filtered = filtered.filter(options.filters.customFilter);
    // }

    return filtered;
  }

  private sortRecords<T>(records: T[], sortConfig: ValidatedCSVExportOptions['sorting']): T[] {
    if (!sortConfig || sortConfig.length === 0) {
      return records;
    }

    return records.sort((a, b) => {
      for (const sort of sortConfig) {
        const aValue = (a as any)[sort.field];
        const bValue = (b as any)[sort.field];

        let comparison = 0;
        if (aValue < bValue) comparison = -1;
        else if (aValue > bValue) comparison = 1;

        if (comparison !== 0) {
          return sort.direction === 'desc' ? -comparison : comparison;
        }
      }
      return 0;
    });
  }

  private taskToExportRecord(task: Task, options: ValidatedCSVExportOptions): Record<string, any> {
    const record: Record<string, any> = {
      id: task.id,
      name: task.name,
      description: task.description,
      category: task.category,
      priority: task.priority,
      status: task.status,
      estimated_hours: task.estimatedHours,
      actual_hours: task.actualHours,
      start_date: task.startDate,
      end_date: task.endDate,
      order: task.order,
      tags: Array.isArray(task.tags) ? task.tags.join(';') : '',
    };

    if (options.includeAuditFields) {
      record.created_at = task.createdAt;
      record.updated_at = task.updatedAt;
      record.created_by = task.createdBy;
      record.updated_by = task.updatedBy;
    }

    if (options.includeSoftDeleted) {
      record.deleted_at = task.deletedAt;
      record.is_deleted = task.isDeleted;
    }

    return record;
  }

  private stakeholderToExportRecord(stakeholder: Stakeholder, options: ValidatedCSVExportOptions): Record<string, any> {
    const record: Record<string, any> = {
      id: stakeholder.id,
      name: stakeholder.name,
      email: stakeholder.email,
      role: stakeholder.role,
      department: stakeholder.department,
      is_external: stakeholder.isExternal,
      organization: stakeholder.organization,
      notes: stakeholder.notes,
      color: stakeholder.color,
    };

    if (options.includeAuditFields) {
      record.created_at = stakeholder.createdAt;
      record.updated_at = stakeholder.updatedAt;
      record.created_by = stakeholder.createdBy;
      record.updated_by = stakeholder.updatedBy;
    }

    if (options.includeSoftDeleted) {
      record.deleted_at = stakeholder.deletedAt;
      record.is_deleted = stakeholder.isDeleted;
    }

    return record;
  }

  private assignmentToExportRecord(
    assignment: RACIAssignment,
    taskMap: Map<string, Task>,
    stakeholderMap: Map<string, Stakeholder>,
    options: ValidatedCSVExportOptions
  ): Record<string, any> {
    const task = taskMap.get(assignment.taskId);
    const stakeholder = stakeholderMap.get(assignment.stakeholderId);

    const record: Record<string, any> = {
      assignment_id: assignment.id,
      task_id: assignment.taskId,
      task_name: task?.name || '',
      stakeholder_id: assignment.stakeholderId,
      stakeholder_name: stakeholder?.name || '',
      stakeholder_email: stakeholder?.email || '',
      role: assignment.role,
      notes: assignment.notes,
      confidence: assignment.confidence,
    };

    if (options.includeAuditFields) {
      record.created_at = assignment.createdAt;
      record.updated_at = assignment.updatedAt;
      record.created_by = assignment.createdBy;
      record.updated_by = assignment.updatedBy;
    }

    return record;
  }

  private getFieldsToInclude(allFields: string[], options: ValidatedCSVExportOptions): string[] {
    if (options.fieldSelection.includeAll) {
      return allFields.filter(field => !options.fieldSelection.excludedFields.includes(field));
    } else {
      return options.fieldSelection.includedFields.filter(field => allFields.includes(field));
    }
  }

  private getQuoteConfig(style: ValidatedCSVExportOptions['quoteStyle']): boolean | boolean[] {
    switch (style) {
      case 'all':
        return true;
      case 'none':
        return false;
      case 'minimal':
      case 'non_numeric':
      default:
        return false; // Let Papa Parse handle automatic quoting
    }
  }

  private createTemplate(
    type: 'tasks' | 'stakeholders' | 'assignments' | 'full_matrix',
    includeExamples: boolean
  ): { data: Record<string, any>[] } {
    switch (type) {
      case 'tasks':
        return {
          data: includeExamples ? [
            {
              id: 'task-001',
              name: 'Define Requirements',
              description: 'Gather and document project requirements',
              category: 'planning',
              priority: 'high',
              status: 'not_started',
              estimated_hours: 40,
              start_date: '2024-01-15',
              end_date: '2024-01-30',
              tags: 'requirements;planning;documentation'
            }
          ] : [{}]
        };

      case 'stakeholders':
        return {
          data: includeExamples ? [
            {
              id: 'stakeholder-001',
              name: 'John Smith',
              email: 'john.smith@example.com',
              role: 'project_manager',
              department: 'engineering',
              is_external: false,
              organization: 'Internal',
            }
          ] : [{}]
        };

      case 'assignments':
        return {
          data: includeExamples ? [
            {
              task_name: 'Define Requirements',
              stakeholder_name: 'John Smith',
              role: 'A',
              notes: 'Overall accountable for requirements gathering',
              confidence: 5
            }
          ] : [{}]
        };

      case 'full_matrix':
        return {
          data: includeExamples ? [
            {
              task_id: 'task-001',
              task_name: 'Define Requirements',
              task_description: 'Gather and document project requirements',
              task_priority: 'high',
              task_status: 'not_started',
              stakeholder_id: 'stakeholder-001',
              stakeholder_name: 'John Smith',
              stakeholder_email: 'john.smith@example.com',
              stakeholder_role: 'project_manager',
              assignment_role: 'A',
              assignment_notes: 'Overall accountable'
            }
          ] : [{}]
        };

      default:
        return { data: [{}] };
    }
  }

  private updateProgress(updates: Partial<CSVExportProgress>): void {
    this.currentProgress = {
      ...this.currentProgress,
      ...updates,
      processingSpeed: this.calculateProcessingSpeed(),
    };

    // Notify all progress callbacks
    this.progressCallbacks.forEach(callback => callback(this.currentProgress));
  }

  private calculateProcessingSpeed(): number {
    const timeElapsed = (Date.now() - this.currentProgress.startedAt.getTime()) / 1000;
    return timeElapsed > 0 ? this.currentProgress.recordsProcessed / timeElapsed : 0;
  }

  private createMetadata(totalRecords: number, processedRecords: number) {
    return {
      operationId: this.operationId,
      timestamp: new Date(),
      processingTime: Date.now() - this.currentProgress.startedAt.getTime(),
      recordsProcessed: processedRecords,
    };
  }
}

// ============================================================================
// Type Definitions
// ============================================================================

interface CSVExportProgress {
  operationId: string;
  status: CSVOperationStatus;
  phase: 'preparing' | 'formatting' | 'generating' | 'finalizing';
  progress: number;
  recordsProcessed: number;
  totalRecords: number;
  startedAt: Date;
  processingSpeed: number;
}

interface MatrixExportRecord {
  // Matrix info
  matrix_id: string;
  matrix_name: string;
  matrix_description: string | null;
  
  // Task info
  task_id: string;
  task_name: string;
  task_description: string | null;
  task_category: string;
  task_priority: string;
  task_status: string;
  task_estimated_hours: number | null;
  task_actual_hours: number | null;
  task_start_date: Date | null;
  task_end_date: Date | null;
  task_order: number;
  task_tags: string;
  
  // Stakeholder info
  stakeholder_id: string;
  stakeholder_name: string;
  stakeholder_email: string | null;
  stakeholder_role: string;
  stakeholder_department: string;
  stakeholder_is_external: boolean;
  stakeholder_organization: string | null;
  stakeholder_color: string;
  
  // Assignment info
  assignment_id: string;
  assignment_role: RACIRole;
  assignment_notes: string | null;
  assignment_confidence: number;
  
  // Optional audit fields
  [key: string]: any;
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create CSV exporter with default configuration
 */
export function createCSVExporter(config?: Partial<CSVExportConfig>): CSVExporter {
  return new CSVExporter(config);
}

/**
 * Quick export of matrix to CSV
 */
export async function exportMatrixToCSV(
  matrix: Matrix,
  tasks: Task[],
  stakeholders: Stakeholder[],
  assignments: RACIAssignment[],
  options: CSVExportOptions
): Promise<CSVOperationResult<CSVExportResult>> {
  const exporter = createCSVExporter();
  return exporter.exportMatrix(matrix, tasks, stakeholders, assignments, options);
}

/**
 * Quick export of tasks to CSV
 */
export async function exportTasksToCSV(
  tasks: Task[],
  options: CSVExportOptions
): Promise<CSVOperationResult<CSVExportResult>> {
  const exporter = createCSVExporter();
  return exporter.exportTasks(tasks, options);
}

/**
 * Quick export of stakeholders to CSV
 */
export async function exportStakeholdersToCSV(
  stakeholders: Stakeholder[],
  options: CSVExportOptions
): Promise<CSVOperationResult<CSVExportResult>> {
  const exporter = createCSVExporter();
  return exporter.exportStakeholders(stakeholders, options);
}

/**
 * Quick export of assignments to CSV
 */
export async function exportAssignmentsToCSV(
  assignments: RACIAssignment[],
  tasks: Task[],
  stakeholders: Stakeholder[],
  options: CSVExportOptions
): Promise<CSVOperationResult<CSVExportResult>> {
  const exporter = createCSVExporter();
  return exporter.exportAssignments(assignments, tasks, stakeholders, options);
}