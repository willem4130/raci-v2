# Role and Department Management API Implementation

## Overview

This document outlines the comprehensive backend API system for role and department management in the RACI Matrix Pro application. The implementation provides both master (organization-wide) and project-specific role/department management with full CRUD operations, validation, and integration with the existing stakeholder system.

## Architecture

The system consists of four main components:

1. **Master Roles** - Organization-wide role definitions
2. **Master Departments** - Organization-wide department definitions  
3. **Project Roles** - Project-specific roles (can be linked to master roles)
4. **Project Departments** - Project-specific departments (can be linked to master departments)

## Database Schema Changes

### New Models Added

#### MasterRole
- Organization-wide role definitions
- Fields: name, description, color, isDefault, isActive
- Relations: Links to ProjectRole, used by Stakeholder

#### MasterDepartment  
- Organization-wide department definitions
- Fields: name, description, color, isDefault, isActive
- Relations: Links to ProjectDepartment, used by Stakeholder

#### ProjectRole
- Project-specific role definitions
- Fields: name, description, color, masterRoleId (optional link)
- Relations: Links to MasterRole, used by Stakeholder

#### ProjectDepartment
- Project-specific department definitions  
- Fields: name, description, color, masterDepartmentId (optional link)
- Relations: Links to MasterDepartment, used by Stakeholder

#### Updated Stakeholder Model
- Added foreign key relationships to both master and project roles/departments
- Maintains backward compatibility with legacy string fields
- Fields added: projectRoleId, projectDepartmentId, masterRoleId, masterDepartmentId

## API Routers Created

### 1. Master Role Router (`server/api/routers/master-role.ts`)

**Endpoints:**
- `list` - List master roles with pagination, search, filtering
- `get` - Get single master role with usage stats
- `create` - Create new master role
- `update` - Update existing master role
- `delete` - Delete master role with reassignment options
- `setDefault` - Set default role for organization
- `bulkCreate` - Create multiple roles at once
- `getForOrganization` - Public endpoint for dropdowns
- `getStats` - Get role usage statistics

**Features:**
- Duplicate name validation per organization
- Default role management (only one default per org)
- Usage statistics showing project role links
- Bulk operations with error handling
- Soft delete with reassignment options

### 2. Master Department Router (`server/api/routers/master-department.ts`)

**Endpoints:**
- `list` - List master departments with pagination, search, filtering
- `get` - Get single master department with usage stats
- `create` - Create new master department
- `update` - Update existing master department
- `delete` - Delete master department with reassignment options
- `setDefault` - Set default department for organization
- `bulkCreate` - Create multiple departments at once
- `getForOrganization` - Public endpoint for dropdowns
- `getStats` - Get department usage statistics

**Features:**
- Duplicate name validation per organization
- Default department management
- Usage statistics showing project department links
- Bulk operations with error handling
- Soft delete with reassignment options

### 3. Project Role Router (`server/api/routers/project-role.ts`)

**Endpoints:**
- `list` - List project roles with master role info
- `get` - Get single project role
- `create` - Create new project role
- `createFromMaster` - Create project role from master role template
- `update` - Update existing project role
- `delete` - Delete project role
- `linkToMaster` - Link/unlink project role to master role
- `saveToMaster` - Promote project role to master level
- `bulkCreate` - Create multiple project roles
- `getStats` - Get project role statistics

**Features:**
- Master role integration and inheritance
- Save-to-central functionality
- Duplicate validation per project
- Bulk operations
- Statistics on master role usage

### 4. Project Department Router (`server/api/routers/project-department.ts`)

**Endpoints:**
- `list` - List project departments with master department info
- `get` - Get single project department
- `create` - Create new project department
- `createFromMaster` - Create project department from master template
- `update` - Update existing project department
- `delete` - Delete project department
- `linkToMaster` - Link/unlink project department to master department
- `saveToMaster` - Promote project department to master level
- `bulkCreate` - Create multiple project departments
- `getStats` - Get project department statistics

**Features:**
- Master department integration and inheritance
- Save-to-central functionality
- Duplicate validation per project
- Bulk operations
- Statistics on master department usage

### 5. Enhanced Stakeholder Router

**New Endpoints Added:**
- `assignProjectRole` - Assign project role to stakeholder
- `assignProjectDepartment` - Assign project department to stakeholder
- `bulkAssignProjectRole` - Bulk assign role to multiple stakeholders
- `bulkAssignProjectDepartment` - Bulk assign department to multiple stakeholders

**Enhanced Features:**
- Support for both legacy string fields and new foreign key relationships
- Validation of role/department assignments
- Backward compatibility maintained
- Enhanced include statements for role/department data

