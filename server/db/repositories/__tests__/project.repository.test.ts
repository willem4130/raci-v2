import { PrismaClient } from '@prisma/client'

// Mock database error classes
class DatabaseError extends Error {
  constructor(message: string, public readonly operation: string, public readonly originalError?: unknown) {
    super(message)
    this.name = 'DatabaseError'
  }
}

class NotFoundError extends DatabaseError {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'READ')
    this.name = 'NotFoundError'
  }
}

class ConflictError extends DatabaseError {
  constructor(message: string, operation = 'CREATE') {
    super(message, operation)
    this.name = 'ConflictError'
  }
}

// Create mock functions that can be referenced safely
const mockPrismaProject = {
  create: jest.fn() as jest.MockedFunction<any>,
  findUnique: jest.fn() as jest.MockedFunction<any>,
  findMany: jest.fn() as jest.MockedFunction<any>,
  update: jest.fn() as jest.MockedFunction<any>,
  delete: jest.fn() as jest.MockedFunction<any>,
  count: jest.fn() as jest.MockedFunction<any>,
}

const mockPrismaClient = {
  project: mockPrismaProject,
  $transaction: jest.fn(),
} as unknown as jest.Mocked<PrismaClient>

// Mock the withTransaction function
const mockWithTransaction = jest.fn((callback) => callback(mockPrismaClient))

// Mock handlePrismaError function
const mockHandlePrismaError = jest.fn((error: unknown, operation: string) => {
  if (error && typeof error === 'object' && 'code' in error) {
    const prismaError = error as { code: string; message: string }
    switch (prismaError.code) {
      case 'P2002':
        throw new ConflictError('Unique constraint violation', operation)
      case 'P2025':
        throw new NotFoundError('Record', 'unknown')
      case 'P2003':
        throw new DatabaseError('Foreign key constraint violation', operation, error)
      default:
        throw new DatabaseError(prismaError.message, operation, error)
    }
  }
  throw new DatabaseError('Unknown database error', operation, error)
})

// Mock the entire client module
jest.mock('../../client', () => ({
  prismaClient: mockPrismaClient,
  withTransaction: mockWithTransaction,
  handlePrismaError: mockHandlePrismaError,
  DatabaseError,
  ConflictError,
  NotFoundError,
}))

// Import after mocking
import { ProjectRepository, type ProjectCreateInput, type ProjectUpdateInput, type ProjectWhereInput } from '../project.repository'

