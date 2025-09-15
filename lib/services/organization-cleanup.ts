/**
 * Organization Cleanup Service
 *
 * Handles automatic cleanup of organizations when they have no projects,
 * users, or other associated data.
 */

import { prisma as db } from '../../server/api/trpc-base'
import { TRPCError } from '@trpc/server'

interface CleanupOptions {
  organizationId?: string
  dryRun?: boolean
  force?: boolean
}

interface CleanupResult {
  deletedOrganizations: string[]
  errors: string[]
  dryRun: boolean
}

/**
 * Check if an organization can be safely deleted
 */
async function canDeleteOrganization(organizationId: string): Promise<{
  canDelete: boolean
  reasons: string[]
  counts: {
    projects: number
    users: number
    masterRoles: number
    masterDepartments: number
  }
}> {
  try {
    const [projectCount, userCount, masterRoleCount, masterDepartmentCount] = await Promise.all([
      db.project.count({ where: { organizationId } }),
      db.user.count({ where: { organizationId } }),
      db.masterRole.count({ where: { organizationId } }),
      db.masterDepartment.count({ where: { organizationId } }),
    ])

    const counts = {
      projects: projectCount,
      users: userCount,
      masterRoles: masterRoleCount,
      masterDepartments: masterDepartmentCount,
    }

    const reasons: string[] = []
    let canDelete = true

    if (projectCount > 0) {
      reasons.push(`${projectCount} project(s)`)
      canDelete = false
    }

    if (userCount > 0) {
      reasons.push(`${userCount} user(s)`)
      canDelete = false
    }

    // Master roles and departments are OK to have - they'll be cascade deleted

    return { canDelete, reasons, counts }
  } catch (error) {
    console.error('Error checking organization deletion constraints:', error)
    return {
      canDelete: false,
      reasons: ['Error checking constraints'],
      counts: { projects: 0, users: 0, masterRoles: 0, masterDepartments: 0 }
    }
  }
}

/**
 * Clean up a specific organization if it has no projects or users
 */
async function cleanupOrganization(organizationId: string, options: CleanupOptions = {}): Promise<{
  deleted: boolean
  reason?: string
}> {
  try {
    // Check if organization exists
    const organization = await db.organization.findUnique({
      where: { id: organizationId }
    })

    if (!organization) {
      return { deleted: false, reason: 'Organization not found' }
    }

    // Check deletion constraints
    const constraints = await canDeleteOrganization(organizationId)

    if (!constraints.canDelete && !options.force) {
      return {
        deleted: false,
        reason: `Cannot delete: has ${constraints.reasons.join(', ')}`
      }
    }

    if (options.dryRun) {
      return {
        deleted: false,
        reason: `Would delete (dry run): ${organization.name}`
      }
    }

    // Delete the organization
    await db.organization.delete({
      where: { id: organizationId }
    })

    console.log(`Auto-cleaned up empty organization: ${organization.name} (${organizationId})`)
    return { deleted: true }

  } catch (error) {
    console.error(`Error cleaning up organization ${organizationId}:`, error)
    return {
      deleted: false,
      reason: `Cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    }
  }
}

/**
 * Clean up all empty organizations
 */
export async function cleanupEmptyOrganizations(options: CleanupOptions = {}): Promise<CleanupResult> {
  const result: CleanupResult = {
    deletedOrganizations: [],
    errors: [],
    dryRun: options.dryRun || false
  }

  try {
    // Find all organizations
    const organizations = await db.organization.findMany({
      select: { id: true, name: true }
    })

    console.log(`Checking ${organizations.length} organizations for cleanup...`)

    // Process each organization
    for (const org of organizations) {
      try {
        const cleanupResult = await cleanupOrganization(org.id, options)

        if (cleanupResult.deleted) {
          result.deletedOrganizations.push(org.name)
        } else if (cleanupResult.reason && options.dryRun) {
          console.log(`Organization ${org.name}: ${cleanupResult.reason}`)
        }
      } catch (error) {
        const errorMsg = `Failed to process ${org.name}: ${error instanceof Error ? error.message : 'Unknown error'}`
        result.errors.push(errorMsg)
        console.error(errorMsg)
      }
    }

    return result
  } catch (error) {
    console.error('Error during organization cleanup:', error)
    result.errors.push(`Cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    return result
  }
}

/**
 * Clean up a specific organization after project deletion
 * This is the main function to call when projects are deleted
 */
export async function cleanupOrganizationAfterProjectDeletion(organizationId: string): Promise<void> {
  try {
    const result = await cleanupOrganization(organizationId)

    if (result.deleted) {
      console.log(`Successfully cleaned up empty organization: ${organizationId}`)
    } else if (result.reason) {
      console.log(`Organization ${organizationId} not cleaned up: ${result.reason}`)
    }
  } catch (error) {
    console.error(`Failed to cleanup organization ${organizationId} after project deletion:`, error)
    // Don't throw - cleanup failure shouldn't block project deletion
  }
}

/**
 * Get organizations that are candidates for cleanup
 */
export async function getOrganizationCleanupCandidates(): Promise<Array<{
  id: string
  name: string
  canDelete: boolean
  reasons: string[]
  counts: {
    projects: number
    users: number
    masterRoles: number
    masterDepartments: number
  }
}>> {
  try {
    const organizations = await db.organization.findMany({
      select: { id: true, name: true }
    })

    const candidates = []

    for (const org of organizations) {
      const constraints = await canDeleteOrganization(org.id)
      candidates.push({
        id: org.id,
        name: org.name,
        canDelete: constraints.canDelete,
        reasons: constraints.reasons,
        counts: constraints.counts
      })
    }

    return candidates
  } catch (error) {
    console.error('Error getting cleanup candidates:', error)
    return []
  }
}

export default {
  cleanupEmptyOrganizations,
  cleanupOrganizationAfterProjectDeletion,
  getOrganizationCleanupCandidates,
}