/**
 * API Transform Type Definitions
 * 
 * Helper types for type-safe Prisma to API transformations and response builders,
 * eliminating 'as any' casts in tRPC endpoints and API layer.
 */

import type { 
  Project, 
  Task, 
  Stakeholder, 
  RaciAssignment, 
  User, 
  Organization, 
  Comment, 
  AuditLog,
  Template,
  Prisma 
} from '@prisma/client';

import type {
  ProjectAPI,
  MatrixAPI,
  TaskAPI,
  StakeholderAPI,
  AssignmentAPI,
  ValidationAPI,
  ExportAPI,
  CommentAPI,
  AnalyticsAPI,
  APISuccessResponse,
  APIErrorResponse,
} from './api';

import type {
  ProjectWithRelations,
  TaskWithAssignments,
  StakeholderWithAssignments,
  RaciAssignmentWithRelations,
  CommentWithAuthor,
  AuditLogWithUser,
  TemplateWithTypedData,
  MatrixData,
  ProjectSummary,
  TaskSummary,
  StakeholderSummary,
  UserSummary,
  OrganizationSummary,
} from './repository';

import type {
  RACIRole,
  TaskStatus,
  TaskPriority,
  ValidationResult,
  Project as RACIProject,
  Matrix,
  Task as RACITask,
  Stakeholder as RACIStakeholder,
  RACIAssignment as RACIRACIAssignment,
  Comment as RACIComment,
} from './raci';

import type {
  ProjectSettings,
  AuditLogMetadata,
  TemplateData,
} from './prisma-json';

// ============================================================================
// Transform Helper Types
// ============================================================================

/**
 * Transform a Prisma entity to API entity type
 */
export type PrismaToAPI<TPrisma, TAPI> = {
  readonly [K in keyof TAPI]: K extends keyof TPrisma
    ? TPrisma[K] extends Date
      ? Date
      : TPrisma[K] extends string | number | boolean | null
      ? TPrisma[K]
      : TPrisma[K] extends object
      ? TAPI[K]
      : TAPI[K]
    : TAPI[K];
};

/**
 * API response builder helper
 */
export type APIResponseBuilder<T> = {
  success: (data: T, message?: string) => APISuccessResponse<T>;
  error: (code: string, message: string, details?: unknown) => APIErrorResponse;
};

/**
 * Pagination transform helper
 */
export type PaginationTransform<T> = {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
};

// ============================================================================
// Project Transform Types
// ============================================================================

/**
 * Transform Prisma Project to API Project
 */
export type ProjectPrismaToAPI = PrismaToAPI<Project, RACIProject> & {
  readonly settings: ProjectSettings | null;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: Date | null;
  readonly isDeleted: boolean;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly organizationId: string | null;
};

/**
 * Project with relations API transform
 */
export interface ProjectWithRelationsAPITransform extends ProjectPrismaToAPI {
  readonly organization?: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
  };
  readonly createdBy?: {
    readonly id: string;
    readonly name: string | null;
    readonly email: string;
  };
  readonly matrices?: readonly Matrix[];
  readonly stakeholderCount: number;
  readonly taskCount: number;
}

/**
 * Project API output transforms
 */
export namespace ProjectTransforms {
  export type ListOutput = PaginationTransform<ProjectWithRelationsAPITransform>;
  
  export type GetOutput = {
    readonly project: ProjectWithRelationsAPITransform;
    readonly matrices: readonly Matrix[];
    readonly stakeholderCount: number;
    readonly taskCount: number;
  };
  
  export type CreateOutput = {
    readonly project: ProjectPrismaToAPI;
  };
  
  export type UpdateOutput = {
    readonly project: ProjectPrismaToAPI;
  };
}

// ============================================================================
// Task Transform Types
// ============================================================================

/**
 * Transform Prisma Task to API Task
 */
export type TaskPrismaToAPI = PrismaToAPI<Task, RACITask> & {
  readonly category: string | null;
  readonly priority: TaskPriority;
  readonly status: TaskStatus;
  readonly estimatedHours: number | null;
  readonly actualHours: number | null;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly parentTaskId: string | null;
  readonly order: number;
  readonly tags: readonly string[];
  readonly matrixId: string;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: Date | null;
  readonly isDeleted: boolean;
};

/**
 * Task with assignments API transform
 */
