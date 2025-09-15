/**
 * Stakeholder Router for RACI Matrix Pro
 * 
 * tRPC router for stakeholder management with full CRUD operations,
 * search, filtering, bulk operations, and validation.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '../trpc-base';
import { CuidSchema } from '../../../lib/validation/schemas';
import type { 
  Stakeholder,
  StakeholderListResponse,
  BulkDeleteStakeholdersResponse,
  ImportStakeholdersResponse,
  StakeholderStats
} from '../../../lib/types/stakeholder';

// ============================================================================
// Validation Schemas
// ============================================================================

const StakeholderCreateSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  email: z.string().email('Invalid email format').optional().or(z.literal('')),
  role: z.string().optional(), // Legacy string role
  department: z.string().optional(), // Legacy string department
  team: z.string().optional(),
  projectRoleId: CuidSchema.optional(), // New: Link to project role
  projectDepartmentId: CuidSchema.optional(), // New: Link to project department
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional(),
  projectId: z.string().min(1, 'Project ID is required')
});

const StakeholderUpdateSchema = z.object({
  id: z.string().min(1, 'Stakeholder ID is required'),
  name: z.string().min(1, 'Name is required').max(100, 'Name too long').optional(),
  email: z.string().email('Invalid email format').optional().or(z.literal('')),
  role: z.string().optional(), // Legacy string role
  department: z.string().optional(), // Legacy string department
  team: z.string().optional(),
  projectRoleId: CuidSchema.optional(), // New: Link to project role
  projectDepartmentId: CuidSchema.optional(), // New: Link to project department
  isActive: z.boolean().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional()
});

const StakeholderListSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(1000).default(50),
  search: z.string().optional(),
  department: z.string().optional(),
  team: z.string().optional(),
  role: z.string().optional(),
  isActive: z.boolean().optional(),
  sortBy: z.enum(['name', 'email', 'role', 'department', 'createdAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc')
});

const StakeholderDeleteSchema = z.object({
  id: z.string().min(1, 'Stakeholder ID is required'),
  force: z.boolean().default(false)
});

const BulkDeleteSchema = z.object({
  stakeholderIds: z.array(z.string()).min(1, 'At least one stakeholder ID required'),
  force: z.boolean().default(false)
});

const ImportStakeholdersSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  stakeholders: z.array(z.object({
    name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
    email: z.string().email('Invalid email format').optional().or(z.literal('')),
    role: z.string().optional(), // Legacy string role
    department: z.string().optional(), // Legacy string department
    team: z.string().optional(),
    projectRoleId: CuidSchema.optional(), // New: Link to project role
    projectDepartmentId: CuidSchema.optional(), // New: Link to project department
    color: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional()
  })).min(1, 'At least one stakeholder required'),
  options: z.object({
    updateExisting: z.boolean().default(false),
    skipDuplicates: z.boolean().default(true)
  }).optional()
});

// New validation schemas for role/department integration
const AssignProjectRoleSchema = z.object({
  stakeholderId: CuidSchema,
  projectRoleId: CuidSchema.nullable(),
});

const AssignProjectDepartmentSchema = z.object({
  stakeholderId: CuidSchema,
  projectDepartmentId: CuidSchema.nullable(),
});

const BulkAssignRolesSchema = z.object({
  stakeholderIds: z.array(CuidSchema).min(1),
  projectRoleId: CuidSchema.nullable(),
});

const BulkAssignDepartmentsSchema = z.object({
  stakeholderIds: z.array(CuidSchema).min(1),
  projectDepartmentId: CuidSchema.nullable(),
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if stakeholder email already exists in project
 */
const checkEmailDuplicate = async (
  prisma: any,
  email: string,
  projectId: string,
  excludeId?: string
) => {
  if (!email) return null;

  const existingStakeholder = await prisma.stakeholder.findFirst({
    where: {
      projectId,
      email: email.toLowerCase(),
      ...(excludeId && { id: { not: excludeId } })
    },
    select: {
      id: true,
      name: true
    }
  });

  return existingStakeholder;
};

/**
 * Build search and filter conditions for stakeholder queries
 */
