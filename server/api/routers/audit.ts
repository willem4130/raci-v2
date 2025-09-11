/**
 * Audit API Router for RACI Matrix Pro
 * 
 * Comprehensive audit trail API with advanced filtering, searching, and export capabilities.
 * Provides complete change history tracking with full type safety.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '../trpc-base';
import { PaginationParamsSchema } from '../../../lib/validation/schemas';
import { 
  AuditActionType, 
  AuditableEntityType,
  type AuditContext 
} from '../../middleware/audit';

// ============================================================================
// Audit API Schemas
// ============================================================================

/**
 * Audit log filter schema
 */
export const AuditFilterSchema = z.object({
  actions: z.array(z.enum(Object.values(AuditActionType) as [string, ...string[]])).optional(),
  entityTypes: z.array(z.enum(Object.values(AuditableEntityType) as [string, ...string[]])).optional(),
  entityIds: z.array(z.string()).optional(),
  userIds: z.array(z.string()).optional(),
  projectIds: z.array(z.string()).optional(),
  dateRange: z.object({
    start: z.date(),
    end: z.date(),
  }).refine(
    (data) => data.end >= data.start,
    { message: 'End date must be after start date' }
  ).optional(),
  search: z.string().min(1).max(200).optional(),
});

/**
 * Audit export options schema
 */
export const AuditExportOptionsSchema = z.object({
  format: z.enum(['csv', 'excel', 'json', 'pdf']),
  includeMetadata: z.boolean().default(true),
  includeChanges: z.boolean().default(true),
  filters: AuditFilterSchema.optional(),
  columns: z.array(z.enum([
    'timestamp',
    'action',
    'entityType',
    'entityId',
    'user',
    'project',
    'changes',
    'metadata',
  ])).optional(),
});

/**
 * Audit statistics schema
 */
export const AuditStatsSchema = z.object({
  period: z.enum(['day', 'week', 'month', 'quarter', 'year']).default('week'),
  projectId: z.string().uuid().optional(),
  entityType: z.enum(Object.values(AuditableEntityType) as [string, ...string[]]).optional(),
});

// ============================================================================
// Response Types
// ============================================================================

/**
 * Audit log entry response type
 */
export type AuditLogResponse = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  userId: string | null;
  projectId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  user?: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  project?: {
    id: string;
    name: string;
  } | null;
  changes?: Array<{
    field: string;
    oldValue: unknown;
    newValue: unknown;
    type: 'added' | 'modified' | 'removed';
  }>;
};

/**
 * Audit statistics response type
 */
export type AuditStatsResponse = {
  totalEntries: number;
  actionBreakdown: Record<string, number>;
  entityTypeBreakdown: Record<string, number>;
  userActivityBreakdown: Array<{
    userId: string;
    userName: string | null;
    activityCount: number;
  }>;
  timelineData: Array<{
    date: string;
    count: number;
    actions: Record<string, number>;
  }>;
  topModifiedEntities: Array<{
    entityType: string;
    entityId: string;
    entityName: string | null;
    changeCount: number;
  }>;
};

// ============================================================================
// Audit Router Implementation
// ============================================================================

