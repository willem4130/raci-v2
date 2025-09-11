/**
 * tRPC Client Configuration for RACI Matrix Pro
 * 
 * Client-side tRPC setup with React Query integration for
 * type-safe API calls including audit trail functionality.
 */

import { createTRPCReact } from '@trpc/react-query';
import { httpBatchLink, loggerLink } from '@trpc/client';
import { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import superjson from 'superjson';

import { type AppRouter } from '../../server/api/trpc';

/**
 * Create tRPC React hooks
 */
export const trpc = createTRPCReact<AppRouter>();

/**
 * Get the base URL for API calls
 */
function getBaseUrl() {
  if (typeof window !== 'undefined') return ''; // browser should use relative url
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`; // SSR should use vercel url
  return `http://localhost:${process.env.PORT ?? 3000}`; // dev SSR should use localhost
}

/**
 * tRPC client configuration
 */
export const trpcClient = trpc.createClient({
  links: [
    loggerLink({
      enabled: (opts) =>
        process.env.NODE_ENV === 'development' ||
        (opts.direction === 'down' && opts.result instanceof Error),
    }),
    httpBatchLink({
      url: `${getBaseUrl()}/api/trpc`,
      transformer: superjson,
      headers() {
        return {
          // Add authentication headers here when needed
          // authorization: `Bearer ${getAuthToken()}`,
        };
      },
    }),
  ],
});

/**
 * Inference helpers for input and output types
 */
export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

/**
 * Audit-specific type helpers
 */
export type AuditListInput = RouterInputs['audit']['list'];
export type AuditListOutput = RouterOutputs['audit']['list'];
export type AuditGetInput = RouterInputs['audit']['get'];
export type AuditGetOutput = RouterOutputs['audit']['get'];
export type AuditStatsInput = RouterInputs['audit']['getStats'];
export type AuditStatsOutput = RouterOutputs['audit']['getStats'];
export type AuditExportInput = RouterInputs['audit']['export'];
export type AuditExportOutput = RouterOutputs['audit']['export'];
export type AuditFilterOptionsOutput = RouterOutputs['audit']['getFilterOptions'];
export type AuditEntityHistoryInput = RouterInputs['audit']['getEntityHistory'];
export type AuditEntityHistoryOutput = RouterOutputs['audit']['getEntityHistory'];

/**
 * Project-specific type helpers
 */
export type ProjectListOutput = RouterOutputs['project']['list'];
export type ProjectGetOutput = RouterOutputs['project']['get'];
export type ProjectCreateInput = RouterInputs['project']['create'];
export type ProjectUpdateInput = RouterInputs['project']['update'];

/**
 * Task-specific type helpers
 */
export type TaskListOutput = RouterOutputs['task']['list'];
export type TaskGetOutput = RouterOutputs['task']['get'];
export type TaskCreateInput = RouterInputs['task']['create'];
export type TaskUpdateInput = RouterInputs['task']['update'];

/**
 * Stakeholder-specific type helpers
 */
export type StakeholderListOutput = RouterOutputs['stakeholder']['list'];
export type StakeholderGetOutput = RouterOutputs['stakeholder']['get'];
export type StakeholderCreateInput = RouterInputs['stakeholder']['create'];
export type StakeholderUpdateInput = RouterInputs['stakeholder']['update'];

/**
 * Assignment-specific type helpers
 */
export type AssignmentListOutput = RouterOutputs['assignment']['list'];
export type AssignmentCreateInput = RouterInputs['assignment']['create'];
export type AssignmentUpdateInput = RouterInputs['assignment']['update'];

/**
 * Export-specific type helpers
 */
export type ExportMatrixInput = RouterInputs['export']['exportMatrix'];
export type ExportMatrixOutput = RouterOutputs['export']['exportMatrix'];
export type ExportProgressInput = RouterInputs['export']['getExportProgress'];
export type ExportProgressOutput = RouterOutputs['export']['getExportProgress'];
export type ExportResultInput = RouterInputs['export']['getExportResult'];
export type ExportResultOutput = RouterOutputs['export']['getExportResult'];
export type ExportHistoryInput = RouterInputs['export']['getExportHistory'];
export type ExportHistoryOutput = RouterOutputs['export']['getExportHistory'];
export type ExportTemplatesOutput = RouterOutputs['export']['getExportTemplates'];
export type ExportQueueStatusOutput = RouterOutputs['export']['getQueueStatus'];

/**
 * Templates-specific type helpers
 */
export type TemplateGalleryInput = RouterInputs['templates']['getTemplateGallery'];
export type TemplateGalleryOutput = RouterOutputs['templates']['getTemplateGallery'];
export type TemplateGetInput = RouterInputs['templates']['getTemplateById'];
export type TemplateGetOutput = RouterOutputs['templates']['getTemplateById'];
export type TemplatePreviewInput = RouterInputs['templates']['getTemplatePreview'];
export type TemplatePreviewOutput = RouterOutputs['templates']['getTemplatePreview'];
export type TemplateCreateInput = RouterInputs['templates']['createTemplate'];
export type TemplateCreateOutput = RouterOutputs['templates']['createTemplate'];
export type TemplateUpdateInput = RouterInputs['templates']['updateTemplate'];
export type TemplateUpdateOutput = RouterOutputs['templates']['updateTemplate'];
export type TemplateDeleteInput = RouterInputs['templates']['deleteTemplate'];
export type TemplateDeleteOutput = RouterOutputs['templates']['deleteTemplate'];
export type TemplateApplyInput = RouterInputs['templates']['applyTemplate'];
export type TemplateApplyOutput = RouterOutputs['templates']['applyTemplate'];
export type TemplateCategoriesOutput = RouterOutputs['templates']['getCategories'];
export type TemplatePopularInput = RouterInputs['templates']['getPopularTemplates'];
export type TemplatePopularOutput = RouterOutputs['templates']['getPopularTemplates'];
export type TemplateRateInput = RouterInputs['templates']['rateTemplate'];
export type TemplateRateOutput = RouterOutputs['templates']['rateTemplate'];
export type TemplateAnalyticsInput = RouterInputs['templates']['getTemplateAnalytics'];
export type TemplateAnalyticsOutput = RouterOutputs['templates']['getTemplateAnalytics'];

/**
 * Common utility types
 */
export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasNext: boolean;
  hasPrev: boolean;
};

/**
 * Error handling utility
 */
export function isTRPCError(error: unknown): error is { message: string; code?: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as any).message === 'string'
  );
}

/**
 * Auth token getter (placeholder)
 * Replace this with your actual auth implementation
 */
function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  // Return JWT token from localStorage, cookies, or auth provider
  return localStorage.getItem('auth_token');
}