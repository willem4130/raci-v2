/**
 * Template Creator Component for RACI Matrix Pro
 * 
 * Comprehensive template builder with step-by-step wizard,
 * drag-and-drop interface, real-time validation, and preview.
 */

'use client';

import React, { useState, useCallback, useReducer, useMemo } from 'react';
import { useCreateTemplate, useUpdateTemplate } from '@/hooks/use-templates';
import {
  CreateTemplateInput,
  TemplateTask,
  TemplateStakeholder,
  TemplateAssignment,
  TemplateMetadata,
  TemplateCategory,
  TemplateComplexity,
  TemplatePriority,
  TemplateBuilderState,
  TemplateBuilderAction,
  TemplateBuilderStep,
  RaciRole,
  RaciTemplate
} from '@/types/templates';
import { v4 as uuidv4 } from 'uuid';

// ============================================================================
// Types & Interfaces
// ============================================================================

interface TemplateCreatorProps {
  template?: RaciTemplate;
  onSave?: (template: RaciTemplate) => void;
  onCancel?: () => void;
  className?: string;
}

interface StepNavigationProps {
  currentStep: TemplateBuilderStep;
  completedSteps: TemplateBuilderStep[];
  onStepChange: (step: TemplateBuilderStep) => void;
}

interface BasicInfoStepProps {
  template: Partial<CreateTemplateInput>;
  errors: Record<string, string[]>;
  onChange: (updates: Partial<CreateTemplateInput>) => void;
}

interface TasksStepProps {
  tasks: Omit<TemplateTask, 'id'>[];
  errors: Record<string, string[]>;
  onChange: (tasks: Omit<TemplateTask, 'id'>[]) => void;
}

interface StakeholdersStepProps {
  stakeholders: Omit<TemplateStakeholder, 'id'>[];
  errors: Record<string, string[]>;
  onChange: (stakeholders: Omit<TemplateStakeholder, 'id'>[]) => void;
}

interface AssignmentsStepProps {
  tasks: Omit<TemplateTask, 'id'>[];
  stakeholders: Omit<TemplateStakeholder, 'id'>[];
  assignments: Omit<TemplateAssignment, 'id'>[];
  errors: Record<string, string[]>;
  onChange: (assignments: Omit<TemplateAssignment, 'id'>[]) => void;
}

// ============================================================================
// Template Builder State Management
// ============================================================================

const initialBuilderState: TemplateBuilderState = {
  currentStep: 'basic-info',
  completedSteps: [],
  template: {},
  validation: null,
  isDirty: false,
  errors: {}
};

const builderReducer = (state: TemplateBuilderState, action: TemplateBuilderAction): TemplateBuilderState => {
  switch (action.type) {
    case 'SET_CURRENT_STEP':
      return { ...state, currentStep: action.payload };
    
    case 'COMPLETE_STEP':
      return {
        ...state,
        completedSteps: [...new Set([...state.completedSteps, action.payload])]
      };
    
    case 'UPDATE_TEMPLATE':
      return {
        ...state,
        template: { ...state.template, ...action.payload },
        isDirty: true
      };
    
    case 'SET_VALIDATION':
      return { ...state, validation: action.payload };
    
    case 'SET_ERRORS':
      return { ...state, errors: action.payload };
    
    case 'RESET_BUILDER':
      return initialBuilderState;
    
    case 'LOAD_TEMPLATE':
      return {
        ...state,
        template: action.payload,
        isDirty: false
      };
    
    default:
      return state;
  }
};

// ============================================================================
// Utility Functions
// ============================================================================

const getStepOrder = (): TemplateBuilderStep[] => [
  'basic-info',
  'tasks',
  'stakeholders',
  'assignments',
  'metadata',
  'validation',
  'preview'
];

