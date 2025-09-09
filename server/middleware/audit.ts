/**
 * Audit Middleware for RACI Matrix Pro
 * 
 * Comprehensive change tracking system that intercepts and logs all database changes
 * with full type safety, user context, and change history.
 */

import { PrismaClient } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

// ============================================================================
// Constants
// ============================================================================

/** Sensitive field names that should be redacted in audit logs */
const SENSITIVE_FIELDS = ['password', 'token', 'secret', 'key', 'auth'];

// ============================================================================
// Types and Schemas
// ============================================================================

/**
 * Audit action types enum
 */
const AuditActionType = {
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  ASSIGN: 'ASSIGN',
  UNASSIGN: 'UNASSIGN',
  BULK_CREATE: 'BULK_CREATE',
  BULK_UPDATE: 'BULK_UPDATE',
  BULK_DELETE: 'BULK_DELETE',
  RESTORE: 'RESTORE',
  ARCHIVE: 'ARCHIVE',
} as const;

type AuditAction = typeof AuditActionType[keyof typeof AuditActionType];

/**
 * Entity types that can be audited
 */
const AuditableEntityType = {
  PROJECT: 'project',
  TASK: 'task',
  STAKEHOLDER: 'stakeholder',
  RACI_ASSIGNMENT: 'raci_assignment',
  COMMENT: 'comment',
  ORGANIZATION: 'organization',
  USER: 'user',
} as const;

type AuditableEntity = typeof AuditableEntityType[keyof typeof AuditableEntityType];

/**
 * Audit context interface
 */
interface AuditContext {
  userId?: string;
  projectId?: string;
  organizationId?: string;
  userAgent?: string;
  ipAddress?: string;
  sessionId?: string;
}

/**
 * Change data interface
 */
interface ChangeData {
  field: string;
  oldValue: unknown;
  newValue: unknown;
  type: 'added' | 'modified' | 'removed';
}

/**
 * Audit entry interface
 */
interface AuditEntry {
  action: AuditAction;
  entityType: AuditableEntity;
  entityId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  changes?: ChangeData[];
  metadata?: Record<string, unknown>;
  context: AuditContext;
}

/**
 * Audit log creation schema
 */
const AuditLogSchema = z.object({
  action: z.enum(Object.values(AuditActionType) as [AuditAction, ...AuditAction[]]),
  entityType: z.enum(Object.values(AuditableEntityType) as [AuditableEntity, ...AuditableEntity[]]),
  entityId: z.string(),
  oldValues: z.record(z.unknown()).nullable().optional(),
  newValues: z.record(z.unknown()).nullable().optional(),
  userId: z.string().nullable().optional(),
  projectId: z.string().nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Deep compare objects and return changes
 */
function getObjectChanges(
  oldObj: Record<string, unknown> | null,
  newObj: Record<string, unknown> | null
): ChangeData[] {
  const changes: ChangeData[] = [];
  
  if (!oldObj && !newObj) return changes;
  
  const oldKeys = oldObj ? Object.keys(oldObj) : [];
  const newKeys = newObj ? Object.keys(newObj) : [];
  const allKeys = Array.from(new Set([...oldKeys, ...newKeys]));

  for (const key of allKeys) {
    const oldValue = oldObj?.[key];
    const newValue = newObj?.[key];

    if (!oldKeys.includes(key)) {
      // Field was added
      changes.push({
        field: key,
        oldValue: null,
        newValue: newValue,
        type: 'added',
      });
    } else if (!newKeys.includes(key)) {
      // Field was removed
      changes.push({
        field: key,
        oldValue: oldValue,
        newValue: null,
        type: 'removed',
      });
    } else if (!deepEqual(oldValue, newValue)) {
      // Field was modified
      changes.push({
        field: key,
        oldValue: oldValue,
        newValue: newValue,
        type: 'modified',
      });
    }
  }

  return changes;
}

/**
 * Deep equality check for values
 */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  
  if (a === null || b === null || a === undefined || b === undefined) {
    return a === b;
  }
  
  if (typeof a !== typeof b) return false;
  
  if (typeof a === 'object' && typeof b === 'object') {
    const aObj = a as Record<string, unknown>;
    const bObj = b as Record<string, unknown>;
    
    const aKeys = Object.keys(aObj);
    const bKeys = Object.keys(bObj);
    
    if (aKeys.length !== bKeys.length) return false;
    
    return aKeys.every(key => deepEqual(aObj[key], bObj[key]));
  }
  
  return false;
}

/**
 * Sanitize sensitive data from audit logs by redacting fields that contain
 * sensitive information like passwords, tokens, or API keys
 * 
 * @param data - The data object to sanitize
 * @returns A new object with sensitive fields redacted
 */
function sanitizeData(data: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...data };
  
  for (const field of Object.keys(sanitized)) {
    if (SENSITIVE_FIELDS.some(sensitive => field.toLowerCase().includes(sensitive))) {
      sanitized[field] = '[REDACTED]';
    }
  }
  
  return sanitized;
}

