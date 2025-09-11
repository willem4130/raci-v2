'use client'

import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'

interface Stakeholder {
  id: string
  name: string
  email?: string | null
  role?: string | null
  department?: string | null
  team?: string | null
  isActive?: boolean
  isDeleted?: boolean
  color?: string | null
}

interface StakeholderManagerProps {
  projectId: string
}

export default function StakeholderManager({ projectId }: StakeholderManagerProps) {
  const [isAddingStakeholder, setIsAddingStakeholder] = useState(false)
  const [editingStakeholder, setEditingStakeholder] = useState<Stakeholder | null>(null)

  // Fetch stakeholders
  const { data: stakeholders, isLoading, refetch } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 100
  })

  // Create stakeholder mutation
  const createStakeholderMutation = trpc.stakeholder.create.useMutation({
    onSuccess: () => {
      refetch()
      setIsAddingStakeholder(false)
    },
    onError: (error) => {
      console.error('Failed to create stakeholder:', error)
    }
  })

  // Update stakeholder mutation
  const updateStakeholderMutation = trpc.stakeholder.update.useMutation({
    onSuccess: () => {
      refetch()
      setEditingStakeholder(null)
    },
    onError: (error) => {
      console.error('Failed to update stakeholder:', error)
    }
  })

  // Delete stakeholder mutation
  const deleteStakeholderMutation = trpc.stakeholder.delete.useMutation({
    onSuccess: () => {
      refetch()
    },
    onError: (error) => {
      console.error('Failed to delete stakeholder:', error)
    }
  })

  const handleAddStakeholder = () => {
    setIsAddingStakeholder(true)
  }

  const handleEditStakeholder = (stakeholder: Stakeholder) => {
    setEditingStakeholder(stakeholder)
  }

  const handleDeleteStakeholder = (stakeholderId: string) => {
    if (confirm('Are you sure you want to delete this stakeholder? This will remove all their RACI assignments.')) {
      deleteStakeholderMutation.mutate({
        id: stakeholderId,
        force: false
      })
    }
  }

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded mb-4"></div>
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-200 rounded"></div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">
          Stakeholders ({stakeholders?.items?.length || 0})
        </h3>
        <button
          onClick={handleAddStakeholder}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Add Stakeholder
        </button>
      </div>

      {/* Stakeholders List */}
      <div className="space-y-3">
        {stakeholders?.items?.map((stakeholder) => (
          <StakeholderCard
            key={stakeholder.id}
            stakeholder={stakeholder as Stakeholder}
            onEdit={handleEditStakeholder}
            onDelete={handleDeleteStakeholder}
          />
        ))}

        {(!stakeholders?.items || stakeholders.items.length === 0) && (
          <div className="text-center py-8 text-gray-500">
            <svg className="w-12 h-12 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
            <p className="text-lg font-medium text-gray-900 mb-2">No stakeholders yet</p>
            <p className="text-gray-600 mb-4">Add stakeholders to start building your RACI matrix</p>
            <button
              onClick={handleAddStakeholder}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md"
            >
              Add Your First Stakeholder
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Stakeholder Modal */}
      {(isAddingStakeholder || editingStakeholder) && (
        <StakeholderFormModal
          stakeholder={editingStakeholder}
          projectId={projectId}
          isOpen={true}
          onClose={() => {
            setIsAddingStakeholder(false)
            setEditingStakeholder(null)
          }}
          onSubmit={(data) => {
            if (editingStakeholder) {
              updateStakeholderMutation.mutate({
                id: editingStakeholder.id,
                ...data
              })
            } else {
              createStakeholderMutation.mutate({
                ...data,
                projectId
              })
            }
          }}
          isLoading={createStakeholderMutation.isPending || updateStakeholderMutation.isPending}
        />
      )}
    </div>
  )
}

// Stakeholder Card Component
interface StakeholderCardProps {
  stakeholder: Stakeholder
  onEdit: (stakeholder: Stakeholder) => void
  onDelete: (stakeholderId: string) => void
}

function StakeholderCard({ stakeholder, onEdit, onDelete }: StakeholderCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          {/* Avatar with color indicator */}
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm"
            style={{ backgroundColor: stakeholder.color || '#6B7280' }}
          >
            {stakeholder.name.charAt(0).toUpperCase()}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <h4 className="text-sm font-medium text-gray-900 truncate">
                {stakeholder.name}
              </h4>
              {(stakeholder.isActive === false || stakeholder.isDeleted === true) && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                  Inactive
                </span>
              )}
            </div>
            
            {stakeholder.email && (
              <p className="text-sm text-gray-600 truncate">{stakeholder.email}</p>
            )}
            
            <div className="flex items-center space-x-4 mt-1">
              {stakeholder.role && (
                <span className="text-xs text-gray-500">
                  Role: <span className="font-medium">{stakeholder.role}</span>
                </span>
              )}
              {stakeholder.department && (
                <span className="text-xs text-gray-500">
                  Dept: <span className="font-medium">{stakeholder.department}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-1">
          <button
            onClick={() => onEdit(stakeholder)}
            className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={() => onDelete(stakeholder.id)}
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

// Stakeholder Form Modal Component
interface StakeholderFormModalProps {
  stakeholder?: Stakeholder | null
  projectId: string
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  isLoading: boolean
}

function StakeholderFormModal({ 
  stakeholder, 
  projectId, 
  isOpen, 
  onClose, 
  onSubmit, 
  isLoading 
}: StakeholderFormModalProps) {
  const [formData, setFormData] = useState({
    name: stakeholder?.name || '',
    email: stakeholder?.email || '',
    role: stakeholder?.role || '',
    department: stakeholder?.department || '',
    team: stakeholder?.team || '',
    color: stakeholder?.color || '#6B7280'
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return
    onSubmit(formData)
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {stakeholder ? 'Edit Stakeholder' : 'Add New Stakeholder'}
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Enter stakeholder name"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
                placeholder="Enter email address"
              />
            </div>

            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => handleInputChange('role', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
              >
                <option value="">Select role...</option>
                <option value="project_manager">Project Manager</option>
                <option value="team_lead">Team Lead</option>
                <option value="developer">Developer</option>
                <option value="analyst">Analyst</option>
                <option value="designer">Designer</option>
                <option value="qa_engineer">QA Engineer</option>
                <option value="architect">Architect</option>
                <option value="business_owner">Business Owner</option>
                <option value="consultant">Consultant</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Department */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Department
              </label>
              <select
                value={formData.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
              >
                <option value="">Select department...</option>
                <option value="engineering">Engineering</option>
                <option value="product">Product</option>
                <option value="design">Design</option>
                <option value="marketing">Marketing</option>
                <option value="sales">Sales</option>
                <option value="hr">HR</option>
                <option value="finance">Finance</option>
                <option value="operations">Operations</option>
                <option value="legal">Legal</option>
                <option value="other">Other</option>
              </select>
            </div>

            {/* Color */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Display Color
              </label>
              <div className="flex items-center space-x-3">
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => handleInputChange('color', e.target.value)}
                  className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                />
                <div className="flex-1">
                  <input
                    type="text"
                    value={formData.color}
                    onChange={(e) => handleInputChange('color', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
                    placeholder="#6B7280"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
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
                  stakeholder ? 'Update Stakeholder' : 'Add Stakeholder'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}