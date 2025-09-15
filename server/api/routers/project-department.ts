/**
 * Project Department Router for RACI Matrix Pro
 * 
 * tRPC router for project-specific department management with full CRUD operations,
 * master department integration, and save-to-central functionality.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '../trpc-base';
import { 
  CreateProjectDepartmentSchema, 
  UpdateProjectDepartmentSchema,
  SaveProjectDepartmentToMasterSchema,
  CuidSchema,
  PaginationParamsSchema 
} from '../../../lib/validation/schemas';

// ============================================================================
// Validation Schemas
// ============================================================================

const ProjectDepartmentListSchema = z.object({
  projectId: CuidSchema,
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(1000).default(50),
  search: z.string().optional(),
  masterDepartmentId: CuidSchema.optional(), // Filter by linked master department
  includeMasterDepartment: z.boolean().default(true),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const ProjectDepartmentDeleteSchema = z.object({
  id: CuidSchema,
  force: z.boolean().default(false)
});

const BulkProjectDepartmentSchema = z.object({
  projectId: CuidSchema,
  departments: z.array(CreateProjectDepartmentSchema.omit({ projectId: true })).min(1).max(100),
});

const LinkToMasterDepartmentSchema = z.object({
  projectDepartmentId: CuidSchema,
  masterDepartmentId: CuidSchema.nullable(),
});

const CreateFromMasterDepartmentSchema = z.object({
  projectId: CuidSchema,
  masterDepartmentId: CuidSchema,
  customName: z.string().optional(), // Optional custom name override
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if project department name already exists in project
 */
