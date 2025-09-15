/**
 * tRPC Server Setup for RACI Matrix Pro
 * 
 * Main router that combines all sub-routers with full type safety.
 * Uses base tRPC utilities to avoid circular dependencies.
 */

import { TRPCError } from '@trpc/server';
import { z } from 'zod';

// Import all validation schemas
import {
  CreateProjectSchema,
  UpdateProjectSchema,
  CreateMatrixSchema,
  UpdateMatrixSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  CreateStakeholderSchema,
  UpdateStakeholderSchema,
  CreateRACIAssignmentSchema,
  UpdateRACIAssignmentSchema,
  BulkRACIAssignmentSchema,
  CreateCommentSchema,
  UpdateCommentSchema,
  PaginationParamsSchema,
  SearchParamsSchema,
  ExportOptionsSchema,
  ValidationResultSchema,
  RACIRoleSchema,
  TaskStatusSchema,
  TaskPrioritySchema,
  ValidationSeveritySchema,
} from '../../lib/validation/schemas';

// Import API types
import type {
  ProjectAPI,
  MatrixAPI,
  TaskAPI,
  StakeholderAPI,
  AssignmentAPI,
  ValidationAPI,
  ExportAPI,
  CommentAPI,
  CollaborationAPI,
  AnalyticsAPI,
} from '../../lib/types/api';

// Import base tRPC utilities to avoid circular dependency
import { 
  createTRPCRouter, 
  protectedProcedure, 
  publicProcedure, 
  prisma,
  createTRPCContext
} from './trpc-base';

// Import CUID validation
import { CuidSchema } from '../../lib/validation/schemas';

// Re-export for API route
export { createTRPCContext };

// Import audit middleware
import createAuditMiddleware from '../middleware/audit';

// ============================================================================
// Constants
// ============================================================================

/** Default pagination page number */
const DEFAULT_PAGE = 1;

/** Default pagination limit */
const DEFAULT_LIMIT = 10;

/** Maximum over-allocation threshold for stakeholders */
const MAX_ALLOCATION_THRESHOLD = 15;

// Import repositories
import { projectRepository } from '../db/repositories/project.repository';
import { matrixRepository } from '../db/repositories/matrix.repository';
import { assignmentRepository } from '../db/repositories/assignment.repository';

// Import organization cleanup service
import { cleanupOrganizationAfterProjectDeletion } from '../../lib/services/organization-cleanup';

// Import routers
import { templatesRouter } from './routers/templates';
import { auditRouter } from './routers/audit';
import { exportRouter } from './routers/export';
import { stakeholderRouter } from './routers/stakeholder';
import { masterRoleRouter } from './routers/master-role';
import { masterDepartmentRouter } from './routers/master-department';
import { projectRoleRouter } from './routers/project-role';
import { projectDepartmentRouter } from './routers/project-department';
import { organizationRouter } from './routers/organization';
import { projectRouter } from './routers/project';

// ============================================================================
// Legacy Project Router Implementation
// ============================================================================
// NOTE: This inline implementation has been moved to ./routers/project.ts
// The new router provides enhanced organization filtering and better structure.
// This code is kept temporarily for reference and will be removed.

