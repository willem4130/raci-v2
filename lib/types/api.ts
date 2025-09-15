/**
 * API Types for RACI Matrix Pro
 * 
 * Defines tRPC router contracts, API input/output types, and request/response interfaces
 * with full type safety for client-server communication.
 */

import type {
  Matrix,
  Task,
  Stakeholder,
  RACIAssignment,
  Project,
  Comment,
  ValidationResult,
  ExportResult,
  CollaborationSession,
  CreateMatrixInput,
  UpdateMatrixInput,
  CreateTaskInput,
  UpdateTaskInput,
  CreateStakeholderInput,
  UpdateStakeholderInput,
  CreateRACIAssignmentInput,
  UpdateRACIAssignmentInput,
  BulkRACIAssignmentInput,
  ExportOptions,
  PaginationParams,
  PaginatedResponse,
  SearchParams,
  RACIRole,
  TaskStatus,
  TaskPriority,
  ValidationSeverity,
} from './raci';

// ============================================================================
// Base API Types
// ============================================================================

/**
 * Standard API success response
 */
export interface APISuccessResponse<T = unknown> {
  readonly success: true;
  readonly data: T;
  readonly message?: string;
  readonly timestamp: Date;
}

/**
 * Standard API error response
 */
export interface APIErrorResponse {
  readonly success: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: unknown;
  };
  readonly timestamp: Date;
}

/**
 * Union of all API responses
 */
export type APIResponse<T = unknown> = APISuccessResponse<T> | APIErrorResponse;

/**
 * API error codes
 */
export const API_ERROR_CODES = {
  // Authentication & Authorization
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  INVALID_TOKEN: 'INVALID_TOKEN',
  
  // Validation
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INVALID_INPUT: 'INVALID_INPUT',
  CONSTRAINT_VIOLATION: 'CONSTRAINT_VIOLATION',
  
  // Resources
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  RESOURCE_CONFLICT: 'RESOURCE_CONFLICT',
  
  // RACI Business Rules
  MULTIPLE_ACCOUNTABLE: 'MULTIPLE_ACCOUNTABLE',
  NO_RESPONSIBLE: 'NO_RESPONSIBLE',
  INVALID_ROLE_ASSIGNMENT: 'INVALID_ROLE_ASSIGNMENT',
  
  // System
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;

export type APIErrorCode = typeof API_ERROR_CODES[keyof typeof API_ERROR_CODES];

// ============================================================================
// Organization-Enhanced Types
// ============================================================================

/**
 * Organization summary for API responses
 */
export interface OrganizationSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly domain: string | null;
  readonly description?: string | null;
}

/**
 * Project with organization data
 */
export interface ProjectWithOrganization {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly status: string;
  readonly settings: any;
  readonly organizationId: string;
  readonly createdById: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly organization: OrganizationSummary;
  readonly createdBy: {
    readonly id: string;
    readonly name: string | null;
    readonly email: string;
  };
  readonly _count?: {
    readonly stakeholders: number;
    readonly tasks: number;
  };
}

/**
 * Project summary for list views
 */
export interface ProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly status: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly _count?: {
    readonly stakeholders: number;
    readonly tasks: number;
  };
}

/**
 * Organization filter options
 */
export interface OrganizationFilter {
  readonly organizationId?: string;
  readonly organizationSlug?: string;
  readonly appliedOrganizationId?: string | null;
}

// ============================================================================
// Project API Types
// ============================================================================

/**
 * Project router input/output types with enhanced organization filtering
 */
export namespace ProjectAPI {
  export interface ListInput extends PaginationParams {
    readonly search?: string;
    readonly status?: string[];
    readonly organizationId?: string;
    readonly organizationSlug?: string;
    readonly includeArchived?: boolean;
    readonly sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'status';
    readonly sortOrder?: 'asc' | 'desc';
  }

  export interface ListOutput extends PaginatedResponse<ProjectWithOrganization> {
    readonly organizationFilter: OrganizationFilter;
  }

  export interface GetInput {
    readonly id: string;
    readonly includeOrganizationStats?: boolean;
  }