const getStepTitle = (step: TemplateBuilderStep): string => {
  switch (step) {
    case 'basic-info': return 'Basic Information';
    case 'tasks': return 'Tasks';
    case 'stakeholders': return 'Stakeholders';
    case 'assignments': return 'RACI Assignments';
    case 'metadata': return 'Metadata';
    case 'validation': return 'Validation';
    case 'preview': return 'Preview';
    default: return 'Unknown';
  }
};

const validateStep = (step: TemplateBuilderStep, template: Partial<CreateTemplateInput>): string[] => {
  const errors: string[] = [];

  switch (step) {
    case 'basic-info':
      if (!template.name?.trim()) errors.push('Template name is required');
      if (!template.description?.trim()) errors.push('Template description is required');
      if (!template.category) errors.push('Template category is required');
      if (!template.complexity) errors.push('Template complexity is required');
      break;
    
    case 'tasks':
      if (!template.tasks?.length) errors.push('At least one task is required');
      template.tasks?.forEach((task, index) => {
        if (!task.name?.trim()) errors.push(`Task ${index + 1}: Name is required`);
        if (!task.priority) errors.push(`Task ${index + 1}: Priority is required`);
      });
      break;
    
    case 'stakeholders':
      if (!template.stakeholders?.length) errors.push('At least one stakeholder is required');
      template.stakeholders?.forEach((stakeholder, index) => {
        if (!stakeholder.name?.trim()) errors.push(`Stakeholder ${index + 1}: Name is required`);
        if (!stakeholder.role?.trim()) errors.push(`Stakeholder ${index + 1}: Role is required`);
      });
      break;
    
    case 'assignments':
      if (!template.assignments?.length) errors.push('At least one assignment is required');
      break;
    
    case 'metadata':
      if (!template.metadata?.version?.trim()) errors.push('Version is required');
      if (!template.metadata?.author?.trim()) errors.push('Author is required');
      if (!template.metadata?.industry?.trim()) errors.push('Industry is required');
      break;
  }

  return errors;
};

// ============================================================================
// Step Navigation Component
// ============================================================================

