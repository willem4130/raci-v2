/**
 * Zod Validation Schemas for RACI Matrix Pro
 * 
 * Comprehensive runtime validation schemas using Zod for all RACI domain types,
 * API inputs, and data transformations with strict type safety.
 */

import { z } from 'zod';
import { RACI_ROLES } from '../types/raci';

// ============================================================================
// CUID Validation Helper
// ============================================================================

/**
 * CUID validation regex - matches the format used by Prisma's cuid() function
 * Format: c + 24-character string (letters and numbers) = 25 total characters
 */
const CUID_REGEX = /^c[a-z0-9]{24}$/i;

/**
 * CUID validation schema - accepts both CUID and UUID formats for compatibility
 * Also accepts mock IDs for development
 */
export const CuidSchema = z.string().refine(
  (val) => CUID_REGEX.test(val) || z.string().uuid().safeParse(val).success || val.startsWith('mock-'),
  {
    message: 'Must be a valid CUID, UUID, or mock ID format',
  }
);

// ============================================================================
// Base Schemas
// ============================================================================

/**
 * Base entity schema with common fields
 */
export const BaseEntitySchema = z.object({
  id: CuidSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});

/**
 * Soft deletable entity schema
 */
export const SoftDeletableEntitySchema = BaseEntitySchema.extend({
  deletedAt: z.date().nullable(),
  isDeleted: z.boolean(),
});

/**
 * Auditable entity schema
 */
export const AuditableEntitySchema = BaseEntitySchema.extend({
  createdBy: CuidSchema,
  updatedBy: CuidSchema,
});

/**
 * Combined auditable and soft deletable schema
 */
export const AuditableSoftDeletableEntitySchema = AuditableEntitySchema.merge(
  SoftDeletableEntitySchema
);

// ============================================================================
// Enum Schemas
// ============================================================================

/**
 * RACI role validation schema
 */
export const RACIRoleSchema = z.enum(RACI_ROLES);

/**
 * Stakeholder role schema
 */
export const StakeholderRoleSchema = z.enum([
  'project_manager',
  'team_lead',
  'developer',
  'analyst',
  'designer',
  'qa_engineer',
  'architect',
  'business_owner',
  'consultant',
  'other',
]);

/**
 * Department schema - predefined departments
 */
export const DepartmentSchema = z.enum([
  'engineering',
  'product',
  'design',
  'marketing',
  'sales',
  'hr',
  'finance',
  'operations',
  'legal',
  'other',
]);

/**
 * Master role entity schema
 */
export const MasterRoleSchema = AuditableEntitySchema.extend({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  organizationId: CuidSchema,
});

/**
 * Master department entity schema
 */
export const MasterDepartmentSchema = AuditableEntitySchema.extend({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  organizationId: CuidSchema,
});

/**
 * Project role entity schema
 */
export const ProjectRoleSchema = AuditableEntitySchema.extend({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  projectId: CuidSchema,
  masterRoleId: CuidSchema.nullable().optional(),
});

/**
 * Project department entity schema
 */
export const ProjectDepartmentSchema = AuditableEntitySchema.extend({
  name: z.string().min(1).max(100).trim(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  projectId: CuidSchema,
  masterDepartmentId: CuidSchema.nullable().optional(),
});

/**
 * Task priority schema
 */
export const TaskPrioritySchema = z.enum(['low', 'medium', 'high', 'critical']);

/**
 * Task status schema
 */
export const TaskStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'completed',
  'on_hold',
  'cancelled',
]);

/**
 * Task category schema
 */
export const TaskCategorySchema = z.enum([
  'planning',
  'development',
  'testing',
  'deployment',
  'documentation',
  'review',
  'approval',
  'maintenance',
  'other',
]);

/**
 * Matrix template schema
 */
export const MatrixTemplateSchema = z.enum([
  'software_development',
  'marketing_campaign',
  'product_launch',
  'change_management',
  'event_planning',
  'custom',
]);

