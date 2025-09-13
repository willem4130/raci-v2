'use client'

import React, { useState, useMemo } from 'react'
import { trpc } from '@/lib/trpc/client'
import { RaciValidator } from '@/lib/validation/raci-validator'
import type { Task, Stakeholder, RaciAssignment } from '@prisma/client'
import { useQueryClient } from '@tanstack/react-query'

// Type alias for the Assignment to match component usage
interface Assignment {
  id: string
  taskId: string
  stakeholderId: string
  role: 'R' | 'A' | 'C' | 'I'
}

interface RaciMatrixProps {
  projectId: string
  tasks: Task[]
  stakeholders: Stakeholder[]
  assignments: Assignment[]
}

const RACI_ROLES = {
  R: { label: 'Responsible', color: 'bg-scex-cyan-light text-scex-cyan-dark border-scex-cyan', description: 'Does the work' },
  A: { label: 'Accountable', color: 'bg-scex-purple-light text-scex-purple-dark border-scex-purple', description: 'Signs off' },
  C: { label: 'Consulted', color: 'bg-scex-orange-light text-scex-orange-dark border-scex-orange', description: 'Provides input' },
  I: { label: 'Informed', color: 'bg-scex-green-light text-scex-green-dark border-scex-green', description: 'Kept informed' },
} as const

