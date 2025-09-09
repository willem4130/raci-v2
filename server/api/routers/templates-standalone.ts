/**
 * Standalone Templates Router for RACI Matrix Pro
 * 
 * Independent tRPC router for template management that doesn't create circular dependencies.
 * This router is self-contained and can be safely imported by the main trpc router.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { initTRPC } from '@trpc/server';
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
  TemplateCategory,
  TemplateAnalytics,
  TemplateVersionInfo,
} from '../../../types/templates';
import { readFileSync } from 'fs';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';

// Initialize tRPC instance for this router
const t = initTRPC.create();
const publicProcedure = t.procedure;
const protectedProcedure = t.procedure; // In real app, add auth middleware

// Template storage (in production, use database)
const templateCache = new Map<string, RaciTemplate>();
const customTemplates = new Map<string, RaciTemplate>();
const templateAnalytics = new Map<string, TemplateAnalytics>();

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Load template from JSON file
 */
const loadTemplateFromFile = (fileName: string): RaciTemplate => {
  try {
    // Use absolute path from project root
    const filePath = join('/Users/willemvandenberg/Development/SSO/RACI/RACI_V2', 'lib', 'templates', fileName);
    console.log(`Loading template from: ${filePath}`);
    const jsonContent = readFileSync(filePath, 'utf-8');
    const template = JSON.parse(jsonContent);
    
    // Validate template structure
    const validatedTemplate = RaciTemplateSchema.parse(template);
    console.log(`Successfully loaded template: ${template.name}`);
    return validatedTemplate;
  } catch (error) {
    console.error(`Failed to load template ${fileName}:`, error);
    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: `Failed to load template: ${fileName}`,
      cause: error,
    });
  }
};

/**
 * Load all pre-built templates
 */
const loadPrebuiltTemplates = (): RaciTemplate[] => {
  console.log('Loading pre-built templates with static data...');
  
  // For now, create a simple static template to test the system
  const demoTemplate: RaciTemplate = {
    id: '7a6b5c4d-3e2f-4a5b-8c9d-1e2f3a4b5c6d',
    name: 'Software Development Project',
    description: 'Comprehensive RACI template for software development projects',
    category: 'software-development',
    tags: ['software', 'agile', 'development'],
    isPublic: true,
    isBuiltIn: true,
    complexity: 'complex',
    status: 'active',
    tasks: [
      {
        id: 'task-001',
        name: 'Project Planning',
        description: 'Define project scope and requirements',
        category: 'Planning',
        priority: 'critical',
        estimatedHours: 40,
        tags: ['planning'],
        order: 1,
        metadata: {
          phase: 'planning',
          deliverables: ['Project Charter', 'Requirements Document']
        }
      },
      {
        id: 'task-002',
        name: 'System Design',
        description: 'Create technical architecture',
        category: 'Design',
        priority: 'high',
        estimatedHours: 60,
        tags: ['design', 'architecture'],
        order: 2,
        metadata: {
          phase: 'design',
          deliverables: ['Technical Specification', 'Architecture Diagram']
        }
      }
    ],
    stakeholders: [
      {
        id: 'stakeholder-001',
        name: 'Product Owner',
        role: 'business_owner',
        department: 'product',
        email: 'po@company.com',
        color: '#3b82f6'
      },
      {
        id: 'stakeholder-002',
        name: 'Tech Lead',
        role: 'architect',
        department: 'engineering',
        email: 'techlead@company.com',
        color: '#10b981'
      }
    ],
    assignments: [
      {
        id: 'assignment-001',
        taskId: 'task-001',
        stakeholderId: 'stakeholder-001',
        role: 'A'
      },
      {
        id: 'assignment-002',
        taskId: 'task-001',
        stakeholderId: 'stakeholder-002',
        role: 'C'
      },
      {
        id: 'assignment-003',
        taskId: 'task-002',
        stakeholderId: 'stakeholder-002',
        role: 'R'
      },
      {
        id: 'assignment-004',
        taskId: 'task-002',
        stakeholderId: 'stakeholder-001',
        role: 'A'
      }
    ],
    metadata: {
      author: 'System',
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: ['software', 'agile', 'development'],
    }
  };

  const templates: RaciTemplate[] = [demoTemplate];
  
  // Cache the templates
  templates.forEach(template => {
    templateCache.set(template.id, template);
    console.log(`Cached template: ${template.name}`);
  });

  console.log(`Loaded ${templates.length} templates successfully`);
  return templates;
};

