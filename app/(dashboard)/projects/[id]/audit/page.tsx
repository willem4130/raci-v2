/**
 * Audit Trail Page for RACI Matrix Pro
 * 
 * Comprehensive audit UI with advanced filtering, search, export capabilities,
 * and real-time change tracking visualization.
 */

'use client';

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { trpc } from '@/lib/trpc/client';

// ============================================================================
// Types and Interfaces
// ============================================================================

interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  userId: string | null;
  projectId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user?: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  project?: {
    id: string;
    name: string;
  } | null;
  changes?: Array<{
    field: string;
    oldValue: unknown;
    newValue: unknown;
    type: 'added' | 'modified' | 'removed';
  }>;
}

interface AuditFilters {
  actions: string[];
  entityTypes: string[];
  entityIds: string[];
  userIds: string[];
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
  search: string;
}

interface FilterOptions {
  actions: string[];
  entityTypes: string[];
  users: Array<{
    id: string;
    name: string | null;
    email: string;
  }>;
  projects: Array<{
    id: string;
    name: string;
  }>;
}

// ============================================================================
// Component Helpers
// ============================================================================

const ACTION_COLORS = {
  CREATE: 'bg-green-100 text-green-800 border-green-200',
  UPDATE: 'bg-blue-100 text-blue-800 border-blue-200',
  DELETE: 'bg-red-100 text-red-800 border-red-200',
  ASSIGN: 'bg-purple-100 text-purple-800 border-purple-200',
  UNASSIGN: 'bg-orange-100 text-orange-800 border-orange-200',
  BULK_CREATE: 'bg-green-50 text-green-900 border-green-300',
  BULK_UPDATE: 'bg-blue-50 text-blue-900 border-blue-300',
  BULK_DELETE: 'bg-red-50 text-red-900 border-red-300',
} as const;

const ENTITY_TYPE_LABELS = {
  project: 'Project',
  task: 'Task',
  stakeholder: 'Stakeholder',
  raci_assignment: 'RACI Assignment',
  comment: 'Comment',
  organization: 'Organization',
  user: 'User',
} as const;

// ============================================================================
// Main Component
// ============================================================================

