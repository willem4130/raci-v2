#!/usr/bin/env tsx

/**
 * Migration script to transfer existing stakeholder role/department data
 * 
 * This script migrates existing string-based role and department fields
 * to the new foreign key system using MasterRole and MasterDepartment tables.
 * 
 * Migration Strategy:
 * 1. For each stakeholder with a role/department string:
 *    - Find matching MasterRole/MasterDepartment in their organization
 *    - If not found, create a new MasterRole/MasterDepartment
 *    - Update stakeholder to reference the master record
 *    - Keep legacy string fields for rollback capability
 */

import { PrismaClient } from '@prisma/client'
import { seedDefaultRolesAndDepartments } from './seed-default-roles-departments'

const prisma = new PrismaClient()

interface MigrationStats {
  stakeholdersProcessed: number
  stakeholdersSkipped: number
  rolesMatched: number
  rolesCreated: number
  departmentsMatched: number
  departmentsCreated: number
  errors: Array<{
    stakeholderId: string
    error: string
  }>
}

/**
 * Normalize role/department strings to match our system
 */
function normalizeRoleString(role: string): { key: string; name: string } {
  const normalized = role.toLowerCase().trim().replace(/[\s\-_]+/g, '_')
  
  // Map common variations to our standard keys
  const roleMapping: Record<string, { key: string; name: string }> = {
    'pm': { key: 'project_manager', name: 'Project Manager' },
    'proj_mgr': { key: 'project_manager', name: 'Project Manager' },
    'project_mgr': { key: 'project_manager', name: 'Project Manager' },
    'team_leader': { key: 'team_lead', name: 'Team Lead' },
    'dev': { key: 'developer', name: 'Developer' },
    'software_developer': { key: 'developer', name: 'Developer' },
    'engineer': { key: 'developer', name: 'Developer' },
    'qa': { key: 'qa_engineer', name: 'QA Engineer' },
    'quality_assurance': { key: 'qa_engineer', name: 'QA Engineer' },
    'tester': { key: 'qa_engineer', name: 'QA Engineer' },
    'business_analyst': { key: 'analyst', name: 'Analyst' },
    'ba': { key: 'analyst', name: 'Analyst' },
    'ui_designer': { key: 'designer', name: 'Designer' },
    'ux_designer': { key: 'designer', name: 'Designer' },
    'graphic_designer': { key: 'designer', name: 'Designer' },
    'product_owner': { key: 'business_owner', name: 'Business Owner' },
    'po': { key: 'business_owner', name: 'Business Owner' },
    'scrum_master': { key: 'project_manager', name: 'Project Manager' },
    'tech_lead': { key: 'team_lead', name: 'Team Lead' },
    'technical_lead': { key: 'team_lead', name: 'Team Lead' },
  }

  if (roleMapping[normalized]) {
    return roleMapping[normalized]
  }

  // If no mapping found, use the original with title case
  const titleCase = role.split(/[\s\-_]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

  return { key: normalized, name: titleCase }
}

function normalizeDepartmentString(department: string): { key: string; name: string } {
  const normalized = department.toLowerCase().trim().replace(/[\s\-_]+/g, '_')
  
  // Map common variations to our standard keys
  const deptMapping: Record<string, { key: string; name: string }> = {
    'eng': { key: 'engineering', name: 'Engineering' },
    'tech': { key: 'engineering', name: 'Engineering' },
    'development': { key: 'engineering', name: 'Engineering' },
    'it': { key: 'engineering', name: 'Engineering' },
    'prod': { key: 'product', name: 'Product' },
    'product_management': { key: 'product', name: 'Product' },
    'ux': { key: 'design', name: 'Design' },
    'ui': { key: 'design', name: 'Design' },
    'creative': { key: 'design', name: 'Design' },
    'mkt': { key: 'marketing', name: 'Marketing' },
    'mktg': { key: 'marketing', name: 'Marketing' },
    'human_resources': { key: 'hr', name: 'Human Resources' },
    'people': { key: 'hr', name: 'Human Resources' },
    'accounting': { key: 'finance', name: 'Finance' },
    'ops': { key: 'operations', name: 'Operations' },
    'business_ops': { key: 'operations', name: 'Operations' },
    'compliance': { key: 'legal', name: 'Legal' },
    'risk': { key: 'legal', name: 'Legal' },
  }

  if (deptMapping[normalized]) {
    return deptMapping[normalized]
  }

  // If no mapping found, use the original with title case
  const titleCase = department.split(/[\s\-_]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')

  return { key: normalized, name: titleCase }
}

/**
 * Find or create a master role
 */
async function findOrCreateMasterRole(
  organizationId: string,
  roleString: string
): Promise<string> {
  const { key, name } = normalizeRoleString(roleString)

  // First, try to find existing master role by name
  let masterRole = await prisma.masterRole.findFirst({
    where: {
      organizationId,
      name: { equals: name, mode: 'insensitive' }
    }
  })

  if (!masterRole) {
    // Create new master role
    masterRole = await prisma.masterRole.create({
      data: {
        name,
        description: `Custom role: ${name}`,
        color: '#6B7280', // Default gray color
        isDefault: false,
        isActive: true,
        organizationId
      }
    })
  }

  return masterRole.id
}

/**
 * Find or create a master department
 */
async function findOrCreateMasterDepartment(
  organizationId: string,
  departmentString: string
): Promise<string> {
  const { key, name } = normalizeDepartmentString(departmentString)

  // First, try to find existing master department by name
  let masterDepartment = await prisma.masterDepartment.findFirst({
    where: {
      organizationId,
      name: { equals: name, mode: 'insensitive' }
    }
  })

  if (!masterDepartment) {
    // Create new master department
    masterDepartment = await prisma.masterDepartment.create({
      data: {
        name,
        description: `Custom department: ${name}`,
        color: '#6B7280', // Default gray color
        isDefault: false,
        isActive: true,
        organizationId
      }
    })
  }

  return masterDepartment.id
}

/**
 * Migrate stakeholder roles and departments
 */
async function migrateStakeholdersData(): Promise<MigrationStats> {
  console.log('🔄 Starting stakeholder data migration...')

  const stats: MigrationStats = {
    stakeholdersProcessed: 0,
    stakeholdersSkipped: 0,
    rolesMatched: 0,
    rolesCreated: 0,
    departmentsMatched: 0,
    departmentsCreated: 0,
    errors: []
  }

  try {
    // First, ensure default roles and departments are seeded
    console.log('🌱 Ensuring default roles and departments are seeded...')
    await seedDefaultRolesAndDepartments()

    // Get all stakeholders with string-based role/department data
    const stakeholdersWithLegacyData = await prisma.stakeholder.findMany({
      where: {
        OR: [
          { role: { not: null } },
          { department: { not: null } }
        ],
        // Only process stakeholders that haven't been migrated yet
        AND: [
          { masterRoleId: null },
          { masterDepartmentId: null }
        ]
      },
      include: {
        project: {
          include: {
            organization: true
          }
        }
      }
    })

    console.log(`📊 Found ${stakeholdersWithLegacyData.length} stakeholders to migrate`)

    for (const stakeholder of stakeholdersWithLegacyData) {
      try {
        const organizationId = stakeholder.project.organization.id
        const updateData: any = {}

        // Process role migration
        if (stakeholder.role && stakeholder.role.trim()) {
          try {
            const masterRoleId = await findOrCreateMasterRole(organizationId, stakeholder.role)
            updateData.masterRoleId = masterRoleId
            stats.rolesMatched++
            console.log(`  ✅ Role: "${stakeholder.role}" → Master Role ID: ${masterRoleId}`)
          } catch (error) {
            console.error(`  ❌ Failed to migrate role "${stakeholder.role}":`, error)
            stats.errors.push({
              stakeholderId: stakeholder.id,
              error: `Role migration failed: ${error}`
            })
          }
        }

        // Process department migration
        if (stakeholder.department && stakeholder.department.trim()) {
          try {
            const masterDepartmentId = await findOrCreateMasterDepartment(organizationId, stakeholder.department)
            updateData.masterDepartmentId = masterDepartmentId
            stats.departmentsMatched++
            console.log(`  ✅ Department: "${stakeholder.department}" → Master Department ID: ${masterDepartmentId}`)
          } catch (error) {
            console.error(`  ❌ Failed to migrate department "${stakeholder.department}":`, error)
            stats.errors.push({
              stakeholderId: stakeholder.id,
              error: `Department migration failed: ${error}`
            })
          }
        }

        // Update stakeholder if we have data to update
        if (Object.keys(updateData).length > 0) {
          await prisma.stakeholder.update({
            where: { id: stakeholder.id },
            data: updateData
          })
          
          stats.stakeholdersProcessed++
          console.log(`  📝 Updated stakeholder: ${stakeholder.name} (${stakeholder.id})`)
        } else {
          stats.stakeholdersSkipped++
        }

      } catch (error) {
        console.error(`❌ Error processing stakeholder ${stakeholder.id}:`, error)
        stats.errors.push({
          stakeholderId: stakeholder.id,
          error: `General migration error: ${error}`
        })
      }
    }

    // Final statistics
    console.log('\n📊 Migration Statistics:')
    console.log(`  👥 Stakeholders processed: ${stats.stakeholdersProcessed}`)
    console.log(`  ⏭️  Stakeholders skipped: ${stats.stakeholdersSkipped}`)
    console.log(`  🏷️  Roles matched/created: ${stats.rolesMatched}`)
    console.log(`  🏢 Departments matched/created: ${stats.departmentsMatched}`)
    console.log(`  ❌ Errors: ${stats.errors.length}`)

    if (stats.errors.length > 0) {
      console.log('\n⚠️  Migration Errors:')
      stats.errors.forEach((error, index) => {
        console.log(`  ${index + 1}. Stakeholder ${error.stakeholderId}: ${error.error}`)
      })
    }

    console.log('\n🎉 Stakeholder data migration completed!')

  } catch (error) {
    console.error('💥 Critical migration error:', error)
    throw error
  }

  return stats
}

/**
 * Rollback migration (restore from legacy fields)
 */
async function rollbackMigration(): Promise<void> {
  console.log('🔄 Rolling back migration...')

  try {
    // Reset all stakeholder foreign keys to null
    const result = await prisma.stakeholder.updateMany({
      where: {
        OR: [
          { masterRoleId: { not: null } },
          { masterDepartmentId: { not: null } },
          { projectRoleId: { not: null } },
          { projectDepartmentId: { not: null } }
        ]
      },
      data: {
        masterRoleId: null,
        masterDepartmentId: null,
        projectRoleId: null,
        projectDepartmentId: null
      }
    })

    console.log(`✅ Rolled back ${result.count} stakeholder records`)
    console.log('⚠️  Note: Legacy role/department string fields are preserved')

  } catch (error) {
    console.error('❌ Rollback failed:', error)
    throw error
  }
}

// CLI execution
async function main() {
  const command = process.argv[2]

  try {
    if (command === 'rollback') {
      await rollbackMigration()
    } else {
      const stats = await migrateStakeholdersData()
      
      if (stats.errors.length > 0) {
        process.exit(1) // Exit with error if there were issues
      }
    }
  } catch (error) {
    console.error('💥 Script execution failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

// Export for use in other scripts
export { migrateStakeholdersData, rollbackMigration, normalizeRoleString, normalizeDepartmentString }

// Run if called directly
if (require.main === module) {
  main()
}