/**
 * Project status schema
 */
export const ProjectStatusSchema = z.enum([
  'planning',
  'active',
  'completed',
  'on_hold',
  'cancelled',
  'archived',
]);

/**
 * Export format schema
 */
export const ExportFormatSchema = z.enum(['excel', 'csv', 'pdf', 'json']);

/**
 * Validation severity schema
 */
export const ValidationSeveritySchema = z.enum(['error', 'warning', 'info']);

/**
 * Validation rule type schema
 */
export const ValidationRuleTypeSchema = z.enum([
  'single_accountable',
  'required_responsible',
  'no_assignments',
  'over_allocated',
  'missing_critical_role',
  'circular_dependency',
]);

// ============================================================================
// Core Entity Schemas
// ============================================================================

/**
 * Stakeholder entity schema
 */
export const StakeholderSchema = AuditableSoftDeletableEntitySchema.extend({
  name: z.string().min(1).max(100).trim(),
  email: z.string().email().nullable().optional(),
  role: StakeholderRoleSchema,
  department: DepartmentSchema,
  isExternal: z.boolean().default(false),
  organization: z.string().max(200).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color'),
});

/**
 * Task entity schema
 */
export const TaskSchema = AuditableSoftDeletableEntitySchema.extend({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).nullable().optional(),
  category: TaskCategorySchema,
  priority: TaskPrioritySchema.default('medium'),
  status: TaskStatusSchema.default('not_started'),
  estimatedHours: z.number().min(0).max(9999).nullable().optional(),
  actualHours: z.number().min(0).max(9999).nullable().optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  parentTaskId: CuidSchema.nullable().optional(),
  order: z.number().int().min(0).default(0),
  tags: z.array(z.string().min(1).max(50)).default([]),
  matrixId: CuidSchema,
});

/**
 * RACI assignment schema
 */
export const RACIAssignmentSchema = AuditableEntitySchema.extend({
  stakeholderId: CuidSchema,
  taskId: CuidSchema,
  role: RACIRoleSchema,
});

/**
 * Matrix settings schema
 */
export const MatrixSettingsSchema = z.object({
  enforceAccountableRule: z.boolean().default(true),
  requireResponsible: z.boolean().default(true),
  allowMultipleAccountable: z.boolean().default(false),
  showConfidenceScores: z.boolean().default(false),
  enableComments: z.boolean().default(true),
  enableAuditTrail: z.boolean().default(true),
  defaultTaskPriority: TaskPrioritySchema.default('medium'),
  colorScheme: z.enum(['default', 'colorblind', 'high_contrast']).default('default'),
});

/**
 * Matrix metadata schema
 */
export const MatrixMetadataSchema = z.object({
  totalTasks: z.number().int().min(0),
  totalStakeholders: z.number().int().min(0),
  totalAssignments: z.number().int().min(0),
  completionPercentage: z.number().min(0).max(100),
  lastActivityAt: z.date(),
  collaboratorCount: z.number().int().min(0),
  exportCount: z.number().int().min(0),
});

/**
 * Matrix entity schema
 */
export const MatrixSchema = AuditableSoftDeletableEntitySchema.extend({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(1000).nullable().optional(),
  template: MatrixTemplateSchema,
  projectId: CuidSchema,
  version: z.number().int().min(1).default(1),
  isActive: z.boolean().default(true),
  settings: MatrixSettingsSchema,
  metadata: MatrixMetadataSchema,
});

/**
 * Notification settings schema
 */
export const NotificationSettingsSchema = z.object({
  emailNotifications: z.boolean().default(true),
  assignmentChanges: z.boolean().default(true),
  matrixUpdates: z.boolean().default(true),
  weeklyDigest: z.boolean().default(false),
});

/**
 * Project settings schema
 */
