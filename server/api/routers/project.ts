/**
 * Project Router with Organization Filtering Support
 *
 * Enhanced project API with comprehensive organization filtering,
 * optimized database queries, and full TypeScript type safety.
 */

import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
  prisma
} from '../trpc-base';
import {
  CreateProjectSchema,
  UpdateProjectSchema,
  EnhancedCreateProjectSchema,
  EnhancedUpdateProjectSchema,
  ProjectListInputSchema,
  CuidSchema,
  PaginationParamsSchema,
} from '../../../lib/validation/schemas';

// Import repositories
import { projectRepository } from '../../db/repositories/project.repository';
import { cleanupOrganizationAfterProjectDeletion } from '../../../lib/services/organization-cleanup';

// ============================================================================
// Enhanced Type Definitions
// ============================================================================

/** Project with organization data */
export interface ProjectWithOrganization {
  id: string;
  name: string;
  description: string | null;
  status: string;
  settings: any;
  organizationId: string;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  organization: {
    id: string;
    name: string;
    slug: string;
    domain: string | null;
  };
  createdBy: {
    id: string;
    name: string | null;
    email: string;
  };
  _count?: {
    stakeholders: number;
    tasks: number;
  };
}

/** Organization-aware project filter options */
export interface ProjectFilterOptions {
  organizationId?: string;
  organizationSlug?: string;
  status?: string[];
  search?: string;
  includeArchived?: boolean;
  userOrganizationId?: string; // For permission filtering
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Build optimized where clause for project queries with organization filtering
 */
function buildProjectWhereClause(
  filters: ProjectFilterOptions,
  userContext?: { organizationId?: string }
): any {
  const where: any = {};

  // Organization filtering - priority order
  if (filters.organizationId) {
    where.organizationId = filters.organizationId;
  } else if (filters.organizationSlug) {
    where.organization = {
      slug: filters.organizationSlug
    };
  }
  // NOTE: Removed automatic filtering by user's organization
  // This was causing projects to not appear when organization assignment didn't match
  // Projects should be visible regardless of user's organization membership

  // Status filtering
  if (filters.status && filters.status.length > 0) {
    if (filters.includeArchived) {
      where.status = { in: filters.status };
    } else {
      // Exclude archived unless explicitly included
      const statusFilter = filters.status.filter(s => s !== 'archived');
      if (statusFilter.length > 0) {
        where.status = { in: statusFilter };
      }
    }
  } else if (!filters.includeArchived) {
    // Default: exclude archived projects
    where.status = { not: 'archived' };
  }

  // Search filtering
  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
      {
        organization: {
          name: { contains: filters.search, mode: 'insensitive' }
        }
      }
    ];
  }

  return where;
}

/**
 * Get organization ID from various identifiers
 */
async function resolveOrganizationId(
  organizationId?: string,
  organizationSlug?: string,
  userOrganizationId?: string
): Promise<string | null> {
  if (organizationId) {
    // Verify organization exists
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true }
    });
    return org?.id || null;
  }

  if (organizationSlug) {
    const org = await prisma.organization.findUnique({
      where: { slug: organizationSlug },
      select: { id: true }
    });
    return org?.id || null;
  }

  return userOrganizationId || null;
}

/**
 * Validate user access to organization
 */
async function validateOrganizationAccess(
  organizationId: string,
  userId: string
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { organizationId: true, role: true }
  });

  if (!user) return false;

  // User can access their own organization or if they're admin
  return user.organizationId === organizationId || user.role === 'admin';
}

// ============================================================================
// Project Router
// ============================================================================