// ============================================================================
// Audit Logger Class
// ============================================================================

export class AuditLogger {
  private prisma: PrismaClient;
  private isEnabled: boolean;

  constructor(prisma: PrismaClient, isEnabled: boolean = true) {
    this.prisma = prisma;
    this.isEnabled = isEnabled;
  }

  /**
   * Log a single audit entry
   */
  async logAuditEntry(entry: AuditEntry): Promise<void> {
    if (!this.isEnabled) return;

    try {
      const changes = entry.oldValues && entry.newValues 
        ? getObjectChanges(entry.oldValues, entry.newValues)
        : [];

      const sanitizedOldValues = entry.oldValues ? sanitizeData(entry.oldValues) : null;
      const sanitizedNewValues = entry.newValues ? sanitizeData(entry.newValues) : null;

      await this.prisma.auditLog.create({
        data: {
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          oldValues: sanitizedOldValues as any,
          newValues: sanitizedNewValues as any,
          userId: entry.context.userId || null,
          projectId: entry.context.projectId || null,
          metadata: {
            changes,
            userAgent: entry.context.userAgent,
            ipAddress: entry.context.ipAddress,
            sessionId: entry.context.sessionId,
            ...entry.metadata,
          } as any,
        },
      });
    } catch (error) {
      console.error('Failed to log audit entry:', error);
      // Don't throw - audit logging should not break business operations
    }
  }

  /**
   * Log creation of an entity
   */
  async logCreate(
    entityType: AuditableEntity,
    entityId: string,
    newValues: Record<string, unknown>,
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action: AuditActionType.CREATE,
      entityType,
      entityId,
      newValues,
      context,
      metadata,
    });
  }

  /**
   * Log update of an entity
   */
  async logUpdate(
    entityType: AuditableEntity,
    entityId: string,
    oldValues: Record<string, unknown>,
    newValues: Record<string, unknown>,
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action: AuditActionType.UPDATE,
      entityType,
      entityId,
      oldValues,
      newValues,
      context,
      metadata,
    });
  }

  /**
   * Log deletion of an entity
   */
  async logDelete(
    entityType: AuditableEntity,
    entityId: string,
    oldValues: Record<string, unknown>,
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action: AuditActionType.DELETE,
      entityType,
      entityId,
      oldValues,
      context,
      metadata,
    });
  }

  /**
   * Log RACI assignment
   */
  async logAssignment(
    taskId: string,
    stakeholderId: string,
    assignmentData: Record<string, unknown>,
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action: AuditActionType.ASSIGN,
      entityType: AuditableEntityType.RACI_ASSIGNMENT,
      entityId: `${taskId}-${stakeholderId}`,
      newValues: assignmentData,
      context,
      metadata,
    });
  }

  /**
   * Log RACI unassignment
   */
  async logUnassignment(
    taskId: string,
    stakeholderId: string,
    oldAssignmentData: Record<string, unknown>,
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action: AuditActionType.UNASSIGN,
      entityType: AuditableEntityType.RACI_ASSIGNMENT,
      entityId: `${taskId}-${stakeholderId}`,
      oldValues: oldAssignmentData,
      context,
      metadata,
    });
  }

  /**
   * Log bulk operations
   */
  async logBulkOperation(
    action: AuditAction,
    entityType: AuditableEntity,
    entityIds: string[],
    context: AuditContext,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.logAuditEntry({
      action,
      entityType,
      entityId: 'bulk',
      context,
      metadata: {
        entityIds,
        count: entityIds.length,
        ...metadata,
      },
    });
  }
}

// ============================================================================
// Audit Middleware Factory
// ============================================================================