export const ProjectSettingsSchema = z.object({
  defaultMatrixTemplate: MatrixTemplateSchema.default('custom'),
  sharedStakeholders: z.boolean().default(true),
  enableVersioning: z.boolean().default(true),
  requireApproval: z.boolean().default(false),
  notificationSettings: NotificationSettingsSchema,
});

/**
 * Project entity schema
 */
export const ProjectSchema = AuditableSoftDeletableEntitySchema.extend({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).nullable().optional(),
  status: ProjectStatusSchema.default('planning'),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  organizationId: CuidSchema.nullable().optional(),
  settings: ProjectSettingsSchema,
});

/**
 * Comment schema
 */
export const CommentSchema = AuditableSoftDeletableEntitySchema.extend({
  content: z.string().min(1).max(2000).trim(),
  taskId: CuidSchema.nullable().optional(),
  stakeholderId: CuidSchema.nullable().optional(),
  assignmentId: CuidSchema.nullable().optional(),
  parentCommentId: CuidSchema.nullable().optional(),
  mentions: z.array(CuidSchema).default([]),
  isResolved: z.boolean().default(false),
});

// ============================================================================
// Input Schemas (Create/Update)
// ============================================================================

/**
 * Master role creation schema
 */
export const CreateMasterRoleSchema = MasterRoleSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
});

/**
 * Master role update schema
 */
export const UpdateMasterRoleSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Master department creation schema
 */
export const CreateMasterDepartmentSchema = MasterDepartmentSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
});

/**
 * Master department update schema
 */
export const UpdateMasterDepartmentSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Project role creation schema
 */
export const CreateProjectRoleSchema = ProjectRoleSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
});

/**
 * Project role update schema
 */
export const UpdateProjectRoleSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  masterRoleId: CuidSchema.nullable().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Project department creation schema
 */
export const CreateProjectDepartmentSchema = ProjectDepartmentSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
});

/**
 * Project department update schema
 */
export const UpdateProjectDepartmentSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  description: z.string().max(500).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
  masterDepartmentId: CuidSchema.nullable().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Save to master schemas - for promoting project items to master level
 */
export const SaveProjectRoleToMasterSchema = z.object({
  projectRoleId: CuidSchema,
  organizationId: CuidSchema,
  overwriteExisting: z.boolean().default(false),
});

export const SaveProjectDepartmentToMasterSchema = z.object({
  projectDepartmentId: CuidSchema,
  organizationId: CuidSchema,
  overwriteExisting: z.boolean().default(false),
});

/**
 * Stakeholder creation schema
 */
export const CreateStakeholderSchema = StakeholderSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  updatedBy: true,
  deletedAt: true,
  isDeleted: true,
});

/**
 * Stakeholder update schema
 */
export const UpdateStakeholderSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  email: z.string().email().nullable().optional(),
  role: StakeholderRoleSchema.optional(),
  department: DepartmentSchema.optional(),
  isExternal: z.boolean().optional(),
  organization: z.string().max(200).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Task creation schema
 */
export const CreateTaskSchema = TaskSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
  deletedAt: true,
  isDeleted: true,
}).refine(
  (data) => !data.endDate || !data.startDate || data.endDate >= data.startDate,
  { 
    message: 'End date must be after start date',
    path: ['endDate'],
  }
);

/**
 * Task update schema
 */
export const UpdateTaskSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  category: TaskCategorySchema.optional(),
  priority: TaskPrioritySchema.optional(),
  status: TaskStatusSchema.optional(),
  estimatedHours: z.number().min(0).max(9999).nullable().optional(),
  actualHours: z.number().min(0).max(9999).nullable().optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  parentTaskId: CuidSchema.nullable().optional(),
  order: z.number().int().min(0).optional(),
  tags: z.array(z.string().min(1).max(50)).optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * RACI assignment creation schema
 */
export const CreateRACIAssignmentSchema = RACIAssignmentSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  createdBy: true,
  updatedBy: true,
});

/**
 * RACI assignment update schema
 */
