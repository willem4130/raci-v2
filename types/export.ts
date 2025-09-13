/**
 * Export Types for RACI Matrix Pro
 * 
 * Comprehensive TypeScript types for Excel export functionality,
 * supporting ExcelJS integration with SCEX brand colors and formatting.
 */

import { z } from 'zod';

// ============================================================================
// Core Export Types
// ============================================================================

/** SCEX Brand Colors */
export const SCEXColors = {
  CYAN: '#0693e3',
  PURPLE: '#9b51e0',
  LIGHT_CYAN: '#b3e5fc',
  LIGHT_PURPLE: '#e1bee7',
  WHITE: '#ffffff',
  LIGHT_GRAY: '#f5f5f5',
  DARK_GRAY: '#333333',
  BLACK: '#000000',
} as const;

/** RACI Role Colors for Excel cells */
export const RACIColors = {
  R: '#e74c3c', // Red for Responsible
  A: '#2ecc71', // Green for Accountable
  C: '#f39c12', // Orange for Consulted
  I: '#3498db', // Blue for Informed
} as const;

/** Export format options */
export type ExportFormat = 'xlsx' | 'csv' | 'pdf';

/** PDF-specific export formats */
export type PDFOrientation = 'portrait' | 'landscape';
export type PDFPaperSize = 'a4' | 'letter' | 'legal';
export type PDFQuality = 'draft' | 'standard' | 'high';

/** Export status tracking */
export type ExportStatus = 'pending' | 'processing' | 'completed' | 'failed';

/** Export priority levels */
export type ExportPriority = 'low' | 'medium' | 'high' | 'urgent';

// ============================================================================
// Excel Styling Configuration
// ============================================================================

/** Excel cell alignment options */
export interface ExcelAlignment {
  horizontal?: 'left' | 'center' | 'right';
  vertical?: 'top' | 'middle' | 'bottom';
  wrapText?: boolean;
  indent?: number;
}

/** Excel font configuration */
export interface ExcelFont {
  name?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
}

/** Excel border configuration */
export interface ExcelBorder {
  top?: { style: string; color?: string };
  left?: { style: string; color?: string };
  bottom?: { style: string; color?: string };
  right?: { style: string; color?: string };
}

/** Excel cell styling */
export interface ExcelCellStyle {
  font?: ExcelFont;
  fill?: {
    type: 'pattern';
    pattern: string;
    fgColor?: { argb: string };
    bgColor?: { argb: string };
  };
  alignment?: ExcelAlignment;
  border?: ExcelBorder;
  numFmt?: string;
}

/** Pre-defined Excel styles for different cell types */
export interface ExcelStylesConfig {
  header: ExcelCellStyle;
  subHeader: ExcelCellStyle;
  taskName: ExcelCellStyle;
  stakeholderName: ExcelCellStyle;
  raciCell: Record<'R' | 'A' | 'C' | 'I', ExcelCellStyle>;
  metadata: ExcelCellStyle;
  border: ExcelCellStyle;
}

// ============================================================================
// Export Options and Configuration
// ============================================================================

/** Excel export specific options */
export interface ExcelExportOptions {
  /** Include project metadata sheet */
  includeMetadata: boolean;
  /** Include validation results sheet */
  includeValidation: boolean;
  /** Include stakeholder workload analysis */
  includeWorkload: boolean;
  /** Apply SCEX brand colors */
  useBrandColors: boolean;
  /** Enable Excel filters */
  enableFilters: boolean;
  /** Auto-fit column widths */
  autoFitColumns: boolean;
  /** Freeze header rows */
  freezeHeaders: boolean;
  /** Include charts and visualizations */
  includeCharts: boolean;
  /** Password protect the file */
  password?: string;
  /** Custom file name (without extension) */
  fileName?: string;
}

