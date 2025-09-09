/**
 * tRPC Client Export for RACI Matrix Pro
 * 
 * Simplified import path for tRPC client usage throughout the application.
 * This file re-exports the main tRPC client and types for easier access.
 */

export { trpc } from './trpc/client';
export type { 
  RouterInputs, 
  RouterOutputs,
  
  // Project types
  ProjectListOutput,
  ProjectGetOutput,
  ProjectCreateInput,
  ProjectUpdateInput,
  
  // Task types
  TaskListOutput,
  TaskGetOutput,
  TaskCreateInput,
  TaskUpdateInput,
  
  // Stakeholder types
  StakeholderListOutput,
  StakeholderGetOutput,
  StakeholderCreateInput,
  StakeholderUpdateInput,
  
  // Assignment types
  AssignmentListOutput,
  AssignmentCreateInput,
  AssignmentUpdateInput,
  
  // Export types
  ExportMatrixInput,
  ExportMatrixOutput,
  ExportProgressInput,
  ExportProgressOutput,
  ExportResultInput,
  ExportResultOutput,
  ExportHistoryInput,
  ExportHistoryOutput,
  ExportTemplatesOutput,
  ExportQueueStatusOutput,
  
  // Template types
  TemplateGalleryInput,
  TemplateGalleryOutput,
  TemplateGetInput,
  TemplateGetOutput,
  TemplatePreviewInput,
  TemplatePreviewOutput,
  TemplateCreateInput,
  TemplateCreateOutput,
  TemplateUpdateInput,
  TemplateUpdateOutput,
  TemplateDeleteInput,
  TemplateDeleteOutput,
  TemplateApplyInput,
  TemplateApplyOutput,
  TemplateCategoriesOutput,
  TemplatePopularInput,
  TemplatePopularOutput,
  TemplateRateInput,
  TemplateRateOutput,
  TemplateAnalyticsInput,
  TemplateAnalyticsOutput,
  
  // Audit types (when available)
  AuditListInput,
  AuditListOutput,
  AuditGetInput,
  AuditGetOutput,
  AuditStatsInput,
  AuditStatsOutput,
  AuditExportInput,
  AuditExportOutput,
  AuditFilterOptionsOutput,
  AuditEntityHistoryInput,
  AuditEntityHistoryOutput,
  
  // Utility types
  PaginatedResponse,
  isTRPCError
} from './trpc/client';