## Validation Schemas

### Added to `lib/validation/schemas.ts`

- `MasterRoleSchema` - Master role entity validation
- `MasterDepartmentSchema` - Master department entity validation
- `ProjectRoleSchema` - Project role entity validation
- `ProjectDepartmentSchema` - Project department entity validation
- `CreateMasterRoleSchema` - Master role creation validation
- `UpdateMasterRoleSchema` - Master role update validation
- `CreateMasterDepartmentSchema` - Master department creation validation
- `UpdateMasterDepartmentSchema` - Master department update validation
- `CreateProjectRoleSchema` - Project role creation validation
- `UpdateProjectRoleSchema` - Project role update validation
- `CreateProjectDepartmentSchema` - Project department creation validation
- `UpdateProjectDepartmentSchema` - Project department update validation
- `SaveProjectRoleToMasterSchema` - Save-to-central validation
- `SaveProjectDepartmentToMasterSchema` - Save-to-central validation

## Key Features Implemented

### 1. Complete CRUD Operations
- All four entity types support full Create, Read, Update, Delete operations
- Proper validation and error handling
- Authorization checks ensuring organization-level access control

### 2. Master-Project Integration
- Project roles/departments can be linked to master templates
- Inheritance of properties from master to project level
- Save-to-central functionality to promote project items to master level

### 3. Bulk Operations
- Bulk creation of roles and departments
- Bulk assignment of roles/departments to stakeholders
- Comprehensive error handling with per-item error reporting

### 4. Search and Filtering
- Text search across name and description fields
- Filtering by active status, master role links, etc.
- Pagination support for all list endpoints

### 5. Usage Statistics
- Track usage of master roles/departments across projects
- Statistics on stakeholder assignments
- Compliance and reporting metrics

### 6. Authorization and Security
- Organization-level access control
- Project-level permission checks
- Proper validation of all foreign key relationships

### 7. Backward Compatibility
- Legacy string role/department fields maintained
- Gradual migration path from string-based to structured approach
- Enhanced stakeholder creation/update supports both approaches

## Router Integration

The new routers have been integrated into the main tRPC router (`server/api/trpc.ts`):

```typescript
export const appRouter = createTRPCRouter({
  // Core entity routers
  project: projectRouter,
  matrix: matrixRouter,
  task: taskRouter,
  stakeholder: stakeholderRouter,
  assignment: assignmentRouter,
  
  // Role and Department management routers
  masterRole: masterRoleRouter,
  masterDepartment: masterDepartmentRouter,
  projectRole: projectRoleRouter,
  projectDepartment: projectDepartmentRouter,
  
  // Feature routers
  validation: validationRouter,
  templates: templatesRouter,
  comment: commentRouter,
  analytics: analyticsRouter,
  audit: auditRouter,
  export: exportRouter,
  // ...
});
```

## Usage Examples

### Creating a Master Role
```typescript
const masterRole = await trpc.masterRole.create.mutate({
  name: "Senior Developer",
  description: "Senior-level software developer role",
  color: "#3B82F6",
  isDefault: false,
  organizationId: "org123"
});
```

### Creating Project Role from Master
```typescript
const projectRole = await trpc.projectRole.createFromMaster.mutate({
  projectId: "proj123",
  masterRoleId: "role123",
  customName: "Lead Frontend Developer" // Optional override
});
```

### Assigning Role to Stakeholder
```typescript
await trpc.stakeholder.assignProjectRole.mutate({
  stakeholderId: "stake123",
  projectRoleId: "projrole123"
});
```

### Save Project Role to Master
```typescript
const result = await trpc.projectRole.saveToMaster.mutate({
  projectRoleId: "projrole123",
  organizationId: "org123",
  overwriteExisting: false
});
```

## Testing and Validation

The implementation includes:
- Comprehensive input validation using Zod schemas
- Error handling for all failure scenarios
- Authorization checks at all levels
- Database constraint validation
- Type safety throughout the API

## Future Enhancements

The architecture supports future enhancements such as:
- Role hierarchy and inheritance
- Department organizational charts
- Role-based permissions and access control
- Integration with external HR systems
- Advanced analytics and reporting
- Role templates and presets
- Approval workflows for role assignments

## Conclusion

This implementation provides a robust, scalable foundation for role and department management in the RACI Matrix Pro application. The system maintains backward compatibility while providing powerful new capabilities for structured role and department management at both organization and project levels.

The APIs are fully type-safe, well-validated, and follow established patterns in the codebase. The save-to-central functionality enables seamless promotion of project-specific definitions to organization-wide standards, supporting natural workflow progression from project experimentation to organizational standardization.