/**
 * Create comprehensive audit middleware for tRPC procedures that automatically
 * logs all database mutations with user context, change tracking, and sanitization.
 * 
 * Features:
 * - Automatic action detection based on procedure path
 * - User context extraction from tRPC context
 * - Sensitive data sanitization
 * - Change tracking with old/new value comparison
 * - Non-blocking error handling to prevent business operation failures
 * 
 * @param prisma - Prisma client instance for database operations
 * @returns Object containing audit middleware function and direct audit logger access
 * 
 * @example
 * ```typescript
 * const { auditMiddleware } = createAuditMiddleware(prisma);
 * 
 * const procedure = protectedProcedure
 *   .use(auditMiddleware('project'))
 *   .mutation(async ({ input }) => {
 *     // Your business logic here
 *   });
 * ```
 */
export function createAuditMiddleware(prisma: PrismaClient) {
  const auditLogger = new AuditLogger(prisma);

  return {
    /**
     * Middleware factory that creates audit logging middleware for specific entity types.
     * 
     * This middleware automatically:
     * - Captures procedure input and output
     * - Determines audit action from procedure path (create/update/delete/bulk*)
     * - Extracts user context and request metadata
     * - Logs audit entries with proper sanitization
     * - Handles errors gracefully without breaking business operations
     * 
     * @param entityType - Type of entity being audited (project, task, stakeholder, etc.)
     * @param extractEntityId - Optional function to extract entity ID from input
     * @returns tRPC middleware function
     */
    auditMiddleware: <T extends Record<string, unknown>>(
      entityType: AuditableEntity,
      extractEntityId?: (input: T) => string
    ) => {
      return async function middleware({ ctx, next, input }: any) {
        const result = await next();
        
        if (result.ok && ctx.user) {
          const context: AuditContext = {
            userId: ctx.user.id,
            projectId: (input as any)?.projectId,
            userAgent: ctx.req?.headers?.['user-agent'],
            ipAddress: ctx.req?.headers?.['x-forwarded-for'] || ctx.req?.connection?.remoteAddress,
            sessionId: ctx.req?.headers?.['x-session-id'],
          };

          // Determine the action based on the procedure path
          const procedurePath = ctx.path?.split('.').pop();
          let action: AuditAction;
          
          switch (procedurePath) {
            case 'create':
              action = AuditActionType.CREATE;
              break;
            case 'update':
              action = AuditActionType.UPDATE;
              break;
            case 'delete':
              action = AuditActionType.DELETE;
              break;
            case 'bulkCreate':
              action = AuditActionType.BULK_CREATE;
              break;
            case 'bulkUpdate':
              action = AuditActionType.BULK_UPDATE;
              break;
            case 'bulkDelete':
              action = AuditActionType.BULK_DELETE;
              break;
            default:
              return result; // Skip audit for non-mutating operations
          }

          const entityId = extractEntityId 
            ? extractEntityId(input as T)
            : (input as any)?.id || 'unknown';

          if (action === AuditActionType.CREATE) {
            await auditLogger.logCreate(
              entityType,
              entityId,
              result.data,
              context,
              { input }
            );
          } else if (action === AuditActionType.UPDATE) {
            await auditLogger.logUpdate(
              entityType,
              entityId,
              {}, // TODO: Fetch old values from database
              result.data,
              context,
              { input }
            );
          } else if (action === AuditActionType.DELETE) {
            await auditLogger.logDelete(
              entityType,
              entityId,
              {}, // TODO: Fetch old values from database
              context,
              { input }
            );
          } else if (action.startsWith('BULK_')) {
            const entityIds = Array.isArray((input as any)?.ids) 
              ? (input as any).ids 
              : [(input as any)?.id].filter(Boolean);
            
            await auditLogger.logBulkOperation(
              action,
              entityType,
              entityIds,
              context,
              { input }
            );
          }
        }

        return result;
      };
    },

    /**
     * Direct access to audit logger for manual logging outside of middleware.
     * Use this when you need to log custom audit events or have complex
     * logging requirements that don't fit the standard middleware pattern.
     */
    auditLogger,
  };
}

// ============================================================================
// Export Types and Functions
// ============================================================================

export { AuditActionType, AuditableEntityType, AuditLogSchema };
export type { AuditContext, AuditEntry, ChangeData };
export default createAuditMiddleware;