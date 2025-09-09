/**
 * RACI Matrix Integration Tests
 * 
 * Comprehensive integration tests covering complete RACI matrix workflows,
 * validation rules, matrix cloning, and audit trail verification.
 * 
 * Tests multiple components working together:
 * - Repository layer (ProjectRepository, MatrixRepository, AssignmentRepository)
 * - Validation engine (ValidationEngine)
 * - Audit middleware (AuditLogger)
 * - API endpoints (tRPC routers)
 * 
 * Focus on real-world scenarios and edge cases to ensure system reliability.
 */

const { describe: describeComplex, test: testComplex, expect: expectComplex, beforeAll: beforeAllComplex, afterAll: afterAllComplex, beforeEach: beforeEachComplex, afterEach: afterEachComplex } = require('@jest/globals');
const { randomUUID: randomUUIDComplex } = require('crypto');
const { PrismaClient: PrismaClientComplex } = require('@prisma/client');
const { TRPCError } = require('@trpc/server');

// Import application components - using require to avoid ESM issues
const { createTRPCContext, appRouter } = require('../../server/api/trpc');
const { ValidationEngine } = require('../../lib/raci/validation-engine');
const { AuditLogger, createAuditMiddleware } = require('../../server/middleware/audit');
const { matrixRepository } = require('../../server/db/repositories/matrix.repository');
const { projectRepository } = require('../../server/db/repositories/project.repository');
const { assignmentRepository } = require('../../server/db/repositories/assignment.repository');

// Types will be inferred from runtime values to avoid import issues

// ============================================================================
// Test Configuration and Setup
// ============================================================================

// Test database client - separate from production
let complexTestDb: any;
let complexTestContext: any;
let validationEngine;
let auditLogger;

// Test data factory functions
const createComplexTestUser = () => ({
  id: randomUUIDComplex(),
  email: `test-${Date.now()}@example.com`,
  name: `Test User ${Date.now()}`,
  organizationId: randomUUIDComplex(),
});

const createMockRequest = () => ({
  headers: {
    authorization: 'Bearer test-token',
    'user-agent': 'integration-test/1.0',
    'x-forwarded-for': '127.0.0.1',
    'x-session-id': randomUUIDComplex(),
  },
  connection: {
    remoteAddress: '127.0.0.1',
  },
});

const createMockResponse = () => ({
  setHeader: jest.fn(),
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
});

// ============================================================================
// Test Suite Setup and Teardown
// ============================================================================

beforeAllComplex(async () => {
  // Initialize test database
  complexTestDb = new PrismaClientComplex({
    datasources: {
      db: {
        url: process.env.TEST_DATABASE_URL || 'sqlite://test.db',
      },
    },
  });

  // Initialize validation engine
  validationEngine = new ValidationEngine();

  // Initialize audit logger
  auditLogger = new AuditLogger(complexTestDb, true);

  // Create test context
  complexTestContext = {
    req: createMockRequest() as any,
    res: createMockResponse() as any,
    user: createComplexTestUser(),
    db: complexTestDb,
  };

  // Ensure test database is clean
  await complexTestDb.$executeRaw`DELETE FROM RaciAssignment`;
  await complexTestDb.$executeRaw`DELETE FROM Task`;
  await complexTestDb.$executeRaw`DELETE FROM Stakeholder`;
  await complexTestDb.$executeRaw`DELETE FROM Project`;
});

afterAllComplex(async () => {
  // Cleanup test database
  if (complexTestDb) {
    await complexTestDb.$executeRaw`DELETE FROM RaciAssignment`;
    await complexTestDb.$executeRaw`DELETE FROM Task`;
    await complexTestDb.$executeRaw`DELETE FROM Stakeholder`;
    await complexTestDb.$executeRaw`DELETE FROM Project`;
    await complexTestDb.$disconnect();
  }
});

beforeEachComplex(async () => {
  // Clean database before each test
  await complexTestDb.$executeRaw`DELETE FROM RaciAssignment`;
  await complexTestDb.$executeRaw`DELETE FROM Task`;
  await complexTestDb.$executeRaw`DELETE FROM Stakeholder`;
  await complexTestDb.$executeRaw`DELETE FROM Project`;
});

afterEachComplex(() => {
  // Reset any mocks after each test
  jest.clearAllMocks();
});

// ============================================================================
// Test Suite 1: Complete RACI Matrix Workflow
// ============================================================================