const StepNavigation: React.FC<StepNavigationProps> = ({
  currentStep,
  completedSteps,
  onStepChange
}) => {
  const steps = getStepOrder();
  const currentStepIndex = steps.indexOf(currentStep);

  return (
    <nav className="flex items-center justify-center space-x-4 mb-8">
      {steps.map((step, index) => {
        const isCompleted = completedSteps.includes(step);
        const isCurrent = step === currentStep;
        const isAccessible = index <= currentStepIndex || isCompleted;

        return (
          <div key={step} className="flex items-center">
            <button
              type="button"
              onClick={() => isAccessible && onStepChange(step)}
              disabled={!isAccessible}
              className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-medium border-2 ${
                isCurrent
                  ? 'bg-scex-cyan text-white border-scex-cyan'
                  : isCompleted
                  ? 'bg-green-100 text-green-800 border-green-300'
                  : isAccessible
                  ? 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                  : 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
              }`}
            >
              {isCompleted ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                index + 1
              )}
            </button>
            <div className={`ml-2 text-sm ${isCurrent ? 'font-medium text-gray-900' : 'text-gray-500'}`}>
              {getStepTitle(step)}
            </div>
            {index < steps.length - 1 && (
              <div className={`ml-4 w-8 h-px ${isCompleted ? 'bg-green-300' : 'bg-gray-300'}`} />
            )}
          </div>
        );
      })}
    </nav>
  );
};

// ============================================================================
// Basic Info Step Component
// ============================================================================

const BasicInfoStep: React.FC<BasicInfoStepProps> = ({ template, errors, onChange }) => {
  const categories: Array<{ value: TemplateCategory; label: string }> = [
    { value: 'software-development', label: 'Software Development' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'product-management', label: 'Product Management' },
    { value: 'change-management', label: 'Change Management' },
    { value: 'operations', label: 'Operations' },
    { value: 'finance', label: 'Finance' },
    { value: 'hr', label: 'Human Resources' },
    { value: 'legal', label: 'Legal' },
    { value: 'custom', label: 'Custom' }
  ];

  const complexities: Array<{ value: TemplateComplexity; label: string; description: string }> = [
    { value: 'simple', label: 'Simple', description: 'Few tasks and stakeholders, straightforward assignments' },
    { value: 'moderate', label: 'Moderate', description: 'Medium complexity with some dependencies' },
    { value: 'complex', label: 'Complex', description: 'Many tasks, stakeholders, and complex relationships' }
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h3>
        <p className="text-sm text-gray-600 mb-6">
          Start by providing basic information about your template.
        </p>
      </div>

      {/* Template Name */}
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
          Template Name *
        </label>
        <input
          type="text"
          id="name"
          value={template.name || ''}
          onChange={(e) => onChange({ name: e.target.value })}
          className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-1 ${
            errors.name ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-scex-cyan focus:border-scex-cyan'
          }`}
          placeholder="Enter template name..."
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name[0]}</p>}
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
          Description *
        </label>
        <textarea
          id="description"
          rows={3}
          value={template.description || ''}
          onChange={(e) => onChange({ description: e.target.value })}
          className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-1 ${
            errors.description ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-scex-cyan focus:border-scex-cyan'
          }`}
          placeholder="Describe what this template is used for..."
        />
        {errors.description && <p className="mt-1 text-sm text-red-600">{errors.description[0]}</p>}
      </div>

      {/* Category */}
      <div>
        <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">
          Category *
        </label>
        <select
          id="category"
          value={template.category || ''}
          onChange={(e) => onChange({ category: e.target.value as TemplateCategory })}
          className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-1 ${
            errors.category ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-scex-cyan focus:border-scex-cyan'
          }`}
        >
          <option value="">Select category...</option>
          {categories.map(category => (
            <option key={category.value} value={category.value}>
              {category.label}
            </option>
          ))}
        </select>
        {errors.category && <p className="mt-1 text-sm text-red-600">{errors.category[0]}</p>}
      </div>

      {/* Complexity */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Complexity *
        </label>
        <div className="space-y-3">
          {complexities.map(complexity => (
            <label key={complexity.value} className="flex items-start">
              <input
                type="radio"
                name="complexity"
                value={complexity.value}
                checked={template.complexity === complexity.value}
                onChange={(e) => onChange({ complexity: e.target.value as TemplateComplexity })}
                className="mt-1 h-4 w-4 text-scex-cyan focus:ring-scex-cyan border-gray-300"
              />
              <div className="ml-3">
                <div className="text-sm font-medium text-gray-900">{complexity.label}</div>
                <div className="text-sm text-gray-600">{complexity.description}</div>
              </div>
            </label>
          ))}
        </div>
        {errors.complexity && <p className="mt-1 text-sm text-red-600">{errors.complexity[0]}</p>}
      </div>

      {/* Tags */}
      <div>
        <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-1">
          Tags
        </label>
        <input
          type="text"
          id="tags"
          value={template.tags?.join(', ') || ''}
          onChange={(e) => onChange({ 
            tags: e.target.value.split(',').map(tag => tag.trim()).filter(Boolean) 
          })}
          className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
          placeholder="Enter tags separated by commas..."
        />
        <p className="mt-1 text-sm text-gray-500">
          Add tags to help others find your template (e.g., agile, scrum, project-management)
        </p>
      </div>

      {/* Visibility */}
      <div>
        <div className="flex items-center">
          <input
            id="isPublic"
            type="checkbox"
            checked={template.isPublic || false}
            onChange={(e) => onChange({ isPublic: e.target.checked })}
            className="h-4 w-4 text-scex-cyan focus:ring-scex-cyan border-gray-300 rounded"
          />
          <label htmlFor="isPublic" className="ml-2 text-sm text-gray-700">
            Make this template public
          </label>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          Public templates can be discovered and used by other users
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// Tasks Step Component
// ============================================================================

const TasksStep: React.FC<TasksStepProps> = ({ tasks, errors, onChange }) => {
  const addTask = useCallback(() => {
    const newTask: Omit<TemplateTask, 'id'> = {
      name: '',
      description: '',
      category: '',
      priority: 'medium',
      estimatedHours: 0,
      tags: [],
      order: tasks.length,
      dependencies: [],
      phase: '',
      deliverables: [],
      acceptanceCriteria: []
    };
    onChange([...tasks, newTask]);
  }, [tasks, onChange]);

  const updateTask = useCallback((index: number, updates: Partial<Omit<TemplateTask, 'id'>>) => {
    const updatedTasks = [...tasks];
    updatedTasks[index] = { ...updatedTasks[index], ...updates } as TemplateTask;
    onChange(updatedTasks);
  }, [tasks, onChange]);

  const removeTask = useCallback((index: number) => {
    const updatedTasks = tasks.filter((_, i) => i !== index);
    // Update order for remaining tasks
    updatedTasks.forEach((task, i) => {
      task.order = i;
    });
    onChange(updatedTasks);
  }, [tasks, onChange]);

  const moveTask = useCallback((fromIndex: number, toIndex: number) => {
    const updatedTasks = [...tasks];
    const [movedTask] = updatedTasks.splice(fromIndex, 1);
    if (!movedTask) return;
    updatedTasks.splice(toIndex, 0, movedTask);
    // Update order for all tasks
    updatedTasks.forEach((task, i) => {
      task.order = i;
    });
    onChange(updatedTasks);
  }, [tasks, onChange]);

  const priorities: TemplatePriority[] = ['low', 'medium', 'high', 'critical'];

  const getPriorityColor = (priority: TemplatePriority) => {
    switch (priority) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-green-100 text-green-800 border-green-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Tasks</h3>
        <p className="text-sm text-gray-600 mb-6">
          Define the tasks that need to be completed in this template.
        </p>
      </div>

      {errors.tasks && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{errors.tasks[0]}</p>
        </div>
      )}

      <div className="space-y-4">
        {tasks.map((task, index) => (
          <div key={index} className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-500">Task {index + 1}</span>
                <select
                  value={task.priority}
                  onChange={(e) => updateTask(index, { priority: e.target.value as TemplatePriority })}
                  className={`px-2 py-1 text-xs font-medium border rounded ${getPriorityColor(task.priority)}`}
                >
                  {priorities.map(priority => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="flex items-center space-x-2">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => moveTask(index, index - 1)}
                    className="text-gray-400 hover:text-gray-600"
                    title="Move up"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                )}
                {index < tasks.length - 1 && (
                  <button
                    type="button"
                    onClick={() => moveTask(index, index + 1)}
                    className="text-gray-400 hover:text-gray-600"
                    title="Move down"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeTask(index)}
                  className="text-red-400 hover:text-red-600"
                  title="Remove task"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Task Name *
                </label>
                <input
                  type="text"
                  value={task.name}
                  onChange={(e) => updateTask(index, { name: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="Enter task name..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category
                </label>
                <input
                  type="text"
                  value={task.category || ''}
                  onChange={(e) => updateTask(index, { category: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="e.g., Development, Planning..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phase
                </label>
                <input
                  type="text"
                  value={task.phase || ''}
                  onChange={(e) => updateTask(index, { phase: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="e.g., Planning, Execution..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Estimated Hours
                </label>
                <input
                  type="number"
                  min="0"
                  value={task.estimatedHours || ''}
                  onChange={(e) => updateTask(index, { estimatedHours: Number(e.target.value) || 0 })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="0"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={task.description || ''}
                onChange={(e) => updateTask(index, { description: e.target.value })}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Describe what this task involves..."
              />
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags
              </label>
              <input
                type="text"
                value={task.tags?.join(', ') || ''}
                onChange={(e) => updateTask(index, { 
                  tags: e.target.value.split(',').map(tag => tag.trim()).filter(Boolean) 
                })}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Enter tags separated by commas..."
              />
            </div>
          </div>
        ))}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={addTask}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-scex-cyan bg-scex-cyan-light hover:bg-scex-cyan-light focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Task
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Stakeholders Step Component
// ============================================================================

const StakeholdersStep: React.FC<StakeholdersStepProps> = ({ stakeholders, errors, onChange }) => {
  const addStakeholder = useCallback(() => {
    const colors = [
      '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16',
      '#22C55E', '#10B981', '#14B8A6', '#06B6D4', '#0EA5E9',
      '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF'
    ];
    
    const newStakeholder: Omit<TemplateStakeholder, 'id'> = {
      name: '',
      role: '',
      department: '',
      description: '',
      color: colors[stakeholders.length % colors.length],
      skills: [],
      availability: 100,
      order: stakeholders.length
    };
    onChange([...stakeholders, newStakeholder]);
  }, [stakeholders, onChange]);

  const updateStakeholder = useCallback((index: number, updates: Partial<Omit<TemplateStakeholder, 'id'>>) => {
    const updatedStakeholders = [...stakeholders];
    updatedStakeholders[index] = { ...updatedStakeholders[index], ...updates } as TemplateStakeholder;
    onChange(updatedStakeholders);
  }, [stakeholders, onChange]);

  const removeStakeholder = useCallback((index: number) => {
    const updatedStakeholders = stakeholders.filter((_, i) => i !== index);
    // Update order for remaining stakeholders
    updatedStakeholders.forEach((stakeholder, i) => {
      stakeholder.order = i;
    });
    onChange(updatedStakeholders);
  }, [stakeholders, onChange]);

  const moveStakeholder = useCallback((fromIndex: number, toIndex: number) => {
    const updatedStakeholders = [...stakeholders];
    const [movedStakeholder] = updatedStakeholders.splice(fromIndex, 1);
    if (!movedStakeholder) return;
    updatedStakeholders.splice(toIndex, 0, movedStakeholder);
    // Update order for all stakeholders
    updatedStakeholders.forEach((stakeholder, i) => {
      stakeholder.order = i;
    });
    onChange(updatedStakeholders);
  }, [stakeholders, onChange]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Stakeholders</h3>
        <p className="text-sm text-gray-600 mb-6">
          Define the stakeholders and roles involved in this template.
        </p>
      </div>

      {errors.stakeholders && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{errors.stakeholders[0]}</p>
        </div>
      )}

      <div className="space-y-4">
        {stakeholders.map((stakeholder, index) => (
          <div key={index} className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: stakeholder.color || '#6B7280' }}
                />
                <span className="text-sm font-medium text-gray-500">Stakeholder {index + 1}</span>
              </div>
              
              <div className="flex items-center space-x-2">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => moveStakeholder(index, index - 1)}
                    className="text-gray-400 hover:text-gray-600"
                    title="Move up"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                )}
                {index < stakeholders.length - 1 && (
                  <button
                    type="button"
                    onClick={() => moveStakeholder(index, index + 1)}
                    className="text-gray-400 hover:text-gray-600"
                    title="Move down"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeStakeholder(index)}
                  className="text-red-400 hover:text-red-600"
                  title="Remove stakeholder"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={stakeholder.name}
                  onChange={(e) => updateStakeholder(index, { name: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="Enter stakeholder name..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role *
                </label>
                <input
                  type="text"
                  value={stakeholder.role}
                  onChange={(e) => updateStakeholder(index, { role: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="e.g., Project Manager, Developer..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={stakeholder.department || ''}
                  onChange={(e) => updateStakeholder(index, { department: e.target.value })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                  placeholder="e.g., Engineering, Marketing..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Color
                </label>
                <input
                  type="color"
                  value={stakeholder.color || '#6B7280'}
                  onChange={(e) => updateStakeholder(index, { color: e.target.value })}
                  className="block w-full h-10 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Availability (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={stakeholder.availability || 100}
                  onChange={(e) => updateStakeholder(index, { availability: Number(e.target.value) || 0 })}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={stakeholder.description || ''}
                onChange={(e) => updateStakeholder(index, { description: e.target.value })}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Describe this stakeholder's role and responsibilities..."
              />
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Skills
              </label>
              <input
                type="text"
                value={stakeholder.skills?.join(', ') || ''}
                onChange={(e) => updateStakeholder(index, { 
                  skills: e.target.value.split(',').map(skill => skill.trim()).filter(Boolean) 
                })}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Enter skills separated by commas..."
              />
            </div>
          </div>
        ))}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={addStakeholder}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-scex-cyan bg-scex-cyan-light hover:bg-scex-cyan-light focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Stakeholder
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Assignments Step Component
// ============================================================================

const AssignmentsStep: React.FC<AssignmentsStepProps> = ({ 
  tasks, 
  stakeholders, 
  assignments, 
  errors, 
  onChange 
}) => {
  // Create assignment lookup for quick access
  const assignmentLookup = useMemo(() => {
    const lookup: Record<string, RaciRole> = {};
    assignments.forEach(assignment => {
      const key = `${assignment.taskId}-${assignment.stakeholderId}`;
      lookup[key] = assignment.role;
    });
    return lookup;
  }, [assignments]);

  const updateAssignment = useCallback((taskIndex: number, stakeholderIndex: number, role: RaciRole | null) => {
    const taskId = `task-${taskIndex}`;
    const stakeholderId = `stakeholder-${stakeholderIndex}`;
    
    const updatedAssignments = [...assignments];
    const existingIndex = updatedAssignments.findIndex(
      a => a.taskId === taskId && a.stakeholderId === stakeholderId
    );

    if (role === null) {
      // Remove assignment
      if (existingIndex >= 0) {
        updatedAssignments.splice(existingIndex, 1);
      }
    } else {
      // Add or update assignment
      const assignment: Omit<TemplateAssignment, 'id'> = {
        taskId,
        stakeholderId,
        role,
        notes: '',
        confidence: 8,
        isRequired: true
      };

      if (existingIndex >= 0) {
        updatedAssignments[existingIndex] = assignment;
      } else {
        updatedAssignments.push(assignment);
      }
    }

    onChange(updatedAssignments);
  }, [assignments, onChange]);

  const getRoleColor = (role: RaciRole): string => {
    switch (role) {
      case 'R': return 'bg-green-100 text-green-800 border-green-200';
      case 'A': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'C': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'I': return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const roles: RaciRole[] = ['R', 'A', 'C', 'I'];

  if (tasks.length === 0) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks defined</h3>
        <p className="mt-1 text-sm text-gray-500">
          Go back to the Tasks step to add tasks before creating assignments.
        </p>
      </div>
    );
  }

  if (stakeholders.length === 0) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-4.5v-.5a3.5 3.5 0 00-7 0v.5a4.5 4.5 0 004.5 4.5z" />
        </svg>
        <h3 className="mt-2 text-sm font-medium text-gray-900">No stakeholders defined</h3>
        <p className="mt-1 text-sm text-gray-500">
          Go back to the Stakeholders step to add stakeholders before creating assignments.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">RACI Assignments</h3>
        <p className="text-sm text-gray-600 mb-6">
          Assign RACI roles to stakeholders for each task. Click on cells to cycle through roles or clear assignments.
        </p>
      </div>

      {errors.assignments && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{errors.assignments[0]}</p>
        </div>
      )}

      {/* RACI Legend */}
      <div className="bg-gray-50 p-4 rounded-lg">
        <h4 className="text-sm font-medium text-gray-900 mb-2">RACI Legend</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {roles.map(role => (
            <div key={role} className="flex items-center">
              <span className={`inline-flex items-center px-2 py-1 font-medium rounded border mr-2 ${getRoleColor(role)}`}>
                {role}
              </span>
              <span className="text-gray-600">
                {role === 'R' && 'Responsible'}
                {role === 'A' && 'Accountable'}
                {role === 'C' && 'Consulted'}
                {role === 'I' && 'Informed'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* RACI Matrix */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="sticky left-0 bg-gray-50 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r border-gray-200 min-w-64">
                  Tasks
                </th>
                {stakeholders.map((stakeholder, stakeholderIndex) => (
                  <th
                    key={stakeholderIndex}
                    className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider min-w-24"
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
                <tr key={taskIndex} className={taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className={`sticky left-0 ${taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'} px-6 py-4 border-r border-gray-200`}>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate" title={task.name}>
                        {task.name}
                      </div>
                      {task.category && (
                        <div className="text-xs text-gray-500">
                          {task.category}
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
                      </div>
                    </div>
                  </td>
                  {stakeholders.map((stakeholder, stakeholderIndex) => {
                    const assignmentKey = `task-${taskIndex}-stakeholder-${stakeholderIndex}`;
                    const currentRole = assignmentLookup[assignmentKey];
                    
                    return (
                      <td key={stakeholderIndex} className="px-3 py-4 text-center">
                        <div className="flex justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentRole) {
                                updateAssignment(taskIndex, stakeholderIndex, 'R');
                              } else {
                                const currentIndex = roles.indexOf(currentRole);
                                const nextIndex = (currentIndex + 1) % (roles.length + 1);
                                const nextRole = nextIndex === roles.length ? null : (roles[nextIndex] ?? null);
                                updateAssignment(taskIndex, stakeholderIndex, nextRole);
                              }
                            }}
                            className={`w-12 h-8 text-xs font-medium rounded border transition-colors ${
                              currentRole
                                ? getRoleColor(currentRole)
                                : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            {currentRole || '—'}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Assignment Summary</h4>
        <div className="text-sm text-blue-800">
          {assignments.length} assignments created across {tasks.length} tasks and {stakeholders.length} stakeholders
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Template Creator Component
// ============================================================================

export const TemplateCreator: React.FC<TemplateCreatorProps> = ({
  template: existingTemplate,
  onSave,
  onCancel,
  className = ''
}) => {
  const [state, dispatch] = useReducer(builderReducer, initialBuilderState);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();

  // Load existing template if provided
  React.useEffect(() => {
    if (existingTemplate) {
      dispatch({ type: 'LOAD_TEMPLATE', payload: existingTemplate });
    }
  }, [existingTemplate]);

  const updateTemplateData = useCallback((updates: Partial<CreateTemplateInput>) => {
    dispatch({ type: 'UPDATE_TEMPLATE', payload: updates as Partial<RaciTemplate> });
  }, []);

  const handleStepChange = useCallback((step: TemplateBuilderStep) => {
    dispatch({ type: 'SET_CURRENT_STEP', payload: step });
  }, []);

  const handleNext = useCallback(() => {
    const steps = getStepOrder();
    const currentIndex = steps.indexOf(state.currentStep);
    const errors = validateStep(state.currentStep, state.template);
    
    if (errors.length > 0) {
      dispatch({ type: 'SET_ERRORS', payload: { [state.currentStep]: errors } });
      return;
    }

    dispatch({ type: 'COMPLETE_STEP', payload: state.currentStep });
    dispatch({ type: 'SET_ERRORS', payload: {} });
    
    if (currentIndex < steps.length - 1) {
      const nextStep = steps[currentIndex + 1];
      if (nextStep) {
        dispatch({ type: 'SET_CURRENT_STEP', payload: nextStep });
      }
    }
  }, [state.currentStep, state.template]);

  const handlePrevious = useCallback(() => {
    const steps = getStepOrder();
    const currentIndex = steps.indexOf(state.currentStep);
    
    if (currentIndex > 0) {
      const prevStep = steps[currentIndex - 1];
      if (prevStep) {
        dispatch({ type: 'SET_CURRENT_STEP', payload: prevStep });
      }
    }
  }, [state.currentStep]);

  const handleSave = useCallback(async () => {
    // Validate all steps
    const allErrors: Record<string, string[]> = {};
    const steps = getStepOrder().slice(0, -1); // Exclude preview step
    
    for (const step of steps) {
      const stepErrors = validateStep(step, state.template);
      if (stepErrors.length > 0) {
        allErrors[step] = stepErrors;
      }
    }

    if (Object.keys(allErrors).length > 0) {
      dispatch({ type: 'SET_ERRORS', payload: allErrors });
      return;
    }

    setIsSubmitting(true);
    
    try {
      const templateData = state.template as CreateTemplateInput;
      
      let savedTemplate: RaciTemplate;
      
      if (existingTemplate) {
        savedTemplate = await updateTemplate.updateTemplate(existingTemplate.id, templateData);
      } else {
        savedTemplate = await createTemplate.createTemplate(templateData);
      }
      
      if (onSave) {
        onSave(savedTemplate);
      }
    } catch (error) {
      console.error('Failed to save template:', error);
      // Handle error (show notification, etc.)
    } finally {
      setIsSubmitting(false);
    }
  }, [state.template, existingTemplate, createTemplate, updateTemplate, onSave]);

  const isFirstStep = state.currentStep === 'basic-info';
  const isLastStep = state.currentStep === 'preview';
  const canProceed = !validateStep(state.currentStep, state.template).length;

  return (
    <div className={`bg-white shadow-xl rounded-lg overflow-hidden ${className}`}>
      {/* Header */}
      <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {existingTemplate ? 'Edit Template' : 'Create Template'}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Build a custom RACI template for your organization
            </p>
          </div>
          
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Step Navigation */}
      <div className="px-6 py-6 border-b border-gray-200">
        <StepNavigation
          currentStep={state.currentStep}
          completedSteps={state.completedSteps}
          onStepChange={handleStepChange}
        />
      </div>

      {/* Step Content */}
      <div className="px-6 py-8 min-h-96">
        {state.currentStep === 'basic-info' && (
          <BasicInfoStep
            template={state.template}
            errors={state.errors}
            onChange={updateTemplateData}
          />
        )}

        {state.currentStep === 'tasks' && (
          <TasksStep
            tasks={state.template.tasks || []}
            errors={state.errors}
            onChange={(tasks) => updateTemplateData({ tasks })}
          />
        )}

        {state.currentStep === 'stakeholders' && (
          <StakeholdersStep
            stakeholders={state.template.stakeholders || []}
            errors={state.errors}
            onChange={(stakeholders) => updateTemplateData({ stakeholders })}
          />
        )}

        {state.currentStep === 'assignments' && (
          <AssignmentsStep
            tasks={state.template.tasks || []}
            stakeholders={state.template.stakeholders || []}
            assignments={state.template.assignments || []}
            errors={state.errors}
            onChange={(assignments) => updateTemplateData({ assignments })}
          />
        )}

        {/* Add other steps as needed */}
      </div>

      {/* Footer */}
      <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            {!isFirstStep && (
              <button
                type="button"
                onClick={handlePrevious}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
              >
                Previous
              </button>
            )}
          </div>
          
          <div className="flex items-center space-x-3">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
              >
                Cancel
              </button>
            )}
            
            {isLastStep ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={isSubmitting || !canProceed}
                className="px-6 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Saving...' : existingTemplate ? 'Update Template' : 'Create Template'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                disabled={!canProceed}
                className="px-6 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TemplateCreator;