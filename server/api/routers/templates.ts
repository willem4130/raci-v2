/**
 * Templates Router for RACI Matrix Pro
 * 
 * tRPC router for template management with TypeScript type safety,
 * template gallery, preview, creation, and application functionality.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '../trpc-base';
import { CuidSchema } from '../../../lib/validation/schemas';
import {
  RaciTemplateSchema,
  CreateTemplateInputSchema,
  TemplateQuerySchema,
  RaciTemplate,
  CreateTemplateInput,
  TemplateCustomization,
  TemplateApplicationResult,
  TemplatePreview,
  TemplateGalleryResponse,
  TemplateExportResult,
  TemplateImportResult,
  TemplateValidationResult,
  TemplateAnalytics,
  TemplateCategory,
  TemplateComplexity,
  TemplateStatus
} from '../../../types/templates';
import { promises as fs } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

// ============================================================================
// Template Storage & Cache
// ============================================================================

/** In-memory template cache for fast access */
const templateCache = new Map<string, RaciTemplate>();

/** Template usage statistics */
const templateUsageStats = new Map<string, {
  usage: number;
  lastUsed: Date;
  averageRating: number;
  totalRatings: number;
}>();

/** Built-in template file paths */
const BUILTIN_TEMPLATES = {
  'software-development': 'lib/templates/software-development.json',
  'marketing-campaign': 'lib/templates/marketing-campaign.json',
  'product-launch': 'lib/templates/product-launch.json',
  'change-management': 'lib/templates/change-management.json'
} as const;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Load built-in templates from JSON files
 */
const loadBuiltInTemplates = async (): Promise<RaciTemplate[]> => {
  const templates: RaciTemplate[] = [];
  
  for (const [category, filePath] of Object.entries(BUILTIN_TEMPLATES)) {
    try {
      const fullPath = path.join(process.cwd(), filePath);
      const fileContent = await fs.readFile(fullPath, 'utf-8');
      const templateData = JSON.parse(fileContent);
      
      // Convert date strings to Date objects
      templateData.createdAt = new Date(templateData.createdAt);
      templateData.updatedAt = new Date(templateData.updatedAt);
      
      // Handle null organizationId by converting to undefined
      if (templateData.organizationId === null) {
        templateData.organizationId = undefined;
      }
      
      // Validate the template data
      const validatedTemplate = RaciTemplateSchema.parse(templateData);
      templates.push(validatedTemplate as RaciTemplate);
      
      // Cache the template
      templateCache.set(validatedTemplate.id, validatedTemplate as RaciTemplate);
    } catch (error) {
      console.error(`Failed to load template ${category}:`, error);
    }
  }
  
  return templates;
};

/**
 * Initialize template cache with built-in templates
 */
const initializeTemplateCache = async (): Promise<void> => {
  if (templateCache.size === 0) {
    await loadBuiltInTemplates();
  }
};

/**
 * Get template by ID from cache or storage
 */
const getTemplateById = async (id: string): Promise<RaciTemplate | null> => {
  await initializeTemplateCache();
  return templateCache.get(id) || null;
};

/**
 * Get all templates with filtering and pagination
 */
