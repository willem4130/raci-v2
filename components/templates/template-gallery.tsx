/**
 * Template Gallery Component for RACI Matrix Pro
 * 
 * Comprehensive template browsing interface with filtering, sorting,
 * search, pagination, and responsive grid layout.
 */

'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTemplateGallery, useTemplateCategories } from '@/hooks/use-templates';
import {
  RaciTemplate,
  TemplateCategory,
  TemplateComplexity,
  TemplateSortBy,
  TemplateFilters
} from '@/types/templates';

// ============================================================================
// Types & Interfaces
// ============================================================================

interface TemplateGalleryProps {
  onTemplateSelect?: (template: RaciTemplate) => void;
  onTemplatePreview?: (template: RaciTemplate) => void;
  onTemplateApply?: (template: RaciTemplate) => void;
  showActions?: boolean;
  maxItems?: number;
  className?: string;
}

interface FilterPanelProps {
  filters: TemplateFilters;
  facets: {
    categories: Array<{ category: TemplateCategory; count: number }>;
    tags: Array<{ tag: string; count: number }>;
    complexity: Array<{ complexity: TemplateComplexity; count: number }>;
  };
  onFiltersChange: (filters: TemplateFilters) => void;
  onClearFilters: () => void;
}

interface TemplateCardProps {
  template: RaciTemplate;
  onSelect?: (template: RaciTemplate) => void;
  onPreview?: (template: RaciTemplate) => void;
  onApply?: (template: RaciTemplate) => void;
  showActions?: boolean;
}

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
}

interface SortControlsProps {
  sortBy: TemplateSortBy;
  sortOrder: 'asc' | 'desc';
  onSortChange: (sortBy: TemplateSortBy, sortOrder: 'asc' | 'desc') => void;
}

// ============================================================================
// Utility Functions
// ============================================================================

