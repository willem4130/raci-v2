/**
 * Master Role Router for RACI Matrix Pro
 * 
 * tRPC router for organization-wide role management with full CRUD operations,
 * search, filtering, bulk operations, and project role integration.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '../trpc-base';
import { 
  CreateMasterRoleSchema, 
  UpdateMasterRoleSchema,
  CuidSchema,
  PaginationParamsSchema 
} from '../../../lib/validation/schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

const MasterRoleListSchema = z.object({
  organizationId: CuidSchema.optional(), // Will use user's org if not provided
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(1000).default(50),
  search: z.string().optional(),
  isActive: z.boolean().optional(),
  includeUsageStats: z.boolean().default(false),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'usageCount']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const MasterRoleDeleteSchema = z.object({
  id: CuidSchema,
  reassignToId: CuidSchema.optional(), // Optional role to reassign project roles to
  force: z.boolean().default(false)
});

const BulkMasterRoleSchema = z.object({
  roles: z.array(CreateMasterRoleSchema.omit({ organizationId: true })).min(1).max(100),
  organizationId: CuidSchema.optional(),
});

const SetDefaultRoleSchema = z.object({
  id: CuidSchema,
  organizationId: CuidSchema.optional(),
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if role name already exists in organization
 */
const checkRoleNameDuplicate = async (
  prisma: any,
  name: string,
  organizationId: string,
  excludeId?: string
) => {
  const existingRole = await prisma.masterRole.findFirst({
    where: {
      organizationId,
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
 * Build search and filter conditions for master role queries
 */
const buildMasterRoleSearchConditions = (filters: any) => {
  const conditions: any = {
    organizationId: filters.organizationId
  };

  if (filters.search) {
    const searchTerm = filters.search.toLowerCase();
    conditions.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { description: { contains: searchTerm, mode: 'insensitive' } }
    ];
  }

  if (filters.isActive !== undefined) {
    conditions.isActive = filters.isActive;
  }

  return conditions;
};

/**
 * Get usage statistics for master roles
 */
const getMasterRoleUsageStats = async (prisma: any, organizationId: string) => {
  const usageStats = await prisma.projectRole.groupBy({
    by: ['masterRoleId'],
    where: {
      masterRoleId: { not: null },
      project: { organizationId }
    },
    _count: {
      id: true
    }
  });

  return usageStats.reduce((acc: Record<string, number>, stat: any) => {
    if (stat.masterRoleId) {
      acc[stat.masterRoleId] = stat._count.id;
    }
    return acc;
  }, {});
};

// ============================================================================
// Master Role Router
// ============================================================================

export const masterRoleRouter = createTRPCRouter({
  /**
   * List master roles with search, filtering, and pagination
   */
  list: protectedProcedure
    .input(MasterRoleListSchema)
    .query(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;
        
        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization ID is required'
          });
        }

        // Verify organization access
        if (input.organizationId && input.organizationId !== ctx.user.organizationId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Access denied to organization'
          });
        }

        // Build search conditions
        const searchConditions = buildMasterRoleSearchConditions({
          ...input,
          organizationId
        });

        // Get total count for pagination
        const total = await ctx.db.masterRole.count({
          where: searchConditions
        });

        // Calculate pagination
        const offset = (input.page - 1) * input.limit;
        const totalPages = Math.ceil(total / input.limit);

        // Build sort condition
        const orderBy: any = {};
        if (input.sortBy === 'usageCount' && input.includeUsageStats) {
          // For usage count sorting, we'll sort in JavaScript after getting usage stats
          orderBy.name = 'asc';
        } else {
          orderBy[input.sortBy] = input.sortOrder;
        }

        // Fetch master roles
        const masterRoles = await ctx.db.masterRole.findMany({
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
            _count: input.includeUsageStats ? {
              select: {
                projectRoles: true
              }
            } : undefined
          }
        });

        // Add usage statistics if requested
        let rolesWithStats: any[] = masterRoles;
        if (input.includeUsageStats) {
          const usageStats = await getMasterRoleUsageStats(ctx.db, organizationId);
          rolesWithStats = masterRoles.map((role: any) => ({
            ...role,
            usageCount: usageStats[role.id] || 0
          }));

          // Sort by usage count if requested
          if (input.sortBy === 'usageCount') {
            rolesWithStats.sort((a: any, b: any) => {
              const comparison = (a.usageCount || 0) - (b.usageCount || 0);
              return input.sortOrder === 'desc' ? -comparison : comparison;
            });
          }
        }

        return {
          items: rolesWithStats,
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
          message: 'Failed to fetch master roles',
          cause: error
        });
      }
    }),

  /**
   * Get single master role by ID
   */
  get: protectedProcedure
    .input(z.object({ 
      id: CuidSchema,
      includeProjectRoles: z.boolean().default(false)
    }))
    .query(async ({ input, ctx }) => {
      const masterRole = await ctx.db.masterRole.findFirst({
        where: {
          id: input.id,
          organizationId: ctx.user.organizationId
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          projectRoles: input.includeProjectRoles ? {
            include: {
              project: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          } : undefined,
          _count: {
            select: {
              projectRoles: true
            }
          }
        }
      });

      if (!masterRole) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Master role not found'
        });
      }

      return masterRole;
    }),

  /**
   * Create new master role
   */
  create: protectedProcedure
    .input(CreateMasterRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;
        
        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization ID is required'
          });
        }

        // Check for duplicate name
        const duplicate = await checkRoleNameDuplicate(
          ctx.db,
          input.name,
          organizationId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A master role with name "${input.name}" already exists in this organization`
          });
        }

        // If setting as default, unset other defaults first
        if (input.isDefault) {
          await ctx.db.masterRole.updateMany({
            where: {
              organizationId,
              isDefault: true
            },
            data: {
              isDefault: false
            }
          });
        }

        // Create master role
        const masterRole = await ctx.db.masterRole.create({
          data: {
            name: input.name.trim(),
            description: input.description || null,
            color: input.color || null,
            isDefault: input.isDefault || false,
            isActive: input.isActive ?? true,
            organizationId,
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
            _count: {
              select: {
                projectRoles: true
              }
            }
          }
        });

        return masterRole;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create master role',
          cause: error
        });
      }
    }),

  /**
   * Update existing master role
   */
  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(100).trim().optional(),
      description: z.string().max(500).nullable().optional(),
      color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
      isDefault: z.boolean().optional(),
      isActive: z.boolean().optional()
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, ...updateData } = input;

        // Verify master role exists and user has access
        const existingRole = await ctx.db.masterRole.findFirst({
          where: {
            id,
            organizationId: ctx.user.organizationId
          }
        });

        if (!existingRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master role not found or access denied'
          });
        }

        // Check for duplicate name if updating name
        if (updateData.name && updateData.name !== existingRole.name) {
          const duplicate = await checkRoleNameDuplicate(
            ctx.db,
            updateData.name,
            existingRole.organizationId,
            id
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A master role with name "${updateData.name}" already exists in this organization`
            });
          }
        }

        // If setting as default, unset other defaults first
        if (updateData.isDefault) {
          await ctx.db.masterRole.updateMany({
            where: {
              organizationId: existingRole.organizationId,
              isDefault: true,
              id: { not: id }
            },
            data: {
              isDefault: false
            }
          });
        }

        // Prepare update data
        const finalUpdateData: any = {};
        if (updateData.name !== undefined) finalUpdateData.name = updateData.name.trim();
        if (updateData.description !== undefined) finalUpdateData.description = updateData.description || null;
        if (updateData.color !== undefined) finalUpdateData.color = updateData.color || null;
        if (updateData.isDefault !== undefined) finalUpdateData.isDefault = updateData.isDefault;
        if (updateData.isActive !== undefined) finalUpdateData.isActive = updateData.isActive;

        // Update master role
        const masterRole = await ctx.db.masterRole.update({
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
            _count: {
              select: {
                projectRoles: true
              }
            }
          }
        });

        return masterRole;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update master role',
          cause: error
        });
      }
    }),

  /**
   * Delete master role
   */
  delete: protectedProcedure
    .input(MasterRoleDeleteSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, reassignToId, force } = input;

        // Verify master role exists and user has access
        const masterRole = await ctx.db.masterRole.findFirst({
          where: {
            id,
            organizationId: ctx.user.organizationId
          },
          include: {
            projectRoles: {
              select: { id: true, name: true, project: { select: { name: true } } }
            }
          }
        });

        if (!masterRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master role not found or access denied'
          });
        }

        // Check if role is being used in projects
        if (masterRole.projectRoles.length > 0 && !force && !reassignToId) {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: `Cannot delete master role with ${masterRole.projectRoles.length} project role(s). Use force=true to delete anyway or provide reassignToId.`
          });
        }

        // Verify reassign target if provided
        if (reassignToId) {
          const reassignTarget = await ctx.db.masterRole.findFirst({
            where: {
              id: reassignToId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!reassignTarget) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Reassign target role not found or inactive'
            });
          }
        }

        // Perform deletion in transaction
        const result = await ctx.db.$transaction(async (tx) => {
          if (reassignToId && masterRole.projectRoles.length > 0) {
            // Reassign project roles to new master role
            await tx.projectRole.updateMany({
              where: { masterRoleId: id },
              data: { masterRoleId: reassignToId }
            });
          } else if (force && masterRole.projectRoles.length > 0) {
            // Unlink project roles from master role
            await tx.projectRole.updateMany({
              where: { masterRoleId: id },
              data: { masterRoleId: null }
            });
          }

          // Delete master role
          await tx.masterRole.delete({
            where: { id }
          });

          return {
            success: true,
            affectedProjectRoles: masterRole.projectRoles.length,
            reassignedTo: reassignToId
          };
        });

        return result;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete master role',
          cause: error
        });
      }
    }),

  /**
   * Set default role for organization
   */
  setDefault: protectedProcedure
    .input(SetDefaultRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;

        // Verify role exists and user has access
        const masterRole = await ctx.db.masterRole.findFirst({
          where: {
            id: input.id,
            organizationId,
            isActive: true
          }
        });

        if (!masterRole) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master role not found, inactive, or access denied'
          });
        }

        // Update in transaction
        await ctx.db.$transaction(async (tx) => {
          // Unset all other defaults
          await tx.masterRole.updateMany({
            where: {
              organizationId,
              isDefault: true,
              id: { not: input.id }
            },
            data: { isDefault: false }
          });

          // Set new default
          await tx.masterRole.update({
            where: { id: input.id },
            data: { isDefault: true }
          });
        });

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to set default master role',
          cause: error
        });
      }
    }),

  /**
   * Bulk create master roles
   */
  bulkCreate: protectedProcedure
    .input(BulkMasterRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;
        
        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization ID is required'
          });
        }

        const { roles } = input;
        const results = [];
        const errors = [];

        // Process each role
        for (let i = 0; i < roles.length; i++) {
          const roleData = roles[i];
          if (!roleData) continue;

          try {
            // Check for duplicate name
            const duplicate = await checkRoleNameDuplicate(
              ctx.db,
              roleData.name,
              organizationId
            );

            if (duplicate) {
              errors.push({
                index: i,
                role: roleData,
                error: `Role name "${roleData.name}" already exists`
              });
              continue;
            }

            // Create role
            const masterRole = await ctx.db.masterRole.create({
              data: {
                name: roleData.name.trim(),
                description: roleData.description || null,
                color: roleData.color || null,
                isDefault: roleData.isDefault || false,
                isActive: roleData.isActive ?? true,
                organizationId,
                createdById: ctx.user.id
              }
            });

            results.push(masterRole);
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
          message: 'Failed to bulk create master roles',
          cause: error
        });
      }
    }),

  /**
   * Get master roles for organization (public endpoint for dropdowns)
   */
  getForOrganization: publicProcedure
    .input(z.object({
      organizationId: CuidSchema,
      activeOnly: z.boolean().default(true)
    }))
    .query(async ({ input, ctx }) => {
      const roles = await ctx.db.masterRole.findMany({
        where: {
          organizationId: input.organizationId,
          ...(input.activeOnly && { isActive: true })
        },
        orderBy: [
          { isDefault: 'desc' },
          { name: 'asc' }
        ],
        select: {
          id: true,
          name: true,
          description: true,
          color: true,
          isDefault: true,
          isActive: true
        }
      });

      return { items: roles };
    }),

  /**
   * Get master role statistics
   */
  getStats: protectedProcedure
    .input(z.object({
      organizationId: CuidSchema.optional()
    }))
    .query(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;
        
        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization ID is required'
          });
        }

        // Get role counts
        const total = await ctx.db.masterRole.count({
          where: { organizationId }
        });

        const active = await ctx.db.masterRole.count({
          where: { organizationId, isActive: true }
        });

        const defaultRole = await ctx.db.masterRole.findFirst({
          where: { organizationId, isDefault: true },
          select: { id: true, name: true }
        });

        // Get usage statistics
        const usageStats = await getMasterRoleUsageStats(ctx.db, organizationId);
        const totalUsage = Object.values(usageStats).reduce((sum: number, count: number) => sum + count, 0);

        return {
          total,
          active,
          inactive: total - active,
          defaultRole,
          totalProjectRoleUsage: totalUsage,
          usageByRole: usageStats
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get master role statistics',
          cause: error
        });
      }
    })
});

export type MasterRoleRouter = typeof masterRoleRouter;