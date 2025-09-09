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
  createdById?: string
  status?: string
  name?: { contains: string; mode?: 'insensitive' }
}

export type ProjectOrderBy = {
  createdAt?: 'asc' | 'desc'
  updatedAt?: 'asc' | 'desc'
  name?: 'asc' | 'desc'
  status?: 'asc' | 'desc'
}

export type ProjectWithRelations = Project & {
  organization?: { id: string; name: string; slug: string }
  createdBy?: { id: string; name: string | null; email: string }
  stakeholders?: Array<{ id: string; name: string; email: string | null }>
  tasks?: Array<{ id: string; name: string; status: string }>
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

  private buildWhereClause(where: ProjectWhereInput): Prisma.ProjectWhereInput {
    const whereClause: Prisma.ProjectWhereInput = {}
    
    if (where.organizationId) {
      whereClause.organizationId = where.organizationId
    }
    
    if (where.createdById) {
      whereClause.createdById = where.createdById
    }
    
    if (where.status) {
      whereClause.status = where.status
    }
    
    if (where.name) {
      whereClause.name = where.name
    }
    
    return whereClause
  }
}

// Export singleton instance
export const projectRepository = new ProjectRepository()
export { ProjectRepository }