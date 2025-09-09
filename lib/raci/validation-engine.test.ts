/**
 * RACI Validation Engine Test Suite
 * 
 * Comprehensive test coverage for all validation rules, edge cases,
 * and validation engine functionality with 100% code coverage.
 */

import { randomUUID } from 'crypto';
import {
  ValidationEngine,
  ValidationContext,
  ValidationStats,
  createValidationEngine,
  validateSingleAssignment,
  validateMatrixQuick,
  getValidationSummary,
} from './validation-engine';
import {
  RACIAssignment,
  Matrix,
  Task,
  Stakeholder,
  ValidationIssue,
  ValidationResult,
  MatrixSettings,
  MatrixMetadata,
} from '../types/raci';

// ============================================================================
// Test Data Factory
// ============================================================================

/**
 * Create a test matrix with default settings
 */
function createTestMatrix(overrides: Partial<Matrix> = {}): Matrix {
  const defaultSettings: MatrixSettings = {
    enforceAccountableRule: true,
    requireResponsible: true,
    allowMultipleAccountable: false,
    showConfidenceScores: false,
    enableComments: true,
    enableAuditTrail: true,
    defaultTaskPriority: 'medium',
    colorScheme: 'default',
  };

  const defaultMetadata: MatrixMetadata = {
    totalTasks: 0,
    totalStakeholders: 0,
    totalAssignments: 0,
    completionPercentage: 0,
    lastActivityAt: new Date(),
    collaboratorCount: 1,
    exportCount: 0,
  };

  return {
    id: randomUUID(),
    name: 'Test Matrix',
    description: 'Test matrix for validation',
    template: 'custom',
    projectId: randomUUID(),
    version: 1,
    isActive: true,
    settings: defaultSettings,
    metadata: defaultMetadata,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: randomUUID(),
    updatedBy: randomUUID(),
    deletedAt: null,
    isDeleted: false,
    ...overrides,
  };
}

/**
 * Create a test task
 */
function createTestTask(overrides: Partial<Task> = {}): Task {
  const matrixId = randomUUID();
  return {
    id: randomUUID(),
    name: 'Test Task',
    description: 'Test task description',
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
    matrixId,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: randomUUID(),
    updatedBy: randomUUID(),
    deletedAt: null,
    isDeleted: false,
    ...overrides,
  };
}

/**
 * Create a test stakeholder
 */
function createTestStakeholder(overrides: Partial<Stakeholder> = {}): Stakeholder {
  return {
    id: randomUUID(),
    name: 'Test Stakeholder',
    email: 'test@example.com',
    role: 'developer',
    department: 'engineering',
    isExternal: false,
    organization: null,
    notes: null,
    color: '#3B82F6',
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: randomUUID(),
    updatedBy: randomUUID(),
    deletedAt: null,
    isDeleted: false,
    ...overrides,
  };
}

/**
 * Create a test RACI assignment
 */
function createTestAssignment(overrides: Partial<RACIAssignment> = {}): RACIAssignment {
  return {
    id: randomUUID(),
    stakeholderId: randomUUID(),
    taskId: randomUUID(),
    matrixId: randomUUID(),
    role: 'R',
    notes: null,
    confidence: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
    createdBy: randomUUID(),
    updatedBy: randomUUID(),
    ...overrides,
  };
}

/**
 * Create a complete validation context
 */