export const UpdateRACIAssignmentSchema = z.object({
  role: RACIRoleSchema.optional(),
  notes: z.string().max(500).nullable().optional(),
  confidence: z.number().int().min(1).max(5).optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Matrix creation schema
 */
export const CreateMatrixSchema = MatrixSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  updatedBy: true,
  deletedAt: true,
  isDeleted: true,
  version: true,
  metadata: true,
}).extend({
  settings: MatrixSettingsSchema.partial(),
});

/**
 * Matrix update schema
 */
export const UpdateMatrixSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(1000).nullable().optional(),
  template: MatrixTemplateSchema.optional(),
  isActive: z.boolean().optional(),
  settings: MatrixSettingsSchema.partial().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

/**
 * Project creation schema
 */
export const CreateProjectSchema = ProjectSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  updatedBy: true,
  deletedAt: true,
  isDeleted: true,
}).extend({
  settings: ProjectSettingsSchema.partial(),
  organizationId: CuidSchema.optional(), // Make organization optional for better UX
});

/**
 * Project update schema
 */
export const UpdateProjectSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  status: ProjectStatusSchema.optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  organizationId: CuidSchema.nullable().optional(),
  settings: ProjectSettingsSchema.partial().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);


/**
 * Comment creation schema
 */
export const CreateCommentSchema = CommentSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  updatedBy: true,
  deletedAt: true,
  isDeleted: true,
}).refine(
  (data) => data.taskId || data.stakeholderId || data.assignmentId,
  { message: 'Comment must be associated with a task, stakeholder, or assignment' }
);

/**
 * Comment update schema
 */
export const UpdateCommentSchema = z.object({
  content: z.string().min(1).max(2000).trim().optional(),
  isResolved: z.boolean().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
);

// ============================================================================
// Bulk Operation Schemas
// ============================================================================

/**
 * Bulk RACI assignment schema
 */
export const BulkRACIAssignmentSchema = z.object({
  assignments: z.array(CreateRACIAssignmentSchema).min(1).max(1000),
  replaceExisting: z.boolean().default(false),
});

/**
 * Bulk task creation schema
 */
export const BulkTaskCreationSchema = z.object({
  matrixId: CuidSchema,
  tasks: z.array(z.object({
    name: z.string().min(1).max(200).trim(),
    description: z.string().max(2000).nullable().optional(),
    category: TaskCategorySchema,
    priority: TaskPrioritySchema.default('medium'),
    status: TaskStatusSchema.default('not_started'),
    estimatedHours: z.number().min(0).max(9999).nullable().optional(),
    actualHours: z.number().min(0).max(9999).nullable().optional(),
    startDate: z.date().nullable().optional(),
    endDate: z.date().nullable().optional(),
    parentTaskId: CuidSchema.nullable().optional(),
    order: z.number().int().min(0).default(0),
    tags: z.array(z.string().min(1).max(50)).default([]),
  })).min(1).max(500),
  createdBy: CuidSchema,
});

/**
 * Bulk stakeholder creation schema
 */
export const BulkStakeholderCreationSchema = z.object({
  stakeholders: z.array(CreateStakeholderSchema).min(1).max(200),
});

// ============================================================================
// API Input/Output Schemas
// ============================================================================

/**
 * Pagination parameters schema
 */
export const PaginationParamsSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(10000).default(50), // Increased limit for RACI matrix operations
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================================================
// Enhanced Organization Filtering Schemas
// ============================================================================

/**
 * Project list input with organization filtering
 */
export const ProjectListInputSchema = PaginationParamsSchema.extend({
  search: z.string().min(1).max(200).optional(),
  status: z.array(ProjectStatusSchema).max(10).optional(),
  organizationId: CuidSchema.optional(),
  organizationSlug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/).optional(),
  includeArchived: z.boolean().default(false),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
}).refine(
  (data) => !(data.organizationId && data.organizationSlug),
  { message: 'Cannot specify both organizationId and organizationSlug' }
);

/**
 * Enhanced project creation with organization support
 */