const legacyProjectRouterForReference = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        search: z.string().optional(),
        status: z.array(z.string()).optional(),
        organizationId: CuidSchema.optional(),
      }).optional()
    )
    .query(async ({ input, ctx }) => {
      const { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, search, status, organizationId } = input || {};
      
      // Build filter conditions
      const where: any = {};
      if (organizationId) where.organizationId = organizationId;
      if (status && status.length > 0) where.status = { in: status };
      if (search) where.name = { contains: search, mode: 'insensitive' };

      const result = await projectRepository.findManyWithOptions(
        where,
        {
          pagination: {
            skip: (page - 1) * limit,
            take: limit,
          },
          orderBy: { createdAt: 'desc' },
        }
      );

      return {
        projects: result.data,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasMore: result.hasMore,
        },
      };
    }),

  get: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input, ctx }): Promise<ProjectAPI.GetOutput> => {
      const project = await projectRepository.findByIdWithRelations(
        input.id,
        {
          organization: true,
          createdBy: true,
          stakeholders: true,
          tasks: true,
          _count: true,
        }
      );

      if (!project) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Project not found',
        });
      }

      return { project: project as any } as ProjectAPI.GetOutput;
    }),

  create: protectedProcedure
    .input(CreateProjectSchema)
    .mutation(async ({ input, ctx }): Promise<ProjectAPI.CreateOutput> => {
      // Determine organizationId - use provided, user's, or find default org
      let organizationId = input.organizationId || ctx.user.organizationId;
      
      if (!organizationId) {
        // Find the default organization by slug if no org is specified
        const defaultOrg = await prisma.organization.findFirst({
          where: { slug: 'default-org' }
        });
        
        if (!defaultOrg) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'No default organization found. Please specify an organization.',
          });
        }
        
        organizationId = defaultOrg.id;
      }

      const project = await projectRepository.create({
        name: input.name,
        description: input.description ?? null,
        status: input.status || 'planning',
        settings: input.settings,
        organizationId,
        createdById: ctx.user.id,
      });

      return { 
        project: {
          ...project,
          createdBy: project.createdById,
          updatedBy: project.createdById, // In real app, this would be different
          deletedAt: null,
          isDeleted: false,
          startDate: null,
          endDate: null,
        } as any
      };
    }),

  createBlank: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200).trim(),
      description: z.string().max(2000).optional(),
      organizationId: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<ProjectAPI.CreateOutput> => {
      // Determine organizationId - use provided, user's, or find default org
      let organizationId = input.organizationId || ctx.user.organizationId;
      
      if (!organizationId) {
        // Find the default organization by slug if no org is specified
        const defaultOrg = await prisma.organization.findFirst({
          where: { slug: 'default-org' }
        });
        
        if (!defaultOrg) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'No default organization found. Please specify an organization.',
          });
        }
        
        organizationId = defaultOrg.id;
      }

      // Create blank project without any template
      const project = await projectRepository.create({
        name: input.name,
        description: input.description ?? null,
        status: 'planning',
        settings: {},
        organizationId,
        createdById: ctx.user.id,
      });

      return { 
        project: {
          ...project,
          createdBy: project.createdById,
          updatedBy: project.createdById,
          deletedAt: null,
          isDeleted: false,
          startDate: null,
          endDate: null,
        } as any
      };
    }),

  createFromTemplate: protectedProcedure
    .input(z.object({
      templateId: CuidSchema,
      name: z.string().min(1).max(200).trim(),
      description: z.string().max(2000).optional(),
      organizationId: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<ProjectAPI.CreateOutput> => {
      // Get the template from templates router
      let template;
      try {
        template = await templatesRouter.createCaller(ctx).getTemplateById({ id: input.templateId });
      } catch (error) {
        console.error('Template lookup failed:', error);
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `Record with id ${input.templateId} not found`,
        });
      }
      
      if (!template) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: `Record with id ${input.templateId} not found`,
        });
      }

      // Determine organizationId - use provided, user's, or find default org
      let organizationId = input.organizationId || ctx.user.organizationId;
      
      if (!organizationId) {
        // Find the default organization by slug if no org is specified
        const defaultOrg = await prisma.organization.findFirst({
          where: { slug: 'default-org' }
        });
        
        if (!defaultOrg) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'No default organization found. Please specify an organization.',
          });
        }
        
        organizationId = defaultOrg.id;
      }

      // Create the project
      const project = await projectRepository.create({
        name: input.name,
        description: input.description ?? template.description,
        status: 'planning',
        settings: { templateId: input.templateId },
        organizationId,
        createdById: ctx.user.id,
      });

      // Create tasks from template
      const taskInputs = template.tasks.map((task, index) => ({
        name: task.name,
        description: task.description,
        category: task.category,
        priority: task.priority,
        status: 'not_started',
        order: task.order || index,
        projectId: project.id,
        createdById: ctx.user.id,
      }));

      const createdTasks = await matrixRepository.bulkCreateTasks(taskInputs);

      // Create stakeholders from template
      const stakeholderInputs = template.stakeholders.map(stakeholder => ({
        name: stakeholder.name,
        email: null, // Template stakeholders don't have emails
        role: stakeholder.role,
        department: stakeholder.department,
        color: stakeholder.color,
        projectId: project.id,
        createdById: ctx.user.id,
      }));

      const createdStakeholders = await matrixRepository.bulkCreateStakeholders(stakeholderInputs);

      // Create RACI assignments from template
      const assignmentOperations = template.assignments.map(assignment => {
        const task = createdTasks.find(t => template.tasks.findIndex(tt => tt.id === assignment.taskId) === createdTasks.indexOf(t));
        const stakeholder = createdStakeholders.find(s => template.stakeholders.findIndex(ss => ss.id === assignment.stakeholderId) === createdStakeholders.indexOf(s));
        
        if (task && stakeholder) {
          return {
            type: 'create' as const,
            taskId: task.id,
            stakeholderId: stakeholder.id,
            role: assignment.role,
          };
        }
        return null;
      }).filter(Boolean) as any[];

      await matrixRepository.bulkAssignmentOperations(assignmentOperations);

      return { 
        project: {
          ...project,
          createdBy: project.createdById,
          updatedBy: project.createdById,
          deletedAt: null,
          isDeleted: false,
          startDate: null,
          endDate: null,
        } as any
      };
    }),

  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(200).trim().optional(),
      description: z.string().max(2000).nullable().optional(),
      status: z.enum(['planning', 'active', 'completed', 'on_hold', 'cancelled']).optional(),
      startDate: z.date().nullable().optional(),
      endDate: z.date().nullable().optional(),
      organizationId: CuidSchema.nullable().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<ProjectAPI.UpdateOutput> => {
      const { id, ...updateData } = input;
      
      const project = await projectRepository.update(id, updateData);

      return { 
        project: {
          ...project,
          createdBy: project.createdById,
          updatedBy: project.createdById,
          deletedAt: null,
          isDeleted: false,
          startDate: null,
          endDate: null,
        } as any
      };
    }),

  delete: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      force: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<ProjectAPI.DeleteOutput> => {
      const { id, force = false } = input;

      // Get the project to access organizationId before deletion
      const project = await projectRepository.findById(id);
      if (!project) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Project not found',
        });
      }

      const organizationId = project.organizationId;

      if (force) {
        // Hard delete
        await projectRepository.delete(id);
      } else {
        // Soft delete (archive)
        await projectRepository.archive(id);
      }

      // Only trigger organization cleanup for hard deletes
      if (force) {
        // Cleanup organization if it becomes empty after project deletion
        await cleanupOrganizationAfterProjectDeletion(organizationId);
      }

      return { success: true };
    }),
});