function createTestContext(
  matrixOverrides: Partial<Matrix> = {},
  taskOverrides: Partial<Task>[] = [],
  stakeholderOverrides: Partial<Stakeholder>[] = [],
  assignmentOverrides: Partial<RACIAssignment>[] = []
): ValidationContext {
  const matrix = createTestMatrix(matrixOverrides);
  
  const tasks = taskOverrides.map(override => createTestTask({ matrixId: matrix.id, ...override }));
    
  const stakeholders = stakeholderOverrides.map(override => createTestStakeholder(override));
  
  // Add defaults only if arrays are empty and not explicitly passed
  if (taskOverrides.length === 0 && arguments.length < 2) {
    tasks.push(createTestTask({ matrixId: matrix.id }));
  }
  if (stakeholderOverrides.length === 0 && arguments.length < 3) {
    stakeholders.push(createTestStakeholder());
  }
    
  const assignments = assignmentOverrides.length > 0
    ? assignmentOverrides.map(override => createTestAssignment({ 
        matrixId: matrix.id,
        taskId: tasks[0]?.id || randomUUID(),
        stakeholderId: stakeholders[0]?.id || randomUUID(),
        ...override 
      }))
    : [];

  return { matrix, tasks, stakeholders, assignments };
}

// ============================================================================
// Test Suite
// ============================================================================

