/**
 * Template Management Hooks for RACI Matrix Pro
 * 
 * Custom React hooks for template data management with tRPC integration,
 * caching, optimistic updates, and comprehensive error handling.
 */

import { useCallback, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { trpc } from '@/lib/trpc';
import {
  RaciTemplate,
  CreateTemplateInput,
  TemplateQuery,
  TemplateCustomization,
  TemplateApplicationResult,
  TemplatePreview,
  TemplateGalleryResponse,
  TemplateAnalytics,
  TemplateCategory,
  TemplateComplexity,
  TemplateSortBy,
  TemplateFilters
} from '@/types/templates';

// ============================================================================
// Template Gallery Hook
// ============================================================================

export interface UseTemplateGalleryOptions {
  filters?: Partial<TemplateFilters>;
  sortBy?: TemplateSortBy;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  enabled?: boolean;
}

export interface UseTemplateGalleryReturn {
  templates: RaciTemplate[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  facets: TemplateGalleryResponse['facets'];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
  fetchNextPage: () => void;
  updateFilters: (newFilters: Partial<TemplateFilters>) => void;
  updateSort: (sortBy: TemplateSortBy, sortOrder?: 'asc' | 'desc') => void;
}

export const useTemplateGallery = (options: UseTemplateGalleryOptions = {}): UseTemplateGalleryReturn => {
  const [filters, setFilters] = useState<TemplateFilters>({
    category: options.filters?.category,
    tags: options.filters?.tags,
    complexity: options.filters?.complexity,
    status: options.filters?.status,
    isBuiltIn: options.filters?.isBuiltIn,
    isPublic: options.filters?.isPublic,
    minRating: options.filters?.minRating,
    search: options.filters?.search
  });

  const [sortBy, setSortBy] = useState<TemplateSortBy>(options.sortBy || 'name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(options.sortOrder || 'asc');
  const [page, setPage] = useState(options.page || 1);
  const [limit] = useState(options.limit || 12);

  const queryInput: TemplateQuery = useMemo(() => ({
    filters,
    sortBy,
    sortOrder,
    page,
    limit
  }), [filters, sortBy, sortOrder, page, limit]);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch
  } = trpc.templates.getTemplateGallery.useQuery(queryInput, {
    enabled: options.enabled !== false,
    placeholderData: (previousData) => previousData,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const updateFilters = useCallback((newFilters: Partial<TemplateFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setPage(1); // Reset to first page when filters change
  }, []);

  const updateSort = useCallback((newSortBy: TemplateSortBy, newSortOrder: 'asc' | 'desc' = 'asc') => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
    setPage(1); // Reset to first page when sort changes
  }, []);

  const fetchNextPage = useCallback(() => {
    if (data?.hasMore) {
      setPage(prev => prev + 1);
    }
  }, [data?.hasMore]);

  return {
    templates: (data?.templates || []) as unknown as RaciTemplate[],
    total: data?.total || 0,
    page: data?.page || 1,
    limit: data?.limit || limit,
    hasMore: data?.hasMore || false,
    facets: data?.facets || { categories: [], tags: [], complexity: [] },
    isLoading,
    isError,
    error: error as Error | null,
    refetch,
    fetchNextPage,
    updateFilters,
    updateSort
  };
};

// ============================================================================
// Template Detail Hook
// ============================================================================

export interface UseTemplateReturn {
  template: RaciTemplate | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

export const useTemplate = (id: string | undefined): UseTemplateReturn => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch
  } = trpc.templates.getTemplateById.useQuery(
    { id: id! },
    {
      enabled: !!id,
      staleTime: 10 * 60 * 1000, // 10 minutes
      gcTime: 30 * 60 * 1000, // 30 minutes
    }
  );

  return {
    template: data || null,
    isLoading,
    isError,
    error: error as Error | null,
    refetch
  };
};

// ============================================================================
// Template Preview Hook
// ============================================================================

export interface UseTemplatePreviewReturn {
  preview: TemplatePreview | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

export const useTemplatePreview = (id: string | undefined): UseTemplatePreviewReturn => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch
  } = trpc.templates.getTemplatePreview.useQuery(
    { id: id! },
    {
      enabled: !!id,
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 15 * 60 * 1000, // 15 minutes
    }
  );

  return {
    preview: data || null,
    isLoading,
    isError,
    error: error as Error | null,
    refetch
  };
};

// ============================================================================
// Template Categories Hook
// ============================================================================

export interface UseTemplateCategoriesReturn {
  categories: Array<{ category: TemplateCategory; count: number }>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
}

export const useTemplateCategories = (): UseTemplateCategoriesReturn => {
  const {
    data,
    isLoading,
    isError,
    error
  } = trpc.templates.getCategories.useQuery(undefined, {
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000, // 1 hour
  });

  return {
    categories: data || [],
    isLoading,
    isError,
    error: error as Error | null
  };
};

// ============================================================================
// Popular Templates Hook
// ============================================================================

export interface UsePopularTemplatesReturn {
  templates: RaciTemplate[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

export const usePopularTemplates = (limit: number = 5): UsePopularTemplatesReturn => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch
  } = trpc.templates.getPopularTemplates.useQuery(
    { limit },
    {
      staleTime: 15 * 60 * 1000, // 15 minutes
      gcTime: 30 * 60 * 1000, // 30 minutes
    }
  );

  return {
    templates: data || [],
    isLoading,
    isError,
    error: error as Error | null,
    refetch
  };
};

// ============================================================================
// Template Creation Hook
// ============================================================================

export interface UseCreateTemplateReturn {
  createTemplate: (input: CreateTemplateInput) => Promise<RaciTemplate>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
}

export const useCreateTemplate = (): UseCreateTemplateReturn => {
  const queryClient = useQueryClient();
  
  const mutation = trpc.templates.createTemplate.useMutation({
    onSettled: (newTemplate) => {
      if (newTemplate) {
        // Invalidate and refetch template gallery
        queryClient.invalidateQueries({ queryKey: ['templates', 'getTemplateGallery'] });
        
        // Add the new template to cache
        queryClient.setQueryData(
          ['templates', 'getTemplateById', { id: newTemplate.id }],
          newTemplate
        );
        
        // Update popular templates if needed
        queryClient.invalidateQueries({ queryKey: ['templates', 'getPopularTemplates'] });
      }
    },
    onError: (error) => {
      console.error('Failed to create template:', error);
    }
  });

  return {
    createTemplate: mutation.mutateAsync,
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error as Error | null,
    isSuccess: mutation.isSuccess
  };
};

// ============================================================================
// Template Update Hook
// ============================================================================

export interface UseUpdateTemplateReturn {
  updateTemplate: (id: string, updates: Partial<CreateTemplateInput>) => Promise<RaciTemplate>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
}

export const useUpdateTemplate = (): UseUpdateTemplateReturn => {
  const queryClient = useQueryClient();
  
  const mutation = trpc.templates.updateTemplate.useMutation({
    onSettled: (updatedTemplate) => {
      if (updatedTemplate) {
      // Update the specific template in cache
      queryClient.setQueryData(
        ['templates', 'getTemplateById', { id: updatedTemplate.id }],
        updatedTemplate
      );
      
      // Invalidate template gallery to reflect changes
      queryClient.invalidateQueries({ queryKey: ['templates', 'getTemplateGallery'] });
      
        // Invalidate preview if it exists
        queryClient.invalidateQueries({ queryKey: ['templates', 'getTemplatePreview', { id: updatedTemplate.id }] });
      }
    },
    onError: (error) => {
      console.error('Failed to update template:', error);
    }
  });

  return {
    updateTemplate: (id, updates) => mutation.mutateAsync({ id, updates }),
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error as Error | null,
    isSuccess: mutation.isSuccess
  };
};

// ============================================================================
// Template Deletion Hook
// ============================================================================

export interface UseDeleteTemplateReturn {
  deleteTemplate: (id: string) => Promise<{ success: boolean }>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
}

export const useDeleteTemplate = (): UseDeleteTemplateReturn => {
  const queryClient = useQueryClient();
  
  const mutation = trpc.templates.deleteTemplate.useMutation({
    onSettled: (_, error, variables) => {
      if (!error) {
      // Remove template from all relevant caches
      queryClient.removeQueries({ queryKey: ['templates', 'getTemplateById', { id: variables.id }] });
      queryClient.removeQueries({ queryKey: ['templates', 'getTemplatePreview', { id: variables.id }] });
      
        // Invalidate template gallery
        queryClient.invalidateQueries({ queryKey: ['templates', 'getTemplateGallery'] });
        queryClient.invalidateQueries({ queryKey: ['templates', 'getPopularTemplates'] });
        queryClient.invalidateQueries({ queryKey: ['templates', 'getCategories'] });
      }
    },
    onError: (error) => {
      console.error('Failed to delete template:', error);
    }
  });

  return {
    deleteTemplate: async (id: string) => mutation.mutateAsync({ id }),
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error as Error | null,
    isSuccess: mutation.isSuccess
  };
};

// ============================================================================
// Template Application Hook
// ============================================================================

export interface UseApplyTemplateReturn {
  applyTemplate: (templateId: string, customization: TemplateCustomization) => Promise<TemplateApplicationResult>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
  result: TemplateApplicationResult | null;
}

export const useApplyTemplate = (): UseApplyTemplateReturn => {
  const queryClient = useQueryClient();
  const [result, setResult] = useState<TemplateApplicationResult | null>(null);
  
  const mutation = trpc.templates.applyTemplate.useMutation({
    onSettled: (applicationResult) => {
      if (applicationResult) {
      setResult(applicationResult);
      
      // Update template usage count optimistically
      const templateId = applicationResult.templateId;
      queryClient.setQueryData(
        ['templates', 'getTemplateById', { id: templateId }],
        (oldData: RaciTemplate | undefined) => {
          if (oldData) {
            return { ...oldData, usageCount: oldData.usageCount + 1 };
          }
          return oldData;
        }
      );
      
        // Invalidate popular templates to reflect usage change
        queryClient.invalidateQueries({ queryKey: ['templates', 'getPopularTemplates'] });
      }
    },
    onError: (error) => {
      console.error('Failed to apply template:', error);
      setResult(null);
    }
  });

  return {
    applyTemplate: (templateId, customization) => 
      mutation.mutateAsync({ templateId, customization }),
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error as Error | null,
    isSuccess: mutation.isSuccess,
    result
  };
};

// ============================================================================
// Template Rating Hook
// ============================================================================

export interface UseRateTemplateReturn {
  rateTemplate: (templateId: string, rating: number, review?: string) => Promise<{ success: boolean }>;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isSuccess: boolean;
}

export const useRateTemplate = (): UseRateTemplateReturn => {
  const queryClient = useQueryClient();
  
  const mutation = trpc.templates.rateTemplate.useMutation({
    onSettled: (_, error, variables) => {
      if (!error) {
      // Update template rating optimistically
      queryClient.setQueryData(
        ['templates', 'getTemplateById', { id: variables.templateId }],
        (oldData: RaciTemplate | undefined) => {
          if (oldData) {
            const currentTotal = oldData.rating * oldData.reviewCount;
            const newReviewCount = oldData.reviewCount + 1;
            const newRating = (currentTotal + variables.rating) / newReviewCount;
            
            return {
              ...oldData,
              rating: Math.round(newRating * 10) / 10,
              reviewCount: newReviewCount
            };
          }
          return oldData;
        }
        );
        
        // Invalidate template gallery to reflect rating change
        queryClient.invalidateQueries({ queryKey: ['templates', 'getTemplateGallery'] });
      }
    },
    onError: (error) => {
      console.error('Failed to rate template:', error);
    }
  });

  return {
    rateTemplate: (templateId, rating, review) => 
      mutation.mutateAsync({ templateId, rating, review }),
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error as Error | null,
    isSuccess: mutation.isSuccess
  };
};

// ============================================================================
// Template Analytics Hook
// ============================================================================

export interface UseTemplateAnalyticsReturn {
  analytics: TemplateAnalytics | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

export const useTemplateAnalytics = (
  templateId: string | undefined,
  period: 'day' | 'week' | 'month' | 'year' = 'month'
): UseTemplateAnalyticsReturn => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch
  } = trpc.templates.getTemplateAnalytics.useQuery(
    { templateId: templateId!, period },
    {
      enabled: !!templateId,
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 15 * 60 * 1000, // 15 minutes
    }
  );

  return {
    analytics: data || null,
    isLoading,
    isError,
    error: error as Error | null,
    refetch
  };
};

