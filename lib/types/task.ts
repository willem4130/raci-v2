import type { z } from 'zod'

// ============================================================================
// Base Task Types
// ============================================================================

export interface Task {
  id: string
  name: string
  description?: string | null
  category: TaskCategory
  priority: TaskPriority
  status: TaskStatus
  dueDate?: Date | null
  endDate?: Date | null
  startDate?: Date | null
  order: number
  projectId?: string
  matrixId?: string
  createdAt: Date
  updatedAt: Date
  createdById?: string | null
  // Additional optional fields
  estimatedHours?: number | null
  actualHours?: number | null
  parentTaskId?: string | null
  tags?: readonly string[]
  isDeleted?: boolean
  deletedAt?: Date | null
}

export interface TaskWithRelations extends Task {
  project?: {
    id: string
    name: string
  }
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  parentTask?: {
    id: string
    name: string
  } | null
  subtasks?: Array<{
    id: string
    name: string
    status: TaskStatus
  }>
  raciAssignments?: Array<{
    id: string
    role: string
    stakeholderId: string
    stakeholder?: {
      id: string
      name: string
    }
  }>
}

// ============================================================================
// Task Enums and Constants
// ============================================================================

export type TaskCategory = 
  | 'planning' 
  | 'development' 
  | 'testing' 
  | 'deployment' 
  | 'documentation' 
  | 'review' 
  | 'approval' 
  | 'maintenance' 
  | 'other'

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'

export type TaskStatus = 
  | 'not_started' 
  | 'in_progress' 
  | 'completed' 
  | 'on_hold' 
  | 'cancelled'

export const TASK_CATEGORIES: { [key in TaskCategory]: { name: string; description: string; color: string } } = {
  planning: {
    name: 'Planning',
    description: 'Project planning and strategy tasks',
    color: '#3b82f6',
  },
  development: {
    name: 'Development',
    description: 'Implementation and coding tasks',
    color: '#10b981',
  },
  testing: {
    name: 'Testing',
    description: 'Quality assurance and testing tasks',
    color: '#f59e0b',
  },
  deployment: {
    name: 'Deployment',
    description: 'Release and deployment tasks',
    color: '#ef4444',
  },
  documentation: {
    name: 'Documentation',
    description: 'Documentation and knowledge sharing',
    color: '#8b5cf6',
  },
  review: {
    name: 'Review',
    description: 'Code reviews and approval processes',
    color: '#ec4899',
  },
  approval: {
    name: 'Approval',
    description: 'Sign-off and approval tasks',
    color: '#22c55e',
  },
  maintenance: {
    name: 'Maintenance',
    description: 'System maintenance and support',
    color: '#f97316',
  },
  other: {
    name: 'Other',
    description: 'Miscellaneous tasks',
    color: '#6b7280',
  },
}

export const TASK_PRIORITIES: { [key in TaskPriority]: { name: string; color: string; weight: number } } = {
  low: {
    name: 'Low',
    color: '#22c55e',
    weight: 1,
  },
  medium: {
    name: 'Medium',
    color: '#f59e0b',
    weight: 2,
  },
  high: {
    name: 'High',
    color: '#f97316',
    weight: 3,
  },
  critical: {
    name: 'Critical',
    color: '#ef4444',
    weight: 4,
  },
}

