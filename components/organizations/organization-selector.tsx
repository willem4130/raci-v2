'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { trpc } from '@/lib/trpc/client'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { TRPCClientError } from '@trpc/client'

interface Organization {
  id: string
  name: string
  slug: string
  description?: string | null
  domain?: string | null
}

interface OrganizationSelectorProps {
  value?: string
  onChange: (organizationId: string) => void
  onError?: (error: Error) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  includeEmpty?: boolean
  emptyLabel?: string
  className?: string
  searchable?: boolean
  maxSearchResults?: number
  allowCreate?: boolean
}

interface SearchState {
  query: string
  isSearching: boolean
  searchResults: Organization[]
  searchError: string | null
}

// Debounce hook for search
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

function OrganizationSelectorCore({
  value,
  onChange,
  onError,
  placeholder = 'Select an organization',
  disabled = false,
  required = false,
  includeEmpty = true,
  emptyLabel = 'No organization',
  className = '',
  searchable = false,
  maxSearchResults = 10,
  allowCreate = false,
}: OrganizationSelectorProps) {
  const [searchState, setSearchState] = useState<SearchState>({
    query: '',
    isSearching: false,
    searchResults: [],
    searchError: null,
  })
  const [isOpen, setIsOpen] = useState(false)
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null)

  const debouncedSearchQuery = useDebounce(searchState.query, 300)

  // Fetch all organizations for non-searchable selector
  const {
    data: organizationsData,
    isLoading: isLoadingOrganizations,
    error: organizationsError,
    refetch: refetchOrganizations,
  } = trpc.organizations.useQuery(undefined, {
    enabled: !searchable,
    retry: (failureCount, error) => {
      // Retry on network errors, but not on client errors
      if (error instanceof TRPCClientError) {
        const code = error.data?.code
        return code === 'TIMEOUT' || code === 'INTERNAL_SERVER_ERROR'
      }
      return failureCount < 2
    },
    onError: (error) => {
      console.error('Failed to fetch organizations:', error)
      onError?.(error)
    },
  })

  // Search organizations for searchable selector
  const searchOrganizations = trpc.organization.list.useQuery(
    {
      query: debouncedSearchQuery,
      limit: maxSearchResults,
    },
    {
      enabled: searchable && debouncedSearchQuery.length >= 2,
      retry: false, // Don't retry search queries
      onSuccess: (data) => {
        setSearchState(prev => ({
          ...prev,
          searchResults: data.organizations,
          isSearching: false,
          searchError: null,
        }))
      },
      onError: (error) => {
        console.error('Search failed:', error)
        setSearchState(prev => ({
          ...prev,
          isSearching: false,
          searchError: getErrorMessage(error),
        }))
        onError?.(error)
      },
    }
  )

  // Create organization mutation
  const createOrganization = trpc.organization.create.useMutation({
    onSuccess: (data) => {
      const newOrg = data.organization
      onChange(newOrg.id)
      setIsOpen(false)
      if (searchable) {
        setSearchState(prev => ({ ...prev, query: '' }))
      }
      // Invalidate organization queries to refresh lists
      if (searchable) {
        searchOrganizations.refetch()
      } else {
        refetchOrganizations()
      }
    },
    onError: (error) => {
      console.error('Failed to create organization:', error)
      onError?.(error)
    }
  })

  // Get error message from tRPC error
  const getErrorMessage = useCallback((error: unknown): string => {
    if (error instanceof TRPCClientError) {
      switch (error.data?.code) {
        case 'TOO_MANY_REQUESTS':
          return 'Too many search requests. Please wait a moment.'
        case 'TIMEOUT':
          return 'Search timed out. Please try again.'
        case 'INTERNAL_SERVER_ERROR':
          return 'Search service unavailable. Please try again later.'
        default:
          return error.message || 'Search failed. Please try again.'
      }
    }
    return 'An unexpected error occurred.'
  }, [])

  // Get organizations list based on mode
  const organizations = useMemo(() => {
    if (searchable) {
      if (debouncedSearchQuery.length >= 2) {
        return searchState.searchResults
      }
      return []
    }
    return organizationsData?.organizations || []
  }, [searchable, debouncedSearchQuery, searchState.searchResults, organizationsData])

  // Find selected organization
  useEffect(() => {
    if (value && organizations.length > 0) {
      const org = organizations.find(o => o.id === value)
      setSelectedOrg(org || null)
    } else {
      setSelectedOrg(null)
    }
  }, [value, organizations])

  // Handle search input change
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value
    setSearchState(prev => ({
      ...prev,
      query,
      isSearching: query.length >= 2,
      searchError: null,
    }))
  }, [])

  // Handle organization selection
  const handleSelect = useCallback((organizationId: string) => {
    onChange(organizationId)
    setIsOpen(false)
    if (searchable) {
      setSearchState(prev => ({ ...prev, query: '' }))
    }
  }, [onChange, searchable])

  // Handle creating new organization
  const handleCreateOrganization = useCallback(() => {
    if (!allowCreate || !debouncedSearchQuery.trim()) return

    createOrganization.mutate({
      name: debouncedSearchQuery.trim(),
    })
  }, [allowCreate, debouncedSearchQuery, createOrganization])

  // Check if we can create a new organization with current search query
  const canCreateNew = useMemo(() => {
    if (!allowCreate || !debouncedSearchQuery.trim() || debouncedSearchQuery.length < 2) {
      return false
    }

    const query = debouncedSearchQuery.toLowerCase().trim()

    // For searchable mode, only show create button when search is complete and no matches found
    if (searchable) {
      // Don't show while searching or if there's an error
      if (searchState.isSearching || searchState.searchError) {
        return false
      }

      // Check if an organization with this name already exists in search results
      const existsExactMatch = searchState.searchResults.some(org =>
        org.name.toLowerCase() === query
      )

      return !existsExactMatch
    }

    // For non-searchable mode, check against all organizations
    const organizationList = organizationsData?.organizations || []
    const existsExactMatch = organizationList.some(org =>
      org.name.toLowerCase() === query
    )

    return !existsExactMatch
  }, [allowCreate, debouncedSearchQuery, searchable, searchState.searchResults, searchState.isSearching, searchState.searchError, organizationsData])

  // Handle retry
  const handleRetry = useCallback(() => {
    if (searchable && searchState.searchError) {
      setSearchState(prev => ({ ...prev, searchError: null, isSearching: true }))
      // Trigger search retry by updating query
      setSearchState(prev => ({ ...prev, query: prev.query + ' ' }))
      setSearchState(prev => ({ ...prev, query: prev.query.trim() }))
    } else if (!searchable && organizationsError) {
      refetchOrganizations()
    }
  }, [searchable, searchState.searchError, organizationsError, refetchOrganizations])

  // Loading state
  const isLoading = searchable ? searchState.isSearching : isLoadingOrganizations

  // Error state
  const hasError = searchable ? !!searchState.searchError : !!organizationsError
  const errorMessage = searchable
    ? searchState.searchError
    : organizationsError
    ? getErrorMessage(organizationsError)
    : null

  // Show loading spinner
  const LoadingSpinner = () => (
    <div className="flex items-center justify-center py-2">
      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-scex-cyan"></div>
      <span className="ml-2 text-sm text-gray-500">
        {searchable ? 'Searching...' : 'Loading organizations...'}
      </span>
    </div>
  )

  // Show error state
  const ErrorState = () => (
    <div className="p-3 text-center">
      <div className="text-sm text-red-600 mb-2">{errorMessage}</div>
      <button
        onClick={handleRetry}
        className="text-xs text-scex-cyan hover:text-scex-cyan-hover font-medium"
      >
        Try Again
      </button>
    </div>
  )

  // Show no results state
  const NoResults = () => (
    <div className="p-3 text-center text-sm text-gray-500">
      {searchable && debouncedSearchQuery.length >= 2
        ? `No organizations found for "${debouncedSearchQuery}"`
        : searchable
        ? 'Type at least 2 characters to search'
        : 'No organizations available'
      }
    </div>
  )

  return (
    <div className={`relative ${className}`}>
      {/* Main selector button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled || (isLoading && !searchable)}
        className={`w-full px-3 py-2 text-left border rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan transition-colors ${
          disabled
            ? 'bg-gray-50 text-gray-400 cursor-not-allowed'
            : hasError
            ? 'border-red-300 bg-red-50'
            : 'border-gray-300 bg-white hover:border-gray-400'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className={selectedOrg ? 'text-gray-900' : 'text-gray-500'}>
            {selectedOrg ? selectedOrg.name : placeholder}
          </span>
          <div className="flex items-center space-x-2">
            {isLoading && !searchable && (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-scex-cyan"></div>
            )}
            <svg
              className={`w-5 h-5 text-gray-400 transform transition-transform ${
                isOpen ? 'rotate-180' : ''
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-hidden">
          {/* Search input for searchable selector */}
          {searchable && (
            <div className="p-2 border-b border-gray-200">
              <input
                type="text"
                value={searchState.query}
                onChange={handleSearchChange}
                placeholder="Search organizations..."
                className="w-full px-3 py-2 text-sm text-black border border-gray-300 rounded focus:ring-1 focus:ring-scex-cyan focus:border-scex-cyan"
                autoFocus
              />
            </div>
          )}

          {/* Content area */}
          <div className="max-h-48 overflow-y-auto">
            {isLoading ? (
              <LoadingSpinner />
            ) : hasError ? (
              <ErrorState />
            ) : organizations.length === 0 ? (
              <NoResults />
            ) : (
              <>
                {/* Empty option */}
                {includeEmpty && (
                  <button
                    type="button"
                    onClick={() => handleSelect('')}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                      !value ? 'bg-scex-cyan-light text-scex-cyan font-medium' : 'text-gray-700'
                    }`}
                  >
                    {emptyLabel}
                  </button>
                )}

                {/* Organization options */}
                {organizations.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => handleSelect(org.id)}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                      value === org.id ? 'bg-scex-cyan-light text-scex-cyan font-medium' : 'text-gray-700'
                    }`}
                  >
                    <div>
                      <div className="font-medium">{org.name}</div>
                      {org.description && (
                        <div className="text-xs text-gray-500 truncate">{org.description}</div>
                      )}
                      {org.domain && (
                        <div className="text-xs text-gray-400">@{org.domain}</div>
                      )}
                    </div>
                  </button>
                ))}

                {/* Create new organization option - always show for allowCreate */}
                {allowCreate && (
                  <div className="border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        const orgName = prompt('Enter organization name:')
                        if (orgName?.trim()) {
                          createOrganization.mutate({ name: orgName.trim() })
                        }
                      }}
                      disabled={createOrganization.isPending}
                      className={`w-full px-3 py-2 text-left text-sm transition-colors ${
                        createOrganization.isPending
                          ? 'bg-gray-50 text-gray-400 cursor-not-allowed'
                          : 'hover:bg-scex-cyan-light text-scex-cyan hover:text-scex-cyan-hover'
                      }`}
                    >
                      <div className="flex items-center">
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                        </svg>
                        <div>
                          <div className="font-medium">
                            {createOrganization.isPending ? 'Creating...' : 'Create New Organization'}
                          </div>
                          <div className="text-xs opacity-75">Add a new organization</div>
                        </div>
                        {createOrganization.isPending && (
                          <div className="ml-auto">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-scex-cyan"></div>
                          </div>
                        )}
                      </div>
                    </button>
                  </div>
                )}

                {/* Legacy create option for searchable mode */}
                {searchable && canCreateNew && (
                  <button
                    type="button"
                    onClick={handleCreateOrganization}
                    disabled={createOrganization.isPending}
                    className={`w-full px-3 py-2 text-left text-sm border-t border-gray-200 transition-colors ${
                      createOrganization.isPending
                        ? 'bg-gray-50 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-scex-cyan-light text-scex-cyan hover:text-scex-cyan-hover'
                    }`}
                  >
                    <div className="flex items-center">
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                      <div>
                        <div className="font-medium">
                          {createOrganization.isPending ? 'Creating...' : `Create "${debouncedSearchQuery.trim()}"`}
                        </div>
                        <div className="text-xs opacity-75">Add as new organization</div>
                      </div>
                      {createOrganization.isPending && (
                        <div className="ml-auto">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-scex-cyan"></div>
                        </div>
                      )}
                    </div>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Required field indicator */}
      {required && !value && (
        <div className="mt-1 text-xs text-red-600">This field is required</div>
      )}

      {/* Error message below selector */}
      {hasError && !isOpen && (
        <div className="mt-1 text-xs text-red-600 flex items-center">
          <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {errorMessage}
          <button
            onClick={handleRetry}
            className="ml-2 text-scex-cyan hover:text-scex-cyan-hover underline"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}

// Main component with error boundary
export default function OrganizationSelector(props: OrganizationSelectorProps) {
  return (
    <ErrorBoundary
      onError={(error, errorInfo) => {
        console.error('OrganizationSelector error:', error, errorInfo)
        props.onError?.(error)
      }}
      fallback={
        <div className="w-full px-3 py-2 border border-red-300 rounded-lg bg-red-50">
          <div className="text-sm text-red-600 mb-1">Organization selector unavailable</div>
          <div className="text-xs text-red-500">Please refresh the page to try again</div>
        </div>
      }
    >
      <OrganizationSelectorCore {...props} />
    </ErrorBoundary>
  )
}

// Export types for external use
export type { Organization, OrganizationSelectorProps }