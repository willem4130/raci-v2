import type { Project, PrismaClient, Prisma } from '@prisma/client'
import { prismaClient, handlePrismaError, NotFoundError, withTransaction, TransactionClient } from '../client'
import type { BaseRepository, QueryOptions, PaginatedResponse } from './base.repository'

// Type for database operations
type DatabaseClient = PrismaClient | TransactionClient

// Type definitions for Project operations
export type ProjectCreateInput = {
  name: string
  description?: string | null
  status?: string
  settings?: Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue
  organizationId: string
  createdById: string
}

export type ProjectUpdateInput = Partial<Pick<Project, 'name' | 'description' | 'status' | 'settings'>>

export type ProjectWhereInput = {
  organizationId?: string
  organizationSlug?: string
  createdById?: string
  status?: string | { in: string[] } | { not: string }
  name?: { contains: string; mode?: 'insensitive' }
  includeArchived?: boolean
  search?: string
}

export type ProjectOrderBy = {
  createdAt?: 'asc' | 'desc'
  updatedAt?: 'asc' | 'desc'
  name?: 'asc' | 'desc'
  status?: 'asc' | 'desc'
}

export type ProjectWithRelations = Project & {
  organization?: {
    id: string
    name: string
    slug: string
    domain: string | null
    description?: string | null
  }
  createdBy?: { id: string; name: string | null; email: string }
  stakeholders?: Array<{
    id: string
    name: string
    email: string | null
    role: string | null
    department: string | null
  }>
  tasks?: Array<{
    id: string
    name: string
    status: string
    category: string | null
    priority: string | null
  }>
  _count?: {
    stakeholders: number
    tasks: number
  }
}

class ProjectRepository implements BaseRepository<Project, ProjectCreateInput, ProjectUpdateInput, ProjectWhereInput> {
  constructor(private db: PrismaClient = prismaClient) {}

  async create(data: ProjectCreateInput, tx?: DatabaseClient): Promise<Project> {
    const client = tx || this.db
    
    try {
      const { organizationId, createdById, ...createData } = data
      return await client.project.create({
        data: {
          ...createData,
          organization: { connect: { id: organizationId } },
          createdBy: { connect: { id: createdById } },
        },
      })
    } catch (error) {
      handlePrismaError(error, 'CREATE_PROJECT')
    }
  }

