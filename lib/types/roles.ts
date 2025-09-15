// ============================================================================
// Role Management Types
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
  stakeholders?: Array<{
    id: string
    name: string
    email?: string | null
  }>
  _count?: {
    organization: number
    createdBy: number
    projectRoles: number
    stakeholders: number
  }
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
  stakeholders?: Array<{
    id: string
    name: string
    email?: string | null
  }>
}

// API Request/Response Types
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

// Combined Role Options for Dropdowns
export interface RoleOption {
  id: string
  name: string
  description?: string
  color?: string
  type: 'master' | 'project'
  isMaster: boolean
  masterRoleId?: string
}

// Constants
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

export type StakeholderRole = typeof STAKEHOLDER_ROLES[number]

// Type Guards
export function isValidStakeholderRole(role: string): role is StakeholderRole {
  return (STAKEHOLDER_ROLES as readonly string[]).includes(role)
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9A-F]{6}$/i.test(color)
}