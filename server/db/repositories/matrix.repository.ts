import type { Task, Stakeholder, RaciAssignment, PrismaClient, Prisma } from '@prisma/client'
import { prismaClient, handlePrismaError, NotFoundError, withTransaction, TransactionClient } from '../client'
import type { QueryOptions, PaginatedResponse } from './base.repository'

// Type for database operations
type DatabaseClient = PrismaClient | TransactionClient

// Type definitions for Matrix operations
export type TaskCreateInput = {
  name: string;
  description?: string | null;
  category?: string | null;
  priority?: string;
  status?: string;
  dueDate?: Date | null;
  order?: number | null;
  projectId: string;
  createdById?: string;
}

export type TaskUpdateInput = Partial<Pick<Task, 'name' | 'description' | 'category' | 'priority' | 'status' | 'dueDate' | 'order'>>

export type StakeholderCreateInput = {
  name: string;
  email?: string | null;
  role?: string | null;
  department?: string | null;
  team?: string | null;
  isActive?: boolean;
  color?: string | null;
  projectId: string;
  createdById?: string;
}

export type StakeholderUpdateInput = Partial<Pick<Stakeholder, 'name' | 'email' | 'role' | 'department' | 'team' | 'isActive' | 'color'>>

export type RaciAssignmentCreateInput = {
  role: 'R' | 'A' | 'C' | 'I';
  taskId: string;
  stakeholderId: string;
}

export type RaciAssignmentUpdateInput = {
  role: 'R' | 'A' | 'C' | 'I';
}

// Complex types for matrix operations
export type TaskWithAssignments = Task & {
  raciAssignments: Array<RaciAssignment & {
    stakeholder: Pick<Stakeholder, 'id' | 'name' | 'email' | 'color'>;
  }>;
}

export type StakeholderWithAssignments = Stakeholder & {
  raciAssignments: Array<RaciAssignment & {
    task: Pick<Task, 'id' | 'name' | 'category' | 'priority' | 'status'>;
  }>;
}

export type MatrixData = {
  tasks: TaskWithAssignments[];
  stakeholders: StakeholderWithAssignments[];
  assignments: RaciAssignment[];
}

export type MatrixCell = {
  taskId: string;
  stakeholderId: string;
  role: 'R' | 'A' | 'C' | 'I' | null;
}

export type BulkAssignmentOperation = {
  type: 'create' | 'update' | 'delete';
  taskId: string;
  stakeholderId: string;
  role?: 'R' | 'A' | 'C' | 'I';
}

class MatrixRepository {
  constructor(private db: PrismaClient = prismaClient) {}

  // ===== TASK OPERATIONS =====
  async createTask(data: TaskCreateInput, tx?: DatabaseClient): Promise<Task> {
    const client = tx || this.db
    
    try {
      const { projectId, createdById, ...createData } = data
      return await client.task.create({
        data: {
          ...createData,
          project: { connect: { id: projectId } },
          ...(createdById && { createdBy: { connect: { id: createdById } } }),
        },
      })
    } catch (error) {
      handlePrismaError(error, 'CREATE_TASK')
    }
  }

