/**
 * CSV Export Button Component for RACI Matrix Pro
 * 
 * Interactive export button with progress tracking, format options,
 * and download management for CSV exports.
 */

'use client';

import React, { useState, useCallback } from 'react';
import { trpc } from '@/lib/trpc/client';
import Papa from 'papaparse';

// ============================================================================
// Component Props and Types
// ============================================================================

interface CSVExportButtonProps {
  /** Export type */
  exportType: 'matrix' | 'tasks' | 'stakeholders' | 'assignments';
  /** Project/Matrix ID for context */
  projectId: string;
  /** Button label */
  label?: string;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'outline';
  /** Button size */
  size?: 'sm' | 'md' | 'lg';
  /** Custom CSS classes */
  className?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Auto-download on completion */
  autoDownload?: boolean;
  /** Callback when export starts */
  onExportStart?: () => void;
  /** Callback when export completes */
  onExportComplete?: (fileName: string) => void;
  /** Callback when export fails */
  onExportError?: (error: string) => void;
}

interface ExportProgress {
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  message: string;
}

// ============================================================================
// Default Export Options
// ============================================================================

interface CSVExportOptions {
  includeHeaders: boolean;
  delimiter: string;
  dateFormat: string;
}

const DEFAULT_EXPORT_OPTIONS: CSVExportOptions = {
  includeHeaders: true,
  delimiter: ',',
  dateFormat: 'YYYY-MM-DD',
};

// ============================================================================
// CSV Export Button Component
// ============================================================================