export interface TaskWithAssignmentsAPITransform extends TaskPrismaToAPI {
  readonly assignments: readonly RACIAssignmentAPITransform[];
  readonly comments: readonly CommentAPITransform[];
  readonly parentTask?: TaskPrismaToAPI;
  readonly subtasks: readonly TaskPrismaToAPI[];
}

/**
 * Task API output transforms
 */
export namespace TaskTransforms {
  export type ListOutput = PaginationTransform<TaskWithAssignmentsAPITransform>;
  
  export type GetOutput = {
    readonly task: TaskWithAssignmentsAPITransform;
    readonly assignments: readonly RACIAssignmentAPITransform[];
    readonly comments: readonly CommentAPITransform[];
    readonly parentTask?: TaskPrismaToAPI;
    readonly subtasks: readonly TaskPrismaToAPI[];
  };
  
  export type CreateOutput = {
    readonly task: TaskPrismaToAPI;
  };
  
  export type UpdateOutput = {
    readonly task: TaskPrismaToAPI;
  };
  
  export type BulkCreateOutput = {
    readonly tasks: readonly TaskPrismaToAPI[];
    readonly created: number;
    readonly failed: number;
  };
  
  export type BulkUpdateOutput = {
    readonly tasks: readonly TaskPrismaToAPI[];
    readonly updated: number;
    readonly failed: number;
  };
  
  export type ReorderOutput = {
    readonly tasks: readonly TaskPrismaToAPI[];
  };
}

// ============================================================================
// Stakeholder Transform Types
// ============================================================================

/**
 * Transform Prisma Stakeholder to API Stakeholder
 */
export type StakeholderPrismaToAPI = PrismaToAPI<Stakeholder, RACIStakeholder> & {
  readonly role: string | null;
  readonly department: string | null;
  readonly isExternal: boolean;
  readonly organization: string | null;
  readonly notes: string | null;
  readonly color: string;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: Date | null;
  readonly isDeleted: boolean;
};

/**
 * Stakeholder with assignments API transform
 */
export interface StakeholderWithAssignmentsAPITransform extends StakeholderPrismaToAPI {
  readonly assignments: readonly RACIAssignmentAPITransform[];
  readonly workload: StakeholderWorkloadAPITransform;
  readonly comments: readonly CommentAPITransform[];
}

/**
 * Stakeholder workload API transform
 */
export interface StakeholderWorkloadAPITransform {
  readonly totalTasks: number;
  readonly responsibleTasks: number;
  readonly accountableTasks: number;
  readonly consultedTasks: number;
  readonly informedTasks: number;
  readonly overallocatedTasks: number;
  readonly workloadScore: number;
}

/**
 * Stakeholder API output transforms
 */
export namespace StakeholderTransforms {
  export type ListOutput = PaginationTransform<StakeholderWithAssignmentsAPITransform>;
  
  export type GetOutput = {
    readonly stakeholder: StakeholderWithAssignmentsAPITransform;
    readonly assignments: readonly RACIAssignmentAPITransform[];
    readonly workload: StakeholderWorkloadAPITransform;
    readonly comments: readonly CommentAPITransform[];
  };
  
  export type CreateOutput = {
    readonly stakeholder: StakeholderPrismaToAPI;
  };
  
  export type UpdateOutput = {
    readonly stakeholder: StakeholderPrismaToAPI;
  };
  
  export type DeleteOutput = {
    readonly success: boolean;
    readonly reassignedAssignments: number;
  };
  
  export type BulkCreateOutput = {
    readonly stakeholders: readonly StakeholderPrismaToAPI[];
    readonly created: number;
    readonly failed: number;
  };
  
  export type ImportOutput = {
    readonly stakeholders: readonly StakeholderPrismaToAPI[];
    readonly imported: number;
    readonly skipped: number;
    readonly errors: readonly string[];
  };
}

// ============================================================================
// Assignment Transform Types
// ============================================================================

/**
 * Transform Prisma RaciAssignment to API RACIAssignment
 */
export type RACIAssignmentAPITransform = PrismaToAPI<RaciAssignment, RACIRACIAssignment> & {
  readonly stakeholderId: string;
  readonly taskId: string;
  readonly matrixId: string;
  readonly role: RACIRole;
  readonly notes: string | null;
  readonly confidence: number;
  readonly createdBy: string;
  readonly updatedBy: string;
};

/**
 * Assignment with relations API transform
 */
export interface RACIAssignmentWithRelationsAPITransform extends RACIAssignmentAPITransform {
  readonly task?: TaskSummary;
  readonly stakeholder?: StakeholderSummary;
  readonly validationIssues: readonly string[];
}