// ============================================================================
// Matrix Router
// ============================================================================

const matrixRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        projectId: CuidSchema,
        search: z.string().optional(),
        template: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ input, ctx }): Promise<MatrixAPI.ListOutput> => {
      // TODO: Implement matrix list
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix list not implemented yet',
      });
    }),

  get: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      includeDeleted: z.boolean().optional(),
    }))
    .query(async ({ input, ctx }): Promise<MatrixAPI.GetOutput> => {
      // TODO: Implement matrix retrieval with related data
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix get not implemented yet',
      });
    }),

  create: protectedProcedure
    .input(CreateMatrixSchema)
    .mutation(async ({ input, ctx }): Promise<MatrixAPI.CreateOutput> => {
      // TODO: Implement matrix creation
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix creation not implemented yet',
      });
    }),

  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(200).trim().optional(),
      description: z.string().max(1000).nullable().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<MatrixAPI.UpdateOutput> => {
      // TODO: Implement matrix update
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix update not implemented yet',
      });
    }),

  delete: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      force: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<MatrixAPI.DeleteOutput> => {
      // TODO: Implement matrix deletion
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix deletion not implemented yet',
      });
    }),

  clone: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(200),
      includeAssignments: z.boolean().optional(),
      projectId: CuidSchema.optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<MatrixAPI.CloneOutput> => {
      // TODO: Implement matrix cloning
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix cloning not implemented yet',
      });
    }),

  validate: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input, ctx }): Promise<MatrixAPI.ValidateOutput> => {
      // TODO: Implement matrix validation
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix validation not implemented yet',
      });
    }),

  getTemplates: publicProcedure
    .query(async ({ ctx }): Promise<MatrixAPI.GetTemplatesOutput> => {
      // TODO: Return predefined matrix templates
      return {
        templates: [
          {
            id: 'software_development',
            name: 'Software Development',
            description: 'Standard RACI matrix for software development projects',
            category: 'Technology',
            tasks: [
              {
                name: 'Requirements Analysis',
                description: 'Gather and analyze business requirements',
                category: 'planning',
                priority: 'high',
              },
              {
                name: 'System Design',
                description: 'Create technical architecture and design',
                category: 'planning',
                priority: 'high',
              },
              {
                name: 'Development',
                description: 'Implement features and functionality',
                category: 'development',
                priority: 'medium',
              },
              {
                name: 'Code Review',
                description: 'Review code for quality and standards',
                category: 'review',
                priority: 'medium',
              },
              {
                name: 'Testing',
                description: 'Execute test cases and verify functionality',
                category: 'testing',
                priority: 'high',
              },
              {
                name: 'Deployment',
                description: 'Deploy to production environment',
                category: 'deployment',
                priority: 'critical',
              },
            ],
            stakeholders: [
              {
                name: 'Product Owner',
                role: 'business_owner',
                department: 'product',
              },
              {
                name: 'Project Manager',
                role: 'project_manager',
                department: 'engineering',
              },
              {
                name: 'Tech Lead',
                role: 'architect',
                department: 'engineering',
              },
              {
                name: 'Developer',
                role: 'developer',
                department: 'engineering',
              },
              {
                name: 'QA Engineer',
                role: 'qa_engineer',
                department: 'engineering',
              },
              {
                name: 'DevOps Engineer',
                role: 'developer',
                department: 'operations',
              },
            ],
          },
        ],
      };
    }),
});

