/**
 * Test Templates Page
 * 
 * Simple test page to verify the templates system is working correctly.
 */

'use client';

import { useState, useEffect } from 'react';
import { useTemplateGallery } from '@/hooks/use-templates';

export default function TestTemplatesPage() {
  const [testResults, setTestResults] = useState<string[]>([]);
  
  const {
    data: galleryData,
    isLoading,
    error,
    refetch
  } = useTemplateGallery({
    page: 1,
    limit: 10,
  });

  const addTestResult = (message: string) => {
    setTestResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  useEffect(() => {
    if (isLoading) {
      addTestResult('Loading templates...');
    } else if (error) {
      addTestResult(`Error: ${error.message}`);
    } else if (galleryData) {
      addTestResult(`Successfully loaded ${galleryData.templates.length} templates`);
      galleryData.templates.forEach(template => {
        addTestResult(`- Template: ${template.name} (${template.category})`);
      });
    }
  }, [galleryData, isLoading, error]);

  const handleRefresh = () => {
    setTestResults([]);
    refetch();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg border p-6">
          <h1 className="text-2xl font-bold mb-4">Templates System Test</h1>
          
          <div className="flex gap-4 mb-6">
            <button
              onClick={handleRefresh}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Refresh Templates
            </button>
            
            <div className="flex items-center gap-2">
              <span className="text-sm">Status:</span>
              <div className={`w-3 h-3 rounded-full ${
                isLoading ? 'bg-yellow-500 animate-pulse' : 
                error ? 'bg-red-500' : 
                'bg-green-500'
              }`} />
              <span className="text-sm">
                {isLoading ? 'Loading...' : error ? 'Error' : 'Ready'}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold mb-2">API Response</h2>
              <div className="bg-gray-100 p-4 rounded-lg">
                <pre className="text-sm overflow-x-auto">
                  {JSON.stringify(galleryData, null, 2)}
                </pre>
              </div>
            </div>

            <div>
              <h2 className="text-lg font-semibold mb-2">Test Log</h2>
              <div className="bg-gray-50 p-4 rounded-lg max-h-60 overflow-y-auto">
                {testResults.length > 0 ? (
                  testResults.map((result, index) => (
                    <div key={index} className="text-sm font-mono mb-1">
                      {result}
                    </div>
                  ))
                ) : (
                  <div className="text-gray-500 text-sm">No test results yet</div>
                )}
              </div>
            </div>

            {error && (
              <div>
                <h2 className="text-lg font-semibold mb-2 text-red-600">Error Details</h2>
                <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                  <pre className="text-sm text-red-700">
                    {JSON.stringify(error, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-800 mb-2">Expected Results</h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Should load 4 pre-built templates</li>
              <li>• Templates: Software Development, Marketing Campaign, Product Launch, Change Management</li>
              <li>• Each template should have tasks, stakeholders, and assignments</li>
              <li>• API should return with pagination info and filters</li>
            </ul>
          </div>

          <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
            <h3 className="font-semibold text-gray-800 mb-2">Task #20 Requirements Check</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${
                  galleryData && galleryData.templates.length > 0 ? 'bg-green-500' : 'bg-red-500'
                }`} />
                <span>Templates load correctly</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <span>Can create project from template (to be tested)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <span>Custom templates work (to be tested)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}