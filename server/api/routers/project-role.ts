/**
 * Project Role Router for RACI Matrix Pro
 * 
 * tRPC router for project-specific role management with full CRUD operations,
 * master role integration, and save-to-central functionality.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '../trpc-base';
import { 
  CreateProjectRoleSchema, 
  UpdateProjectRoleSchema,
  SaveProjectRoleToMasterSchema,
  CuidSchema,
  PaginationParamsSchema 
} from '../../../lib/validation/schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

const ProjectRoleListSchema = z.object({
  projectId: CuidSchema,
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(1000).default(50),
  search: z.string().optional(),
  masterRoleId: CuidSchema.optional(), // Filter by linked master role
  includeMasterRole: z.boolean().default(true),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const ProjectRoleDeleteSchema = z.object({
  id: CuidSchema,
  force: z.boolean().default(false)
});

const BulkProjectRoleSchema = z.object({
  projectId: CuidSchema,
  roles: z.array(CreateProjectRoleSchema.omit({ projectId: true })).min(1).max(100),
});

const LinkToMasterRoleSchema = z.object({
  projectRoleId: CuidSchema,
  masterRoleId: CuidSchema.nullable(),
});

const CreateFromMasterRoleSchema = z.object({
  projectId: CuidSchema,
  masterRoleId: CuidSchema,
  customName: z.string().optional(), // Optional custom name override
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if project role name already exists in project
 */
const checkProjectRoleNameDuplicate = async (
  prisma: any,
  name: string,
  projectId: string,
  excludeId?: string
) => {
  const existingRole = await prisma.projectRole.findFirst({
    where: {
      projectId,
      name: name.trim(),
      ...(excludeId && { id: { not: excludeId } })
    },
    select: {
      id: true,
      name: true
    }
  });

  return existingRole;
};

/**
 * Build search and filter conditions for project role queries
 */
const buildProjectRoleSearchConditions = (filters: any) => {
  const conditions: any = {
    projectId: filters.projectId
  };

  if (filters.search) {
    const searchTerm = filters.search.toLowerCase();
    conditions.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { description: { contains: searchTerm, mode: 'insensitive' } }
    ];
  }

  if (filters.masterRoleId !== undefined) {
    if (filters.masterRoleId === null) {
      conditions.masterRoleId = null;
    } else {
      conditions.masterRoleId = filters.masterRoleId;
    }
  }

  return conditions;
};

/**
 * Verify project access for user
 */
const verifyProjectAccess = async (prisma: any, projectId: string, organizationId: string) => {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      organizationId
    }
  });

  if (!project) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'Project not found or access denied'
    });
  }

  return project;
};

// ============================================================================
// Project Role Router
// ============================================================================

