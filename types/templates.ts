/**
 * Template Types for RACI Matrix Pro
 * 
 * Comprehensive TypeScript definitions for RACI templates system with
 * advanced type safety, discriminated unions, and conditional types.
 */

import { z } from 'zod';

// ============================================================================
// Base Template Types
// ============================================================================

/** RACI role assignment type */
export type RaciRole = 'R' | 'A' | 'C' | 'I';

/** Template category for organization */
export type TemplateCategory = 
  | 'software-development'
  | 'marketing'
  | 'product-management'
  | 'change-management'
  | 'operations'
  | 'finance'
  | 'hr'
  | 'legal'
  | 'custom';

/** Template priority level */
export type TemplatePriority = 'low' | 'medium' | 'high' | 'critical';

/** Template status */
export type TemplateStatus = 'draft' | 'active' | 'archived' | 'deprecated';

/** Template complexity level */
export type TemplateComplexity = 'simple' | 'moderate' | 'complex';

// ============================================================================
// Template Content Types
// ============================================================================

/** Template task definition */
export interface TemplateTask {
  id: string;
  name: string;
  description?: string;
  category?: string;
  priority: TemplatePriority;
  estimatedHours?: number;
  tags: string[];
  order: number;
  dependencies?: string[]; // IDs of dependent tasks
  phase?: string;
  deliverables?: string[];
  acceptanceCriteria?: string[];
}

/** Template stakeholder definition */
export interface TemplateStakeholder {
  id: string;
  name: string;
  role: string;
  department?: string;
  description?: string;
  color?: string;
  skills?: string[];
  availability?: number; // 0-100 percentage
  order: number;
}

/** Template assignment definition */
export interface TemplateAssignment {
  id: string;
  taskId: string;
  stakeholderId: string;
  role: RaciRole;
  notes?: string;
  confidence?: number; // 1-10 scale
  isRequired: boolean;
}

/** Template metadata */
export interface TemplateMetadata {
  version: string;
  author: string;
  industry: string;
  organizationSize: 'startup' | 'small' | 'medium' | 'large' | 'enterprise';
  methodology?: string; // Agile, Waterfall, etc.
  compliance?: string[]; // Regulatory requirements
  bestPractices: string[];
  prerequisites?: string[];
  estimatedDuration: string; // "2-4 weeks", "3-6 months", etc.
  teamSize: string; // "5-10 people", etc.
  lastReviewed: string; // ISO date
  reviewedBy: string;
}

// ============================================================================
// Core Template Interface
// ============================================================================

/** Main template definition */
export interface RaciTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  tags: string[];
  isPublic: boolean;
  isBuiltIn: boolean;
  complexity: TemplateComplexity;
  status: TemplateStatus;
  
  // Content
  tasks: TemplateTask[];
  stakeholders: TemplateStakeholder[];
  assignments: TemplateAssignment[];
  
  // Metadata
  metadata: TemplateMetadata;
  
  // Usage statistics
  usageCount: number;
  rating: number; // 1-5 stars
  reviewCount: number;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  organizationId?: string;
}

// ============================================================================
// Template Creation & Customization
// ============================================================================

/** Template creation input */
export interface CreateTemplateInput {
  name: string;
  description: string;
  category: TemplateCategory;
  tags: string[];
  isPublic: boolean;
  complexity: TemplateComplexity;
  tasks: Omit<TemplateTask, 'id'>[];
  stakeholders: Omit<TemplateStakeholder, 'id'>[];
  assignments: Omit<TemplateAssignment, 'id'>[];
  metadata: Omit<TemplateMetadata, 'lastReviewed' | 'reviewedBy'>;
}

/** Template customization options */
export interface TemplateCustomization {
  projectName: string;
  projectDescription?: string;
  selectedTasks: string[]; // Task IDs to include
  selectedStakeholders: string[]; // Stakeholder IDs to include
  taskCustomizations: Record<string, Partial<TemplateTask>>;
  stakeholderCustomizations: Record<string, Partial<TemplateStakeholder>>;
  assignmentOverrides: TemplateAssignment[];
  additionalTasks: Omit<TemplateTask, 'id'>[];
  additionalStakeholders: Omit<TemplateStakeholder, 'id'>[];
}