export const EnhancedCreateProjectSchema = z.object({
  name: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).nullable().optional(),
  status: ProjectStatusSchema.optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  organizationId: CuidSchema.optional(),
  organizationSlug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/).optional(),
  settings: ProjectSettingsSchema.partial().optional(),
  createdBy: CuidSchema,
}).refine(
  (data) => !(data.organizationId && data.organizationSlug),
  { message: 'Cannot specify both organizationId and organizationSlug' }
);

/**
 * Enhanced project update with organization transfer support
 */
export const EnhancedUpdateProjectSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  status: ProjectStatusSchema.optional(),
  startDate: z.date().nullable().optional(),
  endDate: z.date().nullable().optional(),
  organizationId: CuidSchema.nullable().optional(),
  organizationSlug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/).optional(),
  settings: ProjectSettingsSchema.partial().optional(),
  updatedBy: CuidSchema,
}).refine(
  (data) => Object.keys(data).length > 1,
  { message: 'At least one field must be updated' }
).refine(
  (data) => !(data.organizationId && data.organizationSlug),
  { message: 'Cannot specify both organizationId and organizationSlug' }
);

/**
 * Organization project query schema
 */
export const OrganizationProjectQuerySchema = z.object({
  organizationId: CuidSchema.optional(),
  organizationSlug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/).optional(),
  includeArchived: z.boolean().default(false),
  limit: z.number().min(1).max(100).default(10),
}).refine(
  (data) => data.organizationId || data.organizationSlug,
  { message: 'Either organizationId or organizationSlug must be provided' }
).refine(
  (data) => !(data.organizationId && data.organizationSlug),
  { message: 'Cannot specify both organizationId and organizationSlug' }
);

/**
 * Organization statistics query schema
 */
export const OrganizationStatsQuerySchema = z.object({
  organizationId: CuidSchema,
  includeInactive: z.boolean().default(false),
  dateRange: z.object({
    start: z.date(),
    end: z.date(),
  }).optional(),
}).refine(
  (data) => !data.dateRange || data.dateRange.start <= data.dateRange.end,
  { message: 'Start date must be before or equal to end date' }
);

/**
 * Project transfer schema for moving between organizations
 */
export const ProjectTransferSchema = z.object({
  projectId: CuidSchema,
  targetOrganizationId: CuidSchema,
  transferStakeholders: z.boolean().default(true),
  transferRoles: z.boolean().default(true),
  transferDepartments: z.boolean().default(true),
  reason: z.string().min(10).max(500).optional(),
});

/**
 * Bulk project operations schema
 */
export const BulkProjectOperationSchema = z.object({
  projectIds: z.array(CuidSchema).min(1).max(50),
  operation: z.enum(['archive', 'activate', 'delete', 'transfer']),
  targetOrganizationId: CuidSchema.optional(),
  force: z.boolean().default(false),
}).refine(
  (data) => data.operation !== 'transfer' || data.targetOrganizationId,
  { message: 'targetOrganizationId is required for transfer operation' }
);

/**
 * Search parameters schema
 */
export const SearchParamsSchema = z.object({
  query: z.string().min(1).max(200).nullable().optional(),
  filters: z.record(z.unknown()).default({}),
  dateRange: z.object({
    start: z.date(),
    end: z.date(),
  }).refine(
    (data) => data.end >= data.start,
    { message: 'End date must be after start date' }
  ).nullable().optional(),
});

/**
 * Export options schema
 */
export const ExportOptionsSchema = z.object({
  format: ExportFormatSchema,
  includeMetadata: z.boolean().default(true),
  includeComments: z.boolean().default(true),
  includeAuditTrail: z.boolean().default(false),
  filterByStatus: z.array(TaskStatusSchema).nullable().optional(),
  filterByPriority: z.array(TaskPrioritySchema).nullable().optional(),
  groupByCategory: z.boolean().default(false),
  colorCoding: z.boolean().default(true),
});