export const projectRoleRouter = createTRPCRouter({
  /**
   * List project roles with search, filtering, and pagination
   */
  list: protectedProcedure
    .input(ProjectRoleListSchema)
    .query(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Build search conditions
        const searchConditions = buildProjectRoleSearchConditions(input);

        // Get total count for pagination
        const total = await ctx.db.projectRole.count({
          where: searchConditions
        });

        // Calculate pagination
        const offset = (input.page - 1) * input.limit;
        const totalPages = Math.ceil(total / input.limit);

        // Build sort condition
        const orderBy: any = {};
        orderBy[input.sortBy] = input.sortOrder;

        // Fetch project roles
        const projectRoles = await ctx.db.projectRole.findMany({
          where: searchConditions,
          orderBy,
          skip: offset,
          take: input.limit,
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            masterRole: input.includeMasterRole ? {
              select: {
                id: true,
                name: true,
                description: true,
                color: true,
                isDefault: true
              }
            } : undefined,
            project: {
              select: {
                id: true,
                name: true
              }
            }
          }
        });

        return {
          items: projectRoles,
          pagination: {
            page: input.page,
            limit: input.limit,
            total,
            pages: totalPages
          }
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch project roles',
          cause: error
        });
      }
    }),

  /**
   * Get single project role by ID
   */
  get: protectedProcedure
    .input(z.object({ 
      id: CuidSchema,
      includeMasterRole: z.boolean().default(true)
    }))
    .query(async ({ input, ctx }) => {
      const projectRole = await ctx.db.projectRole.findFirst({
        where: {
          id: input.id,
          project: {
            organizationId: ctx.user.organizationId
          }
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          masterRole: input.includeMasterRole ? {
            select: {
              id: true,
              name: true,
              description: true,
              color: true,
              isDefault: true
            }
          } : undefined,
          project: {
            select: {
              id: true,
              name: true
            }
          }
        }
      });

      if (!projectRole) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Project role not found'
        });
      }

      return projectRole;
    }),

  /**
   * Create new project role
   */
  create: protectedProcedure
    .input(CreateProjectRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Check for duplicate name
        const duplicate = await checkProjectRoleNameDuplicate(
          ctx.db,
          input.name,
          input.projectId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A project role with name "${input.name}" already exists in this project`
          });
        }

        // Verify master role exists if provided
        if (input.masterRoleId) {
          const masterRole = await ctx.db.masterRole.findFirst({
            where: {
              id: input.masterRoleId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master role not found or inactive'
            });
          }
        }

        // Create project role
        const projectRole = await ctx.db.projectRole.create({
          data: {
            name: input.name.trim(),
            description: input.description || null,
            color: input.color || null,
            projectId: input.projectId,
            masterRoleId: input.masterRoleId || null,
            createdById: ctx.user.id
          },
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            masterRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true,
                isDefault: true
              }
            },
            project: {
              select: {
                id: true,
                name: true
              }
            }
          }
        });

        return projectRole;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create project role',
          cause: error
        });
      }
    }),

  /**
   * Create project role from master role
   */
  createFromMaster: protectedProcedure
    .input(CreateFromMasterRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Verify master role exists
        const masterRole = await ctx.db.masterRole.findFirst({
          where: {
            id: input.masterRoleId,
            organizationId: ctx.user.organizationId,
            isActive: true
          }
        });

        if (!masterRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master role not found or inactive'
          });
        }

        const roleName = input.customName || masterRole.name;

        // Check for duplicate name
        const duplicate = await checkProjectRoleNameDuplicate(
          ctx.db,
          roleName,
          input.projectId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A project role with name "${roleName}" already exists in this project`
          });
        }

        // Create project role from master role
        const projectRole = await ctx.db.projectRole.create({
          data: {
            name: roleName.trim(),
            description: masterRole.description,
            color: masterRole.color,
            projectId: input.projectId,
            masterRoleId: input.masterRoleId,
            createdById: ctx.user.id
          },
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            masterRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true,
                isDefault: true
              }
            },
            project: {
              select: {
                id: true,
                name: true
              }
            }
          }
        });

        return projectRole;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create project role from master role',
          cause: error
        });
      }
    }),

  /**
   * Update existing project role
   */
  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(100).trim().optional(),
      description: z.string().max(500).nullable().optional(),
      color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
      masterRoleId: z.string().optional()
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, ...updateData } = input;

        // Verify project role exists and user has access
        const existingRole = await ctx.db.projectRole.findFirst({
          where: {
            id,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!existingRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project role not found or access denied'
          });
        }

        // Check for duplicate name if updating name
        if (updateData.name && updateData.name !== existingRole.name) {
          const duplicate = await checkProjectRoleNameDuplicate(
            ctx.db,
            updateData.name,
            existingRole.projectId,
            id
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A project role with name "${updateData.name}" already exists in this project`
            });
          }
        }

        // Verify master role exists if updating link
        if (updateData.masterRoleId !== undefined && updateData.masterRoleId !== null) {
          const masterRole = await ctx.db.masterRole.findFirst({
            where: {
              id: updateData.masterRoleId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master role not found or inactive'
            });
          }
        }

        // Prepare update data
        const finalUpdateData: any = {};
        if (updateData.name !== undefined) finalUpdateData.name = updateData.name.trim();
        if (updateData.description !== undefined) finalUpdateData.description = updateData.description || null;
        if (updateData.color !== undefined) finalUpdateData.color = updateData.color || null;
        if (updateData.masterRoleId !== undefined) finalUpdateData.masterRoleId = updateData.masterRoleId;

        // Update project role
        const projectRole = await ctx.db.projectRole.update({
          where: { id },
          data: finalUpdateData,
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            masterRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true,
                isDefault: true
              }
            },
            project: {
              select: {
                id: true,
                name: true
              }
            }
          }
        });

        return projectRole;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update project role',
          cause: error
        });
      }
    }),

  /**
   * Delete project role
   */
  delete: protectedProcedure
    .input(ProjectRoleDeleteSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, force } = input;

        // Verify project role exists and user has access
        const projectRole = await ctx.db.projectRole.findFirst({
          where: {
            id,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!projectRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project role not found or access denied'
          });
        }

        // TODO: Check if role is being used by stakeholders (when stakeholder-role relationship is implemented)
        // For now, we'll just delete directly

        // Delete project role
        await ctx.db.projectRole.delete({
          where: { id }
        });

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete project role',
          cause: error
        });
      }
    }),

  /**
   * Link/unlink project role to/from master role
   */
  linkToMaster: protectedProcedure
    .input(LinkToMasterRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectRoleId, masterRoleId } = input;

        // Verify project role exists and user has access
        const projectRole = await ctx.db.projectRole.findFirst({
          where: {
            id: projectRoleId,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!projectRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project role not found or access denied'
          });
        }

        // Verify master role exists if linking
        if (masterRoleId) {
          const masterRole = await ctx.db.masterRole.findFirst({
            where: {
              id: masterRoleId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master role not found or inactive'
            });
          }
        }

        // Update project role
        const updatedRole = await ctx.db.projectRole.update({
          where: { id: projectRoleId },
          data: { masterRoleId },
          include: {
            masterRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true,
                isDefault: true
              }
            }
          }
        });

        return { success: true, projectRole: updatedRole };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to link project role to master role',
          cause: error
        });
      }
    }),

  /**
   * Save project role to master roles (promote to organization level)
   */
  saveToMaster: protectedProcedure
    .input(SaveProjectRoleToMasterSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectRoleId, organizationId, overwriteExisting } = input;

        // Verify organization matches user's organization
        if (organizationId !== ctx.user.organizationId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Access denied to organization'
          });
        }

        // Get project role
        const projectRole = await ctx.db.projectRole.findFirst({
          where: {
            id: projectRoleId,
            project: {
              organizationId
            }
          },
          include: {
            project: {
              select: { name: true }
            }
          }
        });

        if (!projectRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project role not found or access denied'
          });
        }

        // Check if master role with same name already exists
        const existingMasterRole = await ctx.db.masterRole.findFirst({
          where: {
            organizationId,
            name: projectRole.name
          }
        });

        if (existingMasterRole && !overwriteExisting) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `Master role with name "${projectRole.name}" already exists. Set overwriteExisting=true to update it.`
          });
        }

        let masterRole;

        if (existingMasterRole && overwriteExisting) {
          // Update existing master role
          masterRole = await ctx.db.masterRole.update({
            where: { id: existingMasterRole.id },
            data: {
              description: projectRole.description,
              color: projectRole.color
            }
          });

          // Link project role to existing master role
          await ctx.db.projectRole.update({
            where: { id: projectRoleId },
            data: { masterRoleId: masterRole.id }
          });
        } else {
          // Create new master role
          masterRole = await ctx.db.masterRole.create({
            data: {
              name: projectRole.name,
              description: projectRole.description,
              color: projectRole.color,
              organizationId,
              createdById: ctx.user.id
            }
          });

          // Link project role to new master role
          await ctx.db.projectRole.update({
            where: { id: projectRoleId },
            data: { masterRoleId: masterRole.id }
          });
        }

        return { 
          success: true, 
          masterRole,
          action: existingMasterRole ? 'updated' : 'created'
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to save project role to master roles',
          cause: error
        });
      }
    }),

  /**
   * Bulk create project roles
   */
  bulkCreate: protectedProcedure
    .input(BulkProjectRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectId, roles } = input;

        // Verify project access
        await verifyProjectAccess(ctx.db, projectId, ctx.user.organizationId);

        const results = [];
        const errors = [];

        // Process each role
        for (let i = 0; i < roles.length; i++) {
          const roleData = roles[i];
          if (!roleData) continue;

          try {
            // Check for duplicate name
            const duplicate = await checkProjectRoleNameDuplicate(
              ctx.db,
              roleData.name,
              projectId
            );

            if (duplicate) {
              errors.push({
                index: i,
                role: roleData,
                error: `Role name "${roleData.name}" already exists in this project`
              });
              continue;
            }

            // Verify master role exists if provided
            if (roleData.masterRoleId) {
              const masterRole = await ctx.db.masterRole.findFirst({
                where: {
                  id: roleData.masterRoleId,
                  organizationId: ctx.user.organizationId,
                  isActive: true
                }
              });

              if (!masterRole) {
                errors.push({
                  index: i,
                  role: roleData,
                  error: `Master role with ID "${roleData.masterRoleId}" not found or inactive`
                });
                continue;
              }
            }

            // Create role
            const projectRole = await ctx.db.projectRole.create({
              data: {
                name: roleData.name.trim(),
                description: roleData.description || null,
                color: roleData.color || null,
                projectId,
                masterRoleId: roleData.masterRoleId || null,
                createdById: ctx.user.id
              }
            });

            results.push(projectRole);
          } catch (error) {
            errors.push({
              index: i,
              role: roleData,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        return {
          created: results.length,
          items: results,
          errors: errors.length > 0 ? errors : undefined
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to bulk create project roles',
          cause: error
        });
      }
    }),

  /**
   * Get project role statistics
   */
  getStats: protectedProcedure
    .input(z.object({
      projectId: CuidSchema
    }))
    .query(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Get role counts
        const total = await ctx.db.projectRole.count({
          where: { projectId: input.projectId }
        });

        const linkedToMaster = await ctx.db.projectRole.count({
          where: { 
            projectId: input.projectId,
            masterRoleId: { not: null }
          }
        });

        const unlinked = total - linkedToMaster;

        // Get master role links
        const masterRoleLinks = await ctx.db.projectRole.groupBy({
          by: ['masterRoleId'],
          where: {
            projectId: input.projectId,
            masterRoleId: { not: null }
          },
          _count: {
            id: true
          }
        });

        return {
          total,
          linkedToMaster,
          unlinked,
          masterRoleLinks: masterRoleLinks.reduce((acc: Record<string, number>, link) => {
            if (link.masterRoleId) {
              acc[link.masterRoleId] = link._count.id;
            }
            return acc;
          }, {})
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get project role statistics',
          cause: error
        });
      }
    })
});

export type ProjectRoleRouter = typeof projectRoleRouter;