const buildSearchConditions = (filters: any) => {
  const conditions: any = {
    projectId: filters.projectId
  };

  if (filters.search) {
    const searchTerm = filters.search.toLowerCase();
    conditions.OR = [
      { name: { contains: searchTerm, mode: 'insensitive' } },
      { email: { contains: searchTerm, mode: 'insensitive' } },
      { role: { contains: searchTerm, mode: 'insensitive' } },
      { department: { contains: searchTerm, mode: 'insensitive' } },
      { team: { contains: searchTerm, mode: 'insensitive' } }
    ];
  }

  if (filters.department) {
    conditions.department = filters.department;
  }

  if (filters.team) {
    conditions.team = filters.team;
  }

  if (filters.role) {
    conditions.role = filters.role;
  }

  if (filters.isActive !== undefined) {
    conditions.isActive = filters.isActive;
  }

  return conditions;
};

/**
 * Get aggregated filter options for a project
 */
const getFilterOptions = async (prisma: any, projectId: string): Promise<{
  departments: string[];
  teams: string[];
  roles: string[];
}> => {
  const stakeholders = await prisma.stakeholder.findMany({
    where: { projectId, isActive: true },
    select: {
      department: true,
      team: true,
      role: true
    }
  });

  const departments = Array.from(new Set(
    stakeholders.map((s: { department: string | null }) => s.department).filter((dept: string | null): dept is string => Boolean(dept))
  )).sort();

  const teams = Array.from(new Set(
    stakeholders.map((s: { team: string | null }) => s.team).filter((team: string | null): team is string => Boolean(team))
  )).sort();

  const roles = Array.from(new Set(
    stakeholders.map((s: { role: string | null }) => s.role).filter((role: string | null): role is string => Boolean(role))
  )).sort();

  return { 
    departments: departments as string[], 
    teams: teams as string[], 
    roles: roles as string[] 
  };
};

// ============================================================================
// Stakeholder Router
// ============================================================================