/**
 * Validation issue schema
 */
export const ValidationIssueSchema = z.object({
  id: CuidSchema,
  ruleType: ValidationRuleTypeSchema,
  severity: ValidationSeveritySchema,
  message: z.string().min(1).max(500),
  taskId: CuidSchema.nullable().optional(),
  stakeholderId: CuidSchema.nullable().optional(),
  suggestions: z.array(z.string().max(200)).default([]),
});

/**
 * Validation summary schema
 */
export const ValidationSummarySchema = z.object({
  totalIssues: z.number().int().min(0),
  errorCount: z.number().int().min(0),
  warningCount: z.number().int().min(0),
  infoCount: z.number().int().min(0),
  tasksWithIssues: z.number().int().min(0),
  stakeholdersWithIssues: z.number().int().min(0),
  complianceScore: z.number().min(0).max(100),
});

/**
 * Validation result schema
 */
export const ValidationResultSchema = z.object({
  matrixId: CuidSchema,
  isValid: z.boolean(),
  validatedAt: z.date(),
  issues: z.array(ValidationIssueSchema),
  summary: ValidationSummarySchema,
});

// ============================================================================
// API Response Schemas
// ============================================================================

/**
 * API success response schema
 */
export const APISuccessResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    message: z.string().optional(),
    timestamp: z.date(),
  });

/**
 * API error response schema
 */
export const APIErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
  timestamp: z.date(),
});

/**
 * Paginated response schema
 */
export const PaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    hasNext: z.boolean(),
    hasPrev: z.boolean(),
  });

// ============================================================================
// Collaboration Schemas
// ============================================================================

/**
 * Cursor position schema
 */
export const CursorPositionSchema = z.object({
  taskId: CuidSchema,
  stakeholderId: CuidSchema,
  x: z.number(),
  y: z.number(),
});

/**
 * Collaboration session schema
 */
export const CollaborationSessionSchema = z.object({
  sessionId: CuidSchema,
  matrixId: CuidSchema,
  userId: z.string().uuid(),
  userName: z.string().min(1).max(100),
  cursorPosition: CursorPositionSchema.nullable(),
  connectedAt: z.date(),
  lastActivity: z.date(),
  isActive: z.boolean(),
});

// ============================================================================
// WebSocket Event Schemas
// ============================================================================

/**
 * Base WebSocket event schema
 */
export const BaseWebSocketEventSchema = z.object({
  type: z.string(),
  timestamp: z.date(),
  userId: z.string().uuid(),
  matrixId: CuidSchema,
});

/**
 * Assignment changed event schema
 */
export const AssignmentChangedEventSchema = BaseWebSocketEventSchema.extend({
  type: z.literal('assignment_changed'),
  assignment: RACIAssignmentSchema,
  changeType: z.enum(['created', 'updated', 'deleted']),
});

/**
 * Task changed event schema
 */
export const TaskChangedEventSchema = BaseWebSocketEventSchema.extend({
  type: z.literal('task_changed'),
  task: TaskSchema,
  changeType: z.enum(['created', 'updated', 'deleted']),
});

/**
 * Stakeholder changed event schema
 */
export const StakeholderChangedEventSchema = BaseWebSocketEventSchema.extend({
  type: z.literal('stakeholder_changed'),
  stakeholder: StakeholderSchema,
  changeType: z.enum(['created', 'updated', 'deleted']),
});

/**
 * User joined event schema
 */
export const UserJoinedEventSchema = BaseWebSocketEventSchema.extend({
  type: z.literal('user_joined'),
  session: CollaborationSessionSchema,
});

/**
 * User left event schema
 */
export const UserLeftEventSchema = BaseWebSocketEventSchema.extend({
  type: z.literal('user_left'),
  sessionId: CuidSchema,
});

// ============================================================================
// Custom Validation Rules
// ============================================================================

/**
 * Email validation with optional null
 */
