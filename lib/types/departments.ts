// ============================================================================
// Department Management Types
// ============================================================================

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
  stakeholders?: Array<{
    id: string
    name: string
    email?: string | null
  }>
  _count?: {
    organization: number
    createdBy: number
    projectDepartments: number
    stakeholders: number
  }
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
  stakeholders?: Array<{
    id: string
    name: string
    email?: string | null
  }>
}

// API Request/Response Types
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

// Combined Department Options for Dropdowns
export interface DepartmentOption {
  id: string
  name: string
  description?: string
  color?: string
  type: 'master' | 'project'
  isMaster: boolean
  masterDepartmentId?: string
}

// Constants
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

export type StakeholderDepartment = typeof STAKEHOLDER_DEPARTMENTS[number]

// Type Guards
export function isValidStakeholderDepartment(department: string): department is StakeholderDepartment {
  return (STAKEHOLDER_DEPARTMENTS as readonly string[]).includes(department)
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9A-F]{6}$/i.test(color)
}