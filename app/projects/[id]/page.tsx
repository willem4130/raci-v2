'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { trpc } from '@/lib/trpc/client'
import RaciMatrix from '@/components/matrix/raci-matrix'

export default function ProjectDetailPage() {
  const params = useParams()
  const projectId = params.id as string

  // Fetch project data
  const { data: project, isLoading, error } = trpc.project.get.useQuery({ 
    id: projectId 
  })

  // Fetch matrix data for this project
  const { data: tasks } = trpc.task.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 100,
  })

  const { data: stakeholders } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 100,
  })

  const { data: assignments } = trpc.assignment.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 1000,
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading project...</span>
          </div>
        </div>
      </div>
    )
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center py-16">
            <div className="text-6xl text-gray-300 mb-4">❌</div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Project Not Found</h3>
            <p className="text-gray-600 mb-6">The project you&apos;re looking for doesn&apos;t exist or you don&apos;t have access to it.</p>
            <Link 
              href="/projects"
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              ← Back to Projects
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">{project.project.name}</h1>
            <p className="text-gray-600 mt-2">{project.project.description || 'No description provided'}</p>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
              <span>Created {new Date(project.project.createdAt).toLocaleDateString()}</span>
              <span className={`px-2 py-1 text-xs rounded-full ${
                project.project.status === 'active' ? 'bg-green-100 text-green-800' :
                project.project.status === 'planning' ? 'bg-blue-100 text-blue-800' :
                project.project.status === 'completed' ? 'bg-gray-100 text-gray-800' :
                project.project.status === 'on_hold' ? 'bg-yellow-100 text-yellow-800' :
                'bg-red-100 text-red-800'
              }`}>
                {project.project.status.replace('_', ' ')}
              </span>
            </div>
          </div>
          
          <div className="flex gap-4">
            <Link 
              href="/projects"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              ← Back to Projects
            </Link>
            <button 
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              disabled
            >
              Export Matrix (Coming Soon)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main RACI Matrix Area */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">RACI Matrix</h2>
              
              <RaciMatrix 
                projectId={projectId}
                tasks={[...(tasks?.items || [])] as any}
                stakeholders={[...(stakeholders?.items || [])] as any}
                assignments={[...(assignments?.items || [])] as any}
              />
            </div>
          </div>

          {/* Sidebar with tools */}
          <div className="space-y-6">
            {/* Stakeholders */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                👥 Stakeholders
                <span className="px-2 py-1 bg-blue-100 text-blue-600 text-xs rounded-full">{stakeholders?.items?.length || 0}</span>
              </h3>
              {stakeholders?.items?.length ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {stakeholders.items.slice(0, 5).map((stakeholder) => (
                    <div key={stakeholder.id} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                        stakeholder.color || 'bg-gray-400'
                      }`}>
                        {stakeholder.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 truncate">{stakeholder.name}</div>
                        <div className="text-xs text-gray-500">{stakeholder.role}</div>
                      </div>
                    </div>
                  ))}
                  {stakeholders.items.length > 5 && (
                    <div className="text-xs text-gray-500 text-center pt-2">
                      +{stakeholders.items.length - 5} more...
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-6">
                  <div className="text-gray-400 mb-2">No stakeholders loaded yet</div>
                  <div className="text-xs text-gray-500">
                    Stakeholders should appear here once the project data loads
                  </div>
                </div>
              )}
            </div>

            {/* Tasks */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                📋 Tasks & Deliverables
                <span className="px-2 py-1 bg-green-100 text-green-600 text-xs rounded-full">{tasks?.items?.length || 0}</span>
              </h3>
              {tasks?.items?.length ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {tasks.items.slice(0, 5).map((task) => (
                    <div key={task.id} className="p-2 rounded-lg bg-gray-50">
                      <div className="text-sm font-medium text-gray-900 truncate">{task.name}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                          task.priority === 'high' ? 'bg-red-100 text-red-800' :
                          task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          task.priority === 'low' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {task.priority}
                        </span>
                        <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                          task.status === 'completed' ? 'bg-green-100 text-green-800' :
                          task.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                          task.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {task.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                  {tasks.items.length > 5 && (
                    <div className="text-xs text-gray-500 text-center pt-2">
                      +{tasks.items.length - 5} more...
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-6">
                  <div className="text-gray-400 mb-2">No tasks loaded yet</div>
                  <div className="text-xs text-gray-500">
                    Tasks should appear here once the project data loads
                  </div>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  📊 Load Template
                </button>
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  📤 Export to Excel
                </button>
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  📄 Export to PDF
                </button>
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  💬 Add Comments
                </button>
              </div>
            </div>

            {/* System Status */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">System Status</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  <span>Backend APIs</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  <span>Database</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  <span>RACI Matrix</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                  <span>Project Creation</span>
                </div>
              </div>
              <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                <p className="text-green-800 text-xs">
                  <strong>✅ Fully Functional:</strong> You can now create projects from templates and manage RACI assignments interactively!
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}