  export interface GetOutput {
    readonly project: ProjectWithOrganization & {
      readonly stakeholders: readonly Stakeholder[];
      readonly tasks: readonly Task[];
      readonly organization: OrganizationSummary & {
        readonly _count?: {
          readonly projects: number;
          readonly users: number;
          readonly masterRoles: number;
          readonly masterDepartments: number;
        };
      };
    };
  }

  export interface CreateInput {
    readonly name: string;
    readonly description?: string;
    readonly status?: string;
    readonly settings?: any;
    readonly startDate?: Date;
    readonly endDate?: Date;
    readonly organizationId?: string;
    readonly organizationSlug?: string;
  }

  export interface CreateOutput {
    readonly project: ProjectWithOrganization;
  }

  export interface UpdateInput {
    readonly id: string;
    readonly name?: string;
    readonly description?: string;
    readonly status?: string;
    readonly startDate?: Date;
    readonly endDate?: Date;
    readonly organizationId?: string;
  }

  export interface UpdateOutput {
    readonly project: ProjectWithOrganization;
  }

  export interface DeleteInput {
    readonly id: string;
    readonly force?: boolean; // Hard delete vs soft delete
  }

  export interface DeleteOutput {
    readonly success: boolean;
  }

  export interface GetByOrganizationInput {
    readonly organizationId?: string;
    readonly organizationSlug?: string;
    readonly includeArchived?: boolean;
    readonly limit?: number;
  }

  export interface GetByOrganizationOutput {
    readonly projects: readonly ProjectSummary[];
    readonly organization: OrganizationSummary | null;
    readonly total: number;
  }

  export interface GetOrganizationStatsInput {
    readonly organizationId: string;
  }

  export interface GetOrganizationStatsOutput {
    readonly projects: {
      readonly total: number;
      readonly active: number;
      readonly completed: number;
      readonly archived: number;
    };
    readonly totalStakeholders: number;
    readonly totalTasks: number;
  }
}

// ============================================================================
// Matrix API Types
// ============================================================================

/**
 * Matrix router input/output types
 */
export namespace MatrixAPI {
  export interface ListInput extends PaginationParams {
    readonly projectId: string;
    readonly search?: string;
    readonly template?: string;
    readonly isActive?: boolean;
  }

  export interface ListOutput extends PaginatedResponse<Matrix> {}

  export interface GetInput {
    readonly id: string;
    readonly includeDeleted?: boolean;
  }

  export interface GetOutput {
    readonly matrix: Matrix;
    readonly tasks: Task[];
    readonly stakeholders: Stakeholder[];
    readonly assignments: RACIAssignment[];
    readonly validationResult: ValidationResult;
  }

  export interface CreateInput extends CreateMatrixInput {}

  export interface CreateOutput {
    readonly matrix: Matrix;
  }

  export interface UpdateInput extends UpdateMatrixInput {
    readonly id: string;
  }

  export interface UpdateOutput {
    readonly matrix: Matrix;
  }

  export interface DeleteInput {
    readonly id: string;
    readonly force?: boolean;
  }

  export interface DeleteOutput {
    readonly success: boolean;
  }

  export interface CloneInput {
    readonly id: string;
    readonly name: string;
    readonly includeAssignments?: boolean;
    readonly projectId?: string;
  }

  export interface CloneOutput {
    readonly matrix: Matrix;
    readonly originalId: string;
  }

  export interface ValidateInput {
    readonly id: string;
  }

  export interface ValidateOutput {
    readonly validationResult: ValidationResult;
  }

  export interface GetTemplatesInput {}

  export interface GetTemplatesOutput {
    readonly templates: readonly MatrixTemplate[];
  }

  export interface MatrixTemplate {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly category: string;
    readonly tasks: readonly TemplateTask[];
    readonly stakeholders: readonly TemplateStakeholder[];
  }

  export interface TemplateTask {
    readonly name: string;
    readonly description?: string;
    readonly category: string;
    readonly priority: TaskPriority;
  }

  export interface TemplateStakeholder {
    readonly name: string;
    readonly role: string;
    readonly department: string;
  }
}

// ============================================================================
// Task API Types
// ============================================================================

