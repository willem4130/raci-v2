'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { trpc } from '@/lib/trpc/client'
import RaciMatrix from '@/components/matrix/raci-matrix'
import StakeholderManager from '@/components/stakeholders/stakeholder-manager'
import TaskManager from '@/components/tasks/task-manager'
import { CSVExportButton } from '@/components/export/csv-export-button'
import { ExcelExportButton } from '@/components/export/excel-export-button'
import { PDFExportButton } from '@/components/export/pdf-export-button'

export default function ProjectDetailPage() {
  const params = useParams()
  const projectId = params.id as string
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [activeTab, setActiveTab] = useState<'matrix' | 'stakeholders' | 'tasks'>('matrix')

  // Fetch project data
  const { data: project, isLoading, error } = trpc.project.get.useQuery({ 
    id: projectId 
  })

  // Fetch matrix data for this project
  const { data: tasks, refetch: refetchTasks } = trpc.task.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 100,
  }, {
    refetchOnWindowFocus: true,
    staleTime: 0,
    cacheTime: 5 * 60 * 1000, // 5 minutes
  })

  const { data: stakeholders, refetch: refetchStakeholders } = trpc.stakeholder.list.useQuery({
    projectId,
    page: 1,
    limit: 100,
  }, {
    refetchOnWindowFocus: true,
    staleTime: 0,
    cacheTime: 5 * 60 * 1000, // 5 minutes
  })

  const { data: assignments, refetch: refetchAssignments } = trpc.assignment.list.useQuery({
    matrixId: projectId,
    page: 1,
    limit: 1000,
  }, {
    refetchOnWindowFocus: true,
    staleTime: 0,
    cacheTime: 5 * 60 * 1000, // 5 minutes
  })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-scex-gradient-light p-8">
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
      <div className="min-h-screen bg-scex-gradient-light p-8">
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
    <div className="min-h-screen bg-scex-gradient-light px-2 py-4 md:px-4 md:py-6">
      <div className="max-w-full mx-auto">
        <div className="flex justify-between items-center mb-4 md:mb-6">
          <div>
            <div className="bg-scex-gradient bg-clip-text text-transparent">
              <h1 className="text-4xl font-bold">{project.project.name}</h1>
            </div>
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
            
            {/* Export Menu */}
            <div className="relative">
              <button 
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="px-6 py-2 bg-scex-gradient text-white rounded-lg hover:opacity-90 transition-all shadow-lg hover:shadow-xl flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export Matrix
                <svg className={`w-4 h-4 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              
              {/* Export Dropdown */}
              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border border-gray-200 z-10">
                  <div className="p-4 space-y-3">
                    <div className="text-sm font-medium text-gray-900 mb-3">Export Options</div>
                    
                    {/* CSV Export */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-gray-700">CSV Format</div>
                        <div className="text-xs text-gray-500">Spreadsheet data</div>
                      </div>
                      <CSVExportButton
                        exportType="matrix"
                        projectId={projectId}
                        size="sm"
                        variant="outline"
                        onExportComplete={(fileName) => {
                          console.log('CSV export completed:', fileName)
                          setShowExportMenu(false)
                        }}
                        onExportError={(error) => {
                          console.error('CSV export failed:', error)
                        }}
                      />
                    </div>
                    
                    {/* Excel Export */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-gray-700">Excel Format</div>
                        <div className="text-xs text-gray-500">Formatted with colors</div>
                      </div>
                      <ExcelExportButton
                        projectId={projectId}
                        projectName={project?.project?.name}
                        size="sm"
                        variant="outline"
                        onExportComplete={(fileName) => {
                          console.log('Excel export completed:', fileName)
                          setShowExportMenu(false)
                        }}
                        onExportError={(error) => {
                          console.error('Excel export failed:', error)
                        }}
                      />
                    </div>
                    
                    {/* PDF Export */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-gray-700">PDF Format</div>
                        <div className="text-xs text-gray-500">Report ready</div>
                      </div>
                      <PDFExportButton
                        projectId={projectId}
                        projectName={project?.project?.name}
                        size="sm"
                        variant="outline"
                        onExportComplete={(fileName) => {
                          console.log('PDF export completed:', fileName)
                          setShowExportMenu(false)
                        }}
                        onExportError={(error) => {
                          console.error('PDF export failed:', error)
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 mb-4 md:mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-4 md:space-x-8 px-3 md:px-6" aria-label="Tabs">
              <button
                onClick={() => setActiveTab('matrix')}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'matrix'
                    ? 'border-scex-cyan text-scex-cyan'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                🎯 RACI Matrix
              </button>
              <button
                onClick={() => setActiveTab('stakeholders')}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'stakeholders'
                    ? 'border-scex-cyan text-scex-cyan'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                👥 Stakeholders ({stakeholders?.items?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('tasks')}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'tasks'
                    ? 'border-scex-cyan text-scex-cyan'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                📋 Tasks ({tasks?.items?.length || 0})
              </button>
            </nav>
          </div>
          
          {/* Tab Content */}
          <div className="p-3 md:p-6">
            {activeTab === 'matrix' && (
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">RACI Matrix</h2>
                <RaciMatrix 
                  projectId={projectId}
                  tasks={[...(tasks?.items || [])] as any}
                  stakeholders={[...(stakeholders?.items || [])] as any}
                  assignments={[...(assignments?.items || [])] as any}
                />
              </div>
            )}
            
            {activeTab === 'stakeholders' && (
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">Manage Stakeholders</h2>
                <StakeholderManager projectId={projectId} />
              </div>
            )}
            
            {activeTab === 'tasks' && (
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">Manage Tasks</h2>
                <TaskManager projectId={projectId} />
              </div>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 md:gap-6">
          {/* Summary Cards */}
          <div className="lg:col-span-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-4 md:mb-6">
              {/* Matrix Health Card */}
              <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Matrix Health</h3>
                    <div className="flex items-center mt-2">
                      <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                      <span className="text-sm text-gray-600">Healthy</span>
                    </div>
                  </div>
                  <div className="text-3xl">🎯</div>
                </div>
              </div>
              
              {/* Stakeholders Card */}
              <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Stakeholders</h3>
                    <p className="text-2xl font-bold text-scex-cyan mt-1">{stakeholders?.items?.length || 0}</p>
                  </div>
                  <div className="text-3xl">👥</div>
                </div>
              </div>
              
              {/* Tasks Card */}
              <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Tasks</h3>
                    <p className="text-2xl font-bold text-scex-cyan mt-1">{tasks?.items?.length || 0}</p>
                  </div>
                  <div className="text-3xl">📋</div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar with tools */}
          <div className="space-y-3 md:space-y-4">
            {/* Stakeholders */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  👥 Stakeholders
                  <span className="px-2 py-1 bg-blue-100 text-blue-600 text-xs rounded-full">{stakeholders?.items?.length || 0}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('stakeholders')}
                  className="px-3 py-1 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 transition-colors"
                >
                  + Add
                </button>
              </div>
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
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  📋 Tasks & Deliverables
                  <span className="px-2 py-1 bg-green-100 text-green-600 text-xs rounded-full">{tasks?.items?.length || 0}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('tasks')}
                  className="px-3 py-1 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 transition-colors"
                >
                  + Add
                </button>
              </div>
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
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  📊 Load Template
                </button>
                
                {/* Excel Export */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">📤 Export to Excel</span>
                  <ExcelExportButton
                    projectId={projectId}
                    projectName={project?.project?.name}
                    size="sm"
                    variant="outline"
                    className="ml-2"
                  />
                </div>
                
                {/* PDF Export */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">📄 Export to PDF</span>
                  <PDFExportButton
                    projectId={projectId}
                    projectName={project?.project?.name}
                    size="sm"
                    variant="outline"
                    className="ml-2"
                  />
                </div>
                
                {/* CSV Export */}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">📊 Export to CSV</span>
                  <CSVExportButton
                    exportType="matrix"
                    projectId={projectId}
                    size="sm"
                    variant="outline"
                    className="ml-2"
                  />
                </div>
                
                <button 
                  className="w-full px-4 py-2 text-left text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-sm"
                  disabled
                >
                  💬 Add Comments
                </button>
              </div>
            </div>

            {/* System Status */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-3 md:p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">🚧 Development Status</h3>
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