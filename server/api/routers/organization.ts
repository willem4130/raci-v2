/**
 * Organization Router with Comprehensive Error Handling
 *
 * Provides full CRUD operations for organization management with:
 * - Robust error handling and validation
 * - Duplicate prevention and conflict resolution
 * - Deletion constraint checking
 * - Rate limiting and input sanitization
 * - Optimistic updates support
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
  CreateOrganizationSchema,
  UpdateOrganizationSchema,
  DeleteOrganizationSchema,
  OrganizationSearchSchema,
  CuidSchema,
  PaginationParamsSchema,
} from '../../../lib/validation/schemas';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Generate a unique slug from organization name
 */
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Check if organization can be safely deleted
 */
async function checkDeletionConstraints(organizationId: string) {
  const [projectCount, userCount, roleCount, departmentCount] = await Promise.all([
    prisma.project.count({ where: { organizationId } }),
    prisma.user.count({ where: { organizationId } }),
    prisma.masterRole.count({ where: { organizationId } }),
    prisma.masterDepartment.count({ where: { organizationId } }),
  ]);

  return {
    canDelete: projectCount === 0 && userCount === 0,
    constraints: {
      projects: projectCount,
      users: userCount,
      roles: roleCount,
      departments: departmentCount,
    },
  };
}

/**
 * Validate slug uniqueness
 */
async function validateSlugUniqueness(slug: string, excludeId?: string) {
  const existing = await prisma.organization.findFirst({
    where: {
      slug,
      ...(excludeId && { id: { not: excludeId } }),
    },
  });

  return !existing;
}

/**
 * Rate limiting cache (in production, use Redis)
 */
const searchRateLimit = new Map<string, { count: number; resetTime: number }>();

/**
 * Check rate limiting for search operations
 */