/**
 * Task router input/output types
 */
export namespace TaskAPI {
  export interface ListInput extends PaginationParams {
    readonly matrixId: string;
    readonly search?: string;
    readonly category?: string[];
    readonly status?: TaskStatus[];
    readonly priority?: TaskPriority[];
    readonly assignedTo?: string; // Stakeholder ID
  }

  export interface ListOutput extends PaginatedResponse<Task> {}

  export interface GetInput {
    readonly id: string;
  }

  export interface GetOutput {
    readonly task: Task;
    readonly assignments: RACIAssignment[];
    readonly comments: Comment[];
    readonly parentTask?: Task;
    readonly subtasks: Task[];
  }

  export interface CreateInput extends CreateTaskInput {}

  export interface CreateOutput {
    readonly task: Task;
  }

  export interface UpdateInput extends UpdateTaskInput {
    readonly id: string;
  }

  export interface UpdateOutput {
    readonly task: Task;
  }

  export interface DeleteInput {
    readonly id: string;
    readonly force?: boolean;
  }

  export interface DeleteOutput {
    readonly success: boolean;
  }

  export interface BulkCreateInput {
    readonly matrixId: string;
    readonly tasks: readonly Omit<CreateTaskInput, 'matrixId' | 'createdBy'>[];
    readonly createdBy: string;
  }

  export interface BulkCreateOutput {
    readonly tasks: readonly Task[];
    readonly created: number;
    readonly failed: number;
  }

  export interface BulkUpdateInput {
    readonly updates: readonly UpdateInput[];
  }

  export interface BulkUpdateOutput {
    readonly tasks: readonly Task[];
    readonly updated: number;
    readonly failed: number;
  }

  export interface ReorderInput {
    readonly matrixId: string;
    readonly taskIds: readonly string[];
  }

  export interface ReorderOutput {
    readonly tasks: readonly Task[];
  }

  export interface GetCategoriesInput {
    readonly matrixId?: string;
  }

  export interface GetCategoriesOutput {
    readonly categories: readonly TaskCategoryInfo[];
  }

  export interface TaskCategoryInfo {
    readonly category: string;
    readonly name: string;
    readonly description: string;
    readonly color: string;
    readonly taskCount: number;
  }
}

// ============================================================================
// Stakeholder API Types
// ============================================================================

/**
 * Stakeholder router input/output types
 */
export namespace StakeholderAPI {
  export interface ListInput extends PaginationParams {
    readonly matrixId?: string;
    readonly projectId?: string;
    readonly search?: string;
    readonly department?: string[];
    readonly role?: string[];
    readonly isExternal?: boolean;
  }

  export interface ListOutput extends PaginatedResponse<Stakeholder> {}

  export interface GetInput {
    readonly id: string;
  }

  export interface GetOutput {
    readonly stakeholder: Stakeholder;
    readonly assignments: RACIAssignment[];
    readonly workload: StakeholderWorkload;
    readonly comments: Comment[];
  }

  export interface StakeholderWorkload {
    readonly totalTasks: number;
    readonly responsibleTasks: number;
    readonly accountableTasks: number;
    readonly consultedTasks: number;
    readonly informedTasks: number;
    readonly overallocatedTasks: number;
    readonly workloadScore: number; // 0-100
  }

  export interface CreateInput extends CreateStakeholderInput {}

  export interface CreateOutput {
    readonly stakeholder: Stakeholder;
  }

  export interface UpdateInput extends UpdateStakeholderInput {
    readonly id: string;
  }

  export interface UpdateOutput {
    readonly stakeholder: Stakeholder;
  }

  export interface DeleteInput {
    readonly id: string;
    readonly force?: boolean;
    readonly reassignTo?: string; // Transfer assignments to another stakeholder
  }

  export interface DeleteOutput {
    readonly success: boolean;
    readonly reassignedAssignments: number;
  }

  export interface BulkCreateInput {
    readonly stakeholders: readonly CreateStakeholderInput[];
  }

  export interface BulkCreateOutput {
    readonly stakeholders: readonly Stakeholder[];
    readonly created: number;
    readonly failed: number;
  }