  async findById(id: string, tx?: DatabaseClient): Promise<Project | null> {
    const client = tx || this.db
    
    try {
      return await client.project.findUnique({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_PROJECT')
    }
  }

  async findByIdWithRelations(
    id: string, 
    include: Partial<Record<'organization' | 'createdBy' | 'stakeholders' | 'tasks' | '_count', boolean>> = {},
    tx?: DatabaseClient
  ): Promise<ProjectWithRelations | null> {
    const client = tx || this.db
    
    try {
      return await client.project.findUnique({
        where: { id },
        include: {
          organization: include.organization ? {
            select: { id: true, name: true, slug: true }
          } : false,
          createdBy: include.createdBy ? {
            select: { id: true, name: true, email: true }
          } : false,
          stakeholders: include.stakeholders ? {
            select: { id: true, name: true, email: true },
            where: { isActive: true }
          } : false,
          tasks: include.tasks ? {
            select: { id: true, name: true, status: true },
            orderBy: { order: 'asc' }
          } : false,
          _count: include._count ? {
            select: {
              stakeholders: { where: { isActive: true } },
              tasks: true
            }
          } : false,
        },
      }) as ProjectWithRelations | null
    } catch (error) {
      handlePrismaError(error, 'FIND_PROJECT_WITH_RELATIONS')
    }
  }

  async findMany(where: ProjectWhereInput = {}, tx?: DatabaseClient): Promise<Project[]> {
    const client = tx || this.db
    
    try {
      return await client.project.findMany({
        where: this.buildWhereClause(where),
        orderBy: { createdAt: 'desc' },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_PROJECTS')
    }
  }

  async findManyWithOptions(
    where: ProjectWhereInput = {},
    options: QueryOptions<ProjectOrderBy> = {},
    tx?: DatabaseClient
  ): Promise<PaginatedResponse<ProjectWithRelations>> {
    const client = tx || this.db
    
    try {
      const whereClause = this.buildWhereClause(where)
      
      const [data, total] = await Promise.all([
        client.project.findMany({
          where: whereClause,
          skip: options.pagination?.skip,
          take: options.pagination?.take,
          orderBy: options.orderBy || { createdAt: 'desc' },
          include: {
            organization: { select: { id: true, name: true, slug: true } },
            createdBy: { select: { id: true, name: true, email: true } },
            _count: {
              select: {
                stakeholders: { where: { isActive: true } },
                tasks: true
              }
            },
          },
        }),
        client.project.count({ where: whereClause }),
      ])

      const hasMore = options.pagination?.take 
        ? (options.pagination.skip || 0) + options.pagination.take < total
        : false

      return { data, total, hasMore }
    } catch (error) {
      handlePrismaError(error, 'FIND_PROJECTS_WITH_OPTIONS')
    }
  }

  async update(id: string, data: ProjectUpdateInput, tx?: DatabaseClient): Promise<Project> {
    const client = tx || this.db
    
    try {
      return await client.project.update({
        where: { id },
        data: data as Prisma.ProjectUpdateInput,
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_PROJECT')
    }
  }

  async delete(id: string, tx?: DatabaseClient): Promise<Project> {
    const client = tx || this.db
    
    try {
      return await client.project.delete({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_PROJECT')
    }
  }

  async count(where: ProjectWhereInput = {}, tx?: DatabaseClient): Promise<number> {
    const client = tx || this.db
    
    try {
      return await client.project.count({
        where: this.buildWhereClause(where),
      })
    } catch (error) {
      handlePrismaError(error, 'COUNT_PROJECTS')
    }
  }

  // Bulk operations with transaction support
  async createMany(projects: ProjectCreateInput[]): Promise<Project[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const project of projects) {
        const result = await this.create(project, tx)
        results.push(result)
      }
      return results
    })
  }

  async updateMany(updates: Array<{ id: string; data: ProjectUpdateInput }>): Promise<Project[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const { id, data } of updates) {
        const result = await this.update(id, data, tx)
        results.push(result)
      }
      return results
    })
  }

  async deleteMany(ids: string[]): Promise<Project[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const id of ids) {
        const result = await this.delete(id, tx)
        results.push(result)
      }
      return results
    })
  }

  // Archive project instead of deleting (soft delete pattern)
  async archive(id: string, tx?: DatabaseClient): Promise<Project> {
    return this.update(id, { status: 'archived' }, tx)
  }

  async archiveMany(ids: string[]): Promise<Project[]> {
    return this.updateMany(ids.map(id => ({ id, data: { status: 'archived' } })))
  }

  // Find projects by organization with optional filters
  async findByOrganization(
    organizationId: string,
    filters: Omit<ProjectWhereInput, 'organizationId'> = {},
    options: QueryOptions<ProjectOrderBy> = {}
  ): Promise<PaginatedResponse<ProjectWithRelations>> {
    return this.findManyWithOptions(
      { ...filters, organizationId },
      options
    )
  }

  // Find projects created by a specific user
  async findByCreator(
    createdById: string,
    filters: Omit<ProjectWhereInput, 'createdById'> = {},
    options: QueryOptions<ProjectOrderBy> = {}
  ): Promise<PaginatedResponse<ProjectWithRelations>> {
    return this.findManyWithOptions(
      { ...filters, createdById },
      options
    )
  }

  // ============================================================================
  // Organization-Optimized Query Methods
  // ============================================================================

  /**
   * Find projects by organization with optimized queries
   */
  async findByOrganizationOptimized(
    organizationId: string,
    filters: {
      status?: string[]
      search?: string
      includeArchived?: boolean
      limit?: number
      sortBy?: keyof ProjectOrderBy
      sortOrder?: 'asc' | 'desc'
    } = {},
    tx?: DatabaseClient
  ): Promise<{ projects: ProjectWithRelations[]; total: number }> {
    const client = tx || this.db
    const {
      status,
      search,
      includeArchived = false,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = filters

    try {
      const where = this.buildWhereClause({
        organizationId,
        status: status ? { in: status } : undefined,
        search,
        includeArchived
      })

      const [projects, total] = await Promise.all([
        client.project.findMany({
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
              select: { id: true, name: true, email: true }
            },
            _count: {
              select: {
                stakeholders: { where: { isActive: true } },
                tasks: true
              }
            }
          },
          orderBy: { [sortBy]: sortOrder },
          take: limit,
        }),
        client.project.count({ where }),
      ])

      return { projects: projects as ProjectWithRelations[], total }
    } catch (error) {
      handlePrismaError(error, 'FIND_PROJECTS_BY_ORGANIZATION')
    }
  }

  /**
   * Find projects by organization slug with caching optimization
   */
  async findByOrganizationSlug(
    organizationSlug: string,
    filters: Omit<ProjectWhereInput, 'organizationSlug'> = {},
    options: QueryOptions<ProjectOrderBy> = {},
    tx?: DatabaseClient
  ): Promise<PaginatedResponse<ProjectWithRelations>> {
    return this.findManyWithOptions(
      { ...filters, organizationSlug },
      options,
      tx
    )
  }

  /**
   * Get organization project statistics
   */
  async getOrganizationProjectStats(
    organizationId: string,
    tx?: DatabaseClient
  ): Promise<{
    total: number
    active: number
    completed: number
    archived: number
    planning: number
    onHold: number
    cancelled: number
  }> {
    const client = tx || this.db

    try {
      const [total, active, completed, archived, planning, onHold, cancelled] = await Promise.all([
        client.project.count({ where: { organizationId } }),
        client.project.count({ where: { organizationId, status: 'active' } }),
        client.project.count({ where: { organizationId, status: 'completed' } }),
        client.project.count({ where: { organizationId, status: 'archived' } }),
        client.project.count({ where: { organizationId, status: 'planning' } }),
        client.project.count({ where: { organizationId, status: 'on_hold' } }),
        client.project.count({ where: { organizationId, status: 'cancelled' } }),
      ])

      return { total, active, completed, archived, planning, onHold, cancelled }
    } catch (error) {
      handlePrismaError(error, 'GET_ORGANIZATION_PROJECT_STATS')
    }
  }

  /**
   * Search projects across organizations with advanced filtering
   */
  async searchProjectsAcrossOrganizations(
    searchQuery: string,
    filters: {
      organizationIds?: string[]
      status?: string[]
      includeArchived?: boolean
      userOrganizationId?: string
    } = {},
    options: QueryOptions<ProjectOrderBy> = {},
    tx?: DatabaseClient
  ): Promise<PaginatedResponse<ProjectWithRelations>> {
    const client = tx || this.db
    const { organizationIds, status, includeArchived = false, userOrganizationId } = filters

    try {
      const where: Prisma.ProjectWhereInput = {
        OR: [
          { name: { contains: searchQuery, mode: 'insensitive' } },
          { description: { contains: searchQuery, mode: 'insensitive' } },
          {
            organization: {
              name: { contains: searchQuery, mode: 'insensitive' }
            }
          }
        ]
      }

      // Organization filtering
      if (organizationIds && organizationIds.length > 0) {
        where.organizationId = { in: organizationIds }
      } else if (userOrganizationId) {
        where.organizationId = userOrganizationId
      }

      // Status filtering
      if (status && status.length > 0) {
        if (includeArchived) {
          where.status = { in: status }
        } else {
          const statusFilter = status.filter(s => s !== 'archived')
          if (statusFilter.length > 0) {
            where.status = { in: statusFilter }
          }
        }
      } else if (!includeArchived) {
        where.status = { not: 'archived' }
      }

      const [data, total] = await Promise.all([
        client.project.findMany({
          where,
          skip: options.pagination?.skip,
          take: options.pagination?.take,
          orderBy: options.orderBy || { createdAt: 'desc' },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, domain: true }
            },
            createdBy: {
              select: { id: true, name: true, email: true }
            },
            _count: {
              select: {
                stakeholders: { where: { isActive: true } },
                tasks: true
              }
            }
          },
        }),
        client.project.count({ where }),
      ])

      const hasMore = options.pagination?.take
        ? (options.pagination.skip || 0) + options.pagination.take < total
        : false

      return { data: data as ProjectWithRelations[], total, hasMore }
    } catch (error) {
      handlePrismaError(error, 'SEARCH_PROJECTS_ACROSS_ORGANIZATIONS')
    }
  }

  /**
   * Transfer project to different organization
   */
  async transferToOrganization(
    projectId: string,
    targetOrganizationId: string,
    options: {
      transferStakeholders?: boolean
      transferRoles?: boolean
      transferDepartments?: boolean
    } = {},
    tx?: DatabaseClient
  ): Promise<Project> {
    const client = tx || this.db
    const { transferStakeholders = true, transferRoles = true, transferDepartments = true } = options

    try {
      return await withTransaction(async (transaction) => {
        // Update project organization
        const project = await transaction.project.update({
          where: { id: projectId },
          data: { organizationId: targetOrganizationId },
        })

        // Transfer related entities if requested
        if (transferStakeholders) {
          // Note: Stakeholders are project-scoped, so they move with the project
          // No additional action needed as they reference the project
        }

        if (transferRoles) {
          // Update project roles to reference master roles in target organization
          // This would require additional logic based on business requirements
        }

        if (transferDepartments) {
          // Update project departments to reference master departments in target organization
          // This would require additional logic based on business requirements
        }

        return project
      })
    } catch (error) {
      handlePrismaError(error, 'TRANSFER_PROJECT_TO_ORGANIZATION')
    }
  }

  private buildWhereClause(where: ProjectWhereInput): Prisma.ProjectWhereInput {
    const whereClause: Prisma.ProjectWhereInput = {}

    // Organization filtering
    if (where.organizationId) {
      whereClause.organizationId = where.organizationId
    } else if (where.organizationSlug) {
      whereClause.organization = {
        slug: where.organizationSlug
      }
    }

    if (where.createdById) {
      whereClause.createdById = where.createdById
    }

    // Enhanced status filtering
    if (where.status) {
      if (typeof where.status === 'string') {
        whereClause.status = where.status
      } else {
        whereClause.status = where.status
      }
    } else if (where.includeArchived === false) {
      // Default: exclude archived projects
      whereClause.status = { not: 'archived' }
    }

    // Search functionality
    if (where.search) {
      whereClause.OR = [
        { name: { contains: where.search, mode: 'insensitive' } },
        { description: { contains: where.search, mode: 'insensitive' } },
        {
          organization: {
            name: { contains: where.search, mode: 'insensitive' }
          }
        }
      ]
    } else if (where.name) {
      whereClause.name = where.name
    }

    return whereClause
  }
}

// Export singleton instance
export const projectRepository = new ProjectRepository()
export { ProjectRepository }