/** Template application result */
export interface TemplateApplicationResult {
  projectId: string;
  templateId: string;
  appliedAt: Date;
  tasksCreated: number;
  stakeholdersCreated: number;
  assignmentsCreated: number;
  warnings: string[];
  errors: string[];
  customizations: TemplateCustomization;
}

// ============================================================================
// Template Gallery & Search
// ============================================================================

/** Template search filters */
export interface TemplateFilters {
  category?: TemplateCategory[];
  tags?: string[];
  complexity?: TemplateComplexity[];
  status?: TemplateStatus[];
  isBuiltIn?: boolean;
  isPublic?: boolean;
  minRating?: number;
  organizationId?: string;
  createdBy?: string;
  search?: string; // Text search in name/description
}

/** Template sort options */
export type TemplateSortBy = 
  | 'name'
  | 'category'
  | 'createdAt'
  | 'updatedAt'
  | 'usageCount'
  | 'rating'
  | 'complexity';

/** Template gallery query */
export interface TemplateQuery {
  filters: TemplateFilters;
  sortBy: TemplateSortBy;
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}

/** Template gallery response */
export interface TemplateGalleryResponse {
  templates: RaciTemplate[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  facets: {
    categories: Array<{ category: TemplateCategory; count: number }>;
    tags: Array<{ tag: string; count: number }>;
    complexity: Array<{ complexity: TemplateComplexity; count: number }>;
  };
}

// ============================================================================
// Template Preview & Analysis
// ============================================================================

/** Template preview data */
export interface TemplatePreview {
  template: RaciTemplate;
  matrix: {
    tasks: TemplateTask[];
    stakeholders: TemplateStakeholder[];
    assignments: TemplateAssignment[];
    coverage: number; // Percentage of task-stakeholder combinations filled
  };
  analysis: {
    taskDistribution: Record<TemplateCategory | string, number>;
    roleDistribution: Record<RaciRole, number>;
    workloadAnalysis: Array<{
      stakeholderId: string;
      stakeholderName: string;
      totalTasks: number;
      roleBreakdown: Record<RaciRole, number>;
      workloadScore: number;
    }>;
    complexityScore: number;
    estimatedEffort: {
      totalHours: number;
      phases: Array<{
        phase: string;
        hours: number;
        tasks: number;
      }>;
    };
  };
  validation: {
    isValid: boolean;
    warnings: Array<{
      type: 'missing_responsible' | 'multiple_accountable' | 'orphaned_task' | 'overallocated_stakeholder';
      message: string;
      taskId?: string;
      stakeholderId?: string;
    }>;
  };
}

// ============================================================================
// Template Import/Export
// ============================================================================

/** Template export format */
export type TemplateExportFormat = 'json' | 'excel' | 'csv' | 'yaml';

/** Template export options */
export interface TemplateExportOptions {
  format: TemplateExportFormat;
  includeMetadata: boolean;
  includeUsageStats: boolean;
  includeAnalysis: boolean;
  compression?: 'zip' | 'gzip';
}

/** Template export result */
export interface TemplateExportResult {
  exportId: string;
  format: TemplateExportFormat;
  fileName: string;
  fileSize: number;
  downloadUrl: string;
  expiresAt: Date;
  createdAt: Date;
}

/** Template import result */
export interface TemplateImportResult {
  importId: string;
  templatesImported: number;
  templatesSkipped: number;
  templatesUpdated: number;
  errors: Array<{
    templateName: string;
    error: string;
    line?: number;
  }>;
  warnings: string[];
  importedTemplateIds: string[];
}

// ============================================================================
// Template Validation
// ============================================================================

/** Template validation rule */
export interface TemplateValidationRule {
  id: string;
  name: string;
  description: string;
  severity: 'error' | 'warning' | 'info';
  check: (template: RaciTemplate) => boolean;
  message: (template: RaciTemplate) => string;
}

/** Template validation result */
export interface TemplateValidationResult {
  isValid: boolean;
  score: number; // 0-100
  issues: Array<{
    ruleId: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
    taskId?: string;
    stakeholderId?: string;
    assignmentId?: string;
  }>;
  suggestions: Array<{
    type: 'add_task' | 'add_stakeholder' | 'add_assignment' | 'modify_assignment';
    description: string;
    priority: TemplatePriority;
  }>;
}

// ============================================================================
// Template Builder Types
// ============================================================================

/** Template builder step */
export type TemplateBuilderStep = 
  | 'basic-info'
  | 'tasks'
  | 'stakeholders'
  | 'assignments'
  | 'metadata'
  | 'validation'
  | 'preview'
  | 'publish';

/** Template builder state */
export interface TemplateBuilderState {
  currentStep: TemplateBuilderStep;
  completedSteps: TemplateBuilderStep[];
  template: Partial<RaciTemplate>;
  validation: TemplateValidationResult | null;
  isDirty: boolean;
  errors: Record<string, string[]>;
}

/** Template builder action types */
export type TemplateBuilderAction = 
  | { type: 'SET_CURRENT_STEP'; payload: TemplateBuilderStep }
  | { type: 'COMPLETE_STEP'; payload: TemplateBuilderStep }
  | { type: 'UPDATE_TEMPLATE'; payload: Partial<RaciTemplate> }
  | { type: 'SET_VALIDATION'; payload: TemplateValidationResult }
  | { type: 'SET_ERRORS'; payload: Record<string, string[]> }
  | { type: 'RESET_BUILDER' }
  | { type: 'LOAD_TEMPLATE'; payload: RaciTemplate };

// ============================================================================
// Template Analytics
// ============================================================================

/** Template usage analytics */
export interface TemplateAnalytics {
  templateId: string;
  period: 'day' | 'week' | 'month' | 'year';
  metrics: {
    totalUsage: number;
    uniqueUsers: number;
    successfulApplications: number;
    averageCustomizationLevel: number; // 0-100%
    averageRating: number;
    conversionRate: number; // Preview to application rate
  };
  trends: Array<{
    date: string;
    usage: number;
    rating: number;
  }>;
  popularCustomizations: Array<{
    field: string;
    value: string;
    frequency: number;
  }>;
}

// ============================================================================
// Conditional Types & Utility Types
// ============================================================================

/** Extract template by category */
export type TemplateByCategory<T extends TemplateCategory> = RaciTemplate & {
  category: T;
};

/** Template with required metadata */
export type ValidatedTemplate = RaciTemplate & {
  metadata: Required<TemplateMetadata>;
  validation: TemplateValidationResult & { isValid: true };
};

/** Template creation payload based on category */
export type CategorySpecificTemplate<T extends TemplateCategory> = 
  T extends 'software-development' ? CreateTemplateInput & { 
    metadata: TemplateMetadata & { methodology: string }
  } :
  T extends 'marketing' ? CreateTemplateInput & {
    metadata: TemplateMetadata & { industry: string }
  } :
  CreateTemplateInput;

// ============================================================================
// Zod Schemas for Runtime Validation
// ============================================================================

/** Template task schema */
export const TemplateTaskSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  category: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  estimatedHours: z.number().positive().optional(),
  tags: z.array(z.string()),
  order: z.number().int().nonnegative(),
  dependencies: z.array(z.string().uuid()).optional(),
  phase: z.string().optional(),
  deliverables: z.array(z.string()).optional(),
  acceptanceCriteria: z.array(z.string()).optional(),
});

