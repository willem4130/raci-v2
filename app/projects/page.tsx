'use client'

import Link from 'next/link'
import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'
import ProjectCreator from '@/components/projects/project-creator'

export default function ProjectsPage() {
  const [showCreator, setShowCreator] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{show: boolean, project: any | null}>({
    show: false,
    project: null
  })
  
  // Fetch real projects data (exclude archived projects)
  const { data: projectsResponse, isLoading, refetch } = trpc.project.list.useQuery({
    page: 1,
    limit: 20,
    status: ['planning', 'active', 'completed', 'on_hold'], // Exclude 'archived' status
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

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading projects...</span>
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <div key={project.id} className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-shadow">
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-semibold text-gray-900">{project.name}</h3>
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