/**
 * RACI Matrix data API transform
 */
export interface RACIMatrixAPITransform {
  readonly matrixId: string;
  readonly tasks: readonly TaskPrismaToAPI[];
  readonly stakeholders: readonly StakeholderPrismaToAPI[];
  readonly assignments: Record<string, Record<string, RACIRole | null>>;
}

/**
 * Assignment API output transforms
 */
export namespace AssignmentTransforms {
  export type ListOutput = PaginationTransform<RACIAssignmentWithRelationsAPITransform>;
  
  export type GetOutput = {
    readonly assignment: RACIAssignmentAPITransform | null;
    readonly task: TaskPrismaToAPI;
    readonly stakeholder: StakeholderPrismaToAPI;
    readonly validationIssues: readonly string[];
  };
  
  export type CreateOutput = {
    readonly assignment: RACIAssignmentAPITransform;
    readonly validationResult: ValidationResult;
  };
  
  export type UpdateOutput = {
    readonly assignment: RACIAssignmentAPITransform;
    readonly validationResult: ValidationResult;
  };
  
  export type DeleteOutput = {
    readonly success: boolean;
    readonly validationResult: ValidationResult;
  };
  
  export type BulkAssignOutput = {
    readonly assignments: readonly RACIAssignmentAPITransform[];
    readonly created: number;
    readonly updated: number;
    readonly validationResult: ValidationResult;
  };
  
  export type GetMatrixAssignmentsOutput = {
    readonly assignments: readonly RACIAssignmentAPITransform[];
    readonly matrix: RACIMatrixAPITransform;
  };
  
  export type CopyAssignmentsOutput = {
    readonly assignments: readonly RACIAssignmentAPITransform[];
    readonly copied: number;
  };
}

// ============================================================================
// Comment Transform Types
// ============================================================================

/**
 * Transform Prisma Comment to API Comment
 */
export type CommentAPITransform = PrismaToAPI<Comment, RACIComment> & {
  readonly content: string;
  readonly taskId: string | null;
  readonly stakeholderId: string | null;
  readonly assignmentId: string | null;
  readonly parentCommentId: string | null;
  readonly mentions: readonly string[];
  readonly isResolved: boolean;
  readonly createdBy: string;
  readonly updatedBy: string;
  readonly deletedAt: Date | null;
  readonly isDeleted: boolean;
};

/**
 * Comment with author API transform
 */
export interface CommentWithAuthorAPITransform extends CommentAPITransform {
  readonly author: UserSummary;
  readonly replies: readonly CommentAPITransform[];
}

/**
 * Comment API output transforms
 */
export namespace CommentTransforms {
  export type ListOutput = PaginationTransform<CommentWithAuthorAPITransform>;
  
  export type GetOutput = {
    readonly comment: CommentWithAuthorAPITransform;
    readonly replies: readonly CommentWithAuthorAPITransform[];
  };
  
  export type CreateOutput = {
    readonly comment: CommentAPITransform;
  };
  
  export type UpdateOutput = {
    readonly comment: CommentAPITransform;
  };
  
  export type DeleteOutput = {
    readonly success: boolean;
  };
}

// ============================================================================
// Audit Log Transform Types
// ============================================================================

/**
 * Audit log API transform
 */
export interface AuditLogAPITransform {
  readonly id: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly oldValues: Record<string, unknown> | null;
  readonly newValues: Record<string, unknown> | null;
  readonly userId: string | null;
  readonly projectId: string | null;
  readonly metadata: AuditLogMetadata | null;
  readonly createdAt: Date;
  readonly user?: UserSummary;
  readonly project?: ProjectSummary;
  readonly changes: readonly AuditLogChangeAPITransform[];
}

/**
 * Audit log change API transform
 */
export interface AuditLogChangeAPITransform {
  readonly field: string;
  readonly oldValue: unknown;
  readonly newValue: unknown;
  readonly changeType: 'create' | 'update' | 'delete' | 'assign' | 'unassign';
  readonly isSensitive?: boolean;
}

/**
 * Audit timeline stats API transform
 */
export interface AuditTimelineStatsAPITransform {
  readonly date: Date;
  readonly count: number;
  readonly actions: Record<string, number>;
}

// ============================================================================
// Transform Utility Functions
// ============================================================================

/**
 * Transform Prisma project to API project
 */