export default function AuditPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const projectId = params.id as string;

  // ============================================================================
  // State Management
  // ============================================================================

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    actions: [],
    entityTypes: [],
    users: [],
    projects: [],
  });

  // Pagination state
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);

  // Filter state
  const [filters, setFilters] = useState<AuditFilters>({
    actions: [],
    entityTypes: [],
    entityIds: [],
    userIds: [],
    dateRange: {
      start: null,
      end: null,
    },
    search: '',
  });

  // UI state
  const [showFilters, setShowFilters] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);
  const [exportLoading, setExportLoading] = useState(false);

  // ============================================================================
  // tRPC Queries
  // ============================================================================

  // Build tRPC query input
  const auditQueryInput = useMemo(() => {
    const cleanFilters = {
      ...filters,
      projectIds: [projectId],
    };

    // Remove null dates from dateRange or exclude dateRange entirely
    if (cleanFilters.dateRange?.start === null || cleanFilters.dateRange?.end === null) {
      const { dateRange, ...filtersWithoutDateRange } = cleanFilters;
      return {
        page,
        limit,
        sortBy: 'createdAt' as const,
        sortOrder: 'desc' as const,
        filters: filtersWithoutDateRange,
      };
    }

    return {
      page,
      limit,
      sortBy: 'createdAt' as const,
      sortOrder: 'desc' as const,
      filters: cleanFilters,
    };
  }, [page, limit, filters, projectId]);

  // Fetch audit logs with tRPC
  const {
    data: auditData,
    isLoading: loading,
    error: queryError,
    refetch: refetchAuditLogs,
  } = trpc.audit.list.useQuery(auditQueryInput);

  // Fetch filter options
  const {
    data: filterOptionsData,
    isLoading: filterOptionsLoading,
  } = trpc.audit.getFilterOptions.useQuery({ projectId });

  // Update local state when data changes
  useEffect(() => {
    if (auditData) {
      // Transform AuditLogResponse to AuditLogEntry (Date to string conversion)
      const transformedItems: AuditLogEntry[] = auditData.items.map(item => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }));
      
      setAuditLogs(transformedItems);
      setTotal(auditData.total);
      setHasNext(auditData.hasNext);
      setHasPrev(auditData.hasPrev);
    }
  }, [auditData]);

  useEffect(() => {
    if (filterOptionsData) {
      setFilterOptions(filterOptionsData);
    }
  }, [filterOptionsData]);

  // Update error state from query
  useEffect(() => {
    setError(queryError?.message || null);
  }, [queryError]);

  // ============================================================================
  // Event Handlers
  // ============================================================================

  const handleFilterChange = (key: keyof AuditFilters, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
    }));
    setPage(1); // Reset to first page when filters change
  };

  const clearFilters = () => {
    setFilters({
      actions: [],
      entityTypes: [],
      entityIds: [],
      userIds: [],
      dateRange: {
        start: null,
        end: null,
      },
      search: '',
    });
    setPage(1);
  };

  // Export mutation
  const exportMutation = trpc.audit.export.useMutation({
    onSuccess: (data) => {
      // Trigger download
      window.open(data.downloadUrl, '_blank');
      setExportLoading(false);
    },
    onError: (err) => {
      setError(err.message || 'Export failed');
      setExportLoading(false);
    },
  });

  const handleExport = (format: 'csv' | 'excel' | 'json' | 'pdf') => {
    setExportLoading(true);
    
    // Clean filters for export (same logic as query)
    let exportFilters;
    if (filters.dateRange?.start === null || filters.dateRange?.end === null) {
      const { dateRange, ...filtersWithoutDateRange } = filters;
      exportFilters = filtersWithoutDateRange;
    } else {
      exportFilters = filters;
    }
    
    exportMutation.mutate({
      format,
      includeMetadata: true,
      includeChanges: true,
      filters: exportFilters,
    });
  };

  // ============================================================================
  // Computed Values
  // ============================================================================

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.actions.length > 0) count++;
    if (filters.entityTypes.length > 0) count++;
    if (filters.entityIds.length > 0) count++;
    if (filters.userIds.length > 0) count++;
    if (filters.dateRange.start || filters.dateRange.end) count++;
    if (filters.search.trim()) count++;
    return count;
  }, [filters]);

  const totalPages = Math.ceil(total / limit);

  // ============================================================================
  // Render Functions
  // ============================================================================

  const renderActionBadge = (action: string) => {
    const colorClass = ACTION_COLORS[action as keyof typeof ACTION_COLORS] || 
      'bg-gray-100 text-gray-800 border-gray-200';
    
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colorClass}`}>
        {action.replace(/_/g, ' ')}
      </span>
    );
  };

  const renderEntityType = (entityType: string) => {
    const label = ENTITY_TYPE_LABELS[entityType as keyof typeof ENTITY_TYPE_LABELS] || entityType;
    return (
      <span className="text-sm font-medium text-gray-600">
        {label}
      </span>
    );
  };

  const renderChangesSummary = (changes?: AuditLogEntry['changes']) => {
    if (!changes || changes.length === 0) return null;

    return (
      <div className="mt-2">
        <details className="group">
          <summary className="text-sm text-blue-600 hover:text-blue-800 cursor-pointer">
            {changes.length} change{changes.length !== 1 ? 's' : ''} made
          </summary>
          <div className="mt-2 space-y-1">
            {changes.map((change, index) => (
              <div key={index} className="text-xs bg-gray-50 p-2 rounded border">
                <span className="font-medium">{change.field}:</span>
                <div className="flex items-center gap-2 mt-1">
                  {change.type === 'modified' && (
                    <>
                      <span className="text-red-600 line-through">
                        {String(change.oldValue)}
                      </span>
                      <span>→</span>
                      <span className="text-green-600">
                        {String(change.newValue)}
                      </span>
                    </>
                  )}
                  {change.type === 'added' && (
                    <span className="text-green-600">
                      + {String(change.newValue)}
                    </span>
                  )}
                  {change.type === 'removed' && (
                    <span className="text-red-600">
                      - {String(change.oldValue)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>
    );
  };

  const renderFiltersPanel = () => {
    if (!showFilters) return null;

    return (
      <div className="bg-white border rounded-lg p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-gray-900">Filters</h3>
          <button
            onClick={clearFilters}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Clear all
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Search actions, entities..."
            />
          </div>

          {/* Actions */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Actions
            </label>
            <select
              multiple
              value={filters.actions}
              onChange={(e) => handleFilterChange('actions', Array.from(e.target.selectedOptions, option => option.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              size={4}
            >
              {filterOptions.actions.map(action => (
                <option key={action} value={action}>
                  {action.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Entity Types */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Entity Types
            </label>
            <select
              multiple
              value={filters.entityTypes}
              onChange={(e) => handleFilterChange('entityTypes', Array.from(e.target.selectedOptions, option => option.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              size={4}
            >
              {filterOptions.entityTypes.map(type => (
                <option key={type} value={type}>
                  {ENTITY_TYPE_LABELS[type as keyof typeof ENTITY_TYPE_LABELS] || type}
                </option>
              ))}
            </select>
          </div>

          {/* Users */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Users
            </label>
            <select
              multiple
              value={filters.userIds}
              onChange={(e) => handleFilterChange('userIds', Array.from(e.target.selectedOptions, option => option.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              size={4}
            >
              {filterOptions.users.map(user => (
                <option key={user.id} value={user.id}>
                  {user.name || user.email}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="datetime-local"
              value={filters.dateRange.start ? format(filters.dateRange.start, "yyyy-MM-dd'T'HH:mm") : ''}
              onChange={(e) => handleFilterChange('dateRange', {
                ...filters.dateRange,
                start: e.target.value ? new Date(e.target.value) : null
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="datetime-local"
              value={filters.dateRange.end ? format(filters.dateRange.end, "yyyy-MM-dd'T'HH:mm") : ''}
              onChange={(e) => handleFilterChange('dateRange', {
                ...filters.dateRange,
                end: e.target.value ? new Date(e.target.value) : null
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
    );
  };

  const renderAuditLogEntry = (entry: AuditLogEntry) => {
    const createdAt = parseISO(entry.createdAt);
    const isValidDate = isValid(createdAt);

    return (
      <div
        key={entry.id}
        className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow cursor-pointer"
        onClick={() => setSelectedEntry(entry)}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              {renderActionBadge(entry.action)}
              {renderEntityType(entry.entityType)}
              <span className="text-sm text-gray-500">
                ID: {entry.entityId.length > 20 ? `${entry.entityId.substring(0, 20)}...` : entry.entityId}
              </span>
            </div>

            <div className="flex items-center gap-4 text-sm text-gray-600 mb-2">
              <span>
                By: {entry.user?.name || entry.user?.email || 'System'}
              </span>
              <span>
                {isValidDate ? formatDistanceToNow(createdAt, { addSuffix: true }) : 'Unknown time'}
              </span>
            </div>

            {renderChangesSummary(entry.changes)}
          </div>

          <div className="text-right text-sm text-gray-500">
            {isValidDate && format(createdAt, 'MMM dd, yyyy HH:mm:ss')}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // Main Render
  // ============================================================================

  if (loading && auditLogs.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading audit trail...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Audit Trail</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => refetchAuditLogs()}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Audit Trail</h1>
          <p className="mt-2 text-gray-600">
            Complete change history and activity log for this project
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md border transition-colors ${
                showFilters 
                  ? 'bg-blue-600 text-white border-blue-600' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.207A1 1 0 013 6.5V4z" />
              </svg>
              Filters
              {activeFiltersCount > 0 && (
                <span className="bg-white text-blue-600 text-xs px-1.5 py-0.5 rounded-full">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <div className="text-sm text-gray-600">
              {total} entries total
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setExportLoading(!exportLoading)}
                disabled={exportLoading}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export
              </button>
              
              {exportLoading && (
                <div className="absolute top-full mt-2 right-0 bg-white border border-gray-200 rounded-md shadow-lg p-2 z-10">
                  <div className="space-y-1">
                    <button onClick={() => handleExport('csv')} className="block w-full text-left px-3 py-1 hover:bg-gray-100">CSV</button>
                    <button onClick={() => handleExport('excel')} className="block w-full text-left px-3 py-1 hover:bg-gray-100">Excel</button>
                    <button onClick={() => handleExport('json')} className="block w-full text-left px-3 py-1 hover:bg-gray-100">JSON</button>
                    <button onClick={() => handleExport('pdf')} className="block w-full text-left px-3 py-1 hover:bg-gray-100">PDF</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Filters Panel */}
        {renderFiltersPanel()}

        {/* Audit Logs List */}
        <div className="space-y-4">
          {auditLogs.length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500">No audit entries found</p>
            </div>
          ) : (
            auditLogs.map(renderAuditLogEntry)
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-8">
            <div className="text-sm text-gray-600">
              Page {page} of {totalPages} ({total} total entries)
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={!hasPrev}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              
              <div className="flex items-center gap-1">
                {[...Array(Math.min(5, totalPages))].map((_, i) => {
                  const pageNum = Math.max(1, page - 2) + i;
                  if (pageNum > totalPages) return null;
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={`px-3 py-2 text-sm rounded-md ${
                        pageNum === page 
                          ? 'bg-blue-600 text-white' 
                          : 'border border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              
              <button
                onClick={() => setPage(page + 1)}
                disabled={!hasNext}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedEntry && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">Audit Entry Details</h2>
                <button
                  onClick={() => setSelectedEntry(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Action</label>
                    <div className="mt-1">{renderActionBadge(selectedEntry.action)}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Entity Type</label>
                    <div className="mt-1">{renderEntityType(selectedEntry.entityType)}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Entity ID</label>
                    <div className="mt-1 text-sm text-gray-900 font-mono">{selectedEntry.entityId}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">User</label>
                    <div className="mt-1 text-sm text-gray-900">
                      {selectedEntry.user?.name || selectedEntry.user?.email || 'System'}
                    </div>
                  </div>
                </div>

                {selectedEntry.changes && selectedEntry.changes.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Changes</label>
                    <div className="space-y-2">
                      {selectedEntry.changes.map((change, index) => (
                        <div key={index} className="bg-gray-50 p-3 rounded border">
                          <div className="font-medium text-sm">{change.field}</div>
                          <div className="mt-1 text-xs">
                            {change.type === 'modified' && (
                              <div className="flex items-center gap-2">
                                <span className="text-red-600">From: {JSON.stringify(change.oldValue)}</span>
                                <span>→</span>
                                <span className="text-green-600">To: {JSON.stringify(change.newValue)}</span>
                              </div>
                            )}
                            {change.type === 'added' && (
                              <span className="text-green-600">Added: {JSON.stringify(change.newValue)}</span>
                            )}
                            {change.type === 'removed' && (
                              <span className="text-red-600">Removed: {JSON.stringify(change.oldValue)}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedEntry.metadata && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Metadata</label>
                    <pre className="text-xs bg-gray-50 p-3 rounded border overflow-x-auto">
                      {JSON.stringify(selectedEntry.metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}