/** Template stakeholder schema */
export const TemplateStakeholderSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  role: z.string().min(1).max(100),
  department: z.string().optional(),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  skills: z.array(z.string()).optional(),
  availability: z.number().min(0).max(100).optional(),
  order: z.number().int().nonnegative(),
});

/** Template assignment schema */
export const TemplateAssignmentSchema = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid(),
  stakeholderId: z.string().uuid(),
  role: z.enum(['R', 'A', 'C', 'I']),
  notes: z.string().optional(),
  confidence: z.number().min(1).max(10).optional(),
  isRequired: z.boolean(),
});

/** Template metadata schema */
export const TemplateMetadataSchema = z.object({
  version: z.string(),
  author: z.string(),
  industry: z.string(),
  organizationSize: z.enum(['startup', 'small', 'medium', 'large', 'enterprise']),
  methodology: z.string().optional(),
  compliance: z.array(z.string()).optional(),
  bestPractices: z.array(z.string()),
  prerequisites: z.array(z.string()).optional(),
  estimatedDuration: z.string(),
  teamSize: z.string(),
  lastReviewed: z.string(),
  reviewedBy: z.string(),
});

/** Main template schema */
export const RaciTemplateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(1000),
  category: z.enum([
    'software-development',
    'marketing',
    'product-management',
    'change-management',
    'operations',
    'finance',
    'hr',
    'legal',
    'custom'
  ]),
  tags: z.array(z.string()),
  isPublic: z.boolean(),
  isBuiltIn: z.boolean(),
  complexity: z.enum(['simple', 'moderate', 'complex']),
  status: z.enum(['draft', 'active', 'archived', 'deprecated']),
  tasks: z.array(TemplateTaskSchema),
  stakeholders: z.array(TemplateStakeholderSchema),
  assignments: z.array(TemplateAssignmentSchema),
  metadata: TemplateMetadataSchema,
  usageCount: z.number().int().nonnegative(),
  rating: z.number().min(0).max(5),
  reviewCount: z.number().int().nonnegative(),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid(),
  organizationId: z.string().uuid().optional(),
});

