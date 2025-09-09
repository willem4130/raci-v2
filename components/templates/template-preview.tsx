/**
 * Template Preview Component for RACI Matrix Pro
 * 
 * Interactive template preview with RACI matrix visualization,
 * analysis insights, validation warnings, and customization options.
 */

'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTemplatePreview } from '@/hooks/use-templates';
import {
  RaciTemplate,
  TemplatePreview as ITemplatePreview,
  TemplateTask,
  TemplateStakeholder,
  TemplateAssignment,
  TemplateCustomization
} from '@/types/templates';

// ============================================================================
// Types & Interfaces
// ============================================================================

interface TemplatePreviewProps {
  templateId: string;
  onApply?: (templateId: string, customization: TemplateCustomization) => void;
  onClose?: () => void;
  className?: string;
}

interface RaciMatrixProps {
  tasks: TemplateTask[];
  stakeholders: TemplateStakeholder[];
  assignments: TemplateAssignment[];
  selectedTasks?: Set<string>;
  selectedStakeholders?: Set<string>;
  onTaskToggle?: (taskId: string) => void;
  onStakeholderToggle?: (stakeholderId: string) => void;
  readOnly?: boolean;
}

interface AnalysisChartsProps {
  analysis: ITemplatePreview['analysis'];
}

interface ValidationWarningsProps {
  warnings: ITemplatePreview['validation']['warnings'];
}

interface CustomizationPanelProps {
  template: RaciTemplate;
  selectedTasks: Set<string>;
  selectedStakeholders: Set<string>;
  onTaskToggle: (taskId: string) => void;
  onStakeholderToggle: (stakeholderId: string) => void;
  onCustomizationChange: (customization: Partial<TemplateCustomization>) => void;
}

// ============================================================================
// Utility Functions
// ============================================================================

const getRoleColor = (role: 'R' | 'A' | 'C' | 'I'): string => {
  switch (role) {
    case 'R': return 'bg-green-100 text-green-800 border-green-200';
    case 'A': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'C': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'I': return 'bg-gray-100 text-gray-800 border-gray-200';
    default: return 'bg-gray-50 text-gray-500 border-gray-100';
  }
};

const getRoleDescription = (role: 'R' | 'A' | 'C' | 'I'): string => {
  switch (role) {
    case 'R': return 'Responsible - Does the work';
    case 'A': return 'Accountable - Ensures completion';
    case 'C': return 'Consulted - Provides input';
    case 'I': return 'Informed - Kept updated';
    default: return '';
  }
};

const formatDuration = (hours: number): string => {
  if (hours < 8) return `${hours}h`;
  const days = Math.round(hours / 8);
  return `${days}d`;
};

const getComplexityColor = (score: number): string => {
  if (score < 1) return 'text-green-600';
  if (score < 2) return 'text-yellow-600';
  return 'text-red-600';
};

// ============================================================================
// RACI Matrix Component
// ============================================================================