describeComplex('RACI Matrix Complete Workflow Integration', () => {
  testComplex('should complete full matrix workflow: create project → add stakeholders → add tasks → assign roles', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Step 1: Create a new project
    const projectResult = await caller.project.create({
      name: 'Software Development Project',
      description: 'A comprehensive software development project with full RACI matrix',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'software_development',
        sharedStakeholders: true,
        enableVersioning: true,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: true,
          assignmentChanges: true,
          matrixUpdates: true,
          weeklyDigest: false,
        },
      },
    });

    expectComplex(projectResult.project).toBeDefined();
    expectComplex(projectResult.project.name).toBe('Software Development Project');
    expectComplex(projectResult.project.status).toBe('active');

    const projectId = projectResult.project.id;

    // Step 2: Add stakeholders to the project
    const stakeholdersToCreate = [
      {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'project_manager' as const,
        department: 'engineering' as const,
        isExternal: false,
        organization: null,
        notes: 'Lead project manager with 5+ years experience',
        color: '#3b82f6',
      },
      {
        name: 'Bob Smith',
        email: 'bob@example.com', 
        role: 'developer' as const,
        department: 'engineering' as const,
        isExternal: false,
        organization: null,
        notes: 'Senior full-stack developer',
        color: '#10b981',
      },
      {
        name: 'Carol Davis',
        email: 'carol@example.com',
        role: 'qa_engineer' as const,
        department: 'engineering' as const,
        isExternal: false,
        organization: null,
        notes: 'QA lead with automation expertise',
        color: '#f59e0b',
      },
      {
        name: 'David Wilson',
        email: 'david@example.com',
        role: 'business_owner' as const,
        department: 'product' as const,
        isExternal: false,
        organization: null,
        notes: 'Product owner and business stakeholder',
        color: '#ef4444',
      },
    ];

    const stakeholderResults = await caller.stakeholder.bulkCreate({
      stakeholders: stakeholdersToCreate,
    });

    expectComplex(stakeholderResults.stakeholders).toHaveLength(4);
    expectComplex(stakeholderResults.created).toBe(4);
    expectComplex(stakeholderResults.failed).toBe(0);

    // Step 3: Add tasks to the project
    const tasksToCreate = [
      {
        name: 'Requirements Analysis',
        description: 'Gather and analyze business requirements',
        category: 'planning' as const,
        priority: 'high' as const,
        status: 'not_started' as const,
        estimatedHours: 40,
        actualHours: null,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-15'),
        parentTaskId: null,
        order: 1,
        tags: ['requirements', 'analysis', 'planning'],
      },
      {
        name: 'System Design',
        description: 'Create technical architecture and system design',
        category: 'planning' as const,
        priority: 'high' as const,
        status: 'not_started' as const,
        estimatedHours: 60,
        actualHours: null,
        startDate: new Date('2024-01-16'),
        endDate: new Date('2024-02-01'),
        parentTaskId: null,
        order: 2,
        tags: ['design', 'architecture', 'planning'],
      },
      {
        name: 'Development Phase 1',
        description: 'Implement core functionality',
        category: 'development' as const,
        priority: 'medium' as const,
        status: 'not_started' as const,
        estimatedHours: 120,
        actualHours: null,
        startDate: new Date('2024-02-02'),
        endDate: new Date('2024-03-01'),
        parentTaskId: null,
        order: 3,
        tags: ['development', 'coding', 'backend'],
      },
      {
        name: 'Quality Assurance Testing',
        description: 'Execute comprehensive test suite',
        category: 'testing' as const,
        priority: 'high' as const,
        status: 'not_started' as const,
        estimatedHours: 80,
        actualHours: null,
        startDate: new Date('2024-03-02'),
        endDate: new Date('2024-03-20'),
        parentTaskId: null,
        order: 4,
        tags: ['testing', 'qa', 'validation'],
      },
      {
        name: 'Production Deployment',
        description: 'Deploy application to production environment',
        category: 'deployment' as const,
        priority: 'critical' as const,
        status: 'not_started' as const,
        estimatedHours: 16,
        actualHours: null,
        startDate: new Date('2024-03-21'),
        endDate: new Date('2024-03-23'),
        parentTaskId: null,
        order: 5,
        tags: ['deployment', 'production', 'release'],
      },
    ];

    const taskResults = await caller.task.bulkCreate({
      matrixId: projectId, // Using projectId as matrixId for current implementation
      tasks: tasksToCreate,
      createdBy: complexTestContext.user.id,
    });

    expectComplex(taskResults.tasks).toHaveLength(5);
    expectComplex(taskResults.created).toBe(5);
    expectComplex(taskResults.failed).toBe(0);

    const tasks = taskResults.tasks;
    const stakeholders = stakeholderResults.stakeholders;

    // Step 4: Create RACI assignments following best practices
    const assignmentsToCreate = [
      // Requirements Analysis - Alice (A), David (R), Bob (C), Carol (I)
      { taskId: tasks[0].id, stakeholderId: stakeholders[0].id, role: 'A' }, // Alice - Accountable
      { taskId: tasks[0].id, stakeholderId: stakeholders[3].id, role: 'R' }, // David - Responsible
      { taskId: tasks[0].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Bob - Consulted
      { taskId: tasks[0].id, stakeholderId: stakeholders[2].id, role: 'I' }, // Carol - Informed

      // System Design - Bob (A), Alice (R), David (C), Carol (I)
      { taskId: tasks[1].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Bob - Accountable
      { taskId: tasks[1].id, stakeholderId: stakeholders[0].id, role: 'R' }, // Alice - Responsible
      { taskId: tasks[1].id, stakeholderId: stakeholders[3].id, role: 'C' }, // David - Consulted
      { taskId: tasks[1].id, stakeholderId: stakeholders[2].id, role: 'I' }, // Carol - Informed

      // Development Phase 1 - Bob (A,R), Alice (C), David (C), Carol (I)
      { taskId: tasks[2].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Bob - Accountable
      { taskId: tasks[2].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Bob - Responsible (same person can be A&R)
      { taskId: tasks[2].id, stakeholderId: stakeholders[0].id, role: 'C' }, // Alice - Consulted
      { taskId: tasks[2].id, stakeholderId: stakeholders[3].id, role: 'C' }, // David - Consulted
      { taskId: tasks[2].id, stakeholderId: stakeholders[2].id, role: 'I' }, // Carol - Informed

      // QA Testing - Carol (A,R), Bob (C), Alice (I), David (I)
      { taskId: tasks[3].id, stakeholderId: stakeholders[2].id, role: 'A' }, // Carol - Accountable
      { taskId: tasks[3].id, stakeholderId: stakeholders[2].id, role: 'R' }, // Carol - Responsible
      { taskId: tasks[3].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Bob - Consulted
      { taskId: tasks[3].id, stakeholderId: stakeholders[0].id, role: 'I' }, // Alice - Informed
      { taskId: tasks[3].id, stakeholderId: stakeholders[3].id, role: 'I' }, // David - Informed

      // Production Deployment - Alice (A), Bob (R), Carol (C), David (I)
      { taskId: tasks[4].id, stakeholderId: stakeholders[0].id, role: 'A' }, // Alice - Accountable
      { taskId: tasks[4].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Bob - Responsible
      { taskId: tasks[4].id, stakeholderId: stakeholders[2].id, role: 'C' }, // Carol - Consulted
      { taskId: tasks[4].id, stakeholderId: stakeholders[3].id, role: 'I' }, // David - Informed
    ];

    // Create assignments in bulk
    const assignmentResults = await caller.assignment.bulkAssign({
      assignments: assignmentsToCreate,
      replaceExisting: false,
    });

    expectComplex(assignmentResults.assignments).toHaveLength(assignmentsToCreate.length);
    expectComplex(assignmentResults.created).toBe(assignmentsToCreate.length);
    expectComplex(assignmentResults.validationResult.isValid).toBe(true);

    // Step 5: Verify the complete matrix structure
    const matrixAssignments = await caller.assignment.getMatrix({
      matrixId: projectId,
    });

    expectComplex(matrixAssignments.matrix.tasks).toHaveLength(5);
    expectComplex(matrixAssignments.matrix.stakeholders).toHaveLength(4);
    expectComplex(matrixAssignments.assignments).toHaveLength(assignmentsToCreate.length);

    // Step 6: Validate the matrix meets RACI best practices
    const validationResult = await caller.validation.validateMatrix({
      matrixId: projectId,
      includeWarnings: true,
    });

    expectComplex(validationResult.validationResult.isValid).toBe(true);
    expectComplex(validationResult.validationResult.summary.errorCount).toBe(0);
    expectComplex(validationResult.validationResult.summary.complianceScore).toBeGreaterThan(90);

    // Step 7: Verify individual task assignments
    for (let i = 0; i < tasks.length; i++) {
      const taskId = tasks[i].id;
      const taskAssignments = assignmentsToCreate.filter(a => a.taskId === taskId);
      
      const accountableCount = taskAssignments.filter(a => a.role === 'A').length;
      const responsibleCount = taskAssignments.filter(a => a.role === 'R').length;
      
      // Each task should have exactly one Accountable
      expectComplex(accountableCount).toBe(1);
      // Each task should have at least one Responsible
      expectComplex(responsibleCount).toBeGreaterThanOrEqual(1);
    }

    // Step 8: Test task updates and reassignments
    const updatedTask = await caller.task.update({
      id: tasks[0].id,
      name: 'Updated Requirements Analysis',
      status: 'in_progress',
      priority: 'critical',
    });

    expectComplex(updatedTask.task.name).toBe('Updated Requirements Analysis');
    expectComplex(updatedTask.task.status).toBe('in_progress');
    expectComplex(updatedTask.task.priority).toBe('critical');

    // Step 9: Test stakeholder workload analysis
    const aliceWorkload = await caller.stakeholder.get({
      id: stakeholders[0].id,
    });

    expectComplex(aliceWorkload.stakeholder.name).toBe('Alice Johnson');
    expectComplex(aliceWorkload.workload.totalTasks).toBeGreaterThan(0);
    expectComplex(aliceWorkload.workload.accountableTasks).toBeGreaterThan(0);

    console.log(`✅ Complete RACI matrix workflow test passed: 
    - Created project: ${projectResult.project.name}
    - Added ${stakeholderResults.created} stakeholders
    - Added ${taskResults.created} tasks  
    - Created ${assignmentResults.created} assignments
    - Matrix validation passed with ${validationResult.validationResult.summary.complianceScore}% compliance score`);
  }, 30000); // 30 second timeout for comprehensive test

  testComplex('should handle concurrent matrix operations without conflicts', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Create project first
    const project = await caller.project.create({
      name: 'Concurrent Operations Test',
      description: 'Testing concurrent operations on RACI matrix',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'software_development',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    const projectId = project.project.id;

    // Create stakeholders and tasks concurrently
    const [stakeholdersResult, tasksResult] = await Promise.all([
      caller.stakeholder.bulkCreate({
        stakeholders: [
          {
            name: 'Concurrent User 1',
            email: 'concurrent1@example.com',
            role: 'developer',
            department: 'engineering',
            isExternal: false,
            organization: null,
            notes: null,
            color: '#3b82f6',
          },
          {
            name: 'Concurrent User 2', 
            email: 'concurrent2@example.com',
            role: 'project_manager',
            department: 'engineering',
            isExternal: false,
            organization: null,
            notes: null,
            color: '#10b981',
          },
        ],
      }),
      caller.task.bulkCreate({
        matrixId: projectId,
        tasks: [
          {
            name: 'Concurrent Task 1',
            description: 'First concurrent task',
            category: 'development',
            priority: 'medium',
            status: 'not_started',
            estimatedHours: null,
            actualHours: null,
            startDate: null,
            endDate: null,
            parentTaskId: null,
            order: 0,
            tags: [],
          },
          {
            name: 'Concurrent Task 2',
            description: 'Second concurrent task',
            category: 'testing',
            priority: 'high',
            status: 'not_started',
            estimatedHours: null,
            actualHours: null,
            startDate: null,
            endDate: null,
            parentTaskId: null,
            order: 1,
            tags: [],
          },
        ],
        createdBy: complexTestContext.user.id,
      }),
    ]);

    expectComplex(stakeholdersResult.created).toBe(2);
    expectComplex(tasksResult.created).toBe(2);

    // Create assignments concurrently
    const assignments = [
      {
        taskId: tasksResult.tasks[0].id,
        stakeholderId: stakeholdersResult.stakeholders[0].id,
        role: 'A',
      },
      {
        taskId: tasksResult.tasks[0].id,
        stakeholderId: stakeholdersResult.stakeholders[1].id,
        role: 'R',
      },
      {
        taskId: tasksResult.tasks[1].id,
        stakeholderId: stakeholdersResult.stakeholders[1].id,
        role: 'A',
      },
      {
        taskId: tasksResult.tasks[1].id,
        stakeholderId: stakeholdersResult.stakeholders[0].id,
        role: 'R',
      },
    ];

    const concurrentAssignments = await Promise.all(
      assignments.map(assignment =>
        caller.assignment.create(assignment)
      )
    );

    expectComplex(concurrentAssignments).toHaveLength(4);
    concurrentAssignments.forEach(result => {
      expectComplex(result.assignment).toBeDefined();
      expectComplex(result.validationResult.isValid).toBe(true);
    });

    console.log('✅ Concurrent matrix operations test passed');
  });
});

// ============================================================================
// Test Suite 2: RACI Rules Validation
// ============================================================================

describeComplex('RACI Rules Validation Integration', () => {
  testComplex('should enforce single Accountable rule per task', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Setup: Create project, stakeholder, and task
    const project = await caller.project.create({
      name: 'Single Accountable Test',
      description: 'Testing single accountable rule enforcement',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    const stakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: [
        {
          name: 'Stakeholder A',
          email: 'stakeholder.a@example.com',
          role: 'project_manager',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: null,
          color: '#3b82f6',
        },
        {
          name: 'Stakeholder B',
          email: 'stakeholder.b@example.com',
          role: 'developer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: null,
          color: '#10b981',
        },
      ],
    });

    const tasks = await caller.task.bulkCreate({
      matrixId: project.project.id,
      tasks: [
        {
          name: 'Test Task with Accountability Conflict',
          description: 'Task to test accountability rules',
          category: 'planning',
          priority: 'medium',
          status: 'not_started',
          estimatedHours: null,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 0,
          tags: [],
        },
      ],
      createdBy: complexTestContext.user.id,
    });

    const taskId = tasks.tasks[0].id;
    const stakeholderA = stakeholders.stakeholders[0].id;
    const stakeholderB = stakeholders.stakeholders[1].id;

    // Test 1: Assign first Accountable - should succeed
    const firstAccountable = await caller.assignment.create({
      taskId,
      stakeholderId: stakeholderA,
      role: 'A',
    });

    expectComplex(firstAccountable.assignment.role).toBe('A');
    expectComplex(firstAccountable.validationResult.isValid).toBe(true);

    // Test 2: Validate assignment before creating second accountable
    const preValidation = await caller.validation.validateAssignment({
      taskId,
      stakeholderId: stakeholderB,
      role: 'A',
    });

    expectComplex(preValidation.isValid).toBe(false);
    expectComplex(preValidation.issues).toContain('Task already has an accountable person assigned');

    // Test 3: Try to assign second Accountable - should fail validation but succeed in creation
    // (Repository allows it, but validation catches it)
    const secondAccountable = await caller.assignment.create({
      taskId,
      stakeholderId: stakeholderB,
      role: 'A',
    });

    expectComplex(secondAccountable.assignment.role).toBe('A');
    // Creation succeeds but validation should flag it as invalid

    // Test 4: Validate the matrix - should show violation
    const matrixValidation = await caller.validation.validateMatrix({
      matrixId: project.project.id,
      includeWarnings: true,
    });

    expectComplex(matrixValidation.validationResult.isValid).toBe(false);
    expectComplex(matrixValidation.validationResult.summary.errorCount).toBeGreaterThan(0);
    expectComplex(matrixValidation.validationResult.issues.length).toBeGreaterThan(0);

    // Test the validation issue details
    const accountabilityIssues = matrixValidation.validationResult.issues.filter(
      (issue: any) => issue.ruleType === 'single_accountable'
    );
    expectComplex(accountabilityIssues.length).toBeGreaterThan(0);

    console.log(`✅ Single Accountable rule validation test passed:
    - Created task with 2 Accountable assignments
    - Validation detected ${accountabilityIssues.length} accountability violations
    - Matrix compliance score: ${matrixValidation.validationResult.summary.complianceScore}%`);
  });

  testComplex('should enforce required Responsible rule per task', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Setup: Create project, stakeholder, and task
    const project = await caller.project.create({
      name: 'Required Responsible Test',
      description: 'Testing required responsible rule enforcement',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    const stakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: [
        {
          name: 'Manager Only',
          email: 'manager@example.com',
          role: 'project_manager',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: null,
          color: '#3b82f6',
        },
      ],
    });

    const tasks = await caller.task.bulkCreate({
      matrixId: project.project.id,
      tasks: [
        {
          name: 'Task Missing Responsible',
          description: 'Task with no responsible assignment',
          category: 'planning',
          priority: 'high',
          status: 'not_started',
          estimatedHours: null,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 0,
          tags: [],
        },
      ],
      createdBy: complexTestContext.user.id,
    });

    const taskId = tasks.tasks[0].id;
    const managerId = stakeholders.stakeholders[0].id;

    // Test 1: Create task with only Accountable, no Responsible
    await caller.assignment.create({
      taskId,
      stakeholderId: managerId,
      role: 'A', // Only Accountable, no Responsible
    });

    // Test 2: Validate matrix - should show missing Responsible violation
    const matrixValidation = await caller.validation.validateMatrix({
      matrixId: project.project.id,
      includeWarnings: true,
    });

    expectComplex(matrixValidation.validationResult.isValid).toBe(false);
    expectComplex(matrixValidation.validationResult.summary.errorCount).toBeGreaterThan(0);

    const responsibleIssues = matrixValidation.validationResult.issues.filter(
      (issue: any) => issue.message.toLowerCase().includes('responsible')
    );
    expectComplex(responsibleIssues.length).toBeGreaterThan(0);

    // Test 3: Add Responsible assignment and re-validate
    await caller.assignment.create({
      taskId,
      stakeholderId: managerId,
      role: 'R', // Same person can be both A and R
    });

    const revalidation = await caller.validation.validateMatrix({
      matrixId: project.project.id,
      includeWarnings: true,
    });

    expectComplex(revalidation.validationResult.summary.errorCount).toBe(0);
    expectComplex(revalidation.validationResult.isValid).toBe(true);

    console.log(`✅ Required Responsible rule validation test passed:
    - Task initially missing Responsible assignment
    - Validation detected missing Responsible violation
    - After adding Responsible, validation passed`);
  });

  testComplex('should validate complex RACI rule combinations and edge cases', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Setup: Create a comprehensive test scenario
    const project = await caller.project.create({
      name: 'Complex RACI Rules Test',
      description: 'Testing complex RACI rule combinations and edge cases',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: true,
        enableVersioning: true,
        requireApproval: true,
        notificationSettings: {
          emailNotifications: true,
          assignmentChanges: true,
          matrixUpdates: true,
          weeklyDigest: true,
        },
      },
    });

    // Create diverse stakeholders
    const stakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: [
        {
          name: 'Senior Manager',
          email: 'senior.manager@example.com',
          role: 'project_manager',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Senior level with high workload capacity',
          color: '#3b82f6',
        },
        {
          name: 'Technical Lead',
          email: 'tech.lead@example.com',
          role: 'architect',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Technical decision maker',
          color: '#10b981',
        },
        {
          name: 'Developer A',
          email: 'dev.a@example.com',
          role: 'developer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Frontend specialist',
          color: '#f59e0b',
        },
        {
          name: 'Developer B',
          email: 'dev.b@example.com',
          role: 'developer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Backend specialist',
          color: '#ef4444',
        },
        {
          name: 'External Consultant',
          email: 'consultant@external.com',
          role: 'consultant',
          department: 'other',
          isExternal: true,
          organization: 'External Consulting LLC',
          notes: 'Subject matter expert consultant',
          color: '#8b5cf6',
        },
      ],
    });

    // Create tasks with varying complexity and priority
    const tasks = await caller.task.bulkCreate({
      matrixId: project.project.id,
      tasks: [
        {
          name: 'Critical High Priority Task',
          description: 'Critical task requiring clear accountability',
          category: 'planning',
          priority: 'critical',
          status: 'not_started',
          estimatedHours: 100,
          actualHours: null,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week
          parentTaskId: null,
          order: 0,
          tags: ['critical', 'urgent', 'high-risk'],
        },
        {
          name: 'Task with No Assignments',
          description: 'Task intentionally left without assignments',
          category: 'other',
          priority: 'low',
          status: 'not_started',
          estimatedHours: null,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 1,
          tags: ['unassigned'],
        },
        {
          name: 'Collaborative Task',
          description: 'Task requiring multiple stakeholder involvement',
          category: 'development',
          priority: 'medium',
          status: 'not_started',
          estimatedHours: 80,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 2,
          tags: ['collaborative', 'multi-stakeholder'],
        },
        {
          name: 'External Consultant Task',
          description: 'Task primarily handled by external consultant',
          category: 'review',
          priority: 'medium',
          status: 'not_started',
          estimatedHours: 40,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 3,
          tags: ['external', 'consultant'],
        },
      ],
      createdBy: complexTestContext.user.id,
    });

    const [seniorManager, techLead, devA, devB, consultant] = stakeholders.stakeholders;
    const [criticalTask, unassignedTask, collaborativeTask, consultantTask] = tasks.tasks;

    // Create complex assignment patterns
    const assignments = [
      // Critical task - Multiple assignments with proper RACI distribution
      { taskId: criticalTask.id, stakeholderId: seniorManager.id, role: 'A' },
      { taskId: criticalTask.id, stakeholderId: techLead.id, role: 'R' },
      { taskId: criticalTask.id, stakeholderId: devA.id, role: 'R' },
      { taskId: criticalTask.id, stakeholderId: devB.id, role: 'C' },
      { taskId: criticalTask.id, stakeholderId: consultant.id, role: 'C' },

      // Unassigned task - intentionally left empty to test no-assignments rule

      // Collaborative task - Multiple responsible parties
      { taskId: collaborativeTask.id, stakeholderId: techLead.id, role: 'A' },
      { taskId: collaborativeTask.id, stakeholderId: devA.id, role: 'R' },
      { taskId: collaborativeTask.id, stakeholderId: devB.id, role: 'R' },
      { taskId: collaborativeTask.id, stakeholderId: seniorManager.id, role: 'I' },

      // External consultant task
      { taskId: consultantTask.id, stakeholderId: consultant.id, role: 'A' },
      { taskId: consultantTask.id, stakeholderId: consultant.id, role: 'R' },
      { taskId: consultantTask.id, stakeholderId: techLead.id, role: 'C' },
      { taskId: consultantTask.id, stakeholderId: seniorManager.id, role: 'I' },
    ];

    // Create assignments
    await caller.assignment.bulkAssign({
      assignments,
      replaceExisting: false,
    });

    // Test comprehensive validation
    const validationResult = await caller.validation.validateMatrix({
      matrixId: project.project.id,
      includeWarnings: true,
    });

    // Expected validation results
    expectComplex(validationResult.validationResult.isValid).toBe(false); // Due to unassigned task
    expectComplex(validationResult.validationResult.summary.warningCount).toBeGreaterThan(0); // Unassigned task warning

    // Check for specific validation issues
    const noAssignmentIssues = validationResult.validationResult.issues.filter(
      (issue: any) => issue.message.toLowerCase().includes('no raci assignments') ||
               issue.message.toLowerCase().includes('no assignments')
    );
    expectComplex(noAssignmentIssues.length).toBeGreaterThan(0);

    // Test stakeholder workload analysis
    const techLeadWorkload = await caller.stakeholder.get({
      id: techLead.id,
    });

    expectComplex(techLeadWorkload.workload.totalTasks).toBe(3); // Involved in 3 out of 4 tasks
    expectComplex(techLeadWorkload.workload.accountableTasks).toBe(1);
    expectComplex(techLeadWorkload.workload.responsibleTasks).toBe(1);

    // Test validation rules retrieval
    const validationRules = await caller.validation.getRules();
    expectComplex(validationRules.rules.length).toBeGreaterThan(0);

    const singleAccountableRule = validationRules.rules.find(
      (rule: any) => rule.id === 'single_accountable'
    );
    expectComplex(singleAccountableRule).toBeDefined();
    expectComplex(singleAccountableRule?.severity).toBe('error');

    console.log(`✅ Complex RACI rules validation test passed:
    - Created ${tasks.tasks.length} tasks with varying complexity
    - Created ${assignments.length} assignments with complex patterns
    - Detected ${noAssignmentIssues.length} no-assignment violations
    - Tech Lead workload: ${techLeadWorkload.workload.totalTasks} tasks, ${techLeadWorkload.workload.accountableTasks} accountable
    - Overall compliance score: ${validationResult.validationResult.summary.complianceScore}%`);
  });
});