export const TASK_STATUSES: { [key in TaskStatus]: { name: string; color: string; isCompleted: boolean } } = {
  not_started: {
    name: 'Not Started',
    color: '#6b7280',
    isCompleted: false,
  },
  in_progress: {
    name: 'In Progress',
    color: '#3b82f6',
    isCompleted: false,
  },
  completed: {
    name: 'Completed',
    color: '#22c55e',
    isCompleted: true,
  },
  on_hold: {
    name: 'On Hold',
    color: '#f59e0b',
    isCompleted: false,
  },
  cancelled: {
    name: 'Cancelled',
    color: '#ef4444',
    isCompleted: false,
  },
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CreateTaskRequest {
  name: string
  description?: string
  category: TaskCategory
  priority?: TaskPriority
  status?: TaskStatus
  dueDate?: Date
  startDate?: Date
  endDate?: Date
  estimatedHours?: number
  parentTaskId?: string
  tags?: string[]
  order?: number
  projectId?: string
  matrixId?: string
}

export interface UpdateTaskRequest {
  id: string
  name?: string
  description?: string
  category?: TaskCategory
  priority?: TaskPriority
  status?: TaskStatus
  dueDate?: Date | null
  startDate?: Date | null
  endDate?: Date | null
  estimatedHours?: number | null
  actualHours?: number | null
  parentTaskId?: string | null
  tags?: string[]
  order?: number
}

export interface TaskListRequest {
  matrixId?: string
  projectId?: string
  page?: number
  limit?: number
  search?: string
  category?: TaskCategory[]
  status?: TaskStatus[]
  priority?: TaskPriority[]
  assignedTo?: string
  parentTaskId?: string
  includeSubtasks?: boolean
  sortBy?: 'name' | 'priority' | 'status' | 'dueDate' | 'createdAt' | 'order'
  sortOrder?: 'asc' | 'desc'
}

export interface TaskListResponse {
  items: Task[]
  pagination: {
    page: number
    limit: number
    total: number
    hasNext: boolean
    hasPrev: boolean
  }
  filters?: {
    categories: { category: TaskCategory; count: number }[]
    statuses: { status: TaskStatus; count: number }[]
    priorities: { priority: TaskPriority; count: number }[]
  }
}

export interface DeleteTaskRequest {
  id: string
  force?: boolean // If true, hard delete. Otherwise, soft delete
  cascadeSubtasks?: boolean // If true, also delete subtasks
}

// ============================================================================
// Bulk Operations Types
// ============================================================================

export interface BulkCreateTasksRequest {
  matrixId?: string
  projectId?: string
  tasks: Array<Omit<CreateTaskRequest, 'matrixId' | 'projectId'>>
  options?: {
    continueOnError?: boolean
    updateOrder?: boolean
  }
}

export interface BulkCreateTasksResponse {
  created: number
  failed: number
  tasks: Task[]
  errors?: Array<{
    index: number
    task: Partial<CreateTaskRequest>
    error: string
  }>
}

export interface BulkUpdateTasksRequest {
  taskIds: string[]
  updates: Partial<UpdateTaskRequest>
  options?: {
    continueOnError?: boolean
  }
}

export interface BulkUpdateTasksResponse {
  updated: number
  failed: number
  tasks: Task[]
  errors?: Array<{
    taskId: string
    error: string
  }>
}

export interface BulkDeleteTasksRequest {
  taskIds: string[]
  force?: boolean
  cascadeSubtasks?: boolean
}

export interface BulkDeleteTasksResponse {
  deletedCount: number
  errors?: Array<{
    taskId: string
    error: string
  }>
}

export interface ReorderTasksRequest {
  matrixId?: string
  projectId?: string
  taskIds: string[]
}

export interface ReorderTasksResponse {
  tasks: Task[]
}

// ============================================================================
// Import/Export Types
// ============================================================================

export interface TaskCSVRow {
  name: string
  description?: string
  category?: string
  priority?: string
  status?: string
  dueDate?: string
  estimatedHours?: string
  tags?: string
}

export interface ImportTasksRequest {
  matrixId?: string
  projectId?: string
  tasks: TaskCSVRow[]
  options?: {
    updateExisting?: boolean
    skipDuplicates?: boolean
    defaultCategory?: TaskCategory
    defaultPriority?: TaskPriority
    defaultStatus?: TaskStatus
  }
}

export interface ImportTasksResponse {
  imported: number
  updated: number
  skipped: number
  errors?: Array<{
    row: number
    task: Partial<TaskCSVRow>
    error: string
  }>
}

export interface ExportTasksRequest {
  matrixId?: string
  projectId?: string
  format?: 'csv' | 'json' | 'excel'
  includeDeleted?: boolean
  filters?: {
    category?: TaskCategory[]
    status?: TaskStatus[]
    priority?: TaskPriority[]
  }
}

// ============================================================================
// Drag and Drop Types
// ============================================================================

export interface DragDropTaskItem {
  id: string
  name: string
  order: number
  category: TaskCategory
  priority: TaskPriority
  status: TaskStatus
}

export interface TaskDragResult {
  draggableId: string
  type: string
  source: {
    droppableId: string
    index: number
  }
  destination?: {
    droppableId: string
    index: number
  } | null
  reason: 'DROP' | 'CANCEL'
}

// ============================================================================
// Form & Validation Types
// ============================================================================

export interface TaskFormData {
  name: string
  description: string
  category: TaskCategory
  priority: TaskPriority
  status: TaskStatus
  dueDate: string // ISO date string for form handling
  startDate: string
  endDate: string
  estimatedHours: number
  tags: string[]
  parentTaskId: string
}

export interface TaskValidationError {
  field: keyof TaskFormData
  message: string
}

export interface TaskDuplicateCheck {
  name: string
  projectId?: string
  matrixId?: string
  existingTask?: {
    id: string
    name: string
  }
}

// ============================================================================
// Search & Filter Types
// ============================================================================

export interface TaskSearchFilters {
  search?: string
  categories: TaskCategory[]
  statuses: TaskStatus[]
  priorities: TaskPriority[]
  assignedTo?: string
  hasAssignments?: boolean
  isOverdue?: boolean
  dueWithin?: number // days
}

export interface TaskSortOptions {
  field: 'name' | 'priority' | 'status' | 'dueDate' | 'createdAt' | 'order'
  order: 'asc' | 'desc'
}

// ============================================================================
// Statistics & Analytics Types
// ============================================================================

export interface TaskStats {
  total: number
  byStatus: Record<TaskStatus, number>
  byPriority: Record<TaskPriority, number>
  byCategory: Record<TaskCategory, number>
  completed: number
  overdue: number
  dueThisWeek: number
  avgEstimatedHours: number
  totalEstimatedHours: number
  totalActualHours: number
}

export interface TaskProgress {
  taskId: string
  taskName: string
  completionPercentage: number
  assignedStakeholders: number
  totalAssignments: number
  lastUpdated: Date
}

// ============================================================================
// Component Props Types
// ============================================================================

export interface TaskManagerProps {
  projectId: string
  matrixId?: string
  initialFilters?: TaskSearchFilters
  readonly?: boolean
  showBulkActions?: boolean
  enableDragDrop?: boolean
}

export interface TaskCardProps {
  task: Task
  onEdit?: (task: Task) => void
  onDelete?: (taskId: string) => void
  onDuplicate?: (task: Task) => void
  readonly?: boolean
  showAssignments?: boolean
  showProgress?: boolean
  isDragging?: boolean
}

export interface TaskFormProps {
  task?: Task | null
  projectId?: string
  matrixId?: string
  onSubmit: (data: TaskFormData) => void
  onCancel: () => void
  isLoading?: boolean
  errors?: TaskValidationError[]
  parentTasks?: Task[]
}

export interface TaskBulkActionsProps {
  selectedTaskIds: string[]
  onBulkUpdate: (updates: Partial<UpdateTaskRequest>) => void
  onBulkDelete: (force?: boolean) => void
  onClearSelection: () => void
  isLoading?: boolean
}

export interface TaskFiltersProps {
  filters: TaskSearchFilters
  onFiltersChange: (filters: TaskSearchFilters) => void
  availableCategories?: { category: TaskCategory; count: number }[]
  availableStatuses?: { status: TaskStatus; count: number }[]
  availablePriorities?: { priority: TaskPriority; count: number }[]
}

// ============================================================================
// Type Guards
// ============================================================================

export function isValidTaskCategory(category: string): category is TaskCategory {
  return Object.keys(TASK_CATEGORIES).includes(category)
}

export function isValidTaskPriority(priority: string): priority is TaskPriority {
  return Object.keys(TASK_PRIORITIES).includes(priority)
}

export function isValidTaskStatus(status: string): status is TaskStatus {
  return Object.keys(TASK_STATUSES).includes(status)
}

export function isTaskCompleted(task: Task): boolean {
  return TASK_STATUSES[task.status].isCompleted
}

export function isTaskOverdue(task: Task): boolean {
  if (!task.dueDate || isTaskCompleted(task)) return false
  return new Date(task.dueDate) < new Date()
}

export function getTaskPriorityWeight(priority: TaskPriority): number {
  return TASK_PRIORITIES[priority].weight
}

// ============================================================================
// Utility Functions
// ============================================================================

export function formatTaskDueDate(task: Task): string | null {
  if (!task.dueDate) return null
  
  const dueDate = new Date(task.dueDate)
  const now = new Date()
  const diffTime = dueDate.getTime() - now.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  
  if (diffDays < 0) {
    return `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? '' : 's'}`
  } else if (diffDays === 0) {
    return 'Due today'
  } else if (diffDays === 1) {
    return 'Due tomorrow'
  } else if (diffDays <= 7) {
    return `Due in ${diffDays} days`
  } else {
    return dueDate.toLocaleDateString()
  }
}

export function calculateTaskProgress(task: TaskWithRelations): number {
  if (isTaskCompleted(task)) return 100
  
  const assignments = task.raciAssignments || []
  if (assignments.length === 0) return 0
  
  // Simple progress calculation based on task status
  switch (task.status) {
    case 'not_started': return 0
    case 'in_progress': return 50
    case 'on_hold': return 25
    case 'cancelled': return 0
    case 'completed': return 100
    default: return 0
  }
}

export function sortTasksByPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const weightDiff = getTaskPriorityWeight(b.priority) - getTaskPriorityWeight(a.priority)
    if (weightDiff !== 0) return weightDiff
    return a.order - b.order
  })
}

