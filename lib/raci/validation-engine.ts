/**
 * RACI Matrix Validation Engine
 * 
 * Comprehensive validation system for RACI matrix assignments ensuring compliance
 * with RACI best practices and business rules. Provides detailed error reporting,
 * conflict resolution suggestions, and matrix-wide validation capabilities.
 */

import { randomUUID } from 'crypto';
import {
  RACIAssignment,
  RACIRole,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
  ValidationRuleType,
  ValidationSeverity,
  Matrix,
  Task,
  Stakeholder,
} from '../types/raci';

// ============================================================================
// Constants
// ============================================================================

/** Default threshold for considering a stakeholder over-allocated */
const DEFAULT_OVER_ALLOCATION_THRESHOLD = 15;

/** High workload threshold for stakeholder assignment counts */
const HIGH_WORKLOAD_THRESHOLD = 10;

// ============================================================================
// Core Validation Types
// ============================================================================

/**
 * Assignment grouping for validation analysis
 */
interface AssignmentGroup {
  taskId: string;
  assignments: RACIAssignment[];
}

/**
 * Validation context providing additional data for rule evaluation
 */
export interface ValidationContext {
  matrix: Matrix;
  tasks: Task[];
  stakeholders: Stakeholder[];
  assignments: RACIAssignment[];
}

/**
 * Rule validation result for individual rules
 */
interface RuleValidationResult {
  passed: boolean;
  issues: ValidationIssue[];
}

/**
 * Validation rule function signature
 */
type ValidationRule = (
  context: ValidationContext,
  assignmentGroup?: AssignmentGroup
) => RuleValidationResult;

/**
 * Matrix-wide validation statistics
 */
export interface ValidationStats {
  totalTasks: number;
  tasksWithAccountable: number;
  tasksWithResponsible: number;
  tasksWithoutAssignments: number;
  overAllocatedStakeholders: number;
  compliancePercentage: number;
}

// ============================================================================
// RACI Validation Engine Class
// ============================================================================

/**
 * Comprehensive RACI validation engine implementing all RACI best practices
 * and business rules with detailed error reporting and suggestions.
 */
export class ValidationEngine {
  private readonly rules: Map<ValidationRuleType, ValidationRule> = new Map();

  constructor() {
    this.initializeRules();
  }

  // ========================================================================
  // Public Validation Methods
  // ========================================================================

  /**
   * Validate a single RACI assignment against all applicable rules
   */
  public validateAssignment(
    assignment: RACIAssignment,
    context: ValidationContext
  ): ValidationResult {
    const issues: ValidationIssue[] = [];
    
    // Find the task's assignment group
    const taskAssignments = context.assignments.filter(
      a => a.taskId === assignment.taskId && a.matrixId === assignment.matrixId
    );
    
    // Only validate if we have assignments for this task
    if (taskAssignments.length === 0) {
      return this.buildValidationResult(context.matrix.id, []);
    }
    
    const assignmentGroup: AssignmentGroup = {
      taskId: assignment.taskId,
      assignments: taskAssignments,
    };

    // Run applicable rules for single assignment
    const applicableRules: ValidationRuleType[] = [
      'single_accountable',
      'required_responsible',
      'over_allocated',
    ];

    for (const ruleType of applicableRules) {
      const rule = this.rules.get(ruleType);
      if (rule) {
        const result = rule(context, assignmentGroup);
        issues.push(...result.issues);
      }
    }

    return this.buildValidationResult(context.matrix.id, issues);
  }

