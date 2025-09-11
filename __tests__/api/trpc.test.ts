/**
 * tRPC Router Integration Tests
 * Tests API endpoints with proper type safety and error handling
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { TRPCError } from '@trpc/server';
import { appRouter } from '../../server/api/trpc';
import { createTRPCMsw } from 'msw-trpc';
import type { AppRouter } from '../../server/api/trpc';

// Mock database client
const mockDb = {
  project: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  organization: {
    create: jest.fn(),
    findUnique: jest.fn(),
  },
  user: {
    create: jest.fn(),
    findUnique: jest.fn(),
  },
};

// Create test context
const createTestContext = () => ({
  db: mockDb,
  user: {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'user' as const,
  },
});

describe('tRPC API Integration', () => {
  let caller: ReturnType<typeof appRouter.createCaller>;

  beforeEach(() => {
    caller = appRouter.createCaller(createTestContext());
    jest.clearAllMocks();
  });

  describe('Project Router', () => {
    it('should create project successfully', async () => {
      const mockProject = {
        id: 'project-1',
        name: 'Test Project',
        description: 'Test Description',
        status: 'planning' as const,
        organizationId: 'org-1',
        createdById: 'test-user-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.project.create.mockResolvedValue(mockProject);

      const result = await caller.project.create({
        name: 'Test Project',
        description: 'Test Description',
        organizationId: 'org-1',
      });

      expect(result).toEqual(mockProject);
      expect(mockDb.project.create).toHaveBeenCalledWith({
        data: {
          name: 'Test Project',
          description: 'Test Description',
          organizationId: 'org-1',
          createdById: 'test-user-id',
          status: 'planning',
        },
      });
    });

    it('should handle project creation errors', async () => {
      mockDb.project.create.mockRejectedValue(new Error('Database error'));

      await expect(
        caller.project.create({
          name: 'Test Project',
          description: 'Test Description',
          organizationId: 'org-1',
        })
      ).rejects.toThrow(TRPCError);
    });

    it('should list projects with pagination', async () => {
      const mockProjects = [
        { id: '1', name: 'Project 1', status: 'active' },
        { id: '2', name: 'Project 2', status: 'planning' },
      ];

      mockDb.project.findMany.mockResolvedValue(mockProjects);

      const result = await caller.project.list({
        page: 1,
        limit: 10,
      });

      expect(result.projects).toEqual(mockProjects);
      expect(mockDb.project.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        where: {},
        include: expect.any(Object),
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('Template Router', () => {
    it('should get template gallery', async () => {
      const mockTemplates = [
        {
          id: 'template-1',
          name: 'Software Development',
          category: 'IT',
          usageCount: 150,
          rating: 4.5,
        },
      ];

      // Mock the template query
      mockDb.project.findMany.mockResolvedValue(mockTemplates);

      const result = await caller.templates.getTemplateGallery({
        page: 1,
        limit: 20,
        sortBy: 'usageCount',
        sortOrder: 'desc',
      });

      expect(result.templates).toBeDefined();
      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: expect.any(Number),
        hasNext: expect.any(Boolean),
        hasPrev: false,
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle unauthorized access', async () => {
      const unauthorizedCaller = appRouter.createCaller({
        ...createTestContext(),
        user: null,
      });

      await expect(
        unauthorizedCaller.project.create({
          name: 'Test Project',
          description: 'Test Description',
          organizationId: 'org-1',
        })
      ).rejects.toThrow('UNAUTHORIZED');
    });

    it('should validate input schemas', async () => {
      await expect(
        caller.project.create({
          name: '', // Invalid empty name
          description: 'Test Description',
          organizationId: 'org-1',
        })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe('Type Safety', () => {
    it('should enforce correct input types', async () => {
      // TypeScript should catch these at compile time
      type ProjectCreateInput = Parameters<typeof caller.project.create>[0];
      
      const validInput: ProjectCreateInput = {
        name: 'Valid Name',
        description: 'Valid Description',
        organizationId: 'org-1',
      };

      expect(typeof validInput.name).toBe('string');
      expect(typeof validInput.organizationId).toBe('string');
    });

    it('should provide correct output types', async () => {
      mockDb.project.create.mockResolvedValue({
        id: 'project-1',
        name: 'Test Project',
        description: 'Test Description',
        status: 'planning',
        organizationId: 'org-1',
        createdById: 'test-user-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await caller.project.create({
        name: 'Test Project',
        description: 'Test Description',
        organizationId: 'org-1',
      });

      // TypeScript should infer correct types
      expect(typeof result.id).toBe('string');
      expect(typeof result.name).toBe('string');
      expect(result.createdAt).toBeInstanceOf(Date);
    });
  });
});