// ============================================================================
// Combined Template Management Hook
// ============================================================================

export interface UseTemplateManagementReturn {
  // Gallery
  gallery: UseTemplateGalleryReturn;
  // Popular templates
  popular: UsePopularTemplatesReturn;
  // Categories
  categories: UseTemplateCategoriesReturn;
  // CRUD operations
  create: UseCreateTemplateReturn;
  update: UseUpdateTemplateReturn;
  delete: UseDeleteTemplateReturn;
  // Template application
  apply: UseApplyTemplateReturn;
  // Rating
  rate: UseRateTemplateReturn;
  // Utility functions
  getTemplate: (id: string) => UseTemplateReturn;
  getPreview: (id: string) => UseTemplatePreviewReturn;
  getAnalytics: (id: string, period?: 'day' | 'week' | 'month' | 'year') => UseTemplateAnalyticsReturn;
}

export const useTemplateManagement = (galleryOptions?: UseTemplateGalleryOptions): UseTemplateManagementReturn => {
  const gallery = useTemplateGallery(galleryOptions);
  const popular = usePopularTemplates();
  const categories = useTemplateCategories();
  const create = useCreateTemplate();
  const update = useUpdateTemplate();
  const deleteTemplate = useDeleteTemplate();
  const apply = useApplyTemplate();
  const rate = useRateTemplate();

  const getTemplate = useCallback((id: string) => useTemplate(id), []);
  const getPreview = useCallback((id: string) => useTemplatePreview(id), []);
  const getAnalytics = useCallback((id: string, period?: 'day' | 'week' | 'month' | 'year') => 
    useTemplateAnalytics(id, period), []);

  return {
    gallery,
    popular,
    categories,
    create,
    update,
    delete: deleteTemplate,
    apply,
    rate,
    getTemplate,
    getPreview,
    getAnalytics
  };
};

// ============================================================================
// Template Search Hook
// ============================================================================

export interface UseTemplateSearchReturn {
  searchTemplates: (query: string) => void;
  results: RaciTemplate[];
  isSearching: boolean;
  hasSearched: boolean;
  clearSearch: () => void;
}

export const useTemplateSearch = (): UseTemplateSearchReturn => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hasSearched, setHasSearched] = useState(false);

  const { templates, isLoading } = useTemplateGallery({
    filters: { search: searchQuery || undefined },
    limit: 20,
    enabled: !!searchQuery
  });

  const searchTemplates = useCallback((query: string) => {
    setSearchQuery(query);
    setHasSearched(true);
  }, []);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setHasSearched(false);
  }, []);

  return {
    searchTemplates,
    results: templates,
    isSearching: isLoading,
    hasSearched,
    clearSearch
  };
};

// All types are already exported inline with their definitions