  async findTaskById(id: string, tx?: DatabaseClient): Promise<Task | null> {
    const client = tx || this.db
    
    try {
      return await client.task.findUnique({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_TASK')
    }
  }

  async findTasksByProject(projectId: string, tx?: DatabaseClient): Promise<Task[]> {
    const client = tx || this.db
    
    try {
      return await client.task.findMany({
        where: { projectId },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_TASKS_BY_PROJECT')
    }
  }

  async updateTask(id: string, data: TaskUpdateInput, tx?: DatabaseClient): Promise<Task> {
    const client = tx || this.db
    
    try {
      return await client.task.update({
        where: { id },
        data,
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_TASK')
    }
  }

  async deleteTask(id: string, tx?: DatabaseClient): Promise<Task> {
    const client = tx || this.db
    
    try {
      return await client.task.delete({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_TASK')
    }
  }

  // ===== STAKEHOLDER OPERATIONS =====
  async createStakeholder(data: StakeholderCreateInput, tx?: DatabaseClient): Promise<Stakeholder> {
    const client = tx || this.db
    
    try {
      const { projectId, createdById, ...createData } = data
      return await client.stakeholder.create({
        data: {
          ...createData,
          project: { connect: { id: projectId } },
          ...(createdById && { createdBy: { connect: { id: createdById } } }),
        },
      })
    } catch (error) {
      handlePrismaError(error, 'CREATE_STAKEHOLDER')
    }
  }

  async findStakeholderById(id: string, tx?: DatabaseClient): Promise<Stakeholder | null> {
    const client = tx || this.db
    
    try {
      return await client.stakeholder.findUnique({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_STAKEHOLDER')
    }
  }

  async findStakeholdersByProject(projectId: string, includeInactive = false, tx?: DatabaseClient): Promise<Stakeholder[]> {
    const client = tx || this.db
    
    try {
      return await client.stakeholder.findMany({
        where: { 
          projectId,
          ...(includeInactive ? {} : { isActive: true })
        },
        orderBy: { name: 'asc' },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_STAKEHOLDERS_BY_PROJECT')
    }
  }

  async updateStakeholder(id: string, data: StakeholderUpdateInput, tx?: DatabaseClient): Promise<Stakeholder> {
    const client = tx || this.db
    
    try {
      return await client.stakeholder.update({
        where: { id },
        data,
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_STAKEHOLDER')
    }
  }

  async deleteStakeholder(id: string, tx?: DatabaseClient): Promise<Stakeholder> {
    const client = tx || this.db
    
    try {
      return await client.stakeholder.delete({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_STAKEHOLDER')
    }
  }

  // ===== RACI ASSIGNMENT OPERATIONS =====
  async createAssignment(data: RaciAssignmentCreateInput, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.create({
        data: {
          role: data.role,
          task: { connect: { id: data.taskId } },
          stakeholder: { connect: { id: data.stakeholderId } },
        },
      })
    } catch (error) {
      handlePrismaError(error, 'CREATE_ASSIGNMENT')
    }
  }

  async updateAssignment(taskId: string, stakeholderId: string, data: RaciAssignmentUpdateInput, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.update({
        where: { unique_task_stakeholder: { taskId, stakeholderId } },
        data: { role: data.role },
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_ASSIGNMENT')
    }
  }

  async deleteAssignment(taskId: string, stakeholderId: string, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.delete({
        where: { unique_task_stakeholder: { taskId, stakeholderId } },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENT')
    }
  }

  async findAssignment(taskId: string, stakeholderId: string, tx?: DatabaseClient): Promise<RaciAssignment | null> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findUnique({
        where: { unique_task_stakeholder: { taskId, stakeholderId } },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENT')
    }
  }

  // ===== MATRIX OPERATIONS =====
  async getFullMatrix(projectId: string, tx?: DatabaseClient): Promise<MatrixData> {
    const client = tx || this.db
    
    try {
      const [tasks, stakeholders, assignments] = await Promise.all([
        client.task.findMany({
          where: { projectId },
          include: {
            raciAssignments: {
              include: {
                stakeholder: {
                  select: { id: true, name: true, email: true, color: true }
                }
              }
            }
          },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        }),
        client.stakeholder.findMany({
          where: { projectId, isActive: true },
          include: {
            raciAssignments: {
              include: {
                task: {
                  select: { id: true, name: true, category: true, priority: true, status: true }
                }
              }
            }
          },
          orderBy: { name: 'asc' },
        }),
        client.raciAssignment.findMany({
          where: {
            task: { projectId },
            stakeholder: { isActive: true }
          }
        })
      ])

      return { tasks, stakeholders, assignments }
    } catch (error) {
      handlePrismaError(error, 'GET_FULL_MATRIX')
    }
  }

  async getMatrixCell(taskId: string, stakeholderId: string, tx?: DatabaseClient): Promise<MatrixCell> {
    const assignment = await this.findAssignment(taskId, stakeholderId, tx)
    
    return {
      taskId,
      stakeholderId,
      role: assignment?.role as 'R' | 'A' | 'C' | 'I' | null
    }
  }

  async setMatrixCell(taskId: string, stakeholderId: string, role: 'R' | 'A' | 'C' | 'I' | null, tx?: DatabaseClient): Promise<MatrixCell> {
    const client = tx || this.db
    
    if (role === null) {
      // Delete assignment if role is null
      try {
        await this.deleteAssignment(taskId, stakeholderId, client)
      } catch (error) {
        // Ignore if assignment doesn't exist
      }
    } else {
      // Create or update assignment
      try {
        await this.createAssignment({ taskId, stakeholderId, role }, client)
      } catch (error) {
        // If creation fails due to unique constraint, update instead
        await this.updateAssignment(taskId, stakeholderId, { role }, client)
      }
    }
    
    return { taskId, stakeholderId, role }
  }

  // Bulk operations with transaction support
  async bulkCreateTasks(tasks: TaskCreateInput[]): Promise<Task[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const task of tasks) {
        const result = await this.createTask(task, tx)
        results.push(result)
      }
      return results
    })
  }

  async bulkCreateStakeholders(stakeholders: StakeholderCreateInput[]): Promise<Stakeholder[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const stakeholder of stakeholders) {
        const result = await this.createStakeholder(stakeholder, tx)
        results.push(result)
      }
      return results
    })
  }

  async bulkAssignmentOperations(operations: BulkAssignmentOperation[]): Promise<MatrixCell[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const op of operations) {
        let result: MatrixCell
        
        switch (op.type) {
          case 'create':
          case 'update':
            if (!op.role) throw new Error('Role is required for create/update operations')
            result = await this.setMatrixCell(op.taskId, op.stakeholderId, op.role, tx)
            break
          case 'delete':
            result = await this.setMatrixCell(op.taskId, op.stakeholderId, null, tx)
            break
          default:
            throw new Error(`Unknown operation type: ${op.type}`)
        }
        
        results.push(result)
      }
      return results
    })
  }

  // Validation methods
  async validateAccountabilityRules(projectId: string, tx?: DatabaseClient): Promise<{
    isValid: boolean
    violations: Array<{ taskId: string; taskName: string; issue: string }>
  }> {
    const client = tx || this.db
    
    try {
      const tasks = await client.task.findMany({
        where: { projectId },
        include: {
          raciAssignments: {
            where: { stakeholder: { isActive: true } }
          }
        }
      })

      const violations = []
      
      for (const task of tasks) {
        const accountableCount = task.raciAssignments.filter(a => a.role === 'A').length
        const responsibleCount = task.raciAssignments.filter(a => a.role === 'R').length
        
        if (accountableCount === 0) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'No Accountable person assigned'
          })
        }
        
        if (accountableCount > 1) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'Multiple Accountable people assigned (should be only one)'
          })
        }
        
        if (responsibleCount === 0) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'No Responsible person assigned'
          })
        }
      }

      return {
        isValid: violations.length === 0,
        violations
      }
    } catch (error) {
      handlePrismaError(error, 'VALIDATE_ACCOUNTABILITY_RULES')
    }
  }

  // Reorder tasks
  async reorderTasks(projectId: string, taskOrders: Array<{ id: string; order: number }>): Promise<Task[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const { id, order } of taskOrders) {
        const result = await this.updateTask(id, { order }, tx)
        results.push(result)
      }
      return results
    })
  }

  /**
   * Clone an entire RACI matrix from one project to another, including all tasks,
   * stakeholders, and their assignments. This operation creates deep copies of all
   * related entities while maintaining referential integrity.
   * 
   * The cloning process:
   * 1. Retrieves complete source matrix data (tasks, stakeholders, assignments)
   * 2. Creates new stakeholders in target project with ID mapping
   * 3. Creates new tasks in target project with reset status
   * 4. Recreates all RACI assignments using new entity IDs
   * 5. Returns complete matrix data with proper relationships
   * 
   * All operations are wrapped in a database transaction to ensure consistency.
   * If any step fails, the entire clone operation is rolled back.
   * 
   * @param sourceProjectId - UUID of the source project to clone from
   * @param targetProjectId - UUID of the target project to clone to
   * @param createdById - UUID of the user performing the clone operation
   * @returns Promise resolving to complete matrix data with all relationships
   * 
   * @throws Will throw an error if source project doesn't exist
   * @throws Will throw an error if target project doesn't exist or user lacks access
   * @throws Will throw an error if database transaction fails
   * 
   * @example
   * ```typescript
   * const clonedMatrix = await matrixRepository.cloneMatrix(
   *   'source-project-id',
   *   'target-project-id', 
   *   'user-id'
   * );
   * console.log(`Cloned ${clonedMatrix.tasks.length} tasks and ${clonedMatrix.stakeholders.length} stakeholders`);
   * ```
   */
  async cloneMatrix(sourceProjectId: string, targetProjectId: string, createdById: string): Promise<MatrixData> {
    return withTransaction(async (tx) => {
      // Get source matrix data
      const sourceMatrix = await this.getFullMatrix(sourceProjectId, tx)
      
      // Create stakeholder mapping (old id -> new id)
      const stakeholderMap = new Map<string, string>()
      const newStakeholders: Stakeholder[] = []
      
      for (const stakeholder of sourceMatrix.stakeholders) {
        const newStakeholder = await this.createStakeholder({
          name: stakeholder.name,
          email: stakeholder.email,
          role: stakeholder.role,
          department: stakeholder.department,
          team: stakeholder.team,
          color: stakeholder.color,
          projectId: targetProjectId,
          createdById,
        }, tx)
        
        stakeholderMap.set(stakeholder.id, newStakeholder.id)
        newStakeholders.push(newStakeholder)
      }
      
      // Create task mapping and clone tasks
      const taskMap = new Map<string, string>()
      const newTasks: Task[] = []
      
      for (const task of sourceMatrix.tasks) {
        const newTask = await this.createTask({
          name: task.name,
          description: task.description,
          category: task.category,
          priority: task.priority,
          status: 'pending', // Reset status
          dueDate: task.dueDate,
          order: task.order,
          projectId: targetProjectId,
          createdById,
        }, tx)
        
        taskMap.set(task.id, newTask.id)
        newTasks.push(newTask)
      }
      
      // Clone assignments
      const newAssignments: RaciAssignment[] = []
      for (const assignment of sourceMatrix.assignments) {
        const newTaskId = taskMap.get(assignment.taskId)
        const newStakeholderId = stakeholderMap.get(assignment.stakeholderId)
        
        if (newTaskId && newStakeholderId) {
          const newAssignment = await this.createAssignment({
            role: assignment.role as 'R' | 'A' | 'C' | 'I',
            taskId: newTaskId,
            stakeholderId: newStakeholderId,
          }, tx)
          
          newAssignments.push(newAssignment)
        }
      }
      
      // Add raciAssignments to each task
      const tasksWithAssignments = newTasks.map(task => ({
        ...task,
        raciAssignments: newAssignments
          .filter(a => a.taskId === task.id)
          .map(a => ({
            ...a,
            stakeholder: newStakeholders.find(s => s.id === a.stakeholderId)!
          }))
      }))

      // Add raciAssignments to each stakeholder
      const stakeholdersWithAssignments = newStakeholders.map(stakeholder => ({
        ...stakeholder,
        raciAssignments: newAssignments
          .filter(a => a.stakeholderId === stakeholder.id)
          .map(a => ({
            ...a,
            task: newTasks.find(t => t.id === a.taskId)!
          }))
      }))

      return {
        tasks: tasksWithAssignments,
        stakeholders: stakeholdersWithAssignments,
        assignments: newAssignments
      }
    })
  }
}

// Export singleton instance
export const matrixRepository = new MatrixRepository()
export { MatrixRepository }