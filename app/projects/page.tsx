'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { trpc } from '@/lib/trpc/client'
import ProjectCreator from '@/components/projects/project-creator'

export default function ProjectsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [showCreator, setShowCreator] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, project: any | null}>({
    show: false,
    project: null
  })

  // Filter state
  const [filters, setFilters] = useState({
    organizationId: searchParams.get('organizationId') || '',
    search: searchParams.get('search') || '',
    status: searchParams.get('status') || '',
  })

  // Organization dropdown state
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false)

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams()
    if (filters.organizationId) params.set('organizationId', filters.organizationId)
    if (filters.search) params.set('search', filters.search)
    if (filters.status) params.set('status', filters.status)

    const newUrl = params.toString() ? `?${params.toString()}` : '/projects'
    router.replace(newUrl, { scroll: false })
  }, [filters, router])

  // Fetch organizations with project counts for the dropdown
  const { data: organizationsData, isLoading: isLoadingOrgs } = trpc.organization.list.useQuery({
    limit: 100,
  })

  // Fetch real projects data with filters
  const { data: projectsResponse, isLoading, refetch } = trpc.project.list.useQuery({
    page: 1,
    limit: 50,
    status: filters.status ? [filters.status] : ['planning', 'active', 'completed', 'on_hold'], // Apply status filter or exclude archived
    organizationId: filters.organizationId || undefined,
    search: filters.search || undefined,
  })

  // Delete project mutation
  const deleteProject = trpc.project.delete.useMutation({
    onSuccess: () => {
      refetch() // Refresh the projects list
      setDeleteConfirm({ show: false, project: null })
    },
    onError: (error) => {
      console.error('Failed to delete project:', error)
      alert('Failed to delete project. Please try again.')
    }
  })

  const projects = projectsResponse?.projects || []

  // Calculate project counts per organization
  const organizationCounts = projects.reduce((acc, project) => {
    if (project.organization) {
      acc[project.organization.id] = (acc[project.organization.id] || 0) + 1
    }
    return acc
  }, {} as Record<string, number>)

  // Get organizations with counts
  const organizationsWithCounts = (organizationsData?.organizations || []).map(org => ({
    ...org,
    projectCount: organizationCounts[org.id] || 0
  }))

  const handleDeleteClick = (project: any) => {
    setDeleteConfirm({ show: true, project })
  }

  const handleDeleteConfirm = () => {
    if (deleteConfirm.project) {
      deleteProject.mutate({ 
        id: deleteConfirm.project.id,
        force: false // Use soft delete by default
      })
    }
  }

  const handleDeleteCancel = () => {
    setDeleteConfirm({ show: false, project: null })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Projects</h1>
            <p className="text-gray-600 mt-2">Manage your RACI matrix projects</p>
          </div>
          
          <div className="flex gap-4">
            <Link
              href="/"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              ← Back Home
            </Link>
            <Link
              href="/organizations"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              🏢 Organizations
            </Link>
            <Link
              href="/projects/archive"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              📁 Archive
            </Link>
            <button
              onClick={() => setShowCreator(true)}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              + New Project
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search Projects
              </label>
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                placeholder="Search by project name..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
              />
            </div>

            <div className="min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Organization
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsOrgDropdownOpen(!isOrgDropdownOpen)}
                  className="w-full px-3 py-2 text-left border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white hover:border-gray-400 text-black"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-black">
                      {filters.organizationId
                        ? organizationsWithCounts.find(org => org.id === filters.organizationId)?.name || 'Unknown Organization'
                        : 'All organizations'
                      }
                    </span>
                    <svg
                      className={`w-5 h-5 text-gray-400 transform transition-transform ${
                        isOrgDropdownOpen ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {isOrgDropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {/* All organizations option */}
                    <button
                      type="button"
                      onClick={() => {
                        setFilters(prev => ({ ...prev, organizationId: '' }))
                        setIsOrgDropdownOpen(false)
                      }}
                      className={`w-full px-3 py-2 text-left text-black hover:bg-gray-50 transition-colors ${
                        !filters.organizationId ? 'bg-blue-50 text-blue-600 font-medium' : ''
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span>All organizations</span>
                        <span className="text-gray-500 text-sm">({projects.length})</span>
                      </div>
                    </button>

                    {/* Individual organization options */}
                    {organizationsWithCounts.map((org) => (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => {
                          setFilters(prev => ({ ...prev, organizationId: org.id }))
                          setIsOrgDropdownOpen(false)
                        }}
                        className={`w-full px-3 py-2 text-left text-black hover:bg-gray-50 transition-colors ${
                          filters.organizationId === org.id ? 'bg-blue-50 text-blue-600 font-medium' : ''
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span>{org.name}</span>
                          <span className="text-gray-500 text-sm">({org.projectCount})</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Click outside to close */}
                {isOrgDropdownOpen && (
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsOrgDropdownOpen(false)}
                  />
                )}
              </div>
            </div>

            <div className="min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
              >
                <option value="">All statuses</option>
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>

            {(filters.organizationId || filters.search || filters.status) && (
              <div className="flex items-end">
                <button
                  onClick={() => setFilters({ organizationId: '', search: '', status: '' })}
                  className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </div>

          {/* Filter summary */}
          {(filters.organizationId || filters.search || filters.status) && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="flex flex-wrap gap-2 text-sm text-gray-600">
                <span>Filtering by:</span>
                {filters.search && (
                  <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded">
                    Search: "{filters.search}"
                  </span>
                )}
                {filters.organizationId && (
                  <span className="px-2 py-1 bg-green-100 text-green-800 rounded">
                    Organization
                  </span>
                )}
                {filters.status && (
                  <span className="px-2 py-1 bg-purple-100 text-purple-800 rounded">
                    Status: {filters.status.replace('_', ' ')}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Results count */}
        {!isLoading && (
          <div className="mb-4 text-sm text-gray-600">
            {projects.length === 0 ? (
              <span>No projects found</span>
            ) : (
              <span>
                Showing {projects.length} project{projects.length !== 1 ? 's' : ''}
                {(filters.organizationId || filters.search || filters.status) && ' (filtered)'}
              </span>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">
              {(filters.organizationId || filters.search || filters.status) ? 'Filtering projects...' : 'Loading projects...'}
            </span>
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <div key={project.id} className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-shadow">
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-gray-900">{project.name}</h3>
                      {project.organization && (
                        <p className="text-sm font-medium text-black mt-1">
                          {project.organization.name}
                        </p>
                      )}
                    </div>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      project.status === 'active' ? 'bg-green-100 text-green-800' :
                      project.status === 'planning' ? 'bg-blue-100 text-blue-800' :
                      project.status === 'completed' ? 'bg-gray-100 text-gray-800' :
                      project.status === 'on_hold' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {project.status.replace('_', ' ')}
                    </span>
                  </div>
                  
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {project.description || 'No description provided'}
                  </p>
                  
                  <p className="text-xs text-gray-400 mb-6">
                    Created {new Date(project.createdAt).toLocaleDateString()}
                  </p>
                  
                  <div className="flex gap-2">
                    <Link 
                      href={`/projects/${project.id}`}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white text-center rounded-lg hover:bg-blue-700 transition-colors text-sm"
                    >
                      Open Project
                    </Link>
                    <button 
                      onClick={() => handleDeleteClick(project)}
                      className="px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            {(filters.organizationId || filters.search || filters.status) ? (
              // Filtered but no results
              <div>
                <div className="text-6xl text-gray-300 mb-4">🔍</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Projects Match Your Filters</h3>
                <p className="text-gray-600 mb-6">
                  Try adjusting your search criteria or clear filters to see all projects
                </p>
                <div className="flex gap-4 justify-center">
                  <button
                    onClick={() => setFilters({ organizationId: '', search: '', status: '' })}
                    className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Clear All Filters
                  </button>
                  <button
                    onClick={() => setShowCreator(true)}
                    className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Create New Project
                  </button>
                </div>
              </div>
            ) : (
              // No projects at all
              <div>
                <div className="text-6xl text-gray-300 mb-4">📊</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Projects Yet</h3>
                <p className="text-gray-600 mb-6">Create your first RACI matrix project to get started</p>
                <button
                  onClick={() => setShowCreator(true)}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Create Your First Project
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-12 p-6 bg-white rounded-lg shadow-lg border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">🚧 Development Status</h2>
          <div className="space-y-2 text-sm !text-black">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span className="!text-black">Backend APIs - Complete</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span className="!text-black">Project Creation from Templates - Complete</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-yellow-500 rounded-full"></span>
              <span className="!text-black">RACI Matrix Grid - In Progress</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
              <span className="!text-black">Matrix Editing Interface - Coming Next</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
              <span className="!text-black">Export Functionality - Planned</span>
            </div>
          </div>
          
          <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
            <p className="text-green-800 text-sm">
              <strong>Ready to Use:</strong> You can now create new projects from templates! 
              Click the &quot;New Project&quot; button above to get started with pre-built RACI matrices.
            </p>
          </div>
        </div>

        {/* Project Creator Modal */}
        <ProjectCreator 
          isOpen={showCreator} 
          onClose={() => {
            setShowCreator(false)
            refetch() // Refresh projects list when modal closes
          }} 
        />

        {/* Delete Confirmation Modal */}
        {deleteConfirm.show && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Delete Project</h3>
                  <p className="text-sm text-gray-500">This action cannot be undone</p>
                </div>
              </div>
              
              <p className="text-gray-700 mb-6">
                Are you sure you want to delete "<span className="font-semibold">{deleteConfirm.project?.name}</span>"? 
                This will permanently remove the project and all its associated data.
              </p>
              
              <div className="flex gap-3 justify-end">
                <button
                  onClick={handleDeleteCancel}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  disabled={deleteProject.isPending}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deleteProject.isPending ? 'Deleting...' : 'Delete Project'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}