  export interface ImportInput {
    readonly matrixId?: string;
    readonly projectId?: string;
    readonly csvData: string;
    readonly mapping: StakeholderImportMapping;
  }

  export interface StakeholderImportMapping {
    readonly nameColumn: string;
    readonly emailColumn?: string;
    readonly roleColumn?: string;
    readonly departmentColumn?: string;
  }

  export interface ImportOutput {
    readonly stakeholders: readonly Stakeholder[];
    readonly imported: number;
    readonly skipped: number;
    readonly errors: readonly string[];
  }
}

// ============================================================================
// RACI Assignment API Types
// ============================================================================

/**
 * RACI Assignment router input/output types
 */
export namespace AssignmentAPI {
  export interface ListInput extends PaginationParams {
    readonly matrixId: string;
    readonly taskId?: string;
    readonly stakeholderId?: string;
    readonly role?: RACIRole[];
  }

  export interface ListOutput extends PaginatedResponse<RACIAssignment> {}

  export interface GetInput {
    readonly taskId: string;
    readonly stakeholderId: string;
  }

  export interface GetOutput {
    readonly assignment: RACIAssignment | null;
    readonly task: Task;
    readonly stakeholder: Stakeholder;
    readonly validationIssues: readonly string[];
  }

  export interface CreateInput extends CreateRACIAssignmentInput {}

  export interface CreateOutput {
    readonly assignment: RACIAssignment;
    readonly validationResult: ValidationResult;
  }

  export interface UpdateInput extends UpdateRACIAssignmentInput {
    readonly taskId: string;
    readonly stakeholderId: string;
  }

  export interface UpdateOutput {
    readonly assignment: RACIAssignment;
    readonly validationResult: ValidationResult;
  }

  export interface DeleteInput {
    readonly taskId: string;
    readonly stakeholderId: string;
  }

  export interface DeleteOutput {
    readonly success: boolean;
    readonly validationResult: ValidationResult;
  }

  export interface BulkAssignInput extends BulkRACIAssignmentInput {}

  export interface BulkAssignOutput {
    readonly assignments: readonly RACIAssignment[];
    readonly created: number;
    readonly updated: number;
    readonly validationResult: ValidationResult;
  }

  export interface GetMatrixAssignmentsInput {
    readonly matrixId: string;
  }

  export interface GetMatrixAssignmentsOutput {
    readonly assignments: readonly RACIAssignment[];
    readonly matrix: RACIMatrix;
  }

  export interface RACIMatrix {
    readonly matrixId: string;
    readonly tasks: readonly Task[];
    readonly stakeholders: readonly Stakeholder[];
    readonly assignments: Record<string, Record<string, RACIRole | null>>; // taskId -> stakeholderId -> role
  }

  export interface CopyAssignmentsInput {
    readonly fromTaskId: string;
    readonly toTaskIds: readonly string[];
    readonly roles?: RACIRole[]; // Only copy specific roles
  }

  export interface CopyAssignmentsOutput {
    readonly assignments: readonly RACIAssignment[];
    readonly copied: number;
  }
}

// ============================================================================
// Validation API Types
// ============================================================================

/**
 * Validation router input/output types
 */
export namespace ValidationAPI {
  export interface ValidateMatrixInput {
    readonly matrixId: string;
    readonly includeWarnings?: boolean;
  }

  export interface ValidateMatrixOutput {
    readonly validationResult: ValidationResult;
  }

  export interface ValidateAssignmentInput {
    readonly taskId: string;
    readonly stakeholderId: string;
    readonly role: RACIRole;
  }

  export interface ValidateAssignmentOutput {
    readonly isValid: boolean;
    readonly issues: readonly string[];
    readonly suggestions: readonly string[];
  }

  export interface GetValidationRulesInput {}

  export interface GetValidationRulesOutput {
    readonly rules: readonly ValidationRule[];
  }

  export interface ValidationRule {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly severity: ValidationSeverity;
    readonly category: string;
    readonly isEnabled: boolean;
  }

  export interface UpdateValidationRulesInput {
    readonly matrixId: string;
    readonly rules: readonly {
      readonly id: string;
      readonly isEnabled: boolean;
    }[];
  }

