/**
 * Master Department Router for RACI Matrix Pro
 * 
 * tRPC router for organization-wide department management with full CRUD operations,
 * search, filtering, bulk operations, and project department integration.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure, publicProcedure } from '../trpc-base';
import { 
  CreateMasterDepartmentSchema, 
  UpdateMasterDepartmentSchema,
  CuidSchema,
  PaginationParamsSchema 
} from '../../../lib/validation/schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

const MasterDepartmentListSchema = z.object({
  organizationId: CuidSchema.optional(), // Will use user's org if not provided
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(1000).default(50),
  search: z.string().optional(),
  isActive: z.boolean().optional(),
  includeUsageStats: z.boolean().default(false),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'usageCount']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const MasterDepartmentDeleteSchema = z.object({
  id: CuidSchema,
  reassignToId: CuidSchema.optional(), // Optional department to reassign project departments to
  force: z.boolean().default(false)
});

const BulkMasterDepartmentSchema = z.object({
  departments: z.array(CreateMasterDepartmentSchema.omit({ organizationId: true })).min(1).max(100),
  organizationId: CuidSchema.optional(),
});

const SetDefaultDepartmentSchema = z.object({
  id: CuidSchema,
  organizationId: CuidSchema.optional(),
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if department name already exists in organization
 */