/** PDF-specific export options */
export interface PDFExportOptions {
  /** PDF orientation */
  orientation: PDFOrientation;
  /** Paper size */
  paperSize: PDFPaperSize;
  /** Export quality */
  quality: PDFQuality;
  /** Include title page */
  includeTitle: boolean;
  /** Include RACI legend */
  includeLegend: boolean;
  /** Include executive summary */
  includeSummary: boolean;
  /** Include signature page */
  includeSignatures: boolean;
  /** Watermark text (optional) */
  watermark?: string;
  /** Page header text */
  headerText?: string;
  /** Page footer text */
  footerText?: string;
  /** Show page numbers */
  showPageNumbers: boolean;
  /** Maximum rows per page */
  maxRowsPerPage: number;
  /** Compact table mode */
  compactMode: boolean;
}

/** Comprehensive export options schema */
export const ExportOptionsSchema = z.object({
  format: z.enum(['xlsx', 'csv', 'pdf']).default('xlsx'),
  includeMetadata: z.boolean().default(true),
  includeValidation: z.boolean().default(true),
  includeWorkload: z.boolean().default(true),
  useBrandColors: z.boolean().default(true),
  enableFilters: z.boolean().default(true),
  autoFitColumns: z.boolean().default(true),
  freezeHeaders: z.boolean().default(true),
  includeCharts: z.boolean().default(false),
  password: z.string().optional(),
  fileName: z.string().optional(),
  dateRange: z.object({
    start: z.date(),
    end: z.date(),
  }).optional(),
  selectedTasks: z.array(z.string().uuid()).optional(),
  selectedStakeholders: z.array(z.string().uuid()).optional(),
  // PDF-specific options
  pdfOrientation: z.enum(['portrait', 'landscape']).optional(),
  pdfPaperSize: z.enum(['a4', 'letter', 'legal']).optional(),
  pdfQuality: z.enum(['draft', 'standard', 'high']).optional(),
  includeTitle: z.boolean().optional(),
  includeLegend: z.boolean().optional(),
  includeSummary: z.boolean().optional(),
  includeSignatures: z.boolean().optional(),
  watermark: z.string().optional(),
  maxRowsPerPage: z.number().min(1).max(50).optional(),
  compactMode: z.boolean().optional(),
});

export type ExportOptions = z.infer<typeof ExportOptionsSchema>;

// ============================================================================
// Export Progress and Status
// ============================================================================

/** Export progress tracking */
export interface ExportProgress {
  /** Unique export ID */
  exportId: string;
  /** Current status */
  status: ExportStatus;
  /** Progress percentage (0-100) */
  progress: number;
  /** Current step description */
  currentStep: string;
  /** Total steps */
  totalSteps: number;
  /** Started timestamp */
  startedAt: Date;
  /** Estimated completion time */
  estimatedCompletion?: Date;
  /** Error message if failed */
  error?: string;
}

/** Export result information */
export interface ExportResult {
  /** Export ID */
  exportId: string;
  /** Final status */
  status: ExportStatus;
  /** File size in bytes */
  fileSize: number;
  /** Download URL */
  downloadUrl: string;
  /** File name */
  fileName: string;
  /** Export format */
  format: ExportFormat;
  /** Export options used */
  options: ExportOptions;
  /** Created timestamp */
  createdAt: Date;
  /** Expiry date for download URL */
  expiresAt: Date;
  /** Processing time in milliseconds */
  processingTime: number;
}

// ============================================================================
// Matrix Data for Export
// ============================================================================

