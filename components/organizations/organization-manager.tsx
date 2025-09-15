'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { trpc } from '@/lib/trpc/client'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { TRPCClientError } from '@trpc/client'

interface Organization {
  id: string
  name: string
  slug: string
  description?: string | null
  domain?: string | null
  createdAt: Date
  updatedAt: Date
  _count?: {
    projects: number
    users: number
    masterRoles: number
    masterDepartments: number
  }
}

interface OrganizationManagerProps {
  onOrganizationSelect?: (organization: Organization) => void
  allowCreate?: boolean
  allowEdit?: boolean
  allowDelete?: boolean
  className?: string
}

interface FormData {
  name: string
  slug: string
  description: string
  domain: string
}

interface FormErrors {
  name?: string
  slug?: string
  description?: string
  domain?: string
  general?: string
}

const INITIAL_FORM_DATA: FormData = {
  name: '',
  slug: '',
  description: '',
  domain: '',
}

function OrganizationManagerCore({
  onOrganizationSelect,
  allowCreate = true,
  allowEdit = true,
  allowDelete = false,
  className = '',
}: OrganizationManagerProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null)
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM_DATA)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [optimisticUpdates, setOptimisticUpdates] = useState<Organization[]>([])

  const utils = trpc.useContext()

  // Fetch organizations
  const {
    data: organizationsData,
    isLoading,
    error: fetchError,
    refetch,
  } = trpc.organization.list.useQuery(
    {
      query: searchQuery || undefined,
      page: currentPage,
      limit: 10,
    },
    {
      keepPreviousData: true,
      retry: (failureCount, error) => {
        if (error instanceof TRPCClientError) {
          const code = error.data?.code
          return code === 'TIMEOUT' || code === 'INTERNAL_SERVER_ERROR'
        }
        return failureCount < 2
      },
    }
  )

  // Create organization mutation
  const createMutation = trpc.organization.create.useMutation({
    onMutate: async (input) => {
      // Cancel any outgoing refetches
      await utils.organization.list.cancel()

      // Snapshot the previous value
      const previousOrganizations = utils.organization.list.getData()

      // Optimistically update the cache
      const optimisticOrg: Organization = {
        id: `temp-${Date.now()}`,
        name: input.name,
        slug: input.slug || input.name.toLowerCase().replace(/\s+/g, '-'),
        description: input.description || null,
        domain: input.domain || null,
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: {
          projects: 0,
          users: 0,
          masterRoles: 0,
          masterDepartments: 0,
        },
      }

      setOptimisticUpdates(prev => [...prev, optimisticOrg])

      return { previousOrganizations }
    },
    onError: (error, input, context) => {
      // Rollback optimistic update
      setOptimisticUpdates(prev => prev.filter(org => !org.id.startsWith('temp-')))

      handleMutationError(error, 'create')
    },
    onSuccess: (data) => {
      // Clear optimistic updates
      setOptimisticUpdates([])

      // Close modal and reset form
      setShowCreateModal(false)
      setFormData(INITIAL_FORM_DATA)
      setFormErrors({})
      setIsSubmitting(false)

      // Invalidate and refetch
      utils.organization.list.invalidate()
    },
    onSettled: () => {
      setIsSubmitting(false)
    },
  })

  // Update organization mutation
  const updateMutation = trpc.organization.update.useMutation({
    onMutate: async (input) => {
      await utils.organization.list.cancel()

      const previousOrganizations = utils.organization.list.getData()

      // Optimistically update the organization
      if (selectedOrganization) {
        const optimisticOrg: Organization = {
          ...selectedOrganization,
          ...input,
          updatedAt: new Date(),
        }

        setOptimisticUpdates(prev => [
          ...prev.filter(org => org.id !== input.id),
          optimisticOrg,
        ])
      }

      return { previousOrganizations }
    },
    onError: (error, input, context) => {
      // Rollback optimistic update
      setOptimisticUpdates(prev => prev.filter(org => org.id !== input.id))

      handleMutationError(error, 'update')
    },
    onSuccess: (data) => {
      setOptimisticUpdates([])
      setShowEditModal(false)
      setSelectedOrganization(null)
      setFormData(INITIAL_FORM_DATA)
      setFormErrors({})
      setIsSubmitting(false)

      utils.organization.list.invalidate()
    },
    onSettled: () => {
      setIsSubmitting(false)
    },
  })

  // Delete organization mutation
  const deleteMutation = trpc.organization.delete.useMutation({
    onMutate: async (input) => {
      await utils.organization.list.cancel()

      const previousOrganizations = utils.organization.list.getData()

      // Optimistically remove the organization
      setOptimisticUpdates(prev => prev.filter(org => org.id !== input.id))

      return { previousOrganizations }
    },
    onError: (error, input, context) => {
      handleMutationError(error, 'delete')
    },
    onSuccess: () => {
      setShowDeleteModal(false)
      setSelectedOrganization(null)
      setIsSubmitting(false)

      utils.organization.list.invalidate()
    },
    onSettled: () => {
      setIsSubmitting(false)
    },
  })

  // Check slug availability
  const checkSlugMutation = trpc.organization.checkSlugAvailability.useMutation()

  // Handle mutation errors
  const handleMutationError = useCallback((error: unknown, operation: 'create' | 'update' | 'delete') => {
    let errorMessage = 'An unexpected error occurred'

    if (error instanceof TRPCClientError) {
      switch (error.data?.code) {
        case 'CONFLICT':
          if (operation === 'delete') {
            setFormErrors({
              general: error.message || 'Cannot delete organization with active projects or users.',
            })
          } else {
            // Handle name/slug conflicts
            if (error.message.includes('slug')) {
              setFormErrors({ slug: error.message })
            } else if (error.message.includes('name')) {
              setFormErrors({ name: error.message })
            } else if (error.message.includes('domain')) {
              setFormErrors({ domain: error.message })
            } else {
              setFormErrors({ general: error.message })
            }
          }
          return
        case 'BAD_REQUEST':
        case 'UNPROCESSABLE_CONTENT':
          setFormErrors({ general: error.message || 'Invalid input data' })
          return
        case 'NOT_FOUND':
          setFormErrors({ general: 'Organization not found' })
          return
        case 'TOO_MANY_REQUESTS':
          setFormErrors({ general: 'Too many requests. Please wait a moment.' })
          return
        default:
          errorMessage = error.message || errorMessage
      }
    }

    setFormErrors({ general: errorMessage })
  }, [])

  // Handle form field changes
  const handleFieldChange = useCallback((field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))

    // Clear field-specific error
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: undefined }))
    }

    // Auto-generate slug from name
    if (field === 'name' && !formData.slug && !showEditModal) {
      const slug = value.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-')
      setFormData(prev => ({ ...prev, slug }))
    }
  }, [formData.slug, formErrors, showEditModal])

  // Validate form
  const validateForm = useCallback((): boolean => {
    const errors: FormErrors = {}

    if (!formData.name.trim()) {
      errors.name = 'Organization name is required'
    } else if (formData.name.length > 100) {
      errors.name = 'Name cannot exceed 100 characters'
    }

    if (!formData.slug.trim()) {
      errors.slug = 'Slug is required'
    } else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(formData.slug)) {
      errors.slug = 'Slug must contain only lowercase letters, numbers, and hyphens'
    } else if (formData.slug.length < 3) {
      errors.slug = 'Slug must be at least 3 characters'
    }

    if (formData.description && formData.description.length > 500) {
      errors.description = 'Description cannot exceed 500 characters'
    }

    if (formData.domain && !/^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,}\.)*[a-zA-Z]{2,}$/.test(formData.domain)) {
      errors.domain = 'Please enter a valid domain name'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }, [formData])

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) return

    setIsSubmitting(true)
    setFormErrors({})

    try {
      if (showEditModal && selectedOrganization) {
        await updateMutation.mutateAsync({
          id: selectedOrganization.id,
          name: formData.name.trim(),
          slug: formData.slug.trim(),
          description: formData.description.trim() || null,
          domain: formData.domain.trim() || null,
        })
      } else {
        await createMutation.mutateAsync({
          name: formData.name.trim(),
          slug: formData.slug.trim(),
          description: formData.description.trim() || null,
          domain: formData.domain.trim() || null,
        })
      }
    } catch (error) {
      // Error handling is done in mutation callbacks
    }
  }, [validateForm, showEditModal, selectedOrganization, formData, updateMutation, createMutation])

  // Handle organization deletion
  const handleDelete = useCallback(async () => {
    if (!selectedOrganization) return

    setIsSubmitting(true)
    setFormErrors({})

    try {
      await deleteMutation.mutateAsync({
        id: selectedOrganization.id,
        force: false, // Don't force delete by default
      })
    } catch (error) {
      // Error handling is done in mutation callback
    }
  }, [selectedOrganization, deleteMutation])

  // Open edit modal
  const handleEdit = useCallback((organization: Organization) => {
    setSelectedOrganization(organization)
    setFormData({
      name: organization.name,
      slug: organization.slug,
      description: organization.description || '',
      domain: organization.domain || '',
    })
    setFormErrors({})
    setShowEditModal(true)
  }, [])

  // Open delete modal
  const handleDeleteClick = useCallback((organization: Organization) => {
    setSelectedOrganization(organization)
    setFormErrors({})
    setShowDeleteModal(true)
  }, [])

  // Close modals
  const closeModals = useCallback(() => {
    setShowCreateModal(false)
    setShowEditModal(false)
    setShowDeleteModal(false)
    setSelectedOrganization(null)
    setFormData(INITIAL_FORM_DATA)
    setFormErrors({})
    setIsSubmitting(false)
  }, [])

  // Get combined organizations list (real + optimistic)
  const organizations = React.useMemo(() => {
    const realOrgs = organizationsData?.organizations || []
    const optimisticOrgs = optimisticUpdates.filter(opt => !realOrgs.find(real => real.id === opt.id))
    return [...realOrgs, ...optimisticOrgs]
  }, [organizationsData?.organizations, optimisticUpdates])

  // Handle search with debouncing
  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentPage(1) // Reset to first page on search
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  return (
    <div className={`organization-manager ${className}`}>
      {/* Header */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Organizations</h2>
          {allowCreate && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-scex-cyan text-white rounded-lg hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan transition-colors"
            >
              Create Organization
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search organizations..."
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan"
          />
        </div>
      </div>

      {/* Error state */}
      {fetchError && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <div>
              <p className="text-sm text-red-700">Failed to load organizations</p>
              <p className="text-xs text-red-600 mt-1">
                {fetchError instanceof TRPCClientError ? fetchError.message : 'Please check your connection and try again'}
              </p>
            </div>
          </div>
          <button
            onClick={() => refetch()}
            className="mt-2 text-sm text-red-700 hover:text-red-900 underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-scex-cyan"></div>
          <span className="ml-3 text-gray-600">Loading organizations...</span>
        </div>
      )}

      {/* Organizations grid */}
      {!isLoading && organizations.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {organizations.map((org) => (
            <div
              key={org.id}
              className={`bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-all ${
                org.id.startsWith('temp-') ? 'opacity-70' : ''
              }`}
            >
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">{org.name}</h3>
                    <p className="text-sm text-gray-500">@{org.slug}</p>
                    {org.domain && (
                      <p className="text-xs text-gray-400 mt-1">{org.domain}</p>
                    )}
                  </div>

                  {!org.id.startsWith('temp-') && (
                    <div className="flex space-x-1">
                      {allowEdit && (
                        <button
                          onClick={() => handleEdit(org)}
                          className="p-1 text-gray-400 hover:text-scex-cyan transition-colors"
                          title="Edit organization"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                      )}
                      {allowDelete && (
                        <button
                          onClick={() => handleDeleteClick(org)}
                          className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                          title="Delete organization"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {org.description && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">{org.description}</p>
                )}

                {org._count && (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="text-center p-2 bg-gray-50 rounded">
                      <div className="font-semibold text-gray-900">{org._count.projects}</div>
                      <div className="text-gray-500">Projects</div>
                    </div>
                    <div className="text-center p-2 bg-gray-50 rounded">
                      <div className="font-semibold text-gray-900">{org._count.users}</div>
                      <div className="text-gray-500">Users</div>
                    </div>
                  </div>
                )}

                {onOrganizationSelect && (
                  <button
                    onClick={() => onOrganizationSelect(org)}
                    className="w-full mt-4 px-4 py-2 text-sm bg-scex-cyan text-white rounded hover:bg-scex-cyan-hover transition-colors"
                  >
                    Select Organization
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && organizations.length === 0 && !fetchError && (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No organizations found</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchQuery ? `No organizations match "${searchQuery}"` : 'Get started by creating a new organization.'}
          </p>
          {allowCreate && !searchQuery && (
            <div className="mt-6">
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-scex-cyan hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
              >
                <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Create Organization
              </button>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {organizationsData?.pagination && organizationsData.pagination.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between">
          <div className="text-sm text-gray-700">
            Showing {((currentPage - 1) * 10) + 1} to {Math.min(currentPage * 10, organizationsData.pagination.total)} of {organizationsData.pagination.total} organizations
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage(prev => prev + 1)}
              disabled={!organizationsData.pagination.hasMore}
              className="px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={closeModals}></div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleSubmit}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                    {showEditModal ? 'Edit Organization' : 'Create Organization'}
                  </h3>

                  {formErrors.general && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                      <p className="text-sm text-red-700">{formErrors.general}</p>
                    </div>
                  )}

                  <div className="space-y-4">
                    {/* Name field */}
                    <div>
                      <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                        Organization Name *
                      </label>
                      <input
                        type="text"
                        id="name"
                        value={formData.name}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-scex-cyan focus:border-scex-cyan ${
                          formErrors.name ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={isSubmitting}
                      />
                      {formErrors.name && (
                        <p className="mt-1 text-sm text-red-600">{formErrors.name}</p>
                      )}
                    </div>

                    {/* Slug field */}
                    <div>
                      <label htmlFor="slug" className="block text-sm font-medium text-gray-700">
                        Slug *
                      </label>
                      <input
                        type="text"
                        id="slug"
                        value={formData.slug}
                        onChange={(e) => handleFieldChange('slug', e.target.value)}
                        className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-scex-cyan focus:border-scex-cyan ${
                          formErrors.slug ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={isSubmitting}
                      />
                      {formErrors.slug && (
                        <p className="mt-1 text-sm text-red-600">{formErrors.slug}</p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        Used in URLs. Only lowercase letters, numbers, and hyphens.
                      </p>
                    </div>

                    {/* Description field */}
                    <div>
                      <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                        Description
                      </label>
                      <textarea
                        id="description"
                        rows={3}
                        value={formData.description}
                        onChange={(e) => handleFieldChange('description', e.target.value)}
                        className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-scex-cyan focus:border-scex-cyan ${
                          formErrors.description ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={isSubmitting}
                      />
                      {formErrors.description && (
                        <p className="mt-1 text-sm text-red-600">{formErrors.description}</p>
                      )}
                    </div>

                    {/* Domain field */}
                    <div>
                      <label htmlFor="domain" className="block text-sm font-medium text-gray-700">
                        Domain
                      </label>
                      <input
                        type="text"
                        id="domain"
                        value={formData.domain}
                        onChange={(e) => handleFieldChange('domain', e.target.value)}
                        placeholder="example.com"
                        className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-scex-cyan focus:border-scex-cyan ${
                          formErrors.domain ? 'border-red-300' : 'border-gray-300'
                        }`}
                        disabled={isSubmitting}
                      />
                      {formErrors.domain && (
                        <p className="mt-1 text-sm text-red-600">{formErrors.domain}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-scex-cyan text-base font-medium text-white hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting && (
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    )}
                    {isSubmitting ? 'Saving...' : showEditModal ? 'Update' : 'Create'}
                  </button>
                  <button
                    type="button"
                    onClick={closeModals}
                    disabled={isSubmitting}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedOrganization && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={closeModals}></div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
                    <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg leading-6 font-medium text-gray-900">
                      Delete Organization
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Are you sure you want to delete <strong>{selectedOrganization.name}</strong>?
                        This action cannot be undone.
                      </p>
                      {selectedOrganization._count && (selectedOrganization._count.projects > 0 || selectedOrganization._count.users > 0) && (
                        <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                          <p className="text-sm text-yellow-700">
                            This organization has {selectedOrganization._count.projects} project(s) and {selectedOrganization._count.users} user(s).
                            They will need to be transferred or reassigned before deletion.
                          </p>
                        </div>
                      )}
                    </div>

                    {formErrors.general && (
                      <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md">
                        <p className="text-sm text-red-700">{formErrors.general}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isSubmitting}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting && (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  {isSubmitting ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={isSubmitting}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Main component with error boundary
export default function OrganizationManager(props: OrganizationManagerProps) {
  return (
    <ErrorBoundary
      onError={(error, errorInfo) => {
        console.error('OrganizationManager error:', error, errorInfo)
      }}
      fallback={
        <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="text-lg font-medium text-red-800 mb-2">Organization Manager Unavailable</h3>
          <p className="text-sm text-red-600">
            There was an error loading the organization management interface. Please refresh the page to try again.
          </p>
        </div>
      }
    >
      <OrganizationManagerCore {...props} />
    </ErrorBoundary>
  )
}

// Export types
export type { Organization, OrganizationManagerProps }