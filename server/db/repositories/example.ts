/**
 * Example usage of the RACI repository pattern
 * This file demonstrates how to use the repositories for common operations
 */

import { 
  projectRepository, 
  matrixRepository, 
  assignmentRepository,
  withTransaction 
} from './index'

// Example: Create a complete RACI matrix
export async function createCompleteRaciMatrix() {
  return withTransaction(async (tx) => {
    // 1. Create a project
    const project = await projectRepository.create({
      name: 'Website Redesign Project',
      description: 'Complete redesign of company website',
      status: 'active',
      organizationId: 'org_123', // Would come from context
      createdById: 'user_123'    // Would come from auth
    }, tx)

    // 2. Create stakeholders
    const stakeholders = await matrixRepository.bulkCreateStakeholders([
      {
        name: 'John Smith',
        email: 'john@company.com',
        role: 'Project Manager',
        department: 'IT',
        team: 'Web Development',
        color: '#3b82f6',
        projectId: project.id,
        createdById: 'user_123'
      },
      {
        name: 'Sarah Johnson',
        email: 'sarah@company.com',
        role: 'UX Designer',
        department: 'Design',
        team: 'User Experience',
        color: '#10b981',
        projectId: project.id,
        createdById: 'user_123'
      },
      {
        name: 'Mike Brown',
        email: 'mike@company.com',
        role: 'Developer',
        department: 'IT',
        team: 'Web Development',
        color: '#f59e0b',
        projectId: project.id,
        createdById: 'user_123'
      }
    ])

    // 3. Create tasks
    const tasks = await matrixRepository.bulkCreateTasks([
      {
        name: 'Requirements Gathering',
        description: 'Collect and document all project requirements',
        category: 'Planning',
        priority: 'high',
        order: 1,
        projectId: project.id,
        createdById: 'user_123'
      },
      {
        name: 'UI/UX Design',
        description: 'Create wireframes and visual designs',
        category: 'Design',
        priority: 'high',
        order: 2,
        projectId: project.id,
        createdById: 'user_123'
      },
      {
        name: 'Frontend Development',
        description: 'Implement the user interface',
        category: 'Development',
        priority: 'medium',
        order: 3,
        projectId: project.id,
        createdById: 'user_123'
      }
    ])

    // 4. Create RACI assignments
    if (tasks.length < 3 || stakeholders.length < 3) {
      throw new Error('Insufficient tasks or stakeholders created for example');
    }
    
    const assignments = await assignmentRepository.createMany([
      // Requirements Gathering
      { role: 'A', taskId: tasks[0]!.id, stakeholderId: stakeholders[0]!.id }, // PM Accountable
      { role: 'R', taskId: tasks[0]!.id, stakeholderId: stakeholders[1]!.id }, // UX Responsible
      { role: 'C', taskId: tasks[0]!.id, stakeholderId: stakeholders[2]!.id }, // Dev Consulted
      
      // UI/UX Design
      { role: 'A', taskId: tasks[1]!.id, stakeholderId: stakeholders[1]!.id }, // UX Accountable
      { role: 'R', taskId: tasks[1]!.id, stakeholderId: stakeholders[1]!.id }, // UX Responsible
      { role: 'C', taskId: tasks[1]!.id, stakeholderId: stakeholders[0]!.id }, // PM Consulted
      { role: 'I', taskId: tasks[1]!.id, stakeholderId: stakeholders[2]!.id }, // Dev Informed
      
      // Frontend Development
      { role: 'A', taskId: tasks[2]!.id, stakeholderId: stakeholders[0]!.id }, // PM Accountable
      { role: 'R', taskId: tasks[2]!.id, stakeholderId: stakeholders[2]!.id }, // Dev Responsible
      { role: 'C', taskId: tasks[2]!.id, stakeholderId: stakeholders[1]!.id }, // UX Consulted
    ])

    return {
      project,
      stakeholders,
      tasks,
      assignments
    }
  })
}

// Example: Get project analytics
export async function getProjectAnalytics(projectId: string) {
  // Get comprehensive project summary
  const summary = await assignmentRepository.getProjectSummary(projectId)
  
  // Get validation results
  const validation = await matrixRepository.validateAccountabilityRules(projectId)
  
  // Get unassigned tasks
  const unassignedTasks = await assignmentRepository.findUnassignedTasks(projectId)
  
  // Get overloaded stakeholders
  const overloadedStakeholders = await assignmentRepository.findOverloadedStakeholders(projectId, 8)
  
  return {
    summary,
    validation,
    unassignedTasks,
    overloadedStakeholders
  }
}

// Example: Bulk update assignments
export async function updateAssignments(
  projectId: string,
  updates: Array<{
    taskId: string
    stakeholderId: string
    newRole: 'R' | 'A' | 'C' | 'I' | null
  }>
) {
  return withTransaction(async (tx) => {
    const results = []
    
    for (const update of updates) {
      const result = await matrixRepository.setMatrixCell(
        update.taskId,
        update.stakeholderId,
        update.newRole,
        tx
      )
      results.push(result)
    }
    
    // Validate after updates
    const validation = await matrixRepository.validateAccountabilityRules(projectId, tx)
    
    return {
      updates: results,
      validation
    }
  })
}

// Example: Clone project matrix
export async function cloneProjectMatrix(
  sourceProjectId: string,
  targetProjectName: string,
  organizationId: string,
  createdById: string
) {
  return withTransaction(async (tx) => {
    // Create target project
    const targetProject = await projectRepository.create({
      name: targetProjectName,
      description: `Cloned from project ${sourceProjectId}`,
      status: 'active',
      organizationId,
      createdById
    }, tx)
    
    // Clone the matrix
    const clonedMatrix = await matrixRepository.cloneMatrix(
      sourceProjectId,
      targetProject.id,
      createdById
    )
    
    return {
      project: targetProject,
      matrix: clonedMatrix
    }
  })
}

// Example: Get stakeholder workload across all projects
export async function getStakeholderWorkloads(organizationId: string) {
  const projects = await projectRepository.findMany({ organizationId })
  
  const workloads = await Promise.all(
    projects.map(async (project) => {
      const stakeholders = await matrixRepository.findStakeholdersByProject(project.id)
      
      const stakeholderWorkloads = await Promise.all(
        stakeholders.map(async (stakeholder) => {
          const workload = await assignmentRepository.getStakeholderWorkload(stakeholder.id)
          return workload
        })
      )
      
      return {
        project: {
          id: project.id,
          name: project.name
        },
        stakeholders: stakeholderWorkloads.filter(Boolean)
      }
    })
  )
  
  return workloads
}

// Example error handling patterns
export async function safeMatrixOperation<T>(
  operation: () => Promise<T>
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const data = await operation()
    return { success: true, data }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'Unknown error occurred' }
  }
}

// Usage example with error handling
export async function createProjectSafely(projectData: {
  name: string
  description?: string
  organizationId: string
  createdById: string
}) {
  return safeMatrixOperation(() => 
    projectRepository.create(projectData)
  )
}