export default function RaciMatrix({ projectId, tasks, stakeholders, assignments }: RaciMatrixProps) {
  const [selectedCell, setSelectedCell] = useState<{ taskId: string; stakeholderId: string } | null>(null)
  const [selectedCells, setSelectedCells] = useState<Set<string>>(new Set())
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false)
  const [copiedCells, setCopiedCells] = useState<{ taskId: string; stakeholderId: string; role: 'R' | 'A' | 'C' | 'I' }[]>([])
  const [dragStart, setDragStart] = useState<{ taskId: string; stakeholderId: string } | null>(null)
  const [validationErrors, setValidationErrors] = useState<string[]>([])

  // Initialize validator and get validation results
  const validator = useMemo(() => {
    return new RaciValidator(tasks, stakeholders, assignments)
  }, [tasks, stakeholders, assignments])

  const validationResult = useMemo(() => {
    return validator.validate()
  }, [validator])

  const validationSummary = useMemo(() => {
    return validator.getValidationSummary()
  }, [validator])
  
  const queryClient = useQueryClient()
  
  const createAssignmentMutation = trpc.assignment.create.useMutation({
    onSuccess: () => {
      // Invalidate relevant queries to trigger real-time updates
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
    },
    onError: (error) => {
      console.error('Failed to create assignment:', error)
    }
  })

  const updateAssignmentMutation = trpc.assignment.update.useMutation({
    onSuccess: () => {
      // Invalidate relevant queries to trigger real-time updates
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
    },
    onError: (error) => {
      console.error('Failed to update assignment:', error)
    }
  })

  const deleteAssignmentMutation = trpc.assignment.delete.useMutation({
    onSuccess: () => {
      // Invalidate relevant queries to trigger real-time updates
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      queryClient.invalidateQueries({ queryKey: ['task'] })
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
    },
    onError: (error) => {
      console.error('Failed to delete assignment:', error)
    }
  })

  // Handle keyboard shortcuts
  const handleKeyDown = React.useCallback((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case 'c':
          e.preventDefault()
          copySelectedCells()
          break
        case 'v':
          e.preventDefault()
          pasteToSelectedCells()
          break
        case 'a':
          e.preventDefault()
          // Select all cells
          const allCells = new Set<string>()
          tasks.forEach(task => {
            stakeholders.forEach(stakeholder => {
              allCells.add(getCellKey(task.id, stakeholder.id))
            })
          })
          setSelectedCells(allCells)
          setIsMultiSelectMode(true)
          break
      }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      deleteSelectedCells()
    } else if (e.key === 'Escape') {
      clearSelection()
      setIsMultiSelectMode(false)
    }
  }, [selectedCells, copiedCells, tasks, stakeholders])

  // Add keyboard event listeners
  React.useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Helper function to get assignment for a task-stakeholder combination
  const getAssignment = (taskId: string, stakeholderId: string) => {
    return assignments?.find(a => a.taskId === taskId && a.stakeholderId === stakeholderId)
  }

  // Helper function to create cell key
  const getCellKey = (taskId: string, stakeholderId: string) => `${taskId}-${stakeholderId}`

  // Helper function to check if cell is selected
  const isCellSelected = (taskId: string, stakeholderId: string) => {
    return selectedCells.has(getCellKey(taskId, stakeholderId))
  }

  // Toggle cell selection
  const toggleCellSelection = (taskId: string, stakeholderId: string) => {
    const cellKey = getCellKey(taskId, stakeholderId)
    const newSelection = new Set(selectedCells)
    
    if (newSelection.has(cellKey)) {
      newSelection.delete(cellKey)
    } else {
      newSelection.add(cellKey)
    }
    
    setSelectedCells(newSelection)
  }

  // Clear all selections
  const clearSelection = () => {
    setSelectedCells(new Set())
    setSelectedCell(null)
  }

  // Copy selected cells
  const copySelectedCells = () => {
    const copied = Array.from(selectedCells).map(cellKey => {
      const parts = cellKey.split('-')
      if (parts.length !== 2) return null
      const [taskId, stakeholderId] = parts
      if (!taskId || !stakeholderId) return null
      const assignment = getAssignment(taskId, stakeholderId)
      return {
        taskId,
        stakeholderId,
        role: assignment?.role || 'R' as 'R' | 'A' | 'C' | 'I'
      }
    }).filter((cell): cell is { taskId: string; stakeholderId: string; role: 'R' | 'A' | 'C' | 'I' } => 
      cell !== null && !!cell.taskId && !!cell.stakeholderId && getAssignment(cell.taskId, cell.stakeholderId) !== null
    )
    
    setCopiedCells(copied)
  }

  // Paste to selected cells
  const pasteToSelectedCells = () => {
    if (copiedCells.length === 0 || selectedCells.size === 0) return

    const selectedArray = Array.from(selectedCells)
    
    // If we have the same number of copied and selected cells, paste 1:1
    if (copiedCells.length === selectedArray.length) {
      copiedCells.forEach((copiedCell, index) => {
        const selectedCell = selectedArray[index]
        if (!selectedCell) return
        const parts = selectedCell.split('-')
        if (parts.length !== 2) return
        const [taskId, stakeholderId] = parts
        if (!taskId || !stakeholderId) return
        const existingAssignment = getAssignment(taskId, stakeholderId)
        
        if (existingAssignment) {
          updateAssignmentMutation.mutate({
            taskId,
            stakeholderId,
            role: copiedCell.role
          })
        } else {
          createAssignmentMutation.mutate({
            matrixId: projectId,
            taskId,
            stakeholderId,
            role: copiedCell.role
          })
        }
      })
    } else if (copiedCells.length === 1 && copiedCells[0]) {
      // If only one cell is copied, paste that role to all selected cells
      const copiedRole = copiedCells[0].role
      selectedArray.forEach(cellKey => {
        const parts = cellKey.split('-')
        if (parts.length !== 2) return
        const [taskId, stakeholderId] = parts
        if (!taskId || !stakeholderId) return
        const existingAssignment = getAssignment(taskId, stakeholderId)
        
        if (existingAssignment) {
          updateAssignmentMutation.mutate({
            taskId,
            stakeholderId,
            role: copiedRole
          })
        } else {
          createAssignmentMutation.mutate({
            matrixId: projectId,
            taskId,
            stakeholderId,
            role: copiedRole
          })
        }
      })
    }
  }

  // Delete selected assignments
  const deleteSelectedCells = () => {
    Array.from(selectedCells).forEach(cellKey => {
      const parts = cellKey.split('-')
      if (parts.length !== 2) return
      const [taskId, stakeholderId] = parts
      if (!taskId || !stakeholderId) return
      const assignment = getAssignment(taskId, stakeholderId)
      if (assignment) {
        deleteAssignmentMutation.mutate({ taskId, stakeholderId })
      }
    })
    clearSelection()
  }


  // Handle cell click to assign/update RACI role
  const handleCellClick = (taskId: string, stakeholderId: string, event?: React.MouseEvent) => {
    if (event && (event.ctrlKey || event.metaKey)) {
      // Multi-select mode with Ctrl/Cmd + click
      toggleCellSelection(taskId, stakeholderId)
      setIsMultiSelectMode(true)
    } else if (event && event.shiftKey && selectedCell) {
      // Range select mode with Shift + click
      const startTaskIndex = tasks.findIndex(t => t.id === selectedCell.taskId)
      const endTaskIndex = tasks.findIndex(t => t.id === taskId)
      const startStakeholderIndex = stakeholders.findIndex(s => s.id === selectedCell.stakeholderId)
      const endStakeholderIndex = stakeholders.findIndex(s => s.id === stakeholderId)
      
      const newSelection = new Set(selectedCells)
      
      for (let i = Math.min(startTaskIndex, endTaskIndex); i <= Math.max(startTaskIndex, endTaskIndex); i++) {
        for (let j = Math.min(startStakeholderIndex, endStakeholderIndex); j <= Math.max(startStakeholderIndex, endStakeholderIndex); j++) {
          const task = tasks[i]
          const stakeholder = stakeholders[j]
          if (task && stakeholder) {
            newSelection.add(getCellKey(task.id, stakeholder.id))
          }
        }
      }
      
      setSelectedCells(newSelection)
      setIsMultiSelectMode(true)
    } else {
      // Regular single cell selection
      if (!isMultiSelectMode) {
        setSelectedCell({ taskId, stakeholderId })
        setSelectedCells(new Set([getCellKey(taskId, stakeholderId)]))
      }
    }
  }

  // Handle role assignment with validation
  const handleRoleAssign = (role: 'R' | 'A' | 'C' | 'I') => {
    if (!projectId) {
      console.error('Cannot assign role: missing projectId');
      return;
    }

    // Clear previous validation errors
    setValidationErrors([])

    // If we're in multi-select mode, apply to all selected cells
    if (isMultiSelectMode && selectedCells.size > 0) {
      const validationErrors: string[] = []
      
      Array.from(selectedCells).forEach(cellKey => {
        const parts = cellKey.split('-')
        if (parts.length !== 2) return
        const [taskId, stakeholderId] = parts
        if (!taskId || !stakeholderId) return
        
        // Validate the proposed assignment
        const validation = validator.validateProposedAssignment(taskId, stakeholderId, role)
        if (!validation.canAssign) {
          validationErrors.push(...validation.errors.map(e => e.message))
          return
        }
        
        const existingAssignment = getAssignment(taskId, stakeholderId)
        
        if (existingAssignment) {
          if (existingAssignment.role === role) {
            // Same role clicked, remove assignment
            deleteAssignmentMutation.mutate({ 
              taskId: existingAssignment.taskId, 
              stakeholderId: existingAssignment.stakeholderId 
            })
          } else {
            // Different role, update assignment
            updateAssignmentMutation.mutate({
              taskId: existingAssignment.taskId,
              stakeholderId: existingAssignment.stakeholderId,
              role: role
            })
          }
        } else {
          // No assignment exists, create new one
          createAssignmentMutation.mutate({
            taskId,
            stakeholderId,
            matrixId: projectId,
            role: role,
          })
        }
      })
      
      // Set validation errors if any
      if (validationErrors.length > 0) {
        setValidationErrors(validationErrors)
      }
      
      // Clear selection after bulk assignment
      clearSelection()
      setIsMultiSelectMode(false)
    } else if (selectedCell) {
      // Validate single cell assignment
      const validation = validator.validateProposedAssignment(selectedCell.taskId, selectedCell.stakeholderId, role)
      if (!validation.canAssign) {
        setValidationErrors(validation.errors.map(e => e.message))
        return
      }
      
      // Single cell assignment (existing behavior)
      const existingAssignment = getAssignment(selectedCell.taskId, selectedCell.stakeholderId)
      
      if (existingAssignment) {
        if (existingAssignment.role === role) {
          // Same role clicked, remove assignment
          deleteAssignmentMutation.mutate({ 
            taskId: existingAssignment.taskId, 
            stakeholderId: existingAssignment.stakeholderId 
          })
        } else {
          // Different role, update assignment
          updateAssignmentMutation.mutate({
            taskId: existingAssignment.taskId,
            stakeholderId: existingAssignment.stakeholderId,
            role: role
          })
        }
      } else {
        // No assignment exists, create new one
        createAssignmentMutation.mutate({
          taskId: selectedCell.taskId,
          stakeholderId: selectedCell.stakeholderId,
          matrixId: projectId,
          role: role,
        })
      }
      
      setSelectedCell(null)
    }
  }

  if (!tasks?.length || !stakeholders?.length) {
    return (
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
        <div className="text-6xl text-gray-300 mb-4">🎯</div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">No Data Available</h3>
        <p className="text-gray-600 mb-6">
          {!tasks?.length && !stakeholders?.length 
            ? 'No tasks or stakeholders found for this project'
            : !tasks?.length 
            ? 'No tasks found for this project'
            : 'No stakeholders found for this project'
          }
        </p>
        <p className="text-sm text-gray-500">
          This project was likely created from a template. The data should appear here once loaded.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Validation Error</h3>
              <div className="mt-2 text-sm text-red-700">
                <ul className="list-disc pl-5 space-y-1">
                  {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-3">
                <button
                  onClick={() => setValidationErrors([])}
                  className="text-sm text-red-800 hover:text-red-900 font-medium"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Validation Summary */}
      {(validationResult.errors.length > 0 || validationResult.warnings.length > 0) && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">RACI Matrix Issues</h3>
              <div className="mt-2 text-sm text-yellow-700">
                <div className="flex items-center gap-4 mb-2">
                  <span>Validation Score: <strong>{validationSummary.validationScore}%</strong></span>
                  <span>Errors: <strong className="text-red-600">{validationResult.errors.length}</strong></span>
                  <span>Warnings: <strong className="text-yellow-600">{validationResult.warnings.length}</strong></span>
                </div>
                {validationResult.errors.length > 0 && (
                  <div className="mb-2">
                    <strong className="text-red-700">Errors:</strong>
                    <ul className="list-disc pl-5 mt-1">
                      {validationResult.errors.slice(0, 3).map((error, index) => (
                        <li key={index} className="text-red-600">{error.message}</li>
                      ))}
                      {validationResult.errors.length > 3 && (
                        <li className="text-red-500">... and {validationResult.errors.length - 3} more errors</li>
                      )}
                    </ul>
                  </div>
                )}
                {validationResult.warnings.length > 0 && (
                  <div>
                    <strong className="text-yellow-700">Warnings:</strong>
                    <ul className="list-disc pl-5 mt-1">
                      {validationResult.warnings.slice(0, 2).map((warning, index) => (
                        <li key={index} className="text-yellow-600">{warning.message}</li>
                      ))}
                      {validationResult.warnings.length > 2 && (
                        <li className="text-yellow-500">... and {validationResult.warnings.length - 2} more warnings</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RACI Legend */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="font-medium text-gray-900 mb-3">RACI Roles</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(RACI_ROLES).map(([key, role]) => (
            <div key={key} className="flex items-center gap-2">
              <span className={`w-8 h-8 rounded-md flex items-center justify-center text-sm font-medium ${role.color}`}>
                {key}
              </span>
              <div>
                <div className="text-sm font-medium text-gray-900">{role.label}</div>
                <div className="text-xs text-gray-500">{role.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bulk Operations Toolbar */}
      {(isMultiSelectMode || selectedCells.size > 0) && (
        <div className="bg-scex-purple-light border border-scex-purple rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="text-sm text-scex-purple-dark">
                <span className="font-medium">{selectedCells.size}</span> cells selected
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={copySelectedCells}
                  disabled={selectedCells.size === 0}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-scex-purple bg-white border border-scex-purple rounded-md hover:bg-scex-purple-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy (Ctrl+C)
                </button>
                <button
                  onClick={pasteToSelectedCells}
                  disabled={copiedCells.length === 0 || selectedCells.size === 0}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-scex-purple bg-white border border-scex-purple rounded-md hover:bg-scex-purple-light transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Paste (Ctrl+V)
                  {copiedCells.length > 0 && <span className="ml-1">({copiedCells.length})</span>}
                </button>
                <button
                  onClick={deleteSelectedCells}
                  disabled={selectedCells.size === 0}
                  className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-300 rounded-md hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  Delete (Del)
                </button>
              </div>
            </div>
            <button
              onClick={() => {
                clearSelection()
                setIsMultiSelectMode(false)
              }}
              className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
            >
              Clear selection (Esc)
            </button>
          </div>
          <div className="mt-3 text-xs text-scex-purple-dark">
            <strong>Tip:</strong> Hold Ctrl/Cmd to multi-select • Hold Shift to range select • Ctrl+A to select all
          </div>
        </div>
      )}

      {/* Multi-select Mode Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setIsMultiSelectMode(!isMultiSelectMode)}
            className={`inline-flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
              isMultiSelectMode
                ? 'text-scex-purple bg-scex-purple-light border border-scex-purple'
                : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
            }`}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {isMultiSelectMode ? 'Exit Multi-Select' : 'Multi-Select Mode'}
          </button>
          {isMultiSelectMode && (
            <div className="text-xs text-gray-500">
              Click cells to select • Use Ctrl+C/V for copy/paste • Del to delete
            </div>
          )}
        </div>
      </div>

      {/* Matrix Grid */}
      <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-900 border-r border-gray-200 min-w-[200px]">
                  Tasks / Stakeholders
                </th>
                {stakeholders.map((stakeholder) => (
                  <th key={stakeholder.id} className="px-3 py-3 text-center text-sm font-medium text-gray-900 border-r border-gray-200 min-w-[120px]">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                        stakeholder.color || 'bg-gray-400'
                      }`}>
                        {stakeholder.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="text-xs text-gray-900 font-medium">{stakeholder.name}</div>
                      <div className="text-xs text-gray-500">{stakeholder.role}</div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task, taskIndex) => {
                const taskValidation = validationResult.taskValidation[task.id]
                const hasError = (taskValidation?.errors?.length ?? 0) > 0
                const hasWarning = (taskValidation?.warnings?.length ?? 0) > 0
                
                return (
                  <tr key={task.id} className={taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 border-r border-gray-200">
                      <div className="relative">
                        <div className="font-medium text-gray-900 text-sm flex items-center gap-2">
                          {task.name}
                          {hasError && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800" title={taskValidation?.errors?.map((e: any) => e.message).join('; ')}>
                              Error
                            </span>
                          )}
                          {!hasError && hasWarning && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800" title={taskValidation?.warnings?.map((w: any) => w.message).join('; ')}>
                              Warning
                            </span>
                          )}
                      </div>
                      {task.description && (
                        <div className="text-xs text-gray-500 mt-1 line-clamp-2">{task.description}</div>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          task.priority === 'high' ? 'bg-red-100 text-red-800' :
                          task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          task.priority === 'low' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {task.priority}
                        </span>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          task.status === 'completed' ? 'bg-green-100 text-green-800' :
                          task.status === 'in_progress' ? 'bg-scex-cyan-light text-scex-cyan-dark' :
                          task.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {task.status.replace('_', ' ')}
                        </span>
                      </div>
                      {taskValidation && (
                        <div className="text-xs text-gray-400 mt-1">
                          A: {taskValidation.accountableCount || 0} | R: {taskValidation.responsibleCount || 0}
                        </div>
                      )}
                    </div>
                  </td>
                  {stakeholders.map((stakeholder) => {
                    const assignment = getAssignment(task.id, stakeholder.id)
                    const isSelected = selectedCell?.taskId === task.id && selectedCell?.stakeholderId === stakeholder.id
                    const isMultiSelected = isCellSelected(task.id, stakeholder.id)
                    
                    return (
                      <td key={stakeholder.id} className="px-3 py-3 text-center border-r border-gray-200">
                        <div className="relative">
                          <button
                            onClick={(e) => handleCellClick(task.id, stakeholder.id, e)}
                            className={`w-10 h-10 rounded-md flex items-center justify-center text-sm font-medium transition-all relative ${
                              assignment 
                                ? `${RACI_ROLES[assignment.role].color} hover:opacity-80` 
                                : 'bg-gray-100 hover:bg-gray-200 text-gray-400'
                            } ${isSelected && !isMultiSelectMode ? 'ring-2 ring-scex-cyan' : ''} ${
                              isMultiSelected ? 'ring-2 ring-scex-purple shadow-lg' : ''
                            } ${hasError ? 'ring-2 ring-red-500' : hasWarning ? 'ring-1 ring-yellow-400' : ''}`}
                            title={hasError ? 'This assignment has validation errors' : hasWarning ? 'This assignment has validation warnings' : ''}
                          >
                            {assignment ? assignment.role : '+'}
                            {isMultiSelected && (
                              <div className="absolute -top-1 -right-1 w-3 h-3 bg-scex-purple rounded-full border-2 border-white"></div>
                            )}
                            {hasError && (
                              <div className="absolute -top-1 -left-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white" title="Validation Error"></div>
                            )}
                            {!hasError && hasWarning && (
                              <div className="absolute -top-1 -left-1 w-3 h-3 bg-yellow-500 rounded-full border-2 border-white" title="Validation Warning"></div>
                            )}
                          </button>
                        </div>
                      </td>
                    )
                  })}
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Selection Popup */}
      {(selectedCell || (isMultiSelectMode && selectedCells.size > 0)) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {isMultiSelectMode && selectedCells.size > 0 
                ? `Assign RACI Role to ${selectedCells.size} Cells` 
                : 'Assign RACI Role'
              }
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              {isMultiSelectMode && selectedCells.size > 0
                ? `Select a role to apply to all ${selectedCells.size} selected cells, or click the same role to remove assignments.`
                : 'Select a role for this task-stakeholder combination, or click the same role to remove the assignment.'
              }
            </p>
            
            <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded mb-4">
              <strong>RACI Rules:</strong> Each task must have exactly one Accountable (A) and at least one Responsible (R) person.
            </div>
            
            <div className="grid grid-cols-2 gap-3 mb-6">
              {Object.entries(RACI_ROLES).map(([key, role]) => (
                <button
                  key={key}
                  onClick={() => handleRoleAssign(key as 'R' | 'A' | 'C' | 'I')}
                  className={`p-3 rounded-lg border-2 transition-all hover:scale-105 ${role.color} border-transparent hover:border-gray-300`}
                >
                  <div className="text-lg font-bold mb-1">{key}</div>
                  <div className="text-sm font-medium">{role.label}</div>
                  <div className="text-xs opacity-75">{role.description}</div>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setSelectedCell(null)
                  if (isMultiSelectMode) {
                    clearSelection()
                  }
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              {(isMultiSelectMode && selectedCells.size > 0) ? (
                <button
                  onClick={() => {
                    deleteSelectedCells()
                    setIsMultiSelectMode(false)
                  }}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Remove All Assignments
                </button>
              ) : (
                selectedCell && getAssignment(selectedCell.taskId, selectedCell.stakeholderId) && (
                  <button
                    onClick={() => {
                      const assignment = getAssignment(selectedCell.taskId, selectedCell.stakeholderId)
                      if (assignment) {
                        deleteAssignmentMutation.mutate({ 
                          taskId: assignment.taskId, 
                          stakeholderId: assignment.stakeholderId 
                        })
                      }
                      setSelectedCell(null)
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Remove Assignment
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}