const checkDepartmentNameDuplicate = async (
  prisma: any,
  name: string,
  organizationId: string,
  excludeId?: string
) => {
  const existingDepartment = await prisma.masterDepartment.findFirst({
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

  return existingDepartment;
};

/**
 * Build search and filter conditions for master department queries
 */
const buildMasterDepartmentSearchConditions = (filters: any) => {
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
 * Get usage statistics for master departments
 */
const getMasterDepartmentUsageStats = async (prisma: any, organizationId: string) => {
  const usageStats = await prisma.projectDepartment.groupBy({
    by: ['masterDepartmentId'],
    where: {
      masterDepartmentId: { not: null },
      project: { organizationId }
    },
    _count: {
      id: true
    }
  });

  return usageStats.reduce((acc: Record<string, number>, stat: any) => {
    if (stat.masterDepartmentId) {
      acc[stat.masterDepartmentId] = stat._count.id;
    }
    return acc;
  }, {});
};

// ============================================================================
// Master Department Router
// ============================================================================

export const masterDepartmentRouter = createTRPCRouter({
  /**
   * List master departments with search, filtering, and pagination
   */
  list: protectedProcedure
    .input(MasterDepartmentListSchema)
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
        const searchConditions = buildMasterDepartmentSearchConditions({
          ...input,
          organizationId
        });

        // Get total count for pagination
        const total = await ctx.db.masterDepartment.count({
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

        // Fetch master departments
        const masterDepartments = await ctx.db.masterDepartment.findMany({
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
                projectDepartments: true
              }
            } : undefined
          }
        });

        // Add usage statistics if requested
        let departmentsWithStats: any[] = masterDepartments;
        if (input.includeUsageStats) {
          const usageStats = await getMasterDepartmentUsageStats(ctx.db, organizationId);
          departmentsWithStats = masterDepartments.map((department: any) => ({
            ...department,
            usageCount: usageStats[department.id] || 0
          }));

          // Sort by usage count if requested
          if (input.sortBy === 'usageCount') {
            departmentsWithStats.sort((a: any, b: any) => {
              const comparison = (a.usageCount || 0) - (b.usageCount || 0);
              return input.sortOrder === 'desc' ? -comparison : comparison;
            });
          }
        }

        return {
          items: departmentsWithStats,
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
          message: 'Failed to fetch master departments',
          cause: error
        });
      }
    }),

  /**
   * Get single master department by ID
   */
  get: protectedProcedure
    .input(z.object({ 
      id: CuidSchema,
      includeProjectDepartments: z.boolean().default(false)
    }))
    .query(async ({ input, ctx }) => {
      const masterDepartment = await ctx.db.masterDepartment.findFirst({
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
          projectDepartments: input.includeProjectDepartments ? {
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
              projectDepartments: true
            }
          }
        }
      });

      if (!masterDepartment) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Master department not found'
        });
      }

      return masterDepartment;
    }),

  /**
   * Create new master department
   */
  create: protectedProcedure
    .input(CreateMasterDepartmentSchema)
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
        const duplicate = await checkDepartmentNameDuplicate(
          ctx.db,
          input.name,
          organizationId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A master department with name "${input.name}" already exists in this organization`
          });
        }

        // If setting as default, unset other defaults first
        if (input.isDefault) {
          await ctx.db.masterDepartment.updateMany({
            where: {
              organizationId,
              isDefault: true
            },
            data: {
              isDefault: false
            }
          });
        }

        // Create master department
        const masterDepartment = await ctx.db.masterDepartment.create({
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
                projectDepartments: true
              }
            }
          }
        });

        return masterDepartment;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create master department',
          cause: error
        });
      }
    }),

  /**
   * Update existing master department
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

        // Verify master department exists and user has access
        const existingDepartment = await ctx.db.masterDepartment.findFirst({
          where: {
            id,
            organizationId: ctx.user.organizationId
          }
        });

        if (!existingDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master department not found or access denied'
          });
        }

        // Check for duplicate name if updating name
        if (updateData.name && updateData.name !== existingDepartment.name) {
          const duplicate = await checkDepartmentNameDuplicate(
            ctx.db,
            updateData.name,
            existingDepartment.organizationId,
            id
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A master department with name "${updateData.name}" already exists in this organization`
            });
          }
        }

        // If setting as default, unset other defaults first
        if (updateData.isDefault) {
          await ctx.db.masterDepartment.updateMany({
            where: {
              organizationId: existingDepartment.organizationId,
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

        // Update master department
        const masterDepartment = await ctx.db.masterDepartment.update({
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
                projectDepartments: true
              }
            }
          }
        });

        return masterDepartment;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update master department',
          cause: error
        });
      }
    }),

  /**
   * Delete master department
   */
  delete: protectedProcedure
    .input(MasterDepartmentDeleteSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, reassignToId, force } = input;

        // Verify master department exists and user has access
        const masterDepartment = await ctx.db.masterDepartment.findFirst({
          where: {
            id,
            organizationId: ctx.user.organizationId
          },
          include: {
            projectDepartments: {
              select: { id: true, name: true, project: { select: { name: true } } }
            }
          }
        });

        if (!masterDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master department not found or access denied'
          });
        }

        // Check if department is being used in projects
        if (masterDepartment.projectDepartments.length > 0 && !force && !reassignToId) {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: `Cannot delete master department with ${masterDepartment.projectDepartments.length} project department(s). Use force=true to delete anyway or provide reassignToId.`
          });
        }

        // Verify reassign target if provided
        if (reassignToId) {
          const reassignTarget = await ctx.db.masterDepartment.findFirst({
            where: {
              id: reassignToId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!reassignTarget) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Reassign target department not found or inactive'
            });
          }
        }

        // Perform deletion in transaction
        const result = await ctx.db.$transaction(async (tx) => {
          if (reassignToId && masterDepartment.projectDepartments.length > 0) {
            // Reassign project departments to new master department
            await tx.projectDepartment.updateMany({
              where: { masterDepartmentId: id },
              data: { masterDepartmentId: reassignToId }
            });
          } else if (force && masterDepartment.projectDepartments.length > 0) {
            // Unlink project departments from master department
            await tx.projectDepartment.updateMany({
              where: { masterDepartmentId: id },
              data: { masterDepartmentId: null }
            });
          }

          // Delete master department
          await tx.masterDepartment.delete({
            where: { id }
          });

          return {
            success: true,
            affectedProjectDepartments: masterDepartment.projectDepartments.length,
            reassignedTo: reassignToId
          };
        });

        return result;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete master department',
          cause: error
        });
      }
    }),

  /**
   * Set default department for organization
   */
  setDefault: protectedProcedure
    .input(SetDefaultDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;

        // Verify department exists and user has access
        const masterDepartment = await ctx.db.masterDepartment.findFirst({
          where: {
            id: input.id,
            organizationId,
            isActive: true
          }
        });

        if (!masterDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master department not found, inactive, or access denied'
          });
        }

        // Update in transaction
        await ctx.db.$transaction(async (tx) => {
          // Unset all other defaults
          await tx.masterDepartment.updateMany({
            where: {
              organizationId,
              isDefault: true,
              id: { not: input.id }
            },
            data: { isDefault: false }
          });

          // Set new default
          await tx.masterDepartment.update({
            where: { id: input.id },
            data: { isDefault: true }
          });
        });

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to set default master department',
          cause: error
        });
      }
    }),

  /**
   * Bulk create master departments
   */
  bulkCreate: protectedProcedure
    .input(BulkMasterDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const organizationId = input.organizationId || ctx.user.organizationId;
        
        if (!organizationId) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization ID is required'
          });
        }

        const { departments } = input;
        const results = [];
        const errors = [];

        // Process each department
        for (let i = 0; i < departments.length; i++) {
          const departmentData = departments[i];
          if (!departmentData) continue;

          try {
            // Check for duplicate name
            const duplicate = await checkDepartmentNameDuplicate(
              ctx.db,
              departmentData.name,
              organizationId
            );

            if (duplicate) {
              errors.push({
                index: i,
                department: departmentData,
                error: `Department name "${departmentData.name}" already exists`
              });
              continue;
            }

            // Create department
            const masterDepartment = await ctx.db.masterDepartment.create({
              data: {
                name: departmentData.name.trim(),
                description: departmentData.description || null,
                color: departmentData.color || null,
                isDefault: departmentData.isDefault || false,
                isActive: departmentData.isActive ?? true,
                organizationId,
                createdById: ctx.user.id
              }
            });

            results.push(masterDepartment);
          } catch (error) {
            errors.push({
              index: i,
              department: departmentData,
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
          message: 'Failed to bulk create master departments',
          cause: error
        });
      }
    }),

  /**
   * Get master departments for organization (public endpoint for dropdowns)
   */
  getForOrganization: publicProcedure
    .input(z.object({
      organizationId: CuidSchema,
      activeOnly: z.boolean().default(true)
    }))
    .query(async ({ input, ctx }) => {
      const departments = await ctx.db.masterDepartment.findMany({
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

      return { items: departments };
    }),

  /**
   * Get master department statistics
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

        // Get department counts
        const total = await ctx.db.masterDepartment.count({
          where: { organizationId }
        });

        const active = await ctx.db.masterDepartment.count({
          where: { organizationId, isActive: true }
        });

        const defaultDepartment = await ctx.db.masterDepartment.findFirst({
          where: { organizationId, isDefault: true },
          select: { id: true, name: true }
        });

        // Get usage statistics
        const usageStats = await getMasterDepartmentUsageStats(ctx.db, organizationId);
        const totalUsage = Object.values(usageStats).reduce((sum: number, count: number) => sum + count, 0);

        return {
          total,
          active,
          inactive: total - active,
          defaultDepartment,
          totalProjectDepartmentUsage: totalUsage,
          usageByDepartment: usageStats
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get master department statistics',
          cause: error
        });
      }
    })
});

export type MasterDepartmentRouter = typeof masterDepartmentRouter;