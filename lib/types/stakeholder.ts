import type { z } from 'zod'

// ============================================================================
// Role and Department Management Types
// ============================================================================

export interface MasterRole {
  id: string
  name: string
  description?: string | null
  color?: string | null
  isDefault: boolean
  isActive: boolean
  organizationId: string
  createdById?: string | null
  createdAt: Date
  updatedAt: Date
}

export interface MasterDepartment {
  id: string
  name: string
  description?: string | null
  color?: string | null
  isDefault: boolean
  isActive: boolean
  organizationId: string
  createdById?: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ProjectRole {
  id: string
  name: string
  description?: string | null
  color?: string | null
  projectId: string
  masterRoleId?: string | null
  createdById?: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ProjectDepartment {
  id: string
  name: string
  description?: string | null
  color?: string | null
  projectId: string
  masterDepartmentId?: string | null
  createdById?: string | null
  createdAt: Date
  updatedAt: Date
}

// With relations for API responses
export interface MasterRoleWithRelations extends MasterRole {
  organization?: {
    id: string
    name: string
  }
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  projectRoles?: ProjectRole[]
  stakeholders?: Stakeholder[]
}

export interface MasterDepartmentWithRelations extends MasterDepartment {
  organization?: {
    id: string
    name: string
  }
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  projectDepartments?: ProjectDepartment[]
  stakeholders?: Stakeholder[]
}

export interface ProjectRoleWithRelations extends ProjectRole {
  project?: {
    id: string
    name: string
  }
  masterRole?: MasterRole | null
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  stakeholders?: Stakeholder[]
}

export interface ProjectDepartmentWithRelations extends ProjectDepartment {
  project?: {
    id: string
    name: string
  }
  masterDepartment?: MasterDepartment | null
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  stakeholders?: Stakeholder[]
}

// ============================================================================
// Base Stakeholder Types
// ============================================================================

export interface Stakeholder {
  id: string
  name: string
  email?: string | null
  role?: string | null // Legacy role field (for migration)
  department?: string | null // Legacy department field (for migration)
  team?: string | null
  isActive: boolean
  color?: string | null
  projectId: string
  createdById?: string | null
  // New foreign key fields
  masterRoleId?: string | null // Reference to organization-wide role
  masterDepartmentId?: string | null // Reference to organization-wide department
  projectRoleId?: string | null // Reference to project-specific role
  projectDepartmentId?: string | null // Reference to project-specific department
  createdAt: Date
  updatedAt: Date
}

export interface StakeholderWithRelations extends Stakeholder {
  project?: {
    id: string
    name: string
  }
  createdBy?: {
    id: string
    name: string | null
    email: string
  } | null
  // New role/department relations
  masterRole?: MasterRole | null
  masterDepartment?: MasterDepartment | null
  projectRole?: ProjectRole | null
  projectDepartment?: ProjectDepartment | null
  raciAssignments?: Array<{
    id: string
    role: string
    taskId: string
  }>
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CreateStakeholderRequest {
  name: string
  email?: string
  role?: string
  department?: string
  team?: string
  color?: string
  projectId: string
}

export interface UpdateStakeholderRequest {
  id: string
  name?: string
  email?: string
  role?: string
  department?: string
  team?: string
  isActive?: boolean
  color?: string
}

export interface StakeholderListRequest {
  projectId: string
  page?: number
  limit?: number
  search?: string
  department?: string
  team?: string
  role?: string
  isActive?: boolean
  sortBy?: 'name' | 'email' | 'role' | 'department' | 'createdAt'
  sortOrder?: 'asc' | 'desc'
}

export interface StakeholderListResponse {
  items: Stakeholder[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
  filters?: {
    departments: string[]
    teams: string[]
    roles: string[]
  }
}

export interface DeleteStakeholderRequest {
  id: string
  force?: boolean // If true, hard delete. Otherwise, soft delete (set isActive to false)
}

// ============================================================================
// Bulk Operations Types
// ============================================================================

export interface BulkDeleteStakeholdersRequest {
  stakeholderIds: string[]
  force?: boolean
}

export interface BulkDeleteStakeholdersResponse {
  deletedCount: number
  errors?: Array<{
    stakeholderId: string
    error: string
  }>
}

// ============================================================================
// Role and Department Management API Types
// ============================================================================

// Master Role API Types
export interface CreateMasterRoleRequest {
  name: string
  description?: string
  color?: string
  organizationId: string
}

export interface UpdateMasterRoleRequest {
  id: string
  name?: string
  description?: string
  color?: string
  isActive?: boolean
}

export interface MasterRoleListRequest {
  organizationId: string
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  isDefault?: boolean
  sortBy?: 'name' | 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export interface MasterRoleListResponse {
  items: MasterRoleWithRelations[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// Master Department API Types
export interface CreateMasterDepartmentRequest {
  name: string
  description?: string
  color?: string
  organizationId: string
}

export interface UpdateMasterDepartmentRequest {
  id: string
  name?: string
  description?: string
  color?: string
  isActive?: boolean
}

export interface MasterDepartmentListRequest {
  organizationId: string
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  isDefault?: boolean
  sortBy?: 'name' | 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export interface MasterDepartmentListResponse {
  items: MasterDepartmentWithRelations[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// Project Role API Types
export interface CreateProjectRoleRequest {
  name: string
  description?: string
  color?: string
  projectId: string
  masterRoleId?: string // Optional link to master role
}

export interface UpdateProjectRoleRequest {
  id: string
  name?: string
  description?: string
  color?: string
  masterRoleId?: string
}

export interface ProjectRoleListRequest {
  projectId: string
  page?: number
  limit?: number
  search?: string
  masterRoleId?: string
  sortBy?: 'name' | 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export interface ProjectRoleListResponse {
  items: ProjectRoleWithRelations[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// Project Department API Types
export interface CreateProjectDepartmentRequest {
  name: string
  description?: string
  color?: string
  projectId: string
  masterDepartmentId?: string // Optional link to master department
}

export interface UpdateProjectDepartmentRequest {
  id: string
  name?: string
  description?: string
  color?: string
  masterDepartmentId?: string
}

export interface ProjectDepartmentListRequest {
  projectId: string
  page?: number
  limit?: number
  search?: string
  masterDepartmentId?: string
  sortBy?: 'name' | 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

export interface ProjectDepartmentListResponse {
  items: ProjectDepartmentWithRelations[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// Combined Role/Department Options for Dropdowns
export interface RoleOption {
  id: string
  name: string
  description?: string
  color?: string
  type: 'master' | 'project'
  isMaster: boolean
  masterRoleId?: string
}

export interface DepartmentOption {
  id: string
  name: string
  description?: string
  color?: string
  type: 'master' | 'project'
  isMaster: boolean
  masterDepartmentId?: string
}

export interface RoleDepartmentOptionsRequest {
  projectId: string
  organizationId: string
  includeInactive?: boolean
}

export interface RoleDepartmentOptionsResponse {
  roles: RoleOption[]
  departments: DepartmentOption[]
}

export interface ImportStakeholdersRequest {
  projectId: string
  stakeholders: Array<{
    name: string
    email?: string
    role?: string
    department?: string
    team?: string
    color?: string
  }>
  options?: {
    updateExisting?: boolean // Update stakeholders if email already exists
    skipDuplicates?: boolean // Skip duplicates instead of updating
  }
}

export interface ImportStakeholdersResponse {
  imported: number
  updated: number
  skipped: number
  errors?: Array<{
    row: number
    stakeholder: Partial<CreateStakeholderRequest>
    error: string
  }>
}

// ============================================================================
// CSV Import/Export Types
// ============================================================================

export interface StakeholderCSVRow {
  name: string
  email?: string
  role?: string
  department?: string
  team?: string
  color?: string
}

export interface StakeholderExportRequest {
  projectId: string
  format?: 'csv' | 'json'
  includeInactive?: boolean
  filters?: {
    department?: string
    team?: string
    role?: string
  }
}

// ============================================================================
// Form & Validation Types
// ============================================================================

export interface StakeholderFormData {
  name: string
  email: string
  role: string
  department: string
  team: string
  color: string
}

export interface StakeholderValidationError {
  field: keyof StakeholderFormData
  message: string
}

export interface StakeholderDuplicateCheck {
  email: string
  projectId: string
  existingStakeholder?: {
    id: string
    name: string
  }
}

// ============================================================================
// Predefined Constants
// ============================================================================

export const STAKEHOLDER_ROLES = [
  'project_manager',
  'team_lead', 
  'developer',
  'analyst',
  'designer',
  'qa_engineer',
  'architect',
  'business_owner',
  'consultant',
  'other'
] as const

export const STAKEHOLDER_DEPARTMENTS = [
  'engineering',
  'product',
  'design',
  'marketing',
  'sales',
  'hr',
  'finance',
  'operations',
  'legal',
  'other'
] as const

export const STAKEHOLDER_DEFAULT_COLORS = [
  '#EF4444', // Red
  '#F97316', // Orange
  '#EAB308', // Yellow
  '#22C55E', // Green
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#6B7280', // Gray
  '#14B8A6', // Teal
  '#F59E0B', // Amber
] as const

// ============================================================================
// Type Guards
// ============================================================================

export function isValidStakeholderRole(role: string): role is typeof STAKEHOLDER_ROLES[number] {
  return (STAKEHOLDER_ROLES as readonly string[]).includes(role)
}

export function isValidStakeholderDepartment(department: string): department is typeof STAKEHOLDER_DEPARTMENTS[number] {
  return (STAKEHOLDER_DEPARTMENTS as readonly string[]).includes(department)
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9A-F]{6}$/i.test(color)
}

// ============================================================================
// Search & Filter Types
// ============================================================================

export interface StakeholderSearchFilters {
  search?: string
  departments: string[]
  teams: string[]
  roles: string[]
  isActive?: boolean
}

export interface StakeholderSortOptions {
  field: 'name' | 'email' | 'role' | 'department' | 'createdAt'
  order: 'asc' | 'desc'
}

// ============================================================================
// Statistics & Analytics Types
// ============================================================================

export interface StakeholderStats {
  total: number
  active: number
  inactive: number
  byDepartment: Record<string, number>
  byRole: Record<string, number>
  byTeam: Record<string, number>
}

// ============================================================================
// Component Props Types
// ============================================================================

export interface StakeholderManagerProps {
  projectId: string
  initialFilters?: StakeholderSearchFilters
  readonly?: boolean
}

export interface StakeholderCardProps {
  stakeholder: Stakeholder
  onEdit?: (stakeholder: Stakeholder) => void
  onDelete?: (stakeholderId: string) => void
  readonly?: boolean
}

export interface StakeholderFormProps {
  stakeholder?: Stakeholder | null
  projectId: string
  onSubmit: (data: StakeholderFormData) => void
  onCancel: () => void
  isLoading?: boolean
  errors?: StakeholderValidationError[]
}