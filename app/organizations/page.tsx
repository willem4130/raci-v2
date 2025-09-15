'use client'

import Link from 'next/link'
import OrganizationManager from '@/components/organizations/organization-manager'

export default function OrganizationsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">Organizations</h1>
            <p className="text-gray-600 mt-2">Manage your organizations and clean up unused ones</p>
          </div>

          <div className="flex gap-4">
            <Link
              href="/"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              ← Back Home
            </Link>
            <Link
              href="/projects"
              className="px-4 py-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-white transition-colors"
            >
              📊 Projects
            </Link>
          </div>
        </div>

        {/* Organization Manager Component */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <OrganizationManager
            allowCreate={true}
            allowEdit={true}
            allowDelete={true}
            className="w-full"
          />
        </div>

        <div className="mt-12 p-6 bg-white rounded-lg shadow-lg border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">🏢 Organization Management</h2>
          <div className="space-y-2 text-sm text-black">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span className="text-black">Create and edit organizations</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-green-500 rounded-full"></span>
              <span className="text-black">View project and user counts</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-yellow-500 rounded-full"></span>
              <span className="text-black">Smart deletion with archive options - Enhanced</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
              <span className="text-black">Bulk project management - Coming Soon</span>
            </div>
          </div>

          <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-blue-800 text-sm">
              <strong>Cleanup Tip:</strong> Organizations with no projects can be safely deleted.
              Organizations with projects will offer smart options to archive projects or transfer them before deletion.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}