const checkProjectDepartmentNameDuplicate = async (
  prisma: any,
  name: string,
  projectId: string,
  excludeId?: string
) => {
  const existingDepartment = await prisma.projectDepartment.findFirst({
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

  return existingDepartment;
};

/**
 * Build search and filter conditions for project department queries
 */
const buildProjectDepartmentSearchConditions = (filters: any) => {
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

  if (filters.masterDepartmentId !== undefined) {
    if (filters.masterDepartmentId === null) {
      conditions.masterDepartmentId = null;
    } else {
      conditions.masterDepartmentId = filters.masterDepartmentId;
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
// Project Department Router
// ============================================================================

export const projectDepartmentRouter = createTRPCRouter({
  /**
   * List project departments with search, filtering, and pagination
   */
  list: protectedProcedure
    .input(ProjectDepartmentListSchema)
    .query(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Build search conditions
        const searchConditions = buildProjectDepartmentSearchConditions(input);

        // Get total count for pagination
        const total = await ctx.db.projectDepartment.count({
          where: searchConditions
        });

        // Calculate pagination
        const offset = (input.page - 1) * input.limit;
        const totalPages = Math.ceil(total / input.limit);

        // Build sort condition
        const orderBy: any = {};
        orderBy[input.sortBy] = input.sortOrder;

        // Fetch project departments
        const projectDepartments = await ctx.db.projectDepartment.findMany({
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
            masterDepartment: input.includeMasterDepartment ? {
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
          items: projectDepartments,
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
          message: 'Failed to fetch project departments',
          cause: error
        });
      }
    }),

  /**
   * Get single project department by ID
   */
  get: protectedProcedure
    .input(z.object({ 
      id: CuidSchema,
      includeMasterDepartment: z.boolean().default(true)
    }))
    .query(async ({ input, ctx }) => {
      const projectDepartment = await ctx.db.projectDepartment.findFirst({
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
          masterDepartment: input.includeMasterDepartment ? {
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

      if (!projectDepartment) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Project department not found'
        });
      }

      return projectDepartment;
    }),

  /**
   * Create new project department
   */
  create: protectedProcedure
    .input(CreateProjectDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Check for duplicate name
        const duplicate = await checkProjectDepartmentNameDuplicate(
          ctx.db,
          input.name,
          input.projectId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A project department with name "${input.name}" already exists in this project`
          });
        }

        // Verify master department exists if provided
        if (input.masterDepartmentId) {
          const masterDepartment = await ctx.db.masterDepartment.findFirst({
            where: {
              id: input.masterDepartmentId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master department not found or inactive'
            });
          }
        }

        // Create project department
        const projectDepartment = await ctx.db.projectDepartment.create({
          data: {
            name: input.name.trim(),
            description: input.description || null,
            color: input.color || null,
            projectId: input.projectId,
            masterDepartmentId: input.masterDepartmentId || null,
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
            masterDepartment: {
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

        return projectDepartment;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create project department',
          cause: error
        });
      }
    }),

  /**
   * Create project department from master department
   */
  createFromMaster: protectedProcedure
    .input(CreateFromMasterDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Verify master department exists
        const masterDepartment = await ctx.db.masterDepartment.findFirst({
          where: {
            id: input.masterDepartmentId,
            organizationId: ctx.user.organizationId,
            isActive: true
          }
        });

        if (!masterDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Master department not found or inactive'
          });
        }

        const departmentName = input.customName || masterDepartment.name;

        // Check for duplicate name
        const duplicate = await checkProjectDepartmentNameDuplicate(
          ctx.db,
          departmentName,
          input.projectId
        );

        if (duplicate) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `A project department with name "${departmentName}" already exists in this project`
          });
        }

        // Create project department from master department
        const projectDepartment = await ctx.db.projectDepartment.create({
          data: {
            name: departmentName.trim(),
            description: masterDepartment.description,
            color: masterDepartment.color,
            projectId: input.projectId,
            masterDepartmentId: input.masterDepartmentId,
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
            masterDepartment: {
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

        return projectDepartment;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create project department from master department',
          cause: error
        });
      }
    }),

  /**
   * Update existing project department
   */
  update: protectedProcedure
    .input(z.object({
      id: CuidSchema,
      name: z.string().min(1).max(100).trim().optional(),
      description: z.string().max(500).nullable().optional(),
      color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Must be valid hex color').nullable().optional(),
      masterDepartmentId: z.string().optional()
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, ...updateData } = input;

        // Verify project department exists and user has access
        const existingDepartment = await ctx.db.projectDepartment.findFirst({
          where: {
            id,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!existingDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project department not found or access denied'
          });
        }

        // Check for duplicate name if updating name
        if (updateData.name && updateData.name !== existingDepartment.name) {
          const duplicate = await checkProjectDepartmentNameDuplicate(
            ctx.db,
            updateData.name,
            existingDepartment.projectId,
            id
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A project department with name "${updateData.name}" already exists in this project`
            });
          }
        }

        // Verify master department exists if updating link
        if (updateData.masterDepartmentId !== undefined && updateData.masterDepartmentId !== null) {
          const masterDepartment = await ctx.db.masterDepartment.findFirst({
            where: {
              id: updateData.masterDepartmentId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master department not found or inactive'
            });
          }
        }

        // Prepare update data
        const finalUpdateData: any = {};
        if (updateData.name !== undefined) finalUpdateData.name = updateData.name.trim();
        if (updateData.description !== undefined) finalUpdateData.description = updateData.description || null;
        if (updateData.color !== undefined) finalUpdateData.color = updateData.color || null;
        if (updateData.masterDepartmentId !== undefined) finalUpdateData.masterDepartmentId = updateData.masterDepartmentId;

        // Update project department
        const projectDepartment = await ctx.db.projectDepartment.update({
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
            masterDepartment: {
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

        return projectDepartment;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update project department',
          cause: error
        });
      }
    }),

  /**
   * Delete project department
   */
  delete: protectedProcedure
    .input(ProjectDepartmentDeleteSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { id, force } = input;

        // Verify project department exists and user has access
        const projectDepartment = await ctx.db.projectDepartment.findFirst({
          where: {
            id,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!projectDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project department not found or access denied'
          });
        }

        // TODO: Check if department is being used by stakeholders (when stakeholder-department relationship is implemented)
        // For now, we'll just delete directly

        // Delete project department
        await ctx.db.projectDepartment.delete({
          where: { id }
        });

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete project department',
          cause: error
        });
      }
    }),

  /**
   * Link/unlink project department to/from master department
   */
  linkToMaster: protectedProcedure
    .input(LinkToMasterDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectDepartmentId, masterDepartmentId } = input;

        // Verify project department exists and user has access
        const projectDepartment = await ctx.db.projectDepartment.findFirst({
          where: {
            id: projectDepartmentId,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!projectDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project department not found or access denied'
          });
        }

        // Verify master department exists if linking
        if (masterDepartmentId) {
          const masterDepartment = await ctx.db.masterDepartment.findFirst({
            where: {
              id: masterDepartmentId,
              organizationId: ctx.user.organizationId,
              isActive: true
            }
          });

          if (!masterDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Master department not found or inactive'
            });
          }
        }

        // Update project department
        const updatedDepartment = await ctx.db.projectDepartment.update({
          where: { id: projectDepartmentId },
          data: { masterDepartmentId },
          include: {
            masterDepartment: {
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

        return { success: true, projectDepartment: updatedDepartment };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to link project department to master department',
          cause: error
        });
      }
    }),

  /**
   * Save project department to master departments (promote to organization level)
   */
  saveToMaster: protectedProcedure
    .input(SaveProjectDepartmentToMasterSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectDepartmentId, organizationId, overwriteExisting } = input;

        // Verify organization matches user's organization
        if (organizationId !== ctx.user.organizationId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Access denied to organization'
          });
        }

        // Get project department
        const projectDepartment = await ctx.db.projectDepartment.findFirst({
          where: {
            id: projectDepartmentId,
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

        if (!projectDepartment) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project department not found or access denied'
          });
        }

        // Check if master department with same name already exists
        const existingMasterDepartment = await ctx.db.masterDepartment.findFirst({
          where: {
            organizationId,
            name: projectDepartment.name
          }
        });

        if (existingMasterDepartment && !overwriteExisting) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `Master department with name "${projectDepartment.name}" already exists. Set overwriteExisting=true to update it.`
          });
        }

        let masterDepartment;

        if (existingMasterDepartment && overwriteExisting) {
          // Update existing master department
          masterDepartment = await ctx.db.masterDepartment.update({
            where: { id: existingMasterDepartment.id },
            data: {
              description: projectDepartment.description,
              color: projectDepartment.color
            }
          });

          // Link project department to existing master department
          await ctx.db.projectDepartment.update({
            where: { id: projectDepartmentId },
            data: { masterDepartmentId: masterDepartment.id }
          });
        } else {
          // Create new master department
          masterDepartment = await ctx.db.masterDepartment.create({
            data: {
              name: projectDepartment.name,
              description: projectDepartment.description,
              color: projectDepartment.color,
              organizationId,
              createdById: ctx.user.id
            }
          });

          // Link project department to new master department
          await ctx.db.projectDepartment.update({
            where: { id: projectDepartmentId },
            data: { masterDepartmentId: masterDepartment.id }
          });
        }

        return { 
          success: true, 
          masterDepartment,
          action: existingMasterDepartment ? 'updated' : 'created'
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to save project department to master departments',
          cause: error
        });
      }
    }),

  /**
   * Bulk create project departments
   */
  bulkCreate: protectedProcedure
    .input(BulkProjectDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { projectId, departments } = input;

        // Verify project access
        await verifyProjectAccess(ctx.db, projectId, ctx.user.organizationId);

        const results = [];
        const errors = [];

        // Process each department
        for (let i = 0; i < departments.length; i++) {
          const departmentData = departments[i];
          if (!departmentData) continue;

          try {
            // Check for duplicate name
            const duplicate = await checkProjectDepartmentNameDuplicate(
              ctx.db,
              departmentData.name,
              projectId
            );

            if (duplicate) {
              errors.push({
                index: i,
                department: departmentData,
                error: `Department name "${departmentData.name}" already exists in this project`
              });
              continue;
            }

            // Verify master department exists if provided
            if (departmentData.masterDepartmentId) {
              const masterDepartment = await ctx.db.masterDepartment.findFirst({
                where: {
                  id: departmentData.masterDepartmentId,
                  organizationId: ctx.user.organizationId,
                  isActive: true
                }
              });

              if (!masterDepartment) {
                errors.push({
                  index: i,
                  department: departmentData,
                  error: `Master department with ID "${departmentData.masterDepartmentId}" not found or inactive`
                });
                continue;
              }
            }

            // Create department
            const projectDepartment = await ctx.db.projectDepartment.create({
              data: {
                name: departmentData.name.trim(),
                description: departmentData.description || null,
                color: departmentData.color || null,
                projectId,
                masterDepartmentId: departmentData.masterDepartmentId || null,
                createdById: ctx.user.id
              }
            });

            results.push(projectDepartment);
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
          message: 'Failed to bulk create project departments',
          cause: error
        });
      }
    }),

  /**
   * Get project department statistics
   */
  getStats: protectedProcedure
    .input(z.object({
      projectId: CuidSchema
    }))
    .query(async ({ input, ctx }) => {
      try {
        // Verify project access
        await verifyProjectAccess(ctx.db, input.projectId, ctx.user.organizationId);

        // Get department counts
        const total = await ctx.db.projectDepartment.count({
          where: { projectId: input.projectId }
        });

        const linkedToMaster = await ctx.db.projectDepartment.count({
          where: { 
            projectId: input.projectId,
            masterDepartmentId: { not: null }
          }
        });

        const unlinked = total - linkedToMaster;

        // Get master department links
        const masterDepartmentLinks = await ctx.db.projectDepartment.groupBy({
          by: ['masterDepartmentId'],
          where: {
            projectId: input.projectId,
            masterDepartmentId: { not: null }
          },
          _count: {
            id: true
          }
        });

        return {
          total,
          linkedToMaster,
          unlinked,
          masterDepartmentLinks: masterDepartmentLinks.reduce((acc: Record<string, number>, link) => {
            if (link.masterDepartmentId) {
              acc[link.masterDepartmentId] = link._count.id;
            }
            return acc;
          }, {})
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get project department statistics',
          cause: error
        });
      }
    })
});

export type ProjectDepartmentRouter = typeof projectDepartmentRouter;