export const stakeholderRouter = createTRPCRouter({
  /**
   * List stakeholders with search, filtering, and pagination
   */
  list: protectedProcedure
    .input(StakeholderListSchema)
    .query(async ({ input, ctx }): Promise<StakeholderListResponse> => {
      try {
        // Verify project access
        const project = await ctx.db.project.findFirst({
          where: {
            id: input.projectId,
            organizationId: ctx.user.organizationId
          }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found or access denied'
          });
        }

        // Build search conditions
        const searchConditions = buildSearchConditions(input);

        // Get total count for pagination
        const total = await ctx.db.stakeholder.count({
          where: searchConditions
        });

        // Calculate pagination
        const offset = (input.page - 1) * input.limit;
        const totalPages = Math.ceil(total / input.limit);

        // Build sort condition
        const orderBy: any = {};
        if (input.sortBy === 'createdAt') {
          orderBy.createdAt = input.sortOrder;
        } else {
          orderBy[input.sortBy] = input.sortOrder;
        }

        // Fetch stakeholders
        const stakeholders = await ctx.db.stakeholder.findMany({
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
            }
          }
        });

        // Get filter options
        const filterOptions = await getFilterOptions(ctx.db, input.projectId);

        return {
          items: stakeholders,
          pagination: {
            page: input.page,
            limit: input.limit,
            total,
            pages: totalPages
          },
          filters: filterOptions
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch stakeholders',
          cause: error
        });
      }
    }),

  /**
   * Get single stakeholder by ID
   */
  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const stakeholder = await ctx.db.stakeholder.findFirst({
        where: {
          id: input.id,
          project: {
            organizationId: ctx.user.organizationId
          }
        },
        include: {
          project: {
            select: {
              id: true,
              name: true
            }
          },
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true
            }
          },
          raciAssignments: {
            select: {
              id: true,
              role: true,
              taskId: true
            }
          }
        }
      });

      if (!stakeholder) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Stakeholder not found'
        });
      }

      return stakeholder;
    }),

  /**
   * Create new stakeholder
   */
  create: protectedProcedure
    .input(StakeholderCreateSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify project access
        const project = await ctx.db.project.findFirst({
          where: {
            id: input.projectId,
            organizationId: ctx.user.organizationId
          }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found or access denied'
          });
        }

        // Check for duplicate email if provided
        if (input.email) {
          const duplicate = await checkEmailDuplicate(
            ctx.db,
            input.email,
            input.projectId
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A stakeholder with email "${input.email}" already exists in this project: ${duplicate.name}`
            });
          }
        }

        // Verify project role exists if provided
        if (input.projectRoleId) {
          const projectRole = await ctx.db.projectRole.findFirst({
            where: {
              id: input.projectRoleId,
              projectId: input.projectId
            }
          });

          if (!projectRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project role not found'
            });
          }
        }

        // Verify project department exists if provided
        if (input.projectDepartmentId) {
          const projectDepartment = await ctx.db.projectDepartment.findFirst({
            where: {
              id: input.projectDepartmentId,
              projectId: input.projectId
            }
          });

          if (!projectDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project department not found'
            });
          }
        }

        // Create stakeholder
        const stakeholder = await ctx.db.stakeholder.create({
          data: {
            name: input.name,
            email: input.email?.toLowerCase() || null,
            role: input.role || null, // Legacy field
            department: input.department || null, // Legacy field
            team: input.team || null,
            color: input.color || null,
            projectId: input.projectId,
            projectRoleId: input.projectRoleId || null,
            projectDepartmentId: input.projectDepartmentId || null,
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
            projectRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            },
            projectDepartment: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            }
          }
        });

        return stakeholder;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create stakeholder',
          cause: error
        });
      }
    }),

  /**
   * Update existing stakeholder
   */
  update: protectedProcedure
    .input(StakeholderUpdateSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify stakeholder exists and user has access
        const existingStakeholder = await ctx.db.stakeholder.findFirst({
          where: {
            id: input.id,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!existingStakeholder) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Stakeholder not found or access denied'
          });
        }

        // Check for duplicate email if updating email
        if (input.email && input.email !== existingStakeholder.email) {
          const duplicate = await checkEmailDuplicate(
            ctx.db,
            input.email,
            existingStakeholder.projectId,
            input.id
          );

          if (duplicate) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `A stakeholder with email "${input.email}" already exists in this project: ${duplicate.name}`
            });
          }
        }

        // Verify project role exists if provided
        if (input.projectRoleId !== undefined && input.projectRoleId !== null) {
          const projectRole = await ctx.db.projectRole.findFirst({
            where: {
              id: input.projectRoleId,
              projectId: existingStakeholder.projectId
            }
          });

          if (!projectRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project role not found'
            });
          }
        }

        // Verify project department exists if provided
        if (input.projectDepartmentId !== undefined && input.projectDepartmentId !== null) {
          const projectDepartment = await ctx.db.projectDepartment.findFirst({
            where: {
              id: input.projectDepartmentId,
              projectId: existingStakeholder.projectId
            }
          });

          if (!projectDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project department not found'
            });
          }
        }

        // Update stakeholder
        const updateData: any = {};
        if (input.name !== undefined) updateData.name = input.name;
        if (input.email !== undefined) updateData.email = input.email?.toLowerCase() || null;
        if (input.role !== undefined) updateData.role = input.role || null; // Legacy field
        if (input.department !== undefined) updateData.department = input.department || null; // Legacy field
        if (input.team !== undefined) updateData.team = input.team || null;
        if (input.projectRoleId !== undefined) updateData.projectRoleId = input.projectRoleId;
        if (input.projectDepartmentId !== undefined) updateData.projectDepartmentId = input.projectDepartmentId;
        if (input.isActive !== undefined) updateData.isActive = input.isActive;
        if (input.color !== undefined) updateData.color = input.color || null;

        const stakeholder = await ctx.db.stakeholder.update({
          where: { id: input.id },
          data: updateData,
          include: {
            createdBy: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            projectRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            },
            projectDepartment: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            }
          }
        });

        return stakeholder;
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update stakeholder',
          cause: error
        });
      }
    }),

  /**
   * Delete stakeholder
   */
  delete: protectedProcedure
    .input(StakeholderDeleteSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Verify stakeholder exists and user has access
        const stakeholder = await ctx.db.stakeholder.findFirst({
          where: {
            id: input.id,
            project: {
              organizationId: ctx.user.organizationId
            }
          },
          include: {
            raciAssignments: {
              select: { id: true }
            }
          }
        });

        if (!stakeholder) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Stakeholder not found or access denied'
          });
        }

        // Check if stakeholder has assignments
        if (stakeholder.raciAssignments.length > 0 && !input.force) {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: 'Cannot delete stakeholder with active RACI assignments. Use force=true to delete anyway.'
          });
        }

        // Perform deletion in transaction
        await ctx.db.$transaction(async (tx) => {
          // Delete assignments if force is true
          if (input.force && stakeholder.raciAssignments.length > 0) {
            await tx.raciAssignment.deleteMany({
              where: { stakeholderId: input.id }
            });
          }

          // Delete stakeholder
          await tx.stakeholder.delete({
            where: { id: input.id }
          });
        });

        return { success: true, deletedAssignments: stakeholder.raciAssignments.length };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete stakeholder',
          cause: error
        });
      }
    }),

  /**
   * Bulk delete stakeholders
   */
  bulkDelete: protectedProcedure
    .input(BulkDeleteSchema)
    .mutation(async ({ input, ctx }): Promise<BulkDeleteStakeholdersResponse> => {
      try {
        const { stakeholderIds, force } = input;
        const errors: Array<{ stakeholderId: string; error: string }> = [];
        let deletedCount = 0;

        // Process each stakeholder
        for (const stakeholderId of stakeholderIds) {
          try {
            // Verify stakeholder exists and user has access
            const stakeholder = await ctx.db.stakeholder.findFirst({
              where: {
                id: stakeholderId,
                project: {
                  organizationId: ctx.user.organizationId
                }
              },
              include: {
                raciAssignments: {
                  select: { id: true }
                }
              }
            });

            if (!stakeholder) {
              errors.push({
                stakeholderId,
                error: 'Stakeholder not found or access denied'
              });
              continue;
            }

            // Check assignments if not force
            if (stakeholder.raciAssignments.length > 0 && !force) {
              errors.push({
                stakeholderId,
                error: 'Cannot delete stakeholder with active RACI assignments'
              });
              continue;
            }

            // Delete in transaction
            await ctx.db.$transaction(async (tx) => {
              if (force && stakeholder.raciAssignments.length > 0) {
                await tx.raciAssignment.deleteMany({
                  where: { stakeholderId }
                });
              }

              await tx.stakeholder.delete({
                where: { id: stakeholderId }
              });
            });

            deletedCount++;
          } catch (error) {
            errors.push({
              stakeholderId,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        return {
          deletedCount,
          errors: errors.length > 0 ? errors : undefined
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to bulk delete stakeholders',
          cause: error
        });
      }
    }),

  /**
   * Import stakeholders from array data
   */
  import: protectedProcedure
    .input(ImportStakeholdersSchema)
    .mutation(async ({ input, ctx }): Promise<ImportStakeholdersResponse> => {
      try {
        const { projectId, stakeholders, options } = input;
        const updateExisting = options?.updateExisting ?? false;
        const skipDuplicates = options?.skipDuplicates ?? true;

        // Verify project access
        const project = await ctx.db.project.findFirst({
          where: {
            id: projectId,
            organizationId: ctx.user.organizationId
          }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found or access denied'
          });
        }

        let imported = 0;
        let updated = 0;
        let skipped = 0;
        const errors: Array<{
          row: number;
          stakeholder: any;
          error: string;
        }> = [];

        // Process each stakeholder
        for (let i = 0; i < stakeholders.length; i++) {
          const stakeholderData = stakeholders[i];
          if (!stakeholderData) continue;
          const row = i + 1;

          try {
            // Check for duplicate email
            let existingStakeholder = null;
            if (stakeholderData.email) {
              existingStakeholder = await ctx.db.stakeholder.findFirst({
                where: {
                  projectId,
                  email: stakeholderData.email.toLowerCase()
                }
              });
            }

            if (existingStakeholder) {
              if (updateExisting) {
                // Update existing stakeholder
                await ctx.db.stakeholder.update({
                  where: { id: existingStakeholder.id },
                  data: {
                    name: stakeholderData.name,
                    role: stakeholderData.role || null,
                    department: stakeholderData.department || null,
                    team: stakeholderData.team || null,
                    color: stakeholderData.color || null
                  }
                });
                updated++;
              } else if (skipDuplicates) {
                skipped++;
              } else {
                errors.push({
                  row,
                  stakeholder: stakeholderData,
                  error: `Duplicate email: ${stakeholderData.email}`
                });
              }
            } else {
              // Create new stakeholder
              await ctx.db.stakeholder.create({
                data: {
                  name: stakeholderData.name,
                  email: stakeholderData.email?.toLowerCase() || null,
                  role: stakeholderData.role || null,
                  department: stakeholderData.department || null,
                  team: stakeholderData.team || null,
                  color: stakeholderData.color || null,
                  projectId,
                  createdById: ctx.user.id
                }
              });
              imported++;
            }
          } catch (error) {
            errors.push({
              row,
              stakeholder: stakeholderData,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        return {
          imported,
          updated,
          skipped,
          errors: errors.length > 0 ? errors : undefined
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to import stakeholders',
          cause: error
        });
      }
    }),

  /**
   * Get stakeholder statistics for a project
   */
  getStats: protectedProcedure
    .input(z.object({ projectId: z.string() }))
    .query(async ({ input, ctx }): Promise<StakeholderStats> => {
      try {
        // Verify project access
        const project = await ctx.db.project.findFirst({
          where: {
            id: input.projectId,
            organizationId: ctx.user.organizationId
          }
        });

        if (!project) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Project not found or access denied'
          });
        }

        // Get all stakeholders for the project
        const stakeholders = await ctx.db.stakeholder.findMany({
          where: { projectId: input.projectId },
          select: {
            isActive: true,
            department: true,
            role: true,
            team: true
          }
        });

        // Calculate statistics
        const total = stakeholders.length;
        const active = stakeholders.filter(s => s.isActive).length;
        const inactive = total - active;

        // Group by department
        const byDepartment = stakeholders.reduce((acc, s) => {
          const dept = s.department || 'Unassigned';
          acc[dept] = (acc[dept] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        // Group by role
        const byRole = stakeholders.reduce((acc, s) => {
          const role = s.role || 'Unassigned';
          acc[role] = (acc[role] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        // Group by team
        const byTeam = stakeholders.reduce((acc, s) => {
          const team = s.team || 'Unassigned';
          acc[team] = (acc[team] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        return {
          total,
          active,
          inactive,
          byDepartment,
          byRole,
          byTeam
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get stakeholder statistics',
          cause: error
        });
      }
    }),

  /**
   * Check for duplicate email in project
   */
  checkDuplicate: protectedProcedure
    .input(z.object({
      email: z.string().email(),
      projectId: z.string(),
      excludeId: z.string().optional()
    }))
    .query(async ({ input, ctx }) => {
      try {
        const duplicate = await checkEmailDuplicate(
          ctx.db,
          input.email,
          input.projectId,
          input.excludeId
        );

        return {
          isDuplicate: !!duplicate,
          existingStakeholder: duplicate
        };
      } catch (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to check for duplicate email',
          cause: error
        });
      }
    }),

  /**
   * Assign project role to stakeholder
   */
  assignProjectRole: protectedProcedure
    .input(AssignProjectRoleSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { stakeholderId, projectRoleId } = input;

        // Verify stakeholder exists and user has access
        const stakeholder = await ctx.db.stakeholder.findFirst({
          where: {
            id: stakeholderId,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!stakeholder) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Stakeholder not found or access denied'
          });
        }

        // Verify project role exists if provided
        if (projectRoleId) {
          const projectRole = await ctx.db.projectRole.findFirst({
            where: {
              id: projectRoleId,
              projectId: stakeholder.projectId
            }
          });

          if (!projectRole) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project role not found'
            });
          }
        }

        // Update stakeholder
        const updatedStakeholder = await ctx.db.stakeholder.update({
          where: { id: stakeholderId },
          data: { projectRoleId },
          include: {
            projectRole: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            }
          }
        });

        return { success: true, stakeholder: updatedStakeholder };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to assign project role',
          cause: error
        });
      }
    }),

  /**
   * Assign project department to stakeholder
   */
  assignProjectDepartment: protectedProcedure
    .input(AssignProjectDepartmentSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { stakeholderId, projectDepartmentId } = input;

        // Verify stakeholder exists and user has access
        const stakeholder = await ctx.db.stakeholder.findFirst({
          where: {
            id: stakeholderId,
            project: {
              organizationId: ctx.user.organizationId
            }
          }
        });

        if (!stakeholder) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Stakeholder not found or access denied'
          });
        }

        // Verify project department exists if provided
        if (projectDepartmentId) {
          const projectDepartment = await ctx.db.projectDepartment.findFirst({
            where: {
              id: projectDepartmentId,
              projectId: stakeholder.projectId
            }
          });

          if (!projectDepartment) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Project department not found'
            });
          }
        }

        // Update stakeholder
        const updatedStakeholder = await ctx.db.stakeholder.update({
          where: { id: stakeholderId },
          data: { projectDepartmentId },
          include: {
            projectDepartment: {
              select: {
                id: true,
                name: true,
                description: true,
                color: true
              }
            }
          }
        });

        return { success: true, stakeholder: updatedStakeholder };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to assign project department',
          cause: error
        });
      }
    }),

  /**
   * Bulk assign project role to multiple stakeholders
   */
  bulkAssignProjectRole: protectedProcedure
    .input(BulkAssignRolesSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { stakeholderIds, projectRoleId } = input;
        const results = [];
        const errors = [];

        // Verify project role exists if provided
        let projectRole = null;
        if (projectRoleId) {
          projectRole = await ctx.db.projectRole.findFirst({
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
        }

        // Process each stakeholder
        for (const stakeholderId of stakeholderIds) {
          try {
            // Verify stakeholder exists and user has access
            const stakeholder = await ctx.db.stakeholder.findFirst({
              where: {
                id: stakeholderId,
                project: {
                  organizationId: ctx.user.organizationId
                }
              }
            });

            if (!stakeholder) {
              errors.push({
                stakeholderId,
                error: 'Stakeholder not found or access denied'
              });
              continue;
            }

            // Verify role belongs to same project if provided
            if (projectRoleId && projectRole?.projectId !== stakeholder.projectId) {
              errors.push({
                stakeholderId,
                error: 'Project role does not belong to stakeholder\'s project'
              });
              continue;
            }

            // Update stakeholder
            const updatedStakeholder = await ctx.db.stakeholder.update({
              where: { id: stakeholderId },
              data: { projectRoleId }
            });

            results.push(updatedStakeholder);
          } catch (error) {
            errors.push({
              stakeholderId,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        return {
          updated: results.length,
          items: results,
          errors: errors.length > 0 ? errors : undefined
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to bulk assign project role',
          cause: error
        });
      }
    }),

  /**
   * Bulk assign project department to multiple stakeholders
   */
  bulkAssignProjectDepartment: protectedProcedure
    .input(BulkAssignDepartmentsSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        const { stakeholderIds, projectDepartmentId } = input;
        const results = [];
        const errors = [];

        // Verify project department exists if provided
        let projectDepartment = null;
        if (projectDepartmentId) {
          projectDepartment = await ctx.db.projectDepartment.findFirst({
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
        }

        // Process each stakeholder
        for (const stakeholderId of stakeholderIds) {
          try {
            // Verify stakeholder exists and user has access
            const stakeholder = await ctx.db.stakeholder.findFirst({
              where: {
                id: stakeholderId,
                project: {
                  organizationId: ctx.user.organizationId
                }
              }
            });

            if (!stakeholder) {
              errors.push({
                stakeholderId,
                error: 'Stakeholder not found or access denied'
              });
              continue;
            }

            // Verify department belongs to same project if provided
            if (projectDepartmentId && projectDepartment?.projectId !== stakeholder.projectId) {
              errors.push({
                stakeholderId,
                error: 'Project department does not belong to stakeholder\'s project'
              });
              continue;
            }

            // Update stakeholder
            const updatedStakeholder = await ctx.db.stakeholder.update({
              where: { id: stakeholderId },
              data: { projectDepartmentId }
            });

            results.push(updatedStakeholder);
          } catch (error) {
            errors.push({
              stakeholderId,
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        return {
          updated: results.length,
          items: results,
          errors: errors.length > 0 ? errors : undefined
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to bulk assign project department',
          cause: error
        });
      }
    })
});

export type StakeholderRouter = typeof stakeholderRouter;