/**
 * PDF Preview Component
 * 
 * Interactive PDF preview component for RACI Matrix exports with
 * real-time configuration updates and visual feedback.
 */

'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  PDFLayout,
  PDFColors,
  PDFFonts,
  PDFExportConfig,
  defaultPDFConfig,
} from '../../lib/export/pdf-styles';
import type { ExportMatrixData } from '../../types/export';

// ============================================================================
// Component Props & Types
// ============================================================================

interface PDFPreviewProps {
  /** Matrix data to preview */
  data: ExportMatrixData;
  /** PDF configuration */
  config?: PDFExportConfig;
  /** Preview dimensions */
  width?: number;
  height?: number;
  /** Show preview controls */
  showControls?: boolean;
  /** Configuration change callback */
  onConfigChange?: (config: PDFExportConfig) => void;
  /** Custom className */
  className?: string;
}

interface PreviewPage {
  pageNumber: number;
  title: string;
  content: React.ReactNode;
  pageType: 'title' | 'matrix' | 'legend' | 'validation' | 'workload' | 'summary';
}

interface PreviewDimensions {
  width: number;
  height: number;
  scale: number;
}

// ============================================================================
// Main Component
// ============================================================================

export const PDFPreview: React.FC<PDFPreviewProps> = ({
  data,
  config = defaultPDFConfig,
  width = 400,
  height = 300,
  showControls = true,
  onConfigChange,
  className = '',
}) => {
  // ==========================================================================
  // State Management
  // ==========================================================================

  const [currentPage, setCurrentPage] = useState(1);
  const [previewConfig, setPreviewConfig] = useState<PDFExportConfig>(config);
  const [showPageSelector, setShowPageSelector] = useState(false);

  // ==========================================================================
  // Calculations and Memoization
  // ==========================================================================

  const dimensions = useMemo<PreviewDimensions>(() => {
    // Calculate scale to fit preview area
    const aspectRatio = PDFLayout.PAGE.WIDTH / PDFLayout.PAGE.HEIGHT;
    let previewWidth = width;
    let previewHeight = height;

    if (width / height > aspectRatio) {
      previewWidth = height * aspectRatio;
    } else {
      previewHeight = width / aspectRatio;
    }

    return {
      width: previewWidth,
      height: previewHeight,
      scale: previewWidth / PDFLayout.PAGE.WIDTH,
    };
  }, [width, height]);

  const previewPages = useMemo<PreviewPage[]>(() => {
    const pages: PreviewPage[] = [];
    let pageNumber = 1;

    // Title page
    if (previewConfig.includeTitle) {
      pages.push({
        pageNumber: pageNumber++,
        title: 'Title Page',
        content: renderTitlePagePreview(),
        pageType: 'title',
      });
    }

    // Matrix pages (simplified to show just the first page)
    const matrixPageCount = Math.ceil(data.tasks.length / previewConfig.tableConfig.maxRowsPerPage);
    for (let i = 0; i < matrixPageCount; i++) {
      pages.push({
        pageNumber: pageNumber++,
        title: `RACI Matrix ${matrixPageCount > 1 ? `(${i + 1}/${matrixPageCount})` : ''}`,
        content: renderMatrixPagePreview(i),
        pageType: 'matrix',
      });
    }

    // Legend page
    if (previewConfig.legendConfig.position === 'separate-page') {
      pages.push({
        pageNumber: pageNumber++,
        title: 'Legend & Guide',
        content: renderLegendPagePreview(),
        pageType: 'legend',
      });
    }

    // Additional sections
    if (data.validationResults) {
      pages.push({
        pageNumber: pageNumber++,
        title: 'Validation Results',
        content: renderValidationPagePreview(),
        pageType: 'validation',
      });
    }

    if (data.workloadAnalysis) {
      pages.push({
        pageNumber: pageNumber++,
        title: 'Workload Analysis',
        content: renderWorkloadPagePreview(),
        pageType: 'workload',
      });
    }

    if (previewConfig.includeSummary) {
      pages.push({
        pageNumber: pageNumber++,
        title: 'Executive Summary',
        content: renderSummaryPagePreview(),
        pageType: 'summary',
      });
    }

    return pages;
  }, [data, previewConfig]);

  const currentPageData = useMemo(() => {
    return previewPages.find(page => page.pageNumber === currentPage) || previewPages[0];
  }, [previewPages, currentPage]);

  // ==========================================================================
  // Event Handlers
  // ==========================================================================

  const handleConfigChange = useCallback((newConfig: Partial<PDFExportConfig>) => {
    const updatedConfig = { ...previewConfig, ...newConfig };
    setPreviewConfig(updatedConfig);
    onConfigChange?.(updatedConfig);
  }, [previewConfig, onConfigChange]);

  const navigatePage = useCallback((direction: 'prev' | 'next') => {
    setCurrentPage(prev => {
      if (direction === 'prev') {
        return Math.max(1, prev - 1);
      } else {
        return Math.min(previewPages.length, prev + 1);
      }
    });
  }, [previewPages.length]);

  // ==========================================================================
  // Preview Render Functions
  // ==========================================================================

  const renderTitlePagePreview = () => (
    <div className="h-full flex flex-col justify-center items-center p-8 bg-white">
      {/* SCEX Logo placeholder */}
      <div className="flex items-center mb-6">
        <div 
          className="w-4 h-4 rounded-full mr-2"
          style={{ backgroundColor: PDFColors.CYAN }}
        />
        <div 
          className="w-4 h-4 rounded-full"
          style={{ backgroundColor: PDFColors.PURPLE }}
        />
      </div>
      
      {/* Title */}
      <h1 
        className="text-2xl font-bold text-center mb-2"
        style={{ color: PDFColors.CYAN }}
      >
        RACI Matrix Report
      </h1>
      
      {/* Project name */}
      <h2 
        className="text-lg text-center mb-8"
        style={{ color: PDFColors.PURPLE }}
      >
        {data.project.name}
      </h2>

      {/* Key information */}
      <div className="space-y-2 text-sm text-gray-700 text-center">
        <div>Status: {data.project.status.replace(/_/g, ' ').toUpperCase()}</div>
        <div>Tasks: {data.project.totalTasks} | Stakeholders: {data.project.totalStakeholders}</div>
        <div>Generated: {new Date().toLocaleDateString()}</div>
      </div>
    </div>
  );

  const renderMatrixPagePreview = (pageIndex: number) => {
    const startIndex = pageIndex * previewConfig.tableConfig.maxRowsPerPage;
    const endIndex = Math.min(startIndex + previewConfig.tableConfig.maxRowsPerPage, data.tasks.length);
    const pageTasks = data.tasks.slice(startIndex, endIndex);

    return (
      <div className="h-full p-4 bg-white overflow-hidden">
        {/* Header */}
        <div className="mb-4">
          <h3 
            className="text-lg font-bold"
            style={{ color: PDFColors.BLACK }}
          >
            RACI Matrix - {data.project.name}
          </h3>
        </div>

        {/* Table preview */}
        <div className="text-xs">
          {/* Table headers */}
          <div className="flex border-b-2 border-gray-300 pb-1 mb-2">
            <div className="w-32 font-bold" style={{ color: PDFColors.WHITE, backgroundColor: PDFColors.CYAN }}>
              Task
            </div>
            <div className="w-16 font-bold" style={{ color: PDFColors.WHITE, backgroundColor: PDFColors.CYAN }}>
              Priority
            </div>
            {data.stakeholders.slice(0, 6).map(stakeholder => (
              <div 
                key={stakeholder.id} 
                className="w-12 font-bold text-center truncate"
                style={{ color: PDFColors.WHITE, backgroundColor: PDFColors.CYAN }}
              >
                {stakeholder.name.substring(0, 8)}
              </div>
            ))}
            {data.stakeholders.length > 6 && (
              <div 
                className="w-8 font-bold text-center"
                style={{ color: PDFColors.WHITE, backgroundColor: PDFColors.CYAN }}
              >
                ...
              </div>
            )}
          </div>

          {/* Table rows */}
          {pageTasks.slice(0, 8).map((task, index) => (
            <div 
              key={task.id}
              className={`flex border-b py-1 ${index % 2 === 1 ? 'bg-gray-50' : 'bg-white'}`}
            >
              <div className="w-32 truncate">{task.name}</div>
              <div className="w-16 text-center">
                <span 
                  className="px-1 text-xs rounded"
                  style={{ 
                    backgroundColor: getPriorityColor(task.priority),
                    color: 'white'
                  }}
                >
                  {task.priority.charAt(0).toUpperCase()}
                </span>
              </div>
              {data.stakeholders.slice(0, 6).map(stakeholder => {
                const assignment = data.assignments.find(a => 
                  a.taskId === task.id && a.stakeholderId === stakeholder.id
                );
                return (
                  <div key={stakeholder.id} className="w-12 text-center">
                    {assignment && (
                      <span 
                        className="inline-block w-6 h-6 text-xs font-bold text-white rounded leading-6"
                        style={{ backgroundColor: PDFColors.RACI[assignment.role as keyof typeof PDFColors.RACI] }}
                      >
                        {assignment.role}
                      </span>
                    )}
                  </div>
                );
              })}
              {data.stakeholders.length > 6 && <div className="w-8"></div>}
            </div>
          ))}

          {pageTasks.length > 8 && (
            <div className="text-center text-gray-500 py-2">
              ... and {pageTasks.length - 8} more tasks
            </div>
          )}
        </div>

        {/* Legend preview (if bottom position) */}
        {previewConfig.legendConfig.position === 'bottom' && pageIndex === Math.ceil(data.tasks.length / previewConfig.tableConfig.maxRowsPerPage) - 1 && (
          <div className="mt-4 pt-4 border-t">
            <div className="text-sm font-bold mb-2">RACI Legend</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {Object.entries(PDFColors.RACI).map(([role, color]) => (
                <div key={role} className="flex items-center">
                  <div 
                    className="w-3 h-3 mr-2"
                    style={{ backgroundColor: color }}
                  />
                  <span>{role} - {getRoleDescription(role as keyof typeof PDFColors.RACI)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderLegendPagePreview = () => (
    <div className="h-full p-4 bg-white">
      <h3 
        className="text-lg font-bold mb-6"
        style={{ color: PDFColors.CYAN }}
      >
        RACI Matrix Legend & Guide
      </h3>

      <div className="space-y-4">
        {Object.entries(PDFColors.RACI).map(([role, color]) => (
          <div key={role} className="border-b pb-3">
            <div className="flex items-center mb-2">
              <div 
                className="w-6 h-6 mr-3 flex items-center justify-center text-white font-bold text-sm"
                style={{ backgroundColor: color }}
              >
                {role}
              </div>
              <h4 className="font-bold" style={{ color }}>
                {role} - {getRoleDescription(role as keyof typeof PDFColors.RACI)}
              </h4>
            </div>
            <p className="text-sm text-gray-600 ml-9">
              {getRoleExplanation(role as keyof typeof PDFColors.RACI)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );

  const renderValidationPagePreview = () => (
    <div className="h-full p-4 bg-white">
      <h3 className="text-lg font-bold mb-4">Validation Results</h3>
      
      {data.validationResults && (
        <div className="space-y-4">
          <div className="flex items-center">
            <span className="font-medium mr-2">Status:</span>
            <span 
              className={`px-2 py-1 rounded text-sm ${
                data.validationResults.isValid ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {data.validationResults.isValid ? 'VALID' : 'INVALID'}
            </span>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>Total Issues: {data.validationResults.totalIssues}</div>
            <div>Errors: {data.validationResults.errorCount}</div>
            <div>Warnings: {data.validationResults.warningCount}</div>
            <div>Last Check: {data.validationResults.lastValidated.toLocaleDateString()}</div>
          </div>

          {data.validationResults.issues.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">Issues Found:</h4>
              <div className="space-y-1 text-xs">
                {data.validationResults.issues.slice(0, 5).map((issue, index) => (
                  <div key={index} className="flex items-start">
                    <span 
                      className={`inline-block w-2 h-2 rounded-full mr-2 mt-1 ${
                        issue.type === 'error' ? 'bg-red-500' : 'bg-yellow-500'
                      }`}
                    />
                    <span>{issue.message}</span>
                  </div>
                ))}
                {data.validationResults.issues.length > 5 && (
                  <div className="text-gray-500">... and {data.validationResults.issues.length - 5} more</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderWorkloadPagePreview = () => (
    <div className="h-full p-4 bg-white">
      <h3 className="text-lg font-bold mb-4">Stakeholder Workload Analysis</h3>
      
      {data.workloadAnalysis && (
        <div className="space-y-2">
          {/* Table headers */}
          <div className="grid grid-cols-5 gap-2 text-xs font-bold border-b pb-1">
            <div>Stakeholder</div>
            <div className="text-center">Total</div>
            <div className="text-center">R/A/C/I</div>
            <div className="text-center">Score</div>
            <div className="text-center">Status</div>
          </div>
          
          {/* Table data */}
          {data.workloadAnalysis.slice(0, 6).map((stakeholder, index) => (
            <div key={stakeholder.stakeholderId} className="grid grid-cols-5 gap-2 text-xs py-1">
              <div className="truncate">{stakeholder.stakeholderName}</div>
              <div className="text-center">{stakeholder.totalTasks}</div>
              <div className="text-center">
                {stakeholder.responsibleTasks}/{stakeholder.accountableTasks}/
                {stakeholder.consultedTasks}/{stakeholder.informedTasks}
              </div>
              <div className="text-center">{stakeholder.workloadScore.toFixed(1)}</div>
              <div className="text-center">
                <span 
                  className={`px-1 py-0.5 rounded text-xs ${
                    stakeholder.isOverallocated 
                      ? 'bg-red-100 text-red-800' 
                      : 'bg-green-100 text-green-800'
                  }`}
                >
                  {stakeholder.isOverallocated ? 'OVER' : 'OK'}
                </span>
              </div>
            </div>
          ))}
          
          {data.workloadAnalysis.length > 6 && (
            <div className="text-center text-gray-500 py-2 text-xs">
              ... and {data.workloadAnalysis.length - 6} more stakeholders
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderSummaryPagePreview = () => (
    <div className="h-full p-4 bg-white">
      <h3 className="text-lg font-bold mb-4">Executive Summary</h3>
      
      <div className="space-y-4 text-sm">
        <div>
          <h4 className="font-medium mb-2">Project Overview</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>Project: {data.project.name}</div>
            <div>Status: {data.project.status.replace(/_/g, ' ').toUpperCase()}</div>
            <div>Tasks: {data.project.totalTasks}</div>
            <div>Stakeholders: {data.project.totalStakeholders}</div>
            <div>Assignments: {data.project.totalAssignments}</div>
            <div>Completion: {data.project.completionPercentage}%</div>
          </div>
        </div>

        <div>
          <h4 className="font-medium mb-2">RACI Distribution</h4>
          <div className="grid grid-cols-2 gap-1 text-xs">
            {Object.entries(calculateRACIDistribution()).map(([role, count]) => (
              <div key={role} className="flex items-center">
                <div 
                  className="w-3 h-3 mr-2"
                  style={{ backgroundColor: PDFColors.RACI[role as keyof typeof PDFColors.RACI] }}
                />
                <span>{getRoleDescription(role as keyof typeof PDFColors.RACI)}: {count}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-medium mb-2">Key Recommendations</h4>
          <div className="space-y-1 text-xs">
            <div>• Regular review of RACI assignments recommended</div>
            <div>• Ensure all stakeholders understand their roles</div>
            <div>• Consider workload balance across team members</div>
          </div>
        </div>
      </div>
    </div>
  );

  // ==========================================================================
  // Utility Functions
  // ==========================================================================

  const getPriorityColor = (priority: string) => {
    const colors = {
      low: '#3498db',
      medium: '#f39c12',
      high: '#e74c3c',
      critical: '#8e44ad',
    };
    return colors[priority as keyof typeof colors] || colors.medium;
  };

  const getRoleDescription = (role: keyof typeof PDFColors.RACI) => {
    const descriptions = {
      R: 'Responsible',
      A: 'Accountable',
      C: 'Consulted',
      I: 'Informed',
    };
    return descriptions[role];
  };

  const getRoleExplanation = (role: keyof typeof PDFColors.RACI) => {
    const explanations = {
      R: 'Person who performs the work to complete the task',
      A: 'Person who is ultimately answerable for completion',
      C: 'Person who provides input and expertise',
      I: 'Person who needs to be kept informed',
    };
    return explanations[role];
  };

  const calculateRACIDistribution = () => {
    const distribution = { R: 0, A: 0, C: 0, I: 0 };
    data.assignments.forEach(assignment => {
      distribution[assignment.role as keyof typeof distribution]++;
    });
    return distribution;
  };

  // ==========================================================================
  // Main Render
  // ==========================================================================

  return (
    <div className={`pdf-preview-component ${className}`}>
      {/* Preview Area */}
      <div 
        className="relative bg-gray-100 border rounded-lg overflow-hidden shadow-lg"
        style={{ 
          width: dimensions.width, 
          height: dimensions.height 
        }}
      >
        {/* Page Content */}
        <div 
          className="absolute inset-0 origin-top-left bg-white shadow-sm"
          style={{ transform: `scale(${dimensions.scale})` }}
        >
          {currentPageData?.content}
        </div>

        {/* Page overlay info */}
        <div className="absolute top-2 right-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
          {currentPageData?.title}
        </div>
      </div>

      {/* Controls */}
      {showControls && (
        <div className="mt-4 space-y-3">
          {/* Page Navigation */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigatePage('prev')}
              disabled={currentPage === 1}
              className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded"
            >
              ← Previous
            </button>

            <div className="relative">
              <button
                onClick={() => setShowPageSelector(!showPageSelector)}
                className="px-4 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50"
              >
                Page {currentPage} of {previewPages.length}
              </button>
              
              {showPageSelector && (
                <div className="absolute top-full mt-1 left-0 bg-white border border-gray-300 rounded shadow-lg z-10 min-w-full">
                  {previewPages.map(page => (
                    <button
                      key={page.pageNumber}
                      onClick={() => {
                        setCurrentPage(page.pageNumber);
                        setShowPageSelector(false);
                      }}
                      className={`block w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${
                        page.pageNumber === currentPage ? 'bg-blue-50 text-blue-700' : ''
                      }`}
                    >
                      {page.pageNumber}. {page.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => navigatePage('next')}
              disabled={currentPage === previewPages.length}
              className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed rounded"
            >
              Next →
            </button>
          </div>

          {/* Quick Settings */}
          <div className="flex items-center space-x-4 text-xs">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={previewConfig.includeTitle}
                onChange={(e) => handleConfigChange({ includeTitle: e.target.checked })}
                className="mr-1"
              />
              Title Page
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={previewConfig.legendConfig.includeRACILegend}
                onChange={(e) => handleConfigChange({
                  legendConfig: {
                    ...previewConfig.legendConfig,
                    includeRACILegend: e.target.checked
                  }
                })}
                className="mr-1"
              />
              Legend
            </label>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={previewConfig.includeSummary}
                onChange={(e) => handleConfigChange({ includeSummary: e.target.checked })}
                className="mr-1"
              />
              Summary
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Export Default
// ============================================================================

export default PDFPreview;