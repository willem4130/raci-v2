/**
 * Excel Export Button Component
 * 
 * Professional React component for Excel export functionality with
 * TypeScript integration, progress tracking, and user-friendly interface.
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import {
  ExportOptions,
  ExportProgress,
  ExportResult,
  SCEXColors,
} from '../../types/export';

// ============================================================================
// Component Props & Types
// ============================================================================

interface ExcelExportButtonProps {
  /** Matrix ID to export */
  matrixId: string;
  /** Project name for display */
  projectName?: string;
  /** Export options (optional, will use defaults) */
  options?: Partial<ExportOptions>;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'outline';
  /** Button size */
  size?: 'sm' | 'md' | 'lg';
  /** Custom className */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Success callback */
  onExportComplete?: (result: ExportResult) => void;
  /** Error callback */
  onExportError?: (error: string) => void;
  /** Show advanced options */
  showAdvancedOptions?: boolean;
}

interface ExportState {
  isExporting: boolean;
  exportId: string | null;
  progress: ExportProgress | null;
  result: ExportResult | null;
  error: string | null;
}

// ============================================================================
// Default Export Options
// ============================================================================

const defaultExportOptions: ExportOptions = {
  format: 'xlsx',
  includeMetadata: true,
  includeValidation: true,
  includeWorkload: true,
  useBrandColors: true,
  enableFilters: true,
  autoFitColumns: true,
  freezeHeaders: true,
  includeCharts: false,
};

// ============================================================================
// Main Component
// ============================================================================

