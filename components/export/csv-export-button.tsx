/**
 * CSV Export Button Component for RACI Matrix Pro
 * 
 * Interactive export button with progress tracking, format options,
 * and download management for CSV exports.
 */

'use client';

import React, { useState, useCallback } from 'react';
import type {
  CSVExportOptions,
  CSVExportResult,
  CSVOperationStatus,
} from '@/types/csv';
import { createCSVExporter } from '@/lib/export/csv-exporter';

// ============================================================================
// Component Props and Types
// ============================================================================

interface CSVExportButtonProps {
  /** Export type */
  exportType: 'matrix' | 'tasks' | 'stakeholders' | 'assignments';
  /** Matrix ID for context */
  matrixId: string;
  /** Button label */
  label?: string;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'outline';
  /** Button size */
  size?: 'sm' | 'md' | 'lg';
  /** Default export options */
  defaultOptions?: Partial<CSVExportOptions>;
  /** Custom CSS classes */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Show options dialog */
  showOptionsDialog?: boolean;
  /** Auto-download on completion */
  autoDownload?: boolean;
  /** Callback when export starts */
  onExportStart?: () => void;
  /** Callback when export completes */
  onExportComplete?: (result: CSVExportResult) => void;
  /** Callback when export fails */
  onExportError?: (error: string) => void;
  /** Progress callback */
  onProgress?: (progress: number) => void;
}

interface ExportProgress {
  status: CSVOperationStatus;
  progress: number;
  message: string;
}

// ============================================================================
// Default Export Options
// ============================================================================

const DEFAULT_EXPORT_OPTIONS: CSVExportOptions = {
  includeHeaders: true,
  delimiter: ',',
  lineEnding: '\n',
  quoteStyle: 'minimal',
  dateFormat: 'YYYY-MM-DD',
  includeMetadata: false,
  includeAuditFields: false,
  includeSoftDeleted: false,
  fieldSelection: {
    includeAll: true,
    includedFields: [],
    excludedFields: [],
  },
  filters: {},
  sorting: [],
};

// ============================================================================
// CSV Export Button Component
// ============================================================================