export const auditRouter = createTRPCRouter({
  /**
   * List audit logs with filtering and pagination
   */
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        filters: AuditFilterSchema.optional(),
      })
    )
    .query(async ({ input, ctx }): Promise<{
      items: AuditLogResponse[];
      total: number;
      page: number;
      limit: number;
      hasNext: boolean;
      hasPrev: boolean;
    }> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      const { page, limit, sortBy, sortOrder, filters } = input;
      const skip = (page - 1) * limit;

      // Build where clause from filters
      const whereClause: any = {};

      if (filters?.actions?.length) {
        whereClause.action = {
          in: filters.actions,
        };
      }

      if (filters?.entityTypes?.length) {
        whereClause.entityType = {
          in: filters.entityTypes,
        };
      }

      if (filters?.entityIds?.length) {
        whereClause.entityId = {
          in: filters.entityIds,
        };
      }

      if (filters?.userIds?.length) {
        whereClause.userId = {
          in: filters.userIds,
        };
      }

      if (filters?.projectIds?.length) {
        whereClause.projectId = {
          in: filters.projectIds,
        };
      }

      if (filters?.dateRange) {
        whereClause.createdAt = {
          gte: filters.dateRange.start,
          lte: filters.dateRange.end,
        };
      }

      if (filters?.search) {
        whereClause.OR = [
          {
            action: {
              contains: filters.search,
              mode: 'insensitive',
            },
          },
          {
            entityType: {
              contains: filters.search,
              mode: 'insensitive',
            },
          },
          {
            entityId: {
              contains: filters.search,
              mode: 'insensitive',
            },
          },
        ];
      }

      // Execute queries in parallel
      const [auditLogs, total] = await Promise.all([
        ctx.db.auditLog.findMany({
          where: whereClause,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            project: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            [sortBy]: sortOrder,
          },
          skip,
          take: limit,
        }),
        ctx.db.auditLog.count({
          where: whereClause,
        }),
      ]);

      // Process and format response
      const items: AuditLogResponse[] = auditLogs.map(log => ({
        ...log,
        oldValues: log.oldValues as Record<string, unknown> | null,
        newValues: log.newValues as Record<string, unknown> | null,
        metadata: log.metadata as Record<string, unknown> | null,
        changes: (log.metadata as any)?.changes || [],
      }));

      return {
        items,
        total,
        page,
        limit,
        hasNext: skip + limit < total,
        hasPrev: page > 1,
      };
    }),

  /**
   * Get a specific audit log entry by ID
   */
  get: protectedProcedure
    .input(z.object({
      id: z.string().cuid(),
    }))
    .query(async ({ input, ctx }): Promise<AuditLogResponse> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      const auditLog = await ctx.db.auditLog.findUnique({
        where: { id: input.id },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      if (!auditLog) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Audit log entry not found',
        });
      }

      return {
        ...auditLog,
        oldValues: auditLog.oldValues as Record<string, unknown> | null,
        newValues: auditLog.newValues as Record<string, unknown> | null,
        metadata: auditLog.metadata as Record<string, unknown> | null,
        changes: (auditLog.metadata as any)?.changes || [],
      };
    }),

  /**
   * Get audit logs for a specific entity
   */
  getEntityHistory: protectedProcedure
    .input(z.object({
      entityType: z.enum(Object.values(AuditableEntityType) as [string, ...string[]]),
      entityId: z.string(),
      limit: z.number().int().min(1).max(100).default(50),
    }))
    .query(async ({ input, ctx }): Promise<AuditLogResponse[]> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      const auditLogs = await ctx.db.auditLog.findMany({
        where: {
          entityType: input.entityType,
          entityId: input.entityId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: input.limit,
      });

      return auditLogs.map(log => ({
        ...log,
        oldValues: log.oldValues as Record<string, unknown> | null,
        newValues: log.newValues as Record<string, unknown> | null,
        metadata: log.metadata as Record<string, unknown> | null,
        changes: (log.metadata as any)?.changes || [],
      }));
    }),

  /**
   * Get audit statistics and analytics
   */
  getStats: protectedProcedure
    .input(AuditStatsSchema)
    .query(async ({ input, ctx }): Promise<AuditStatsResponse> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      const { period, projectId, entityType } = input;
      
      // Build base where clause
      const whereClause: any = {};
      if (projectId) {
        whereClause.projectId = projectId;
      }
      if (entityType) {
        whereClause.entityType = entityType;
      }

      // Calculate date range based on period
      const now = new Date();
      const startDate = new Date();
      
      switch (period) {
        case 'day':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 30);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 6);
          break;
        case 'quarter':
          startDate.setMonth(now.getMonth() - 12);
          break;
        case 'year':
          startDate.setFullYear(now.getFullYear() - 3);
          break;
      }

      whereClause.createdAt = {
        gte: startDate,
      };

      // Execute parallel queries for statistics
      const [
        totalEntries,
        actionStats,
        entityTypeStats,
        userActivityStats,
        timelineStats,
        topModifiedEntities,
      ] = await Promise.all([
        // Total entries count
        ctx.db.auditLog.count({ where: whereClause }),

        // Action breakdown
        ctx.db.auditLog.groupBy({
          by: ['action'],
          where: whereClause,
          _count: true,
        }),

        // Entity type breakdown
        ctx.db.auditLog.groupBy({
          by: ['entityType'],
          where: whereClause,
          _count: true,
        }),

        // User activity breakdown
        ctx.db.auditLog.groupBy({
          by: ['userId'],
          where: whereClause,
          _count: true,
          orderBy: {
            _count: {
              userId: 'desc',
            },
          },
          take: 10,
        }),

        // Timeline data
        ctx.db.$queryRaw`
          SELECT 
            DATE_TRUNC(${period}, "createdAt") as date,
            COUNT(*) as count,
            action,
            COUNT(*) FILTER (WHERE action = 'CREATE') as creates,
            COUNT(*) FILTER (WHERE action = 'UPDATE') as updates,
            COUNT(*) FILTER (WHERE action = 'DELETE') as deletes
          FROM "audit_logs" 
          WHERE "createdAt" >= ${startDate}
          ${projectId ? `AND "projectId" = ${projectId}` : ''}
          ${entityType ? `AND "entityType" = ${entityType}` : ''}
          GROUP BY DATE_TRUNC(${period}, "createdAt"), action
          ORDER BY date DESC
          LIMIT 50
        `,

        // Top modified entities
        ctx.db.auditLog.groupBy({
          by: ['entityType', 'entityId'],
          where: whereClause,
          _count: true,
          orderBy: {
            _count: {
              entityId: 'desc',
            },
          },
          take: 20,
        }),
      ]);

      // Format user activity with user details
      const userDetails = await ctx.db.user.findMany({
        where: {
          id: {
            in: userActivityStats
              .map(stat => stat.userId)
              .filter(Boolean) as string[],
          },
        },
        select: {
          id: true,
          name: true,
        },
      });

      const userDetailMap = new Map(userDetails.map(user => [user.id, user]));

      return {
        totalEntries,
        actionBreakdown: actionStats.reduce((acc, stat) => {
          acc[stat.action] = stat._count;
          return acc;
        }, {} as Record<string, number>),
        entityTypeBreakdown: entityTypeStats.reduce((acc, stat) => {
          acc[stat.entityType] = stat._count;
          return acc;
        }, {} as Record<string, number>),
        userActivityBreakdown: userActivityStats.map(stat => ({
          userId: stat.userId || 'system',
          userName: stat.userId ? userDetailMap.get(stat.userId)?.name || null : 'System',
          activityCount: stat._count,
        })),
        timelineData: (timelineStats as any[]).map(stat => ({
          date: stat.date.toISOString().split('T')[0],
          count: Number(stat.count),
          actions: {
            CREATE: Number(stat.creates) || 0,
            UPDATE: Number(stat.updates) || 0,
            DELETE: Number(stat.deletes) || 0,
          },
        })),
        topModifiedEntities: topModifiedEntities.map(stat => ({
          entityType: stat.entityType,
          entityId: stat.entityId,
          entityName: null, // TODO: Fetch actual entity names
          changeCount: stat._count,
        })),
      };
    }),

  /**
   * Export audit logs
   */
  export: protectedProcedure
    .input(AuditExportOptionsSchema)
    .mutation(async ({ input, ctx }): Promise<{
      downloadUrl: string;
      filename: string;
      expiresAt: Date;
    }> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      // Build where clause from filters
      const whereClause: any = {};
      
      if (input.filters) {
        const { filters } = input;
        
        if (filters.actions?.length) {
          whereClause.action = { in: filters.actions };
        }
        
        if (filters.entityTypes?.length) {
          whereClause.entityType = { in: filters.entityTypes };
        }
        
        if (filters.entityIds?.length) {
          whereClause.entityId = { in: filters.entityIds };
        }
        
        if (filters.userIds?.length) {
          whereClause.userId = { in: filters.userIds };
        }
        
        if (filters.projectIds?.length) {
          whereClause.projectId = { in: filters.projectIds };
        }
        
        if (filters.dateRange) {
          whereClause.createdAt = {
            gte: filters.dateRange.start,
            lte: filters.dateRange.end,
          };
        }
      }

      // Fetch audit logs for export
      const auditLogs = await ctx.db.auditLog.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        take: 10000, // Limit exports to prevent memory issues
      });

      // Generate export file based on format
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `audit-export-${timestamp}.${input.format}`;
      
      // For now, create a simple CSV/JSON export instead of a placeholder
      let exportData: string;
      let contentType: string;
      
      switch (input.format) {
        case 'csv':
          const csvHeaders = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'User', 'Project'];
          const csvRows = auditLogs.map(log => [
            log.createdAt.toISOString(),
            log.action,
            log.entityType,
            log.entityId,
            log.user?.name || log.user?.email || 'System',
            log.project?.name || 'N/A',
          ]);
          exportData = [csvHeaders, ...csvRows].map(row => row.join(',')).join('\n');
          contentType = 'text/csv';
          break;
          
        case 'json':
          exportData = JSON.stringify(auditLogs, null, 2);
          contentType = 'application/json';
          break;
          
        default:
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Export format ${input.format} not yet supported`,
          });
      }
      
      // Create a data URL for immediate download
      const dataUrl = `data:${contentType};base64,${Buffer.from(exportData).toString('base64')}`;
      
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24); // 24-hour expiration

      return {
        downloadUrl: dataUrl,
        filename,
        expiresAt,
      };
    }),

  /**
   * Get available filter options
   */
  getFilterOptions: protectedProcedure
    .input(z.object({
      projectId: z.string().uuid().optional(),
    }))
    .query(async ({ input, ctx }): Promise<{
      actions: string[];
      entityTypes: string[];
      users: Array<{
        id: string;
        name: string | null;
        email: string;
      }>;
      projects: Array<{
        id: string;
        name: string;
      }>;
    }> => {
      if (!ctx.db) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Database connection not available',
        });
      }

      const whereClause: any = {};
      if (input.projectId) {
        whereClause.projectId = input.projectId;
      }

      const [actions, entityTypes, userIds, projectIds] = await Promise.all([
        ctx.db.auditLog.findMany({
          where: whereClause,
          select: { action: true },
          distinct: ['action'],
        }),
        ctx.db.auditLog.findMany({
          where: whereClause,
          select: { entityType: true },
          distinct: ['entityType'],
        }),
        ctx.db.auditLog.findMany({
          where: { ...whereClause, userId: { not: null } },
          select: { userId: true },
          distinct: ['userId'],
        }),
        ctx.db.auditLog.findMany({
          where: { ...whereClause, projectId: { not: null } },
          select: { projectId: true },
          distinct: ['projectId'],
        }),
      ]);

      // Fetch user and project details
      const [users, projects] = await Promise.all([
        ctx.db.user.findMany({
          where: {
            id: {
              in: userIds.map(u => u.userId).filter(Boolean) as string[],
            },
          },
          select: {
            id: true,
            name: true,
            email: true,
          },
        }),
        ctx.db.project.findMany({
          where: {
            id: {
              in: projectIds.map(p => p.projectId).filter(Boolean) as string[],
            },
          },
          select: {
            id: true,
            name: true,
          },
        }),
      ]);

      return {
        actions: actions.map(a => a.action),
        entityTypes: entityTypes.map(e => e.entityType),
        users,
        projects,
      };
    }),
});

export type AuditRouter = typeof auditRouter;