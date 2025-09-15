/**
 * CSV Import/Export Types for RACI Matrix Pro
 * 
 * Comprehensive TypeScript types for CSV import/export functionality,
 * supporting data validation, conflict resolution, and round-trip compatibility.
 */

import { z } from 'zod';
import type { 
  Task, 
  Stakeholder, 
  RACIAssignment, 
  RACIRole, 
  TaskPriority, 
  TaskStatus, 
  StakeholderRole, 
  Department 
} from '@/lib/types/raci';

// ============================================================================
// Core CSV Types
// ============================================================================

/** CSV parsing status */
export type CSVParseStatus = 'idle' | 'parsing' | 'validating' | 'mapping' | 'complete' | 'error';

/** CSV import/export operation status */
export type CSVOperationStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

/** CSV import strategy for handling conflicts */
export type ConflictResolutionStrategy = 
  | 'skip'           // Skip conflicting records
  | 'update'         // Update existing records with new data
  | 'merge'          // Merge fields, prioritizing non-empty values
  | 'replace'        // Replace existing records entirely
  | 'create_version' // Create new version of matrix
  | 'manual';        // Require manual resolution

/** CSV field data types */
export type CSVFieldType = 
  | 'string'
  | 'number' 
  | 'boolean'
  | 'date'
  | 'enum'
  | 'array'
  | 'email'
  | 'url'
  | 'id';

/** CSV validation severity levels */
export type CSVValidationSeverity = 'error' | 'warning' | 'info';

// ============================================================================
// CSV Data Structure Types
// ============================================================================

/** Raw CSV data from parsing */
export interface RawCSVData {
  /** Original file information */
  file: {
    name: string;
    size: number;
    type: string;
    lastModified: number;
  };
  /** Parsed rows as key-value objects */
  rows: Record<string, any>[];
  /** Original header row */
  headers: string[];
  /** Parse metadata */
  meta: {
    delimiter: string;
    linebreak: string;
    aborted: boolean;
    truncated: boolean;
    cursor: number;
  };
  /** Parse errors if any */
  errors: Array<{
    type: string;
    code: string;
    message: string;
    row: number;
  }>;
}

/** Processed CSV row with validation */
export interface ProcessedCSVRow {
  /** Original row index */
  index: number;
  /** Original raw data */
  raw: Record<string, any>;
  /** Mapped and validated data */
  mapped: Record<string, any>;
  /** Row-specific validation issues */
  issues: CSVValidationIssue[];
  /** Whether this row is valid */
  isValid: boolean;
  /** Conflict information if any */
  conflict?: CSVConflict;
}

// ============================================================================
// Field Mapping Types
// ============================================================================

/** CSV field mapping definition */
export interface CSVFieldMapping {
  /** Source CSV column name */
  sourceField: string;
  /** Target data field name */
  targetField: string;
  /** Expected data type */
  dataType: CSVFieldType;
  /** Whether field is required */
  required: boolean;
  /** Default value if empty */
  defaultValue?: any;
  /** Custom transformation function */
  transform?: (value: any, row: Record<string, any>) => any;
  /** Validation rules */
  validation?: CSVFieldValidation;
  /** Field description for UI */
  description?: string;
}

/** Field validation configuration */
export interface CSVFieldValidation {
  /** Minimum length for strings */
  minLength?: number;
  /** Maximum length for strings */
  maxLength?: number;
  /** Regex pattern for validation */
  pattern?: RegExp;
  /** Allowed values for enum fields */
  allowedValues?: readonly string[];
  /** Custom validation function */
  custom?: (value: any, row: Record<string, any>) => boolean | string;
}

/** Column mapping strategy */
export interface ColumnMappingStrategy {
  /** Auto-map by exact header match */
  exactMatch: boolean;
  /** Auto-map by fuzzy header match */
  fuzzyMatch: boolean;
  /** Case-sensitive matching */
  caseSensitive: boolean;
  /** Custom mapping suggestions */
  suggestions: Record<string, string[]>;
  /** Required fields that must be mapped */
  requiredFields: string[];
}

// ============================================================================
// Validation Types
// ============================================================================

/** CSV validation issue */
export interface CSVValidationIssue {
  /** Issue ID for tracking */
  id: string;
  /** Row index where issue occurred */
  rowIndex: number;
  /** Field name with issue */
  fieldName: string;
  /** Issue severity */
  severity: CSVValidationSeverity;
  /** Issue type/category */
  type: CSVValidationIssueType;
  /** Human-readable message */
  message: string;
  /** Suggested fix if available */
  suggestion?: string;
  /** Current value causing the issue */
  currentValue?: any;
  /** Expected value or format */
  expectedValue?: any;
}