/** Task data for export */
export interface ExportTask {
  id: string;
  name: string;
  description?: string;
  category?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'not_started' | 'in_progress' | 'completed' | 'blocked';
  estimatedHours?: number;
  actualHours?: number;
  startDate?: Date;
  endDate?: Date;
  dueDate?: Date;
  order: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

/** Stakeholder data for export */
export interface ExportStakeholder {
  id: string;
  name: string;
  email?: string;
  role: string;
  department?: string;
  color?: string;
  isActive: boolean;
  workloadScore?: number;
  totalAssignments?: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Assignment data for export */
export interface ExportAssignment {
  id: string;
  taskId: string;
  stakeholderId: string;
  role: 'R' | 'A' | 'C' | 'I';
  notes?: string;
  confidence?: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Project metadata for export */
export interface ExportProjectMetadata {
  id: string;
  name: string;
  description?: string;
  status: 'planning' | 'active' | 'completed' | 'on_hold' | 'cancelled';
  startDate?: Date;
  endDate?: Date;
  organizationId?: string;
  createdAt: Date;
  updatedAt: Date;
  totalTasks: number;
  totalStakeholders: number;
  totalAssignments: number;
  completionPercentage: number;
  lastValidated?: Date;
}

/** Complete matrix data structure for export */
export interface ExportMatrixData {
  project: ExportProjectMetadata;
  tasks: ExportTask[];
  stakeholders: ExportStakeholder[];
  assignments: ExportAssignment[];
  validationResults?: {
    isValid: boolean;
    totalIssues: number;
    errorCount: number;
    warningCount: number;
    issues: Array<{
      id: string;
      type: 'error' | 'warning' | 'info';
      message: string;
      taskId?: string;
      stakeholderId?: string;
    }>;
    lastValidated: Date;
  };
  workloadAnalysis?: {
    stakeholderId: string;
    stakeholderName: string;
    totalTasks: number;
    responsibleTasks: number;
    accountableTasks: number;
    consultedTasks: number;
    informedTasks: number;
    workloadScore: number;
    isOverallocated: boolean;
  }[];
}

// ============================================================================
// Export Request and Response Types
// ============================================================================

/** Export request payload */
export interface ExportRequest {
  matrixId: string;
  options: ExportOptions;
  requestedBy: string;
  priority?: ExportPriority;
  notifyOnComplete?: boolean;
  notificationEmail?: string;
}

/** Export queue item */
export interface ExportQueueItem extends ExportRequest {
  exportId: string;
  status: ExportStatus;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  progress: ExportProgress;
  result?: ExportResult;
}

/** Export history entry */
export interface ExportHistoryEntry {
  exportId: string;
  matrixId: string;
  fileName: string;
  format: ExportFormat;
  fileSize: number;
  status: ExportStatus;
  requestedBy: string;
  createdAt: Date;
  downloadCount: number;
  lastDownloaded?: Date;
  expiresAt: Date;
}

// ============================================================================
// Validation Schema for API
// ============================================================================

/** Export request validation schema */
export const ExportRequestSchema = z.object({
  matrixId: z.string().uuid(),
  options: ExportOptionsSchema,
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  notifyOnComplete: z.boolean().default(false),
  notificationEmail: z.string().email().optional(),
});

export type ValidatedExportRequest = z.infer<typeof ExportRequestSchema>;

// ============================================================================
// Error Types
// ============================================================================

/** Export error types */
export type ExportErrorType = 
  | 'MATRIX_NOT_FOUND'
  | 'INVALID_OPTIONS'
  | 'PROCESSING_FAILED'
  | 'FILE_GENERATION_FAILED'
  | 'UPLOAD_FAILED'
  | 'PERMISSION_DENIED'
  | 'QUOTA_EXCEEDED'
  | 'TIMEOUT';

/** Export error details */
export interface ExportError {
  type: ExportErrorType;
  message: string;
  details?: Record<string, any>;
  timestamp: Date;
  exportId?: string;
}

// ============================================================================
// Utility Types
// ============================================================================

/** Excel worksheet configuration */
export interface WorksheetConfig {
  name: string;
  index: number;
  isActive?: boolean;
  tabColor?: string;
  frozen?: {
    rows?: number;
    columns?: number;
  };
  filters?: boolean;
  protection?: {
    password?: string;
    selectLockedCells?: boolean;
    selectUnlockedCells?: boolean;
  };
}

/** Column configuration for Excel export */
export interface ColumnConfig {
  key: string;
  header: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  style?: ExcelCellStyle;
  formula?: string;
  validation?: {
    type: 'list' | 'whole' | 'decimal' | 'date' | 'time';
    allowBlank?: boolean;
    formula1?: string;
    formula2?: string;
    showErrorMessage?: boolean;
    errorTitle?: string;
    error?: string;
  };
}

/** Chart configuration for Excel export */
export interface ChartConfig {
  type: 'bar' | 'column' | 'line' | 'pie' | 'doughnut';
  title: string;
  position: {
    row: number;
    column: number;
    width: number;
    height: number;
  };
  dataRange: string;
  categoryRange?: string;
  colors?: string[];
}

// Export ExportData type that tests expect
export type ExportData = ExportMatrixData;