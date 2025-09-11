/**
 * Repository Type Definitions
 * 
 * Provides proper TypeScript types for repository method return types,
 * eliminating 'as any' casts when working with Prisma queries and relations.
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
  RACIRole,
  TaskStatus,
  TaskPriority,
  TaskCategory,
  StakeholderRole,
  Department,
  ProjectStatus,
} from './raci';

import type {
  AuditLogMetadata,
  ProjectSettings,
  TemplateData,
} from './prisma-json';

// ============================================================================
// Enhanced Entity Types with Relations
// ============================================================================

/**
 * Stakeholder with all possible relations and computed fields
 */
export interface StakeholderWithAssignments extends Stakeholder {
  readonly project?: ProjectSummary;
  readonly createdBy?: UserSummary;
  readonly raciAssignments?: RaciAssignmentWithTask[];
  readonly comments?: CommentWithAuthor[];
  readonly _count?: {
    readonly raciAssignments: number;
    readonly comments: number;
  };
}

/**
 * Task with all possible relations and computed fields
 */
export interface TaskWithAssignments extends Task {
  readonly project?: ProjectSummary;
  readonly createdBy?: UserSummary;
  readonly raciAssignments?: RaciAssignmentWithStakeholder[];
  readonly comments?: CommentWithAuthor[];
  readonly _count?: {
    readonly raciAssignments: number;
    readonly comments: number;
  };
}

/**
 * Project with comprehensive relations
 */
export interface ProjectWithRelations extends Project {
  readonly organization?: OrganizationSummary;
  readonly createdBy?: UserSummary;
  readonly stakeholders?: StakeholderSummary[];
  readonly tasks?: TaskSummary[];
  readonly templates?: TemplateSummary[];
  readonly auditLogs?: AuditLogWithUser[];
  readonly _count?: {
    readonly stakeholders: number;
    readonly tasks: number;
    readonly templates: number;
    readonly auditLogs: number;
  };
}

/**
 * RACI Assignment with related entities
 */
export interface RaciAssignmentWithRelations extends RaciAssignment {
  readonly task?: TaskSummary;
  readonly stakeholder?: StakeholderSummary;
}

/**
 * RACI Assignment specifically with Task relation
 */
export interface RaciAssignmentWithTask extends RaciAssignment {
  readonly task: TaskSummary;
}

/**
 * RACI Assignment specifically with Stakeholder relation
 */
export interface RaciAssignmentWithStakeholder extends RaciAssignment {
  readonly stakeholder: StakeholderSummary;
}

/**
 * Comment with author information
 */
export interface CommentWithAuthor extends Comment {
  readonly author: UserSummary;
  readonly task?: TaskSummary;
  readonly stakeholder?: StakeholderSummary;
}

/**
 * Audit log with user information
 */
export interface AuditLogWithUser extends Omit<AuditLog, 'metadata'> {
  readonly user?: UserSummary;
  readonly project?: ProjectSummary;
  readonly metadata?: AuditLogMetadata;
}

/**
 * Template with typed data
 */
export interface TemplateWithTypedData extends Omit<Template, 'data'> {
  readonly data: TemplateData;
  readonly project?: ProjectSummary;
}

/**
 * User with organization
 */
export interface UserWithOrganization extends User {
  readonly organization: OrganizationSummary;
}

// ============================================================================
// Summary Types for Relations
// ============================================================================

/**
 * Project summary for relations
 */
export interface ProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly status: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Task summary for relations
 */
export interface TaskSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly category: string | null;
  readonly priority: string;
  readonly status: string;
  readonly dueDate: Date | null;
  readonly order: number | null;
}

/**
 * Stakeholder summary for relations
 */
export interface StakeholderSummary {
  readonly id: string;
  readonly name: string;
  readonly email: string | null;
  readonly role: string | null;
  readonly department: string | null;
  readonly team: string | null;
  readonly isActive: boolean;
  readonly color: string | null;
}

/**
 * User summary for relations
 */