const getComplexityColor = (complexity: TemplateComplexity): string => {
  switch (complexity) {
    case 'simple':
      return 'bg-green-100 text-green-800';
    case 'moderate':
      return 'bg-yellow-100 text-yellow-800';
    case 'complex':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const getCategoryIcon = (category: TemplateCategory): string => {
  switch (category) {
    case 'software-development':
      return '💻';
    case 'marketing':
      return '📢';
    case 'product-management':
      return '🚀';
    case 'change-management':
      return '🔄';
    case 'operations':
      return '⚙️';
    case 'finance':
      return '💰';
    case 'hr':
      return '👥';
    case 'legal':
      return '⚖️';
    default:
      return '📋';
  }
};

const formatCategoryName = (category: TemplateCategory): string => {
  return category
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const formatUsageCount = (count: number): string => {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return count.toString();
};

// ============================================================================
// Search Bar Component
// ============================================================================

const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  onClear,
  placeholder = 'Search templates...'
}) => {
  return (
    <div className="relative">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <svg
          className="h-5 w-5 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
        placeholder={placeholder}
      />
      {value && (
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
          <button
            type="button"
            onClick={onClear}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Sort Controls Component
// ============================================================================

const SortControls: React.FC<SortControlsProps> = ({
  sortBy,
  sortOrder,
  onSortChange
}) => {
  const sortOptions: Array<{ value: TemplateSortBy; label: string }> = [
    { value: 'name', label: 'Name' },
    { value: 'category', label: 'Category' },
    { value: 'rating', label: 'Rating' },
    { value: 'usageCount', label: 'Usage' },
    { value: 'complexity', label: 'Complexity' },
    { value: 'createdAt', label: 'Created' },
    { value: 'updatedAt', label: 'Updated' }
  ];

  return (
    <div className="flex items-center space-x-4">
      <div className="flex items-center space-x-2">
        <label htmlFor="sort-by" className="text-sm font-medium text-gray-700">
          Sort by:
        </label>
        <select
          id="sort-by"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as TemplateSortBy, sortOrder)}
          className="text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
        >
          {sortOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      
      <button
        type="button"
        onClick={() => onSortChange(sortBy, sortOrder === 'asc' ? 'desc' : 'asc')}
        className="p-2 text-gray-400 hover:text-gray-600"
        title={`Sort ${sortOrder === 'asc' ? 'descending' : 'ascending'}`}
      >
        <svg
          className={`h-4 w-4 transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"
          />
        </svg>
      </button>
    </div>
  );
};

// ============================================================================
// Filter Panel Component
// ============================================================================

const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  facets,
  onFiltersChange,
  onClearFilters
}) => {
  const updateFilter = useCallback(
    <K extends keyof TemplateFilters>(key: K, value: TemplateFilters[K]) => {
      onFiltersChange({ ...filters, [key]: value });
    },
    [filters, onFiltersChange]
  );

  const toggleArrayFilter = useCallback(
    <T extends string>(key: 'category' | 'tags' | 'complexity', value: T) => {
      const currentArray = (filters[key] as T[]) || [];
      const newArray = currentArray.includes(value)
        ? currentArray.filter(item => item !== value)
        : [...currentArray, value];
      updateFilter(key, newArray.length > 0 ? newArray : undefined);
    },
    [filters, updateFilter]
  );

  const hasActiveFilters = Object.values(filters).some(value => 
    Array.isArray(value) ? value.length > 0 : value !== undefined
  );

  return (
    <div className="bg-white p-4 border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900">Filters</h3>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Categories */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Categories</h4>
        <div className="space-y-2">
          {facets.categories.map(({ category, count }) => (
            <label key={category} className="flex items-center">
              <input
                type="checkbox"
                checked={filters.category?.includes(category) || false}
                onChange={() => toggleArrayFilter('category', category)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-600 flex items-center">
                <span className="mr-2">{getCategoryIcon(category)}</span>
                {formatCategoryName(category)}
                <span className="ml-auto text-gray-400">({count})</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Complexity */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Complexity</h4>
        <div className="space-y-2">
          {facets.complexity.map(({ complexity, count }) => (
            <label key={complexity} className="flex items-center">
              <input
                type="checkbox"
                checked={filters.complexity?.includes(complexity) || false}
                onChange={() => toggleArrayFilter('complexity', complexity)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-600 flex items-center">
                <span className={`px-2 py-1 rounded-full text-xs mr-2 ${getComplexityColor(complexity)}`}>
                  {complexity}
                </span>
                <span className="ml-auto text-gray-400">({count})</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Rating */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Minimum Rating</h4>
        <select
          value={filters.minRating || ''}
          onChange={(e) => updateFilter('minRating', e.target.value ? Number(e.target.value) : undefined)}
          className="w-full text-sm border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="">Any rating</option>
          <option value="4">4+ stars</option>
          <option value="3">3+ stars</option>
          <option value="2">2+ stars</option>
          <option value="1">1+ star</option>
        </select>
      </div>

      {/* Template Type */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 mb-2">Template Type</h4>
        <div className="space-y-2">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={filters.isBuiltIn === true}
              onChange={(e) => updateFilter('isBuiltIn', e.target.checked ? true : undefined)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-600">Built-in templates</span>
          </label>
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={filters.isPublic === true}
              onChange={(e) => updateFilter('isPublic', e.target.checked ? true : undefined)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-600">Public templates</span>
          </label>
        </div>
      </div>

      {/* Popular Tags */}
      {facets.tags.length > 0 && (
        <div className="mb-6">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Popular Tags</h4>
          <div className="flex flex-wrap gap-2">
            {facets.tags.slice(0, 10).map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleArrayFilter('tags', tag)}
                className={`px-2 py-1 text-xs rounded-full border ${
                  filters.tags?.includes(tag)
                    ? 'bg-blue-100 border-blue-300 text-blue-800'
                    : 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {tag} ({count})
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Template Card Component
// ============================================================================

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  onSelect,
  onPreview,
  onApply,
  showActions = true
}) => {
  const renderStars = (rating: number) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;

    for (let i = 0; i < fullStars; i++) {
      stars.push(
        <svg key={i} className="h-4 w-4 text-yellow-400 fill-current" viewBox="0 0 20 20">
          <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
        </svg>
      );
    }

    if (hasHalfStar) {
      stars.push(
        <svg key="half" className="h-4 w-4 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0v15z" />
        </svg>
      );
    }

    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
      stars.push(
        <svg key={`empty-${i}`} className="h-4 w-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
          />
        </svg>
      );
    }

    return stars;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200">
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center mb-2">
              <span className="text-2xl mr-2">{getCategoryIcon(template.category)}</span>
              <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                {template.name}
              </h3>
              {template.isBuiltIn && (
                <span className="ml-2 px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                  Built-in
                </span>
              )}
            </div>
            <p className="text-sm text-gray-600 line-clamp-2 mb-3">
              {template.description}
            </p>
          </div>
        </div>

        {/* Metadata */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4">
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getComplexityColor(template.complexity)}`}>
              {template.complexity}
            </span>
            <span className="text-xs text-gray-500">
              {formatCategoryName(template.category)}
            </span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="flex items-center">
              {renderStars(template.rating)}
              <span className="ml-1 text-sm text-gray-600">
                {template.rating.toFixed(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Statistics */}
        <div className="flex items-center justify-between mb-4 text-sm text-gray-500">
          <div className="flex items-center space-x-4">
            <span>{template.tasks.length} tasks</span>
            <span>{template.stakeholders.length} roles</span>
            <span>{formatUsageCount(template.usageCount)} uses</span>
          </div>
          <div>
            {template.reviewCount} reviews
          </div>
        </div>

        {/* Tags */}
        {template.tags.length > 0 && (
          <div className="mb-4">
            <div className="flex flex-wrap gap-1">
              {template.tags.slice(0, 3).map(tag => (
                <span
                  key={tag}
                  className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
                >
                  {tag}
                </span>
              ))}
              {template.tags.length > 3 && (
                <span className="px-2 py-1 text-xs bg-gray-100 text-gray-500 rounded">
                  +{template.tags.length - 3} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        {showActions && (
          <div className="flex items-center space-x-2">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(template)}
                className="flex-1 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Preview
              </button>
            )}
            {onApply && (
              <button
                type="button"
                onClick={() => onApply(template)}
                className="flex-1 px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Use Template
              </button>
            )}
            {onSelect && (
              <button
                type="button"
                onClick={() => onSelect(template)}
                className="flex-1 px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-300 rounded-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Select
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Main Template Gallery Component
// ============================================================================

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  onTemplateSelect,
  onTemplatePreview,
  onTemplateApply,
  showActions = true,
  maxItems,
  className = ''
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  const {
    templates,
    total,
    hasMore,
    facets,
    isLoading,
    isError,
    error,
    updateFilters,
    updateSort,
    fetchNextPage
  } = useTemplateGallery({
    filters: { search: searchQuery || undefined },
    limit: maxItems || 12,
    sortBy: 'rating',
    sortOrder: 'desc'
  });

  const [filters, setFilters] = useState<TemplateFilters>({});
  const [sortBy, setSortBy] = useState<TemplateSortBy>('rating');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Memoized handlers
  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const handleSearchClear = useCallback(() => {
    setSearchQuery('');
  }, []);

  const handleFiltersChange = useCallback((newFilters: TemplateFilters) => {
    setFilters(newFilters);
    updateFilters(newFilters);
  }, [updateFilters]);

  const handleClearFilters = useCallback(() => {
    const clearedFilters: TemplateFilters = {};
    setFilters(clearedFilters);
    updateFilters(clearedFilters);
  }, [updateFilters]);

  const handleSortChange = useCallback((newSortBy: TemplateSortBy, newSortOrder: 'asc' | 'desc') => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    updateSort(newSortBy, newSortOrder);
  }, [updateSort]);

  // Loading state
  if (isLoading) {
    return (
      <div className={`space-y-6 ${className}`}>
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-gray-200 rounded-lg h-64"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className={`text-center py-12 ${className}`}>
        <div className="text-red-600 mb-4">
          <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">Error loading templates</h3>
        <p className="text-gray-600 mb-4">
          {error?.message || 'An unexpected error occurred'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-300 rounded-md hover:bg-blue-100"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Template Gallery</h2>
          <p className="mt-1 text-sm text-gray-600">
            {total} template{total !== 1 ? 's' : ''} available
          </p>
        </div>
        
        <div className="mt-4 sm:mt-0 flex items-center space-x-4">
          <SortControls
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
          />
          
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Filters
          </button>
        </div>
      </div>

      {/* Search */}
      <SearchBar
        value={searchQuery}
        onChange={handleSearchChange}
        onClear={handleSearchClear}
        placeholder="Search templates by name, description, or tags..."
      />

      {/* Content */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Filters Sidebar */}
        {showFilters && (
          <div className="w-full lg:w-80">
            <FilterPanel
              filters={filters}
              facets={facets}
              onFiltersChange={handleFiltersChange}
              onClearFilters={handleClearFilters}
            />
          </div>
        )}

        {/* Templates Grid */}
        <div className="flex-1">
          {templates.length === 0 ? (
            <div className="text-center py-12">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11H5m14-4h-14m14-4h-14m14 4h-14m14 4h-14"
                />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">No templates found</h3>
              <p className="mt-1 text-sm text-gray-500">
                {searchQuery || Object.values(filters).some(v => Array.isArray(v) ? v.length > 0 : v !== undefined)
                  ? 'Try adjusting your search or filters'
                  : 'Get started by creating your first template'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {templates.map(template => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    onSelect={onTemplateSelect}
                    onPreview={onTemplatePreview}
                    onApply={onTemplateApply}
                    showActions={showActions}
                  />
                ))}
              </div>

              {/* Load More */}
              {hasMore && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={fetchNextPage}
                    className="px-6 py-3 text-sm font-medium text-blue-600 bg-white border border-blue-300 rounded-md hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Load More Templates
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TemplateGallery;