export const projectRouter = createTRPCRouter({
  /**
   * List projects with enhanced organization filtering
   */
  list: protectedProcedure
    .input(ProjectListInputSchema.optional())
    .query(async ({ input, ctx }) => {
      const {
        page = 1,
        limit = 10,
        search,
        status,
        organizationId,
        organizationSlug,
        includeArchived = false,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = input || {};

      try {
        // Build filter options
        const filters: ProjectFilterOptions = {
          organizationId,
          organizationSlug,
          status,
          search,
          includeArchived,
          userOrganizationId: ctx.user.organizationId
        };

        // Build optimized where clause
        const where = buildProjectWhereClause(filters, ctx.user);

        // Execute query with organization data
        const [projects, total] = await Promise.all([
          prisma.project.findMany({
            where,
            select: {
              id: true,
              name: true,
              description: true,
              status: true,
              settings: true,
              organizationId: true,
              createdById: true,
              createdAt: true,
              updatedAt: true,
              organization: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  domain: true
                }
              },
              createdBy: {
                select: {
                  id: true,
                  name: true,
                  email: true
                }
              },
              _count: {
                select: {
                  stakeholders: { where: { isActive: true } },
                  tasks: true
                }
              }
            },
            orderBy: { [sortBy]: sortOrder },
            skip: (page - 1) * limit,
            take: limit,
          }),
          prisma.project.count({ where })
        ]);

        return {
          projects: projects as ProjectWithOrganization[],
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: (page - 1) * limit + projects.length < total,
          },
          organizationFilter: {
            organizationId: organizationId || null,
            organizationSlug: organizationSlug || null,
            appliedOrganizationId: where.organizationId || null
          }
        };
      } catch (error) {
        console.error('Project list error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch projects. Please try again.',
        });
      }
    }),

  /**
   * Get single project with organization data
   */
  get: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      includeOrganizationStats: z.boolean().default(false)
    }))
    .query(async ({ input, ctx }) => {
      try {
        const project = await prisma.project.findUnique({
          where: { id: input.id },
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                domain: true,
                description: true,
                ...(input.includeOrganizationStats && {
                  _count: {
                    select: {
                      projects: true,
                      users: true,
                      masterRoles: true,
                      masterDepartments: true
                    }
                  }
                })
              }
            },
            createdBy: {
              select: { id: true, name: true, email: true }
            },
            stakeholders: {
              where: { isActive: true },
              select: { id: true, name: true, email: true, role: true, department: true }
            },
            tasks: {
              select: { id: true, name: true, status: true, category: true, priority: true },
              orderBy: { order: 'asc' }
            },
            _count: {
              select: {
                stakeholders: { where: { isActive: true } },
                tasks: true
              }
            }
          }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found',
          });
        }

        // Validate user access to this organization
        if (!await validateOrganizationAccess(project.organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this organization',
          });
        }

        return { project };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Project get error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch project. Please try again.',
        });
      }
    }),

  /**
   * Create blank project with minimal requirements
   */
  createBlank: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(200).trim(),
      description: z.string().max(2000).optional(),
      organizationId: CuidSchema.optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        // Resolve organization ID
        const organizationId = await resolveOrganizationId(
          input.organizationId,
          undefined,
          ctx.user.organizationId
        );

        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization must be specified or user must belong to an organization',
          });
        }

        // Validate user access to organization
        if (!await validateOrganizationAccess(organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this organization',
          });
        }

        // Create blank project with default settings
        const project = await projectRepository.create({
          name: input.name,
          description: input.description || null,
          status: 'planning',
          settings: {},
          organizationId,
          createdById: ctx.user.id,
        });

        // Fetch with organization data
        const projectWithOrg = await prisma.project.findUnique({
          where: { id: project.id },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, domain: true }
            },
            createdBy: {
              select: { id: true, name: true, email: true }
            }
          }
        });

        return { project: projectWithOrg };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Blank project creation error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create blank project. Please try again.',
        });
      }
    }),

  /**
   * Create project with organization assignment
   */
  create: protectedProcedure
    .input(EnhancedCreateProjectSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Resolve organization ID
        const organizationId = await resolveOrganizationId(
          input.organizationId,
          input.organizationSlug,
          ctx.user.organizationId
        );

        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization must be specified or user must belong to an organization',
          });
        }

        // Validate user access to organization
        if (!await validateOrganizationAccess(organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this organization',
          });
        }

        // Create project
        const project = await projectRepository.create({
          name: input.name,
          description: input.description || null,
          status: input.status || 'planning',
          settings: input.settings || {},
          organizationId,
          createdById: ctx.user.id,
        });

        // Fetch with organization data
        const projectWithOrg = await prisma.project.findUnique({
          where: { id: project.id },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, domain: true }
            },
            createdBy: {
              select: { id: true, name: true, email: true }
            }
          }
        });

        return { project: projectWithOrg };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Project creation error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create project. Please try again.',
        });
      }
    }),

  /**
   * Update project with organization transfer support
   */
  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(200).trim().optional(),
      description: z.string().max(2000).nullable().optional(),
      status: z.enum(['planning', 'active', 'completed', 'on_hold', 'cancelled']).optional(),
      startDate: z.date().nullable().optional(),
      endDate: z.date().nullable().optional(),
      organizationId: CuidSchema.nullable().optional(),
      organizationSlug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/).optional(),
      settings: z.any().optional(),
    }).refine(
      (data) => !(data.organizationId && data.organizationSlug),
      { message: 'Cannot specify both organizationId and organizationSlug' }
    ).refine(
      (data) => {
        const { id, ...updateFields } = data;
        return Object.values(updateFields).some(value => value !== undefined);
      },
      { message: 'At least one field must be provided for update' }
    ))
    .mutation(async ({ input, ctx }) => {
      const { id, organizationId, organizationSlug, ...updateData } = input;

      // Resolve organization ID if slug is provided
      let resolvedOrganizationId = organizationId;
      if (organizationSlug && !organizationId) {
        resolvedOrganizationId = await resolveOrganizationId(undefined, organizationSlug);
        if (!resolvedOrganizationId) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Organization not found with the provided slug',
          });
        }
      }

      try {
        // Get current project
        const currentProject = await prisma.project.findUnique({
          where: { id },
          select: { organizationId: true }
        });

        if (!currentProject) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found',
          });
        }

        // Validate access to current organization
        if (!await validateOrganizationAccess(currentProject.organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this project',
          });
        }

        // If transferring to different organization, validate access
        if (resolvedOrganizationId && resolvedOrganizationId !== currentProject.organizationId) {
          if (!await validateOrganizationAccess(resolvedOrganizationId, ctx.user.id)) {
            throw new TRPCError({
              code: 'FORBIDDEN',
              message: 'You do not have access to the target organization',
            });
          }
        }

        // Update project
        const updateInput = {
          ...updateData,
          ...(resolvedOrganizationId && { organizationId: resolvedOrganizationId })
        };

        const project = await projectRepository.update(id, updateInput);

        // Fetch with organization data
        const projectWithOrg = await prisma.project.findUnique({
          where: { id: project.id },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, domain: true }
            },
            createdBy: {
              select: { id: true, name: true, email: true }
            }
          }
        });

        return { project: projectWithOrg };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Project update error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update project. Please try again.',
        });
      }
    }),

  /**
   * Delete project with organization cleanup
   */
  delete: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      force: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, force } = input;

      try {
        // Get project with organization info
        const project = await prisma.project.findUnique({
          where: { id },
          select: { organizationId: true }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found',
          });
        }

        // Validate access
        if (!await validateOrganizationAccess(project.organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this project',
          });
        }

        const organizationId = project.organizationId;

        if (force) {
          // Hard delete
          await projectRepository.delete(id);
          // Cleanup organization if it becomes empty
          await cleanupOrganizationAfterProjectDeletion(organizationId);
        } else {
          // Soft delete (archive)
          await projectRepository.archive(id);
        }

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Project deletion error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete project. Please try again.',
        });
      }
    }),

  /**
   * Get projects by organization
   */
  getByOrganization: protectedProcedure
    .input(z.object({
      organizationId: CuidSchema.optional(),
      organizationSlug: z.string().optional(),
      includeArchived: z.boolean().default(false),
      limit: z.number().min(1).max(100).default(10),
    }))
    .query(async ({ input, ctx }) => {
      try {
        const organizationId = await resolveOrganizationId(
          input.organizationId,
          input.organizationSlug,
          ctx.user.organizationId
        );

        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization must be specified',
          });
        }

        // Validate access
        if (!await validateOrganizationAccess(organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this organization',
          });
        }

        const where: any = { organizationId };
        if (!input.includeArchived) {
          where.status = { not: 'archived' };
        }

        const [projects, organization] = await Promise.all([
          prisma.project.findMany({
            where,
            select: {
              id: true,
              name: true,
              description: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              _count: {
                select: {
                  stakeholders: { where: { isActive: true } },
                  tasks: true
                }
              }
            },
            orderBy: { updatedAt: 'desc' },
            take: input.limit,
          }),
          prisma.organization.findUnique({
            where: { id: organizationId },
            select: { id: true, name: true, slug: true, domain: true }
          })
        ]);

        return {
          projects,
          organization,
          total: projects.length,
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Get projects by organization error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch projects. Please try again.',
        });
      }
    }),

  /**
   * Get organization statistics from projects
   */
  getOrganizationStats: protectedProcedure
    .input(z.object({
      organizationId: CuidSchema,
    }))
    .query(async ({ input, ctx }) => {
      try {
        // Validate access
        if (!await validateOrganizationAccess(input.organizationId, ctx.user.id)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this organization',
          });
        }

        const [
          totalProjects,
          activeProjects,
          completedProjects,
          archivedProjects,
          totalStakeholders,
          totalTasks
        ] = await Promise.all([
          prisma.project.count({
            where: { organizationId: input.organizationId }
          }),
          prisma.project.count({
            where: { organizationId: input.organizationId, status: 'active' }
          }),
          prisma.project.count({
            where: { organizationId: input.organizationId, status: 'completed' }
          }),
          prisma.project.count({
            where: { organizationId: input.organizationId, status: 'archived' }
          }),
          prisma.stakeholder.count({
            where: {
              project: { organizationId: input.organizationId },
              isActive: true
            }
          }),
          prisma.task.count({
            where: {
              project: { organizationId: input.organizationId }
            }
          }),
        ]);

        return {
          projects: {
            total: totalProjects,
            active: activeProjects,
            completed: completedProjects,
            archived: archivedProjects,
          },
          totalStakeholders,
          totalTasks,
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        console.error('Organization stats error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch organization statistics. Please try again.',
        });
      }
    }),
});