export const OptionalEmailSchema = z
  .string()
  .email()
  .nullable()
  .optional()
  .transform((val) => val === '' ? null : val);

/**
 * CUID array validation  
 */
export const CuidArraySchema = z.array(CuidSchema);

/**
 * UUID array validation (deprecated - use CuidArraySchema)
 */
export const UUIDArraySchema = z.array(z.string().uuid());

/**
 * Non-empty string schema
 */
export const NonEmptyStringSchema = z.string().min(1).trim();

/**
 * Positive integer schema
 */
export const PositiveIntSchema = z.number().int().positive();

/**
 * Color hex schema
 */
export const HexColorSchema = z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color format');

/**
 * Percentage schema (0-100)
 */
export const PercentageSchema = z.number().min(0).max(100);

/**
 * Date range schema
 */
export const DateRangeSchema = z.object({
  start: z.date(),
  end: z.date(),
}).refine(
  (data) => data.end >= data.start,
  {
    message: 'End date must be after or equal to start date',
    path: ['end'],
  }
);

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Trim and validate string
 */
export const trimmedString = (minLength = 1, maxLength = 255) =>
  z.string().trim().min(minLength).max(maxLength);

// ============================================================================
// Organization Schemas
// ============================================================================

/**
 * Organization slug validation
 * - Must be URL-safe
 * - Lowercase letters, numbers, and hyphens only
 * - Cannot start or end with hyphen
 */
export const OrganizationSlugSchema = z.string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens. Cannot start or end with hyphen.'
  })
  .min(3, 'Slug must be at least 3 characters')
  .max(50, 'Slug cannot exceed 50 characters');

/**
 * Organization domain validation
 * - Optional domain for organization
 * - Must be valid domain format
 */
export const OrganizationDomainSchema = z.string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,}\.)*[a-zA-Z]{2,}$/, {
    message: 'Must be a valid domain name'
  })
  .nullable()
  .optional();

/**
 * Base organization schema
 */
export const OrganizationSchema = BaseEntitySchema.extend({
  name: trimmedString(1, 100),
  slug: OrganizationSlugSchema,
  description: z.string().max(500).nullable(),
  domain: OrganizationDomainSchema,
  settings: z.record(z.any()).nullable(),
});

/**
 * Create organization input schema
 */
export const CreateOrganizationSchema = z.object({
  name: trimmedString(1, 100),
  slug: OrganizationSlugSchema.optional(), // Auto-generated if not provided
  description: z.string().max(500).nullable().optional(),
  domain: OrganizationDomainSchema,
  settings: z.record(z.any()).optional(),
}).refine(
  (data) => {
    // Validate slug uniqueness would be handled at API level
    return true;
  },
  {
    message: 'Organization validation failed',
  }
);

/**
 * Update organization input schema
 */
export const UpdateOrganizationSchema = z.object({
  id: CuidSchema,
  name: trimmedString(1, 100).optional(),
  slug: OrganizationSlugSchema.optional(),
  description: z.string().max(500).nullable().optional(),
  domain: OrganizationDomainSchema,
  settings: z.record(z.any()).optional(),
}).refine(
  (data) => {
    // At least one field must be provided for update
    const { id, ...updateFields } = data;
    return Object.values(updateFields).some(value => value !== undefined);
  },
  {
    message: 'At least one field must be provided for update',
  }
);

/**
 * Organization search schema
 */
export const OrganizationSearchSchema = z.object({
  query: z.string().min(1).max(100).optional(),
  domain: z.string().max(100).optional(),
  includeInactive: z.boolean().default(false),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
}).extend({
  ...PaginationParamsSchema.shape,
});

/**
 * Organization deletion schema
 */
export const DeleteOrganizationSchema = z.object({
  id: CuidSchema,
  force: z.boolean().default(false),
  transferProjectsTo: CuidSchema.optional(),
}).refine(
  (data) => {
    // If not force delete, must specify where to transfer projects
    if (!data.force && !data.transferProjectsTo) {
      return false;
    }
    return true;
  },
  {
    message: 'Must specify transferProjectsTo when not force deleting, or set force: true',
    path: ['transferProjectsTo'],
  }
);

