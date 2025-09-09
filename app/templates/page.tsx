/**
 * Templates Page for RACI Matrix Pro
 * 
 * Main templates page showcasing the template gallery, preview,
 * and creation functionality with full TypeScript integration.
 */

'use client';

import React, { useState } from 'react';
import { TemplateGallery } from '@/components/templates/template-gallery';
import { TemplatePreview } from '@/components/templates/template-preview';
import { TemplateCreator } from '@/components/templates/template-creator';
import { useApplyTemplate } from '@/hooks/use-templates';
import { RaciTemplate, TemplateCustomization } from '@/types/templates';

// ============================================================================
// Main Templates Page Component
// ============================================================================

export default function TemplatesPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<RaciTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<string | null>(null);
  const [showCreator, setShowCreator] = useState(false);
  
  const { applyTemplate, isLoading: isApplying, result: applicationResult } = useApplyTemplate();

  const handleTemplateSelect = (template: RaciTemplate) => {
    setSelectedTemplate(template);
    setPreviewTemplate(null);
    setShowCreator(false);
  };

  const handleTemplatePreview = (template: RaciTemplate) => {
    setPreviewTemplate(template.id);
    setSelectedTemplate(null);
    setShowCreator(false);
  };

  const handleTemplateApply = async (templateId: string, customization: TemplateCustomization) => {
    try {
      await applyTemplate(templateId, customization);
      if (applicationResult?.projectId) {
        // Redirect to the new project or show success message
        console.log('Project created successfully:', applicationResult.projectId);
      }
    } catch (error) {
      console.error('Failed to apply template:', error);
    }
  };

  const handleCreateTemplate = () => {
    setShowCreator(true);
    setSelectedTemplate(null);
    setPreviewTemplate(null);
  };

  const handleTemplateSave = (template: RaciTemplate) => {
    setShowCreator(false);
    setSelectedTemplate(template);
  };

  const handleClosePreview = () => {
    setPreviewTemplate(null);
  };

  const handleCloseCreator = () => {
    setShowCreator(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">RACI Templates</h1>
              <p className="mt-2 text-lg text-gray-600">
                Discover and use pre-built RACI templates or create your own custom templates
              </p>
            </div>
            
            <button
              type="button"
              onClick={handleCreateTemplate}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Create Template
            </button>
          </div>
        </div>

        {/* Application Result Notification */}
        {applicationResult && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-green-800">Template Applied Successfully!</h3>
                <div className="mt-2 text-sm text-green-700">
                  <p>
                    Created project with {applicationResult.tasksCreated} tasks, {applicationResult.stakeholdersCreated} stakeholders, 
                    and {applicationResult.assignmentsCreated} assignments.
                  </p>
                  {applicationResult.warnings.length > 0 && (
                    <p className="mt-1">Warnings: {applicationResult.warnings.join(', ')}</p>
                  )}
                  {applicationResult.errors.length > 0 && (
                    <p className="mt-1 text-red-600">Errors: {applicationResult.errors.join(', ')}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="space-y-8">
          {/* Template Preview Modal */}
          {previewTemplate && (
            <div className="fixed inset-0 z-50 overflow-y-auto">
              <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 transition-opacity" aria-hidden="true">
                  <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={handleClosePreview}></div>
                </div>

                <div className="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-7xl sm:w-full sm:p-6">
                  <TemplatePreview
                    templateId={previewTemplate}
                    onApply={handleTemplateApply}
                    onClose={handleClosePreview}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Template Creator Modal */}
          {showCreator && (
            <div className="fixed inset-0 z-50 overflow-y-auto">
              <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 transition-opacity" aria-hidden="true">
                  <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={handleCloseCreator}></div>
                </div>

                <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-7xl sm:w-full">
                  <TemplateCreator
                    onSave={handleTemplateSave}
                    onCancel={handleCloseCreator}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Template Gallery */}
          <TemplateGallery
            onTemplateSelect={handleTemplateSelect}
            onTemplatePreview={handleTemplatePreview}
            onTemplateApply={(template) => handleTemplateApply(template.id, {
              projectName: `Project from ${template.name}`,
              selectedTasks: template.tasks.map(t => t.id),
              selectedStakeholders: template.stakeholders.map(s => s.id),
              taskCustomizations: {},
              stakeholderCustomizations: {},
              assignmentOverrides: [],
              additionalTasks: [],
              additionalStakeholders: []
            })}
            showActions={true}
          />

          {/* Selected Template Details */}
          {selectedTemplate && !previewTemplate && !showCreator && (
            <div className="bg-white shadow rounded-lg p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">{selectedTemplate.name}</h2>
                  <p className="text-gray-600 mt-1">{selectedTemplate.description}</p>
                </div>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    onClick={() => handleTemplatePreview(selectedTemplate)}
                    className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTemplateApply(selectedTemplate.id, {
                      projectName: `Project from ${selectedTemplate.name}`,
                      selectedTasks: selectedTemplate.tasks.map(t => t.id),
                      selectedStakeholders: selectedTemplate.stakeholders.map(s => s.id),
                      taskCustomizations: {},
                      stakeholderCustomizations: {},
                      assignmentOverrides: [],
                      additionalTasks: [],
                      additionalStakeholders: []
                    })}
                    disabled={isApplying}
                    className="px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isApplying ? 'Creating...' : 'Use Template'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-medium text-gray-900 mb-2">Overview</h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div>Category: {selectedTemplate.category.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</div>
                    <div>Complexity: {selectedTemplate.complexity}</div>
                    <div>Rating: {selectedTemplate.rating.toFixed(1)} ({selectedTemplate.reviewCount} reviews)</div>
                    <div>Used: {selectedTemplate.usageCount} times</div>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-medium text-gray-900 mb-2">Content</h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div>{selectedTemplate.tasks.length} tasks</div>
                    <div>{selectedTemplate.stakeholders.length} stakeholders</div>
                    <div>{selectedTemplate.assignments.length} assignments</div>
                  </div>
                </div>

                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-medium text-gray-900 mb-2">Metadata</h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div>Version: {selectedTemplate.metadata.version}</div>
                    <div>Author: {selectedTemplate.metadata.author}</div>
                    <div>Duration: {selectedTemplate.metadata.estimatedDuration}</div>
                    <div>Team Size: {selectedTemplate.metadata.teamSize}</div>
                  </div>
                </div>
              </div>

              {selectedTemplate.tags.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-medium text-gray-900 mb-2">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedTemplate.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}