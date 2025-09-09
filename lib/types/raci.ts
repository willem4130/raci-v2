/**
 * Core RACI Matrix Types
 * 
 * Defines the fundamental types for RACI (Responsible, Accountable, Consulted, Informed)
 * matrix functionality with strict type safety and comprehensive domain modeling.
 */

// ============================================================================
// RACI Role Types
// ============================================================================

/**
 * RACI role enumeration
 * - R (Responsible): Person who performs the work
 * - A (Accountable): Person who is ultimately answerable for the work
 * - C (Consulted): Person who provides input and expertise
 * - I (Informed): Person who needs to be kept informed of progress
 */
export const RACI_ROLES = ['R', 'A', 'C', 'I'] as const;
export type RACIRole = typeof RACI_ROLES[number];

/**
 * RACI role metadata with display information
 */
export interface RACIRoleInfo {
  readonly role: RACIRole;
  readonly name: string;
  readonly description: string;
  readonly color: string;
  readonly bgColor: string;
  readonly priority: number; // For sorting and conflict resolution
}

/**
 * Complete RACI role definitions with metadata
 */
export const RACI_ROLE_DEFINITIONS: Record<RACIRole, RACIRoleInfo> = {
  R: {
    role: 'R',
    name: 'Responsible',
    description: 'Person who performs the work to complete the task',
    color: '#ffffff',
    bgColor: '#22c55e', // Green
    priority: 1,
  },
  A: {
    role: 'A',
    name: 'Accountable',
    description: 'Person who is ultimately answerable for completion',
    color: '#ffffff',
    bgColor: '#ef4444', // Red
    priority: 0, // Highest priority for validation
  },
  C: {
    role: 'C',
    name: 'Consulted',
    description: 'Person who provides input and expertise',
    color: '#ffffff',
    bgColor: '#f59e0b', // Orange
    priority: 2,
  },
  I: {
    role: 'I',
    name: 'Informed',
    description: 'Person who needs to be kept informed',
    color: '#ffffff',
    bgColor: '#3b82f6', // Blue
    priority: 3,
  },
} as const;

// ============================================================================
// Base Entity Types
// ============================================================================

/**
 * Base entity interface with common fields
 */
