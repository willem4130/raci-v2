/**
 * PDF Export Button Component
 * 
 * Professional React component for PDF export functionality with
 * TypeScript integration, progress tracking, and SCEX brand styling.
 */

'use client';

import React, { useState, useCallback, useRef } from 'react';
import { trpc } from '@/lib/trpc/client';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Extend jsPDF type to include autoTable
declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
    lastAutoTable: {
      finalY: number;
    };
  }
}

// ============================================================================
// Component Props & Types
// ============================================================================

interface PDFExportButtonProps {
  /** Project ID to export */
  projectId: string;
  /** Project name for display */
  projectName?: string;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'outline';
  /** Button size */
  size?: 'sm' | 'md' | 'lg';
  /** Custom className */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Success callback */
  onExportComplete?: (fileName: string) => void;
  /** Error callback */
  onExportError?: (error: string) => void;
  /** Show advanced PDF options */
  showAdvancedOptions?: boolean;
}

interface PDFExportState {
  isExporting: boolean;
  progress: number;
  message: string;
  error: string | null;
  completed: boolean;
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

const defaultPDFExportOptions = {
  orientation: 'landscape' as const,
  paperSize: 'A4' as const,
  quality: 'high' as const,
  includeTitle: true,
  includeLegend: true,
  includeSummary: false,
  includeSignatures: false,
};

// ============================================================================
// Main Component
// ============================================================================

export const PDFExportButton: React.FC<PDFExportButtonProps> = ({
  projectId,
  projectName = 'RACI Matrix',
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
    progress: 0,
    message: '',
    error: null,
    completed: false,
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

  // Fetch data hooks
  const { data: tasks } = trpc.task.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 1000,
  });