export function groupTasksByCategory(tasks: Task[]): Record<TaskCategory, Task[]> {
  const groups = {} as Record<TaskCategory, Task[]>
  
  for (const category of Object.keys(TASK_CATEGORIES) as TaskCategory[]) {
    groups[category] = []
  }
  
  for (const task of tasks) {
    groups[task.category].push(task)
  }
  
  return groups
}

export function filterTasks(tasks: Task[], filters: TaskSearchFilters): Task[] {
  return tasks.filter(task => {
    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      const matchesSearch = 
        task.name.toLowerCase().includes(searchLower) ||
        task.description?.toLowerCase().includes(searchLower) ||
        task.tags?.some(tag => tag.toLowerCase().includes(searchLower))
      if (!matchesSearch) return false
    }
    
    // Category filter
    if (filters.categories.length > 0 && !filters.categories.includes(task.category)) {
      return false
    }
    
    // Status filter
    if (filters.statuses.length > 0 && !filters.statuses.includes(task.status)) {
      return false
    }
    
    // Priority filter
    if (filters.priorities.length > 0 && !filters.priorities.includes(task.priority)) {
      return false
    }
    
    // Overdue filter
    if (filters.isOverdue && !isTaskOverdue(task)) {
      return false
    }
    
    // Due within filter
    if (filters.dueWithin && task.dueDate) {
      const dueDate = new Date(task.dueDate)
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() + filters.dueWithin)
      if (dueDate > cutoffDate) return false
    }
    
    return true
  })
}