  /**
   * Validate an entire RACI matrix against all applicable validation rules,
   * providing comprehensive analysis of RACI compliance and best practices.
   * 
   * This method performs a complete matrix validation by:
   * 1. Running matrix-wide rules (no assignments, missing critical roles, circular dependencies)
   * 2. Grouping assignments by task for efficient analysis
   * 3. Running task-level rules for each assignment group (single accountable, required responsible, over-allocation)
   * 4. Aggregating all validation issues with detailed suggestions
   * 5. Computing compliance scores and summary statistics
   * 
   * The validation engine checks for:
   * - RACI rule compliance (single Accountable, required Responsible)
   * - Completeness issues (tasks without assignments)
   * - Resource allocation problems (over-allocated stakeholders)
   * - Structural issues (circular dependencies, missing critical roles)
   * 
   * @param context - Complete validation context containing matrix, tasks, stakeholders, and assignments
   * @returns Comprehensive validation result with issues, summary statistics, and compliance score
   * 
   * @example
   * ```typescript
   * const context: ValidationContext = {
   *   matrix,
   *   tasks: allTasks,
   *   stakeholders: allStakeholders,
   *   assignments: allAssignments
   * };
   * 
   * const result = validationEngine.validateMatrix(context);
   * console.log(`Matrix is ${result.isValid ? 'valid' : 'invalid'} with ${result.issues.length} issues`);
   * console.log(`Compliance score: ${result.summary.complianceScore}%`);
   * ```
   */
  public validateMatrix(context: ValidationContext): ValidationResult {
    const issues: ValidationIssue[] = [];

    // Group assignments by task for validation
    const assignmentGroups = this.groupAssignmentsByTask(context.assignments);

    // Run matrix-wide rules
    const matrixRules: ValidationRuleType[] = [
      'no_assignments',
      'missing_critical_role',
      'circular_dependency',
    ];

    for (const ruleType of matrixRules) {
      const rule = this.rules.get(ruleType);
      if (rule) {
        const result = rule(context);
        issues.push(...result.issues);
      }
    }

    // Run task-level rules for each assignment group
    const taskRules: ValidationRuleType[] = [
      'single_accountable',
      'required_responsible',
      'over_allocated',
    ];

    for (const group of Array.from(assignmentGroups.values())) {
      for (const ruleType of taskRules) {
        const rule = this.rules.get(ruleType);
        if (rule) {
          const result = rule(context, group);
          issues.push(...result.issues);
        }
      }
    }

    return this.buildValidationResult(context.matrix.id, issues);
  }

  /**
   * Get validation conflicts for a set of assignments
   */
  public getConflicts(
    assignments: RACIAssignment[],
    context: ValidationContext
  ): ValidationIssue[] {
    const conflicts: ValidationIssue[] = [];
    const assignmentGroups = this.groupAssignmentsByTask(assignments);

    // Check for conflicts in each task group
    for (const group of Array.from(assignmentGroups.values())) {
      const accountableAssignments = group.assignments.filter(a => a.role === 'A');
      
      // Multiple Accountable conflict
      if (accountableAssignments.length > 1 && context.matrix.settings.enforceAccountableRule) {
        conflicts.push(this.createValidationIssue(
          'single_accountable',
          'error',
          `Task has ${accountableAssignments.length} Accountable assignments. Only one is allowed.`,
          group.taskId,
          null,
          [
            'Remove redundant Accountable assignments',
            'Convert extra Accountable to Responsible or Consulted',
            'Review task breakdown - consider splitting complex tasks',
          ]
        ));
      }

      // No Responsible conflict
      const responsibleCount = group.assignments.filter(a => a.role === 'R').length;
      if (responsibleCount === 0 && context.matrix.settings.requireResponsible) {
        conflicts.push(this.createValidationIssue(
          'required_responsible',
          'error',
          'Task has no Responsible assignment. At least one is required.',
          group.taskId,
          null,
          [
            'Assign at least one stakeholder as Responsible',
            'Convert Consulted to Responsible if appropriate',
            'Review if task can be completed without clear responsibility',
          ]
        ));
      }
    }

    return conflicts;
  }

