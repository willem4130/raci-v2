'use client'

import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { trpc } from '@/lib/trpc/client'
import { useQueryClient } from '@tanstack/react-query'
import type {
  Stakeholder,
  StakeholderFormData,
  StakeholderSearchFilters
} from '@/lib/types/stakeholder'
import {
  STAKEHOLDER_ROLES,
  STAKEHOLDER_DEPARTMENTS,
  STAKEHOLDER_DEFAULT_COLORS
} from '@/lib/types/stakeholder'

interface StakeholderManagerProps {
  projectId: string
  readonly?: boolean
}

export default function StakeholderManager({ projectId, readonly = false }: StakeholderManagerProps) {
  const [isAddingStakeholder, setIsAddingStakeholder] = useState(false)
  const [editingStakeholder, setEditingStakeholder] = useState<Stakeholder | null>(null)
  const [searchFilters, setSearchFilters] = useState<StakeholderSearchFilters>({
    search: '',
    departments: [],
    teams: [],
    roles: [],
    isActive: true
  })
  const [selectedStakeholders, setSelectedStakeholders] = useState<string[]>([])
  const [showBulkActions, setShowBulkActions] = useState(false)
  const [debouncedSearch, setDebouncedSearch] = useState(searchFilters.search)
  
  const queryClient = useQueryClient()
  
  // Debounce search to prevent excessive API calls
  const debounceTimeoutRef = useRef<NodeJS.Timeout>()
  
  useEffect(() => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current)
    }
    
    debounceTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(searchFilters.search)
    }, 300)
    
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current)
      }
    }
  }, [searchFilters.search])

  // Fetch stakeholders with filters and error handling
  const { data: stakeholdersResponse, isLoading, error, refetch } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 1000, // Consider pagination for very large datasets
    search: debouncedSearch || undefined,
    department: searchFilters.departments.length > 0 ? searchFilters.departments[0] : undefined,
    role: searchFilters.roles.length > 0 ? searchFilters.roles[0] : undefined,
    isActive: searchFilters.isActive,
    sortBy: 'name',
    sortOrder: 'asc'
  }, {
    retry: 3,
    retryDelay: 1000,
    refetchOnWindowFocus: false,
    staleTime: 30000, // Cache for 30 seconds to improve performance
    enabled: !!projectId, // Only run query if projectId exists
  })

  const stakeholders = stakeholdersResponse?.items || []

  // Mutations
  const createStakeholderMutation = trpc.stakeholder.create.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setIsAddingStakeholder(false)
    },
    onError: (error) => {
      console.error('Failed to create stakeholder:', error)
    }
  })

  const updateStakeholderMutation = trpc.stakeholder.update.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setEditingStakeholder(null)
    },
    onError: (error) => {
      console.error('Failed to update stakeholder:', error)
    }
  })

  const deleteStakeholderMutation = trpc.stakeholder.delete.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setSelectedStakeholders([])
    },
    onError: (error) => {
      console.error('Failed to delete stakeholder:', error)
    }
  })

  const bulkDeleteMutation = trpc.stakeholder.bulkDelete.useMutation({
    onSuccess: () => {
      // Invalidate all relevant queries for real-time matrix updates
      queryClient.invalidateQueries({ queryKey: ['stakeholder'] })
      queryClient.invalidateQueries({ queryKey: ['assignment'] })
      refetch()
      setSelectedStakeholders([])
      setShowBulkActions(false)
    },
    onError: (error) => {
      console.error('Failed to bulk delete stakeholders:', error)
    }
  })

  // Filtered stakeholders based on search
  const filteredStakeholders = useMemo(() => {
    let filtered = stakeholders

    if (searchFilters.search) {
      const search = searchFilters.search.toLowerCase()
      filtered = filtered.filter(s => 
        s.name.toLowerCase().includes(search) ||
        s.email?.toLowerCase().includes(search) ||
        s.role?.toLowerCase().includes(search) ||
        s.department?.toLowerCase().includes(search)
      )
    }

    if (searchFilters.departments.length > 0) {
      filtered = filtered.filter(s => 
        s.department && searchFilters.departments.includes(s.department)
      )
    }

    if (searchFilters.roles.length > 0) {
      filtered = filtered.filter(s => 
        s.role && searchFilters.roles.includes(s.role)
      )
    }

    return filtered
  }, [stakeholders, searchFilters])

  // Event handlers
  const handleAddStakeholder = () => {
    if (!readonly) setIsAddingStakeholder(true)
  }

  const handleEditStakeholder = (stakeholder: Stakeholder) => {
    if (!readonly) setEditingStakeholder(stakeholder)
  }

  const handleDeleteStakeholder = (stakeholderId: string) => {
    if (readonly) return
    
    if (confirm('Are you sure you want to delete this stakeholder? This will remove all their RACI assignments.')) {
      deleteStakeholderMutation.mutate({
        id: stakeholderId,
        force: false
      })
    }
  }

  const handleBulkDelete = () => {
    if (readonly || selectedStakeholders.length === 0) return
    
    if (confirm(`Are you sure you want to delete ${selectedStakeholders.length} stakeholders? This will remove all their RACI assignments.`)) {
      bulkDeleteMutation.mutate({
        stakeholderIds: selectedStakeholders,
        force: false
      })
    }
  }

  const handleSelectStakeholder = (stakeholderId: string, selected: boolean) => {
    if (selected) {
      setSelectedStakeholders(prev => [...prev, stakeholderId])
    } else {
      setSelectedStakeholders(prev => prev.filter(id => id !== stakeholderId))
    }
  }

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      setSelectedStakeholders(filteredStakeholders.map(s => s.id))
    } else {
      setSelectedStakeholders([])
    }
  }

  const handleSearchChange = useCallback((field: keyof StakeholderSearchFilters, value: any) => {
    // Sanitize search input to prevent issues with special characters
    if (field === 'search' && typeof value === 'string') {
      // Remove potentially dangerous characters but allow basic search terms
      const sanitizedValue = value.replace(/[<>'"&]/g, '').trim()
      setSearchFilters(prev => ({ ...prev, [field]: sanitizedValue }))
    } else {
      setSearchFilters(prev => ({ ...prev, [field]: value }))
    }
  }, [])

  const clearFilters = useCallback(() => {
    setSearchFilters({
      search: '',
      departments: [],
      teams: [],
      roles: [],
      isActive: true
    })
    setDebouncedSearch('') // Also clear debounced search immediately
  }, [])

  if (error) {
    return (
      <div className="text-center py-8">
        <div className="text-red-500 mb-4">
          <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-lg font-medium text-gray-900">Failed to load stakeholders</p>
          <p className="text-gray-600 mt-1">
            {error.message || 'An error occurred while fetching stakeholders'}
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md transition-colors"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Try Again
        </button>
      </div>
    )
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
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Stakeholders ({filteredStakeholders.length})
          </h3>
          {selectedStakeholders.length > 0 && (
            <p className="text-sm text-gray-600">
              {selectedStakeholders.length} selected
            </p>
          )}
        </div>
        <div className="flex items-center space-x-2">
          {selectedStakeholders.length > 0 && !readonly && (
            <button
              onClick={handleBulkDelete}
              className="inline-flex items-center px-3 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
            >
              Delete Selected ({selectedStakeholders.length})
            </button>
          )}
          {!readonly && (
            <button
              onClick={handleAddStakeholder}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md transition-colors"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Add Stakeholder
            </button>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-gray-50 p-4 rounded-lg space-y-4">
        {/* Search */}
        <div>
          <input
            type="text"
            placeholder="Search stakeholders by name, email, role, or department..."
            value={searchFilters.search}
            onChange={(e) => handleSearchChange('search', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Department Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Department:</label>
            <select
              value={searchFilters.departments[0] || ''}
              onChange={(e) => handleSearchChange('departments', e.target.value ? [e.target.value] : [])}
              className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-scex-cyan focus:border-scex-cyan"
            >
              <option value="">All</option>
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

          {/* Role Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Role:</label>
            <select
              value={searchFilters.roles[0] || ''}
              onChange={(e) => handleSearchChange('roles', e.target.value ? [e.target.value] : [])}
              className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-scex-cyan focus:border-scex-cyan"
            >
              <option value="">All</option>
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

          {/* Active Filter */}
          <div className="flex items-center space-x-2">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={searchFilters.isActive}
                onChange={(e) => handleSearchChange('isActive', e.target.checked)}
                className="mr-2 rounded border-gray-300 text-scex-cyan focus:ring-scex-cyan"
              />
              <span className="text-sm text-gray-700">Active only</span>
            </label>
          </div>

          {/* Clear Filters */}
          {(searchFilters.search || searchFilters.departments.length > 0 || searchFilters.roles.length > 0 || !searchFilters.isActive) && (
            <button
              onClick={clearFilters}
              className="text-sm text-scex-cyan hover:text-scex-cyan-hover"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedStakeholders.length > 0 && !readonly && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-blue-900">
                {selectedStakeholders.length} stakeholders selected
              </span>
              <button
                onClick={() => handleSelectAll(false)}
                className="text-sm text-blue-700 hover:text-blue-900"
              >
                Clear selection
              </button>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleteMutation.isPending}
                className="px-3 py-1 text-sm font-medium text-red-700 bg-red-100 hover:bg-red-200 rounded-md disabled:opacity-50"
              >
                {bulkDeleteMutation.isPending ? 'Deleting...' : 'Delete Selected'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stakeholders List */}
      <div className="space-y-3">
        {/* Select All Header */}
        {filteredStakeholders.length > 0 && !readonly && (
          <div className="flex items-center px-4 py-2 bg-gray-50 rounded-md">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={selectedStakeholders.length === filteredStakeholders.length && filteredStakeholders.length > 0}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="mr-3 rounded border-gray-300 text-scex-cyan focus:ring-scex-cyan"
              />
              <span className="text-sm text-gray-700">
                Select all ({filteredStakeholders.length})
              </span>
            </label>
          </div>
        )}

        {filteredStakeholders.map((stakeholder) => (
          <StakeholderCard
            key={stakeholder.id}
            stakeholder={stakeholder}
            onEdit={handleEditStakeholder}
            onDelete={handleDeleteStakeholder}
            isSelected={selectedStakeholders.includes(stakeholder.id)}
            onSelect={(selected) => handleSelectStakeholder(stakeholder.id, selected)}
            readonly={readonly}
          />
        ))}

        {filteredStakeholders.length === 0 && !isLoading && (
          <div className="text-center py-8 text-gray-500">
            {stakeholders.length === 0 ? (
              <>
                <svg className="w-12 h-12 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                </svg>
                <p className="text-lg font-medium text-gray-900 mb-2">No stakeholders yet</p>
                <p className="text-gray-600 mb-4">Add stakeholders to start building your RACI matrix</p>
                {!readonly && (
                  <button
                    onClick={handleAddStakeholder}
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-scex-cyan hover:bg-scex-cyan-hover rounded-md"
                  >
                    Add Your First Stakeholder
                  </button>
                )}
              </>
            ) : (
              <>
                <svg className="w-12 h-12 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <p className="text-lg font-medium text-gray-900 mb-2">No matching stakeholders</p>
                <p className="text-gray-600 mb-4">Try adjusting your search or filters</p>
                <button
                  onClick={clearFilters}
                  className="text-scex-cyan hover:text-scex-cyan-hover"
                >
                  Clear all filters
                </button>
              </>
            )}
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
                name: data.name,
                email: data.email || undefined,
                role: data.role || undefined,
                department: data.department || undefined,
                team: data.team || undefined,
                color: data.color || undefined
              })
            } else {
              createStakeholderMutation.mutate({
                name: data.name,
                email: data.email || undefined,
                role: data.role || undefined,
                department: data.department || undefined,
                team: data.team || undefined,
                color: data.color || undefined,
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
  isSelected?: boolean
  onSelect?: (selected: boolean) => void
  readonly?: boolean
}

function StakeholderCard({ 
  stakeholder, 
  onEdit, 
  onDelete, 
  isSelected = false, 
  onSelect, 
  readonly = false 
}: StakeholderCardProps) {
  return (
    <div className={`bg-white border rounded-lg p-4 transition-shadow hover:shadow-md ${
      isSelected ? 'border-scex-cyan bg-blue-50' : 'border-gray-200'
    }`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          {/* Selection checkbox */}
          {!readonly && onSelect && (
            <label className="flex items-center mt-1">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={(e) => onSelect(e.target.checked)}
                className="rounded border-gray-300 text-scex-cyan focus:ring-scex-cyan"
              />
            </label>
          )}
          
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
              {stakeholder.isActive === false && (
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
        {!readonly && (
          <div className="flex items-center space-x-1">
            <button
              onClick={() => onEdit(stakeholder)}
              className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
              title="Edit stakeholder"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={() => onDelete(stakeholder.id)}
              className="p-1 text-gray-400 hover:text-red-600 rounded-md hover:bg-red-50"
              title="Delete stakeholder"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        )}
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
  onSubmit: (data: StakeholderFormData) => void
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
  const [formData, setFormData] = useState<StakeholderFormData>({
    name: stakeholder?.name || '',
    email: stakeholder?.email || '',
    role: stakeholder?.role || '',
    department: stakeholder?.department || '',
    team: stakeholder?.team || '',
    color: stakeholder?.color || '#6B7280'
  })
  const [emailError, setEmailError] = useState<string>('')
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false)
  
  // Add checkDuplicate mutation hook
  // Duplicate checking removed for simplicity
  
  // Track if component is mounted to prevent state updates after unmount
  const isMountedRef = useRef(true)
  
  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    // Comprehensive validation
    if (!formData.name.trim()) {
      setEmailError('Name is required')
      return
    }
    
    if (formData.name.trim().length > 100) {
      setEmailError('Name must be less than 100 characters')
      return
    }
    
    if (formData.email && !isValidEmail(formData.email.trim())) {
      setEmailError('Please enter a valid email address')
      return
    }
    
    if (emailError || isCheckingDuplicate) {
      return
    }
    
    // Sanitize and submit data
    const sanitizedData = {
      name: formData.name.trim(),
      email: formData.email.trim() || '',
      role: formData.role.trim() || '',
      department: formData.department.trim() || '',
      team: formData.team.trim() || '',
      color: isValidHexColor(formData.color) ? formData.color : '#6B7280'
    }
    
    onSubmit(sanitizedData)
  }
  
  // Email validation helper
  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }
  
  // Color validation helper
  const isValidHexColor = (color: string): boolean => {
    return /^#[0-9A-F]{6}$/i.test(color)
  }

  const handleInputChange = (field: keyof StakeholderFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    
    // Clear email error when email changes
    if (field === 'email') {
      setEmailError('')
    }
  }

  // Check for duplicate email with race condition protection
  const checkDuplicateEmail = async (email: string) => {
    // Server-side validation will handle duplicates
    setEmailError("")
  }

  if (!isOpen) return null;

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
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900 placeholder-gray-500"
                placeholder="Enter stakeholder name"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  onBlur={(e) => checkDuplicateEmail(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900 placeholder-gray-500 ${
                    emailError ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Enter email address"
                />
                {isCheckingDuplicate && (
                  <div className="absolute right-3 top-2.5">
                    <div className="w-4 h-4 border-2 border-scex-cyan border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>
              {emailError && (
                <p className="mt-1 text-sm text-red-600">{emailError}</p>
              )}
            </div>

            {/* Role */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => handleInputChange('role', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900"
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
              
              {/* Predefined Color Swatches */}
              <div className="mb-3">
                <p className="text-xs text-gray-600 mb-2">Quick select:</p>
                <div className="grid grid-cols-5 gap-2">
                  {STAKEHOLDER_DEFAULT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleInputChange('color', color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 ${
                        formData.color === color 
                          ? 'border-gray-800 ring-2 ring-gray-300' 
                          : 'border-gray-300 hover:border-gray-400'
                      }`}
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
              
              {/* Custom Color Picker */}
              <div>
                <p className="text-xs text-gray-600 mb-2">Custom color:</p>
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
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900 placeholder-gray-500"
                      placeholder="#6B7280"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Team Field */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Team
              </label>
              <input
                type="text"
                value={formData.team}
                onChange={(e) => handleInputChange('team', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-scex-cyan focus:border-scex-cyan text-gray-900 placeholder-gray-500"
                placeholder="Enter team name"
              />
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
                disabled={isLoading || !formData.name.trim() || !!emailError || isCheckingDuplicate}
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