export const ExcelExportButton: React.FC<ExcelExportButtonProps> = ({
  matrixId,
  projectName = 'RACI Matrix',
  options = {},
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  onExportComplete,
  onExportError,
  showAdvancedOptions = false,
}) => {
  // ==========================================================================
  // State Management
  // ==========================================================================

  const [state, setState] = useState<ExportState>({
    isExporting: false,
    exportId: null,
    progress: null,
    result: null,
    error: null,
  });

  const [showOptions, setShowOptions] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    ...defaultExportOptions,
    ...options,
  });

  // ==========================================================================
  // API Hooks
  // ==========================================================================

  const exportMutation = api.export.exportMatrix.useMutation({
    onSuccess: (data) => {
      setState(prev => ({
        ...prev,
        exportId: data.exportId,
      }));
      startProgressPolling(data.exportId);
    },
    onError: (error) => {
      const errorMessage = error.message || 'Failed to start export';
      setState(prev => ({
        ...prev,
        error: errorMessage,
        isExporting: false,
      }));
      onExportError?.(errorMessage);
    },
  });

  const progressQuery = api.export.getExportProgress.useQuery(
    { exportId: state.exportId! },
    {
      enabled: !!state.exportId && state.isExporting,
      refetchInterval: 1000, // Poll every second
    }
  );

  // Handle progress query data changes
  useEffect(() => {
    if (progressQuery.data) {
      const progress = progressQuery.data;
      setState(prev => ({ ...prev, progress }));
      
      if (progress.status === 'completed') {
        fetchExportResult(state.exportId!);
      } else if (progress.status === 'failed') {
        setState(prev => ({
          ...prev,
          error: progress.error || 'Export failed',
          isExporting: false,
        }));
        onExportError?.(progress.error || 'Export failed');
      }
    }
  }, [progressQuery.data, state.exportId, onExportError]);

  const resultQuery = api.export.getExportResult.useQuery(
    { exportId: state.exportId! },
    { enabled: false }
  );

  // ==========================================================================
  // Helper Functions
  // ==========================================================================

  const startProgressPolling = useCallback((exportId: string) => {
    setState(prev => ({
      ...prev,
      isExporting: true,
      exportId,
      error: null,
    }));
  }, []);

  const fetchExportResult = useCallback(async (exportId: string) => {
    try {
      const result = await resultQuery.refetch();
      if (result.data) {
        setState(prev => ({
          ...prev,
          result: result.data!,
          isExporting: false,
        }));
        onExportComplete?.(result.data!);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get export result';
      setState(prev => ({
        ...prev,
        error: errorMessage,
        isExporting: false,
      }));
      onExportError?.(errorMessage);
    }
  }, [resultQuery, onExportComplete, onExportError]);

  const startExport = useCallback(async () => {
    if (disabled || state.isExporting) return;

    setState({
      isExporting: true,
      exportId: null,
      progress: null,
      result: null,
      error: null,
    });

    exportMutation.mutate({
      matrixId,
      options: exportOptions,
      priority: 'medium',
      notifyOnComplete: false,
    });
  }, [disabled, state.isExporting, exportOptions, matrixId, exportMutation]);

  const downloadFile = useCallback(() => {
    if (state.result) {
      // In a real app, this would trigger the actual download
      window.open(state.result.downloadUrl, '_blank');
    }
  }, [state.result]);

  const resetState = useCallback(() => {
    setState({
      isExporting: false,
      exportId: null,
      progress: null,
      result: null,
      error: null,
    });
  }, []);

  // ==========================================================================
  // Option Handlers
  // ==========================================================================

  const updateOption = useCallback(<K extends keyof ExportOptions>(
    key: K,
    value: ExportOptions[K]
  ) => {
    setExportOptions(prev => ({ ...prev, [key]: value }));
  }, []);

  const applyTemplate = useCallback((templateOptions: ExportOptions) => {
    setExportOptions({ ...defaultExportOptions, ...templateOptions });
  }, []);

  // ==========================================================================
  // Styles
  // ==========================================================================

  const getButtonStyles = () => {
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
    
    const sizeStyles = {
      sm: 'px-3 py-2 text-sm',
      md: 'px-4 py-2 text-sm',
      lg: 'px-6 py-3 text-base',
    };

    const variantStyles = {
      primary: `bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500`,
      secondary: `bg-gray-600 hover:bg-gray-700 text-white focus:ring-gray-500`,
      outline: `border-2 border-blue-600 text-blue-600 hover:bg-blue-50 focus:ring-blue-500`,
    };

    return `${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`;
  };

  const progressBarStyles = {
    container: 'w-full bg-gray-200 rounded-full h-2',
    bar: 'h-2 rounded-full transition-all duration-300 ease-in-out',
    gradient: `bg-gradient-to-r from-[${SCEXColors.CYAN}] to-[${SCEXColors.PURPLE}]`,
  };

  // ==========================================================================
  // Render Methods
  // ==========================================================================

  const renderProgressIndicator = () => {
    if (!state.progress) return null;

    return (
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">
            Export Progress
          </span>
          <span className="text-sm text-gray-500">
            {state.progress.progress}%
          </span>
        </div>
        
        <div className={progressBarStyles.container}>
          <div 
            className={`${progressBarStyles.bar} ${progressBarStyles.gradient}`}
            style={{ width: `${state.progress.progress}%` }}
          />
        </div>
        
        <p className="mt-2 text-xs text-gray-600">
          {state.progress.currentStep}
        </p>
      </div>
    );
  };

  const renderSuccessMessage = () => {
    if (!state.result) return null;

    return (
      <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3 flex-1">
            <p className="text-sm font-medium text-green-800">
              Export completed successfully!
            </p>
            <p className="mt-1 text-sm text-green-700">
              File: {state.result.fileName} ({(state.result.fileSize / 1024).toFixed(1)} KB)
            </p>
          </div>
        </div>
        
        <div className="mt-4 flex space-x-3">
          <button
            onClick={downloadFile}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
          >
            Download File
          </button>
          <button
            onClick={resetState}
            className="bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-4 py-2 rounded-md text-sm font-medium transition-colors"
          >
            Export Again
          </button>
        </div>
      </div>
    );
  };

  const renderErrorMessage = () => {
    if (!state.error) return null;

    return (
      <div className="mt-4 p-4 bg-red-50 rounded-lg border border-red-200">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium text-red-800">
              Export failed
            </p>
            <p className="mt-1 text-sm text-red-700">
              {state.error}
            </p>
          </div>
        </div>
        
        <button
          onClick={resetState}
          className="mt-4 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  };

  const renderAdvancedOptions = () => {
    if (!showAdvancedOptions || !showOptions) return null;

    return (
      <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Export Options</h4>
        
        <div className="space-y-3">
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="includeMetadata"
              checked={exportOptions.includeMetadata}
              onChange={(e) => updateOption('includeMetadata', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="includeMetadata" className="text-sm text-gray-700">
              Include Project Metadata
            </label>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="includeValidation"
              checked={exportOptions.includeValidation}
              onChange={(e) => updateOption('includeValidation', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="includeValidation" className="text-sm text-gray-700">
              Include Validation Results
            </label>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="includeWorkload"
              checked={exportOptions.includeWorkload}
              onChange={(e) => updateOption('includeWorkload', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="includeWorkload" className="text-sm text-gray-700">
              Include Workload Analysis
            </label>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="includeCharts"
              checked={exportOptions.includeCharts}
              onChange={(e) => updateOption('includeCharts', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="includeCharts" className="text-sm text-gray-700">
              Include Charts & Analytics
            </label>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="checkbox"
              id="useBrandColors"
              checked={exportOptions.useBrandColors}
              onChange={(e) => updateOption('useBrandColors', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="useBrandColors" className="text-sm text-gray-700">
              Use SCEX Brand Colors
            </label>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-gray-200">
          <h5 className="text-xs font-medium text-gray-700 mb-2">Quick Templates</h5>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => applyTemplate(defaultExportOptions)}
              className="px-3 py-1 text-xs bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 transition-colors"
            >
              Standard
            </button>
            <button
              onClick={() => applyTemplate({ ...defaultExportOptions, includeMetadata: false, includeValidation: false, includeWorkload: false })}
              className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
            >
              Minimal
            </button>
            <button
              onClick={() => applyTemplate({ ...defaultExportOptions, includeCharts: true })}
              className="px-3 py-1 text-xs bg-purple-100 text-purple-700 rounded-md hover:bg-purple-200 transition-colors"
            >
              Comprehensive
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // Main Render
  // ==========================================================================

  return (
    <div className="excel-export-component">
      <div className="flex items-center space-x-2">
        <button
          onClick={state.result ? downloadFile : startExport}
          disabled={disabled || state.isExporting}
          className={getButtonStyles()}
        >
          {state.isExporting && (
            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          )}
          
          {state.result ? (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download Excel
            </>
          ) : state.isExporting ? (
            'Exporting...'
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export to Excel
            </>
          )}
        </button>

        {showAdvancedOptions && (
          <button
            onClick={() => setShowOptions(!showOptions)}
            className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        )}
      </div>

      {/* Render status components */}
      {state.isExporting && renderProgressIndicator()}
      {state.result && renderSuccessMessage()}
      {state.error && renderErrorMessage()}
      {renderAdvancedOptions()}
    </div>
  );
};

// ============================================================================
// Export Default
// ============================================================================

export default ExcelExportButton;