/** Types of CSV validation issues */
export type CSVValidationIssueType =
  | 'required_field_missing'
  | 'invalid_format'
  | 'invalid_enum_value'
  | 'duplicate_key'
  | 'referential_integrity'
  | 'data_type_mismatch'
  | 'constraint_violation'
  | 'business_rule_violation'
  | 'circular_reference'
  | 'orphaned_reference';

/** Validation summary */
export interface CSVValidationSummary {
  /** Total rows processed */
  totalRows: number;
  /** Valid rows count */
  validRows: number;
  /** Invalid rows count */
  invalidRows: number;
  /** Total issues found */
  totalIssues: number;
  /** Issues by severity */
  issuesBySeverity: Record<CSVValidationSeverity, number>;
  /** Issues by type */
  issuesByType: Record<CSVValidationIssueType, number>;
  /** Overall validation passed */
  isValid: boolean;
  /** Validation score (0-100) */
  score: number;
}

// ============================================================================
// Conflict Resolution Types
// ============================================================================

/** CSV import conflict */
export interface CSVConflict {
  /** Conflict ID */
  id: string;
  /** Row index with conflict */
  rowIndex: number;
  /** Type of conflict */
  type: CSVConflictType;
  /** Conflicting field name */
  fieldName: string;
  /** Existing value in database */
  existingValue: any;
  /** New value from CSV */
  newValue: any;
  /** Suggested resolution */
  suggestedResolution: ConflictResolutionStrategy;
  /** Available resolution options */
  availableResolutions: ConflictResolutionStrategy[];
  /** Conflict severity */
  severity: CSVValidationSeverity;
  /** User's chosen resolution */
  resolution?: ConflictResolutionStrategy;
  /** Additional context */
  context?: Record<string, any>;
}

/** Types of import conflicts */
export type CSVConflictType =
  | 'duplicate_id'
  | 'name_conflict'
  | 'email_conflict' 
  | 'assignment_conflict'
  | 'data_inconsistency'
  | 'referential_conflict'
  | 'version_conflict'
  | 'permission_conflict';

/** Conflict resolution result */
export interface ConflictResolutionResult {
  /** Conflict ID */
  conflictId: string;
  /** Chosen resolution strategy */
  strategy: ConflictResolutionStrategy;
  /** Resolution successful */
  success: boolean;
  /** Error message if failed */
  error?: string;
  /** Final resolved value */
  resolvedValue?: any;
  /** Additional changes made */
  sideEffects?: Array<{
    type: string;
    description: string;
    affectedRecords: string[];
  }>;
}

// ============================================================================
// Import Configuration Types
// ============================================================================

/** CSV import options */
export interface CSVImportOptions {
  /** Target matrix ID */
  matrixId: string;
  /** Import strategy */
  strategy: ConflictResolutionStrategy;
  /** Field mappings */
  fieldMappings: CSVFieldMapping[];
  /** Validation settings */
  validation: {
    /** Strict validation mode */
    strict: boolean;
    /** Allow partial imports */
    allowPartial: boolean;
    /** Maximum allowed errors */
    maxErrors: number;
    /** Skip empty rows */
    skipEmptyRows: boolean;
    /** Custom validation rules */
    customRules: Array<{
      name: string;
      description: string;
      validator: (row: ProcessedCSVRow, allRows: ProcessedCSVRow[]) => CSVValidationIssue[];
    }>;
  };
  /** Data transformation options */
  transformation: {
    /** Normalize text fields */
    normalizeText: boolean;
    /** Convert date formats */
    convertDates: boolean;
    /** Generate missing IDs */
    generateIds: boolean;
    /** Merge duplicate names */
    mergeDuplicates: boolean;
  };
  /** Progress tracking */
  tracking: {
    /** Enable progress updates */
    enabled: boolean;
    /** Update frequency (rows) */
    updateFrequency: number;
    /** Callback for progress updates */
    onProgress?: (progress: CSVImportProgress) => void;
  };
}

/** CSV import progress */
export interface CSVImportProgress {
  /** Import operation ID */
  operationId: string;
  /** Current status */
  status: CSVOperationStatus;
  /** Current phase */
  phase: CSVImportPhase;
  /** Progress percentage (0-100) */
  progress: number;
  /** Current step description */
  currentStep: string;
  /** Rows processed */
  rowsProcessed: number;
  /** Total rows to process */
  totalRows: number;
  /** Successful imports */
  successfulImports: number;
  /** Failed imports */
  failedImports: number;
  /** Conflicts encountered */
  conflictsEncountered: number;
  /** Start time */
  startedAt: Date;
  /** Estimated completion time */
  estimatedCompletion?: Date;
  /** Current processing speed (rows/second) */
  processingSpeed: number;
}