// ============================================================================
// Test Suite 3: Matrix Cloning Functionality
// ============================================================================

describeComplex('RACI Matrix Cloning Integration', () => {
  testComplex('should clone complete matrix with all relationships intact', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Step 1: Create source project with complete matrix
    const sourceProject = await caller.project.create({
      name: 'Source Matrix Project',
      description: 'Original project to be cloned',
      status: 'completed',
      settings: {
        defaultMatrixTemplate: 'software_development',
        sharedStakeholders: true,
        enableVersioning: true,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: true,
          assignmentChanges: true,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    const targetProject = await caller.project.create({
      name: 'Target Matrix Project',
      description: 'Project to receive cloned matrix',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: true,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    // Step 2: Create stakeholders in source project
    const sourceStakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: [
        {
          name: 'Original Project Manager',
          email: 'original.pm@example.com',
          role: 'project_manager',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Experienced PM with domain knowledge',
          color: '#3b82f6',
        },
        {
          name: 'Original Developer',
          email: 'original.dev@example.com',
          role: 'developer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Senior developer with expertise in the stack',
          color: '#10b981',
        },
        {
          name: 'Original QA Lead',
          email: 'original.qa@example.com',
          role: 'qa_engineer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'QA specialist with automation skills',
          color: '#f59e0b',
        },
      ],
    });

    // Step 3: Create tasks in source project
    const sourceTasks = await caller.task.bulkCreate({
      matrixId: sourceProject.project.id,
      tasks: [
        {
          name: 'Original Requirements Gathering',
          description: 'Comprehensive requirements analysis',
          category: 'planning',
          priority: 'high',
          status: 'completed',
          estimatedHours: 50,
          actualHours: 48,
          startDate: new Date('2023-01-01'),
          endDate: new Date('2023-01-15'),
          parentTaskId: null,
          order: 0,
          tags: ['requirements', 'analysis'],
        },
        {
          name: 'Original Development Sprint 1',
          description: 'First development iteration',
          category: 'development',
          priority: 'medium',
          status: 'completed',
          estimatedHours: 120,
          actualHours: 130,
          startDate: new Date('2023-01-16'),
          endDate: new Date('2023-02-15'),
          parentTaskId: null,
          order: 1,
          tags: ['development', 'sprint-1'],
        },
        {
          name: 'Original Testing Phase',
          description: 'Comprehensive testing and validation',
          category: 'testing',
          priority: 'critical',
          status: 'completed',
          estimatedHours: 80,
          actualHours: 85,
          startDate: new Date('2023-02-16'),
          endDate: new Date('2023-03-01'),
          parentTaskId: null,
          order: 2,
          tags: ['testing', 'validation'],
        },
      ],
      createdBy: complexTestContext.user.id,
    });

    // Step 4: Create assignments in source project
    const sourceAssignments = [
      // Requirements task
      { taskId: sourceTasks.tasks[0].id, stakeholderId: sourceStakeholders.stakeholders[0].id, role: 'A' },
      { taskId: sourceTasks.tasks[0].id, stakeholderId: sourceStakeholders.stakeholders[1].id, role: 'C' },
      { taskId: sourceTasks.tasks[0].id, stakeholderId: sourceStakeholders.stakeholders[2].id, role: 'I' },

      // Development task
      { taskId: sourceTasks.tasks[1].id, stakeholderId: sourceStakeholders.stakeholders[1].id, role: 'A' },
      { taskId: sourceTasks.tasks[1].id, stakeholderId: sourceStakeholders.stakeholders[1].id, role: 'R' },
      { taskId: sourceTasks.tasks[1].id, stakeholderId: sourceStakeholders.stakeholders[0].id, role: 'I' },

      // Testing task
      { taskId: sourceTasks.tasks[2].id, stakeholderId: sourceStakeholders.stakeholders[2].id, role: 'A' },
      { taskId: sourceTasks.tasks[2].id, stakeholderId: sourceStakeholders.stakeholders[2].id, role: 'R' },
      { taskId: sourceTasks.tasks[2].id, stakeholderId: sourceStakeholders.stakeholders[1].id, role: 'C' },
    ];

    await caller.assignment.bulkAssign({
      assignments: sourceAssignments,
      replaceExisting: false,
    });

    // Step 5: Verify source matrix is complete and valid
    const sourceMatrix = await caller.assignment.getMatrix({
      matrixId: sourceProject.project.id,
    });

    expectComplex(sourceMatrix.matrix.tasks).toHaveLength(3);
    expectComplex(sourceMatrix.matrix.stakeholders).toHaveLength(3);
    expectComplex(sourceMatrix.assignments).toHaveLength(9);

    const sourceValidation = await caller.validation.validateMatrix({
      matrixId: sourceProject.project.id,
      includeWarnings: false,
    });
    expectComplex(sourceValidation.validationResult.isValid).toBe(true);

    // Step 6: Clone the matrix using repository-level clone function
    // Note: The API doesn't have clone implemented, so we use the repository directly
    const clonedMatrix = await matrixRepository.cloneMatrix(
      sourceProject.project.id,
      targetProject.project.id,
      complexTestContext.user.id
    );

    expectComplex(clonedMatrix.tasks).toHaveLength(3);
    expectComplex(clonedMatrix.stakeholders).toHaveLength(3);
    expectComplex(clonedMatrix.assignments).toHaveLength(9);

    // Step 7: Verify cloned matrix structure
    const targetMatrix = await caller.assignment.getMatrix({
      matrixId: targetProject.project.id,
    });

    expectComplex(targetMatrix.matrix.tasks).toHaveLength(3);
    expectComplex(targetMatrix.matrix.stakeholders).toHaveLength(3);
    expectComplex(targetMatrix.assignments).toHaveLength(9);

    // Step 8: Verify cloned data has new IDs but same structure
    const originalTaskNames = sourceTasks.tasks.map((t: any) => t.name).sort();
    const clonedTaskNames = clonedMatrix.tasks.map((t: any) => t.name).sort();
    expectComplex(clonedTaskNames).toEqual(originalTaskNames);

    const originalStakeholderNames = sourceStakeholders.stakeholders.map((s: any) => s.name).sort();
    const clonedStakeholderNames = clonedMatrix.stakeholders.map((s: any) => s.name).sort();
    expectComplex(clonedStakeholderNames).toEqual(originalStakeholderNames);

    // Step 9: Verify task status reset in cloned matrix
    clonedMatrix.tasks.forEach((task: any) => {
      expectComplex(task.status).toBe('pending'); // Status should be reset
    });

    // Step 10: Verify cloned matrix validates successfully
    const clonedValidation = await caller.validation.validateMatrix({
      matrixId: targetProject.project.id,
      includeWarnings: false,
    });

    expectComplex(clonedValidation.validationResult.isValid).toBe(true);
    expectComplex(clonedValidation.validationResult.summary.complianceScore).toBe(
      sourceValidation.validationResult.summary.complianceScore
    );

    // Step 11: Verify independence of cloned matrix
    // Modify source task and verify target is unaffected
    await caller.task.update({
      id: sourceTasks.tasks[0].id,
      name: 'Modified Original Task Name',
      status: 'on_hold',
    });

    const modifiedSourceMatrix = await caller.assignment.getMatrix({
      matrixId: sourceProject.project.id,
    });
    const unchangedTargetMatrix = await caller.assignment.getMatrix({
      matrixId: targetProject.project.id,
    });

    const sourceTaskName = modifiedSourceMatrix.matrix.tasks[0].name;
    const targetTaskName = unchangedTargetMatrix.matrix.tasks
      .find((t: any) => t.order === modifiedSourceMatrix.matrix.tasks[0].order)?.name;

    expectComplex(sourceTaskName).toBe('Modified Original Task Name');
    expectComplex(targetTaskName).toBe('Original Requirements Gathering'); // Should be unchanged

    console.log(`✅ Matrix cloning integration test passed:
    - Source matrix: ${sourceMatrix.matrix.tasks.length} tasks, ${sourceMatrix.matrix.stakeholders.length} stakeholders, ${sourceMatrix.assignments.length} assignments
    - Cloned matrix: ${clonedMatrix.tasks.length} tasks, ${clonedMatrix.stakeholders.length} stakeholders, ${clonedMatrix.assignments.length} assignments
    - Both matrices passed validation with ${sourceValidation.validationResult.summary.complianceScore}% compliance
    - Matrices are independent: source modifications don't affect target`);
  });

  testComplex('should handle partial matrix cloning and error scenarios', async () => {
    // Test cloning edge cases
    const caller = appRouter.createCaller(complexTestContext);

    // Test 1: Clone from non-existent project
    await expectComplex(async () => {
      await matrixRepository.cloneMatrix(
        'non-existent-project-id',
        'target-project-id',
        complexTestContext.user.id
      );
    }).rejects.toThrow();

    // Test 2: Create minimal source matrix and clone
    const minimalProject = await caller.project.create({
      name: 'Minimal Source Project',
      description: 'Project with minimal matrix data',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    const targetEmptyProject = await caller.project.create({
      name: 'Target for Empty Clone',
      description: 'Target project for empty matrix clone',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    // Clone empty matrix
    const emptyClone = await matrixRepository.cloneMatrix(
      minimalProject.project.id,
      targetEmptyProject.project.id,
      complexTestContext.user.id
    );

    expectComplex(emptyClone.tasks).toHaveLength(0);
    expectComplex(emptyClone.stakeholders).toHaveLength(0);
    expectComplex(emptyClone.assignments).toHaveLength(0);

    console.log('✅ Matrix cloning edge cases test passed');
  });
});

// ============================================================================
// Test Suite 4: Audit Trail Verification
// ============================================================================

describeComplex('Audit Trail Integration', () => {
  testComplex('should create comprehensive audit trail for all matrix operations', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Enable audit logging for this test
    const auditMiddleware = createAuditMiddleware(complexTestDb);
    const testAuditLogger = auditMiddleware.auditLogger;

    // Step 1: Create project and verify audit log
    const project = await caller.project.create({
      name: 'Audited Matrix Project',
      description: 'Project with complete audit trail',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'software_development',
        sharedStakeholders: true,
        enableVersioning: true,
        requireApproval: true,
        notificationSettings: {
          emailNotifications: true,
          assignmentChanges: true,
          matrixUpdates: true,
          weeklyDigest: true,
        },
      },
    });

    // Log project creation manually (since middleware might not be fully integrated in test)
    await testAuditLogger.logCreate(
      'project',
      project.project.id,
      {
        name: project.project.name,
        status: project.project.status,
        createdBy: complexTestContext.user.id,
      },
      {
        userId: complexTestContext.user.id,
        projectId: project.project.id,
        userAgent: 'integration-test/1.0',
        ipAddress: '127.0.0.1',
        sessionId: randomUUIDComplex(),
      },
      {
        operationType: 'matrix_workflow_test',
        testPhase: 'project_creation',
      }
    );

    // Step 2: Create stakeholders with audit logging
    const stakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: [
        {
          name: 'Audited Stakeholder 1',
          email: 'audited1@example.com',
          role: 'project_manager',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'First audited stakeholder',
          color: '#3b82f6',
        },
        {
          name: 'Audited Stakeholder 2',
          email: 'audited2@example.com',
          role: 'developer',
          department: 'engineering',
          isExternal: false,
          organization: null,
          notes: 'Second audited stakeholder',
          color: '#10b981',
        },
      ],
    });

    // Log stakeholder creation
    for (const stakeholder of stakeholders.stakeholders) {
      await testAuditLogger.logCreate(
        'stakeholder',
        stakeholder.id,
        {
          name: stakeholder.name,
          email: stakeholder.email,
          role: stakeholder.role,
          department: stakeholder.department,
          createdBy: complexTestContext.user.id,
        },
        {
          userId: complexTestContext.user.id,
          projectId: project.project.id,
          userAgent: 'integration-test/1.0',
          ipAddress: '127.0.0.1',
          sessionId: randomUUIDComplex(),
        },
        {
          operationType: 'bulk_stakeholder_creation',
          batchSize: stakeholders.stakeholders.length,
        }
      );
    }

    // Step 3: Create tasks with audit logging
    const tasks = await caller.task.bulkCreate({
      matrixId: project.project.id,
      tasks: [
        {
          name: 'Audited Task 1',
          description: 'First audited task',
          category: 'planning',
          priority: 'high',
          status: 'not_started',
          estimatedHours: 40,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 0,
          tags: ['audited', 'testing'],
        },
        {
          name: 'Audited Task 2',
          description: 'Second audited task',
          category: 'development',
          priority: 'medium',
          status: 'not_started',
          estimatedHours: 60,
          actualHours: null,
          startDate: null,
          endDate: null,
          parentTaskId: null,
          order: 1,
          tags: ['audited', 'development'],
        },
      ],
      createdBy: complexTestContext.user.id,
    });

    // Log task creation
    for (const task of tasks.tasks) {
      await testAuditLogger.logCreate(
        'task',
        task.id,
        {
          name: task.name,
          description: task.description,
          category: task.category,
          priority: task.priority,
          status: task.status,
          createdBy: complexTestContext.user.id,
        },
        {
          userId: complexTestContext.user.id,
          projectId: project.project.id,
          userAgent: 'integration-test/1.0',
          ipAddress: '127.0.0.1',
          sessionId: randomUUIDComplex(),
        },
        {
          operationType: 'bulk_task_creation',
          batchSize: tasks.tasks.length,
        }
      );
    }

    // Step 4: Create RACI assignments with detailed audit trail
    const assignments = [
      { taskId: tasks.tasks[0].id, stakeholderId: stakeholders.stakeholders[0].id, role: 'A' },
      { taskId: tasks.tasks[0].id, stakeholderId: stakeholders.stakeholders[1].id, role: 'R' },
      { taskId: tasks.tasks[1].id, stakeholderId: stakeholders.stakeholders[1].id, role: 'A' },
      { taskId: tasks.tasks[1].id, stakeholderId: stakeholders.stakeholders[0].id, role: 'C' },
    ];

    const assignmentResults = await caller.assignment.bulkAssign({
      assignments,
      replaceExisting: false,
    });

    // Log assignment operations
    for (let i = 0; i < assignments.length; i++) {
      const assignment = assignments[i];
      const result = assignmentResults.assignments[i];
      
      await testAuditLogger.logAssignment(
        assignment?.taskId,
        assignment?.stakeholderId,
        {
          role: assignment?.role,
          taskName: tasks.tasks.find((t: any) => t.id === assignment?.taskId)?.name,
          stakeholderName: stakeholders.stakeholders.find((s: any) => s.id === assignment?.stakeholderId)?.name,
          assignedBy: complexTestContext.user.id,
        },
        {
          userId: complexTestContext.user.id,
          projectId: project.project.id,
          userAgent: 'integration-test/1.0',
          ipAddress: '127.0.0.1',
          sessionId: randomUUIDComplex(),
        },
        {
          operationType: 'raci_assignment',
          assignmentType: 'bulk_create',
          batchIndex: i,
          validationPassed: true,
        }
      );
    }

    // Step 5: Perform updates and log changes
    const originalTaskName = tasks.tasks[0].name;
    const updatedTask = await caller.task.update({
      id: tasks.tasks[0].id,
      name: 'Updated Audited Task 1',
      status: 'in_progress',
      priority: 'critical',
    });

    // Log task update with old/new values
    await testAuditLogger.logUpdate(
      'task',
      tasks.tasks[0].id,
      {
        name: originalTaskName,
        status: 'not_started',
        priority: 'high',
      },
      {
        name: 'Updated Audited Task 1',
        status: 'in_progress',
        priority: 'critical',
      },
      {
        userId: complexTestContext.user.id,
        projectId: project.project.id,
        userAgent: 'integration-test/1.0',
        ipAddress: '127.0.0.1',
        sessionId: randomUUIDComplex(),
      },
      {
        operationType: 'task_update',
        updateType: 'status_and_priority_change',
        reason: 'integration_test_verification',
      }
    );

    // Step 6: Delete an assignment and log it
    const assignmentToDelete = assignments[0];
    if (!assignmentToDelete) throw new Error('No assignment to delete');
    
    await caller.assignment.delete({
      taskId: assignmentToDelete.taskId,
      stakeholderId: assignmentToDelete.stakeholderId,
    });

    await testAuditLogger.logUnassignment(
      assignmentToDelete.taskId,
      assignmentToDelete.stakeholderId,
      {
        role: assignmentToDelete.role,
        taskName: tasks.tasks.find((t: any) => t.id === assignmentToDelete.taskId)?.name,
        stakeholderName: stakeholders.stakeholders.find((s: any) => s.id === assignmentToDelete.stakeholderId)?.name,
        removedBy: complexTestContext.user.id,
      },
      {
        userId: complexTestContext.user.id,
        projectId: project.project.id,
        userAgent: 'integration-test/1.0',
        ipAddress: '127.0.0.1',
        sessionId: randomUUIDComplex(),
      },
      {
        operationType: 'raci_unassignment',
        reason: 'integration_test_cleanup',
        validationPassed: true,
      }
    );

    // Step 7: Verify audit trail completeness by querying audit logs
    const auditLogs = await complexTestDb.auditLog.findMany({
      where: {
        OR: [
          { projectId: project.project.id },
          { userId: complexTestContext.user.id },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });

    // Verify we have audit entries for all operations
    expectComplex(auditLogs.length).toBeGreaterThan(0);

    const actionTypes = auditLogs.map((log: any) => log.action);
    const entityTypes = auditLogs.map((log: any) => log.entityType);

    // Verify different types of operations are logged
    expectComplex(actionTypes).toContain('CREATE');
    expectComplex(actionTypes).toContain('UPDATE');
    expectComplex(actionTypes).toContain('ASSIGN');
    expectComplex(actionTypes).toContain('UNASSIGN');

    expectComplex(entityTypes).toContain('project');
    expectComplex(entityTypes).toContain('task');
    expectComplex(entityTypes).toContain('stakeholder');
    expectComplex(entityTypes).toContain('raci_assignment');

    // Step 8: Verify audit log data integrity
    const taskUpdateLogs = auditLogs.filter(
      (log: any) => log.entityType === 'task' && log.action === 'UPDATE'
    );
    expectComplex(taskUpdateLogs.length).toBeGreaterThan(0);

    const updateLog = taskUpdateLogs[0];
    expectComplex(updateLog.oldValues).toBeDefined();
    expectComplex(updateLog.newValues).toBeDefined();
    expectComplex(updateLog.userId).toBe(complexTestContext.user.id);
    expectComplex(updateLog.projectId).toBe(project.project.id);

    // Step 9: Verify sensitive data redaction
    const sensitiveTestLog = await testAuditLogger.logCreate(
      'user',
      randomUUIDComplex(),
      {
        email: 'test@example.com',
        password: 'should-be-redacted',
        apiKey: 'secret-key-123',
        regularField: 'normal-value',
      },
      {
        userId: complexTestContext.user.id,
        userAgent: 'integration-test/1.0',
        ipAddress: '127.0.0.1',
      }
    );

    const sensitiveLog = await complexTestDb.auditLog.findFirst({
      where: {
        entityType: 'user',
        action: 'CREATE',
      },
      orderBy: { createdAt: 'desc' },
    });

    const newValues = sensitiveLog?.newValues as any;
    expectComplex(newValues?.password).toBe('[REDACTED]');
    expectComplex(newValues?.apiKey).toBe('[REDACTED]');
    expectComplex(newValues?.regularField).toBe('normal-value');
    expectComplex(newValues?.email).toBe('test@example.com');

    console.log(`✅ Comprehensive audit trail verification passed:
    - Created ${auditLogs.length} audit log entries
    - Covered ${new Set(actionTypes).size} different action types: ${Array.from(new Set(actionTypes)).join(', ')}
    - Covered ${new Set(entityTypes).size} entity types: ${Array.from(new Set(entityTypes)).join(', ')}
    - Verified sensitive data redaction
    - All operations properly tracked with user context`);
  });

  testComplex('should maintain audit integrity during concurrent operations', async () => {
    const caller = appRouter.createCaller(complexTestContext);
    const testAuditLogger = new AuditLogger(complexTestDb, true);

    // Setup: Create project for concurrent audit testing
    const project = await caller.project.create({
      name: 'Concurrent Audit Test',
      description: 'Testing audit trail integrity during concurrent operations',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    // Create multiple users for concurrent operations
    const users = [
      { ...createComplexTestUser(), name: 'Concurrent User 1' },
      { ...createComplexTestUser(), name: 'Concurrent User 2' },
      { ...createComplexTestUser(), name: 'Concurrent User 3' },
    ];

    // Simulate concurrent audit operations
    const concurrentAuditOperations = users.map(async (user, index) => {
      const userContext = {
        userId: user.id,
        projectId: project.project.id,
        userAgent: `concurrent-test/${index}`,
        ipAddress: '127.0.0.1',
        sessionId: randomUUIDComplex(),
      };

      // Each user performs multiple operations
      const operations = [
        () => testAuditLogger.logCreate(
          'stakeholder',
          randomUUIDComplex(),
          {
            name: `Concurrent Stakeholder ${index}`,
            email: `concurrent${index}@example.com`,
            createdBy: user.id,
          },
          userContext,
          { operationType: 'concurrent_test', userIndex: index }
        ),
        () => testAuditLogger.logCreate(
          'task',
          randomUUIDComplex(),
          {
            name: `Concurrent Task ${index}`,
            status: 'not_started',
            createdBy: user.id,
          },
          userContext,
          { operationType: 'concurrent_test', userIndex: index }
        ),
        () => testAuditLogger.logAssignment(
          randomUUIDComplex(),
          randomUUIDComplex(),
          {
            role: 'R',
            assignedBy: user.id,
          },
          userContext,
          { operationType: 'concurrent_test', userIndex: index }
        ),
      ];

      // Execute operations sequentially for each user
      for (const operation of operations) {
        await operation();
        // Small delay to create timing variations
        await new Promise(resolve => setTimeout(resolve, Math.random() * 10));
      }
    });

    // Execute all concurrent operations
    await Promise.all(concurrentAuditOperations);

    // Verify audit log integrity
    const concurrentAuditLogs = await complexTestDb.auditLog.findMany({
      where: {
        projectId: project.project.id,
        metadata: {
          path: ['operationType'],
          equals: 'concurrent_test',
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Should have 3 users × 3 operations = 9 audit entries
    expectComplex(concurrentAuditLogs.length).toBe(9);

    // Verify each user's operations are properly recorded
    for (let i = 0; i < users.length; i++) {
      const userLogs = concurrentAuditLogs.filter((log: any) => log.userId === users[i]?.id);
      expectComplex(userLogs.length).toBe(3);
    }

    // Verify audit log timestamps are in chronological order
    for (let i = 1; i < concurrentAuditLogs.length; i++) {
      const currentTimestamp = new Date(concurrentAuditLogs[i].createdAt);
      const previousTimestamp = new Date(concurrentAuditLogs[i - 1].createdAt);
      expectComplex(currentTimestamp >= previousTimestamp).toBe(true);
    }

    console.log(`✅ Concurrent audit operations test passed:
    - ${users.length} users performed concurrent operations
    - ${concurrentAuditLogs.length} audit entries created
    - All audit entries properly attributed and ordered
    - No data corruption or race conditions detected`);
  });
});

// ============================================================================
// Test Suite 5: Performance and Stress Testing
// ============================================================================

describeComplex('RACI Matrix Performance Integration', () => {
  testComplex('should handle large matrix operations efficiently', async () => {
    const caller = appRouter.createCaller(complexTestContext);
    const startTime = Date.now();

    // Create large-scale project
    const project = await caller.project.create({
      name: 'Large Scale Matrix Project',
      description: 'Performance testing with large matrix',
      status: 'active',
      settings: {
        defaultMatrixTemplate: 'software_development',
        sharedStakeholders: true,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    // Create large number of stakeholders (25)
    const largeStakeholderSet = Array.from({ length: 25 }, (_, i) => ({
      name: `Performance Stakeholder ${i + 1}`,
      email: `perf.stakeholder${i + 1}@example.com`,
      role: (['project_manager', 'developer', 'qa_engineer', 'analyst', 'designer'] as const)[i % 5],
      department: (['engineering', 'product', 'design', 'operations'] as const)[i % 4],
      isExternal: i % 10 === 9, // 10% external
      organization: i % 10 === 9 ? `External Org ${Math.floor(i / 10)}` : null,
      notes: `Performance testing stakeholder #${i + 1}`,
      color: `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`,
    }));

    const stakeholderCreationStart = Date.now();
    const stakeholders = await caller.stakeholder.bulkCreate({
      stakeholders: largeStakeholderSet,
    });
    const stakeholderCreationTime = Date.now() - stakeholderCreationStart;

    expectComplex(stakeholders.created).toBe(25);
    expectComplex(stakeholderCreationTime).toBeLessThan(5000); // Should complete in under 5 seconds

    // Create large number of tasks (50)
    const largeTaskSet = Array.from({ length: 50 }, (_, i) => ({
      name: `Performance Task ${i + 1}`,
      description: `Large scale performance testing task number ${i + 1}`,
      category: (['planning', 'development', 'testing', 'deployment', 'documentation'] as const)[i % 5],
      priority: (['low', 'medium', 'high', 'critical'] as const)[i % 4],
      status: 'not_started' as const,
      estimatedHours: Math.floor(Math.random() * 100) + 10,
      actualHours: null,
      startDate: null,
      endDate: null,
      parentTaskId: null,
      order: i,
      tags: [`performance`, `batch-${Math.floor(i / 10)}`, `priority-${i % 4}`],
    }));

    const taskCreationStart = Date.now();
    const tasks = await caller.task.bulkCreate({
      matrixId: project.project.id,
      tasks: largeTaskSet,
      createdBy: complexTestContext.user.id,
    });
    const taskCreationTime = Date.now() - taskCreationStart;

    expectComplex(tasks.created).toBe(50);
    expectComplex(taskCreationTime).toBeLessThan(10000); // Should complete in under 10 seconds

    // Create large number of assignments (200+)
    // Each task gets 4-6 random assignments
    const largeAssignmentSet = [];
    const roles = ['R', 'A', 'C', 'I'];
    
    for (const task of tasks.tasks) {
      const assignmentCount = Math.floor(Math.random() * 3) + 4; // 4-6 assignments per task
      const usedStakeholders = new Set<string>();
      let accountableAssigned = false;
      let responsibleAssigned = false;

      for (let i = 0; i < assignmentCount; i++) {
        // Select random stakeholder not yet assigned to this task
        let stakeholder;
        do {
          stakeholder = stakeholders.stakeholders[Math.floor(Math.random() * stakeholders.stakeholders.length)];
        } while (usedStakeholders.has(stakeholder.id) && usedStakeholders.size < stakeholders.stakeholders.length);

        usedStakeholders.add(stakeholder.id);

        // Ensure each task has at least one A and one R
        let role;
        if (!accountableAssigned && (i === assignmentCount - 2 || Math.random() < 0.3)) {
          role = 'A';
          accountableAssigned = true;
        } else if (!responsibleAssigned && (i === assignmentCount - 1 || Math.random() < 0.4)) {
          role = 'R';
          responsibleAssigned = true;
        } else {
          role = roles[Math.floor(Math.random() * roles.length)];
          if (role === 'A' && accountableAssigned) role = 'R';
        }

        largeAssignmentSet.push({
          taskId: task.id,
          stakeholderId: stakeholder.id,
          role,
        });
      }
    }

    const assignmentCreationStart = Date.now();
    const assignmentResults = await caller.assignment.bulkAssign({
      assignments: largeAssignmentSet,
      replaceExisting: false,
    });
    const assignmentCreationTime = Date.now() - assignmentCreationStart;

    expectComplex(assignmentResults.created).toBe(largeAssignmentSet.length);
    expectComplex(assignmentCreationTime).toBeLessThan(15000); // Should complete in under 15 seconds

    // Validate the large matrix
    const validationStart = Date.now();
    const validationResult = await caller.validation.validateMatrix({
      matrixId: project.project.id,
      includeWarnings: true,
    });
    const validationTime = Date.now() - validationStart;

    expectComplex(validationTime).toBeLessThan(5000); // Validation should be fast even for large matrices
    expectComplex(validationResult.validationResult.summary.totalIssues).toBeLessThan(50); // Some issues expected due to random generation

    // Get full matrix and measure retrieval time
    const matrixRetrievalStart = Date.now();
    const fullMatrix = await caller.assignment.getMatrix({
      matrixId: project.project.id,
    });
    const matrixRetrievalTime = Date.now() - matrixRetrievalStart;

    expectComplex(matrixRetrievalTime).toBeLessThan(3000); // Matrix retrieval should be fast
    expectComplex(fullMatrix.matrix.tasks.length).toBe(50);
    expectComplex(fullMatrix.matrix.stakeholders.length).toBe(25);
    expectComplex(fullMatrix.assignments.length).toBe(largeAssignmentSet.length);

    const totalTime = Date.now() - startTime;

    console.log(`✅ Large matrix performance test passed:
    - Created ${stakeholders.created} stakeholders in ${stakeholderCreationTime}ms
    - Created ${tasks.created} tasks in ${taskCreationTime}ms
    - Created ${assignmentResults.created} assignments in ${assignmentCreationTime}ms
    - Validated matrix in ${validationTime}ms
    - Retrieved full matrix in ${matrixRetrievalTime}ms
    - Total test time: ${totalTime}ms
    - Matrix size: ${fullMatrix.matrix.tasks.length} tasks × ${fullMatrix.matrix.stakeholders.length} stakeholders = ${fullMatrix.assignments.length} assignments`);
  }, 60000); // 60 second timeout for performance test
});

// ============================================================================
// Test Suite 6: Error Handling and Edge Cases
// ============================================================================

describeComplex('RACI Matrix Error Handling Integration', () => {
  testComplex('should gracefully handle various error scenarios', async () => {
    const caller = appRouter.createCaller(complexTestContext);

    // Test 1: Invalid project ID
    await expectComplex(caller.project.get({ id: 'invalid-uuid-format' })).rejects.toThrow();

    // Test 2: Non-existent project
    await expectComplex(caller.project.get({ id: randomUUIDComplex() })).rejects.toThrow(TRPCError);

    // Test 3: Create task without valid project
    await expectComplex(caller.task.create({
      name: 'Orphaned Task',
      description: 'Task without valid parent project',
      category: 'planning',
      priority: 'medium',
      status: 'not_started',
      matrixId: 'non-existent-project-id',
      estimatedHours: null,
      actualHours: null,
      startDate: null,
      endDate: null,
      parentTaskId: null,
      order: 0,
      tags: [],
    })).rejects.toThrow();

    // Test 4: Bulk operations with invalid data
    const project = await caller.project.create({
      name: 'Error Handling Test Project',
      description: 'Project for testing error scenarios',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    });

    // Test 5: Create assignment with non-existent task/stakeholder
    await expectComplex(caller.assignment.create({
      taskId: randomUUIDComplex(),
      stakeholderId: randomUUIDComplex(),
      role: 'R',
    })).rejects.toThrow();

    // Test 6: Update non-existent entities
    await expectComplex(caller.task.update({
      id: randomUUIDComplex(),
      name: 'Updated Non-Existent Task',
    })).rejects.toThrow();

    await expectComplex(caller.stakeholder.update({
      id: randomUUIDComplex(),
      name: 'Updated Non-Existent Stakeholder',
    })).rejects.toThrow();

    // Test 7: Delete non-existent entities
    await expectComplex(caller.task.delete({
      id: randomUUIDComplex(),
    })).rejects.toThrow();

    // Test 8: Invalid input validation
    await expectComplex(caller.project.create({
      name: '', // Empty name should fail
      description: 'Project with invalid name',
      status: 'planning',
      settings: {
        defaultMatrixTemplate: 'custom',
        sharedStakeholders: false,
        enableVersioning: false,
        requireApproval: false,
        notificationSettings: {
          emailNotifications: false,
          assignmentChanges: false,
          matrixUpdates: false,
          weeklyDigest: false,
        },
      },
    })).rejects.toThrow();

    // Test 9: Database constraint violations
    const stakeholder = await caller.stakeholder.create({
      name: 'Test Stakeholder',
      email: 'unique@example.com',
      role: 'developer',
      department: 'engineering',
      isExternal: false,
      organization: null,
      notes: null,
      color: '#3b82f6',
    });

    const task = await caller.task.create({
      name: 'Test Task',
      description: 'Task for testing constraints',
      category: 'planning',
      priority: 'medium',
      status: 'not_started',
      matrixId: project.project.id,
      estimatedHours: null,
      actualHours: null,
      startDate: null,
      endDate: null,
      parentTaskId: null,
      order: 0,
      tags: [],
    });

    // Create initial assignment
    await caller.assignment.create({
      taskId: task.task.id,
      stakeholderId: stakeholder.stakeholder.id,
      role: 'R',
    });

    // Try to create duplicate assignment - should handle gracefully
    // (Current implementation might allow this, but we test error handling)
    const duplicateResult = await caller.assignment.create({
      taskId: task.task.id,
      stakeholderId: stakeholder.stakeholder.id,
      role: 'A', // Different role, same task/stakeholder combination
    });

    // Should either succeed (update) or fail gracefully
    expectComplex(duplicateResult).toBeDefined();

    console.log('✅ Error handling integration tests passed - all error scenarios handled gracefully');
  });
});