  export interface UpdateValidationRulesOutput {
    readonly success: boolean;
  }
}

// ============================================================================
// Export API Types
// ============================================================================

/**
 * Export router input/output types
 */
export namespace ExportAPI {
  export interface ExportMatrixInput {
    readonly matrixId: string;
    readonly options: ExportOptions;
  }

  export interface ExportMatrixOutput {
    readonly exportResult: ExportResult;
  }

  export interface GetExportsInput {
    readonly matrixId: string;
  }

  export interface GetExportsOutput {
    readonly exports: readonly ExportResult[];
  }

  export interface DownloadExportInput {
    readonly exportId: string;
  }

  export interface DownloadExportOutput {
    readonly fileUrl: string;
    readonly fileName: string;
    readonly contentType: string;
  }

  export interface DeleteExportInput {
    readonly exportId: string;
  }

  export interface DeleteExportOutput {
    readonly success: boolean;
  }

  export interface GetExportTemplatesInput {}

  export interface GetExportTemplatesOutput {
    readonly templates: readonly ExportTemplate[];
  }

  export interface ExportTemplate {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly format: string;
    readonly options: ExportOptions;
  }
}

// ============================================================================
// Comment API Types
// ============================================================================

/**
 * Comment router input/output types
 */
export namespace CommentAPI {
  export interface ListInput extends PaginationParams {
    readonly taskId?: string;
    readonly stakeholderId?: string;
    readonly assignmentId?: string;
    readonly isResolved?: boolean;
  }

  export interface ListOutput extends PaginatedResponse<Comment> {}

  export interface GetInput {
    readonly id: string;
  }

  export interface GetOutput {
    readonly comment: Comment;
    readonly replies: readonly Comment[];
  }

  export interface CreateInput {
    readonly content: string;
    readonly taskId?: string;
    readonly stakeholderId?: string;
    readonly assignmentId?: string;
    readonly parentCommentId?: string;
    readonly mentions?: readonly string[];
  }

  export interface CreateOutput {
    readonly comment: Comment;
  }

  export interface UpdateInput {
    readonly id: string;
    readonly content?: string;
    readonly isResolved?: boolean;
  }

  export interface UpdateOutput {
    readonly comment: Comment;
  }

  export interface DeleteInput {
    readonly id: string;
  }

  export interface DeleteOutput {
    readonly success: boolean;
  }
}

// ============================================================================
// Collaboration API Types
// ============================================================================

/**
 * Real-time collaboration API types
 */
export namespace CollaborationAPI {
  export interface JoinSessionInput {
    readonly matrixId: string;
    readonly userName: string;
  }

  export interface JoinSessionOutput {
    readonly session: CollaborationSession;
  }

  export interface LeaveSessionInput {
    readonly sessionId: string;
  }

  export interface LeaveSessionOutput {
    readonly success: boolean;
  }

  export interface UpdateCursorInput {
    readonly sessionId: string;
    readonly taskId: string;
    readonly stakeholderId: string;
    readonly x: number;
    readonly y: number;
  }

  export interface UpdateCursorOutput {
    readonly success: boolean;
  }

  export interface GetActiveSessionsInput {
    readonly matrixId: string;
  }

  export interface GetActiveSessionsOutput {
    readonly sessions: readonly CollaborationSession[];
  }

  export interface BroadcastChangeInput {
    readonly matrixId: string;
    readonly changeType: CollaborationChangeType;
    readonly data: unknown;
  }

  export interface BroadcastChangeOutput {
    readonly success: boolean;
  }

  export type CollaborationChangeType = 
    | 'assignment_created'
    | 'assignment_updated'
    | 'assignment_deleted'
    | 'task_created'
    | 'task_updated'
    | 'task_deleted'
    | 'stakeholder_created'
    | 'stakeholder_updated'
    | 'stakeholder_deleted'
    | 'comment_created'
    | 'matrix_updated';
}

// ============================================================================
// Analytics API Types
// ============================================================================

/**
 * Analytics and reporting API types
 */