// ============================================================================
// Task Router
// ============================================================================

const taskRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        matrixId: CuidSchema,
        search: z.string().optional(),
        category: z.array(z.string()).optional(),
        status: z.array(TaskStatusSchema).optional(),
        priority: z.array(TaskPrioritySchema).optional(),
        assignedTo: CuidSchema.optional(),
      })
    )
    .query(async ({ input, ctx }): Promise<TaskAPI.ListOutput> => {
      // For this implementation, matrixId represents projectId
      const projectId = input.matrixId;
      
      let tasks = await matrixRepository.findTasksByProject(projectId);

      // Apply search filter
      if (input.search) {
        const searchLower = input.search.toLowerCase();
        tasks = tasks.filter(t => 
          t.name.toLowerCase().includes(searchLower) ||
          t.description?.toLowerCase().includes(searchLower)
        );
      }

      // Apply category filter
      if (input.category && input.category.length > 0) {
        tasks = tasks.filter(t => 
          t.category && input.category!.includes(t.category)
        );
      }

      // Apply status filter
      if (input.status && input.status.length > 0) {
        tasks = tasks.filter(t => 
          input.status!.includes(t.status as any)
        );
      }

      // Apply priority filter
      if (input.priority && input.priority.length > 0) {
        tasks = tasks.filter(t => 
          input.priority!.includes(t.priority as any)
        );
      }

      return {
        items: tasks as any,
        page: 1,
        limit: tasks.length,
        total: tasks.length,
        hasNext: false,
        hasPrev: false,
      };
    }),

  get: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input, ctx }): Promise<TaskAPI.GetOutput> => {
      const task = await matrixRepository.findTaskById(input.id);

      if (!task) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Task not found',
        });
      }

      return { 
        task: task as any,
        assignments: [],
        comments: [],
        parentTask: undefined,
        subtasks: [],
      };
    }),

  create: protectedProcedure
    .input(CreateTaskSchema)
    .mutation(async ({ input, ctx }): Promise<TaskAPI.CreateOutput> => {
      const task = await matrixRepository.createTask({
        name: input.name,
        description: input.description,
        category: input.category,
        priority: input.priority || 'medium',
        status: input.status || 'not_started',
        order: input.order || 0,
        projectId: input.matrixId, // Using matrixId as projectId for now
        createdById: ctx.user.id,
      });

      return { task: task as any };
    }),

  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(200).trim().optional(),
      description: z.string().max(2000).nullable().optional(),
      category: z.enum(['planning', 'development', 'testing', 'deployment', 'documentation', 'review', 'approval', 'maintenance', 'other']).optional(),
      priority: TaskPrioritySchema.optional(),
      status: TaskStatusSchema.optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<TaskAPI.UpdateOutput> => {
      const { id, ...updateData } = input;
      
      const task = await matrixRepository.updateTask(id, updateData);

      return { task: task as any };
    }),

  delete: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      force: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<TaskAPI.DeleteOutput> => {
      const { id } = input;
      
      // First delete all assignments for this task
      await assignmentRepository.deleteManyByTask(id);
      
      // Then delete the task
      await matrixRepository.deleteTask(id);

      return { success: true };
    }),

  bulkCreate: protectedProcedure
    .input(z.object({
      matrixId: CuidSchema,
      tasks: z.array(z.object({
        name: z.string().min(1).max(200).trim(),
        description: z.string().max(2000).nullable().optional(),
        category: z.enum(['planning', 'development', 'testing', 'deployment', 'documentation', 'review', 'approval', 'maintenance', 'other']),
        priority: TaskPrioritySchema.default('medium'),
        status: TaskStatusSchema.default('not_started'),
        estimatedHours: z.number().min(0).max(9999).nullable().optional(),
        actualHours: z.number().min(0).max(9999).nullable().optional(),
        startDate: z.date().nullable().optional(),
        endDate: z.date().nullable().optional(),
        parentTaskId: CuidSchema.nullable().optional(),
        order: z.number().int().min(0).default(0),
        tags: z.array(z.string().min(1).max(50)).default([]),
      })).min(1).max(500),
      createdBy: CuidSchema,
    }))
    .mutation(async ({ input, ctx }): Promise<TaskAPI.BulkCreateOutput> => {
      const { matrixId: projectId, tasks } = input;
      
      const taskInputs = tasks.map(task => ({
        name: task.name,
        description: task.description,
        category: task.category,
        priority: task.priority,
        status: task.status,
        dueDate: task.endDate,
        order: task.order,
        projectId,
        createdById: ctx.user.id,
      }));

      const createdTasks = await matrixRepository.bulkCreateTasks(taskInputs);

      return { 
        tasks: createdTasks as any,
        created: createdTasks.length,
        failed: 0,
      };
    }),

  reorder: protectedProcedure
    .input(z.object({
      matrixId: CuidSchema,
      taskIds: z.array(CuidSchema).min(1),
    }))
    .mutation(async ({ input, ctx }): Promise<TaskAPI.ReorderOutput> => {
      const { matrixId: projectId, taskIds } = input;
      
      const taskOrders = taskIds.map((id, index) => ({ id, order: index }));
      const tasks = await matrixRepository.reorderTasks(projectId, taskOrders);

      return { tasks: tasks as any };
    }),

  getCategories: publicProcedure
    .input(z.object({
      matrixId: CuidSchema.optional(),
    }))
    .query(async ({ input, ctx }): Promise<TaskAPI.GetCategoriesOutput> => {
      // TODO: Return available task categories with counts
      return {
        categories: [
          {
            category: 'planning',
            name: 'Planning',
            description: 'Project planning and strategy tasks',
            color: '#3b82f6',
            taskCount: 0,
          },
          {
            category: 'development',
            name: 'Development',
            description: 'Implementation and coding tasks',
            color: '#10b981',
            taskCount: 0,
          },
          {
            category: 'testing',
            name: 'Testing',
            description: 'Quality assurance and testing tasks',
            color: '#f59e0b',
            taskCount: 0,
          },
          {
            category: 'deployment',
            name: 'Deployment',
            description: 'Release and deployment tasks',
            color: '#ef4444',
            taskCount: 0,
          },
          {
            category: 'documentation',
            name: 'Documentation',
            description: 'Documentation and knowledge sharing',
            color: '#8b5cf6',
            taskCount: 0,
          },
        ],
      };
    }),
});

