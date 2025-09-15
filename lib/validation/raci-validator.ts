import type { Task, Stakeholder, RaciAssignment } from '@prisma/client'

// Type alias to match the expected Assignment interface
interface Assignment {
  id: string
  taskId: string
  stakeholderId: string
  role: 'R' | 'A' | 'C' | 'I'
}

export interface RaciValidationError {
  type: 'error' | 'warning'
  code: string
  message: string
  taskId?: string
  stakeholderId?: string
  details?: Record<string, any>
}

export interface RaciValidationResult {
  isValid: boolean
  errors: RaciValidationError[]
  warnings: RaciValidationError[]
  taskValidation: Record<string, TaskValidationResult>
}

export interface TaskValidationResult {
  taskId: string
  isValid: boolean
  hasAccountable: boolean
  hasResponsible: boolean
  accountableCount: number
  responsibleCount: number
  assignments: Assignment[]
  errors: RaciValidationError[]
  warnings: RaciValidationError[]
}

export class RaciValidator {
  private tasks: Task[]
  private stakeholders: Stakeholder[]
  private assignments: Assignment[]

  constructor(tasks: Task[], stakeholders: Stakeholder[], assignments: Assignment[]) {
    this.tasks = tasks
    this.stakeholders = stakeholders
    this.assignments = assignments
  }

  /**
   * Validates the entire RACI matrix according to core rules
   */
  validate(): RaciValidationResult {
    const result: RaciValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
      taskValidation: {}
    }

    // Validate each task
    for (const task of this.tasks) {
      const taskValidation = this.validateTask(task.id)
      result.taskValidation[task.id] = taskValidation

      if (!taskValidation.isValid) {
        result.isValid = false
      }

      result.errors.push(...taskValidation.errors)
      result.warnings.push(...taskValidation.warnings)
    }

    // Add matrix-level validations
    this.validateMatrix(result)

