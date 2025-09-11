'use client'

import Link from 'next/link'
import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'

export default function ProjectsArchivePage() {
  const [restoreConfirm, setRestoreConfirm] = useState<{show: boolean, project: any | null}>({
    show: false,
    project: null
  })
  
  // Fetch archived projects data
  const { data: projectsResponse, isLoading, refetch } = trpc.project.list.useQuery({
    page: 1,
    limit: 50, // Show more archived projects
    status: ['archived'], // Only show archived projects
  })

  // Update project mutation to restore from archive
  const updateProject = trpc.project.update.useMutation({
    onSuccess: () => {
      refetch() // Refresh the projects list
      setRestoreConfirm({ show: false, project: null })
    },
    onError: (error) => {
      console.error('Failed to restore project:', error)
      alert('Failed to restore project. Please try again.')
    }
  })

  const projects = projectsResponse?.projects || []

  const handleRestoreClick = (project: any) => {
    setRestoreConfirm({ show: true, project })
  }

  const handleRestoreConfirm = () => {
    if (restoreConfirm.project) {
      updateProject.mutate({ 
        id: restoreConfirm.project.id,
        status: 'planning' // Restore to planning status
      })
    }
  }

  const handleRestoreCancel = () => {
    setRestoreConfirm({ show: false, project: null })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Project Archive</h1>
            <p className="text-gray-600 mt-2">Manage your archived RACI matrix projects</p>
          </div>
          
          <div className="flex gap-4">
            <Link 
              href="/projects"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              ← Back to Projects
            </Link>
            <Link 
              href="/"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              🏠 Home
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-600"></div>
            <span className="ml-2 text-gray-600">Loading archived projects...</span>
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <div key={project.id} className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-shadow opacity-75">
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-xl font-semibold text-gray-900">{project.name}</h3>
                    <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">
                      archived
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
                      className="flex-1 px-4 py-2 bg-gray-600 text-white text-center rounded-lg hover:bg-gray-700 transition-colors text-sm"
                    >
                      View Project
                    </Link>
                    <button 
                      onClick={() => handleRestoreClick(project)}
                      className="px-4 py-2 border border-green-300 text-green-600 rounded-lg hover:bg-green-50 transition-colors text-sm"
                    >
                      Restore
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="text-6xl text-gray-300 mb-4">📁</div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Archived Projects</h3>
            <p className="text-gray-600 mb-6">No projects have been archived yet</p>
            <Link 
              href="/projects"
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Projects
            </Link>
          </div>
        )}

        {/* Restore Confirmation Modal */}
        {restoreConfirm.show && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Restore Project</h3>
                  <p className="text-sm text-gray-500">Move project back to active projects</p>
                </div>
              </div>
              
              <p className="text-gray-700 mb-6">
                Are you sure you want to restore "<span className="font-semibold">{restoreConfirm.project?.name}</span>"? 
                This will move the project back to your active projects list.
              </p>
              
              <div className="flex gap-3 justify-end">
                <button
                  onClick={handleRestoreCancel}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRestoreConfirm}
                  disabled={updateProject.isLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updateProject.isLoading ? 'Restoring...' : 'Restore Project'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}