// ============================================================================
// Stakeholder Router - Using Enhanced Implementation
// ============================================================================
// The stakeholder router is imported from ./routers/stakeholder.ts
// and provides full CRUD operations, search, filtering, bulk operations, and validation

// ============================================================================
// Assignment Router
// ============================================================================

const assignmentRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        matrixId: CuidSchema,
        taskId: CuidSchema.optional(),
        stakeholderId: CuidSchema.optional(),
        role: z.array(RACIRoleSchema).optional(),
      })
    )
    .query(async ({ input, ctx }): Promise<AssignmentAPI.ListOutput> => {
      const { taskId, stakeholderId, role } = input;
      
      // Build where conditions
      const where: any = {};
      if (taskId) where.taskId = taskId;
      if (stakeholderId) where.stakeholderId = stakeholderId;
      if (role && role.length > 0) where.role = { in: role };

      const assignments = await assignmentRepository.findManyWithDetails(where);

      return {
        items: assignments as any,
        page: 1,
        limit: assignments.length,
        total: assignments.length,
        hasNext: false,
        hasPrev: false,
      };
    }),

  get: protectedProcedure
    .input(z.object({
      taskId: CuidSchema,
      stakeholderId: CuidSchema,
    }))
    .query(async ({ input, ctx }): Promise<AssignmentAPI.GetOutput> => {
      const assignments = await assignmentRepository.findByTaskAndStakeholder(
        input.taskId,
        input.stakeholderId
      );

      if (assignments.length === 0) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'No assignments found for this task and stakeholder',
        });
      }

      // Return the first assignment for compatibility
      return { 
        assignment: assignments[0] as any,
        task: {} as any, // TODO: Fetch actual task
        stakeholder: {} as any, // TODO: Fetch actual stakeholder
        validationIssues: [],
      };
    }),

  create: protectedProcedure
    .input(CreateRACIAssignmentSchema)
    .mutation(async ({ input, ctx }): Promise<AssignmentAPI.CreateOutput> => {
      const assignment = await assignmentRepository.upsert({
        role: input.role,
        taskId: input.taskId,
        stakeholderId: input.stakeholderId,
      });

      return { 
        assignment: assignment as any,
        validationResult: {
          isValid: true,
          violations: [],
          summary: {
            totalViolations: 0,
            errorCount: 0,
            warningCount: 0,
            infoCount: 0,
          }
        } as any,
      };
    }),

  update: protectedProcedure
    .input(z.object({
      taskId: CuidSchema,
      stakeholderId: CuidSchema,
      role: RACIRoleSchema.optional(),
      // notes: z.string().max(500).nullable().optional(), // Remove - not in schema
      // confidence: z.number().int().min(1).max(5).optional(), // Remove - not in schema
    }))
    .mutation(async ({ input, ctx }): Promise<AssignmentAPI.UpdateOutput> => {
      const { taskId, stakeholderId, role } = input;
      
      if (!role) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Role is required for assignment update',
        });
      }

      // Use upsert to handle both create and update cases
      const assignment = await assignmentRepository.upsert({
        taskId,
        stakeholderId,
        role,
        matrixId: undefined, // Not needed for upsert
        // Remove notes and confidence - not in current schema
      });

      return { 
        assignment: assignment as any,
        validationResult: {
          isValid: true,
          violations: [],
          summary: {
            totalViolations: 0,
            errorCount: 0,
            warningCount: 0,
            infoCount: 0,
          }
        } as any,
      };
    }),

  delete: protectedProcedure
    .input(z.object({
      taskId: CuidSchema,
      stakeholderId: CuidSchema,
    }))
    .mutation(async ({ input, ctx }): Promise<AssignmentAPI.DeleteOutput> => {
      try {
        await assignmentRepository.deleteByTaskAndStakeholder(
          input.taskId,
          input.stakeholderId
        );

        return { 
          success: true,
          validationResult: {
            isValid: true,
            violations: [],
            summary: {
              totalViolations: 0,
              errorCount: 0,
              warningCount: 0,
              infoCount: 0,
            }
          } as any,
        };
      } catch (error) {
        // If assignment doesn't exist, that's OK - consider it already deleted
        if (error instanceof Error && error.message.includes('not found')) {
          return { 
            success: true,
            validationResult: {
              isValid: true,
              violations: [],
              summary: {
                totalViolations: 0,
                errorCount: 0,
                warningCount: 0,
                infoCount: 0,
              }
            } as any,
          };
        }
        throw error;
      }
    }),

  bulkAssign: protectedProcedure
    .input(BulkRACIAssignmentSchema)
    .mutation(async ({ input, ctx }): Promise<AssignmentAPI.BulkAssignOutput> => {
      const operations = input.assignments.map(assignment => ({
        type: 'create' as const,
        taskId: assignment.taskId,
        stakeholderId: assignment.stakeholderId,
        role: assignment.role,
      }));

      const results = await matrixRepository.bulkAssignmentOperations(operations);

      return { 
        assignments: results as any,
        created: results.length,
        updated: 0,
        validationResult: {
          isValid: true,
          violations: [],
          summary: {
            totalViolations: 0,
            errorCount: 0,
            warningCount: 0,
            infoCount: 0,
          }
        } as any,
      };
    }),

  getMatrix: protectedProcedure
    .input(z.object({ matrixId: CuidSchema }))
    .query(async ({ input, ctx }): Promise<AssignmentAPI.GetMatrixAssignmentsOutput> => {
      // For this implementation, matrixId represents projectId
      const projectId = input.matrixId;
      
      const matrixData = await matrixRepository.getFullMatrix(projectId);

      return {
        assignments: matrixData.assignments as any,
        matrix: {
          matrixId: projectId,
          tasks: matrixData.tasks as any,
          stakeholders: matrixData.stakeholders as any,
          assignments: {},
        } as any,
      };
    }),
});

