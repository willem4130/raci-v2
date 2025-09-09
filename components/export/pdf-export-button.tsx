/**
 * PDF Export Button Component
 * 
 * Professional React component for PDF export functionality with
 * TypeScript integration, progress tracking, and SCEX brand styling.
 */

'use client';

import React, { useState, useCallback, useRef } from 'react';
import { api } from '../../lib/api';
import {
  ExportOptions,
  ExportProgress,
  ExportResult,
  SCEXColors,
} from '../../types/export';
import {
  PDFExportOptions,
  PDFExportConfig,
  defaultPDFConfig,
} from '../../lib/export/pdf-styles';

// ============================================================================
// Component Props & Types
// ============================================================================

interface PDFExportButtonProps {
  /** Matrix ID to export */
  matrixId: string;
  /** Project name for display */
  projectName?: string;
  /** Export options (optional, will use defaults) */
  options?: Partial<PDFExportOptions>;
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
  /** Show advanced PDF options */
  showAdvancedOptions?: boolean;
}

interface PDFExportState {
  isExporting: boolean;
  exportId: string | null;
  progress: ExportProgress | null;
  result: ExportResult | null;
  error: string | null;
  showPreview: boolean;
}

interface PDFConfigState {
  includeTitle: boolean;
  includeLegend: boolean;
  includeSummary: boolean;
  includeSignatures: boolean;
  orientation: 'portrait' | 'landscape';
  quality: 'draft' | 'standard' | 'high';
  watermark: string;
}

// ============================================================================
// Default PDF Export Options
// ============================================================================

const defaultPDFExportOptions: PDFExportOptions = {
  format: 'pdf' as const,
  includeMetadata: true,
  includeValidation: false,
  includeWorkload: true,
  useBrandColors: true,
  enableFilters: false, // Not applicable to PDF
  autoFitColumns: true,
  freezeHeaders: false, // Not applicable to PDF
  includeCharts: false,
  pdfConfig: defaultPDFConfig,
  orientation: 'landscape',
  paperSize: 'a4',
  quality: 'standard',
  includeSignatures: false,
};

// ============================================================================
// Main Component
// ============================================================================