  /**
   * Calculate validation statistics for a matrix
   */
  public calculateValidationStats(context: ValidationContext): ValidationStats {
    const assignmentGroups = this.groupAssignmentsByTask(context.assignments);
    
    let tasksWithAccountable = 0;
    let tasksWithResponsible = 0;
    let tasksWithoutAssignments = 0;

    // Count tasks by assignment status
    for (const task of context.tasks) {
      const group = assignmentGroups.get(task.id);
      
      if (!group || group.assignments.length === 0) {
        tasksWithoutAssignments++;
        continue;
      }

      if (group.assignments.some(a => a.role === 'A')) {
        tasksWithAccountable++;
      }
      
      if (group.assignments.some(a => a.role === 'R')) {
        tasksWithResponsible++;
      }
    }

    // Count over-allocated stakeholders (simplified - can be enhanced)
    const stakeholderAssignmentCounts = new Map<string, number>();
    for (const assignment of context.assignments) {
      const count = stakeholderAssignmentCounts.get(assignment.stakeholderId) || 0;
      stakeholderAssignmentCounts.set(assignment.stakeholderId, count + 1);
    }
    
    const overAllocatedStakeholders = Array.from(stakeholderAssignmentCounts.values())
      .filter(count => count > HIGH_WORKLOAD_THRESHOLD).length;

    // Calculate compliance percentage
    const totalTasks = context.tasks.length;
    const compliantTasks = tasksWithAccountable + tasksWithResponsible;
    const compliancePercentage = totalTasks > 0 
      ? Math.round((compliantTasks / (totalTasks * 2)) * 100) // Both A and R expected
      : 100;

    return {
      totalTasks,
      tasksWithAccountable,
      tasksWithResponsible,
      tasksWithoutAssignments,
      overAllocatedStakeholders,
      compliancePercentage: Math.min(compliancePercentage, 100),
    };
  }

  // ========================================================================
  // Private Rule Implementation
  // ========================================================================

  /**
   * Initialize all validation rules
   */
  private initializeRules(): void {
    this.rules.set('single_accountable', this.validateSingleAccountable.bind(this));
    this.rules.set('required_responsible', this.validateRequiredResponsible.bind(this));
    this.rules.set('no_assignments', this.validateNoAssignments.bind(this));
    this.rules.set('over_allocated', this.validateOverAllocated.bind(this));
    this.rules.set('missing_critical_role', this.validateMissingCriticalRole.bind(this));
    this.rules.set('circular_dependency', this.validateCircularDependency.bind(this));
  }

  /**
   * Rule: Only one Accountable per task
   */
  private validateSingleAccountable(
    context: ValidationContext,
    assignmentGroup?: AssignmentGroup
  ): RuleValidationResult {
    const issues: ValidationIssue[] = [];

    if (!assignmentGroup) {
      return { passed: true, issues };
    }

    const accountableAssignments = assignmentGroup.assignments.filter(a => a.role === 'A');

    if (accountableAssignments.length > 1 && context.matrix.settings.enforceAccountableRule) {
      issues.push(this.createValidationIssue(
        'single_accountable',
        'error',
        `Task has ${accountableAssignments.length} Accountable assignments. RACI rules allow only one Accountable per task.`,
        assignmentGroup.taskId,
        null,
        [
          'Remove redundant Accountable assignments',
          'Convert additional Accountable to Responsible roles',
          'Split complex tasks into smaller, single-owner tasks',
          'Review task scope and responsibility boundaries',
        ]
      ));
    } else if (accountableAssignments.length > 1 && !context.matrix.settings.allowMultipleAccountable) {
      issues.push(this.createValidationIssue(
        'single_accountable',
        'warning',
        `Task has multiple Accountable assignments. This may cause confusion about ultimate responsibility.`,
        assignmentGroup.taskId,
        null,
        [
          'Clarify which stakeholder has ultimate accountability',
          'Consider converting some Accountable to Responsible',
          'Enable multiple Accountable setting if this is intentional',
        ]
      ));
    }

    return { passed: issues.length === 0, issues };
  }

  /**
   * Rule: At least one Responsible per task
   */
  private validateRequiredResponsible(
    context: ValidationContext,
    assignmentGroup?: AssignmentGroup
  ): RuleValidationResult {
    const issues: ValidationIssue[] = [];

    if (!assignmentGroup || !context.matrix.settings.requireResponsible) {
      return { passed: true, issues };
    }

    const responsibleCount = assignmentGroup.assignments.filter(a => a.role === 'R').length;

    if (responsibleCount === 0) {
      issues.push(this.createValidationIssue(
        'required_responsible',
        'error',
        'Task has no Responsible assignment. At least one stakeholder must be Responsible for task execution.',
        assignmentGroup.taskId,
        null,
        [
          'Assign at least one stakeholder as Responsible',
          'Convert Consulted stakeholder to Responsible if they will do the work',
          'Verify if task requires active execution or is informational only',
          'Consider if Accountable should also be Responsible',
        ]
      ));
    }

    return { passed: issues.length === 0, issues };
  }