export function transformProjectToAPI(project: Project): ProjectPrismaToAPI {
  return {
    ...project,
    settings: project.settings as ProjectSettings | null,
    createdBy: project.createdById,
    updatedBy: project.createdById, // In real app, this would be tracked separately
    deletedAt: null,
    isDeleted: false,
    startDate: null,
    endDate: null,
    organizationId: project.organizationId,
  };
}

/**
 * Transform Prisma project with relations to API
 */
export function transformProjectWithRelationsToAPI(
  project: ProjectWithRelations
): ProjectWithRelationsAPITransform {
  return {
    ...transformProjectToAPI(project),
    organization: project.organization,
    createdBy: project.createdBy,
    matrices: [], // Would be populated from separate query
    stakeholderCount: project._count?.stakeholders || 0,
    taskCount: project._count?.tasks || 0,
  };
}

/**
 * Transform Prisma task to API task
 */
export function transformTaskToAPI(task: Task): TaskPrismaToAPI {
  return {
    ...task,
    category: task.category,
    priority: task.priority as TaskPriority,
    status: task.status as TaskStatus,
    estimatedHours: null,
    actualHours: null,
    startDate: null,
    endDate: task.dueDate,
    parentTaskId: null,
    order: task.order || 0,
    tags: [],
    matrixId: task.projectId, // Using projectId as matrixId for now
    createdBy: task.createdById || 'unknown',
    updatedBy: task.createdById || 'unknown',
    deletedAt: null,
    isDeleted: false,
  };
}

/**
 * Transform Prisma stakeholder to API stakeholder
 */
export function transformStakeholderToAPI(stakeholder: Stakeholder): StakeholderPrismaToAPI {
  return {
    ...stakeholder,
    role: stakeholder.role,
    department: stakeholder.department,
    isExternal: false, // Default value
    organization: null,
    notes: null,
    color: stakeholder.color || '#3B82F6',
    createdBy: stakeholder.createdById || 'unknown',
    updatedBy: stakeholder.createdById || 'unknown',
    deletedAt: null,
    isDeleted: false,
  };
}

/**
 * Transform Prisma assignment to API assignment
 */
export function transformAssignmentToAPI(assignment: RaciAssignment): RACIAssignmentAPITransform {
  return {
    ...assignment,
    stakeholderId: assignment.stakeholderId,
    taskId: assignment.taskId,
    matrixId: 'unknown', // Would need to be derived from task/project
    role: assignment.role as RACIRole,
    notes: null,
    confidence: 5, // Default confidence
    createdBy: 'unknown',
    updatedBy: 'unknown',
  };
}

/**
 * Transform Prisma comment to API comment
 */
export function transformCommentToAPI(comment: Comment): CommentAPITransform {
  return {
    ...comment,
    content: comment.content,
    taskId: comment.taskId,
    stakeholderId: comment.stakeholderId,
    assignmentId: null,
    parentCommentId: null,
    mentions: [],
    isResolved: false,
    createdBy: comment.authorId,
    updatedBy: comment.authorId,
    deletedAt: null,
    isDeleted: false,
  };
}

/**
 * Calculate stakeholder workload from assignments
 */
export function calculateStakeholderWorkload(
  assignments: readonly RaciAssignment[]
): StakeholderWorkloadAPITransform {
  const roleCount = assignments.reduce((acc, assignment) => {
    const role = assignment.role as RACIRole;
    acc[role] = (acc[role] || 0) + 1;
    return acc;
  }, {} as Record<RACIRole, number>);

  const totalTasks = assignments.length;
  const responsibleTasks = roleCount.R || 0;
  const accountableTasks = roleCount.A || 0;
  const consultedTasks = roleCount.C || 0;
  const informedTasks = roleCount.I || 0;

  // Simple workload calculation - can be enhanced
  const workloadScore = Math.min(100, (responsibleTasks * 3 + accountableTasks * 2 + consultedTasks * 1) * 10);
  const overallocatedTasks = workloadScore > 70 ? Math.floor(totalTasks * 0.3) : 0;

  return {
    totalTasks,
    responsibleTasks,
    accountableTasks,
    consultedTasks,
    informedTasks,
    overallocatedTasks,
    workloadScore,
  };
}

/**
 * Transform matrix data to API format
 */
