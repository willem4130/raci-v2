import type { RaciAssignment, PrismaClient, Prisma } from '@prisma/client'
import { prismaClient, handlePrismaError, NotFoundError, withTransaction, TransactionClient } from '../client'
import type { BaseRepository, QueryOptions, PaginatedResponse } from './base.repository'

// Type for database operations
type DatabaseClient = PrismaClient | TransactionClient

// Type definitions for Assignment operations
export type AssignmentCreateInput = {
  role: 'R' | 'A' | 'C' | 'I'
  taskId: string
  stakeholderId: string
  matrixId?: string
  // Note: notes and confidence fields don't exist in current schema
  // notes?: string | null
  // confidence?: number
}

export type AssignmentUpdateInput = {
  role: 'R' | 'A' | 'C' | 'I'
}

export type AssignmentWhereInput = {
  taskId?: string
  stakeholderId?: string
  role?: 'R' | 'A' | 'C' | 'I'
  projectId?: string // For filtering by project through relations
}

export type AssignmentWithDetails = RaciAssignment & {
  task: {
    id: string
    name: string
    description: string | null
    category: string | null
    priority: string
    status: string
    dueDate: Date | null
    projectId: string
  }
  stakeholder: {
    id: string
    name: string
    email: string | null
    role: string | null
    department: string | null
    team: string | null
    color: string | null
    projectId: string
  }
}

// Analytics and reporting types
export type RoleDistribution = {
  role: 'R' | 'A' | 'C' | 'I'
  count: number
  percentage: number
}

export type StakeholderWorkload = {
  stakeholderId: string
  stakeholderName: string
  department: string | null
  team: string | null
  totalAssignments: number
  roleDistribution: RoleDistribution[]
  tasksOverdue: number
  tasksInProgress: number
  tasksPending: number
}

export type TaskComplexity = {
  taskId: string
  taskName: string
  category: string | null
  priority: string
  totalStakeholders: number
  roleDistribution: RoleDistribution[]
  isOverAssigned: boolean // More than recommended number of people
  hasAccountabilityGap: boolean // No 'A' or multiple 'A'
}

export type ProjectRaciSummary = {
  projectId: string
  totalTasks: number
  totalStakeholders: number
  totalAssignments: number
  completionRate: number
  roleDistribution: RoleDistribution[]
  stakeholderWorkloads: StakeholderWorkload[]
  taskComplexities: TaskComplexity[]
  accountabilityViolations: Array<{
    taskId: string
    taskName: string
    issue: 'NO_ACCOUNTABLE' | 'MULTIPLE_ACCOUNTABLE' | 'NO_RESPONSIBLE'
  }>
}

export type AssignmentHistory = {
  assignmentId: string
  taskId: string
  stakeholderId: string
  oldRole: 'R' | 'A' | 'C' | 'I' | null
  newRole: 'R' | 'A' | 'C' | 'I' | null
  changedAt: Date
  changedBy: string | null
}

class AssignmentRepository implements BaseRepository<RaciAssignment, AssignmentCreateInput, AssignmentUpdateInput, AssignmentWhereInput> {
  constructor(private db: PrismaClient = prismaClient) {}