/** Import processing phases */
export type CSVImportPhase = 
  | 'parsing'
  | 'validating'
  | 'mapping'
  | 'conflict_detection'
  | 'conflict_resolution'
  | 'data_transformation'
  | 'database_insertion'
  | 'relationship_creation'
  | 'validation_final'
  | 'cleanup';

// ============================================================================
// Export Configuration Types
// ============================================================================

/** CSV export options */
export interface CSVExportOptions {
  /** Include headers in output */
  includeHeaders: boolean;
  /** Custom delimiter (default: comma) */
  delimiter: string;
  /** Line ending style */
  lineEnding: '\n' | '\r\n' | '\r';
  /** Quote style for fields */
  quoteStyle: 'minimal' | 'all' | 'non_numeric' | 'none';
  /** Date format string */
  dateFormat: string;
  /** Include metadata columns */
  includeMetadata: boolean;
  /** Include audit fields */
  includeAuditFields: boolean;
  /** Include soft-deleted records */
  includeSoftDeleted: boolean;
  /** Custom field selection */
  fieldSelection: {
    /** Include all fields */
    includeAll: boolean;
    /** Specific fields to include */
    includedFields: string[];
    /** Fields to exclude */
    excludedFields: string[];
  };
  /** Data filtering */
  filters: {
    /** Date range filter */
    dateRange?: {
      start: Date;
      end: Date;
      field: string;
    };
    /** Status filter */
    statusFilter?: string[];
    /** Priority filter */
    priorityFilter?: string[];
    /** Custom filter function */
    customFilter?: (record: any) => boolean;
  };
  /** Sort configuration */
  sorting: {
    /** Field to sort by */
    field: string;
    /** Sort direction */
    direction: 'asc' | 'desc';
  }[];
}

/** CSV export result */
export interface CSVExportResult {
  /** Operation ID */
  operationId: string;
  /** Export status */
  status: CSVOperationStatus;
  /** Generated CSV content */
  csvContent?: string;
  /** File information */
  file: {
    name: string;
    size: number;
    downloadUrl?: string;
    expiresAt?: Date;
  };
  /** Export statistics */
  statistics: {
    totalRecords: number;
    exportedRecords: number;
    skippedRecords: number;
    processingTime: number;
  };
  /** Error information */
  error?: {
    type: string;
    message: string;
    details?: Record<string, any>;
  };
}

// ============================================================================
// Template and Schema Types
// ============================================================================

/** CSV template for downloads */
export interface CSVTemplate {
  /** Template name */
  name: string;
  /** Template description */
  description: string;
  /** Template type */
  type: CSVTemplateType;
  /** Column definitions */
  columns: CSVColumnDefinition[];
  /** Sample data rows */
  sampleData: Record<string, any>[];
  /** Import instructions */
  instructions: string;
  /** Compatible versions */
  compatibleVersions: string[];
}

/** Template types */
export type CSVTemplateType = 
  | 'tasks'
  | 'stakeholders'
  | 'assignments'
  | 'full_matrix'
  | 'minimal'
  | 'custom';

/** Column definition for templates */
export interface CSVColumnDefinition {
  /** Column name/header */
  name: string;
  /** Column description */
  description: string;
  /** Data type */
  type: CSVFieldType;
  /** Is required field */
  required: boolean;
  /** Example values */
  examples: string[];
  /** Valid values for enums */
  validValues?: string[];
  /** Format specification */
  format?: string;
  /** Default value */
  defaultValue?: any;
}

// ============================================================================
// Validation Schemas
// ============================================================================

/** Validation schema for CSV field mapping */
export const CSVFieldMappingSchema = z.object({
  sourceField: z.string().min(1),
  targetField: z.string().min(1),
  dataType: z.enum(['string', 'number', 'boolean', 'date', 'enum', 'array', 'email', 'url', 'id']),
  required: z.boolean().default(false),
  defaultValue: z.any().optional(),
  description: z.string().optional(),
  validation: z.object({
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    pattern: z.instanceof(RegExp).optional(),
    allowedValues: z.array(z.string()).optional(),
  }).optional(),
});

/** Validation schema for CSV import options */
export const CSVImportOptionsSchema = z.object({
  matrixId: z.string().uuid(),
  strategy: z.enum(['skip', 'update', 'merge', 'replace', 'create_version', 'manual']).default('skip'),
  fieldMappings: z.array(CSVFieldMappingSchema),
  validation: z.object({
    strict: z.boolean().default(true),
    allowPartial: z.boolean().default(false),
    maxErrors: z.number().min(0).default(100),
    skipEmptyRows: z.boolean().default(true),
  }),
  transformation: z.object({
    normalizeText: z.boolean().default(true),
    convertDates: z.boolean().default(true),
    generateIds: z.boolean().default(true),
    mergeDuplicates: z.boolean().default(false),
  }),
  tracking: z.object({
    enabled: z.boolean().default(true),
    updateFrequency: z.number().min(1).default(10),
  }),
});