// ============================================================================
// Schema Transformations
// ============================================================================

/**
 * Transform empty strings to null
 */
export const emptyStringToNull = <T extends z.ZodType>(schema: T) =>
  z.preprocess((val) => val === '' ? null : val, schema);

/**
 * Transform string to number
 */
export const stringToNumber = z.preprocess((val) => {
  if (typeof val === 'string' && val.trim() !== '') {
    const num = Number(val);
    return isNaN(num) ? val : num;
  }
  return val;
}, z.number());

/**
 * Transform string to boolean
 */
export const stringToBoolean = z.preprocess((val) => {
  if (typeof val === 'string') {
    return val.toLowerCase() === 'true' || val === '1';
  }
  return val;
}, z.boolean());

// ============================================================================
// Schema Unions
// ============================================================================

/**
 * All entity schemas union
 */
export const EntitySchema = z.union([
  ProjectSchema,
  MatrixSchema,
  TaskSchema,
  StakeholderSchema,
  RACIAssignmentSchema,
  CommentSchema,
  OrganizationSchema,
]);

/**
 * All creation input schemas union
 */
export const CreateInputSchema = z.union([
  CreateProjectSchema,
  CreateMatrixSchema,
  CreateTaskSchema,
  CreateStakeholderSchema,
  CreateRACIAssignmentSchema,
  CreateCommentSchema,
  CreateOrganizationSchema,
]);

/**
 * All update input schemas union
 */
export const UpdateInputSchema = z.union([
  UpdateProjectSchema,
  UpdateMatrixSchema,
  UpdateTaskSchema,
  UpdateStakeholderSchema,
  UpdateRACIAssignmentSchema,
  UpdateCommentSchema,
  UpdateOrganizationSchema,
]);

/**
 * WebSocket event union
 */
export const WebSocketEventSchema = z.union([
  AssignmentChangedEventSchema,
  TaskChangedEventSchema,
  StakeholderChangedEventSchema,
  UserJoinedEventSchema,
  UserLeftEventSchema,
]);

// ============================================================================
// Export Schema Maps
// ============================================================================

/**
 * Map of entity names to their schemas
 */
export const ENTITY_SCHEMAS = {
  project: ProjectSchema,
  matrix: MatrixSchema,
  task: TaskSchema,
  stakeholder: StakeholderSchema,
  assignment: RACIAssignmentSchema,
  comment: CommentSchema,
  organization: OrganizationSchema,
} as const;

/**
 * Map of creation input schemas
 */
export const CREATE_SCHEMAS = {
  project: CreateProjectSchema,
  enhancedProject: EnhancedCreateProjectSchema,
  matrix: CreateMatrixSchema,
  task: CreateTaskSchema,
  stakeholder: CreateStakeholderSchema,
  assignment: CreateRACIAssignmentSchema,
  comment: CreateCommentSchema,
  organization: CreateOrganizationSchema,
} as const;

/**
 * Map of update input schemas
 */
export const UPDATE_SCHEMAS = {
  project: UpdateProjectSchema,
  enhancedProject: EnhancedUpdateProjectSchema,
  matrix: UpdateMatrixSchema,
  task: UpdateTaskSchema,
  stakeholder: UpdateStakeholderSchema,
  assignment: UpdateRACIAssignmentSchema,
  comment: UpdateCommentSchema,
  organization: UpdateOrganizationSchema,
} as const;

/**
 * Map of query input schemas for organization filtering
 */
export const QUERY_SCHEMAS = {
  projectList: ProjectListInputSchema,
  organizationProjects: OrganizationProjectQuerySchema,
  organizationStats: OrganizationStatsQuerySchema,
  projectTransfer: ProjectTransferSchema,
  bulkProjectOperation: BulkProjectOperationSchema,
} as const;