  async create(data: AssignmentCreateInput, tx?: DatabaseClient): Promise<RaciAssignment> {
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
      console.error('Assignment create error:', error);
      handlePrismaError(error, 'CREATE_ASSIGNMENT')
    }
  }

  async upsert(data: AssignmentCreateInput, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      // First, try to find existing assignment for this task-stakeholder combination
      const existingAssignment = await client.raciAssignment.findFirst({
        where: {
          taskId: data.taskId,
          stakeholderId: data.stakeholderId,
        }
      })

      if (existingAssignment) {
        // Update existing assignment with new role
        return await client.raciAssignment.update({
          where: { id: existingAssignment.id },
          data: { role: data.role },
        })
      } else {
        // Create new assignment
        return await client.raciAssignment.create({
          data: {
            role: data.role,
            task: { connect: { id: data.taskId } },
            stakeholder: { connect: { id: data.stakeholderId } },
          },
        })
      }
    } catch (error) {
      console.error('Assignment upsert error:', error);
      handlePrismaError(error, 'UPSERT_ASSIGNMENT')
    }
  }

  async findById(id: string, tx?: DatabaseClient): Promise<RaciAssignment | null> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findUnique({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENT')
    }
  }

  async findByTaskAndStakeholder(taskId: string, stakeholderId: string, tx?: DatabaseClient): Promise<RaciAssignment[]> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findMany({
        where: { taskId, stakeholderId },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENT_BY_TASK_STAKEHOLDER')
    }
  }

  async findByTaskStakeholderAndRole(taskId: string, stakeholderId: string, role: 'R' | 'A' | 'C' | 'I', tx?: DatabaseClient): Promise<RaciAssignment | null> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findUnique({
        where: { unique_task_stakeholder_role: { taskId, stakeholderId, role } },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENT_BY_TASK_STAKEHOLDER_ROLE')
    }
  }

  async findMany(where: AssignmentWhereInput = {}, tx?: DatabaseClient): Promise<RaciAssignment[]> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findMany({
        where: this.buildWhereClause(where),
        orderBy: { createdAt: 'desc' },
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENTS')
    }
  }

  async findManyWithDetails(where: AssignmentWhereInput = {}, tx?: DatabaseClient): Promise<AssignmentWithDetails[]> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.findMany({
        where: this.buildWhereClause(where),
        include: {
          task: {
            select: {
              id: true,
              name: true,
              description: true,
              category: true,
              priority: true,
              status: true,
              dueDate: true,
              projectId: true,
            }
          },
          stakeholder: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              department: true,
              team: true,
              color: true,
              projectId: true,
            }
          }
        },
        orderBy: { createdAt: 'desc' },
      }) as AssignmentWithDetails[]
    } catch (error) {
      handlePrismaError(error, 'FIND_ASSIGNMENTS_WITH_DETAILS')
    }
  }

  async update(id: string, data: AssignmentUpdateInput, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.update({
        where: { id },
        data: { role: data.role },
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_ASSIGNMENT')
    }
  }

  async updateByTaskAndStakeholder(
    taskId: string, 
    stakeholderId: string, 
    data: AssignmentUpdateInput, 
    tx?: DatabaseClient
  ): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      // This method is deprecated - use updateByTaskStakeholderAndRole instead
      throw new Error('updateByTaskAndStakeholder is deprecated. Use updateByTaskStakeholderAndRole instead.')
    } catch (error) {
      handlePrismaError(error, 'UPDATE_ASSIGNMENT_BY_TASK_STAKEHOLDER')
    }
  }

  async updateByTaskStakeholderAndRole(
    taskId: string, 
    stakeholderId: string,
    oldRole: 'R' | 'A' | 'C' | 'I',
    data: AssignmentUpdateInput, 
    tx?: DatabaseClient
  ): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.update({
        where: { unique_task_stakeholder_role: { taskId, stakeholderId, role: oldRole } },
        data: { role: data.role },
      })
    } catch (error) {
      handlePrismaError(error, 'UPDATE_ASSIGNMENT_BY_TASK_STAKEHOLDER_ROLE')
    }
  }

  async delete(id: string, tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.delete({
        where: { id },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENT')
    }
  }

  async deleteByTaskAndStakeholder(taskId: string, stakeholderId: string, tx?: DatabaseClient): Promise<{ count: number }> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.deleteMany({
        where: { taskId, stakeholderId },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENT_BY_TASK_STAKEHOLDER')
    }
  }

  async deleteByTaskStakeholderAndRole(taskId: string, stakeholderId: string, role: 'R' | 'A' | 'C' | 'I', tx?: DatabaseClient): Promise<RaciAssignment> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.delete({
        where: { unique_task_stakeholder_role: { taskId, stakeholderId, role } },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENT_BY_TASK_STAKEHOLDER_ROLE')
    }
  }

  async count(where: AssignmentWhereInput = {}, tx?: DatabaseClient): Promise<number> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.count({
        where: this.buildWhereClause(where),
      })
    } catch (error) {
      handlePrismaError(error, 'COUNT_ASSIGNMENTS')
    }
  }

  // ===== BULK OPERATIONS =====
  async createMany(assignments: AssignmentCreateInput[]): Promise<RaciAssignment[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const assignment of assignments) {
        const result = await this.create(assignment, tx)
        results.push(result)
      }
      return results
    })
  }

  async updateMany(updates: Array<{ taskId: string; stakeholderId: string; data: AssignmentUpdateInput }>): Promise<RaciAssignment[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const { taskId, stakeholderId, data } of updates) {
        const result = await this.updateByTaskAndStakeholder(taskId, stakeholderId, data, tx)
        results.push(result)
      }
      return results
    })
  }

  async deleteMany(criteria: Array<{ taskId: string; stakeholderId: string }>): Promise<RaciAssignment[]> {
    return withTransaction(async (tx) => {
      const results = []
      for (const { taskId, stakeholderId } of criteria) {
        const result = await this.deleteByTaskAndStakeholder(taskId, stakeholderId, tx)
        results.push(result)
      }
      return results
    })
  }

  async deleteManyByTask(taskId: string, tx?: DatabaseClient): Promise<{ count: number }> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.deleteMany({
        where: { taskId },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENTS_BY_TASK')
    }
  }

  async deleteManyByStakeholder(stakeholderId: string, tx?: DatabaseClient): Promise<{ count: number }> {
    const client = tx || this.db
    
    try {
      return await client.raciAssignment.deleteMany({
        where: { stakeholderId },
      })
    } catch (error) {
      handlePrismaError(error, 'DELETE_ASSIGNMENTS_BY_STAKEHOLDER')
    }
  }

  // ===== ANALYTICS AND REPORTING =====
  async getProjectSummary(projectId: string, tx?: DatabaseClient): Promise<ProjectRaciSummary> {
    const client = tx || this.db
    
    try {
      const [tasks, stakeholders, assignments] = await Promise.all([
        client.task.findMany({
          where: { projectId },
          include: { raciAssignments: { include: { stakeholder: true } } }
        }),
        client.stakeholder.findMany({
          where: { projectId, isActive: true },
          include: { 
            raciAssignments: { 
              include: { task: true },
              where: { task: { projectId } }
            }
          }
        }),
        client.raciAssignment.findMany({
          where: { 
            task: { projectId },
            stakeholder: { isActive: true }
          }
        })
      ])

      const totalTasks = tasks.length
      const totalStakeholders = stakeholders.length
      const totalAssignments = assignments.length
      const completedTasks = tasks.filter(t => t.status === 'completed').length
      const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0

      // Calculate role distribution
      const roleDistribution = this.calculateRoleDistribution(assignments)

      // Calculate stakeholder workloads
      const stakeholderWorkloads = stakeholders.map(stakeholder => {
        const stakeholderAssignments = stakeholder.raciAssignments
        const taskStatuses = stakeholderAssignments.map(a => a.task.status)
        
        return {
          stakeholderId: stakeholder.id,
          stakeholderName: stakeholder.name,
          department: stakeholder.department,
          team: stakeholder.team,
          totalAssignments: stakeholderAssignments.length,
          roleDistribution: this.calculateRoleDistribution(stakeholderAssignments),
          tasksOverdue: taskStatuses.filter(s => s === 'overdue').length,
          tasksInProgress: taskStatuses.filter(s => s === 'in_progress').length,
          tasksPending: taskStatuses.filter(s => s === 'pending').length,
        }
      })

      // Calculate task complexities
      const taskComplexities = tasks.map(task => {
        const taskAssignments = task.raciAssignments.filter(a => a.stakeholder.isActive)
        const accountableCount = taskAssignments.filter(a => a.role === 'A').length
        
        return {
          taskId: task.id,
          taskName: task.name,
          category: task.category,
          priority: task.priority,
          totalStakeholders: taskAssignments.length,
          roleDistribution: this.calculateRoleDistribution(taskAssignments),
          isOverAssigned: taskAssignments.length > 8, // Arbitrary threshold
          hasAccountabilityGap: accountableCount !== 1,
        }
      })

      // Find accountability violations
      const accountabilityViolations = tasks.flatMap(task => {
        const taskAssignments = task.raciAssignments.filter(a => a.stakeholder.isActive)
        const accountableCount = taskAssignments.filter(a => a.role === 'A').length
        const responsibleCount = taskAssignments.filter(a => a.role === 'R').length
        
        const violations = []
        
        if (accountableCount === 0) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'NO_ACCOUNTABLE' as const
          })
        }
        
        if (accountableCount > 1) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'MULTIPLE_ACCOUNTABLE' as const
          })
        }
        
        if (responsibleCount === 0) {
          violations.push({
            taskId: task.id,
            taskName: task.name,
            issue: 'NO_RESPONSIBLE' as const
          })
        }
        
        return violations
      })

      return {
        projectId,
        totalTasks,
        totalStakeholders,
        totalAssignments,
        completionRate,
        roleDistribution,
        stakeholderWorkloads,
        taskComplexities,
        accountabilityViolations,
      }
    } catch (error) {
      handlePrismaError(error, 'GET_PROJECT_SUMMARY')
    }
  }

  async getStakeholderWorkload(stakeholderId: string, tx?: DatabaseClient): Promise<StakeholderWorkload | null> {
    const client = tx || this.db
    
    try {
      const stakeholder = await client.stakeholder.findUnique({
        where: { id: stakeholderId },
        include: {
          raciAssignments: {
            include: { task: true }
          }
        }
      })

      if (!stakeholder) {
        return null
      }

      const assignments = stakeholder.raciAssignments
      const taskStatuses = assignments.map(a => a.task.status)

      return {
        stakeholderId: stakeholder.id,
        stakeholderName: stakeholder.name,
        department: stakeholder.department,
        team: stakeholder.team,
        totalAssignments: assignments.length,
        roleDistribution: this.calculateRoleDistribution(assignments),
        tasksOverdue: taskStatuses.filter(s => s === 'overdue').length,
        tasksInProgress: taskStatuses.filter(s => s === 'in_progress').length,
        tasksPending: taskStatuses.filter(s => s === 'pending').length,
      }
    } catch (error) {
      handlePrismaError(error, 'GET_STAKEHOLDER_WORKLOAD')
    }
  }

  async getTaskComplexity(taskId: string, tx?: DatabaseClient): Promise<TaskComplexity | null> {
    const client = tx || this.db
    
    try {
      const task = await client.task.findUnique({
        where: { id: taskId },
        include: {
          raciAssignments: {
            include: { stakeholder: true },
            where: { stakeholder: { isActive: true } }
          }
        }
      })

      if (!task) {
        return null
      }

      const assignments = task.raciAssignments
      const accountableCount = assignments.filter(a => a.role === 'A').length

      return {
        taskId: task.id,
        taskName: task.name,
        category: task.category,
        priority: task.priority,
        totalStakeholders: assignments.length,
        roleDistribution: this.calculateRoleDistribution(assignments),
        isOverAssigned: assignments.length > 8,
        hasAccountabilityGap: accountableCount !== 1,
      }
    } catch (error) {
      handlePrismaError(error, 'GET_TASK_COMPLEXITY')
    }
  }

  // ===== UTILITY METHODS =====
  private calculateRoleDistribution(assignments: Array<{ role: string }>): RoleDistribution[] {
    const roleCounts = { R: 0, A: 0, C: 0, I: 0 }
    
    assignments.forEach(assignment => {
      if (assignment.role in roleCounts) {
        roleCounts[assignment.role as keyof typeof roleCounts]++
      }
    })

    const total = assignments.length
    
    return Object.entries(roleCounts).map(([role, count]) => ({
      role: role as 'R' | 'A' | 'C' | 'I',
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    }))
  }

  private buildWhereClause(where: AssignmentWhereInput): Prisma.RaciAssignmentWhereInput {
    const whereClause: Prisma.RaciAssignmentWhereInput = {}
    
    if (where.taskId) {
      whereClause.taskId = where.taskId
    }
    
    if (where.stakeholderId) {
      whereClause.stakeholderId = where.stakeholderId
    }
    
    if (where.role) {
      whereClause.role = where.role
    }
    
    if (where.projectId) {
      whereClause.task = { projectId: where.projectId }
    }
    
    return whereClause
  }

  // Advanced queries for specific use cases
  async findUnassignedTasks(projectId: string, tx?: DatabaseClient): Promise<Array<{ id: string; name: string; category: string | null }>> {
    const client = tx || this.db
    
    try {
      return await client.task.findMany({
        where: {
          projectId,
          raciAssignments: { none: {} }
        },
        select: { id: true, name: true, category: true }
      })
    } catch (error) {
      handlePrismaError(error, 'FIND_UNASSIGNED_TASKS')
    }
  }

  async findOverloadedStakeholders(
    projectId: string, 
    threshold = 10, 
    tx?: DatabaseClient
  ): Promise<Array<{ id: string; name: string; assignmentCount: number }>> {
    const client = tx || this.db
    
    try {
      const result = await client.stakeholder.findMany({
        where: { 
          projectId,
          isActive: true,
          raciAssignments: { some: {} }
        },
        select: {
          id: true,
          name: true,
          _count: { select: { raciAssignments: true } }
        }
      })

      return result
        .filter(s => s._count.raciAssignments > threshold)
        .map(s => ({
          id: s.id,
          name: s.name,
          assignmentCount: s._count.raciAssignments
        }))
    } catch (error) {
      handlePrismaError(error, 'FIND_OVERLOADED_STAKEHOLDERS')
    }
  }
}

// Export singleton instance
export const assignmentRepository = new AssignmentRepository()
export { AssignmentRepository }