export interface BaseEntity {
  readonly id: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Entity with soft delete capability
 */
export interface SoftDeletableEntity extends BaseEntity {
  readonly deletedAt: Date | null;
  readonly isDeleted: boolean;
}

/**
 * Entity with audit trail
 */
export interface AuditableEntity extends BaseEntity {
  readonly createdBy: string;
  readonly updatedBy: string;
}

// ============================================================================
// Stakeholder Types
// ============================================================================

/**
 * Stakeholder role/position within organization
 */
export type StakeholderRole = 
  | 'project_manager'
  | 'team_lead'
  | 'developer'
  | 'analyst'
  | 'designer'
  | 'qa_engineer'
  | 'architect'
  | 'business_owner'
  | 'consultant'
  | 'other';

/**
 * Department/team categorization
 */
export type Department = 
  | 'engineering'
  | 'product'
  | 'design'
  | 'marketing'
  | 'sales'
  | 'hr'
  | 'finance'
  | 'operations'
  | 'legal'
  | 'other';

/**
 * Stakeholder entity representing team members and roles
 */
export interface Stakeholder extends AuditableEntity, SoftDeletableEntity {
  readonly name: string;
  readonly email: string | null;
  readonly role: StakeholderRole;
  readonly department: Department;
  readonly isExternal: boolean;
  readonly organization: string | null;
  readonly notes: string | null;
  readonly color: string; // For visual identification in matrix
}

/**
 * Stakeholder creation input (without generated fields)
 */
export type CreateStakeholderInput = Omit<
  Stakeholder,
  keyof BaseEntity | 'createdBy' | 'updatedBy' | 'deletedAt' | 'isDeleted'
> & {
  readonly createdBy: string;
};

/**
 * Stakeholder update input
 */
export type UpdateStakeholderInput = Partial<
  Omit<CreateStakeholderInput, 'createdBy'>
> & {
  readonly updatedBy: string;
};

// ============================================================================
// Task Types
// ============================================================================

/**
 * Task priority levels
 */
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

/**
 * Task status tracking
 */
export type TaskStatus = 'not_started' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';

/**
 * Task category for grouping and organization
 */
export type TaskCategory = 
  | 'planning'
  | 'development'
  | 'testing'
  | 'deployment'
  | 'documentation'
  | 'review'
  | 'approval'
  | 'maintenance'
  | 'other';

/**
 * Task entity representing work items in the RACI matrix
 */
export interface Task extends AuditableEntity, SoftDeletableEntity {
  readonly name: string;
  readonly description: string | null;
  readonly category: TaskCategory;
  readonly priority: TaskPriority;
  readonly status: TaskStatus;
  readonly estimatedHours: number | null;
  readonly actualHours: number | null;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly parentTaskId: string | null;
  readonly order: number; // For sorting in matrix
  readonly tags: readonly string[];
  readonly matrixId: string; // Foreign key to matrix
}

/**
 * Task creation input
 */
export type CreateTaskInput = Omit<
  Task,
  keyof BaseEntity | 'createdBy' | 'updatedBy' | 'deletedAt' | 'isDeleted'
> & {
  readonly createdBy: string;
};

/**
 * Task update input
 */
export type UpdateTaskInput = Partial<
  Omit<CreateTaskInput, 'createdBy' | 'matrixId'>
> & {
  readonly updatedBy: string;
};

// ============================================================================
// RACI Assignment Types
// ============================================================================

/**
 * RACI assignment linking stakeholder to task with specific role
 */
export interface RACIAssignment extends AuditableEntity {
  readonly stakeholderId: string;
  readonly taskId: string;
  readonly matrixId: string;
  readonly role: RACIRole;
  readonly notes: string | null;
  readonly confidence: number; // 1-5 scale for assignment confidence
}

/**
 * RACI assignment creation input
 */
export type CreateRACIAssignmentInput = Omit<
  RACIAssignment,
  keyof BaseEntity | 'createdBy' | 'updatedBy'
> & {
  readonly createdBy: string;
};

/**
 * RACI assignment update input
 */
export type UpdateRACIAssignmentInput = Partial<
  Pick<RACIAssignment, 'role' | 'notes' | 'confidence'>
> & {
  readonly updatedBy: string;
};

/**
 * Bulk assignment operation
 */
export interface BulkRACIAssignmentInput {
  readonly assignments: readonly CreateRACIAssignmentInput[];
  readonly replaceExisting: boolean;
}

// ============================================================================
// Matrix Types
// ============================================================================

/**
 * Matrix template types for common project patterns
 */
export type MatrixTemplate = 
  | 'software_development'
  | 'marketing_campaign'
  | 'product_launch'
  | 'change_management'
  | 'event_planning'
  | 'custom';

/**
 * RACI Matrix entity - the main container for tasks, stakeholders, and assignments
 */
export interface Matrix extends AuditableEntity, SoftDeletableEntity {
  readonly name: string;
  readonly description: string | null;
  readonly template: MatrixTemplate;
  readonly projectId: string;
  readonly version: number;
  readonly isActive: boolean;
  readonly settings: MatrixSettings;
  readonly metadata: MatrixMetadata;
}

/**
 * Matrix configuration settings
 */
export interface MatrixSettings {
  readonly enforceAccountableRule: boolean; // Only one Accountable per task
  readonly requireResponsible: boolean; // At least one Responsible per task
  readonly allowMultipleAccountable: boolean; // Override strict RACI rules
  readonly showConfidenceScores: boolean;
  readonly enableComments: boolean;
  readonly enableAuditTrail: boolean;
  readonly defaultTaskPriority: TaskPriority;
  readonly colorScheme: 'default' | 'colorblind' | 'high_contrast';
}

/**
 * Matrix metadata for analytics and reporting
 */
export interface MatrixMetadata {
  readonly totalTasks: number;
  readonly totalStakeholders: number;
  readonly totalAssignments: number;
  readonly completionPercentage: number;
  readonly lastActivityAt: Date;
  readonly collaboratorCount: number;
  readonly exportCount: number;
}

/**
 * Matrix creation input
 */
export type CreateMatrixInput = Omit<
  Matrix,
  keyof BaseEntity | 'createdBy' | 'updatedBy' | 'deletedAt' | 'isDeleted' | 'version' | 'metadata'
> & {
  readonly createdBy: string;
};

/**
 * Matrix update input
 */
export type UpdateMatrixInput = Partial<
  Omit<CreateMatrixInput, 'createdBy' | 'projectId'>
> & {
  readonly updatedBy: string;
};

// ============================================================================
// Project Types
// ============================================================================

/**
 * Project status
 */
export type ProjectStatus = 'planning' | 'active' | 'completed' | 'on_hold' | 'cancelled';

/**
 * Project entity containing multiple RACI matrices
 */
export interface Project extends AuditableEntity, SoftDeletableEntity {
  readonly name: string;
  readonly description: string | null;
  readonly status: ProjectStatus;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly organizationId: string | null;
  readonly settings: ProjectSettings;
}

/**
 * Project-level settings
 */
export interface ProjectSettings {
  readonly defaultMatrixTemplate: MatrixTemplate;
  readonly sharedStakeholders: boolean; // Share stakeholders across matrices
  readonly enableVersioning: boolean;
  readonly requireApproval: boolean;
  readonly notificationSettings: NotificationSettings;
}

/**
 * Notification preferences
 */
export interface NotificationSettings {
  readonly emailNotifications: boolean;
  readonly assignmentChanges: boolean;
  readonly matrixUpdates: boolean;
  readonly weeklyDigest: boolean;
}

// ============================================================================
// Validation Types
// ============================================================================

/**
 * RACI validation rule types
 */
export type ValidationRuleType = 
  | 'single_accountable'
  | 'required_responsible'
  | 'no_assignments'
  | 'over_allocated'
  | 'missing_critical_role'
  | 'circular_dependency';

/**
 * Validation severity levels
 */
export type ValidationSeverity = 'error' | 'warning' | 'info';

/**
 * Individual validation issue
 */
export interface ValidationIssue {
  readonly id: string;
  readonly ruleType: ValidationRuleType;
  readonly severity: ValidationSeverity;
  readonly message: string;
  readonly taskId: string | null;
  readonly stakeholderId: string | null;
  readonly suggestions: readonly string[];
}

/**
 * Complete validation result for a matrix
 */
export interface ValidationResult {
  readonly matrixId: string;
  readonly isValid: boolean;
  readonly validatedAt: Date;
  readonly issues: readonly ValidationIssue[];
  readonly summary: ValidationSummary;
}

/**
 * Validation summary statistics
 */
export interface ValidationSummary {
  readonly totalIssues: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly infoCount: number;
  readonly tasksWithIssues: number;
  readonly stakeholdersWithIssues: number;
  readonly complianceScore: number; // 0-100 percentage
}

// ============================================================================
// Export Types
// ============================================================================

/**
 * Export format options
 */
export type ExportFormat = 'excel' | 'csv' | 'pdf' | 'json';

/**
 * Export configuration
 */
export interface ExportOptions {
  readonly format: ExportFormat;
  readonly includeMetadata: boolean;
  readonly includeComments: boolean;
  readonly includeAuditTrail: boolean;
  readonly filterByStatus: readonly TaskStatus[] | null;
  readonly filterByPriority: readonly TaskPriority[] | null;
  readonly groupByCategory: boolean;
  readonly colorCoding: boolean;
}

/**
 * Export result
 */
export interface ExportResult {
  readonly id: string;
  readonly matrixId: string;
  readonly format: ExportFormat;
  readonly fileName: string;
  readonly fileUrl: string;
  readonly fileSize: number;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly downloadCount: number;
}

// ============================================================================
// Comment and Collaboration Types
// ============================================================================

/**
 * Comment on a specific RACI assignment
 */
export interface Comment extends AuditableEntity, SoftDeletableEntity {
  readonly content: string;
  readonly taskId: string | null;
  readonly stakeholderId: string | null;
  readonly assignmentId: string | null;
  readonly parentCommentId: string | null;
  readonly mentions: readonly string[]; // User IDs mentioned in comment
  readonly isResolved: boolean;
}

/**
 * Real-time collaboration session
 */
export interface CollaborationSession {
  readonly sessionId: string;
  readonly matrixId: string;
  readonly userId: string;
  readonly userName: string;
  readonly cursorPosition: CursorPosition | null;
  readonly connectedAt: Date;
  readonly lastActivity: Date;
  readonly isActive: boolean;
}

/**
 * Cursor position for real-time collaboration
 */
export interface CursorPosition {
  readonly taskId: string;
  readonly stakeholderId: string;
  readonly x: number;
  readonly y: number;
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Generic API response wrapper
 */
export interface APIResponse<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
  readonly timestamp: Date;
}

/**
 * Pagination parameters
 */
export interface PaginationParams {
  readonly page: number;
  readonly limit: number;
  readonly sortBy: string;
  readonly sortOrder: 'asc' | 'desc';
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
}

/**
 * Search and filter parameters
 */
export interface SearchParams {
  readonly query: string | null;
  readonly filters: Record<string, unknown>;
  readonly dateRange: DateRange | null;
}

/**
 * Date range filter
 */
export interface DateRange {
  readonly start: Date;
  readonly end: Date;
}

// ============================================================================
// Type Guards and Utilities
// ============================================================================

/**
 * Type guard to check if value is a valid RACI role
 */
export function isRACIRole(value: unknown): value is RACIRole {
  return typeof value === 'string' && RACI_ROLES.includes(value as RACIRole);
}

/**
 * Type guard to check if entity is soft deleted
 */
export function isDeleted(entity: SoftDeletableEntity): boolean {
  return entity.isDeleted || entity.deletedAt !== null;
}

/**
 * Type guard to check if validation issue is an error
 */
export function isValidationError(issue: ValidationIssue): boolean {
  return issue.severity === 'error';
}

/**
 * Extract entity ID type from entity
 */
export type EntityId<T extends BaseEntity> = T['id'];

/**
 * Extract non-readonly version of type
 */
export type Mutable<T> = {
  -readonly [P in keyof T]: T[P];
};

/**
 * Deep readonly type
 */
export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};