export namespace AnalyticsAPI {
  export interface GetMatrixStatsInput {
    readonly matrixId: string;
    readonly dateRange?: {
      readonly start: Date;
      readonly end: Date;
    };
  }

  export interface GetMatrixStatsOutput {
    readonly stats: MatrixStatistics;
  }

  export interface MatrixStatistics {
    readonly taskDistribution: Record<string, number>;
    readonly roleDistribution: Record<RACIRole, number>;
    readonly stakeholderWorkload: readonly StakeholderWorkloadStat[];
    readonly completionRate: number;
    readonly validationScore: number;
    readonly activityTimeline: readonly ActivityPoint[];
  }

  export interface StakeholderWorkloadStat {
    readonly stakeholderId: string;
    readonly stakeholderName: string;
    readonly totalAssignments: number;
    readonly roleBreakdown: Record<RACIRole, number>;
    readonly workloadScore: number;
  }

  export interface ActivityPoint {
    readonly date: Date;
    readonly activity: number;
    readonly changeType: string;
  }

  export interface GetProjectStatsInput {
    readonly projectId: string;
  }

  export interface GetProjectStatsOutput {
    readonly stats: ProjectStatistics;
  }

  export interface ProjectStatistics {
    readonly totalMatrices: number;
    readonly totalTasks: number;
    readonly totalStakeholders: number;
    readonly averageValidationScore: number;
    readonly matrixCompletion: readonly MatrixCompletionStat[];
  }

  export interface MatrixCompletionStat {
    readonly matrixId: string;
    readonly matrixName: string;
    readonly completionPercentage: number;
    readonly validationScore: number;
    readonly lastActivity: Date;
  }
}

// ============================================================================
// WebSocket Event Types
// ============================================================================

/**
 * Real-time WebSocket event types
 */
export namespace WebSocketEvents {
  export interface BaseEvent {
    readonly type: string;
    readonly timestamp: Date;
    readonly userId: string;
    readonly matrixId: string;
  }

  export interface AssignmentChangedEvent extends BaseEvent {
    readonly type: 'assignment_changed';
    readonly assignment: RACIAssignment;
    readonly changeType: 'created' | 'updated' | 'deleted';
  }

  export interface TaskChangedEvent extends BaseEvent {
    readonly type: 'task_changed';
    readonly task: Task;
    readonly changeType: 'created' | 'updated' | 'deleted';
  }

  export interface StakeholderChangedEvent extends BaseEvent {
    readonly type: 'stakeholder_changed';
    readonly stakeholder: Stakeholder;
    readonly changeType: 'created' | 'updated' | 'deleted';
  }

  export interface CursorMovedEvent extends BaseEvent {
    readonly type: 'cursor_moved';
    readonly session: CollaborationSession;
  }

  export interface UserJoinedEvent extends BaseEvent {
    readonly type: 'user_joined';
    readonly session: CollaborationSession;
  }

  export interface UserLeftEvent extends BaseEvent {
    readonly type: 'user_left';
    readonly sessionId: string;
  }

  export interface ValidationUpdatedEvent extends BaseEvent {
    readonly type: 'validation_updated';
    readonly validationResult: ValidationResult;
  }

  export interface CommentAddedEvent extends BaseEvent {
    readonly type: 'comment_added';
    readonly comment: Comment;
  }

  export type WebSocketEvent = 
    | AssignmentChangedEvent
    | TaskChangedEvent
    | StakeholderChangedEvent
    | CursorMovedEvent
    | UserJoinedEvent
    | UserLeftEvent
    | ValidationUpdatedEvent
    | CommentAddedEvent;
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if API response is successful
 */
export function isAPISuccess<T>(response: APIResponse<T>): response is APISuccessResponse<T> {
  return response.success === true;
}

/**
 * Type guard to check if API response is an error
 */
export function isAPIError(response: APIResponse): response is APIErrorResponse {
  return response.success === false;
}

/**
 * Type guard to check if WebSocket event is of specific type
 */
export function isWebSocketEvent<T extends WebSocketEvents.WebSocketEvent>(
  event: WebSocketEvents.WebSocketEvent,
  type: T['type']
): event is T {
  return event.type === type;
}