// ============================================================================
// Validation Router
// ============================================================================

const validationRouter = createTRPCRouter({
  validateMatrix: protectedProcedure
    .input(z.object({
      matrixId: CuidSchema,
      includeWarnings: z.boolean().optional(),
    }))
    .query(async ({ input, ctx }): Promise<ValidationAPI.ValidateMatrixOutput> => {
      const { matrixId: projectId } = input;
      
      const validation = await matrixRepository.validateAccountabilityRules(projectId);

      return {
        validationResult: {
          matrixId: projectId,
          isValid: validation.isValid,
          validatedAt: new Date(),
          issues: validation.violations.map(v => ({
            id: v.taskId,
            ruleType: 'single_accountable' as const,
            severity: 'error' as const,
            message: v.issue,
            taskId: v.taskId,
            stakeholderId: undefined,
            suggestions: [],
          })),
          summary: {
            totalIssues: validation.violations.length,
            errorCount: validation.violations.length,
            warningCount: 0,
            infoCount: 0,
            tasksWithIssues: validation.violations.length,
            stakeholdersWithIssues: 0,
            complianceScore: validation.isValid ? 100 : 0,
          },
        } as any,
      };
    }),

  validateAssignment: protectedProcedure
    .input(z.object({
      taskId: CuidSchema,
      stakeholderId: CuidSchema,
      role: RACIRoleSchema,
    }))
    .query(async ({ input, ctx }): Promise<ValidationAPI.ValidateAssignmentOutput> => {
      const { taskId, stakeholderId, role } = input;
      
      // Basic validation - check if assignment would create conflicts
      const existingAssignment = await assignmentRepository.findByTaskAndStakeholder(taskId, stakeholderId);
      
      const violations = [];
      
      // If this is an 'A' role, check if there's already an accountable person
      if (role === 'A') {
        const taskAssignments = await assignmentRepository.findMany({ taskId });
        const accountableCount = taskAssignments.filter(a => a.role === 'A').length;
        
        if (accountableCount > 0 && !existingAssignment) {
          violations.push({
            id: `${taskId}-${stakeholderId}`,
            type: 'error' as const,
            severity: 'high' as const,
            message: 'Task already has an accountable person assigned',
            field: 'role',
            entityType: 'assignment' as const,
            entityId: `${taskId}-${stakeholderId}`,
            rule: 'SINGLE_ACCOUNTABLE',
            details: {
              currentAccountableCount: accountableCount,
            },
          });
        }
      }

      return {
        isValid: violations.length === 0,
        issues: violations.map(v => v.message),
        suggestions: [],
      };
    }),

  getRules: publicProcedure
    .query(async ({ ctx }): Promise<ValidationAPI.GetValidationRulesOutput> => {
      // TODO: Return available validation rules
      return {
        rules: [
          {
            id: 'single_accountable',
            name: 'Single Accountable',
            description: 'Each task must have exactly one accountable person',
            severity: 'error',
            category: 'RACI Rules',
            isEnabled: true,
          },
          {
            id: 'required_responsible',
            name: 'Required Responsible',
            description: 'Each task must have at least one responsible person',
            severity: 'error',
            category: 'RACI Rules',
            isEnabled: true,
          },
          {
            id: 'no_assignments',
            name: 'No Assignments',
            description: 'Tasks should have at least one assignment',
            severity: 'warning',
            category: 'Completeness',
            isEnabled: true,
          },
        ],
      };
    }),
});