  /**
   * Rule: Tasks should have assignments
   */
  private validateNoAssignments(context: ValidationContext): RuleValidationResult {
    const issues: ValidationIssue[] = [];
    const assignmentGroups = this.groupAssignmentsByTask(context.assignments);

    for (const task of context.tasks) {
      const group = assignmentGroups.get(task.id);
      
      if (!group || group.assignments.length === 0) {
        issues.push(this.createValidationIssue(
          'no_assignments',
          'warning',
          'Task has no RACI assignments. All tasks should have clear role assignments.',
          task.id,
          null,
          [
            'Add appropriate RACI assignments for this task',
            'Assign at minimum: one Accountable and one Responsible',
            'Consider if task is needed or should be removed',
            'Review task dependencies and stakeholder involvement',
          ]
        ));
      }
    }

    return { passed: issues.length === 0, issues };
  }

  /**
   * Rule: Check for over-allocated stakeholders
   */
  private validateOverAllocated(
    context: ValidationContext,
    assignmentGroup?: AssignmentGroup
  ): RuleValidationResult {
    const issues: ValidationIssue[] = [];

    // Count assignments per stakeholder
    const stakeholderCounts = new Map<string, number>();
    for (const assignment of context.assignments) {
      const count = stakeholderCounts.get(assignment.stakeholderId) || 0;
      stakeholderCounts.set(assignment.stakeholderId, count + 1);
    }

    // Identify over-allocated stakeholders
    for (const [stakeholderId, count] of Array.from(stakeholderCounts)) {
      if (count > DEFAULT_OVER_ALLOCATION_THRESHOLD) {
        const stakeholder = context.stakeholders.find(s => s.id === stakeholderId);
        issues.push(this.createValidationIssue(
          'over_allocated',
          'warning',
          `Stakeholder "${stakeholder?.name || 'Unknown'}" has ${count} assignments, which may indicate over-allocation.`,
          null,
          stakeholderId,
          [
            'Review workload distribution across team members',
            'Consider delegating some responsibilities to other stakeholders',
            'Verify if all assignments are necessary for this stakeholder',
            'Assess if stakeholder has capacity for current assignment level',
          ]
        ));
      }
    }

    return { passed: issues.length === 0, issues };
  }

  /**
   * Rule: Check for missing critical roles
   */
  private validateMissingCriticalRole(context: ValidationContext): RuleValidationResult {
    const issues: ValidationIssue[] = [];
    const assignmentGroups = this.groupAssignmentsByTask(context.assignments);

    for (const task of context.tasks) {
      const group = assignmentGroups.get(task.id);
      if (!group) continue;

      const roles = new Set(group.assignments.map(a => a.role));
      
      // Critical tasks should have Accountable
      if (task.priority === 'critical' || task.priority === 'high') {
        if (!roles.has('A')) {
          issues.push(this.createValidationIssue(
            'missing_critical_role',
            'error',
            `High/Critical priority task lacks Accountable assignment. Critical tasks require clear accountability.`,
            task.id,
            null,
            [
              'Assign an Accountable stakeholder for this critical task',
              'Ensure Accountable has authority to make decisions',
              'Consider if task priority is correctly set',
              'Review if task dependencies require specific accountability',
            ]
          ));
        }
      }
    }

    return { passed: issues.length === 0, issues };
  }