const getTemplatesWithFilters = async (query: {
  filters: any;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}): Promise<TemplateGalleryResponse> => {
  await initializeTemplateCache();
  
  let templates = Array.from(templateCache.values());
  
  // Apply filters
  if (query.filters.category?.length) {
    templates = templates.filter(t => query.filters.category.includes(t.category));
  }
  
  if (query.filters.tags?.length) {
    templates = templates.filter(t => 
      query.filters.tags.some((tag: string) => t.tags.includes(tag))
    );
  }
  
  if (query.filters.complexity?.length) {
    templates = templates.filter(t => query.filters.complexity.includes(t.complexity));
  }
  
  if (query.filters.status?.length) {
    templates = templates.filter(t => query.filters.status.includes(t.status));
  }
  
  if (query.filters.isBuiltIn !== undefined) {
    templates = templates.filter(t => t.isBuiltIn === query.filters.isBuiltIn);
  }
  
  if (query.filters.isPublic !== undefined) {
    templates = templates.filter(t => t.isPublic === query.filters.isPublic);
  }
  
  if (query.filters.minRating) {
    templates = templates.filter(t => t.rating >= query.filters.minRating);
  }
  
  if (query.filters.search) {
    const searchTerm = query.filters.search.toLowerCase();
    templates = templates.filter(t => 
      t.name.toLowerCase().includes(searchTerm) ||
      t.description.toLowerCase().includes(searchTerm) ||
      t.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    );
  }
  
  // Sort templates
  templates.sort((a, b) => {
    let comparison = 0;
    
    switch (query.sortBy) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'category':
        comparison = a.category.localeCompare(b.category);
        break;
      case 'createdAt':
        comparison = a.createdAt.getTime() - b.createdAt.getTime();
        break;
      case 'updatedAt':
        comparison = a.updatedAt.getTime() - b.updatedAt.getTime();
        break;
      case 'usageCount':
        comparison = a.usageCount - b.usageCount;
        break;
      case 'rating':
        comparison = a.rating - b.rating;
        break;
      case 'complexity':
        const complexityOrder = { 'simple': 1, 'moderate': 2, 'complex': 3 };
        comparison = complexityOrder[a.complexity] - complexityOrder[b.complexity];
        break;
      default:
        comparison = 0;
    }
    
    return query.sortOrder === 'desc' ? -comparison : comparison;
  });
  
  // Calculate facets
  const allTemplates = Array.from(templateCache.values());
  const facets = {
    categories: Array.from(new Set(allTemplates.map(t => t.category)))
      .map(category => ({
        category: category as TemplateCategory,
        count: allTemplates.filter(t => t.category === category).length
      })),
    tags: Array.from(new Set(allTemplates.flatMap(t => t.tags)))
      .map(tag => ({
        tag,
        count: allTemplates.filter(t => t.tags.includes(tag)).length
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20),
    complexity: ['simple', 'moderate', 'complex'].map(complexity => ({
      complexity: complexity as TemplateComplexity,
      count: allTemplates.filter(t => t.complexity === complexity).length
    }))
  };
  
  // Paginate results
  const total = templates.length;
  const startIndex = (query.page - 1) * query.limit;
  const paginatedTemplates = templates.slice(startIndex, startIndex + query.limit);
  
  return {
    templates: paginatedTemplates,
    total,
    page: query.page,
    limit: query.limit,
    hasMore: startIndex + query.limit < total,
    facets
  };
};

/**
 * Generate template preview with analysis
 */
const generateTemplatePreview = async (template: RaciTemplate): Promise<TemplatePreview> => {
  // Calculate coverage
  const totalPossibleAssignments = template.tasks.length * template.stakeholders.length;
  const actualAssignments = template.assignments.length;
  const coverage = totalPossibleAssignments > 0 ? (actualAssignments / totalPossibleAssignments) * 100 : 0;
  
  // Task distribution analysis
  const taskDistribution: Record<string, number> = {};
  template.tasks.forEach(task => {
    const category = task.category || 'Other';
    taskDistribution[category] = (taskDistribution[category] || 0) + 1;
  });
  
  // Role distribution analysis
  const roleDistribution = template.assignments.reduce((acc, assignment) => {
    acc[assignment.role] = (acc[assignment.role] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  // Workload analysis
  const workloadAnalysis = template.stakeholders.map(stakeholder => {
    const stakeholderAssignments = template.assignments.filter(a => a.stakeholderId === stakeholder.id);
    const roleBreakdown = stakeholderAssignments.reduce((acc, assignment) => {
      acc[assignment.role] = (acc[assignment.role] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Calculate workload score (weighted: R=3, A=4, C=2, I=1)
    const roleWeights = { R: 3, A: 4, C: 2, I: 1 };
    const workloadScore = Object.entries(roleBreakdown).reduce((score, [role, count]) => {
      return score + (count * (roleWeights[role as keyof typeof roleWeights] || 1));
    }, 0);
    
    return {
      stakeholderId: stakeholder.id,
      stakeholderName: stakeholder.name,
      totalTasks: stakeholderAssignments.length,
      roleBreakdown: roleBreakdown as Record<'R' | 'A' | 'C' | 'I', number>,
      workloadScore
    };
  });
  
  // Complexity score calculation
  const complexityFactors = {
    taskCount: Math.min(template.tasks.length / 10, 3),
    stakeholderCount: Math.min(template.stakeholders.length / 8, 3),
    assignmentDensity: Math.min(coverage / 30, 3),
    dependencyCount: template.tasks.filter(t => t.dependencies?.length).length / template.tasks.length * 3
  };
  const complexityScore = Object.values(complexityFactors).reduce((sum, factor) => sum + factor, 0) / 4;
  
  // Estimated effort calculation
  const totalHours = template.tasks.reduce((sum, task) => sum + (task.estimatedHours || 0), 0);
  const phases = Array.from(new Set(template.tasks.map(t => t.phase).filter(Boolean))) as string[];
  const phaseAnalysis = phases.map(phase => ({
    phase,
    hours: template.tasks
      .filter(t => t.phase === phase)
      .reduce((sum, task) => sum + (task.estimatedHours || 0), 0),
    tasks: template.tasks.filter(t => t.phase === phase).length
  }));
  
  // Validation
  const warnings: TemplatePreview['validation']['warnings'] = [];
  
  // Check for tasks without responsible roles
  template.tasks.forEach(task => {
    const hasResponsible = template.assignments.some(a => a.taskId === task.id && a.role === 'R');
    if (!hasResponsible) {
      warnings.push({
        type: 'missing_responsible',
        message: `Task "${task.name}" has no responsible (R) role assigned`,
        taskId: task.id
      });
    }
    
    // Check for multiple accountable roles
    const accountableCount = template.assignments.filter(a => a.taskId === task.id && a.role === 'A').length;
    if (accountableCount > 1) {
      warnings.push({
        type: 'multiple_accountable',
        message: `Task "${task.name}" has multiple accountable (A) roles assigned`,
        taskId: task.id
      });
    }
  });
  
  // Check for overallocated stakeholders
  workloadAnalysis.forEach(analysis => {
    if (analysis.workloadScore > 15) {
      warnings.push({
        type: 'overallocated_stakeholder',
        message: `Stakeholder "${analysis.stakeholderName}" may be overallocated (workload score: ${analysis.workloadScore})`,
        stakeholderId: analysis.stakeholderId
      });
    }
  });
  
  // Check for orphaned tasks (no assignments at all)
  template.tasks.forEach(task => {
    const hasAssignments = template.assignments.some(a => a.taskId === task.id);
    if (!hasAssignments) {
      warnings.push({
        type: 'orphaned_task',
        message: `Task "${task.name}" has no role assignments`,
        taskId: task.id
      });
    }
  });
  
  return {
    template,
    matrix: {
      tasks: template.tasks,
      stakeholders: template.stakeholders,
      assignments: template.assignments,
      coverage: Math.round(coverage * 100) / 100
    },
    analysis: {
      taskDistribution,
      roleDistribution: roleDistribution as Record<'R' | 'A' | 'C' | 'I', number>,
      workloadAnalysis,
      complexityScore: Math.round(complexityScore * 100) / 100,
      estimatedEffort: {
        totalHours,
        phases: phaseAnalysis
      }
    },
    validation: {
      isValid: warnings.length === 0,
      warnings
    }
  };
};

/**
 * Apply template to create a new project
 */
const applyTemplateToProject = async (
  templateId: string,
  customization: TemplateCustomization,
  userId: string
): Promise<TemplateApplicationResult> => {
  const template = await getTemplateById(templateId);
  if (!template) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'Template not found'
    });
  }
  
  const warnings: string[] = [];
  const errors: string[] = [];
  
  try {
    // This would integrate with your existing project creation system
    // For now, we'll simulate the project creation
    
    const projectId = uuidv4();
    
    // Filter and customize tasks
    const selectedTasks = template.tasks.filter(task => 
      customization.selectedTasks.includes(task.id)
    );
    
    // Apply task customizations
    const customizedTasks = selectedTasks.map(task => {
      const customization_data = customization.taskCustomizations[task.id];
      return customization_data ? { ...task, ...customization_data } : task;
    });
    
    // Add additional tasks
    const additionalTasks = customization.additionalTasks.map((task, index) => ({
      ...task,
      id: `additional-${index + 1}`,
      order: selectedTasks.length + index + 1
    }));
    
    const allTasks = [...customizedTasks, ...additionalTasks];
    
    // Filter and customize stakeholders
    const selectedStakeholders = template.stakeholders.filter(stakeholder => 
      customization.selectedStakeholders.includes(stakeholder.id)
    );
    
    // Apply stakeholder customizations
    const customizedStakeholders = selectedStakeholders.map(stakeholder => {
      const customization_data = customization.stakeholderCustomizations[stakeholder.id];
      return customization_data ? { ...stakeholder, ...customization_data } : stakeholder;
    });
    
    // Add additional stakeholders
    const additionalStakeholders = customization.additionalStakeholders.map((stakeholder, index) => ({
      ...stakeholder,
      id: `additional-stakeholder-${index + 1}`,
      order: selectedStakeholders.length + index + 1
    }));
    
    const allStakeholders = [...customizedStakeholders, ...additionalStakeholders];
    
    // Filter assignments based on selected tasks and stakeholders
    const taskIds = new Set(allTasks.map(t => t.id));
    const stakeholderIds = new Set(allStakeholders.map(s => s.id));
    
    let assignments = template.assignments.filter(assignment => 
      taskIds.has(assignment.taskId) && stakeholderIds.has(assignment.stakeholderId)
    );
    
    // Apply assignment overrides
    assignments = [...assignments, ...customization.assignmentOverrides].filter((assignment, index, self) => 
      index === self.findIndex(a => a.taskId === assignment.taskId && a.stakeholderId === assignment.stakeholderId && a.role === assignment.role)
    );
    
    // Update usage statistics
    const stats = templateUsageStats.get(templateId) || {
      usage: 0,
      lastUsed: new Date(),
      averageRating: template.rating,
      totalRatings: template.reviewCount
    };
    
    stats.usage += 1;
    stats.lastUsed = new Date();
    templateUsageStats.set(templateId, stats);
    
    // Update template usage count in cache
    const cachedTemplate = templateCache.get(templateId);
    if (cachedTemplate) {
      cachedTemplate.usageCount += 1;
    }
    
    return {
      projectId,
      templateId,
      appliedAt: new Date(),
      tasksCreated: allTasks.length,
      stakeholdersCreated: allStakeholders.length,
      assignmentsCreated: assignments.length,
      warnings,
      errors,
      customizations: customization
    };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Unknown error during template application');
    
    return {
      projectId: '',
      templateId,
      appliedAt: new Date(),
      tasksCreated: 0,
      stakeholdersCreated: 0,
      assignmentsCreated: 0,
      warnings,
      errors,
      customizations: customization
    };
  }
};

// ============================================================================
// Templates Router
// ============================================================================

export const templatesRouter = createTRPCRouter({
  /**
   * List all templates (alias for getTemplateGallery)
   */
  list: publicProcedure
    .input(TemplateQuerySchema.optional())
    .query(async ({ input }): Promise<TemplateGalleryResponse> => {
      const queryInput = input || {} as any;
      const transformedInput = {
        filters: {
          category: queryInput.category ? [queryInput.category] : undefined,
          tags: queryInput.tags || undefined,
          complexity: undefined,
          status: undefined,
          isBuiltIn: undefined,
          isPublic: undefined,
          minRating: undefined,
          search: queryInput.search || undefined
        },
        sortBy: queryInput.sortBy || 'name',
        sortOrder: queryInput.sortOrder || 'desc',
        page: queryInput.page || 1,
        limit: queryInput.limit || 10
      };
      
      return await getTemplatesWithFilters(transformedInput);
    }),

  /**
   * Get all templates (alias for getTemplateGallery)
   */
  getAll: publicProcedure
    .input(TemplateQuerySchema.optional())
    .query(async ({ input }): Promise<TemplateGalleryResponse> => {
      const queryInput = input || {} as any;
      const transformedInput = {
        filters: {
          category: queryInput.category ? [queryInput.category] : undefined,
          tags: queryInput.tags || undefined,
          complexity: undefined,
          status: undefined,
          isBuiltIn: undefined,
          isPublic: undefined,
          minRating: undefined,
          search: queryInput.search || undefined
        },
        sortBy: queryInput.sortBy || 'name',
        sortOrder: queryInput.sortOrder || 'desc',
        page: queryInput.page || 1,
        limit: queryInput.limit || 50 // Higher limit for "get all"
      };
      
      return await getTemplatesWithFilters(transformedInput);
    }),
  /**
   * Get template gallery with filtering, sorting, and pagination
   */
  getTemplateGallery: publicProcedure
    .input(TemplateQuerySchema.optional())
    .query(async ({ input }): Promise<TemplateGalleryResponse> => {
      try {
        const inputData = input || {} as any;
        // Transform the flat input into the expected nested structure
        const queryInput = {
          filters: {
            category: inputData.category ? [inputData.category] : undefined,
            tags: inputData.tags || undefined,
            complexity: undefined,
            status: undefined,
            isBuiltIn: undefined,
            isPublic: undefined,
            minRating: undefined,
            search: inputData.search || undefined
          },
          sortBy: inputData.sortBy || 'name',
          sortOrder: inputData.sortOrder || 'desc',
          page: inputData.page || 1,
          limit: inputData.limit || 10
        };
        
        return await getTemplatesWithFilters(queryInput);
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to load template gallery',
          cause: error
        });
      }
    }),

  /**
   * Get template by ID
   */
  getTemplateById: publicProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input }): Promise<RaciTemplate> => {
      const template = await getTemplateById(input.id);
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      return template;
    }),

  /**
   * Get template preview with analysis
   */
  getTemplatePreview: publicProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input }): Promise<TemplatePreview> => {
      const template = await getTemplateById(input.id);
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      
      try {
        return await generateTemplatePreview(template);
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to generate template preview',
          cause: error
        });
      }
    }),

  /**
   * Create new custom template
   */
  createTemplate: protectedProcedure
    .input(CreateTemplateInputSchema)
    .mutation(async ({ input, ctx }): Promise<RaciTemplate> => {
      try {
        const templateId = uuidv4();
        const now = new Date();
        
        // Generate IDs for tasks, stakeholders, and assignments
        const tasksWithIds = input.tasks.map((task, index) => ({
          ...task,
          id: `task-${index + 1}`,
        }));
        
        const stakeholdersWithIds = input.stakeholders.map((stakeholder, index) => ({
          ...stakeholder,
          id: `stakeholder-${index + 1}`,
        }));
        
        const assignmentsWithIds = input.assignments.map((assignment, index) => ({
          ...assignment,
          id: `assignment-${index + 1}`,
        }));
        
        const template: RaciTemplate = {
          id: templateId,
          name: input.name,
          description: input.description,
          category: input.category,
          tags: input.tags,
          isPublic: input.isPublic,
          isBuiltIn: false,
          complexity: input.complexity,
          status: 'draft' as TemplateStatus,
          tasks: tasksWithIds,
          stakeholders: stakeholdersWithIds,
          assignments: assignmentsWithIds,
          metadata: {
            ...input.metadata,
            lastReviewed: now.toISOString(),
            reviewedBy: ctx.user.id
          },
          usageCount: 0,
          rating: 0,
          reviewCount: 0,
          createdAt: now,
          updatedAt: now,
          createdBy: ctx.user.id,
          organizationId: ctx.user.organizationId
        };
        
        // Validate the complete template
        const validatedTemplate = RaciTemplateSchema.parse(template);
        
        // Cache the template
        templateCache.set(templateId, validatedTemplate as RaciTemplate);
        
        return validatedTemplate as RaciTemplate;
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create template',
          cause: error
        });
      }
    }),

  /**
   * Update existing template
   */
  updateTemplate: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      updates: CreateTemplateInputSchema.partial()
    }))
    .mutation(async ({ input, ctx }): Promise<RaciTemplate> => {
      const existingTemplate = await getTemplateById(input.id);
      if (!existingTemplate) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      
      // Check permissions
      if (!existingTemplate.isBuiltIn && existingTemplate.createdBy !== ctx.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot update template created by another user'
        });
      }
      
      if (existingTemplate.isBuiltIn) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot update built-in templates'
        });
      }
      
      try {
        const updatedTemplate = {
          ...existingTemplate,
          ...input.updates,
          id: existingTemplate.id, // Ensure ID cannot be changed
          isBuiltIn: existingTemplate.isBuiltIn, // Ensure built-in status cannot be changed
          createdBy: existingTemplate.createdBy, // Ensure creator cannot be changed
          createdAt: existingTemplate.createdAt, // Ensure creation date cannot be changed
          updatedAt: new Date(),
          metadata: {
            ...existingTemplate.metadata,
            ...input.updates.metadata,
            lastReviewed: new Date().toISOString(),
            reviewedBy: ctx.user.id
          }
        };
        
        const validatedTemplate = RaciTemplateSchema.parse(updatedTemplate);
        templateCache.set(input.id, validatedTemplate as RaciTemplate);
        
        return validatedTemplate as RaciTemplate;
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update template',
          cause: error
        });
      }
    }),

  /**
   * Delete template
   */
  deleteTemplate: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .mutation(async ({ input, ctx }): Promise<{ success: boolean }> => {
      const template = await getTemplateById(input.id);
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      
      if (template.isBuiltIn) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot delete built-in templates'
        });
      }
      
      if (template.createdBy !== ctx.user.id) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot delete template created by another user'
        });
      }
      
      templateCache.delete(input.id);
      templateUsageStats.delete(input.id);
      
      return { success: true };
    }),

  /**
   * Apply template to create new project
   */
  applyTemplate: protectedProcedure
    .input(z.object({
      templateId: CuidSchema,
      customization: z.object({
        projectName: z.string().min(1).max(200),
        projectDescription: z.string().optional(),
        selectedTasks: z.array(z.string()),
        selectedStakeholders: z.array(z.string()),
        taskCustomizations: z.record(z.any()),
        stakeholderCustomizations: z.record(z.any()),
        assignmentOverrides: z.array(z.any()),
        additionalTasks: z.array(z.any()),
        additionalStakeholders: z.array(z.any())
      })
    }))
    .mutation(async ({ input, ctx }): Promise<TemplateApplicationResult> => {
      try {
        return await applyTemplateToProject(
          input.templateId,
          input.customization as TemplateCustomization,
          ctx.user.id
        );
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to apply template',
          cause: error
        });
      }
    }),

  /**
   * Get template categories
   */
  getCategories: publicProcedure
    .query(async (): Promise<Array<{ category: TemplateCategory; count: number }>> => {
      await initializeTemplateCache();
      const templates = Array.from(templateCache.values());
      
      const categories = Array.from(new Set(templates.map(t => t.category)));
      return categories.map(category => ({
        category: category as TemplateCategory,
        count: templates.filter(t => t.category === category).length
      }));
    }),

  /**
   * Get popular templates
   */
  getPopularTemplates: publicProcedure
    .input(z.object({
      limit: z.number().int().positive().max(20).default(10)
    }))
    .query(async ({ input }): Promise<RaciTemplate[]> => {
      await initializeTemplateCache();
      const templates = Array.from(templateCache.values());
      
      return templates
        .sort((a, b) => b.usageCount - a.usageCount)
        .slice(0, input.limit);
    }),

  /**
   * Rate template
   */
  rateTemplate: protectedProcedure
    .input(z.object({
      templateId: CuidSchema,
      rating: z.number().min(1).max(5),
      review: z.string().optional()
    }))
    .mutation(async ({ input, ctx }): Promise<{ success: boolean }> => {
      const template = templateCache.get(input.templateId);
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      
      // Update template rating (simplified - in production, store individual ratings)
      const currentTotal = template.rating * template.reviewCount;
      const newReviewCount = template.reviewCount + 1;
      const newAverage = (currentTotal + input.rating) / newReviewCount;
      
      template.rating = Math.round(newAverage * 10) / 10;
      template.reviewCount = newReviewCount;
      template.updatedAt = new Date();
      
      return { success: true };
    }),

  /**
   * Get template analytics
   */
  getTemplateAnalytics: protectedProcedure
    .input(z.object({
      templateId: CuidSchema,
      period: z.enum(['day', 'week', 'month', 'year']).default('month')
    }))
    .query(async ({ input, ctx }): Promise<TemplateAnalytics> => {
      const template = templateCache.get(input.templateId);
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found'
        });
      }
      
      const stats = templateUsageStats.get(input.templateId) || {
        usage: 0,
        lastUsed: new Date(),
        averageRating: template.rating,
        totalRatings: template.reviewCount
      };
      
      // Simplified analytics - in production, this would query actual usage data
      return {
        templateId: input.templateId,
        period: input.period,
        metrics: {
          totalUsage: stats.usage,
          uniqueUsers: Math.min(stats.usage, stats.usage * 0.8), // Estimate
          successfulApplications: Math.round(stats.usage * 0.9),
          averageCustomizationLevel: 0.3, // 30% customization rate
          averageRating: stats.averageRating,
          conversionRate: 0.75 // 75% of previews result in applications
        },
        trends: [],
        popularCustomizations: []
      };
    }),

  /**
   * Initialize built-in templates (utility endpoint)
   */
  initializeBuiltInTemplates: publicProcedure
    .mutation(async (): Promise<{ initialized: number }> => {
      const templates = await loadBuiltInTemplates();
      return { initialized: templates.length };
    })
});

// Initialize template cache on module load
initializeTemplateCache().catch(console.error);

// Export types for use in other files
export type TemplatesRouter = typeof templatesRouter;