/** Validation schema for CSV export options */
export const CSVExportOptionsSchema = z.object({
  includeHeaders: z.boolean().default(true),
  delimiter: z.string().default(','),
  lineEnding: z.enum(['\n', '\r\n', '\r']).default('\n'),
  quoteStyle: z.enum(['minimal', 'all', 'non_numeric', 'none']).default('minimal'),
  dateFormat: z.string().default('YYYY-MM-DD'),
  includeMetadata: z.boolean().default(false),
  includeAuditFields: z.boolean().default(false),
  includeSoftDeleted: z.boolean().default(false),
  fieldSelection: z.object({
    includeAll: z.boolean().default(true),
    includedFields: z.array(z.string()).default([]),
    excludedFields: z.array(z.string()).default([]),
  }),
  filters: z.object({
    dateRange: z.object({
      start: z.date(),
      end: z.date(),
      field: z.string(),
    }).optional(),
    statusFilter: z.array(z.string()).optional(),
    priorityFilter: z.array(z.string()).optional(),
  }),
  sorting: z.array(z.object({
    field: z.string(),
    direction: z.enum(['asc', 'desc']),
  })).default([]),
});

// ============================================================================
// Utility Types
// ============================================================================

/** CSV operation result wrapper */
export interface CSVOperationResult<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  warnings: string[];
  metadata: {
    operationId: string;
    timestamp: Date;
    processingTime: number;
    recordsProcessed: number;
  };
}

/** CSV batch processing configuration */
export interface CSVBatchConfig {
  /** Batch size for processing */
  batchSize: number;
  /** Delay between batches (ms) */
  batchDelay: number;
  /** Maximum concurrent batches */
  maxConcurrency: number;
  /** Enable transaction rollback on error */
  transactional: boolean;
}

/** CSV history entry */
export interface CSVOperationHistory {
  /** Operation ID */
  operationId: string;
  /** Operation type */
  type: 'import' | 'export';
  /** Matrix ID */
  matrixId: string;
  /** User who performed operation */
  userId: string;
  /** Operation timestamp */
  timestamp: Date;
  /** Operation status */
  status: CSVOperationStatus;
  /** File information */
  fileInfo: {
    originalName: string;
    size: number;
    contentType: string;
  };
  /** Processing statistics */
  statistics: {
    recordsProcessed: number;
    successCount: number;
    errorCount: number;
    processingTime: number;
  };
  /** Options used */
  options: CSVImportOptions | CSVExportOptions;
  /** Error details if failed */
  error?: string;
}

// ============================================================================
// Type Guards and Utilities
// ============================================================================

/** Type guard for CSV validation issues */
export function isCSVValidationError(issue: CSVValidationIssue): boolean {
  return issue.severity === 'error';
}

/** Type guard for CSV conflicts */
export function hasCSVConflicts(row: ProcessedCSVRow): boolean {
  return row.conflict !== undefined;
}

/** Type guard for required field mappings */
export function isRequiredFieldMapping(mapping: CSVFieldMapping): boolean {
  return mapping.required;
}

/** Extract validation error from CSV operation result */
export type CSVValidationErrors<T> = Extract<CSVOperationResult<T>, { success: false }>['error'];

/** CSV operation success result */
export type CSVOperationSuccess<T> = Extract<CSVOperationResult<T>, { success: true }>['data'];

/** Deep readonly CSV types for immutability */
export type DeepReadonlyCSV<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonlyCSV<T[P]> : T[P];
};

// ============================================================================
// RACI Matrix Specific CSV Types
// ============================================================================

/** CSV Parse Result */
export interface CSVParseResult {
  data: ProcessedCSVRow[];
  errors: CSVValidationIssue[];
  warnings: string[];
  summary: CSVValidationSummary;
}

/** CSV Parse Options */
export interface CSVParseOptions {
  delimiter?: string;
  header?: boolean;
  skipEmptyLines?: boolean;
  transform?: (value: any, field: string) => any;
}

/** RACI Matrix CSV Row */
export interface RACIMatrixCSV {
  taskId?: string;
  taskName: string;
  taskDescription?: string;
  taskPriority?: string;
  taskStatus?: string;
  stakeholderId?: string;
  stakeholderName: string;
  stakeholderEmail?: string;
  stakeholderRole?: string;
  stakeholderDepartment?: string;
  raciRole: 'R' | 'A' | 'C' | 'I';
  notes?: string;
}

// Type exports for re-use
export type ValidatedCSVImportOptions = z.infer<typeof CSVImportOptionsSchema>;
export type ValidatedCSVExportOptions = z.infer<typeof CSVExportOptionsSchema>;
export type ValidatedCSVFieldMapping = z.infer<typeof CSVFieldMappingSchema>;