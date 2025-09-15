'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { trpc } from '@/lib/trpc/client'
import type { RaciTemplate } from '@/types/templates'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import OrganizationSelector from '@/components/organizations/organization-selector'
import { TRPCClientError } from '@trpc/client'

interface ProjectCreatorProps {
  isOpen: boolean
  onClose: () => void
  onError?: (error: Error) => void
}

interface FormErrors {
  projectName?: string
  organization?: string
  template?: string
  general?: string
}

function ProjectCreatorCore({ isOpen, onClose, onError }: ProjectCreatorProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [step, setStep] = useState<'template' | 'details'>('template')
  const [selectedTemplate, setSelectedTemplate] = useState<RaciTemplate | null>(null)
  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [selectedOrganization, setSelectedOrganization] = useState<string>('')
  const [isCreating, setIsCreating] = useState(false)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [organizationError, setOrganizationError] = useState<string | null>(null)

  // Fetch templates with error handling
  const {
    data: templatesResponse,
    isLoading: templatesLoading,
    error: templatesError,
    refetch: refetchTemplates
  } = trpc.templates.getTemplateGallery.useQuery({
    page: 1,
    limit: 20,
    sortBy: 'usageCount',
    sortOrder: 'desc'
  }, {
    retry: (failureCount, error) => {
      if (error instanceof TRPCClientError) {
        const code = error.data?.code
        return code === 'TIMEOUT' || code === 'INTERNAL_SERVER_ERROR'
      }
      return failureCount < 2
    },
    onError: (error) => {
      console.error('Failed to fetch templates:', error)
      onError?.(error)
    }
  })

  // Handle mutation errors
  const handleMutationError = useCallback((error: unknown, operation: 'template' | 'blank') => {
    setIsCreating(false)

    if (error instanceof TRPCClientError) {
      switch (error.data?.code) {
        case 'BAD_REQUEST':
          if (error.message.includes('name')) {
            setFormErrors({ projectName: error.message })
          } else if (error.message.includes('organization')) {
            setFormErrors({ organization: error.message })
          } else {
            setFormErrors({ general: error.message })
          }
          break
        case 'NOT_FOUND':
          if (error.message.includes('template')) {
            setFormErrors({ template: 'Selected template is no longer available' })
          } else if (error.message.includes('organization')) {
            setFormErrors({ organization: 'Selected organization is no longer available' })
          } else {
            setFormErrors({ general: error.message })
          }
          break
        case 'CONFLICT':
          setFormErrors({ projectName: 'A project with this name already exists' })
          break
        case 'TIMEOUT':
          setFormErrors({ general: 'Request timed out. Please check your connection and try again.' })
          break
        case 'TOO_MANY_REQUESTS':
          setFormErrors({ general: 'Too many requests. Please wait a moment before trying again.' })
          break
        case 'INTERNAL_SERVER_ERROR':
          setFormErrors({ general: 'Server error occurred. Please try again later.' })
          break
        default:
          setFormErrors({ general: error.message || 'Failed to create project' })
      }
    } else {
      setFormErrors({ general: 'An unexpected error occurred while creating the project' })
    }

    onError?.(error as Error)
  }, [onError])

  const createProjectMutation = trpc.project.createFromTemplate.useMutation({
    onSuccess: (result) => {
      setIsCreating(false)
      resetForm()
      onClose()
      // Invalidate the projects list cache to ensure new project appears
      utils.project.list.invalidate()
      router.push(`/projects/${result.project.id}`)
      router.refresh()
    },
    onError: (error) => handleMutationError(error, 'template')
  })

  const createBlankProjectMutation = trpc.project.createBlank.useMutation({
    onSuccess: (result) => {
      setIsCreating(false)
      resetForm()
      onClose()
      // Invalidate the projects list cache to ensure new project appears
      utils.project.list.invalidate()
      router.push(`/projects/${result.project.id}`)
      router.refresh()
    },
    onError: (error) => handleMutationError(error, 'blank')
  })

  // Handle organization error
  const handleOrganizationError = useCallback((error: Error) => {
    setOrganizationError(error.message)
    onError?.(error)
  }, [onError])

  // Form validation
  const validateForm = useCallback((): boolean => {
    const errors: FormErrors = {}

    if (!projectName.trim()) {
      errors.projectName = 'Project name is required'
    } else if (projectName.trim().length > 200) {
      errors.projectName = 'Project name cannot exceed 200 characters'
    }

    // Clear previous errors
    setFormErrors(errors)
    setOrganizationError(null)

    return Object.keys(errors).length === 0
  }, [projectName])

  const handleTemplateSelect = useCallback((template: RaciTemplate | null) => {
    setSelectedTemplate(template)
    setFormErrors({}) // Clear any template-related errors

    if (template) {
      setProjectName(`${template.name} Project`)
    } else {
      setProjectName('')
    }
    setStep('details')
  }, [])

  const handleCreateProject = useCallback(() => {
    if (!validateForm()) return

    setIsCreating(true)
    setFormErrors({})

    if (selectedTemplate) {
      // Create from template
      createProjectMutation.mutate({
        templateId: selectedTemplate.id,
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
        organizationId: selectedOrganization || undefined,
      })
    } else {
      // Create blank project
      createBlankProjectMutation.mutate({
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
        organizationId: selectedOrganization || undefined,
      })
    }
  }, [validateForm, selectedTemplate, projectName, projectDescription, selectedOrganization, createProjectMutation, createBlankProjectMutation])

  const resetForm = useCallback(() => {
    setStep('template')
    setSelectedTemplate(null)
    setProjectName('')
    setProjectDescription('')
    setSelectedOrganization('')
    setIsCreating(false)
    setFormErrors({})
    setOrganizationError(null)
  }, [])

  const handleClose = useCallback(() => {
    resetForm()
    onClose()
  }, [resetForm, onClose])

  // Handle retry for templates
  const handleTemplateRetry = useCallback(() => {
    refetchTemplates()
  }, [refetchTemplates])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Create New Project</h2>
              <p className="text-gray-600 mt-1">
                {step === 'template' ? 'Choose a template to get started' : 'Configure your project details'}
              </p>
            </div>
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 p-2"
              disabled={isCreating}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Progress indicator */}
          <div className="flex items-center mt-4 space-x-4">
            <div className={`flex items-center ${step === 'template' ? 'text-scex-cyan' : 'text-green-600'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step === 'template' ? 'bg-scex-cyan-light text-scex-cyan' : 'bg-green-100 text-green-600'
              }`}>
                {step === 'details' ? '✓' : '1'}
              </div>
              <span className="ml-2 font-medium">Select Template</span>
            </div>
            <div className="flex-1 h-0.5 bg-gray-200">
              <div className={`h-full transition-all duration-300 ${
                step === 'details' ? 'w-full bg-green-500' : 'w-0 bg-scex-cyan'
              }`} />
            </div>
            <div className={`flex items-center ${step === 'details' ? 'text-scex-cyan' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step === 'details' ? 'bg-scex-cyan-light text-scex-cyan' : 'bg-gray-100 text-gray-400'
              }`}>
                2
              </div>
              <span className="ml-2 font-medium">Project Details</span>
            </div>
          </div>
        </div>

        <div className="p-6">
          {step === 'template' && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Choose a Template</h3>

              {/* General error */}
              {formErrors.general && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center">
                    <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <p className="text-sm text-red-700">{formErrors.general}</p>
                  </div>
                </div>
              )}

              {/* Template error */}
              {formErrors.template && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center">
                    <svg className="w-5 h-5 text-red-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <p className="text-sm text-red-700">{formErrors.template}</p>
                      <p className="text-xs text-red-600 mt-1">Please select a different template or try refreshing.</p>
                    </div>
                  </div>
                </div>
              )}

              {templatesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-scex-cyan"></div>
                  <span className="ml-2 text-gray-600">Loading templates...</span>
                </div>
              ) : templatesError ? (
                <div className="text-center py-12">
                  <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                    <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Failed to Load Templates</h3>
                  <p className="text-gray-600 mb-4">
                    {templatesError instanceof TRPCClientError ? templatesError.message : 'Unable to load project templates. Please check your connection.'}
                  </p>
                  <button
                    onClick={handleTemplateRetry}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-scex-cyan hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
                  >
                    Try Again
                  </button>
                </div>
              ) : !templatesResponse?.templates?.length ? (
                <div className="text-center py-12">
                  <div className="text-4xl text-gray-300 mb-4">📋</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Templates Available</h3>
                  <p className="text-gray-600 mb-4">No project templates are currently available, but you can still create a blank project.</p>
                  <button
                    onClick={() => handleTemplateSelect(null)}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-scex-cyan hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan"
                  >
                    Create Blank Project
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Blank Project Option */}
                  <div
                    onClick={() => handleTemplateSelect(null)}
                    className="border-2 border-dashed border-scex-cyan rounded-lg p-6 hover:border-scex-cyan-hover hover:bg-scex-cyan-light/20 cursor-pointer transition-all text-center"
                  >
                    <div className="text-3xl text-scex-cyan mb-3">📋</div>
                    <h4 className="font-semibold text-gray-900 mb-2">Start with Blank Project</h4>
                    <p className="text-sm text-gray-600">
                      Create an empty project and build your RACI matrix from scratch
                    </p>
                    <div className="mt-3">
                      <span className="px-3 py-1 text-xs bg-scex-cyan text-white rounded-full">
                        Flexible
                      </span>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-2 bg-white text-gray-500">or choose a template</span>
                    </div>
                  </div>

                  {/* Templates Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {templatesResponse.templates.map((template) => (
                      <div
                        key={template.id}
                        onClick={() => handleTemplateSelect(template)}
                        className="border border-gray-200 rounded-lg p-4 hover:border-scex-cyan hover:shadow-md cursor-pointer transition-all"
                      >
                      <div className="flex justify-between items-start mb-3">
                        <h4 className="font-semibold text-gray-900">{template.name}</h4>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          template.complexity === 'simple' ? 'bg-green-100 text-green-800' :
                          template.complexity === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {template.complexity}
                        </span>
                      </div>
                      
                      <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                        {template.description}
                      </p>
                      
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center space-x-3">
                          <span>{template.tasks.length} tasks</span>
                          <span>{template.stakeholders.length} roles</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <span>★</span>
                          <span>{template.rating.toFixed(1)}</span>
                          <span>({template.usageCount})</span>
                        </div>
                      </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'details' && (
            <div>
              <div className="mb-6">
                <button
                  onClick={() => setStep('template')}
                  className="flex items-center text-scex-cyan hover:text-scex-cyan-hover"
                  disabled={isCreating}
                >
                  <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back to templates
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Project Details</h3>
                  
                  <div className="space-y-4">
                    {/* Project Name */}
                    <div>
                      <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 mb-2">
                        Project Name *
                      </label>
                      <input
                        id="projectName"
                        type="text"
                        value={projectName}
                        onChange={(e) => {
                          setProjectName(e.target.value)
                          // Clear name-related errors
                          if (formErrors.projectName) {
                            setFormErrors(prev => ({ ...prev, projectName: undefined }))
                          }
                        }}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan text-black ${
                          formErrors.projectName ? 'border-red-300 bg-red-50' : 'border-gray-300'
                        }`}
                        placeholder="Enter project name..."
                        disabled={isCreating}
                        maxLength={200}
                      />
                      {formErrors.projectName && (
                        <p className="mt-1 text-sm text-red-600 flex items-center">
                          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                          {formErrors.projectName}
                        </p>
                      )}
                    </div>

                    {/* Organization */}
                    <div>
                      <label htmlFor="organizationSelect" className="block text-sm font-medium text-gray-700 mb-2">
                        Organization
                      </label>
                      <OrganizationSelector
                        value={selectedOrganization}
                        onChange={(orgId) => {
                          setSelectedOrganization(orgId)
                          // Clear organization-related errors
                          if (formErrors.organization) {
                            setFormErrors(prev => ({ ...prev, organization: undefined }))
                          }
                          setOrganizationError(null)
                        }}
                        onError={handleOrganizationError}
                        placeholder="Select or create an organization"
                        disabled={isCreating}
                        includeEmpty={true}
                        emptyLabel="No organization"
                        className={formErrors.organization ? 'border-red-300' : ''}
                        searchable={false}
                        allowCreate={true}
                        maxSearchResults={10}
                      />
                      {formErrors.organization && (
                        <p className="mt-1 text-sm text-red-600 flex items-center">
                          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                          {formErrors.organization}
                        </p>
                      )}
                      {organizationError && (
                        <p className="mt-1 text-sm text-orange-600 flex items-center">
                          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                          {organizationError}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        Choose the client organization for this project (optional)
                      </p>
                    </div>

                    {/* Project Description */}
                    <div>
                      <label htmlFor="projectDescription" className="block text-sm font-medium text-gray-700 mb-2">
                        Description (Optional)
                      </label>
                      <textarea
                        id="projectDescription"
                        value={projectDescription}
                        onChange={(e) => setProjectDescription(e.target.value)}
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan text-black"
                        placeholder="Describe your project..."
                        disabled={isCreating}
                        maxLength={2000}
                      />
                      <div className="mt-1 flex justify-between">
                        <p className="text-xs text-gray-500">Provide a brief description of your project goals</p>
                        <p className="text-xs text-gray-400">{projectDescription.length}/2000</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  {selectedTemplate ? (
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Template Preview</h3>
                      
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-gray-900">{selectedTemplate.name}</h4>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            selectedTemplate.complexity === 'simple' ? 'bg-green-100 text-green-800' :
                            selectedTemplate.complexity === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {selectedTemplate.complexity}
                          </span>
                        </div>
                        
                        <p className="text-sm text-gray-600 mb-4">{selectedTemplate.description}</p>
                        
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="bg-white rounded p-3">
                            <div className="font-medium text-gray-900 mb-2">Tasks</div>
                            <div className="text-2xl font-bold text-scex-cyan mb-1">{selectedTemplate.tasks.length}</div>
                            <div className="text-xs text-gray-500">Activities to complete</div>
                          </div>
                          
                          <div className="bg-white rounded p-3">
                            <div className="font-medium text-gray-900 mb-2">Stakeholders</div>
                            <div className="text-2xl font-bold text-scex-purple mb-1">{selectedTemplate.stakeholders.length}</div>
                            <div className="text-xs text-gray-500">Roles involved</div>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <div className="flex items-center justify-between text-xs text-gray-500">
                            <span>★ {selectedTemplate.rating.toFixed(1)} rating</span>
                            <span>{selectedTemplate.usageCount} times used</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">Blank Project</h3>
                      
                      <div className="bg-gray-50 rounded-lg p-4">
                        <div className="text-center py-6">
                          <div className="text-4xl text-scex-cyan mb-3">📋</div>
                          <h4 className="font-medium text-gray-900 mb-2">Start Fresh</h4>
                          <p className="text-sm text-gray-600 mb-4">
                            You&apos;ll create an empty project where you can add your own tasks, stakeholders, and RACI assignments.
                          </p>
                          
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div className="bg-white rounded p-3">
                              <div className="font-medium text-gray-900 mb-2">Tasks</div>
                              <div className="text-2xl font-bold text-scex-cyan mb-1">0</div>
                              <div className="text-xs text-gray-500">Add as needed</div>
                            </div>
                            
                            <div className="bg-white rounded p-3">
                              <div className="font-medium text-gray-900 mb-2">Stakeholders</div>
                              <div className="text-2xl font-bold text-scex-purple mb-1">0</div>
                              <div className="text-xs text-gray-500">Define your team</div>
                            </div>
                          </div>
                          
                          <div className="mt-4 pt-4 border-t border-gray-200">
                            <span className="text-xs text-gray-500">Complete flexibility to build your matrix</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* General error for details step */}
              {(formErrors.general || formErrors.projectName || formErrors.organization) && (
                <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-start">
                    <svg className="w-5 h-5 text-red-500 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-red-800 mb-1">Please correct the following:</h4>
                      <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
                        {formErrors.projectName && <li>{formErrors.projectName}</li>}
                        {formErrors.organization && <li>{formErrors.organization}</li>}
                        {formErrors.general && <li>{formErrors.general}</li>}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-4 mt-8 pt-6 border-t border-gray-200">
                <button
                  onClick={handleClose}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateProject}
                  disabled={!projectName.trim() || isCreating || !!organizationError}
                  className="px-6 py-2 bg-scex-cyan text-white rounded-lg hover:bg-scex-cyan-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  title={
                    !projectName.trim()
                      ? 'Please enter a project name'
                      : organizationError
                      ? 'Organization service unavailable'
                      : isCreating
                      ? 'Creating project...'
                      : 'Create project'
                  }
                >
                  {isCreating && (
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  {isCreating ? 'Creating Project...' : 'Create Project'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Main component with error boundary
export default function ProjectCreator(props: ProjectCreatorProps) {
  return (
    <ErrorBoundary
      onError={(error, errorInfo) => {
        console.error('ProjectCreator error:', error, errorInfo)
        props.onError?.(error)
      }}
      fallback={
        <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Project Creator Unavailable</h3>
              <p className="text-sm text-gray-600 mb-4">
                There was an error loading the project creation interface. Please refresh the page and try again.
              </p>
              <button
                onClick={props.onClose}
                className="w-full px-4 py-2 bg-scex-cyan text-white rounded-lg hover:bg-scex-cyan-hover transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      }
    >
      <ProjectCreatorCore {...props} />
    </ErrorBoundary>
  )
}