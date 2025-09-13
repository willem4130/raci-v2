'use client'

import React, { useState } from 'react'

interface ValidationIssue {
  id: string
  ruleType: string
  severity: 'error' | 'warning' | 'info'
  message: string
  taskId: string | null
  stakeholderId: string | null
  suggestions: string[]
}

interface TaskConflictWarningProps {
  taskId: string
  conflicts: ValidationIssue[]
  className?: string
}

export default function TaskConflictWarning({ taskId, conflicts, className = '' }: TaskConflictWarningProps) {
  const [isPopupOpen, setIsPopupOpen] = useState(false)

  const taskConflicts = conflicts.filter(conflict => conflict.taskId === taskId)

  if (taskConflicts.length === 0) {
    return null
  }

  const hasErrors = taskConflicts.some(c => c.severity === 'error')
  const hasWarnings = taskConflicts.some(c => c.severity === 'warning')

  const iconColor = hasErrors ? 'text-red-500' : 'text-yellow-500'
  const bgColor = hasErrors ? 'bg-red-50' : 'bg-yellow-50'
  const borderColor = hasErrors ? 'border-red-200' : 'border-yellow-200'

  const handleIconClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsPopupOpen(true)
  }

  const handleClosePopup = () => {
    setIsPopupOpen(false)
  }

  return (
    <div className={`relative ${className}`}>
      {/* Warning Icon */}
      <button
        onClick={handleIconClick}
        className={`inline-flex items-center justify-center w-5 h-5 rounded-full ${bgColor} ${borderColor} border hover:opacity-80 transition-opacity`}
        title={`${taskConflicts.length} validation ${hasErrors ? 'error' : 'warning'}${taskConflicts.length > 1 ? 's' : ''}`}
      >
        <svg
          className={`w-3 h-3 ${iconColor}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {/* Conflict Details Popup */}
      {isPopupOpen && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <svg
                    className={`w-5 h-5 ${iconColor}`}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Task Validation {hasErrors ? 'Errors' : 'Warnings'}
                  </h3>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                    hasErrors ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {taskConflicts.length} issue{taskConflicts.length > 1 ? 's' : ''}
                  </span>
                </div>
                <button
                  onClick={handleClosePopup}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Conflict List */}
              <div className="space-y-4">
                {taskConflicts.map((conflict, index) => (
                  <div
                    key={conflict.id || index}
                    className={`p-4 rounded-lg border ${
                      conflict.severity === 'error'
                        ? 'bg-red-50 border-red-200'
                        : conflict.severity === 'warning'
                        ? 'bg-yellow-50 border-yellow-200'
                        : 'bg-blue-50 border-blue-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center ${
                        conflict.severity === 'error'
                          ? 'bg-red-500 text-white'
                          : conflict.severity === 'warning'
                          ? 'bg-yellow-500 text-white'
                          : 'bg-blue-500 text-white'
                      }`}>
                        <span className="text-xs font-bold">
                          {conflict.severity === 'error' ? '!' : conflict.severity === 'warning' ? '⚠' : 'i'}
                        </span>
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            conflict.severity === 'error'
                              ? 'bg-red-100 text-red-800'
                              : conflict.severity === 'warning'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {conflict.ruleType.replace('_', ' ').toUpperCase()}
                          </span>
                          <span className="text-xs text-gray-500 capitalize">
                            {conflict.severity}
                          </span>
                        </div>

                        <p className="text-sm text-gray-900 mb-3">
                          {conflict.message}
                        </p>

                        {conflict.suggestions && conflict.suggestions.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-gray-700 mb-2">
                              Suggested solutions:
                            </p>
                            <ul className="space-y-1">
                              {conflict.suggestions.map((suggestion, suggestionIndex) => (
                                <li key={suggestionIndex} className="text-xs text-gray-600 flex items-start gap-1">
                                  <span className="text-gray-400 mt-0.5">•</span>
                                  <span>{suggestion}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <div className="text-xs text-gray-500">
                  <p>
                    <strong>RACI Best Practices:</strong> Each task should have exactly one Accountable (A) and at least one Responsible (R) person.
                    Multiple Consulted (C) and Informed (I) roles are allowed.
                  </p>
                </div>
                <div className="flex justify-end mt-4">
                  <button
                    onClick={handleClosePopup}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}