/** Template creation input schema */
export const CreateTemplateInputSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().min(1).max(1000),
  category: z.enum([
    'software-development',
    'marketing',
    'product-management',
    'change-management',
    'operations',
    'finance',
    'hr',
    'legal',
    'custom'
  ]),
  tags: z.array(z.string()),
  isPublic: z.boolean(),
  complexity: z.enum(['simple', 'moderate', 'complex']),
  tasks: z.array(TemplateTaskSchema.omit({ id: true })),
  stakeholders: z.array(TemplateStakeholderSchema.omit({ id: true })),
  assignments: z.array(TemplateAssignmentSchema.omit({ id: true })),
  metadata: TemplateMetadataSchema.omit({ lastReviewed: true, reviewedBy: true }),
});

/** Template query schema */
export const TemplateQuerySchema = z.object({
  // Simplified schema for easier use
  category: z.string().optional(), // Single category as string, not array
  search: z.string().optional(),
  tags: z.array(z.string()).optional(),
  sortBy: z.enum(['name', 'category', 'createdAt', 'updatedAt', 'usageCount', 'rating', 'complexity']).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(10),
});

// ============================================================================
// Export all types for external use
// ============================================================================

export type {
  RaciRole,
  TemplateCategory,
  TemplatePriority,
  TemplateStatus,
  TemplateComplexity,
  TemplateTask,
  TemplateStakeholder,
  TemplateAssignment,
  TemplateMetadata,
  RaciTemplate,
  CreateTemplateInput,
  TemplateCustomization,
  TemplateApplicationResult,
  TemplateFilters,
  TemplateSortBy,
  TemplateQuery,
  TemplateGalleryResponse,
  TemplatePreview,
  TemplateExportFormat,
  TemplateExportOptions,
  TemplateExportResult,
  TemplateImportResult,
  TemplateValidationRule,
  TemplateValidationResult,
  TemplateBuilderStep,
  TemplateBuilderState,
  TemplateBuilderAction,
  TemplateAnalytics,
  TemplateByCategory,
  ValidatedTemplate,
  CategorySpecificTemplate,
};