export interface UserSummary {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
  readonly avatar: string | null;
  readonly role: string;
  readonly isActive: boolean;
}

/**
 * Organization summary for relations
 */
export interface OrganizationSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly domain: string | null;
}

/**
 * Template summary for relations
 */
export interface TemplateSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly category: string | null;
  readonly isPublic: boolean;
}

// ============================================================================
// Repository Method Return Types
// ============================================================================

/**
 * Paginated response wrapper for repository queries
 */
export interface RepositoryPaginatedResponse<T> {
  readonly data: readonly T[];
  readonly total: number;
  readonly hasMore: boolean;
}

/**
 * Query options for repository methods
 */
export interface RepositoryQueryOptions<TOrderBy = Record<string, 'asc' | 'desc'>> {
  readonly pagination?: {
    readonly skip?: number;
    readonly take?: number;
  };
  readonly orderBy?: TOrderBy;
  readonly include?: Record<string, boolean | object>;
}

/**
 * Project repository return types
 */
export namespace ProjectRepository {
  export type FindByIdResult = Project | null;
  export type FindByIdWithRelationsResult = ProjectWithRelations | null;
  export type FindManyResult = readonly Project[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<ProjectWithRelations>;
  export type CreateResult = Project;
  export type UpdateResult = Project;
  export type DeleteResult = Project;
  export type CountResult = number;
  export type CreateManyResult = readonly Project[];
  export type UpdateManyResult = readonly Project[];
  export type DeleteManyResult = readonly Project[];
  export type ArchiveResult = Project;
  export type ArchiveManyResult = readonly Project[];
  export type FindByOrganizationResult = RepositoryPaginatedResponse<ProjectWithRelations>;
  export type FindByCreatorResult = RepositoryPaginatedResponse<ProjectWithRelations>;
}

/**
 * Task repository return types
 */
export namespace TaskRepository {
  export type FindByIdResult = Task | null;
  export type FindByIdWithRelationsResult = TaskWithAssignments | null;
  export type FindManyResult = readonly Task[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<TaskWithAssignments>;
  export type CreateResult = Task;
  export type UpdateResult = Task;
  export type DeleteResult = Task;
  export type CountResult = number;
  export type CreateManyResult = readonly Task[];
  export type UpdateManyResult = readonly Task[];
  export type DeleteManyResult = readonly Task[];
  export type FindByProjectResult = RepositoryPaginatedResponse<TaskWithAssignments>;
  export type FindByStatusResult = readonly Task[];
  export type FindByPriorityResult = readonly Task[];
  export type UpdateStatusResult = Task;
  export type ReorderResult = readonly Task[];
}

/**
 * Stakeholder repository return types
 */
export namespace StakeholderRepository {
  export type FindByIdResult = Stakeholder | null;
  export type FindByIdWithRelationsResult = StakeholderWithAssignments | null;
  export type FindManyResult = readonly Stakeholder[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<StakeholderWithAssignments>;
  export type CreateResult = Stakeholder;
  export type UpdateResult = Stakeholder;
  export type DeleteResult = Stakeholder;
  export type CountResult = number;
  export type CreateManyResult = readonly Stakeholder[];
  export type UpdateManyResult = readonly Stakeholder[];
  export type DeleteManyResult = readonly Stakeholder[];
  export type FindByProjectResult = RepositoryPaginatedResponse<StakeholderWithAssignments>;
  export type FindByEmailResult = Stakeholder | null;
  export type FindByDepartmentResult = readonly Stakeholder[];
  export type DeactivateResult = Stakeholder;
  export type ActivateResult = Stakeholder;
}

/**
 * Assignment repository return types
 */
export namespace AssignmentRepository {
  export type FindByIdResult = RaciAssignment | null;
  export type FindByIdWithRelationsResult = RaciAssignmentWithRelations | null;
  export type FindManyResult = readonly RaciAssignment[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<RaciAssignmentWithRelations>;
  export type CreateResult = RaciAssignment;
  export type UpdateResult = RaciAssignment;
  export type DeleteResult = RaciAssignment;
  export type CountResult = number;
  export type CreateManyResult = readonly RaciAssignment[];
  export type UpdateManyResult = readonly RaciAssignment[];
  export type DeleteManyResult = readonly RaciAssignment[];
  export type FindByTaskResult = readonly RaciAssignmentWithStakeholder[];
  export type FindByStakeholderResult = readonly RaciAssignmentWithTask[];
  export type FindByTaskAndStakeholderResult = RaciAssignment | null;
  export type FindByRoleResult = readonly RaciAssignmentWithRelations[];
  export type BulkAssignResult = readonly RaciAssignment[];
  export type BulkUnassignResult = number;
  export type GetMatrixDataResult = MatrixData;
}

/**
 * Matrix data structure for complete RACI matrix
 */
export interface MatrixData {
  readonly tasks: readonly TaskWithAssignments[];
  readonly stakeholders: readonly StakeholderWithAssignments[];
  readonly assignments: readonly RaciAssignmentWithRelations[];
  readonly assignmentMatrix: Record<string, Record<string, RACIRole | null>>; // taskId -> stakeholderId -> role
}

/**
 * User repository return types
 */
export namespace UserRepository {
  export type FindByIdResult = User | null;
  export type FindByIdWithRelationsResult = UserWithOrganization | null;
  export type FindManyResult = readonly User[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<UserWithOrganization>;
  export type CreateResult = User;
  export type UpdateResult = User;
  export type DeleteResult = User;
  export type CountResult = number;
  export type FindByEmailResult = User | null;
  export type FindByOrganizationResult = readonly User[];
  export type DeactivateResult = User;
  export type ActivateResult = User;
}

/**
 * Comment repository return types
 */
export namespace CommentRepository {
  export type FindByIdResult = Comment | null;
  export type FindByIdWithRelationsResult = CommentWithAuthor | null;
  export type FindManyResult = readonly Comment[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<CommentWithAuthor>;
  export type CreateResult = Comment;
  export type UpdateResult = Comment;
  export type DeleteResult = Comment;
  export type CountResult = number;
  export type FindByTaskResult = readonly CommentWithAuthor[];
  export type FindByStakeholderResult = readonly CommentWithAuthor[];
  export type FindByAuthorResult = readonly CommentWithAuthor[];
}

/**
 * Template repository return types
 */
export namespace TemplateRepository {
  export type FindByIdResult = Template | null;
  export type FindByIdWithRelationsResult = TemplateWithTypedData | null;
  export type FindManyResult = readonly Template[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<TemplateWithTypedData>;
  export type CreateResult = Template;
  export type UpdateResult = Template;
  export type DeleteResult = Template;
  export type CountResult = number;
  export type FindByCategoryResult = readonly TemplateWithTypedData[];
  export type FindPublicResult = readonly TemplateWithTypedData[];
  export type FindByProjectResult = readonly TemplateWithTypedData[];
}

/**
 * Audit log repository return types
 */
export namespace AuditLogRepository {
  export type FindByIdResult = AuditLog | null;
  export type FindByIdWithRelationsResult = AuditLogWithUser | null;
  export type FindManyResult = readonly AuditLog[];
  export type FindManyWithOptionsResult = RepositoryPaginatedResponse<AuditLogWithUser>;
  export type CreateResult = AuditLog;
  export type CountResult = number;
  export type FindByEntityResult = readonly AuditLogWithUser[];
  export type FindByUserResult = readonly AuditLogWithUser[];
  export type FindByProjectResult = readonly AuditLogWithUser[];
  export type FindByActionResult = readonly AuditLogWithUser[];
  export type FindByDateRangeResult = readonly AuditLogWithUser[];
  export type GetTimelineStatsResult = readonly TimelineStats[];
}

/**
 * Timeline statistics for audit analytics
 */
export interface TimelineStats {
  readonly date: Date;
  readonly count: number;
  readonly actions: Record<string, number>;
}

// ============================================================================
// Input Types for Repository Methods
// ============================================================================

/**
 * Where clause types for different entities
 */
export interface ProjectWhereInput {
  readonly id?: string;
  readonly name?: { contains: string; mode?: 'insensitive' };
  readonly status?: string | { in: readonly string[] };
  readonly organizationId?: string;
  readonly createdById?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface TaskWhereInput {
  readonly id?: string;
  readonly name?: { contains: string; mode?: 'insensitive' };
  readonly description?: { contains: string; mode?: 'insensitive' };
  readonly category?: string | { in: readonly string[] };
  readonly priority?: string | { in: readonly string[] };
  readonly status?: string | { in: readonly string[] };
  readonly projectId?: string;
  readonly createdById?: string;
  readonly dueDate?: { gte?: Date; lte?: Date };
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface StakeholderWhereInput {
  readonly id?: string;
  readonly name?: { contains: string; mode?: 'insensitive' };
  readonly email?: string | { contains: string; mode?: 'insensitive' };
  readonly role?: string | { in: readonly string[] };
  readonly department?: string | { in: readonly string[] };
  readonly team?: string | { in: readonly string[] };
  readonly isActive?: boolean;
  readonly projectId?: string;
  readonly createdById?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface RaciAssignmentWhereInput {
  readonly id?: string;
  readonly role?: string | { in: readonly string[] };
  readonly taskId?: string;
  readonly stakeholderId?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface UserWhereInput {
  readonly id?: string;
  readonly email?: string | { contains: string; mode?: 'insensitive' };
  readonly name?: { contains: string; mode?: 'insensitive' };
  readonly role?: string | { in: readonly string[] };
  readonly isActive?: boolean;
  readonly organizationId?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface CommentWhereInput {
  readonly id?: string;
  readonly content?: { contains: string; mode?: 'insensitive' };
  readonly taskId?: string;
  readonly stakeholderId?: string;
  readonly authorId?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
  readonly updatedAt?: { gte?: Date; lte?: Date };
}

export interface AuditLogWhereInput {
  readonly id?: string;
  readonly action?: string | { in: readonly string[] };
  readonly entityType?: string | { in: readonly string[] };
  readonly entityId?: string;
  readonly userId?: string;
  readonly projectId?: string;
  readonly createdAt?: { gte?: Date; lte?: Date };
}

/**
 * Order by types for different entities
 */
export interface ProjectOrderBy {
  readonly id?: 'asc' | 'desc';
  readonly name?: 'asc' | 'desc';
  readonly status?: 'asc' | 'desc';
  readonly createdAt?: 'asc' | 'desc';
  readonly updatedAt?: 'asc' | 'desc';
}

export interface TaskOrderBy {
  readonly id?: 'asc' | 'desc';
  readonly name?: 'asc' | 'desc';
  readonly category?: 'asc' | 'desc';
  readonly priority?: 'asc' | 'desc';
  readonly status?: 'asc' | 'desc';
  readonly dueDate?: 'asc' | 'desc';
  readonly order?: 'asc' | 'desc';
  readonly createdAt?: 'asc' | 'desc';
  readonly updatedAt?: 'asc' | 'desc';
}

export interface StakeholderOrderBy {
  readonly id?: 'asc' | 'desc';
  readonly name?: 'asc' | 'desc';
  readonly email?: 'asc' | 'desc';
  readonly role?: 'asc' | 'desc';
  readonly department?: 'asc' | 'desc';
  readonly team?: 'asc' | 'desc';
  readonly isActive?: 'asc' | 'desc';
  readonly createdAt?: 'asc' | 'desc';
  readonly updatedAt?: 'asc' | 'desc';
}

export interface RaciAssignmentOrderBy {
  readonly id?: 'asc' | 'desc';
  readonly role?: 'asc' | 'desc';
  readonly createdAt?: 'asc' | 'desc';
  readonly updatedAt?: 'asc' | 'desc';
}

// ============================================================================
// Type Utilities and Helpers
// ============================================================================

/**
 * Extract entity type from repository result
 */
export type ExtractEntityType<T> = T extends RepositoryPaginatedResponse<infer U>
  ? U
  : T extends readonly (infer U)[]
  ? U
  : T extends infer U | null
  ? U
  : never;

/**
 * Make all fields optional except specified required fields
 */
export type PartialExcept<T, K extends keyof T> = Partial<T> & Pick<T, K>;

/**
 * Repository create input type helper
 */
export type CreateInput<T, TRequired extends keyof T = never> = Omit<
  T,
  'id' | 'createdAt' | 'updatedAt'
> & {
  readonly [K in TRequired]: T[K];
};

/**
 * Repository update input type helper
 */
export type UpdateInput<T> = Partial<
  Omit<T, 'id' | 'createdAt' | 'updatedAt'>
>;

/**
 * Repository include options type helper
 */
export type IncludeOptions<T> = {
  readonly [K in keyof T]?: boolean | object;
};

/**
 * Repository select options type helper
 */
export type SelectOptions<T> = {
  readonly [K in keyof T]?: boolean;
};

// ============================================================================
// Transaction Types
// ============================================================================

/**
 * Database client types for transaction support
 */
export type DatabaseClient = Prisma.TransactionClient;
export type TransactionCallback<T> = (tx: DatabaseClient) => Promise<T>;

/**
 * Transaction options
 */
export interface TransactionOptions {
  readonly maxWait?: number;
  readonly timeout?: number;
  readonly isolationLevel?: Prisma.TransactionIsolationLevel;
}

// ============================================================================
// Repository Interface Base Types
// ============================================================================

/**
 * Base repository interface that all repositories should implement
 */
export interface BaseRepository<
  TEntity,
  TCreateInput,
  TUpdateInput,
  TWhereInput,
  TOrderBy = Record<string, 'asc' | 'desc'>
> {
  create(data: TCreateInput, tx?: DatabaseClient): Promise<TEntity>;
  findById(id: string, tx?: DatabaseClient): Promise<TEntity | null>;
  findMany(where?: TWhereInput, tx?: DatabaseClient): Promise<readonly TEntity[]>;
  findManyWithOptions(
    where?: TWhereInput,
    options?: RepositoryQueryOptions<TOrderBy>,
    tx?: DatabaseClient
  ): Promise<RepositoryPaginatedResponse<TEntity>>;
  update(id: string, data: TUpdateInput, tx?: DatabaseClient): Promise<TEntity>;
  delete(id: string, tx?: DatabaseClient): Promise<TEntity>;
  count(where?: TWhereInput, tx?: DatabaseClient): Promise<number>;
}

/**
 * Extended repository interface with common additional methods
 */
export interface ExtendedRepository<
  TEntity,
  TCreateInput,
  TUpdateInput,
  TWhereInput,
  TOrderBy = Record<string, 'asc' | 'desc'>
> extends BaseRepository<TEntity, TCreateInput, TUpdateInput, TWhereInput, TOrderBy> {
  createMany(data: readonly TCreateInput[], tx?: DatabaseClient): Promise<readonly TEntity[]>;
  updateMany(
    updates: readonly { id: string; data: TUpdateInput }[],
    tx?: DatabaseClient
  ): Promise<readonly TEntity[]>;
  deleteMany(ids: readonly string[], tx?: DatabaseClient): Promise<readonly TEntity[]>;
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if result has relations
 */
export function hasRelations<T, R>(
  result: T | (T & R)
): result is T & R {
  return result !== null && typeof result === 'object';
}

/**
 * Type guard to check if result is paginated
 */
export function isPaginatedResponse<T>(
  result: T | RepositoryPaginatedResponse<T>
): result is RepositoryPaginatedResponse<T> {
  return (
    typeof result === 'object' &&
    result !== null &&
    'data' in result &&
    'total' in result &&
    'hasMore' in result
  );
}