/**
 * Generate template preview with analysis
 */
const generateTemplatePreview = (template: RaciTemplate): TemplatePreview => {
  const stakeholderCount = template.stakeholders.length;
  const taskCount = template.tasks.length;
  const assignmentCount = template.assignments.length;
  
  // Calculate role distribution
  const roleDistribution = template.assignments.reduce((acc, assignment) => {
    acc[assignment.role] = (acc[assignment.role] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Calculate completion estimate based on task complexity
  const estimatedHours = template.tasks.reduce((total, task) => {
    return total + (task.metadata?.estimatedHours || 8); // Default 8 hours per task
  }, 0);

  // Analyze workload distribution
  const workloadAnalysis = template.stakeholders.map(stakeholder => {
    const stakeholderAssignments = template.assignments.filter(a => a.stakeholderId === stakeholder.id);
    const responsibleCount = stakeholderAssignments.filter(a => a.role === 'R').length;
    const accountableCount = stakeholderAssignments.filter(a => a.role === 'A').length;
    const consultedCount = stakeholderAssignments.filter(a => a.role === 'C').length;
    const informedCount = stakeholderAssignments.filter(a => a.role === 'I').length;
    
    const workloadScore = (responsibleCount * 3) + (accountableCount * 4) + (consultedCount * 2) + (informedCount * 1);
    
    return {
      stakeholderId: stakeholder.id,
      stakeholderName: stakeholder.name,
      totalTasks: stakeholderAssignments.length,
      responsibleTasks: responsibleCount,
      accountableTasks: accountableCount,
      consultedTasks: consultedCount,
      informedTasks: informedCount,
      workloadScore,
      isOverallocated: workloadScore > 15,
    };
  });

  // Identify potential issues
  const validationWarnings: string[] = [];
  
  // Check for tasks without accountable person
  const tasksWithoutAccountable = template.tasks.filter(task => {
    const taskAssignments = template.assignments.filter(a => a.taskId === task.id);
    return !taskAssignments.some(a => a.role === 'A');
  });
  
  if (tasksWithoutAccountable.length > 0) {
    validationWarnings.push(`${tasksWithoutAccountable.length} task(s) missing accountable person`);
  }

  // Check for overallocated stakeholders
  const overallocated = workloadAnalysis.filter(w => w.isOverallocated);
  if (overallocated.length > 0) {
    validationWarnings.push(`${overallocated.length} stakeholder(s) may be overallocated`);
  }

  return {
    id: template.id,
    name: template.name,
    description: template.description,
    category: template.category,
    metadata: template.metadata || {
      author: 'System',
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: template.tags || [],
    },
    stats: {
      stakeholderCount,
      taskCount,
      assignmentCount,
      estimatedHours,
      complexity: taskCount > 15 ? 'high' : taskCount > 8 ? 'medium' : 'low',
    },
    analysis: {
      roleDistribution,
      workloadAnalysis,
      validationWarnings,
      completenessScore: Math.round(((assignmentCount / (taskCount * stakeholderCount)) * 100)),
    },
    matrix: {
      tasks: template.tasks.map(task => ({
        id: task.id,
        name: task.name,
        category: task.category,
        priority: task.priority,
      })),
      stakeholders: template.stakeholders.map(stakeholder => ({
        id: stakeholder.id,
        name: stakeholder.name,
        role: stakeholder.role,
        department: stakeholder.department,
      })),
      assignments: template.assignments,
    },
  };
};

/**
 * Apply template to create project structure
 */
const applyTemplateToProject = (
  template: RaciTemplate,
  customization: TemplateCustomization
): TemplateApplicationResult => {
  const { projectName, projectDescription, customizations } = customization;
  
  // Apply customizations to template
  let customizedTasks = [...template.tasks];
  let customizedStakeholders = [...template.stakeholders];
  let customizedAssignments = [...template.assignments];

  // Apply task customizations
  if (customizations.excludedTasks) {
    customizedTasks = customizedTasks.filter(task => 
      !customizations.excludedTasks!.includes(task.id)
    );
    customizedAssignments = customizedAssignments.filter(assignment =>
      !customizations.excludedTasks!.includes(assignment.taskId)
    );
  }

  // Apply stakeholder customizations
  if (customizations.excludedStakeholders) {
    customizedStakeholders = customizedStakeholders.filter(stakeholder =>
      !customizations.excludedStakeholders!.includes(stakeholder.id)
    );
    customizedAssignments = customizedAssignments.filter(assignment =>
      !customizations.excludedStakeholders!.includes(assignment.stakeholderId)
    );
  }

  // Apply stakeholder role mappings
  if (customizations.stakeholderMappings) {
    customizedStakeholders = customizedStakeholders.map(stakeholder => ({
      ...stakeholder,
      name: customizations.stakeholderMappings![stakeholder.id]?.name || stakeholder.name,
      email: customizations.stakeholderMappings![stakeholder.id]?.email || stakeholder.email,
      role: customizations.stakeholderMappings![stakeholder.id]?.role || stakeholder.role,
      department: customizations.stakeholderMappings![stakeholder.id]?.department || stakeholder.department,
    }));
  }

  // Generate new project structure
  const projectId = uuidv4();
  
  const result: TemplateApplicationResult = {
    success: true,
    projectId,
    templateId: template.id,
    projectName,
    projectDescription,
    createdResources: {
      tasks: customizedTasks.length,
      stakeholders: customizedStakeholders.length,
      assignments: customizedAssignments.length,
    },
    projectStructure: {
      project: {
        id: projectId,
        name: projectName,
        description: projectDescription,
        status: 'active',
        templateId: template.id,
        createdAt: new Date().toISOString(),
      },
      tasks: customizedTasks,
      stakeholders: customizedStakeholders,
      assignments: customizedAssignments,
    },
    warnings: [],
    customizations: customization,
  };

  // Update template analytics
  const analytics = templateAnalytics.get(template.id) || {
    templateId: template.id,
    totalUses: 0,
    successfulApplications: 0,
    averageCustomizationRate: 0,
    popularCustomizations: [],
    lastUsed: new Date().toISOString(),
  };

  analytics.totalUses += 1;
  analytics.successfulApplications += 1;
  analytics.lastUsed = new Date().toISOString();
  
  templateAnalytics.set(template.id, analytics);

  return result;
};

// ============================================================================
// Templates Router
// ============================================================================

export const templatesRouter = t.router({
  /**
   * Get template gallery with filtering and search
   */
  getTemplateGallery: publicProcedure
    .input(TemplateQuerySchema)
    .query(async ({ input }): Promise<TemplateGalleryResponse> => {
      try {
        console.log('getTemplateGallery called with input:', input);
        
        // Load pre-built templates if not cached
        if (templateCache.size === 0) {
          console.log('Loading pre-built templates...');
          loadPrebuiltTemplates();
          console.log('Template cache size after loading:', templateCache.size);
        } else {
          console.log('Using cached templates, cache size:', templateCache.size);
        }

        // Get all templates (pre-built + custom)
        let allTemplates = [
          ...Array.from(templateCache.values()),
          ...Array.from(customTemplates.values()),
        ];

        // Apply filters
        if (input.category && input.category !== 'all') {
          allTemplates = allTemplates.filter(t => t.category === input.category);
        }

        if (input.search) {
          const searchLower = input.search.toLowerCase();
          allTemplates = allTemplates.filter(t =>
            t.name.toLowerCase().includes(searchLower) ||
            t.description.toLowerCase().includes(searchLower) ||
            (t.tags || []).some(tag => tag.toLowerCase().includes(searchLower))
          );
        }

        if (input.tags && input.tags.length > 0) {
          allTemplates = allTemplates.filter(t =>
            input.tags!.some(tag => (t.tags || []).includes(tag))
          );
        }

        // Apply sorting
        if (input.sortBy) {
          allTemplates.sort((a, b) => {
            switch (input.sortBy) {
              case 'name':
                return a.name.localeCompare(b.name);
              case 'category':
                return a.category.localeCompare(b.category);
              case 'popularity':
                const aUses = templateAnalytics.get(a.id)?.totalUses || 0;
                const bUses = templateAnalytics.get(b.id)?.totalUses || 0;
                return bUses - aUses;
              case 'complexity':
                return a.tasks.length - b.tasks.length;
              case 'recent':
              default:
                const aDate = a.metadata?.updatedAt || a.metadata?.createdAt || '';
                const bDate = b.metadata?.updatedAt || b.metadata?.createdAt || '';
                return new Date(bDate).getTime() - new Date(aDate).getTime();
            }
          });
        }

        // Apply pagination
        const total = allTemplates.length;
        const page = input.page || 1;
        const limit = input.limit || 10;
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + limit;
        const paginatedTemplates = allTemplates.slice(startIndex, endIndex);

        // Get available categories
        const categories = Array.from(new Set(allTemplates.map(t => t.category)));
        const availableTags = Array.from(new Set(
          allTemplates.flatMap(t => t.tags || [])
        ));

        return {
          templates: paginatedTemplates,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: endIndex < total,
          },
          filters: {
            categories: categories.map(cat => ({ value: cat, label: cat, count: allTemplates.filter(t => t.category === cat).length })),
            tags: availableTags.map(tag => ({ value: tag, label: tag, count: allTemplates.filter(t => (t.tags || []).includes(tag)).length })),
          },
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to load template gallery',
          cause: error,
        });
      }
    }),

  /**
   * Get template preview with analysis
   */
  getTemplatePreview: publicProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ input }): Promise<TemplatePreview> => {
      const template = templateCache.get(input.id) || customTemplates.get(input.id);
      
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found',
        });
      }

      return generateTemplatePreview(template);
    }),

  /**
   * Apply template to create new project
   */
  applyTemplate: protectedProcedure
    .input(z.object({
      templateId: z.string().uuid(),
      customization: z.object({
        projectName: z.string().min(1).max(200),
        projectDescription: z.string().max(1000).optional(),
        customizations: z.object({
          excludedTasks: z.array(z.string().uuid()).optional(),
          excludedStakeholders: z.array(z.string().uuid()).optional(),
          stakeholderMappings: z.record(z.string().uuid(), z.object({
            name: z.string().min(1).max(100).optional(),
            email: z.string().email().optional(),
            role: z.string().optional(),
            department: z.string().optional(),
          })).optional(),
          customTasks: z.array(z.object({
            name: z.string().min(1).max(200),
            description: z.string().max(1000).optional(),
            category: z.string(),
            priority: z.enum(['low', 'medium', 'high', 'critical']),
          })).optional(),
        }),
      }),
    }))
    .mutation(async ({ input }): Promise<TemplateApplicationResult> => {
      const template = templateCache.get(input.templateId) || customTemplates.get(input.templateId);
      
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found',
        });
      }

      try {
        return applyTemplateToProject(template, input.customization);
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to apply template',
          cause: error,
        });
      }
    }),

  /**
   * Create custom template
   */
  createTemplate: protectedProcedure
    .input(CreateTemplateInputSchema)
    .mutation(async ({ input }): Promise<{ template: RaciTemplate }> => {
      try {
        const templateId = uuidv4();
        
        const newTemplate: RaciTemplate = {
          id: templateId,
          name: input.name,
          description: input.description,
          category: input.category,
          tags: input.tags || [],
          tasks: input.tasks.map(task => ({
            ...task,
            id: task.id || uuidv4(),
          })),
          stakeholders: input.stakeholders.map(stakeholder => ({
            ...stakeholder,
            id: stakeholder.id || uuidv4(),
          })),
          assignments: input.assignments,
          isCustom: true,
          metadata: {
            author: 'User', // In real app, use actual user info
            version: '1.0.0',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            tags: input.tags || [],
          },
        };

        // Validate template
        const validatedTemplate = RaciTemplateSchema.parse(newTemplate);
        
        // Store custom template
        customTemplates.set(templateId, validatedTemplate);

        return { template: validatedTemplate };
      } catch (error) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Invalid template data',
          cause: error,
        });
      }
    }),

  /**
   * Get template analytics
   */
  getTemplateAnalytics: protectedProcedure
    .input(z.object({ templateId: z.string().uuid() }))
    .query(async ({ input }): Promise<TemplateAnalytics> => {
      const analytics = templateAnalytics.get(input.templateId);
      
      if (!analytics) {
        return {
          templateId: input.templateId,
          totalUses: 0,
          successfulApplications: 0,
          averageCustomizationRate: 0,
          popularCustomizations: [],
          lastUsed: new Date().toISOString(),
        };
      }

      return analytics;
    }),

  /**
   * Delete custom template
   */
  deleteTemplate: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }): Promise<{ success: boolean }> => {
      const template = customTemplates.get(input.id);
      
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Template not found',
        });
      }

      if (!template.isCustom) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Cannot delete pre-built templates',
        });
      }

      customTemplates.delete(input.id);
      templateAnalytics.delete(input.id);

      return { success: true };
    }),
});

// Export the router type for use in other files
export type TemplatesRouter = typeof templatesRouter;