const RaciMatrix: React.FC<RaciMatrixProps> = ({
  tasks,
  stakeholders,
  assignments,
  selectedTasks = new Set(),
  selectedStakeholders = new Set(),
  onTaskToggle,
  onStakeholderToggle,
  readOnly = false
}) => {
  // Create assignment lookup for quick access
  const assignmentLookup = useMemo(() => {
    const lookup: Record<string, 'R' | 'A' | 'C' | 'I'> = {};
    assignments.forEach(assignment => {
      const key = `${assignment.taskId}-${assignment.stakeholderId}`;
      lookup[key] = assignment.role;
    });
    return lookup;
  }, [assignments]);

  const handleTaskToggle = useCallback((taskId: string) => {
    if (!readOnly && onTaskToggle) {
      onTaskToggle(taskId);
    }
  }, [readOnly, onTaskToggle]);

  const handleStakeholderToggle = useCallback((stakeholderId: string) => {
    if (!readOnly && onStakeholderToggle) {
      onStakeholderToggle(stakeholderId);
    }
  }, [readOnly, onStakeholderToggle]);

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="sticky left-0 bg-gray-50 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r border-gray-200 min-w-64">
                Tasks
              </th>
              {stakeholders.map(stakeholder => (
                <th
                  key={stakeholder.id}
                  className={`px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider min-w-24 ${
                    !readOnly ? 'cursor-pointer hover:bg-gray-100' : ''
                  } ${
                    selectedStakeholders.has(stakeholder.id) ? 'bg-blue-50' : ''
                  }`}
                  onClick={() => handleStakeholderToggle(stakeholder.id)}
                >
                  <div className="flex flex-col items-center">
                    <div 
                      className="w-4 h-4 rounded-full mb-1"
                      style={{ backgroundColor: stakeholder.color || '#6B7280' }}
                    />
                    <div className="truncate max-w-20" title={stakeholder.name}>
                      {stakeholder.name}
                    </div>
                    <div className="text-xs text-gray-400 truncate max-w-20" title={stakeholder.role}>
                      {stakeholder.role}
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {tasks.map((task, taskIndex) => (
              <tr 
                key={task.id}
                className={`${
                  selectedTasks.has(task.id) ? 'bg-blue-50' : taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                }`}
              >
                <td 
                  className={`sticky left-0 ${
                    selectedTasks.has(task.id) ? 'bg-blue-50' : taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                  } px-6 py-4 border-r border-gray-200 ${
                    !readOnly ? 'cursor-pointer hover:bg-blue-50' : ''
                  }`}
                  onClick={() => handleTaskToggle(task.id)}
                >
                  <div className="flex items-center">
                    {!readOnly && (
                      <input
                        type="checkbox"
                        checked={selectedTasks.has(task.id)}
                        onChange={() => handleTaskToggle(task.id)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded mr-3"
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate" title={task.name}>
                        {task.name}
                      </div>
                      {task.category && (
                        <div className="text-xs text-gray-500">
                          {task.category}
                        </div>
                      )}
                      {task.estimatedHours && (
                        <div className="text-xs text-gray-400">
                          {formatDuration(task.estimatedHours)}
                        </div>
                      )}
                      <div className="flex items-center mt-1">
                        <span className={`px-2 py-1 text-xs font-medium rounded ${
                          task.priority === 'critical' ? 'bg-red-100 text-red-800' :
                          task.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                          task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-green-100 text-green-800'
                        }`}>
                          {task.priority}
                        </span>
                        {task.phase && (
                          <span className="ml-2 text-xs text-gray-500">
                            {task.phase}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                {stakeholders.map(stakeholder => {
                  const assignmentKey = `${task.id}-${stakeholder.id}`;
                  const role = assignmentLookup[assignmentKey];
                  
                  return (
                    <td key={stakeholder.id} className="px-3 py-4 text-center">
                      {role && (
                        <div className="flex justify-center">
                          <span 
                            className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded border ${getRoleColor(role)}`}
                            title={getRoleDescription(role)}
                          >
                            {role}
                          </span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Legend */}
      <div className="bg-gray-50 px-6 py-3 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4 text-xs">
            <span className="text-gray-500 font-medium">Legend:</span>
            {(['R', 'A', 'C', 'I'] as const).map(role => (
              <span 
                key={role}
                className={`inline-flex items-center px-2 py-1 font-medium rounded border ${getRoleColor(role)}`}
                title={getRoleDescription(role)}
              >
                {role}
              </span>
            ))}
          </div>
          <div className="text-xs text-gray-500">
            {assignments.length} assignments across {tasks.length} tasks and {stakeholders.length} stakeholders
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Analysis Charts Component
// ============================================================================

const AnalysisCharts: React.FC<AnalysisChartsProps> = ({ analysis }) => {
  const totalRoles = Object.values(analysis.roleDistribution).reduce((sum, count) => sum + count, 0);

  return (
    <div className="space-y-6">
      {/* Task Distribution */}
      <div className="bg-white p-6 border border-gray-200 rounded-lg">
        <h4 className="text-lg font-medium text-gray-900 mb-4">Task Distribution</h4>
        <div className="space-y-3">
          {Object.entries(analysis.taskDistribution).map(([category, count]) => {
            const percentage = (count / Object.values(analysis.taskDistribution).reduce((sum, c) => sum + c, 0)) * 100;
            return (
              <div key={category} className="flex items-center">
                <div className="w-24 text-sm text-gray-600 truncate" title={category}>
                  {category}
                </div>
                <div className="flex-1 mx-4">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
                <div className="w-16 text-sm text-gray-900 text-right">
                  {count} ({percentage.toFixed(0)}%)
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Role Distribution */}
      <div className="bg-white p-6 border border-gray-200 rounded-lg">
        <h4 className="text-lg font-medium text-gray-900 mb-4">RACI Role Distribution</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(analysis.roleDistribution).map(([role, count]) => {
            const percentage = totalRoles > 0 ? (count / totalRoles) * 100 : 0;
            return (
              <div key={role} className="text-center">
                <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full text-lg font-bold ${getRoleColor(role as any)}`}>
                  {role}
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-bold text-gray-900">{count}</div>
                  <div className="text-sm text-gray-500">{percentage.toFixed(0)}%</div>
                  <div className="text-xs text-gray-400">{getRoleDescription(role as any).split(' - ')[1]}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Workload Analysis */}
      <div className="bg-white p-6 border border-gray-200 rounded-lg">
        <h4 className="text-lg font-medium text-gray-900 mb-4">Workload Analysis</h4>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead>
              <tr>
                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stakeholder
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Tasks
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  R
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  A
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  C
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  I
                </th>
                <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Workload Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {analysis.workloadAnalysis.map(workload => (
                <tr key={workload.stakeholderId}>
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">
                    {workload.stakeholderName}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 text-center">
                    {workload.totalTasks}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 text-center">
                    {workload.roleBreakdown.R || 0}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 text-center">
                    {workload.roleBreakdown.A || 0}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 text-center">
                    {workload.roleBreakdown.C || 0}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 text-center">
                    {workload.roleBreakdown.I || 0}
                  </td>
                  <td className="px-4 py-3 text-sm text-center">
                    <span className={`font-medium ${
                      workload.workloadScore > 15 ? 'text-red-600' :
                      workload.workloadScore > 10 ? 'text-yellow-600' :
                      'text-green-600'
                    }`}>
                      {workload.workloadScore}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complexity & Effort */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 border border-gray-200 rounded-lg">
          <h4 className="text-lg font-medium text-gray-900 mb-4">Complexity Score</h4>
          <div className="text-center">
            <div className={`text-4xl font-bold ${getComplexityColor(analysis.complexityScore)}`}>
              {analysis.complexityScore}
            </div>
            <div className="text-sm text-gray-500 mt-2">
              {analysis.complexityScore < 1 ? 'Simple' :
               analysis.complexityScore < 2 ? 'Moderate' : 'Complex'}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 border border-gray-200 rounded-lg">
          <h4 className="text-lg font-medium text-gray-900 mb-4">Estimated Effort</h4>
          <div className="text-center">
            <div className="text-4xl font-bold text-blue-600">
              {analysis.estimatedEffort.totalHours}h
            </div>
            <div className="text-sm text-gray-500 mt-2">
              ~{Math.round(analysis.estimatedEffort.totalHours / 8)} working days
            </div>
          </div>
        </div>
      </div>

      {/* Phase Breakdown */}
      {analysis.estimatedEffort.phases.length > 0 && (
        <div className="bg-white p-6 border border-gray-200 rounded-lg">
          <h4 className="text-lg font-medium text-gray-900 mb-4">Phase Breakdown</h4>
          <div className="space-y-3">
            {analysis.estimatedEffort.phases.map(phase => {
              const percentage = (phase.hours / analysis.estimatedEffort.totalHours) * 100;
              return (
                <div key={phase.phase} className="flex items-center">
                  <div className="w-32 text-sm text-gray-600 truncate" title={phase.phase}>
                    {phase.phase}
                  </div>
                  <div className="flex-1 mx-4">
                    <div className="bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-indigo-500 h-2 rounded-full"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                  <div className="w-20 text-sm text-gray-900 text-right">
                    {phase.hours}h
                  </div>
                  <div className="w-16 text-sm text-gray-500 text-right">
                    {phase.tasks} tasks
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Validation Warnings Component
// ============================================================================

const ValidationWarnings: React.FC<ValidationWarningsProps> = ({ warnings }) => {
  if (warnings.length === 0) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <div className="flex items-center">
          <svg className="h-5 w-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-medium text-green-800">Template validation passed</span>
        </div>
        <p className="text-sm text-green-700 mt-1">
          No issues found with this template structure.
        </p>
      </div>
    );
  }

  const getWarningIcon = (type: string) => {
    switch (type) {
      case 'missing_responsible':
        return (
          <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'multiple_accountable':
        return (
          <svg className="h-5 w-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        );
      case 'overallocated_stakeholder':
        return (
          <svg className="h-5 w-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      default:
        return (
          <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  const getWarningColor = (type: string) => {
    switch (type) {
      case 'missing_responsible':
        return 'bg-red-50 border-red-200';
      case 'multiple_accountable':
        return 'bg-yellow-50 border-yellow-200';
      case 'overallocated_stakeholder':
        return 'bg-orange-50 border-orange-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="space-y-3">
      {warnings.map((warning, index) => (
        <div key={index} className={`border rounded-lg p-4 ${getWarningColor(warning.type)}`}>
          <div className="flex items-start">
            {getWarningIcon(warning.type)}
            <div className="ml-3 flex-1">
              <p className="text-sm font-medium text-gray-900">
                {warning.message}
              </p>
              {(warning.taskId || warning.stakeholderId) && (
                <div className="text-xs text-gray-500 mt-1">
                  {warning.taskId && `Task ID: ${warning.taskId}`}
                  {warning.stakeholderId && `Stakeholder ID: ${warning.stakeholderId}`}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Main Template Preview Component
// ============================================================================

export const TemplatePreview: React.FC<TemplatePreviewProps> = ({
  templateId,
  onApply,
  onClose,
  className = ''
}) => {
  const [activeTab, setActiveTab] = useState<'matrix' | 'analysis' | 'validation'>('matrix');
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [selectedStakeholders, setSelectedStakeholders] = useState<Set<string>>(new Set());
  const [customization, setCustomization] = useState<Partial<TemplateCustomization>>({});

  const { preview, isLoading, isError, error } = useTemplatePreview(templateId);

  // Initialize selections when preview loads
  React.useEffect(() => {
    if (preview) {
      setSelectedTasks(new Set(preview.template.tasks.map(t => t.id)));
      setSelectedStakeholders(new Set(preview.template.stakeholders.map(s => s.id)));
    }
  }, [preview]);

  const handleTaskToggle = useCallback((taskId: string) => {
    setSelectedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  }, []);

  const handleStakeholderToggle = useCallback((stakeholderId: string) => {
    setSelectedStakeholders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(stakeholderId)) {
        newSet.delete(stakeholderId);
      } else {
        newSet.add(stakeholderId);
      }
      return newSet;
    });
  }, []);

  const handleApply = useCallback(() => {
    if (preview && onApply) {
      const templateCustomization: TemplateCustomization = {
        projectName: customization.projectName || `Project from ${preview.template.name}`,
        projectDescription: customization.projectDescription,
        selectedTasks: Array.from(selectedTasks),
        selectedStakeholders: Array.from(selectedStakeholders),
        taskCustomizations: customization.taskCustomizations || {},
        stakeholderCustomizations: customization.stakeholderCustomizations || {},
        assignmentOverrides: customization.assignmentOverrides || [],
        additionalTasks: customization.additionalTasks || [],
        additionalStakeholders: customization.additionalStakeholders || []
      };
      
      onApply(templateId, templateCustomization);
    }
  }, [preview, onApply, templateId, selectedTasks, selectedStakeholders, customization]);

  // Loading state
  if (isLoading) {
    return (
      <div className={`bg-white shadow-xl rounded-lg ${className}`}>
        <div className="animate-pulse p-6">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-2/3 mb-6"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  // Error state
  if (isError || !preview) {
    return (
      <div className={`bg-white shadow-xl rounded-lg p-6 ${className}`}>
        <div className="text-center">
          <svg className="mx-auto h-12 w-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">Error loading template preview</h3>
          <p className="mt-1 text-sm text-gray-500">
            {error?.message || 'Failed to load template preview'}
          </p>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-300 rounded-md hover:bg-blue-100"
            >
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'matrix', name: 'RACI Matrix', icon: '📋' },
    { id: 'analysis', name: 'Analysis', icon: '📊' },
    { id: 'validation', name: 'Validation', icon: preview.validation.isValid ? '✅' : '⚠️' }
  ] as const;

  return (
    <div className={`bg-white shadow-xl rounded-lg overflow-hidden ${className}`}>
      {/* Header */}
      <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900">
              {preview.template.name}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {preview.template.description}
            </p>
            <div className="flex items-center mt-2 space-x-4">
              <span className={`px-2 py-1 text-xs font-medium rounded ${
                preview.template.complexity === 'simple' ? 'bg-green-100 text-green-800' :
                preview.template.complexity === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {preview.template.complexity}
              </span>
              <span className="text-xs text-gray-500">
                {preview.matrix.coverage.toFixed(1)}% coverage
              </span>
              <div className="flex items-center">
                {Array.from({ length: 5 }).map((_, i) => (
                  <svg
                    key={i}
                    className={`h-4 w-4 ${
                      i < Math.floor(preview.template.rating) ? 'text-yellow-400' : 'text-gray-300'
                    }`}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
                  </svg>
                ))}
                <span className="ml-1 text-xs text-gray-600">
                  {preview.template.rating.toFixed(1)}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {onApply && (
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Use Template
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8 px-6" aria-label="Tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.name}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div className="p-6">
        {activeTab === 'matrix' && (
          <div className="space-y-6">
            <RaciMatrix
              tasks={preview.matrix.tasks}
              stakeholders={preview.matrix.stakeholders}
              assignments={preview.matrix.assignments}
              selectedTasks={selectedTasks}
              selectedStakeholders={selectedStakeholders}
              onTaskToggle={handleTaskToggle}
              onStakeholderToggle={handleStakeholderToggle}
            />
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-blue-900 mb-2">Selection Summary</h4>
              <div className="text-sm text-blue-800">
                Selected {selectedTasks.size} of {preview.matrix.tasks.length} tasks and{' '}
                {selectedStakeholders.size} of {preview.matrix.stakeholders.length} stakeholders
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analysis' && (
          <AnalysisCharts analysis={preview.analysis} />
        )}

        {activeTab === 'validation' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Template Validation</h3>
              <ValidationWarnings warnings={preview.validation.warnings} />
            </div>
            
            {preview.validation.warnings.length > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-blue-900 mb-2">Recommendations</h4>
                <ul className="text-sm text-blue-800 list-disc list-inside space-y-1">
                  <li>Review and address validation warnings before using this template</li>
                  <li>Consider customizing role assignments during template application</li>
                  <li>Validate workload distribution for your specific team</li>
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TemplatePreview;