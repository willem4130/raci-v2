import type { PrismaClient } from '@prisma/client'

// Base repository interface for common CRUD operations
export interface BaseRepository<T, CreateInput, UpdateInput, WhereInput = any> {
  create(data: CreateInput, tx?: PrismaClient): Promise<T>
  findById(id: string, tx?: PrismaClient): Promise<T | null>
  findMany(where?: WhereInput, tx?: PrismaClient): Promise<T[]>
  update(id: string, data: UpdateInput, tx?: PrismaClient): Promise<T>
  delete(id: string, tx?: PrismaClient): Promise<T>
  count(where?: WhereInput, tx?: PrismaClient): Promise<number>
}

// Pagination options for list operations
export interface PaginationOptions {
  skip?: number
  take?: number
}

// Common query options
export interface QueryOptions<OrderBy = any> {
  pagination?: PaginationOptions
  orderBy?: OrderBy
  include?: Record<string, boolean | any>
}

// Repository response for paginated queries
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  hasMore: boolean
}