  const { data: stakeholders } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 1000,
  });

  const { data: assignments } = trpc.assignment.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 1000,
  });

  const { data: project } = trpc.project.get.useQuery({ id: projectId });

  // ==========================================================================
  // Export Logic
  // ==========================================================================

  const createPDFFile = useCallback(async () => {
    if (!tasks?.items || !stakeholders?.items || !assignments?.items) {
      throw new Error('Required data not loaded');
    }

    // Dynamically import AutoTable plugin
    const autoTable = await import('jspdf-autotable');
    // Apply the plugin to jsPDF
    if (autoTable.default) {
      autoTable.default(jsPDF, {});
    }

    const doc = new jsPDF({
      orientation: pdfConfig.orientation,
      unit: 'mm',
      format: 'a4'
    });

    // Colors for RACI roles
    const colors = {
      R: [66, 165, 245], // Blue
      A: [244, 67, 54],  // Red
      C: [76, 175, 80],  // Green
      I: [255, 193, 7],  // Amber
      header: [33, 150, 243], // Blue header
    };

    let yPosition = 20;

    // Add title if enabled
    if (pdfConfig.includeTitle) {
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text(projectName, 20, yPosition);
      yPosition += 10;
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(`RACI Matrix - Generated on ${new Date().toLocaleDateString()}`, 20, yPosition);
      yPosition += 15;
      
      if (project?.project?.description) {
        doc.setFontSize(10);
        doc.text(project.project.description, 20, yPosition, { maxWidth: 250 });
        yPosition += 10;
      }
      yPosition += 5;
    }

    // Add legend if enabled
    if (pdfConfig.includeLegend) {
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('RACI Legend', 20, yPosition);
      yPosition += 8;
      
      const legendItems = [
        { role: 'R', description: 'Responsible - Does the work' },
        { role: 'A', description: 'Accountable - Signs off on the work' },
        { role: 'C', description: 'Consulted - Provides input' },
        { role: 'I', description: 'Informed - Kept informed of progress' },
      ];
      
      legendItems.forEach(item => {
        const color = colors[item.role as 'R' | 'A' | 'C' | 'I'] as [number, number, number];
        if (color) {
          doc.setFillColor(color[0], color[1], color[2]);
        }
        doc.rect(20, yPosition - 3, 5, 4, 'F');
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(item.role, 27, yPosition);
        doc.setFont('helvetica', 'normal');
        doc.text(item.description, 35, yPosition);
        yPosition += 6;
      });
      yPosition += 10;
    }

    // Prepare table data
    const headers = ['Task', 'Category', 'Priority', 'Status', ...stakeholders.items.map(s => s.name)];
    const tableData = tasks.items.map(task => {
      const row = [task.name, task.category || '', task.priority || '', task.status || ''];
      
      // Add RACI assignments for each stakeholder
      stakeholders.items.forEach(stakeholder => {
        const assignment = assignments.items.find(a => a.taskId === task.id && a.stakeholderId === stakeholder.id);
        row.push(assignment ? assignment.role : '');
      });
      
      return row;
    });

    // Add RACI matrix table
    doc.autoTable({
      startY: yPosition,
      head: [headers],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 2,
        halign: 'center',
        valign: 'middle',
      },
      headStyles: {
        fillColor: colors.header,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 40 }, // Task name
        1: { cellWidth: 20 }, // Category
        2: { cellWidth: 20 }, // Priority
        3: { cellWidth: 20 }, // Status
      },
      didParseCell: function(data: any) {
        // Color RACI cells
        if (data.row.index >= 0 && data.column.index >= 4) {
          const cellValue = data.cell.text[0];
          if (cellValue && colors[cellValue as keyof typeof colors]) {
            data.cell.styles.fillColor = colors[cellValue as keyof typeof colors];
            data.cell.styles.textColor = [255, 255, 255];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      margin: { top: 20, right: 20, bottom: 20, left: 20 },
    });

    // Add summary if enabled
    if (pdfConfig.includeSummary) {
      const finalY = doc.lastAutoTable.finalY || yPosition + 100;
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Project Summary', 20, finalY + 20);
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const summaryText = [
        `Total Tasks: ${tasks.items.length}`,
        `Total Stakeholders: ${stakeholders.items.length}`,
        `Total Assignments: ${assignments.items.length}`,
        `Project Status: ${project?.project?.status || 'Unknown'}`,
        `Export Date: ${new Date().toLocaleDateString()}`,
      ];
      
      summaryText.forEach((text, index) => {
        doc.text(text, 20, finalY + 30 + (index * 5));
      });
    }

    // Add watermark if specified
    if (pdfConfig.watermark) {
      doc.setFontSize(50);
      doc.setTextColor(200, 200, 200);
      doc.text(pdfConfig.watermark, 105, 150, {
        angle: 45,
        align: 'center'
      });
    }

    return doc;
  }, [tasks, stakeholders, assignments, project, projectName, pdfConfig]);

  const startExport = useCallback(async () => {
    if (disabled || state.isExporting) return;

    try {
      setState(prev => ({
        ...prev,
        isExporting: true,
        progress: 0,
        message: 'Starting PDF export...',
        error: null,
        completed: false,
      }));

      setState(prev => ({ ...prev, progress: 25, message: 'Creating PDF document...' }));
      
      const doc = await createPDFFile();
      
      setState(prev => ({ ...prev, progress: 75, message: 'Generating file...' }));
      
      const fileName = `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_RACI_Matrix_${new Date().toISOString().split('T')[0]}.pdf`;
      
      setState(prev => ({ ...prev, progress: 90, message: 'Preparing download...' }));
      
      // Save the PDF
      doc.save(fileName);
      
      setState(prev => ({ 
        ...prev, 
        progress: 100, 
        message: 'PDF export completed successfully!',
        completed: true,
        isExporting: false 
      }));
      
      onExportComplete?.(fileName);
      
      // Reset after delay
      setTimeout(() => {
        setState(prev => ({
          ...prev,
          progress: 0,
          message: '',
          completed: false,
        }));
      }, 3000);
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'PDF export failed';
      setState(prev => ({
        ...prev,
        error: errorMessage,
        isExporting: false,
        progress: 0,
        message: '',
      }));
      onExportError?.(errorMessage);
    }
  }, [disabled, state.isExporting, createPDFFile, projectName, onExportComplete, onExportError]);

  const resetState = useCallback(() => {
    setState({
      isExporting: false,
      progress: 0,
      message: '',
      error: null,
      completed: false,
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
    if (!state.isExporting && !state.completed) return null;

    return (
      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">
            PDF Export Progress
          </span>
          <span className="text-sm text-gray-500">
            {state.progress}%
          </span>
        </div>
        
        <div className={progressBarStyles.container}>
          <div 
            className={`${progressBarStyles.bar} ${progressBarStyles.gradient}`}
            style={{ width: `${state.progress}%` }}
          />
        </div>
        
        <p className="mt-2 text-xs text-gray-600">
          {state.message}
        </p>
      </div>
    );
  };

  const renderSuccessMessage = () => {
    if (!state.completed) return null;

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
              The file has been downloaded to your computer.
            </p>
          </div>
        </div>
        
        <div className="mt-4 flex space-x-3">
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
          onClick={startExport}
          disabled={disabled || state.isExporting}
          className={getButtonStyles()}
        >
          {state.isExporting && (
            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          )}
          
          {state.isExporting ? (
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
      {renderProgressIndicator()}
      {renderSuccessMessage()}
      {state.error && renderErrorMessage()}
      {renderAdvancedOptions()}
    </div>
  );
};

// ============================================================================
// Export Default
// ============================================================================

export default PDFExportButton;