function checkRateLimit(userId: string, maxRequests = 30, windowMs = 60000): boolean {
  const now = Date.now();
  const userLimit = searchRateLimit.get(userId);

  if (!userLimit || now > userLimit.resetTime) {
    searchRateLimit.set(userId, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (userLimit.count >= maxRequests) {
    return false;
  }

  userLimit.count++;
  return true;
}

// ============================================================================
// Organization Router
// ============================================================================

export const organizationRouter = createTRPCRouter({
  /**
   * List organizations with search and pagination
   * Includes rate limiting for search operations
   */
  list: publicProcedure
    .input(OrganizationSearchSchema.optional())
    .query(async ({ input, ctx }) => {
      const {
        query,
        domain,
        includeInactive = false,
        sortBy = 'name',
        sortOrder = 'asc',
        page = 1,
        limit = 10,
      } = input || {};

      // Rate limiting for search queries
      if (query && ctx.user) {
        if (!checkRateLimit(ctx.user.id)) {
          throw new TRPCError({
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many search requests. Please wait a moment before searching again.',
          });
        }
      }

      try {
        // Build where conditions
        const where: any = {};

        if (query) {
          where.OR = [
            { name: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
            { slug: { contains: query, mode: 'insensitive' } },
          ];
        }

        if (domain) {
          where.domain = { contains: domain, mode: 'insensitive' };
        }

        // Calculate pagination
        const skip = (page - 1) * limit;

        // Execute query with error handling
        const [organizations, total] = await Promise.all([
          prisma.organization.findMany({
            where,
            select: {
              id: true,
              name: true,
              slug: true,
              description: true,
              domain: true,
              createdAt: true,
              updatedAt: true,
              _count: {
                select: {
                  projects: true,
                  users: true,
                  masterRoles: true,
                  masterDepartments: true,
                },
              },
            },
            orderBy: { [sortBy]: sortOrder },
            skip,
            take: limit,
          }),
          prisma.organization.count({ where }),
        ]);

        return {
          organizations,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: skip + organizations.length < total,
          },
        };
      } catch (error) {
        console.error('Organization list error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch organizations. Please try again.',
        });
      }
    }),

  /**
   * Get single organization by ID
   */
  get: publicProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input }) => {
      try {
        const organization = await prisma.organization.findUnique({
          where: { id: input.id },
          include: {
            _count: {
              select: {
                projects: true,
                users: true,
                masterRoles: true,
                masterDepartments: true,
              },
            },
          },
        });

        if (!organization) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Organization not found.',
          });
        }

        return { organization };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        console.error('Organization get error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch organization. Please try again.',
        });
      }
    }),

  /**
   * Create new organization with duplicate checking
   */
  create: protectedProcedure
    .input(CreateOrganizationSchema)
    .mutation(async ({ input, ctx }) => {
      try {
        // Generate slug if not provided
        const slug = input.slug || generateSlug(input.name);

        // Validate slug format and uniqueness
        if (!slug || slug.length < 3) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Organization name must generate a valid slug (at least 3 characters).',
          });
        }

        const isSlugUnique = await validateSlugUniqueness(slug);
        if (!isSlugUnique) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `An organization with the slug "${slug}" already exists. Please use a different name.`,
          });
        }

        // Check for duplicate names
        const existingByName = await prisma.organization.findFirst({
          where: { name: { equals: input.name, mode: 'insensitive' } },
        });

        if (existingByName) {
          throw new TRPCError({
            code: 'CONFLICT',
            message: `An organization named "${input.name}" already exists. Please choose a different name.`,
          });
        }

        // Check domain uniqueness if provided
        if (input.domain) {
          const existingByDomain = await prisma.organization.findFirst({
            where: { domain: input.domain },
          });

          if (existingByDomain) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `An organization with the domain "${input.domain}" already exists.`,
            });
          }
        }

        // Create organization
        const organization = await prisma.organization.create({
          data: {
            name: input.name.trim(),
            slug,
            description: input.description?.trim() || null,
            domain: input.domain || null,
            settings: input.settings || {},
          },
          include: {
            _count: {
              select: {
                projects: true,
                users: true,
                masterRoles: true,
                masterDepartments: true,
              },
            },
          },
        });

        return { organization };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        console.error('Organization creation error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create organization. Please try again.',
        });
      }
    }),

  /**
   * Update organization with conflict checking
   */
  update: protectedProcedure
    .input(UpdateOrganizationSchema)
    .mutation(async ({ input, ctx }) => {
      const { id, ...updateData } = input;

      try {
        // Check if organization exists
        const existing = await prisma.organization.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Organization not found.',
          });
        }

        // Validate slug uniqueness if updating slug
        if (updateData.slug && updateData.slug !== existing.slug) {
          const isSlugUnique = await validateSlugUniqueness(updateData.slug, id);
          if (!isSlugUnique) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `An organization with the slug "${updateData.slug}" already exists.`,
            });
          }
        }

        // Check name uniqueness if updating name
        if (updateData.name && updateData.name !== existing.name) {
          const existingByName = await prisma.organization.findFirst({
            where: {
              name: { equals: updateData.name, mode: 'insensitive' },
              id: { not: id },
            },
          });

          if (existingByName) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `An organization named "${updateData.name}" already exists.`,
            });
          }
        }

        // Check domain uniqueness if updating domain
        if (updateData.domain && updateData.domain !== existing.domain) {
          const existingByDomain = await prisma.organization.findFirst({
            where: {
              domain: updateData.domain,
              id: { not: id },
            },
          });

          if (existingByDomain) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `An organization with the domain "${updateData.domain}" already exists.`,
            });
          }
        }

        // Update organization
        const organization = await prisma.organization.update({
          where: { id },
          data: {
            ...(updateData.name && { name: updateData.name.trim() }),
            ...(updateData.slug && { slug: updateData.slug }),
            ...(updateData.description !== undefined && {
              description: updateData.description?.trim() || null
            }),
            ...(updateData.domain !== undefined && { domain: updateData.domain }),
            ...(updateData.settings && { settings: updateData.settings }),
          },
          include: {
            _count: {
              select: {
                projects: true,
                users: true,
                masterRoles: true,
                masterDepartments: true,
              },
            },
          },
        });

        return { organization };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        console.error('Organization update error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update organization. Please try again.',
        });
      }
    }),

  /**
   * Delete organization with constraint checking
   */
  delete: protectedProcedure
    .input(DeleteOrganizationSchema)
    .mutation(async ({ input, ctx }) => {
      const { id, force = false, transferProjectsTo } = input;

      try {
        // Check if organization exists
        const existing = await prisma.organization.findUnique({
          where: { id },
        });

        if (!existing) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Organization not found.',
          });
        }

        // Check deletion constraints
        const constraints = await checkDeletionConstraints(id);

        if (!force && !constraints.canDelete) {
          const issues = [];
          if (constraints.constraints.projects > 0) {
            issues.push(`${constraints.constraints.projects} project(s)`);
          }
          if (constraints.constraints.users > 0) {
            issues.push(`${constraints.constraints.users} user(s)`);
          }

          throw new TRPCError({
            code: 'CONFLICT',
            message: `Cannot delete organization. It still has ${issues.join(' and ')}. Either transfer them to another organization or use force delete.`,
            cause: constraints.constraints,
          });
        }

        // If transferring projects, validate target organization
        if (transferProjectsTo) {
          const targetOrg = await prisma.organization.findUnique({
            where: { id: transferProjectsTo },
          });

          if (!targetOrg) {
            throw new TRPCError({
              code: 'NOT_FOUND',
              message: 'Target organization for project transfer not found.',
            });
          }

          if (targetOrg.id === id) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'Cannot transfer projects to the same organization being deleted.',
            });
          }
        }

        // Execute deletion in transaction
        await prisma.$transaction(async (tx) => {
          // Transfer projects if specified
          if (transferProjectsTo && constraints.constraints.projects > 0) {
            await tx.project.updateMany({
              where: { organizationId: id },
              data: { organizationId: transferProjectsTo },
            });
          }

          // Handle force deletion
          if (force) {
            // Delete all related entities
            await tx.project.deleteMany({ where: { organizationId: id } });
            await tx.user.updateMany({
              where: { organizationId: id },
              data: { organizationId: null }
            });
          }

          // Delete the organization (cascading will handle roles and departments)
          await tx.organization.delete({ where: { id } });
        });

        return { success: true };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        console.error('Organization deletion error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete organization. Please try again.',
        });
      }
    }),

  /**
   * Check if organization slug is available
   */
  checkSlugAvailability: publicProcedure
    .input(z.object({
      slug: z.string().min(3).max(50),
      excludeId: CuidSchema.optional(),
    }))
    .query(async ({ input }) => {
      try {
        const isAvailable = await validateSlugUniqueness(input.slug, input.excludeId);
        return { available: isAvailable };
      } catch (error) {
        console.error('Slug availability check error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to check slug availability.',
        });
      }
    }),

  /**
   * Get organization statistics
   */
  getStats: protectedProcedure
    .input(z.object({ id: CuidSchema }))
    .query(async ({ input }) => {
      try {
        const organization = await prisma.organization.findUnique({
          where: { id: input.id },
          include: {
            _count: {
              select: {
                projects: true,
                users: true,
                masterRoles: true,
                masterDepartments: true,
              },
            },
          },
        });

        if (!organization) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Organization not found.',
          });
        }

        // Get additional stats
        const [activeProjects, completedProjects] = await Promise.all([
          prisma.project.count({
            where: { organizationId: input.id, status: 'active' },
          }),
          prisma.project.count({
            where: { organizationId: input.id, status: 'completed' },
          }),
        ]);

        return {
          organization: {
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
          },
          stats: {
            totalProjects: organization._count.projects,
            activeProjects,
            completedProjects,
            totalUsers: organization._count.users,
            totalRoles: organization._count.masterRoles,
            totalDepartments: organization._count.masterDepartments,
          },
        };
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }

        console.error('Organization stats error:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch organization statistics.',
        });
      }
    }),
});