  /**
   * Rule: Check for circular dependencies (basic implementation)
   */
  private validateCircularDependency(context: ValidationContext): RuleValidationResult {
    const issues: ValidationIssue[] = [];

    // Build task dependency graph
    const dependencies = new Map<string, string[]>();
    for (const task of context.tasks) {
      if (task.parentTaskId) {
        const deps = dependencies.get(task.id) || [];
        deps.push(task.parentTaskId);
        dependencies.set(task.id, deps);
      }
    }

    // Simple cycle detection using DFS
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (taskId: string): boolean => {
      if (recursionStack.has(taskId)) {
        return true; // Cycle detected
      }
      if (visited.has(taskId)) {
        return false;
      }

      visited.add(taskId);
      recursionStack.add(taskId);

      const deps = dependencies.get(taskId) || [];
      for (const dep of deps) {
        if (hasCycle(dep)) {
          return true;
        }
      }

      recursionStack.delete(taskId);
      return false;
    };

    // Check each task for cycles
    for (const task of context.tasks) {
      visited.clear();
      recursionStack.clear();
      
      if (hasCycle(task.id)) {
        issues.push(this.createValidationIssue(
          'circular_dependency',
          'error',
          `Circular dependency detected involving task "${task.name}". This can cause execution deadlocks.`,
          task.id,
          null,
          [
            'Review task dependencies and remove circular references',
            'Restructure task hierarchy to eliminate cycles',
            'Consider breaking dependent tasks into smaller units',
            'Verify task relationships are logically correct',
          ]
        ));
      }
    }

    return { passed: issues.length === 0, issues };
  }

  // ========================================================================
  // Private Utility Methods
  // ========================================================================

  /**
   * Group assignments by task ID for analysis
   */
  private groupAssignmentsByTask(assignments: RACIAssignment[]): Map<string, AssignmentGroup> {
    const groups = new Map<string, AssignmentGroup>();

    for (const assignment of assignments) {
      const existing = groups.get(assignment.taskId);
      if (existing) {
        existing.assignments.push(assignment);
      } else {
        groups.set(assignment.taskId, {
          taskId: assignment.taskId,
          assignments: [assignment],
        });
      }
    }

    return groups;
  }

  /**
   * Create a standardized validation issue
   */
  private createValidationIssue(
    ruleType: ValidationRuleType,
    severity: ValidationSeverity,
    message: string,
    taskId: string | null,
    stakeholderId: string | null,
    suggestions: string[]
  ): ValidationIssue {
    return {
      id: randomUUID(),
      ruleType,
      severity,
      message,
      taskId,
      stakeholderId,
      suggestions,
    };
  }

  /**
   * Build a complete validation result
   */
  private buildValidationResult(matrixId: string, issues: ValidationIssue[]): ValidationResult {
    const summary: ValidationSummary = {
      totalIssues: issues.length,
      errorCount: issues.filter(i => i.severity === 'error').length,
      warningCount: issues.filter(i => i.severity === 'warning').length,
      infoCount: issues.filter(i => i.severity === 'info').length,
      tasksWithIssues: new Set(issues.filter(i => i.taskId).map(i => i.taskId)).size,
      stakeholdersWithIssues: new Set(issues.filter(i => i.stakeholderId).map(i => i.stakeholderId)).size,
      complianceScore: Math.max(0, 100 - (issues.filter(i => i.severity === 'error').length * 10) - (issues.filter(i => i.severity === 'warning').length * 5)),
    };

    return {
      matrixId,
      isValid: summary.errorCount === 0,
      validatedAt: new Date(),
      issues,
      summary,
    };
  }
}

// ============================================================================
// Factory and Utility Functions
// ============================================================================

/**
 * Create a new validation engine instance
 */
export function createValidationEngine(): ValidationEngine {
  return new ValidationEngine();
}

/**
 * Quick validation helper for single assignment
 */
export function validateSingleAssignment(
  assignment: RACIAssignment,
  context: ValidationContext
): ValidationIssue[] {
  const engine = createValidationEngine();
  const result = engine.validateAssignment(assignment, context);
  return [...result.issues];
}

/**
 * Quick validation helper for matrix
 */
export function validateMatrixQuick(context: ValidationContext): ValidationResult {
  const engine = createValidationEngine();
  return engine.validateMatrix(context);
}

/**
 * Get validation summary for dashboard display
 */
export function getValidationSummary(context: ValidationContext): ValidationSummary {
  const engine = createValidationEngine();
  const result = engine.validateMatrix(context);
  return result.summary;
}