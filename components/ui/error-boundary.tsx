'use client'

import React, { Component, ErrorInfo, ReactNode } from 'react'
import { TRPCClientError } from '@trpc/client'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, errorInfo: ErrorInfo) => void
  showDetails?: boolean
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    })

    // Call the onError callback if provided
    this.props.onError?.(error, errorInfo)

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('ErrorBoundary caught an error:', error, errorInfo)
    }
  }

  private handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    })
  }

  private getErrorMessage(error: Error): string {
    if (error instanceof TRPCClientError) {
      switch (error.data?.code) {
        case 'TIMEOUT':
          return 'The request took too long to complete. Please check your internet connection and try again.'
        case 'TOO_MANY_REQUESTS':
          return 'Too many requests. Please wait a moment before trying again.'
        case 'INTERNAL_SERVER_ERROR':
          return 'An internal server error occurred. Please try again later.'
        case 'BAD_REQUEST':
          return 'Invalid request. Please check your input and try again.'
        case 'UNAUTHORIZED':
          return 'You are not authorized to perform this action. Please log in and try again.'
        case 'FORBIDDEN':
          return 'You do not have permission to perform this action.'
        case 'NOT_FOUND':
          return 'The requested resource was not found.'
        case 'CONFLICT':
          return 'A conflict occurred. This resource may already exist or be in use.'
        case 'PAYLOAD_TOO_LARGE':
          return 'The data you are trying to submit is too large.'
        case 'UNPROCESSABLE_CONTENT':
          return 'The data you submitted could not be processed. Please check your input.'
        default:
          return error.message || 'An unexpected error occurred.'
      }
    }

    // Handle network errors
    if (error.message.includes('fetch')) {
      return 'Network error. Please check your internet connection and try again.'
    }

    return error.message || 'An unexpected error occurred.'
  }

  private getErrorType(error: Error): 'network' | 'validation' | 'server' | 'client' | 'unknown' {
    if (error instanceof TRPCClientError) {
      const code = error.data?.code
      if (code === 'TIMEOUT' || error.message.includes('fetch')) {
        return 'network'
      }
      if (code === 'BAD_REQUEST' || code === 'UNPROCESSABLE_CONTENT') {
        return 'validation'
      }
      if (code === 'INTERNAL_SERVER_ERROR') {
        return 'server'
      }
      if (code === 'UNAUTHORIZED' || code === 'FORBIDDEN') {
        return 'client'
      }
    }
    return 'unknown'
  }

  public render() {
    if (this.state.hasError && this.state.error) {
      // If a custom fallback is provided, use it
      if (this.props.fallback) {
        return this.props.fallback
      }

      const errorType = this.getErrorType(this.state.error)
      const errorMessage = this.getErrorMessage(this.state.error)

      return (
        <div className="min-h-[200px] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-lg border border-red-200 shadow-sm">
            <div className="p-6">
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0">
                  {errorType === 'network' && (
                    <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  )}
                  {errorType === 'validation' && (
                    <svg className="w-6 h-6 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  {errorType === 'server' && (
                    <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  {(errorType === 'client' || errorType === 'unknown') && (
                    <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-gray-900">
                    {errorType === 'network' && 'Connection Problem'}
                    {errorType === 'validation' && 'Input Error'}
                    {errorType === 'server' && 'Server Error'}
                    {errorType === 'client' && 'Access Error'}
                    {errorType === 'unknown' && 'Unexpected Error'}
                  </h3>
                </div>
              </div>

              <div className="mb-4">
                <p className="text-sm text-gray-600">{errorMessage}</p>
              </div>

              {this.props.showDetails && this.state.error && (
                <details className="mb-4">
                  <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                    Technical Details
                  </summary>
                  <div className="mt-2 p-2 bg-gray-50 rounded text-xs font-mono text-gray-600 overflow-auto">
                    <pre>{this.state.error.stack}</pre>
                  </div>
                </details>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  onClick={this.handleRetry}
                  className="px-4 py-2 text-sm font-medium text-white bg-scex-cyan rounded-md hover:bg-scex-cyan-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-scex-cyan transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

// Hook for using error boundary programmatically
export function useErrorHandler() {
  return React.useCallback((error: Error, errorInfo?: ErrorInfo) => {
    // In a real app, you might want to send this to an error reporting service
    console.error('Error caught by useErrorHandler:', error, errorInfo)
  }, [])
}

// Higher-order component for easy error boundary wrapping
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<Props, 'children'>
) {
  const WrappedComponent = (props: P) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  )

  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name})`
  return WrappedComponent
}