export function CSVExportButton({
  exportType,
  projectId,
  label,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  autoDownload = true,
  onExportStart,
  onExportComplete,
  onExportError,
}: CSVExportButtonProps) {
  // State management
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    status: 'pending',
    progress: 0,
    message: '',
  });
  const [showOptions, setShowOptions] = useState(false);
  const [exportOptions, setExportOptions] = useState<CSVExportOptions>(DEFAULT_EXPORT_OPTIONS);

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
    limit: 10000,
  });

  const { data: project } = trpc.project.get.useQuery({ id: projectId });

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

      // Progress simulation
      setExportProgress({
        status: 'processing',
        progress: 25,
        message: 'Fetching data...',
      });

      // Execute export based on type
      let csvContent: string;
      let fileName: string;
      
      switch (exportType) {
        case 'matrix':
          const matrixResult = await exportMatrix();
          csvContent = matrixResult.csvContent;
          fileName = matrixResult.fileName;
          break;
        case 'tasks':
          const tasksResult = await exportTasks();
          csvContent = tasksResult.csvContent;
          fileName = tasksResult.fileName;
          break;
        case 'stakeholders':
          const stakeholdersResult = await exportStakeholders();
          csvContent = stakeholdersResult.csvContent;
          fileName = stakeholdersResult.fileName;
          break;
        case 'assignments':
          const assignmentsResult = await exportAssignments();
          csvContent = assignmentsResult.csvContent;
          fileName = assignmentsResult.fileName;
          break;
        default:
          throw new Error(`Unsupported export type: ${exportType}`);
      }

      setExportProgress({
        status: 'processing',
        progress: 75,
        message: 'Generating CSV...',
      });

      // Auto-download if enabled
      if (autoDownload) {
        downloadCSV(csvContent, fileName);
      }

      setExportProgress({
        status: 'completed',
        progress: 100,
        message: 'Export completed successfully',
      });

      onExportComplete?.(fileName);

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
        setExportProgress({
          status: 'pending',
          progress: 0,
          message: '',
        });
      }, 3000);
    }
  }, [
    exportType,
    projectId,
    isExporting,
    disabled,
    autoDownload,
    onExportStart,
    onExportComplete,
    onExportError,
    tasks,
    stakeholders,
    assignments,
    project,
  ]);

  // Export functions
  const exportMatrix = useCallback(async () => {
    if (!tasks?.items || !stakeholders?.items || !assignments?.items) {
      throw new Error('Required data not loaded');
    }

    // Create RACI matrix format
    const headers = ['Task', 'Category', 'Priority', 'Status', ...stakeholders.items.map(s => s.name)];
    const rows = tasks.items.map(task => {
      const row = [task.name, task.category || '', task.priority || '', task.status || ''];
      
      // Add RACI assignments for each stakeholder
      stakeholders.items.forEach(stakeholder => {
        const assignment = assignments.items.find(a => a.taskId === task.id && a.stakeholderId === stakeholder.id);
        row.push(assignment ? assignment.role : '');
      });
      
      return row;
    });

    const csvContent = Papa.unparse([headers, ...rows], {
      delimiter: exportOptions.delimiter,
    });

    const projectName = project?.project?.name || 'RACI Matrix';
    const fileName = `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_matrix_${new Date().toISOString().split('T')[0]}.csv`;

    return { csvContent, fileName };
  }, [tasks, stakeholders, assignments, project, exportOptions]);

  const exportTasks = useCallback(async () => {
    if (!tasks?.items) {
      throw new Error('Tasks data not loaded');
    }

    const headers = ['ID', 'Name', 'Description', 'Category', 'Priority', 'Status', 'Created Date'];
    const rows = tasks.items.map(task => [
      task.id,
      task.name,
      task.description || '',
      task.category || '',
      task.priority || '',
      task.status || '',
      new Date(task.createdAt).toLocaleDateString()
    ]);

    const csvContent = Papa.unparse([headers, ...rows], {
      delimiter: exportOptions.delimiter,
    });

    const projectName = project?.project?.name || 'RACI Matrix';
    const fileName = `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_tasks_${new Date().toISOString().split('T')[0]}.csv`;

    return { csvContent, fileName };
  }, [tasks, project, exportOptions]);

  const exportStakeholders = useCallback(async () => {
    if (!stakeholders?.items) {
      throw new Error('Stakeholders data not loaded');
    }

    const headers = ['ID', 'Name', 'Email', 'Role', 'Department', 'Active', 'Created Date'];
    const rows = stakeholders.items.map(stakeholder => [
      stakeholder.id,
      stakeholder.name,
      stakeholder.email || '',
      stakeholder.role || '',
      stakeholder.department || '',
      (stakeholder as any).isActive ? 'Yes' : 'No',
      new Date(stakeholder.createdAt).toLocaleDateString()
    ]);

    const csvContent = Papa.unparse([headers, ...rows], {
      delimiter: exportOptions.delimiter,
    });

    const projectName = project?.project?.name || 'RACI Matrix';
    const fileName = `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_stakeholders_${new Date().toISOString().split('T')[0]}.csv`;

    return { csvContent, fileName };
  }, [stakeholders, project, exportOptions]);

  const exportAssignments = useCallback(async () => {
    if (!assignments?.items || !tasks?.items || !stakeholders?.items) {
      throw new Error('Required data not loaded');
    }

    const headers = ['Task ID', 'Task Name', 'Stakeholder ID', 'Stakeholder Name', 'RACI Role', 'Role Description', 'Created Date'];
    const rows = assignments.items.map(assignment => {
      const task = tasks.items.find(t => t.id === assignment.taskId);
      const stakeholder = stakeholders.items.find(s => s.id === assignment.stakeholderId);
      const roleDescriptions = {
        'R': 'Responsible',
        'A': 'Accountable',
        'C': 'Consulted',
        'I': 'Informed'
      };
      
      return [
        assignment.taskId,
        task?.name || '',
        assignment.stakeholderId,
        stakeholder?.name || '',
        assignment.role,
        roleDescriptions[assignment.role as keyof typeof roleDescriptions] || '',
        new Date(assignment.createdAt).toLocaleDateString()
      ];
    });

    const csvContent = Papa.unparse([headers, ...rows], {
      delimiter: exportOptions.delimiter,
    });

    const projectName = project?.project?.name || 'RACI Matrix';
    const fileName = `${projectName.replace(/[^a-zA-Z0-9]/g, '_')}_assignments_${new Date().toISOString().split('T')[0]}.csv`;

    return { csvContent, fileName };
  }, [assignments, tasks, stakeholders, project, exportOptions]);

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
          onClick={showOptions ? () => setShowOptions(false) : handleExport}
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

    </div>
  );
}



// ============================================================================
// Export Default
// ============================================================================

export default CSVExportButton;