// ============================================================================
// Comment Router
// ============================================================================

const commentRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        taskId: CuidSchema.optional(),
        stakeholderId: CuidSchema.optional(),
        assignmentId: CuidSchema.optional(),
        isResolved: z.boolean().optional(),
      })
    )
    .query(async ({ input, ctx }): Promise<CommentAPI.ListOutput> => {
      // TODO: Implement comment list
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Comment list not implemented yet',
      });
    }),

  create: protectedProcedure
    .input(CreateCommentSchema)
    .mutation(async ({ input, ctx }): Promise<CommentAPI.CreateOutput> => {
      // TODO: Implement comment creation
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Comment creation not implemented yet',
      });
    }),

  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      content: z.string().min(1).max(2000).trim().optional(),
      isResolved: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }): Promise<CommentAPI.UpdateOutput> => {
      // TODO: Implement comment update
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Comment update not implemented yet',
      });
    }),

  delete: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .mutation(async ({ input, ctx }): Promise<CommentAPI.DeleteOutput> => {
      // TODO: Implement comment deletion
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Comment deletion not implemented yet',
      });
    }),
});

// ============================================================================
// Analytics Router
// ============================================================================

const analyticsRouter = createTRPCRouter({
  getMatrixStats: protectedProcedure
    .input(z.object({
      matrixId: CuidSchema,
      dateRange: z.object({
        start: z.date(),
        end: z.date(),
      }).optional(),
    }))
    .query(async ({ input, ctx }): Promise<AnalyticsAPI.GetMatrixStatsOutput> => {
      // TODO: Implement matrix analytics
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Matrix analytics not implemented yet',
      });
    }),

  getProjectStats: protectedProcedure
    .input(z.object({ projectId: CuidSchema }))
    .query(async ({ input, ctx }): Promise<AnalyticsAPI.GetProjectStatsOutput> => {
      // TODO: Implement project analytics
      throw new TRPCError({
        code: 'NOT_IMPLEMENTED',
        message: 'Project analytics not implemented yet',
      });
    }),
});

