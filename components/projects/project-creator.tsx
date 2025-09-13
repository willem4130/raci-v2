'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { trpc } from '@/lib/trpc/client'
import type { RaciTemplate } from '@/types/templates'

interface ProjectCreatorProps {
  isOpen: boolean
  onClose: () => void
}

export default function ProjectCreator({ isOpen, onClose }: ProjectCreatorProps) {
  const router = useRouter()
  const [step, setStep] = useState<'template' | 'details'>('template')
  const [selectedTemplate, setSelectedTemplate] = useState<RaciTemplate | null>(null)
  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  // Fetch templates
  const { data: templatesResponse, isLoading: templatesLoading } = trpc.templates.getTemplateGallery.useQuery({
    page: 1,
    limit: 20,
    sortBy: 'usageCount',
    sortOrder: 'desc'
  })

  const createProjectMutation = trpc.project.createFromTemplate.useMutation({
    onSuccess: (result) => {
      setIsCreating(false)
      onClose()
      router.push(`/projects/${result.project.id}`)
      router.refresh()
    },
    onError: (error) => {
      setIsCreating(false)
      console.error('Failed to create project:', error)
    }
  })

  const createBlankProjectMutation = trpc.project.createBlank.useMutation({
    onSuccess: (result) => {
      setIsCreating(false)
      onClose()
      router.push(`/projects/${result.project.id}`)
      router.refresh()
    },
    onError: (error) => {
      setIsCreating(false)
      console.error('Failed to create blank project:', error)
    }
  })

  const handleTemplateSelect = (template: RaciTemplate | null) => {
    setSelectedTemplate(template)
    if (template) {
      setProjectName(`${template.name} Project`)
    } else {
      setProjectName('')
    }
    setStep('details')
  }

  const handleCreateProject = () => {
    if (!projectName.trim()) return

    setIsCreating(true)
    
    if (selectedTemplate) {
      // Create from template
      createProjectMutation.mutate({
        templateId: selectedTemplate.id,
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
      })
    } else {
      // Create blank project
      createBlankProjectMutation.mutate({
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
      })
    }
  }

  const resetForm = () => {
    setStep('template')
    setSelectedTemplate(null)
    setProjectName('')
    setProjectDescription('')
    setIsCreating(false)
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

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
              
              {templatesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600">Loading templates...</span>
                </div>
              ) : !templatesResponse?.templates?.length ? (
                <div className="text-center py-12">
                  <div className="text-4xl text-gray-300 mb-4">📋</div>
                  <p className="text-gray-600">No templates available</p>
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
                    <div>
                      <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 mb-2">
                        Project Name *
                      </label>
                      <input
                        id="projectName"
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan text-gray-900"
                        placeholder="Enter project name..."
                        disabled={isCreating}
                      />
                    </div>

                    <div>
                      <label htmlFor="projectDescription" className="block text-sm font-medium text-gray-700 mb-2">
                        Description (Optional)
                      </label>
                      <textarea
                        id="projectDescription"
                        value={projectDescription}
                        onChange={(e) => setProjectDescription(e.target.value)}
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan text-gray-900"
                        placeholder="Describe your project..."
                        disabled={isCreating}
                      />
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

              <div className="flex justify-end space-x-4 mt-8 pt-6 border-t border-gray-200">
                <button
                  onClick={handleClose}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateProject}
                  disabled={!projectName.trim() || isCreating}
                  className="px-6 py-2 bg-scex-cyan text-white rounded-lg hover:bg-scex-cyan-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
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