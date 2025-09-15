import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-4xl mx-auto text-center space-y-8">
        <div className="space-y-4">
          <h1 className="text-6xl font-bold text-gray-900 tracking-tight">
            RACI Matrix Pro
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Professional RACI matrix management system for clear responsibility 
            assignment and project accountability
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-12">
          <Link
            href="/projects"
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 border border-gray-200 hover:border-blue-300 group"
          >
            <div className="text-blue-600 text-3xl mb-4">📊</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-blue-600">
              Projects
            </h3>
            <p className="text-gray-600 text-sm">
              Create and manage your RACI matrix projects
            </p>
          </Link>

          <Link
            href="/organizations"
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 border border-gray-200 hover:border-orange-300 group"
          >
            <div className="text-orange-600 text-3xl mb-4">🏢</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-orange-600">
              Organizations
            </h3>
            <p className="text-gray-600 text-sm">
              Manage organizations and cleanup unused ones
            </p>
          </Link>

          <Link
            href="/dashboard"
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 border border-gray-200 hover:border-green-300 group"
          >
            <div className="text-green-600 text-3xl mb-4">📈</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-green-600">
              Dashboard
            </h3>
            <p className="text-gray-600 text-sm">
              View analytics and project overview
            </p>
          </Link>

          <Link
            href="/api/trpc/health"
            className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 border border-gray-200 hover:border-purple-300 group"
          >
            <div className="text-purple-600 text-3xl mb-4">⚡</div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-purple-600">
              API Status
            </h3>
            <p className="text-gray-600 text-sm">
              Check API health and endpoints
            </p>
          </Link>
        </div>

        <div className="mt-12 p-6 bg-white rounded-lg shadow-lg border border-gray-200">
          <h2 className="text-2xl font-semibold text-gray-900 mb-4">
            What is RACI?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div className="text-center">
              <div className="bg-blue-100 text-blue-800 font-bold text-lg w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2">
                R
              </div>
              <h4 className="font-semibold text-gray-900">Responsible</h4>
              <p className="text-gray-600">Who does the work</p>
            </div>
            <div className="text-center">
              <div className="bg-green-100 text-green-800 font-bold text-lg w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2">
                A
              </div>
              <h4 className="font-semibold text-gray-900">Accountable</h4>
              <p className="text-gray-600">Who signs off</p>
            </div>
            <div className="text-center">
              <div className="bg-yellow-100 text-yellow-800 font-bold text-lg w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2">
                C
              </div>
              <h4 className="font-semibold text-gray-900">Consulted</h4>
              <p className="text-gray-600">Who provides input</p>
            </div>
            <div className="text-center">
              <div className="bg-gray-100 text-gray-800 font-bold text-lg w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2">
                I
              </div>
              <h4 className="font-semibold text-gray-900">Informed</h4>
              <p className="text-gray-600">Who is updated</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}