export function CSVExportButton({
  exportType,
  matrixId,
  label,
  variant = 'primary',
  size = 'md',
  defaultOptions = {},
  className = '',
  disabled = false,
  showOptionsDialog = false,
  autoDownload = true,
  onExportStart,
  onExportComplete,
  onExportError,
  onProgress,
}: CSVExportButtonProps) {
  // State management
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    status: 'pending',
    progress: 0,
    message: '',
  });
  const [showOptions, setShowOptions] = useState(false);
  const [exportOptions, setExportOptions] = useState<CSVExportOptions>({
    ...DEFAULT_EXPORT_OPTIONS,
    ...defaultOptions,
  });
  const [lastExportResult, setLastExportResult] = useState<CSVExportResult | null>(null);

  // Get export label
  const getExportLabel = useCallback(() => {
    if (label) return label;
    
    const labels = {
      matrix: 'Export Matrix',
      tasks: 'Export Tasks',
      stakeholders: 'Export Stakeholders',
      assignments: 'Export Assignments',
    };
    
    return labels[exportType];
  }, [exportType, label]);

  // Handle export process
  const handleExport = useCallback(async () => {
    if (isExporting || disabled) return;

    try {
      setIsExporting(true);
      setExportProgress({
        status: 'processing',
        progress: 0,
        message: 'Starting export...',
      });

      onExportStart?.();

      // Create exporter with progress tracking
      const exporter = createCSVExporter();
      
      exporter.onProgress((progress) => {
        setExportProgress({
          status: progress.status,
          progress: progress.progress,
          message: `${progress.phase}: ${progress.recordsProcessed}/${progress.totalRecords} records`,
        });
        onProgress?.(progress.progress);
      });

      // Execute export based on type
      let result: any;
      
      switch (exportType) {
        case 'matrix':
          // This would need to fetch matrix data from the API
          result = await exportMatrix(exporter, matrixId, exportOptions);
          break;
        case 'tasks':
          result = await exportTasks(exporter, matrixId, exportOptions);
          break;
        case 'stakeholders':
          result = await exportStakeholders(exporter, matrixId, exportOptions);
          break;
        case 'assignments':
          result = await exportAssignments(exporter, matrixId, exportOptions);
          break;
        default:
          throw new Error(`Unsupported export type: ${exportType}`);
      }

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Export failed');
      }

      setLastExportResult(result.data);
      setExportProgress({
        status: 'completed',
        progress: 100,
        message: 'Export completed successfully',
      });

      // Auto-download if enabled
      if (autoDownload && result.data.csvContent) {
        downloadCSV(result.data.csvContent, result.data.file.name);
      }

      onExportComplete?.(result.data);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Export failed';
      setExportProgress({
        status: 'failed',
        progress: 0,
        message: errorMessage,
      });
      onExportError?.(errorMessage);
    } finally {
      setIsExporting(false);
      
      // Reset progress after delay
      setTimeout(() => {
        if (!isExporting) {
          setExportProgress({
            status: 'pending',
            progress: 0,
            message: '',
          });
        }
      }, 3000);
    }
  }, [
    exportType,
    matrixId,
    exportOptions,
    isExporting,
    disabled,
    autoDownload,
    onExportStart,
    onExportComplete,
    onExportError,
    onProgress,
  ]);

  // Handle options dialog
  const handleShowOptions = useCallback(() => {
    setShowOptions(true);
  }, []);

  const handleOptionsChange = useCallback((newOptions: CSVExportOptions) => {
    setExportOptions(newOptions);
    setShowOptions(false);
  }, []);

  // Download CSV content
  const downloadCSV = useCallback((csvContent: string, fileName: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
  }, []);

  // Re-download last export
  const handleRedownload = useCallback(() => {
    if (lastExportResult && lastExportResult.csvContent) {
      downloadCSV(lastExportResult.csvContent, lastExportResult.file.name);
    }
  }, [lastExportResult, downloadCSV]);

  // Get button styles
  const getButtonStyles = useCallback(() => {
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';
    
    const sizeStyles = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 py-2 text-sm',
      lg: 'h-11 px-8 text-base',
    };
    
    const variantStyles = {
      primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
      secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
      outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
    };
    
    return `${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`;
  }, [size, variant, className]);

  // Get progress bar styles
  const getProgressStyles = useCallback(() => {
    const statusColors = {
      pending: 'bg-gray-200',
      processing: 'bg-blue-500',
      completed: 'bg-green-500',
      failed: 'bg-red-500',
      cancelled: 'bg-gray-400',
    };
    
    return statusColors[exportProgress.status];
  }, [exportProgress.status]);

  return (
    <div className="relative">
      {/* Main export button */}
      <div className="flex items-center space-x-2">
        <button
          onClick={showOptionsDialog ? handleShowOptions : handleExport}
          disabled={disabled || isExporting}
          className={getButtonStyles()}
          aria-label={getExportLabel()}
        >
          {/* Export icon */}
          <svg
            className={`${size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4'} mr-2`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          
          {/* Button text */}
          {isExporting ? (
            <span className="flex items-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Exporting...
            </span>
          ) : (
            getExportLabel()
          )}
        </button>

        {/* Options button */}
        {showOptionsDialog && !isExporting && (
          <button
            onClick={handleExport}
            disabled={disabled}
            className={`${getButtonStyles()} !px-3`}
            aria-label="Export with current options"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        )}

        {/* Re-download button */}
        {lastExportResult && !isExporting && (
          <button
            onClick={handleRedownload}
            className="inline-flex items-center justify-center w-10 h-10 text-sm font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            title="Download last export again"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
          </button>
        )}
      </div>

      {/* Progress indicator */}
      {isExporting && (
        <div className="absolute top-full left-0 right-0 mt-2 p-3 bg-white border border-gray-200 rounded-md shadow-lg z-10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-900">
              {exportProgress.message}
            </span>
            <span className="text-sm text-gray-500">
              {Math.round(exportProgress.progress)}%
            </span>
          </div>
          
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${getProgressStyles()}`}
              style={{ width: `${exportProgress.progress}%` }}
            />
          </div>
          
          {exportProgress.status === 'failed' && (
            <div className="mt-2 text-sm text-red-600">
              Export failed. Please try again.
            </div>
          )}
          
          {exportProgress.status === 'completed' && (
            <div className="mt-2 text-sm text-green-600">
              Export completed successfully!
            </div>
          )}
        </div>
      )}

      {/* Export options dialog */}
      {showOptions && (
        <CSVExportOptionsDialog
          currentOptions={exportOptions}
          exportType={exportType}
          onOptionsChange={handleOptionsChange}
          onCancel={() => setShowOptions(false)}
        />
      )}
    </div>
  );
}

// ============================================================================
// Export Options Dialog Component
// ============================================================================

interface CSVExportOptionsDialogProps {
  currentOptions: CSVExportOptions;
  exportType: string;
  onOptionsChange: (options: CSVExportOptions) => void;
  onCancel: () => void;
}

function CSVExportOptionsDialog({
  currentOptions,
  exportType,
  onOptionsChange,
  onCancel,
}: CSVExportOptionsDialogProps) {
  const [options, setOptions] = useState<CSVExportOptions>(currentOptions);

  const handleSave = useCallback(() => {
    onOptionsChange(options);
  }, [options, onOptionsChange]);

  const handleFieldChange = useCallback((field: keyof CSVExportOptions, value: any) => {
    setOptions(prev => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">
              Export Options - {exportType}
            </h2>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-6">
            {/* Format Options */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-3">Format Options</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Delimiter
                  </label>
                  <select
                    value={options.delimiter}
                    onChange={(e) => handleFieldChange('delimiter', e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value=",">Comma (,)</option>
                    <option value=";">Semicolon (;)</option>
                    <option value="\t">Tab</option>
                    <option value="|">Pipe (|)</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quote Style
                  </label>
                  <select
                    value={options.quoteStyle}
                    onChange={(e) => handleFieldChange('quoteStyle', e.target.value as any)}
                    className="w-full p-2 border border-gray-300 rounded-md"
                  >
                    <option value="minimal">Minimal</option>
                    <option value="all">All Fields</option>
                    <option value="non_numeric">Non-numeric</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Content Options */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-3">Content Options</h3>
              <div className="space-y-3">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={options.includeHeaders}
                    onChange={(e) => handleFieldChange('includeHeaders', e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Include column headers</span>
                </label>
                
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={options.includeMetadata}
                    onChange={(e) => handleFieldChange('includeMetadata', e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Include metadata columns</span>
                </label>
                
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={options.includeAuditFields}
                    onChange={(e) => handleFieldChange('includeAuditFields', e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Include audit fields (created/updated)</span>
                </label>
                
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={options.includeSoftDeleted}
                    onChange={(e) => handleFieldChange('includeSoftDeleted', e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Include deleted records</span>
                </label>
              </div>
            </div>

            {/* Date Format */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date Format
              </label>
              <select
                value={options.dateFormat}
                onChange={(e) => handleFieldChange('dateFormat', e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD HH:mm:ss">YYYY-MM-DD HH:mm:ss</option>
              </select>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-end space-x-3 mt-8">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Export with Options
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Export Helper Functions (API Integration Placeholders)
// ============================================================================

async function exportMatrix(exporter: any, matrixId: string, options: CSVExportOptions) {
  // This would integrate with your tRPC API to fetch matrix data
  // For now, returning a mock response
  throw new Error('Matrix export not yet implemented - requires API integration');
}

async function exportTasks(exporter: any, matrixId: string, options: CSVExportOptions) {
  // This would integrate with your tRPC API to fetch tasks
  throw new Error('Tasks export not yet implemented - requires API integration');
}

async function exportStakeholders(exporter: any, matrixId: string, options: CSVExportOptions) {
  // This would integrate with your tRPC API to fetch stakeholders
  throw new Error('Stakeholders export not yet implemented - requires API integration');
}

async function exportAssignments(exporter: any, matrixId: string, options: CSVExportOptions) {
  // This would integrate with your tRPC API to fetch assignments
  throw new Error('Assignments export not yet implemented - requires API integration');
}

// ============================================================================
// Export Default
// ============================================================================

export default CSVExportButton;