export const PDFExportButton: React.FC<PDFExportButtonProps> = ({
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

  const [state, setState] = useState<PDFExportState>({
    isExporting: false,
    exportId: null,
    progress: null,
    result: null,
    error: null,
    showPreview: false,
  });

  const [showOptions, setShowOptions] = useState(false);
  const [pdfConfig, setPDFConfig] = useState<PDFConfigState>({
    includeTitle: true,
    includeLegend: true,
    includeSummary: true,
    includeSignatures: false,
    orientation: 'landscape',
    quality: 'standard',
    watermark: '',
  });

  const downloadLinkRef = useRef<HTMLAnchorElement>(null);

  // ==========================================================================
  // Export Logic
  // ==========================================================================

  const startExport = useCallback(async () => {
    if (disabled || state.isExporting) return;

    setState(prev => ({
      ...prev,
      isExporting: true,
      exportId: null,
      progress: null,
      result: null,
      error: null,
    }));

    try {
      // Prepare export options
      const exportOptions: Partial<PDFExportOptions> = {
        ...defaultPDFExportOptions,
        ...options,
        pdfConfig: {
          ...defaultPDFConfig,
          includeTitle: pdfConfig.includeTitle,
          includeSummary: pdfConfig.includeSummary,
          includeSignatures: pdfConfig.includeSignatures,
          legendConfig: {
            ...defaultPDFConfig.legendConfig,
            includeRACILegend: pdfConfig.includeLegend,
          },
        },
        orientation: pdfConfig.orientation,
        quality: pdfConfig.quality,
        watermark: pdfConfig.watermark || undefined,
      };

      // Generate a unique export ID
      const exportId = `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      setState(prev => ({ ...prev, exportId }));

      // Simulate progress updates (in real implementation, this would come from the API)
      const progressInterval = setInterval(() => {
        setState(prev => {
          if (!prev.progress) {
            return {
              ...prev,
              progress: {
                exportId,
                status: 'processing' as const,
                progress: 10,
                currentStep: 'Initializing PDF generation...',
                totalSteps: 6,
                startedAt: new Date(),
              },
            };
          }

          const newProgress = Math.min(prev.progress.progress + 15, 90);
          const steps = [
            'Creating title page...',
            'Generating RACI matrix...',
            'Adding legend...',
            'Rendering tables...',
            'Applying formatting...',
            'Finalizing PDF...',
          ];
          
          const currentStepIndex = Math.floor(newProgress / 15);
          const currentStep = steps[Math.min(currentStepIndex, steps.length - 1)];

          return {
            ...prev,
            progress: {
              ...prev.progress,
              progress: newProgress,
              currentStep,
            },
          };
        });
      }, 500);

      // Simulate PDF generation (replace with actual API call)
      setTimeout(async () => {
        clearInterval(progressInterval);
        
        try {
          // In a real implementation, this would call your PDF export API
          // const result = await api.export.exportPDF.mutate({
          //   matrixId,
          //   options: exportOptions,
          // });

          // Mock successful result
          const mockResult: ExportResult = {
            exportId,
            status: 'completed',
            fileSize: 245760, // ~240KB
            downloadUrl: '#', // This would be a real URL
            fileName: `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_RACI_Matrix.pdf`,
            format: 'pdf',
            options: exportOptions as ExportOptions,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
            processingTime: 3200,
          };

          setState(prev => ({
            ...prev,
            isExporting: false,
            result: mockResult,
            progress: {
              ...prev.progress!,
              status: 'completed',
              progress: 100,
              currentStep: 'PDF export completed!',
            },
          }));

          onExportComplete?.(mockResult);

        } catch (error) {
          clearInterval(progressInterval);
          const errorMessage = error instanceof Error ? error.message : 'PDF export failed';
          
          setState(prev => ({
            ...prev,
            isExporting: false,
            error: errorMessage,
            progress: null,
          }));

          onExportError?.(errorMessage);
        }
      }, 3000); // Simulate 3-second processing time

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start PDF export';
      setState(prev => ({
        ...prev,
        isExporting: false,
        error: errorMessage,
      }));
      onExportError?.(errorMessage);
    }
  }, [disabled, state.isExporting, options, matrixId, pdfConfig, projectName, onExportComplete, onExportError]);

  const downloadFile = useCallback(() => {
    if (state.result) {
      // In a real implementation, this would trigger the actual download
      // For now, we'll create a mock PDF blob and download it
      
      const mockPDFContent = `%PDF-1.4
%Mock PDF content for ${projectName}
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
>>
endobj

xref
0 4
0000000000 65535 f 
0000000015 65535 n 
0000000068 65535 n 
0000000125 65535 n 
trailer
<<
/Size 4
/Root 1 0 R
>>
startxref
195
%%EOF`;

      const blob = new Blob([mockPDFContent], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      
      if (downloadLinkRef.current) {
        downloadLinkRef.current.href = url;
        downloadLinkRef.current.download = state.result.fileName;
        downloadLinkRef.current.click();
      }
      
      // Clean up
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    }
  }, [state.result, projectName]);

  const resetState = useCallback(() => {
    setState({
      isExporting: false,
      exportId: null,
      progress: null,
      result: null,
      error: null,
      showPreview: false,
    });
  }, []);

  // ==========================================================================
  // Configuration Handlers
  // ==========================================================================

  const updatePDFConfig = useCallback(<K extends keyof PDFConfigState>(
    key: K,
    value: PDFConfigState[K]
  ) => {
    setPDFConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  const applyPreset = useCallback((preset: 'minimal' | 'standard' | 'comprehensive') => {
    const presets: Record<string, Partial<PDFConfigState>> = {
      minimal: {
        includeTitle: true,
        includeLegend: false,
        includeSummary: false,
        includeSignatures: false,
        quality: 'draft',
      },
      standard: {
        includeTitle: true,
        includeLegend: true,
        includeSummary: true,
        includeSignatures: false,
        quality: 'standard',
      },
      comprehensive: {
        includeTitle: true,
        includeLegend: true,
        includeSummary: true,
        includeSignatures: true,
        quality: 'high',
      },
    };

    setPDFConfig(prev => ({ ...prev, ...presets[preset] }));
  }, []);

  // ==========================================================================
  // Styling
  // ==========================================================================

  const getButtonStyles = () => {
    const baseStyles = 'inline-flex items-center justify-center font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
    
    const sizeStyles = {
      sm: 'px-3 py-2 text-sm',
      md: 'px-4 py-2 text-sm',
      lg: 'px-6 py-3 text-base',
    };

    const variantStyles = {
      primary: `bg-purple-600 hover:bg-purple-700 text-white focus:ring-purple-500`,
      secondary: `bg-gray-600 hover:bg-gray-700 text-white focus:ring-gray-500`,
      outline: `border-2 border-purple-600 text-purple-600 hover:bg-purple-50 focus:ring-purple-500`,
    };

    return `${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`;
  };

  const progressBarStyles = {
    container: 'w-full bg-gray-200 rounded-full h-2',
    bar: 'h-2 rounded-full transition-all duration-300 ease-in-out',
    gradient: `bg-gradient-to-r from-purple-500 to-cyan-500`,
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
            PDF Export Progress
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
              PDF export completed successfully!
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
            Download PDF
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
              PDF export failed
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
        <h4 className="text-sm font-medium text-gray-900 mb-3">PDF Export Options</h4>
        
        <div className="space-y-4">
          {/* Content Options */}
          <div>
            <h5 className="text-xs font-medium text-gray-700 mb-2">Content</h5>
            <div className="space-y-2">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={pdfConfig.includeTitle}
                  onChange={(e) => updatePDFConfig('includeTitle', e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-700">Include title page</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={pdfConfig.includeLegend}
                  onChange={(e) => updatePDFConfig('includeLegend', e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-700">Include RACI legend</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={pdfConfig.includeSummary}
                  onChange={(e) => updatePDFConfig('includeSummary', e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-700">Include executive summary</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={pdfConfig.includeSignatures}
                  onChange={(e) => updatePDFConfig('includeSignatures', e.target.checked)}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-700">Include signature page</span>
              </label>
            </div>
          </div>

          {/* Layout Options */}
          <div>
            <h5 className="text-xs font-medium text-gray-700 mb-2">Layout</h5>
            <div className="space-y-2">
              <label className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="orientation"
                  value="landscape"
                  checked={pdfConfig.orientation === 'landscape'}
                  onChange={(e) => updatePDFConfig('orientation', e.target.value as 'landscape')}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                />
                <span className="text-sm text-gray-700">Landscape (recommended)</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="radio"
                  name="orientation"
                  value="portrait"
                  checked={pdfConfig.orientation === 'portrait'}
                  onChange={(e) => updatePDFConfig('orientation', e.target.value as 'portrait')}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                />
                <span className="text-sm text-gray-700">Portrait</span>
              </label>
            </div>
          </div>

          {/* Quality Options */}
          <div>
            <h5 className="text-xs font-medium text-gray-700 mb-2">Quality</h5>
            <select
              value={pdfConfig.quality}
              onChange={(e) => updatePDFConfig('quality', e.target.value as 'draft' | 'standard' | 'high')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-purple-500 focus:border-purple-500"
            >
              <option value="draft">Draft (smaller file)</option>
              <option value="standard">Standard</option>
              <option value="high">High (larger file)</option>
            </select>
          </div>

          {/* Watermark */}
          <div>
            <h5 className="text-xs font-medium text-gray-700 mb-2">Watermark (optional)</h5>
            <input
              type="text"
              value={pdfConfig.watermark}
              onChange={(e) => updatePDFConfig('watermark', e.target.value)}
              placeholder="e.g., CONFIDENTIAL, DRAFT"
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-purple-500 focus:border-purple-500"
            />
          </div>

          {/* Quick Presets */}
          <div className="pt-3 border-t border-gray-200">
            <h5 className="text-xs font-medium text-gray-700 mb-2">Quick Presets</h5>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => applyPreset('minimal')}
                className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
              >
                Minimal
              </button>
              <button
                onClick={() => applyPreset('standard')}
                className="px-3 py-1 text-xs bg-purple-100 text-purple-700 rounded-md hover:bg-purple-200 transition-colors"
              >
                Standard
              </button>
              <button
                onClick={() => applyPreset('comprehensive')}
                className="px-3 py-1 text-xs bg-cyan-100 text-cyan-700 rounded-md hover:bg-cyan-200 transition-colors"
              >
                Comprehensive
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // Main Render
  // ==========================================================================

  return (
    <div className="pdf-export-component">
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
              Download PDF
            </>
          ) : state.isExporting ? (
            'Generating PDF...'
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              Export to PDF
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

      {/* Hidden download link for triggering downloads */}
      <a ref={downloadLinkRef} style={{ display: 'none' }} />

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

export default PDFExportButton;