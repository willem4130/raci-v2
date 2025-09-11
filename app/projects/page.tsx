'use client'

import Link from 'next/link'
import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'
import ProjectCreator from '@/components/projects/project-creator'

export default function ProjectsPage() {
  const [showCreator, setShowCreator] = useState(false)
  
  // Fetch real projects data
  const { data: projectsResponse, isLoading, refetch } = trpc.project.list.useQuery({
    page: 1,
    limit: 20,
  })

  const projects = projectsResponse?.projects || []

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
                      className="px-4 py-2 border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors text-sm"
                      disabled
                    >
                      Settings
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
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span>Backend APIs - Complete</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span>Project Creation from Templates - Complete</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-yellow-500 rounded-full"></span>
              <span>RACI Matrix Grid - In Progress</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
              <span>Matrix Editing Interface - Coming Next</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
              <span>Export Functionality - Planned</span>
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
      </div>
    </div>
  )
}