    return result
  }

  /**
   * Validates a specific task's assignments
   */
  validateTask(taskId: string): TaskValidationResult {
    const task = this.tasks.find(t => t.id === taskId)
    const taskAssignments = this.assignments.filter(a => a.taskId === taskId)

    if (!task) {
      return {
        taskId,
        isValid: false,
        hasAccountable: false,
        hasResponsible: false,
        accountableCount: 0,
        responsibleCount: 0,
        assignments: [],
        errors: [{
          type: 'error',
          code: 'TASK_NOT_FOUND',
          message: `Task with ID ${taskId} not found`,
          taskId
        }],
        warnings: []
      }
    }

    const accountableAssignments = taskAssignments.filter(a => a.role === 'A')
    const responsibleAssignments = taskAssignments.filter(a => a.role === 'R')

    const result: TaskValidationResult = {
      taskId,
      isValid: true,
      hasAccountable: accountableAssignments.length > 0,
      hasResponsible: responsibleAssignments.length > 0,
      accountableCount: accountableAssignments.length,
      responsibleCount: responsibleAssignments.length,
      assignments: taskAssignments,
      errors: [],
      warnings: []
    }

    // CRITICAL: Only one Accountable per task
    if (accountableAssignments.length > 1) {
      result.isValid = false
      result.errors.push({
        type: 'error',
        code: 'MULTIPLE_ACCOUNTABLE',
        message: `Task "${task.name}" has ${accountableAssignments.length} Accountable assignments. Only one person can be Accountable for each task.`,
        taskId,
        details: {
          accountableStakeholders: accountableAssignments.map(a => {
            const stakeholder = this.stakeholders.find(s => s.id === a.stakeholderId)
            return stakeholder ? stakeholder.name : `Unknown (${a.stakeholderId})`
          })
        }
      })
    }

    // WARNING: No Accountable assigned
    if (accountableAssignments.length === 0) {
      result.warnings.push({
        type: 'warning',
        code: 'NO_ACCOUNTABLE',
        message: `Task "${task.name}" has no Accountable assigned. Every task should have exactly one person who is Accountable for its completion.`,
        taskId
      })
    }

    // WARNING: No Responsible assigned
    if (responsibleAssignments.length === 0) {
      result.warnings.push({
        type: 'warning',
        code: 'NO_RESPONSIBLE',
        message: `Task "${task.name}" has no Responsible assigned. Every task should have at least one person who is Responsible for doing the work.`,
        taskId
      })
    }

    // WARNING: Critical/high priority tasks without Accountable
    if ((task.priority === 'critical' || task.priority === 'high') && accountableAssignments.length === 0) {
      result.warnings.push({
        type: 'warning',
        code: 'HIGH_PRIORITY_NO_ACCOUNTABLE',
        message: `High priority task "${task.name}" has no Accountable assigned. Critical tasks require clear accountability.`,
        taskId
      })
    }

    return result
  }

  /**
   * Matrix-level validations
   */
  private validateMatrix(result: RaciValidationResult): void {
    // Check for inactive stakeholders with assignments
    const inactiveStakeholdersWithAssignments = this.stakeholders
      .filter(s => !s.isActive)
      .filter(s => this.assignments.some(a => a.stakeholderId === s.id))

    for (const stakeholder of inactiveStakeholdersWithAssignments) {
      result.warnings.push({
        type: 'warning',
        code: 'INACTIVE_STAKEHOLDER_ASSIGNED',
        message: `Inactive stakeholder "${stakeholder.name}" has assignments in the matrix. Consider reassigning their responsibilities.`,
        stakeholderId: stakeholder.id
      })
    }

    // Check for tasks with only "Informed" assignments
    const onlyInformedTasks = this.tasks.filter(task => {
      const taskAssignments = this.assignments.filter(a => a.taskId === task.id)
      return taskAssignments.length > 0 && taskAssignments.every(a => a.role === 'I')
    })

    for (const task of onlyInformedTasks) {
      result.warnings.push({
        type: 'warning',
        code: 'ONLY_INFORMED_ASSIGNMENTS',
        message: `Task "${task.name}" only has "Informed" assignments. Tasks should have people who are Responsible or Accountable for doing the work.`,
        taskId: task.id
      })
    }

    // Check for stakeholders with no assignments
    const unassignedStakeholders = this.stakeholders
      .filter(s => s.isActive !== false)
      .filter(s => !this.assignments.some(a => a.stakeholderId === s.id))

    if (unassignedStakeholders.length > 0) {
      result.warnings.push({
        type: 'warning',
        code: 'UNASSIGNED_STAKEHOLDERS',
        message: `${unassignedStakeholders.length} stakeholders have no assignments: ${unassignedStakeholders.map(s => s.name).join(', ')}. Consider if they should be involved in project tasks.`,
        details: {
          stakeholders: unassignedStakeholders.map(s => s.name)
        }
      })
    }
  }

  /**
   * Validates a proposed assignment change before it's made
   */
  validateProposedAssignment(
    taskId: string, 
    stakeholderId: string, 
    newRole: 'R' | 'A' | 'C' | 'I'
  ): { canAssign: boolean; errors: RaciValidationError[]; warnings: RaciValidationError[] } {
    const task = this.tasks.find(t => t.id === taskId)
    const stakeholder = this.stakeholders.find(s => s.id === stakeholderId)
    
    const errors: RaciValidationError[] = []
    const warnings: RaciValidationError[] = []

    if (!task) {
      errors.push({
        type: 'error',
        code: 'TASK_NOT_FOUND',
        message: `Task not found`,
        taskId
      })
      return { canAssign: false, errors, warnings }
    }

    if (!stakeholder) {
      errors.push({
        type: 'error',
        code: 'STAKEHOLDER_NOT_FOUND',
        message: `Stakeholder not found`,
        stakeholderId
      })
      return { canAssign: false, errors, warnings }
    }

    // Check if assigning Accountable would create multiple Accountable assignments
    if (newRole === 'A') {
      const currentAccountable = this.assignments.filter(a => 
        a.taskId === taskId && 
        a.role === 'A' && 
        a.stakeholderId !== stakeholderId // Exclude current stakeholder (might be updating)
      )

      if (currentAccountable.length > 0) {
        const accountableStakeholder = this.stakeholders.find(s => s.id === currentAccountable[0]?.stakeholderId)
        
        // Only show as warning if it's a different stakeholder
        // Allow the same stakeholder to have multiple roles including Accountable
        if (accountableStakeholder && accountableStakeholder.id !== stakeholderId) {
          errors.push({
            type: 'error',
            code: 'WOULD_CREATE_MULTIPLE_ACCOUNTABLE',
            message: `Cannot assign Accountable to "${stakeholder.name}". Task "${task.name}" already has "${accountableStakeholder?.name || 'Unknown'}" as Accountable. Only one person can be Accountable per task.`,
            taskId,
            stakeholderId,
            details: {
              currentAccountable: accountableStakeholder?.name
            }
          })
        }
      }
    }

    // Check if stakeholder is inactive
    if (stakeholder.isActive === false) {
      warnings.push({
        type: 'warning',
        code: 'ASSIGNING_TO_INACTIVE_STAKEHOLDER',
        message: `Assigning role to inactive stakeholder "${stakeholder.name}". Consider using an active team member.`,
        stakeholderId
      })
    }

    return {
      canAssign: errors.length === 0,
      errors,
      warnings
    }
  }

  /**
   * Get summary statistics for the matrix
   */
  getValidationSummary(): {
    totalTasks: number
    tasksWithErrors: number
    tasksWithWarnings: number
    tasksValid: number
    totalAssignments: number
    validationScore: number
  } {
    const validation = this.validate()
    
    const tasksWithErrors = Object.values(validation.taskValidation)
      .filter(t => t.errors.length > 0).length
    
    const tasksWithWarnings = Object.values(validation.taskValidation)
      .filter(t => t.warnings.length > 0).length
    
    const tasksValid = Object.values(validation.taskValidation)
      .filter(t => t.isValid).length

    // Calculate validation score (0-100)
    const validationScore = this.tasks.length > 0 
      ? Math.round((tasksValid / this.tasks.length) * 100)
      : 100

    return {
      totalTasks: this.tasks.length,
      tasksWithErrors,
      tasksWithWarnings,
      tasksValid,
      totalAssignments: this.assignments.length,
      validationScore
    }
  }
}

export default RaciValidator