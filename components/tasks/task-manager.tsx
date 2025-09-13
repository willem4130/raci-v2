'use client'

import { useState, useMemo } from 'react'
import { trpc } from '@/lib/trpc/client'
import { useQueryClient } from '@tanstack/react-query'
import { ValidationEngine } from '@/lib/raci/validation-engine'
import TaskConflictWarning from '@/components/ui/task-conflict-warning'

interface Task {
  id: string
  name: string
  description?: string | null
  category: 'planning' | 'development' | 'testing' | 'deployment' | 'documentation' | 'review' | 'approval' | 'maintenance' | 'other'
  priority: 'low' | 'medium' | 'high' | 'critical'
  status: 'not_started' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled'
  dueDate?: Date | null
  endDate?: Date | null
  order: number
  projectId?: string
  matrixId?: string
  createdAt: Date
  updatedAt: Date
  // Additional optional fields from RACI types
  estimatedHours?: number | null
  actualHours?: number | null
  startDate?: Date | null
  parentTaskId?: string | null
  tags?: readonly string[]
  isDeleted?: boolean
  deletedAt?: Date | null
}

interface TaskManagerProps {
  projectId: string
}

export default function TaskManager({ projectId }: TaskManagerProps) {
  const [isAddingTask, setIsAddingTask] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState({
    category: [] as ('planning' | 'development' | 'testing' | 'deployment' | 'documentation' | 'review' | 'approval' | 'maintenance' | 'other')[],
    status: [] as ('not_started' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled')[],
    priority: [] as ('low' | 'medium' | 'high' | 'critical')[],
    search: ''
  })

  // Fetch tasks
  const { data: tasksResponse, isLoading, refetch } = trpc.task.list.useQuery({
    matrixId: projectId,
    search: filter.search || undefined,
    category: filter.category.length > 0 ? filter.category : undefined,
    status: filter.status.length > 0 ? filter.status : undefined,
    priority: filter.priority.length > 0 ? filter.priority : undefined,
    page: 1,
    limit: 100
  })

  // Fetch stakeholders and assignments for validation
  const { data: stakeholdersResponse } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 100
  })

  const { data: assignmentsResponse } = trpc.assignment.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 1000
  })

  // Initialize validation engine and get conflicts
  const validationResult = useMemo(() => {
    if (!tasksResponse?.items || !stakeholdersResponse?.items || !assignmentsResponse?.items) {
      return { conflicts: [] }
    }

    const validationEngine = new ValidationEngine()

    // Create a minimal matrix object for validation context
    const matrix = {
      id: projectId,
      settings: {
        enforceAccountableRule: true,
        requireResponsible: true,
        allowMultipleAccountable: false
      }
    }

    const validationContext = {
      matrix,
      tasks: tasksResponse.items,
      stakeholders: stakeholdersResponse.items,
      assignments: assignmentsResponse.items
    }

    try {
      const result = validationEngine.validateMatrix(validationContext)
      return { conflicts: result.issues || [] }
    } catch (error) {
      console.error('Validation error:', error)
      return { conflicts: [] }
    }
  }, [tasksResponse?.items, stakeholdersResponse?.items, assignmentsResponse?.items, projectId])

  // Create task mutation
  const createTaskMutation = trpc.task.create.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setIsAddingTask(false)
    },
    onError: (error) => {
      console.error('Failed to create task:', error)
    }
  })

  // Update task mutation
  const updateTaskMutation = trpc.task.update.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setEditingTask(null)
    },
    onError: (error) => {
      console.error('Failed to update task:', error)
    }
  })

  // Delete task mutation
  const deleteTaskMutation = trpc.task.delete.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
    },
    onError: (error) => {
      console.error('Failed to delete task:', error)
    }
  })

  const handleAddTask = () => {
    setIsAddingTask(true)
  }

  const handleEditTask = (task: Task) => {
    setEditingTask(task)
  }

  const handleDeleteTask = (taskId: string) => {
    if (confirm('Are you sure you want to delete this task? This will remove all RACI assignments for this task.')) {
      deleteTaskMutation.mutate({ id: taskId })
    }
  }

  const handleFilterChange = (key: string, value: any) => {
    setFilter(prev => ({ ...prev, [key]: value }))
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'not_started': return 'bg-gray-100 text-gray-800'
      case 'in_progress': return 'bg-blue-100 text-blue-800'
      case 'completed': return 'bg-green-100 text-green-800'
      case 'on_hold': return 'bg-yellow-100 text-yellow-800'
      case 'cancelled': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityBadgeColor = (priority: string) => {
    switch (priority) {
      case 'low': return 'bg-green-100 text-green-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'high': return 'bg-orange-100 text-orange-800'
      case 'critical': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getCategoryBadgeColor = (category: string) => {
    switch (category) {
      case 'planning': return 'bg-purple-100 text-purple-800'
      case 'development': return 'bg-blue-100 text-blue-800'
      case 'testing': return 'bg-yellow-100 text-yellow-800'
      case 'deployment': return 'bg-red-100 text-red-800'
      case 'documentation': return 'bg-indigo-100 text-indigo-800'
      case 'review': return 'bg-pink-100 text-pink-800'
      case 'approval': return 'bg-green-100 text-green-800'
      case 'maintenance': return 'bg-orange-100 text-orange-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded mb-4"></div>
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-black">
          Tasks ({tasksResponse?.items?.length || 0})
        </h3>
        <button
          onClick={handleAddTask}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Task
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-black mb-1">
              Search
            </label>
            <input
              type="text"
              value={filter.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
              placeholder="Search tasks..."
            />
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-sm font-medium text-black mb-1">
              Category
            </label>
            <select
              value={filter.category[0] || ''}
              onChange={(e) => handleFilterChange('category', e.target.value ? [e.target.value] : [])}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
            >
              <option value="">All Categories</option>
              <option value="planning">Planning</option>
              <option value="development">Development</option>
              <option value="testing">Testing</option>
              <option value="deployment">Deployment</option>
              <option value="documentation">Documentation</option>
              <option value="review">Review</option>
              <option value="approval">Approval</option>
              <option value="maintenance">Maintenance</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-black mb-1">
              Status
            </label>
            <select
              value={filter.status[0] || ''}
              onChange={(e) => handleFilterChange('status', e.target.value ? [e.target.value] : [])}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
            >
              <option value="">All Status</option>
              <option value="not_started">Not Started</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="on_hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <label className="block text-sm font-medium text-black mb-1">
              Priority
            </label>
            <select
              value={filter.priority[0] || ''}
              onChange={(e) => handleFilterChange('priority', e.target.value ? [e.target.value] : [])}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-sm"
            >
              <option value="">All Priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {tasksResponse?.items?.map((task) => (
          <TaskCard
            key={task.id}
            task={task as Task}
            onEdit={handleEditTask}
            onDelete={handleDeleteTask}
            getStatusBadgeColor={getStatusBadgeColor}
            getPriorityBadgeColor={getPriorityBadgeColor}
            getCategoryBadgeColor={getCategoryBadgeColor}
            conflicts={validationResult.conflicts}
          />
        ))}

        {(!tasksResponse?.items || tasksResponse.items.length === 0) && (
          <div className="text-center py-8 text-black">
            <svg className="w-12 h-12 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <p className="text-lg font-medium text-black mb-2">No tasks yet</p>
            <p className="text-black mb-4">Add tasks to start building your RACI matrix</p>
            <button
              onClick={handleAddTask}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md"
            >
              Add Your First Task
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Task Modal */}
      {(isAddingTask || editingTask) && (
        <TaskFormModal
          task={editingTask}
          projectId={projectId}
          isOpen={true}
          onClose={() => {
            setIsAddingTask(false)
            setEditingTask(null)
          }}
          onSubmit={(data) => {
            if (editingTask) {
              updateTaskMutation.mutate({
                id: editingTask.id,
                ...data
              })
            } else {
              createTaskMutation.mutate({
                ...data,
                matrixId: projectId
              })
            }
          }}
          isLoading={createTaskMutation.isPending || updateTaskMutation.isPending}
        />
      )}
    </div>
  )
}

// Task Card Component
interface TaskCardProps {
  task: Task
  onEdit: (task: Task) => void
  onDelete: (taskId: string) => void
  getStatusBadgeColor: (status: string) => string
  getPriorityBadgeColor: (priority: string) => string
  getCategoryBadgeColor: (category: string) => string
  conflicts?: Array<{
    id: string
    ruleType: string
    severity: 'error' | 'warning' | 'info'
    message: string
    taskId: string | null
    stakeholderId: string | null
    suggestions: string[]
  }>
}

function TaskCard({
  task,
  onEdit,
  onDelete,
  getStatusBadgeColor,
  getPriorityBadgeColor,
  getCategoryBadgeColor,
  conflicts = []
}: TaskCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-3 mb-2">
            <h4 className="text-sm font-medium text-black truncate">
              {task.name}
            </h4>
            <TaskConflictWarning
              taskId={task.id}
              conflicts={conflicts}
              className="flex-shrink-0"
            />
            <div className="flex items-center space-x-2">
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(task.status)}`}>
                {task.status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getPriorityBadgeColor(task.priority)}`}>
                {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
              </span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getCategoryBadgeColor(task.category)}`}>
                {task.category.charAt(0).toUpperCase() + task.category.slice(1)}
              </span>
            </div>
          </div>
          
          {task.description && (
            <p className="text-sm text-black mb-2 line-clamp-2">{task.description}</p>
          )}
          
          <div className="flex items-center text-xs text-black space-x-4">
            <span>Order: {task.order}</span>
            {task.dueDate && (
              <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
            )}
            <span>Updated: {new Date(task.updatedAt).toLocaleDateString()}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-1 ml-4">
          <button
            onClick={() => onEdit(task)}
            className="p-1 text-gray-400 hover:text-black rounded-md hover:bg-gray-100"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={() => onDelete(task.id)}
            className="p-1 text-gray-400 hover:text-red-600 rounded-md hover:bg-red-50"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

// Task Form Modal Component
interface TaskFormModalProps {
  task?: Task | null
  projectId: string
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  isLoading: boolean
}

function TaskFormModal({ 
  task, 
  projectId, 
  isOpen, 
  onClose, 
  onSubmit, 
  isLoading 
}: TaskFormModalProps) {
  const [formData, setFormData] = useState({
    name: task?.name || '',
    description: task?.description || '',
    category: task?.category || 'planning',
    priority: task?.priority || 'medium',
    status: task?.status || 'not_started',
    dueDate: task?.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
    order: task?.order || 0
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return
    
    const submitData = {
      ...formData,
      description: formData.description || undefined,
      dueDate: formData.dueDate ? new Date(formData.dueDate) : undefined
    }
    
    onSubmit(submitData)
  }

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-black">
              {task ? 'Edit Task' : 'Add New Task'}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-black"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-black mb-1">
                Task Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black placeholder-gray-400"
                placeholder="Enter task name"
                required
                style={{ color: '#111827' }}
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-black mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black placeholder-gray-400"
                placeholder="Enter task description"
                style={{ color: '#111827' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-black mb-1">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => handleInputChange('category', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black"
                  style={{ color: '#111827' }}
                >
                  <option value="planning">Planning</option>
                  <option value="development">Development</option>
                  <option value="testing">Testing</option>
                  <option value="deployment">Deployment</option>
                  <option value="documentation">Documentation</option>
                  <option value="review">Review</option>
                  <option value="approval">Approval</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-sm font-medium text-black mb-1">
                  Priority
                </label>
                <select
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black"
                  style={{ color: '#111827' }}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-black mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black"
                  style={{ color: '#111827' }}
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="on_hold">On Hold</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {/* Order */}
              <div>
                <label className="block text-sm font-medium text-black mb-1">
                  Order
                </label>
                <input
                  type="number"
                  value={formData.order}
                  onChange={(e) => handleInputChange('order', parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black placeholder-gray-400"
                  placeholder="0"
                  min="0"
                  style={{ color: '#111827' }}
                />
              </div>
            </div>

            {/* Due Date */}
            <div>
              <label className="block text-sm font-medium text-black mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => handleInputChange('dueDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-black"
                style={{ color: '#111827' }}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-black bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading || !formData.name.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Saving...
                  </div>
                ) : (
                  task ? 'Update Task' : 'Add Task'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

// Bulk Actions Bar Component
interface BulkActionsBarProps {
  selectedCount: number
  onBulkUpdate: (updates: any) => void
  onBulkDelete: (force?: boolean) => void
  onClearSelection: () => void
  isLoading?: boolean
}

function BulkActionsBar({ 
  selectedCount, 
  onBulkUpdate, 
  onBulkDelete, 
  onClearSelection, 
  isLoading = false 
}: BulkActionsBarProps) {
  const [showUpdateOptions, setShowUpdateOptions] = useState(false)

  return (
    <div className="flex items-center space-x-2 bg-scex-cyan/10 border border-scex-cyan/20 rounded-md px-3 py-2">
      <span className="text-sm text-black font-medium">
        {selectedCount} selected
      </span>
      
      <div className="h-4 w-px bg-gray-300" />
      
      <div className="relative">
        <button
          onClick={() => setShowUpdateOptions(!showUpdateOptions)}
          disabled={isLoading}
          className="text-sm text-scex-cyan hover:text-scex-cyan-hover disabled:opacity-50"
        >
          Update
        </button>
        
        {showUpdateOptions && (
          <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-10">
            <div className="py-1">
              <button
                onClick={() => {
                  onBulkUpdate({ status: 'in_progress' })
                  setShowUpdateOptions(false)
                }}
                className="w-full text-left px-3 py-2 text-sm text-black hover:bg-gray-50"
              >
                Mark as In Progress
              </button>
              <button
                onClick={() => {
                  onBulkUpdate({ status: 'completed' })
                  setShowUpdateOptions(false)
                }}
                className="w-full text-left px-3 py-2 text-sm text-black hover:bg-gray-50"
              >
                Mark as Completed
              </button>
              <button
                onClick={() => {
                  onBulkUpdate({ priority: 'high' })
                  setShowUpdateOptions(false)
                }}
                className="w-full text-left px-3 py-2 text-sm text-black hover:bg-gray-50"
              >
                Set High Priority
              </button>
              <button
                onClick={() => {
                  onBulkUpdate({ priority: 'low' })
                  setShowUpdateOptions(false)
                }}
                className="w-full text-left px-3 py-2 text-sm text-black hover:bg-gray-50"
              >
                Set Low Priority
              </button>
            </div>
          </div>
        )}
      </div>
      
      <button
        onClick={() => onBulkDelete(false)}
        disabled={isLoading}
        className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
      >
        Delete
      </button>
      
      <div className="h-4 w-px bg-gray-300" />
      
      <button
        onClick={onClearSelection}
        disabled={isLoading}
        className="text-sm text-black hover:text-black disabled:opacity-50"
      >
        Clear
      </button>
      
      {isLoading && (
        <div className="flex items-center">
          <svg className="animate-spin h-4 w-4 text-scex-cyan" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        </div>
      )}
    </div>
  )
}