// ============================================================================
// Main App Router
// ============================================================================

/**
 * Main tRPC router combining all sub-routers
 * This is the primary API contract for the RACI Matrix Pro application
 */
export const appRouter = createTRPCRouter({
  // Core entity routers
  project: projectRouter,
  matrix: matrixRouter,
  task: taskRouter,
  stakeholder: stakeholderRouter,
  assignment: assignmentRouter,
  organization: organizationRouter,

  // Role and Department management routers
  masterRole: masterRoleRouter,
  masterDepartment: masterDepartmentRouter,
  projectRole: projectRoleRouter,
  projectDepartment: projectDepartmentRouter,

  // Feature routers
  validation: validationRouter,
  templates: templatesRouter,
  comment: commentRouter,
  analytics: analyticsRouter,
  audit: auditRouter,
  export: exportRouter,

  // Health check - support both query and mutation for flexibility
  health: publicProcedure
    .query(() => {
      return {
        status: 'ok',
        timestamp: new Date(),
        version: '1.0.0',
      };
    }),

  // Health check mutation for POST requests
  healthMutation: publicProcedure
    .mutation(() => {
      return {
        status: 'ok',
        timestamp: new Date(),
        version: '1.0.0',
      };
    }),

  // Legacy organization list endpoint for backward compatibility
  organizations: publicProcedure
    .query(async () => {
      const organizations = await prisma.organization.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: 'asc' },
      });

      return { organizations };
    }),
});

// Context function already exported at the top of file

// Export types for client-side usage
export type AppRouter = typeof appRouter;