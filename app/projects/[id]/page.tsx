'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'

export default function ProjectDetailPage() {
  const params = useParams()
  const projectId = params.id as string

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Demo Project</h1>
            <p className="text-gray-600 mt-2">Project ID: {projectId}</p>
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
              
              {/* Placeholder for matrix grid */}
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center">
                <div className="text-6xl text-gray-300 mb-4">🎯</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">Interactive RACI Grid Coming Soon</h3>
                <p className="text-gray-600 mb-6">
                  The interactive matrix grid will allow you to assign R, A, C, I roles to stakeholders for each task.
                </p>
                <div className="text-sm text-gray-500">
                  Backend API ready • Task ID: 10 in development queue
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar with tools */}
          <div className="space-y-6">
            {/* Stakeholders */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                👥 Stakeholders
                <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">0</span>
              </h3>
              <div className="text-center py-8">
                <div className="text-gray-400 mb-2">No stakeholders yet</div>
                <button 
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                  disabled
                >
                  Add Stakeholder
                </button>
              </div>
              <div className="mt-4 text-xs text-gray-500">
                Task ID: 11 - Stakeholder CRUD interface
              </div>
            </div>

            {/* Tasks */}
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                📋 Tasks & Deliverables
                <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">0</span>
              </h3>
              <div className="text-center py-8">
                <div className="text-gray-400 mb-2">No tasks defined</div>
                <button 
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                  disabled
                >
                  Add Task
                </button>
              </div>
              <div className="mt-4 text-xs text-gray-500">
                Task ID: 12 - Task management interface
              </div>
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

            {/* API Status */}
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
                  <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                  <span>Frontend Components</span>
                </div>
              </div>
              <Link 
                href="/api/trpc/health"
                target="_blank"
                className="mt-4 block px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors text-center text-sm"
              >
                Check API Health →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}