describe('ValidationEngine', () => {
  let engine: ValidationEngine;

  beforeEach(() => {
    engine = new ValidationEngine();
  });

  // ========================================================================
  // Constructor and Factory Tests
  // ========================================================================

  describe('Constructor and Factory Functions', () => {
    test('should create validation engine instance', () => {
      expect(engine).toBeInstanceOf(ValidationEngine);
    });

    test('createValidationEngine factory should create engine', () => {
      const factoryEngine = createValidationEngine();
      expect(factoryEngine).toBeInstanceOf(ValidationEngine);
    });

    test('validateSingleAssignment helper should work', () => {
      const context = createTestContext();
      const assignment = createTestAssignment({
        matrixId: context.matrix.id,
        taskId: context.tasks[0]!.id,
        stakeholderId: context.stakeholders[0]!.id,
      });
      
      const issues = validateSingleAssignment(assignment, context);
      expect(Array.isArray(issues)).toBe(true);
    });

    test('validateMatrixQuick helper should work', () => {
      const context = createTestContext();
      const result = validateMatrixQuick(context);
      expect(result).toHaveProperty('isValid');
      expect(result).toHaveProperty('issues');
      expect(result).toHaveProperty('summary');
    });

    test('getValidationSummary helper should work', () => {
      const context = createTestContext();
      const summary = getValidationSummary(context);
      expect(summary).toHaveProperty('totalIssues');
      expect(summary).toHaveProperty('complianceScore');
    });
  });

  // ========================================================================
  // Single Assignment Validation Tests
  // ========================================================================

  describe('validateAssignment', () => {
    test('should validate assignment with valid single Accountable', () => {
      const context = createTestContext(
        {},
        [{ priority: 'medium' }],
        [{}, {}],
        [
          { role: 'A' }, // Single Accountable - valid
          { role: 'R', stakeholderId: randomUUID() }, // Responsible
        ]
      );

      const assignment = context.assignments[0]!;
      const result = engine.validateAssignment(assignment, context);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
      expect(result.matrixId).toBe(context.matrix.id);
    });

    test('should detect multiple Accountable violation', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {},
        [{ id: taskId }],
        [{}, {}],
        [
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'A', taskId, stakeholderId: randomUUID() }, // Multiple Accountable - invalid
          { role: 'R', taskId, stakeholderId: randomUUID() },
        ]
      );

      const assignment = context.assignments[0]!;
      const result = engine.validateAssignment(assignment, context);

      expect(result.isValid).toBe(false);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.ruleType).toBe('single_accountable');
      expect(result.issues[0]?.severity).toBe('error');
      expect(result.issues[0]?.suggestions).toContain('Remove redundant Accountable assignments');
    });

    test('should detect missing Responsible when required', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        { settings: { ...createTestMatrix().settings, requireResponsible: true } },
        [{ id: taskId }],
        [{}, {}],
        [
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'C', taskId, stakeholderId: randomUUID() }, // No Responsible - invalid
        ]
      );

      const assignment = context.assignments[0]!;
      const result = engine.validateAssignment(assignment, context);

      expect(result.isValid).toBe(false);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.ruleType).toBe('required_responsible');
      expect(result.issues[0]?.severity).toBe('error');
      expect(result.issues[0]?.message).toContain('no Responsible assignment');
    });

    test('should handle assignment without task group', () => {
      const context = createTestContext({}, [], [], []);
      const assignment = createTestAssignment({
        matrixId: context.matrix.id,
        taskId: randomUUID(), // Non-existent task
        stakeholderId: randomUUID(),
      });

      const result = engine.validateAssignment(assignment, context);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });
  });

  // ========================================================================
  // Matrix Validation Tests
  // ========================================================================

  describe('validateMatrix', () => {
    test('should validate empty matrix', () => {
      const matrix = createTestMatrix();
      const context: ValidationContext = {
        matrix,
        tasks: [],
        stakeholders: [],
        assignments: []
      };
      const result = engine.validateMatrix(context);

      expect(result).toHaveProperty('matrixId', context.matrix.id);
      expect(result).toHaveProperty('isValid');
      expect(result).toHaveProperty('validatedAt');
      expect(result.issues).toEqual([]);
      expect(result.summary.totalIssues).toBe(0);
    });

    test('should validate perfect RACI matrix', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {},
        [{ id: taskId, priority: 'high' }],
        [{}, {}],
        [
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'R', taskId, stakeholderId: randomUUID() },
        ]
      );

      const result = engine.validateMatrix(context);

      expect(result.isValid).toBe(true);
      expect(result.summary.errorCount).toBe(0);
      expect(result.summary.complianceScore).toBeGreaterThan(90);
    });

    test('should detect tasks with no assignments', () => {
      const context = createTestContext(
        {},
        [{ name: 'Unassigned Task' }],
        [{}],
        [] // No assignments
      );

      const result = engine.validateMatrix(context);

      expect(result.isValid).toBe(true); // Warnings don't make invalid
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]?.ruleType).toBe('no_assignments');
      expect(result.issues[0]?.severity).toBe('warning');
      expect(result.issues[0]?.taskId).toBe(context.tasks[0]?.id);
    });

    test('should detect missing critical role for high priority tasks', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {},
        [{ id: taskId, priority: 'critical' }],
        [{}],
        [
          { role: 'R', taskId, stakeholderId: randomUUID() }, // No Accountable for critical task
        ]
      );

      const result = engine.validateMatrix(context);

      expect(result.isValid).toBe(false);
      expect(result.issues.some(i => i.ruleType === 'missing_critical_role')).toBe(true);
      const criticalIssue = result.issues.find(i => i.ruleType === 'missing_critical_role');
      expect(criticalIssue?.severity).toBe('error');
      expect(criticalIssue?.message).toContain('Critical priority task lacks Accountable');
    });

    test('should detect over-allocated stakeholders', () => {
      const stakeholderId = randomUUID();
      const assignments = Array.from({ length: 20 }, (_, i) => ({
        role: 'R' as const,
        taskId: randomUUID(),
        stakeholderId,
      }));

      const context = createTestContext(
        {},
        assignments.map(a => ({ id: a.taskId })),
        [{ id: stakeholderId, name: 'Overworked Person' }],
        assignments
      );

      const result = engine.validateMatrix(context);

      expect(result.issues.some(i => i.ruleType === 'over_allocated')).toBe(true);
      const overAllocatedIssue = result.issues.find(i => i.ruleType === 'over_allocated');
      expect(overAllocatedIssue?.severity).toBe('warning');
      expect(overAllocatedIssue?.stakeholderId).toBe(stakeholderId);
      expect(overAllocatedIssue?.message).toContain('20 assignments');
    });

    test('should detect circular dependencies', () => {
      const task1Id = randomUUID();
      const task2Id = randomUUID();
      
      const context = createTestContext(
        {},
        [
          { id: task1Id, name: 'Task 1', parentTaskId: task2Id },
          { id: task2Id, name: 'Task 2', parentTaskId: task1Id }, // Circular dependency
        ],
        [{}],
        [
          { role: 'A', taskId: task1Id },
          { role: 'A', taskId: task2Id },
        ]
      );

      const result = engine.validateMatrix(context);

      expect(result.issues.some(i => i.ruleType === 'circular_dependency')).toBe(true);
      const circularIssue = result.issues.find(i => i.ruleType === 'circular_dependency');
      expect(circularIssue?.severity).toBe('error');
      expect(circularIssue?.message).toContain('Circular dependency detected');
    });

    test('should handle complex validation scenarios', () => {
      const task1Id = randomUUID();
      const task2Id = randomUUID();
      const task3Id = randomUUID();
      const stakeholder1Id = randomUUID();
      const stakeholder2Id = randomUUID();

      const context = createTestContext(
        {},
        [
          { id: task1Id, name: 'Task with multiple A', priority: 'critical' },
          { id: task2Id, name: 'Task with no R' },
          { id: task3Id, name: 'Task with no assignments' },
        ],
        [
          { id: stakeholder1Id, name: 'Stakeholder 1' },
          { id: stakeholder2Id, name: 'Stakeholder 2' },
        ],
        [
          // Task 1: Multiple Accountable (violation)
          { role: 'A', taskId: task1Id, stakeholderId: stakeholder1Id },
          { role: 'A', taskId: task1Id, stakeholderId: stakeholder2Id },
          { role: 'R', taskId: task1Id, stakeholderId: stakeholder1Id },
          
          // Task 2: No Responsible (violation)
          { role: 'A', taskId: task2Id, stakeholderId: stakeholder1Id },
          { role: 'C', taskId: task2Id, stakeholderId: stakeholder2Id },
          
          // Task 3: No assignments (warning)
        ]
      );

      const result = engine.validateMatrix(context);

      expect(result.isValid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(2);
      
      // Should have single_accountable error
      expect(result.issues.some(i => i.ruleType === 'single_accountable')).toBe(true);
      
      // Should have required_responsible error
      expect(result.issues.some(i => i.ruleType === 'required_responsible')).toBe(true);
      
      // Should have no_assignments warning
      expect(result.issues.some(i => i.ruleType === 'no_assignments')).toBe(true);
      
      expect(result.summary.errorCount).toBeGreaterThanOrEqual(2);
      expect(result.summary.warningCount).toBeGreaterThanOrEqual(1);
    });
  });

  // ========================================================================
  // Get Conflicts Tests
  // ========================================================================

  describe('getConflicts', () => {
    test('should return empty array for valid assignments', () => {
      const taskId = randomUUID();
      const context = createTestContext();
      const assignments = [
        createTestAssignment({ role: 'A', taskId }),
        createTestAssignment({ role: 'R', taskId, stakeholderId: randomUUID() }),
      ];

      const conflicts = engine.getConflicts(assignments, context);

      expect(conflicts).toHaveLength(0);
    });

    test('should detect multiple Accountable conflicts', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        { settings: { ...createTestMatrix().settings, enforceAccountableRule: true, requireResponsible: false } }
      );
      const assignments = [
        createTestAssignment({ role: 'A', taskId, stakeholderId: randomUUID() }),
        createTestAssignment({ role: 'A', taskId, stakeholderId: randomUUID() }),
        createTestAssignment({ role: 'R', taskId, stakeholderId: randomUUID() }), // Add Responsible to avoid additional error
      ];

      const conflicts = engine.getConflicts(assignments, context);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0]?.ruleType).toBe('single_accountable');
      expect(conflicts[0]?.severity).toBe('error');
    });

    test('should detect missing Responsible conflicts', () => {
      const taskId = randomUUID();
      const context = createTestContext({
        settings: { ...createTestMatrix().settings, requireResponsible: true }
      });
      const assignments = [
        createTestAssignment({ role: 'A', taskId }),
        createTestAssignment({ role: 'C', taskId, stakeholderId: randomUUID() }),
      ];

      const conflicts = engine.getConflicts(assignments, context);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0]?.ruleType).toBe('required_responsible');
      expect(conflicts[0]?.severity).toBe('error');
    });

    test('should handle multiple task groups', () => {
      const task1Id = randomUUID();
      const task2Id = randomUUID();
      const context = createTestContext({
        settings: { ...createTestMatrix().settings, requireResponsible: true }
      });
      
      const assignments = [
        // Task 1: Multiple Accountable
        createTestAssignment({ role: 'A', taskId: task1Id, stakeholderId: randomUUID() }),
        createTestAssignment({ role: 'A', taskId: task1Id, stakeholderId: randomUUID() }),
        
        // Task 2: Missing Responsible
        createTestAssignment({ role: 'A', taskId: task2Id, stakeholderId: randomUUID() }),
        createTestAssignment({ role: 'I', taskId: task2Id, stakeholderId: randomUUID() }),
      ];

      const conflicts = engine.getConflicts(assignments, context);

      // Expect 3 conflicts: single_accountable for task1, required_responsible for task1 and task2
      expect(conflicts).toHaveLength(3);
      expect(conflicts.some(c => c.ruleType === 'single_accountable')).toBe(true);
      expect(conflicts.filter(c => c.ruleType === 'required_responsible')).toHaveLength(2);
    });
  });

  // ========================================================================
  // Validation Statistics Tests
  // ========================================================================

  describe('calculateValidationStats', () => {
    test('should calculate stats for empty matrix', () => {
      const matrix = createTestMatrix();
      const context: ValidationContext = {
        matrix,
        tasks: [],
        stakeholders: [],
        assignments: []
      };
      const stats = engine.calculateValidationStats(context);

      expect(stats.totalTasks).toBe(0);
      expect(stats.tasksWithAccountable).toBe(0);
      expect(stats.tasksWithResponsible).toBe(0);
      expect(stats.tasksWithoutAssignments).toBe(0);
      expect(stats.overAllocatedStakeholders).toBe(0);
      expect(stats.compliancePercentage).toBe(100);
    });

    test('should calculate stats for perfectly compliant matrix', () => {
      const task1Id = randomUUID();
      const task2Id = randomUUID();
      const context = createTestContext(
        {},
        [{ id: task1Id }, { id: task2Id }],
        [{}, {}],
        [
          { role: 'A', taskId: task1Id, stakeholderId: randomUUID() },
          { role: 'R', taskId: task1Id, stakeholderId: randomUUID() },
          { role: 'A', taskId: task2Id, stakeholderId: randomUUID() },
          { role: 'R', taskId: task2Id, stakeholderId: randomUUID() },
        ]
      );

      const stats = engine.calculateValidationStats(context);

      expect(stats.totalTasks).toBe(2);
      expect(stats.tasksWithAccountable).toBe(2);
      expect(stats.tasksWithResponsible).toBe(2);
      expect(stats.tasksWithoutAssignments).toBe(0);
      expect(stats.compliancePercentage).toBe(100);
    });

    test('should calculate stats for partially compliant matrix', () => {
      const task1Id = randomUUID();
      const task2Id = randomUUID();
      const task3Id = randomUUID();
      const context = createTestContext(
        {},
        [{ id: task1Id }, { id: task2Id }, { id: task3Id }],
        [{}],
        [
          { role: 'A', taskId: task1Id }, // Task 1: Has A
          { role: 'R', taskId: task1Id }, // Task 1: Has R
          { role: 'A', taskId: task2Id }, // Task 2: Has A, no R
          // Task 3: No assignments
        ]
      );

      const stats = engine.calculateValidationStats(context);

      expect(stats.totalTasks).toBe(3);
      expect(stats.tasksWithAccountable).toBe(2);
      expect(stats.tasksWithResponsible).toBe(1);
      expect(stats.tasksWithoutAssignments).toBe(1);
      expect(stats.compliancePercentage).toBe(50); // (2+1)/(3*2) = 3/6 = 50%
    });

    test('should detect over-allocated stakeholders', () => {
      const stakeholderId = randomUUID();
      const assignments = Array.from({ length: 15 }, (_, i) => ({
        role: 'R' as const,
        taskId: randomUUID(),
        stakeholderId,
      }));

      const context = createTestContext(
        {},
        assignments.map(a => ({ id: a.taskId })),
        [{ id: stakeholderId }],
        assignments
      );

      const stats = engine.calculateValidationStats(context);

      expect(stats.overAllocatedStakeholders).toBe(1);
    });
  });

  // ========================================================================
  // Edge Cases and Error Handling Tests
  // ========================================================================

  describe('Edge Cases and Error Handling', () => {
    test('should handle matrix with disabled rules', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {
          settings: {
            ...createTestMatrix().settings,
            enforceAccountableRule: false,
            requireResponsible: false,
          }
        },
        [{ id: taskId }],
        [{}, {}],
        [
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'A', taskId, stakeholderId: randomUUID() }, // Multiple A allowed
          { role: 'C', taskId, stakeholderId: randomUUID() }, // No R required
        ]
      );

      const result = engine.validateMatrix(context);

      // Should not have single_accountable or required_responsible errors
      expect(result.issues.every(i => i.ruleType !== 'single_accountable' || i.severity !== 'error')).toBe(true);
      expect(result.issues.every(i => i.ruleType !== 'required_responsible')).toBe(true);
    });

    test('should handle allowMultipleAccountable setting', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {
          settings: {
            ...createTestMatrix().settings,
            enforceAccountableRule: false,
            allowMultipleAccountable: true,
          }
        },
        [{ id: taskId }],
        [{}, {}],
        [
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'A', taskId, stakeholderId: randomUUID() },
        ]
      );

      const result = engine.validateMatrix(context);

      // Should not have single_accountable errors
      expect(result.issues.filter(i => i.ruleType === 'single_accountable' && i.severity === 'error')).toHaveLength(0);
    });

    test('should handle tasks with all RACI roles', () => {
      const taskId = randomUUID();
      const context = createTestContext(
        {},
        [{ id: taskId }],
        [{}, {}, {}, {}],
        [
          { role: 'R', taskId, stakeholderId: randomUUID() },
          { role: 'A', taskId, stakeholderId: randomUUID() },
          { role: 'C', taskId, stakeholderId: randomUUID() },
          { role: 'I', taskId, stakeholderId: randomUUID() },
        ]
      );

      const result = engine.validateMatrix(context);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    test('should handle very large matrices', () => {
      const numTasks = 100;
      const numStakeholders = 50;
      const tasks = Array.from({ length: numTasks }, (_, i) => 
        createTestTask({ id: `task-${i}`, name: `Task ${i}` })
      );
      const stakeholders = Array.from({ length: numStakeholders }, (_, i) => 
        createTestStakeholder({ id: `stakeholder-${i}`, name: `Stakeholder ${i}` })
      );
      const assignments = Array.from({ length: numTasks * 2 }, (_, i) => 
        createTestAssignment({
          taskId: `task-${i % numTasks}`,
          stakeholderId: `stakeholder-${i % numStakeholders}`,
          role: i % 2 === 0 ? 'A' : 'R',
        })
      );

      const context: ValidationContext = {
        matrix: createTestMatrix(),
        tasks,
        stakeholders,
        assignments,
      };

      const result = engine.validateMatrix(context);

      expect(result).toHaveProperty('isValid');
      expect(result.issues).toBeDefined();
      expect(result.summary.totalIssues).toBeDefined();
    });

    test('should provide meaningful error messages', () => {
      const taskId = randomUUID();
      const stakeholder1Id = randomUUID();
      const stakeholder2Id = randomUUID();
      const context = createTestContext(
        {},
        [{ id: taskId, name: 'Important Task', priority: 'critical' }],
        [
          { id: stakeholder1Id, name: 'Alice' },
          { id: stakeholder2Id, name: 'Bob' },
        ],
        [
          { role: 'A', taskId, stakeholderId: stakeholder1Id },
          { role: 'A', taskId, stakeholderId: stakeholder2Id },
        ]
      );

      const result = engine.validateMatrix(context);

      const issue = result.issues.find(i => i.ruleType === 'single_accountable');
      expect(issue?.message).toContain('2 Accountable assignments');
      expect(issue?.suggestions).toContain('Remove redundant Accountable assignments');
      expect(issue?.suggestions.length).toBeGreaterThan(1);
    });

    test('should calculate compliance score correctly', () => {
      const context = createTestContext(
        {},
        [{}, {}, {}], // 3 tasks
        [{}],
        [] // No assignments - should have low compliance
      );

      const result = engine.validateMatrix(context);

      expect(result.summary.complianceScore).toBeLessThan(100);
      expect(result.summary.complianceScore).toBeGreaterThanOrEqual(0);
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('Integration Tests', () => {
    test('should work with realistic project scenario', () => {
      const projectTasks = [
        { id: 'task-1', name: 'Requirements Analysis', priority: 'high' as const },
        { id: 'task-2', name: 'System Design', priority: 'high' as const },
        { id: 'task-3', name: 'Implementation', priority: 'medium' as const },
        { id: 'task-4', name: 'Testing', priority: 'medium' as const },
        { id: 'task-5', name: 'Deployment', priority: 'critical' as const },
      ];

      const projectStakeholders = [
        { id: 'pm', name: 'Project Manager', role: 'project_manager' as const },
        { id: 'lead', name: 'Tech Lead', role: 'team_lead' as const },
        { id: 'dev1', name: 'Senior Developer', role: 'developer' as const },
        { id: 'dev2', name: 'Junior Developer', role: 'developer' as const },
        { id: 'qa', name: 'QA Engineer', role: 'qa_engineer' as const },
      ];

      const projectAssignments = [
        // Requirements Analysis
        { role: 'A' as const, taskId: 'task-1', stakeholderId: 'pm' },
        { role: 'R' as const, taskId: 'task-1', stakeholderId: 'lead' },
        { role: 'C' as const, taskId: 'task-1', stakeholderId: 'dev1' },
        
        // System Design
        { role: 'A' as const, taskId: 'task-2', stakeholderId: 'lead' },
        { role: 'R' as const, taskId: 'task-2', stakeholderId: 'dev1' },
        { role: 'C' as const, taskId: 'task-2', stakeholderId: 'pm' },
        
        // Implementation
        { role: 'A' as const, taskId: 'task-3', stakeholderId: 'lead' },
        { role: 'R' as const, taskId: 'task-3', stakeholderId: 'dev1' },
        { role: 'R' as const, taskId: 'task-3', stakeholderId: 'dev2' },
        
        // Testing
        { role: 'A' as const, taskId: 'task-4', stakeholderId: 'qa' },
        { role: 'R' as const, taskId: 'task-4', stakeholderId: 'qa' },
        { role: 'C' as const, taskId: 'task-4', stakeholderId: 'dev1' },
        
        // Deployment
        { role: 'A' as const, taskId: 'task-5', stakeholderId: 'pm' },
        { role: 'R' as const, taskId: 'task-5', stakeholderId: 'lead' },
        { role: 'I' as const, taskId: 'task-5', stakeholderId: 'dev1' },
        { role: 'I' as const, taskId: 'task-5', stakeholderId: 'dev2' },
        { role: 'I' as const, taskId: 'task-5', stakeholderId: 'qa' },
      ];

      const context = createTestContext(
        {},
        projectTasks,
        projectStakeholders,
        projectAssignments
      );

      const result = engine.validateMatrix(context);
      const stats = engine.calculateValidationStats(context);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
      expect(stats.totalTasks).toBe(5);
      expect(stats.tasksWithAccountable).toBe(5);
      expect(stats.tasksWithResponsible).toBe(5);
      expect(stats.compliancePercentage).toBe(100);
    });

    test('should handle matrix evolution over time', () => {
      // Start with minimal assignments
      let context = createTestContext(
        {},
        [{ name: 'Initial Task' }],
        [{ name: 'Initial Stakeholder' }],
        []
      );

      // Initial validation - should have warnings
      let result = engine.validateMatrix(context);
      expect(result.issues.some(i => i.ruleType === 'no_assignments')).toBe(true);

      // Add assignments gradually
      context.assignments = [
        createTestAssignment({
          role: 'A',
          taskId: context.tasks[0]!.id,
          stakeholderId: context.stakeholders[0]!.id,
        }),
      ];

      result = engine.validateMatrix(context);
      expect(result.issues.some(i => i.ruleType === 'required_responsible')).toBe(true);

      // Complete the assignments
      context.assignments.push(
        createTestAssignment({
          role: 'R',
          taskId: context.tasks[0]!.id,
          stakeholderId: context.stakeholders[0]!.id,
        })
      );

      result = engine.validateMatrix(context);
      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });
  });
});

// ============================================================================
// Performance Tests (Optional)
// ============================================================================

describe('Performance Tests', () => {
  test('should handle large datasets efficiently', () => {
    const start = Date.now();
    
    // Create large dataset
    const tasks = Array.from({ length: 1000 }, (_, i) => createTestTask({ id: `task-${i}` }));
    const stakeholders = Array.from({ length: 100 }, (_, i) => createTestStakeholder({ id: `stakeholder-${i}` }));
    const assignments = Array.from({ length: 5000 }, (_, i) => createTestAssignment({
      taskId: `task-${i % 1000}`,
      stakeholderId: `stakeholder-${i % 100}`,
      role: ['R', 'A', 'C', 'I'][i % 4] as any,
    }));

    const context: ValidationContext = {
      matrix: createTestMatrix(),
      tasks,
      stakeholders,
      assignments,
    };

    const engine = createValidationEngine();
    const result = engine.validateMatrix(context);
    
    const duration = Date.now() - start;
    
    expect(result).toHaveProperty('isValid');
    expect(result.issues).toBeDefined();
    expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
  });
});

// ============================================================================
// Test Utilities Validation
// ============================================================================

describe('Test Utilities', () => {
  test('createTestMatrix should create valid matrix', () => {
    const matrix = createTestMatrix();
    
    expect(matrix).toHaveProperty('id');
    expect(matrix).toHaveProperty('settings');
    expect(matrix.settings.enforceAccountableRule).toBe(true);
  });

  test('createTestTask should create valid task', () => {
    const task = createTestTask();
    
    expect(task).toHaveProperty('id');
    expect(task).toHaveProperty('name');
    expect(task).toHaveProperty('matrixId');
  });

  test('createTestStakeholder should create valid stakeholder', () => {
    const stakeholder = createTestStakeholder();
    
    expect(stakeholder).toHaveProperty('id');
    expect(stakeholder).toHaveProperty('name');
    expect(stakeholder).toHaveProperty('role');
  });

  test('createTestAssignment should create valid assignment', () => {
    const assignment = createTestAssignment();
    
    expect(assignment).toHaveProperty('id');
    expect(assignment).toHaveProperty('role');
    expect(['R', 'A', 'C', 'I']).toContain(assignment.role);
  });

  test('createTestContext should create complete context', () => {
    const context = createTestContext();
    
    expect(context).toHaveProperty('matrix');
    expect(context).toHaveProperty('tasks');
    expect(context).toHaveProperty('stakeholders');
    expect(context).toHaveProperty('assignments');
    expect(context.tasks).toHaveLength(1);
    expect(context.stakeholders).toHaveLength(1);
  });
});