'use client'

import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'

interface Task {
  id: string
  name: string
  description?: string
  status: string
  priority: string
}

interface Stakeholder {
  id: string
  name: string
  role: string
  department?: string
  color?: string
}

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
  R: { label: 'Responsible', color: 'bg-blue-100 text-blue-800', description: 'Does the work' },
  A: { label: 'Accountable', color: 'bg-green-100 text-green-800', description: 'Signs off' },
  C: { label: 'Consulted', color: 'bg-yellow-100 text-yellow-800', description: 'Provides input' },
  I: { label: 'Informed', color: 'bg-gray-100 text-gray-800', description: 'Kept informed' },
} as const

export default function RaciMatrix({ projectId, tasks, stakeholders, assignments }: RaciMatrixProps) {
  const [selectedCell, setSelectedCell] = useState<{ taskId: string; stakeholderId: string } | null>(null)
  
  const createAssignmentMutation = trpc.assignment.create.useMutation({
    onSuccess: () => {
      // Refresh assignments data
      window.location.reload() // Simple refresh for now
    }
  })

  const updateAssignmentMutation = trpc.assignment.update.useMutation({
    onSuccess: () => {
      window.location.reload()
    }
  })

  const deleteAssignmentMutation = trpc.assignment.delete.useMutation({
    onSuccess: () => {
      window.location.reload()
    }
  })

  // Helper function to get assignment for a task-stakeholder combination
  const getAssignment = (taskId: string, stakeholderId: string) => {
    return assignments?.find(a => a.taskId === taskId && a.stakeholderId === stakeholderId)
  }

  // Handle cell click to assign/update RACI role
  const handleCellClick = (taskId: string, stakeholderId: string) => {
    setSelectedCell({ taskId, stakeholderId })
  }

  // Handle role assignment
  const handleRoleAssign = (role: 'R' | 'A' | 'C' | 'I') => {
    if (!selectedCell) return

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
        createdBy: 'user-temp-id' // TODO: Get from authentication context
      })
    }
    
    setSelectedCell(null)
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
              {tasks.map((task, taskIndex) => (
                <tr key={task.id} className={taskIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                  <td className="px-4 py-3 border-r border-gray-200">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">{task.name}</div>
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
                          task.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                          task.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {task.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  </td>
                  {stakeholders.map((stakeholder) => {
                    const assignment = getAssignment(task.id, stakeholder.id)
                    const isSelected = selectedCell?.taskId === task.id && selectedCell?.stakeholderId === stakeholder.id
                    
                    return (
                      <td key={stakeholder.id} className="px-3 py-3 text-center border-r border-gray-200">
                        <button
                          onClick={() => handleCellClick(task.id, stakeholder.id)}
                          className={`w-10 h-10 rounded-md flex items-center justify-center text-sm font-medium transition-all ${
                            assignment 
                              ? `${RACI_ROLES[assignment.role].color} hover:opacity-80` 
                              : 'bg-gray-100 hover:bg-gray-200 text-gray-400'
                          } ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
                        >
                          {assignment ? assignment.role : '+'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Selection Popup */}
      {selectedCell && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Assign RACI Role</h3>
            <p className="text-sm text-gray-600 mb-4">
              Select a role for this task-stakeholder combination, or click the same role to remove the assignment.
            </p>
            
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
                onClick={() => setSelectedCell(null)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              {getAssignment(selectedCell.taskId, selectedCell.stakeholderId) && (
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
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}