describe('ProjectRepository', () => {
  let repository: ProjectRepository
  let mockProject: any
  let mockCreateInput: ProjectCreateInput
  let mockUpdateInput: ProjectUpdateInput

  beforeEach(() => {
    repository = new ProjectRepository(mockPrismaClient)
    jest.clearAllMocks()

    mockProject = {
      id: 'proj_123',
      name: 'Test Project',
      description: 'A test project',
      status: 'active',
      settings: { theme: 'light' },
      organizationId: 'org_123',
      createdById: 'user_123',
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    mockCreateInput = {
      name: 'Test Project',
      description: 'A test project',
      organizationId: 'org_123',
      createdById: 'user_123',
    }

    mockUpdateInput = {
      name: 'Updated Project Name',
      description: 'Updated description',
    }
  })

  describe('create', () => {
    it('should create a project successfully', async () => {
      (mockPrismaClient.project.create as jest.Mock).mockResolvedValue(mockProject)

      const result = await repository.create(mockCreateInput)

      expect(mockPrismaClient.project.create).toHaveBeenCalledWith({
        data: {
          name: 'Test Project',
          description: 'A test project',
          organization: { connect: { id: 'org_123' } },
          createdBy: { connect: { id: 'user_123' } },
        },
      })
      expect(result).toEqual(mockProject)
    })

    it('should create a project with transaction client', async () => {
      const mockTxClient = { project: { create: jest.fn().mockResolvedValue(mockProject) } }
      
      const result = await repository.create(mockCreateInput, mockTxClient as any)

      expect(mockTxClient.project.create).toHaveBeenCalledWith({
        data: {
          name: 'Test Project',
          description: 'A test project',
          organization: { connect: { id: 'org_123' } },
          createdBy: { connect: { id: 'user_123' } },
        },
      })
      expect(result).toEqual(mockProject)
    })

    it('should handle unique constraint violation', async () => {
      const prismaError = { code: 'P2002', message: 'Unique constraint failed' }
      (mockPrismaClient.project.create as jest.Mock).mockRejectedValue(prismaError)

      await expect(repository.create(mockCreateInput)).rejects.toThrow(ConflictError)
    })

    it('should handle foreign key constraint violation', async () => {
      const prismaError = { code: 'P2003', message: 'Foreign key constraint failed' }
      (mockPrismaClient.project.create as jest.Mock).mockRejectedValue(prismaError)

      await expect(repository.create(mockCreateInput)).rejects.toThrow(DatabaseError)
    })
  })

  describe('findById', () => {
    it('should find a project by id', async () => {
      mockPrismaClient.project.findUnique.mockResolvedValue(mockProject)

      const result = await repository.findById('proj_123')

      expect(mockPrismaClient.project.findUnique).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
      })
      expect(result).toEqual(mockProject)
    })

    it('should return null when project not found', async () => {
      mockPrismaClient.project.findUnique.mockResolvedValue(null)

      const result = await repository.findById('nonexistent')

      expect(result).toBeNull()
    })

    it('should work with transaction client', async () => {
      const mockTxClient = { project: { findUnique: jest.fn().mockResolvedValue(mockProject) } }

      const result = await repository.findById('proj_123', mockTxClient as any)

      expect(mockTxClient.project.findUnique).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
      })
      expect(result).toEqual(mockProject)
    })
  })

  describe('findByIdWithRelations', () => {
    it('should find project with specified relations', async () => {
      const projectWithRelations = {
        ...mockProject,
        organization: { id: 'org_123', name: 'Test Org', slug: 'test-org' },
        createdBy: { id: 'user_123', name: 'Test User', email: 'test@example.com' },
        _count: { stakeholders: 5, tasks: 10 },
      }

      mockPrismaClient.project.findUnique.mockResolvedValue(projectWithRelations)

      const result = await repository.findByIdWithRelations('proj_123', {
        organization: true,
        createdBy: true,
        _count: true,
      })

      expect(mockPrismaClient.project.findUnique).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          stakeholders: false,
          tasks: false,
          _count: {
            select: {
              stakeholders: { where: { isActive: true } },
              tasks: true,
            },
          },
        },
      })
      expect(result).toEqual(projectWithRelations)
    })
  })

  describe('findMany', () => {
    it('should find projects with default filters', async () => {
      const projects = [mockProject]
      (mockPrismaClient.project.findMany as jest.Mock).mockResolvedValue(projects)

      const result = await repository.findMany()

      expect(mockPrismaClient.project.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
      })
      expect(result).toEqual(projects)
    })

    it('should find projects with filters', async () => {
      const projects = [mockProject]
      const where: ProjectWhereInput = {
        organizationId: 'org_123',
        status: 'active',
        name: { contains: 'test', mode: 'insensitive' },
      }

      (mockPrismaClient.project.findMany as jest.Mock).mockResolvedValue(projects)

      const result = await repository.findMany(where)

      expect(mockPrismaClient.project.findMany).toHaveBeenCalledWith({
        where: {
          organizationId: 'org_123',
          status: 'active',
          name: { contains: 'test', mode: 'insensitive' },
        },
        orderBy: { createdAt: 'desc' },
      })
      expect(result).toEqual(projects)
    })
  })

  describe('findManyWithOptions', () => {
    it('should find projects with pagination and ordering', async () => {
      const projects = [mockProject]
      (mockPrismaClient.project.findMany as jest.Mock).mockResolvedValue(projects)
      (mockPrismaClient.project.count as jest.Mock).mockResolvedValue(25)

      const result = await repository.findManyWithOptions(
        { organizationId: 'org_123' },
        {
          pagination: { skip: 0, take: 10 },
          orderBy: { name: 'asc' },
        }
      )

      expect(mockPrismaClient.project.findMany).toHaveBeenCalledWith({
        where: { organizationId: 'org_123' },
        skip: 0,
        take: 10,
        orderBy: { name: 'asc' },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          _count: {
            select: {
              stakeholders: { where: { isActive: true } },
              tasks: true,
            },
          },
        },
      })

      expect(mockPrismaClient.project.count).toHaveBeenCalledWith({
        where: { organizationId: 'org_123' },
      })

      expect(result).toEqual({
        data: projects,
        total: 25,
        hasMore: true,
      })
    })

    it('should calculate hasMore correctly when no more pages', async () => {
      const projects = [mockProject]
      (mockPrismaClient.project.findMany as jest.Mock).mockResolvedValue(projects)
      (mockPrismaClient.project.count as jest.Mock).mockResolvedValue(5)

      const result = await repository.findManyWithOptions(
        {},
        { pagination: { skip: 0, take: 10 } }
      )

      expect(result.hasMore).toBe(false)
    })
  })

  describe('update', () => {
    it('should update a project successfully', async () => {
      const updatedProject = { ...mockProject, ...mockUpdateInput }
      (mockPrismaClient.project.update as jest.Mock).mockResolvedValue(updatedProject)

      const result = await repository.update('proj_123', mockUpdateInput)

      expect(mockPrismaClient.project.update).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
        data: mockUpdateInput,
      })
      expect(result).toEqual(updatedProject)
    })

    it('should handle record not found', async () => {
      const prismaError = { code: 'P2025', message: 'Record not found' }
      (mockPrismaClient.project.update as jest.Mock).mockRejectedValue(prismaError)

      await expect(repository.update('nonexistent', mockUpdateInput))
        .rejects.toThrow(NotFoundError)
    })

    it('should work with transaction client', async () => {
      const updatedProject = { ...mockProject, ...mockUpdateInput }
      const mockTxClient = { project: { update: jest.fn().mockResolvedValue(updatedProject) } }

      const result = await repository.update('proj_123', mockUpdateInput, mockTxClient as any)

      expect(mockTxClient.project.update).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
        data: mockUpdateInput,
      })
      expect(result).toEqual(updatedProject)
    })
  })

  describe('delete', () => {
    it('should delete a project successfully', async () => {
      (mockPrismaClient.project.delete as jest.Mock).mockResolvedValue(mockProject)

      const result = await repository.delete('proj_123')

      expect(mockPrismaClient.project.delete).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
      })
      expect(result).toEqual(mockProject)
    })

    it('should handle record not found on delete', async () => {
      const prismaError = { code: 'P2025', message: 'Record not found' }
      (mockPrismaClient.project.delete as jest.Mock).mockRejectedValue(prismaError)

      await expect(repository.delete('nonexistent')).rejects.toThrow(NotFoundError)
    })
  })

  describe('count', () => {
    it('should count projects with filters', async () => {
      (mockPrismaClient.project.count as jest.Mock).mockResolvedValue(42)

      const result = await repository.count({ organizationId: 'org_123' })

      expect(mockPrismaClient.project.count).toHaveBeenCalledWith({
        where: { organizationId: 'org_123' },
      })
      expect(result).toBe(42)
    })
  })

  describe('bulk operations', () => {
    describe('createMany', () => {
      it('should create multiple projects in transaction', async () => {
        const projects = [mockProject, { ...mockProject, id: 'proj_456' }]
        
        // Mock the transaction wrapper
        mockWithTransaction.mockImplementation(async (callback) => {
          const mockTxClient = {
            project: { create: jest.fn() }
          }
          
          // First call returns first project, second call returns second project
          mockTxClient.project.create
            .mockResolvedValueOnce(projects[0])
            .mockResolvedValueOnce(projects[1])
          
          return await callback(mockTxClient)
        })

        const inputs = [mockCreateInput, { ...mockCreateInput, name: 'Second Project' }]
        const result = await repository.createMany(inputs)

        expect(result).toEqual(projects)
        expect(mockWithTransaction).toHaveBeenCalledWith(expect.any(Function))
      })

      it('should rollback transaction on error', async () => {
        const error = new DatabaseError('Transaction failed', 'CREATE_MANY', new Error('DB Error'))
        
        mockWithTransaction.mockRejectedValue(error)

        const inputs = [mockCreateInput]
        
        await expect(repository.createMany(inputs)).rejects.toThrow(DatabaseError)
      })
    })

    describe('updateMany', () => {
      it('should update multiple projects in transaction', async () => {
        const updates = [
          { id: 'proj_123', data: { name: 'Updated 1' } },
          { id: 'proj_456', data: { name: 'Updated 2' } },
        ]
        
        const updatedProjects = [
          { ...mockProject, name: 'Updated 1' },
          { ...mockProject, id: 'proj_456', name: 'Updated 2' },
        ]

        mockWithTransaction.mockImplementation(async (callback) => {
          const mockTxClient = {
            project: { update: jest.fn() }
          }
          
          mockTxClient.project.update
            .mockResolvedValueOnce(updatedProjects[0])
            .mockResolvedValueOnce(updatedProjects[1])
          
          return await callback(mockTxClient)
        })

        const result = await repository.updateMany(updates)

        expect(result).toEqual(updatedProjects)
        expect(mockWithTransaction).toHaveBeenCalledWith(expect.any(Function))
      })
    })

    describe('deleteMany', () => {
      it('should delete multiple projects in transaction', async () => {
        const ids = ['proj_123', 'proj_456']
        const deletedProjects = [
          mockProject,
          { ...mockProject, id: 'proj_456' },
        ]

        mockWithTransaction.mockImplementation(async (callback) => {
          const mockTxClient = {
            project: { delete: jest.fn() }
          }
          
          mockTxClient.project.delete
            .mockResolvedValueOnce(deletedProjects[0])
            .mockResolvedValueOnce(deletedProjects[1])
          
          return await callback(mockTxClient)
        })

        const result = await repository.deleteMany(ids)

        expect(result).toEqual(deletedProjects)
        expect(mockWithTransaction).toHaveBeenCalledWith(expect.any(Function))
      })
    })
  })

  describe('archive operations', () => {
    it('should archive a single project', async () => {
      const archivedProject = { ...mockProject, status: 'archived' }
      (mockPrismaClient.project.update as jest.Mock).mockResolvedValue(archivedProject)

      const result = await repository.archive('proj_123')

      expect(mockPrismaClient.project.update).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
        data: { status: 'archived' },
      })
      expect(result).toEqual(archivedProject)
    })

    it('should archive multiple projects', async () => {
      const ids = ['proj_123', 'proj_456']
      const archivedProjects = [
        { ...mockProject, status: 'archived' },
        { ...mockProject, id: 'proj_456', status: 'archived' },
      ]

      mockWithTransaction.mockImplementation(async (callback) => {
        const mockTxClient = {
          project: { update: jest.fn() }
        }
        
        mockTxClient.project.update
          .mockResolvedValueOnce(archivedProjects[0])
          .mockResolvedValueOnce(archivedProjects[1])
        
        return await callback(mockTxClient)
      })

      const result = await repository.archiveMany(ids)

      expect(result).toEqual(archivedProjects)
    })
  })

  describe('specialized find methods', () => {
    it('should find projects by organization', async () => {
      const mockResponse = { data: [mockProject], total: 1, hasMore: false }
      
      // Mock the findManyWithOptions method
      jest.spyOn(repository, 'findManyWithOptions').mockResolvedValue(mockResponse)

      const result = await repository.findByOrganization('org_123', { status: 'active' })

      expect(repository.findManyWithOptions).toHaveBeenCalledWith(
        { organizationId: 'org_123', status: 'active' },
        {}
      )
      expect(result).toEqual(mockResponse)
    })

    it('should find projects by creator', async () => {
      const mockResponse = { data: [mockProject], total: 1, hasMore: false }
      
      // Mock the findManyWithOptions method
      jest.spyOn(repository, 'findManyWithOptions').mockResolvedValue(mockResponse)

      const result = await repository.findByCreator('user_123', { status: 'active' })

      expect(repository.findManyWithOptions).toHaveBeenCalledWith(
        { createdById: 'user_123', status: 'active' },
        {}
      )
      expect(result).toEqual(mockResponse)
    })
  })

  describe('data validation', () => {
    it('should handle invalid data gracefully', async () => {
      const invalidInput = {
        ...mockCreateInput,
        organizationId: '', // Empty string should trigger validation
      }

      const validationError = { code: 'P2003', message: 'Foreign key constraint failed' }
      (mockPrismaClient.project.create as jest.Mock).mockRejectedValue(validationError)

      await expect(repository.create(invalidInput)).rejects.toThrow(DatabaseError)
      expect(mockPrismaClient.project.create).toHaveBeenCalled()
    })

    it('should handle null and undefined values in updates', async () => {
      const updateWithNulls: ProjectUpdateInput = {
        description: null,
        settings: undefined,
      }

      const updatedProject = { ...mockProject, description: null }
      (mockPrismaClient.project.update as jest.Mock).mockResolvedValue(updatedProject)

      const result = await repository.update('proj_123', updateWithNulls)

      expect(mockPrismaClient.project.update).toHaveBeenCalledWith({
        where: { id: 'proj_123' },
        data: updateWithNulls,
      })
      expect(result).toEqual(updatedProject)
    })
  })

  describe('error handling edge cases', () => {
    it('should handle database connection timeout', async () => {
      const timeoutError = { code: 'P2024', message: 'Connection timeout' }
      (mockPrismaClient.project.findUnique as jest.Mock).mockRejectedValue(timeoutError)

      await expect(repository.findById('proj_123')).rejects.toThrow(DatabaseError)
    })

    it('should handle unknown Prisma errors', async () => {
      const unknownError = { code: 'P9999', message: 'Unknown error' }
      (mockPrismaClient.project.create as jest.Mock).mockRejectedValue(unknownError)

      await expect(repository.create(mockCreateInput)).rejects.toThrow(DatabaseError)
    })

    it('should handle non-Prisma errors', async () => {
      const genericError = new Error('Generic error')
      (mockPrismaClient.project.create as jest.Mock).mockRejectedValue(genericError)

      await expect(repository.create(mockCreateInput)).rejects.toThrow(DatabaseError)
    })
  })

  describe('transaction rollback scenarios', () => {
    it('should rollback transaction when intermediate operation fails', async () => {
      mockWithTransaction.mockImplementation(async (callback) => {
        const mockTxClient = {
          project: {
            create: jest.fn()
              .mockResolvedValueOnce(mockProject) // First create succeeds
              .mockRejectedValueOnce(new Error('Second create fails')) // Second fails
          }
        }
        
        return await callback(mockTxClient)
      })

      const inputs = [
        mockCreateInput,
        { ...mockCreateInput, name: 'Second Project' },
      ]

      await expect(repository.createMany(inputs)).rejects.toThrow(DatabaseError)
    })

    it('should ensure data consistency in bulk operations', async () => {
      let transactionCallbackCalled = false
      
      mockWithTransaction.mockImplementation(async (callback) => {
        transactionCallbackCalled = true
        // Simulate all operations succeeding within transaction
        const mockTxClient = {
          project: {
            update: jest.fn()
              .mockResolvedValueOnce({ ...mockProject, name: 'Updated 1' })
              .mockResolvedValueOnce({ ...mockProject, id: 'proj_456', name: 'Updated 2' })
          }
        }
        
        return await callback(mockTxClient)
      })

      const updates = [
        { id: 'proj_123', data: { name: 'Updated 1' } },
        { id: 'proj_456', data: { name: 'Updated 2' } },
      ]

      await repository.updateMany(updates)

      expect(transactionCallbackCalled).toBe(true)
      expect(mockWithTransaction).toHaveBeenCalledWith(expect.any(Function))
    })
  })
})