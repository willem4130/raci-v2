# RACI Repository Pattern Implementation

## Overview

This implementation provides a complete repository pattern for managing RACI matrix data with full TypeScript support, transaction safety, and comprehensive error handling.

## Architecture

### Core Files

- **`client.ts`** - Database client setup with error handling and transaction support
- **`base.repository.ts`** - Base interfaces and common types
- **`project.repository.ts`** - Project CRUD operations and project-level queries
- **`matrix.repository.ts`** - Tasks, stakeholders, and matrix operations
- **`assignment.repository.ts`** - RACI assignments with analytics and reporting
- **`index.ts`** - Unified exports and convenience imports
- **`example.ts`** - Usage examples and patterns

### Key Features

1. **Type Safety**: Full TypeScript support with proper Prisma integration
2. **Transaction Support**: All operations can be wrapped in transactions using `withTransaction()`
3. **Error Handling**: Custom error classes (`DatabaseError`, `NotFoundError`, `ConflictError`)
4. **Bulk Operations**: Efficient batch operations for multiple records
5. **Analytics**: Built-in reporting and analysis capabilities
6. **Validation**: RACI rule validation (Accountable/Responsible checks)

## Repository Breakdown

### ProjectRepository

**CRUD Operations:**
- `create()` - Create new project
- `findById()` / `findByIdWithRelations()` - Get project with optional relations
- `findMany()` / `findManyWithOptions()` - List projects with filtering/pagination
- `update()` - Update project data
- `delete()` - Remove project
- `archive()` - Soft delete (set status to archived)

**Bulk Operations:**
- `createMany()` - Create multiple projects
- `updateMany()` - Update multiple projects
- `deleteMany()` - Delete multiple projects
- `archiveMany()` - Archive multiple projects

**Specialized Queries:**
- `findByOrganization()` - Get projects for an organization
- `findByCreator()` - Get projects created by a user
- `count()` - Count projects with filters

### MatrixRepository

**Task Management:**
- `createTask()` / `updateTask()` / `deleteTask()`
- `findTaskById()` / `findTasksByProject()`
- `bulkCreateTasks()` / `reorderTasks()`

**Stakeholder Management:**
- `createStakeholder()` / `updateStakeholder()` / `deleteStakeholder()`
- `findStakeholderById()` / `findStakeholdersByProject()`
- `bulkCreateStakeholders()`

**Assignment Management:**
- `createAssignment()` / `updateAssignment()` / `deleteAssignment()`
- `findAssignment()`

**Matrix Operations:**
- `getFullMatrix()` - Get complete matrix data
- `getMatrixCell()` / `setMatrixCell()` - Individual cell operations
- `bulkAssignmentOperations()` - Batch assignment changes

**Advanced Features:**
- `validateAccountabilityRules()` - Check RACI compliance
- `cloneMatrix()` - Copy matrix to another project

### AssignmentRepository

**Core CRUD:**
- `create()` / `update()` / `delete()`
- `findById()` / `findByTaskAndStakeholder()`
- `findMany()` / `findManyWithDetails()`
- `count()`

**Bulk Operations:**
- `createMany()` / `updateMany()` / `deleteMany()`
- `deleteManyByTask()` / `deleteManyByStakeholder()`

**Analytics & Reporting:**
- `getProjectSummary()` - Comprehensive project analytics
- `getStakeholderWorkload()` - Individual workload analysis
- `getTaskComplexity()` - Task assignment complexity
- `findUnassignedTasks()` - Tasks without assignments
- `findOverloadedStakeholders()` - Stakeholders with too many assignments

## Usage Examples

### Basic Usage

```typescript
import { projectRepository, matrixRepository, assignmentRepository } from './repositories'

// Create a project
const project = await projectRepository.create({
  name: 'New Project',
  organizationId: 'org_123',
  createdById: 'user_123'
})

// Add stakeholders
const stakeholder = await matrixRepository.createStakeholder({
  name: 'John Doe',
  email: 'john@company.com',
  projectId: project.id
})

// Add tasks
const task = await matrixRepository.createTask({
  name: 'Design Phase',
  projectId: project.id
})

// Create assignment
await assignmentRepository.create({
  role: 'A', // Accountable
  taskId: task.id,
  stakeholderId: stakeholder.id
})
```

### Transaction Usage

```typescript
import { withTransaction } from './repositories'

const result = await withTransaction(async (tx) => {
  const project = await projectRepository.create(projectData, tx)
  const stakeholders = await matrixRepository.bulkCreateStakeholders(stakeholderData, tx)
  const tasks = await matrixRepository.bulkCreateTasks(taskData, tx)
  
  // All operations succeed or all fail together
  return { project, stakeholders, tasks }
})
```

### Analytics

```typescript
// Get project analytics
const summary = await assignmentRepository.getProjectSummary('project_123')
console.log(`Project has ${summary.totalTasks} tasks and ${summary.totalStakeholders} stakeholders`)
console.log(`Completion rate: ${summary.completionRate}%`)

// Validate RACI rules
const validation = await matrixRepository.validateAccountabilityRules('project_123')
if (!validation.isValid) {
  console.log('RACI violations:', validation.violations)
}
```

## Error Handling

The repositories use custom error classes for better error handling:

- **`DatabaseError`** - General database operation errors
- **`NotFoundError`** - Record not found errors
- **`ConflictError`** - Unique constraint violations

```typescript
try {
  const project = await projectRepository.findById('invalid_id')
} catch (error) {
  if (error instanceof NotFoundError) {
    console.log('Project not found')
  } else if (error instanceof DatabaseError) {
    console.log('Database error:', error.message)
  }
}
```

## Transaction Support

All repository methods accept an optional transaction client parameter. Use `withTransaction()` for atomic operations:

```typescript
await withTransaction(async (tx) => {
  // All operations use the same transaction
  await projectRepository.create(data, tx)
  await matrixRepository.createTask(taskData, tx)
  // If any operation fails, all are rolled back
})
```

## Performance Considerations

1. **Pagination**: Use `findManyWithOptions()` with pagination for large datasets
2. **Selective Loading**: Use `include` parameters to load only needed relations
3. **Bulk Operations**: Use bulk methods for multiple operations
4. **Indexes**: The schema includes proper indexes for common queries

## Type Safety

All operations are fully typed with TypeScript:

- Input types prevent invalid data
- Return types are strictly typed
- Transaction parameters are properly typed
- Error types provide specific error information

This ensures compile-time safety and excellent IDE support.