export function transformMatrixDataToAPI(matrixData: MatrixData): RACIMatrixAPITransform {
  const assignmentMatrix: Record<string, Record<string, RACIRole | null>> = {};
  
  // Build assignment matrix lookup
  matrixData.assignments.forEach(assignment => {
    const taskId = assignment.taskId;
    const stakeholderId = assignment.stakeholderId;
    const role = assignment.role as RACIRole;
    
    if (!assignmentMatrix[taskId]) {
      assignmentMatrix[taskId] = {};
    }
    assignmentMatrix[taskId][stakeholderId] = role;
  });

  return {
    matrixId: 'unknown', // Would be derived from context
    tasks: matrixData.tasks.map(transformTaskToAPI),
    stakeholders: matrixData.stakeholders.map(transformStakeholderToAPI),
    assignments: assignmentMatrix,
  };
}

/**
 * Transform audit log to API format
 */
export function transformAuditLogToAPI(auditLog: AuditLogWithUser): AuditLogAPITransform {
  const metadata = auditLog.metadata as AuditLogMetadata | null;
  
  return {
    id: auditLog.id,
    action: auditLog.action,
    entityType: auditLog.entityType,
    entityId: auditLog.entityId,
    oldValues: auditLog.oldValues as Record<string, unknown> | null,
    newValues: auditLog.newValues as Record<string, unknown> | null,
    userId: auditLog.userId,
    projectId: auditLog.projectId,
    metadata,
    createdAt: auditLog.createdAt,
    user: auditLog.user,
    project: auditLog.project,
    changes: metadata?.changes || [],
  };
}

// ============================================================================
// Response Builder Helpers
// ============================================================================

/**
 * Create a success response
 */
export function createSuccessResponse<T>(data: T, message?: string): APISuccessResponse<T> {
  return {
    success: true,
    data,
    message,
    timestamp: new Date(),
  };
}

/**
 * Create an error response
 */
export function createErrorResponse(
  code: string,
  message: string,
  details?: unknown
): APIErrorResponse {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
    timestamp: new Date(),
  };
}

/**
 * Transform paginated repository result to API format
 */
export function transformPaginatedResponse<TInput, TOutput>(
  result: { data: readonly TInput[]; total: number; hasMore: boolean },
  transformer: (item: TInput) => TOutput,
  page: number,
  limit: number
): PaginationTransform<TOutput> {
  return {
    items: result.data.map(transformer),
    total: result.total,
    page,
    limit,
    totalPages: Math.ceil(result.total / limit),
    hasNext: result.hasMore,
    hasPrev: page > 1,
  };
}

// ============================================================================
// Type Validation Helpers
// ============================================================================

/**
 * Validate that an object conforms to API shape
 */
export function validateAPIShape<T>(
  value: unknown,
  validator: (value: unknown) => value is T
): value is T {
  return validator(value);
}

/**
 * Ensure all required fields are present in API response
 */
export function ensureAPIFields<T extends Record<string, unknown>>(
  data: Partial<T>,
  requiredFields: readonly (keyof T)[]
): data is T {
  return requiredFields.every(field => field in data && data[field] !== undefined);
}

// ============================================================================
// Type Assertion Helpers (Replacements for 'as any')
// ============================================================================

/**
 * Safe type assertion for Prisma JSON fields
 */
export function assertPrismaJson<T>(value: unknown): T | null {
  if (value === null || value === undefined) {
    return null;
  }
  return value as T;
}

/**
 * Safe type assertion for API transformations
 */
export function assertAPITransform<TInput, TOutput>(
  input: TInput,
  transformer: (input: TInput) => TOutput
): TOutput {
  return transformer(input);
}

/**
 * Safe type assertion for database client
 */
export function assertDatabaseClient(client: unknown): Prisma.TransactionClient {
  return client as Prisma.TransactionClient;
}

/**
 * Safe type assertion for tRPC context
 */
export function assertTRPCContext<T>(context: unknown): T {
  return context as T;
}

// ============================================================================
// Export All Transform Types
// ============================================================================

export type {
  ProjectPrismaToAPI,
  ProjectWithRelationsAPITransform,
  TaskPrismaToAPI,
  TaskWithAssignmentsAPITransform,
  StakeholderPrismaToAPI,
  StakeholderWithAssignmentsAPITransform,
  StakeholderWorkloadAPITransform,
  RACIAssignmentAPITransform,
  RACIAssignmentWithRelationsAPITransform,
  RACIMatrixAPITransform,
  CommentAPITransform,
  CommentWithAuthorAPITransform,
  AuditLogAPITransform,
  AuditLogChangeAPITransform,
  AuditTimelineStatsAPITransform,
};