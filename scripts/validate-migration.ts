#!/usr/bin/env tsx

/**
 * Validation script to ensure role/department migration success
 * 
 * This script validates that:
 * 1. All new tables exist and have correct structure
 * 2. Default roles and departments are properly seeded
 * 3. Existing stakeholder data has been migrated correctly
 * 4. Foreign key relationships are working
 * 5. Legacy data is preserved for rollback capability
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

interface ValidationResults {
  schemaValidation: {
    passed: boolean
    errors: string[]
  }
  dataValidation: {
    passed: boolean
    errors: string[]
    stats: {
      organizations: number
      masterRoles: number
      masterDepartments: number
      projectRoles: number
      projectDepartments: number
      stakeholdersWithNewRoles: number
      stakeholdersWithNewDepartments: number
      stakeholdersWithLegacyData: number
    }
  }
  integrityValidation: {
    passed: boolean
    errors: string[]
  }
}

/**
 * Validate database schema
 */
async function validateSchema(): Promise<{ passed: boolean; errors: string[] }> {
  console.log('🔍 Validating database schema...')
  const errors: string[] = []

  try {
    // Check if new tables exist by trying to query them
    console.log('  📋 Checking MasterRole table...')
    await prisma.masterRole.findFirst()

    console.log('  📋 Checking MasterDepartment table...')
    await prisma.masterDepartment.findFirst()

    console.log('  📋 Checking ProjectRole table...')
    await prisma.projectRole.findFirst()

    console.log('  📋 Checking ProjectDepartment table...')
    await prisma.projectDepartment.findFirst()

    // Check if Stakeholder table has new foreign key fields
    console.log('  📋 Checking Stakeholder table foreign keys...')
    const stakeholderWithKeys = await prisma.stakeholder.findFirst({
      select: {
        id: true,
        masterRoleId: true,
        masterDepartmentId: true,
        projectRoleId: true,
        projectDepartmentId: true,
        role: true, // Legacy field
        department: true // Legacy field
      }
    })

    if (!stakeholderWithKeys) {
      console.log('  ⚠️  No stakeholders found to validate structure')
    }

    console.log('  ✅ Schema validation passed')
    return { passed: true, errors: [] }

  } catch (error) {
    const errorMsg = `Schema validation failed: ${error}`
    console.error(`  ❌ ${errorMsg}`)
    errors.push(errorMsg)
    return { passed: false, errors }
  }
}

/**
 * Validate data integrity and migration results
 */
async function validateData(): Promise<{ 
  passed: boolean; 
  errors: string[]; 
  stats: ValidationResults['dataValidation']['stats'] 
}> {
  console.log('🔍 Validating data integrity...')
  const errors: string[] = []

  try {
    // Get basic counts
    const [
      organizationsCount,
      masterRolesCount,
      masterDepartmentsCount,
      projectRolesCount,
      projectDepartmentsCount,
      stakeholdersWithNewRoles,
      stakeholdersWithNewDepartments,
      stakeholdersWithLegacyData
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.masterRole.count(),
      prisma.masterDepartment.count(),
      prisma.projectRole.count(),
      prisma.projectDepartment.count(),
      prisma.stakeholder.count({ where: { masterRoleId: { not: null } } }),
      prisma.stakeholder.count({ where: { masterDepartmentId: { not: null } } }),
      prisma.stakeholder.count({ 
        where: { 
          OR: [
            { role: { not: null } },
            { department: { not: null } }
          ]
        }
      })
    ])

    const stats = {
      organizations: organizationsCount,
      masterRoles: masterRolesCount,
      masterDepartments: masterDepartmentsCount,
      projectRoles: projectRolesCount,
      projectDepartments: projectDepartmentsCount,
      stakeholdersWithNewRoles,
      stakeholdersWithNewDepartments,
      stakeholdersWithLegacyData
    }

    console.log('  📊 Data Statistics:')
    console.log(`    Organizations: ${stats.organizations}`)
    console.log(`    Master Roles: ${stats.masterRoles}`)
    console.log(`    Master Departments: ${stats.masterDepartments}`)
    console.log(`    Project Roles: ${stats.projectRoles}`)
    console.log(`    Project Departments: ${stats.projectDepartments}`)
    console.log(`    Stakeholders with new roles: ${stats.stakeholdersWithNewRoles}`)
    console.log(`    Stakeholders with new departments: ${stats.stakeholdersWithNewDepartments}`)
    console.log(`    Stakeholders with legacy data: ${stats.stakeholdersWithLegacyData}`)

    // Validation checks
    if (organizationsCount === 0) {
      const error = 'No organizations found in database'
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    // Check that each organization has default roles and departments
    const orgsWithoutMasterRoles = await prisma.organization.count({
      where: {
        masterRoles: {
          none: {}
        }
      }
    })

    const orgsWithoutMasterDepartments = await prisma.organization.count({
      where: {
        masterDepartments: {
          none: {}
        }
      }
    })

    if (orgsWithoutMasterRoles > 0) {
      const error = `${orgsWithoutMasterRoles} organizations have no master roles`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    if (orgsWithoutMasterDepartments > 0) {
      const error = `${orgsWithoutMasterDepartments} organizations have no master departments`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    // Check that default roles/departments exist
    const defaultRolesCount = await prisma.masterRole.count({
      where: { isDefault: true }
    })

    const defaultDepartmentsCount = await prisma.masterDepartment.count({
      where: { isDefault: true }
    })

    if (defaultRolesCount === 0) {
      const error = 'No default master roles found'
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    if (defaultDepartmentsCount === 0) {
      const error = 'No default master departments found'
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    if (errors.length === 0) {
      console.log('  ✅ Data validation passed')
    }

    return { passed: errors.length === 0, errors, stats }

  } catch (error) {
    const errorMsg = `Data validation failed: ${error}`
    console.error(`  ❌ ${errorMsg}`)
    errors.push(errorMsg)
    
    return { 
      passed: false, 
      errors, 
      stats: {
        organizations: 0,
        masterRoles: 0,
        masterDepartments: 0,
        projectRoles: 0,
        projectDepartments: 0,
        stakeholdersWithNewRoles: 0,
        stakeholdersWithNewDepartments: 0,
        stakeholdersWithLegacyData: 0
      }
    }
  }
}

/**
 * Validate foreign key relationships and data integrity
 */
async function validateIntegrity(): Promise<{ passed: boolean; errors: string[] }> {
  console.log('🔍 Validating foreign key relationships...')
  const errors: string[] = []

  try {
    // Check for orphaned records
    console.log('  🔗 Checking for orphaned stakeholder records...')
    
    // Stakeholders with invalid masterRoleId
    const stakeholdersWithInvalidRoles = await prisma.stakeholder.count({
      where: {
        masterRoleId: { not: null },
        masterRole: null
      }
    })

    if (stakeholdersWithInvalidRoles > 0) {
      const error = `${stakeholdersWithInvalidRoles} stakeholders have invalid masterRoleId references`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    // Stakeholders with invalid masterDepartmentId
    const stakeholdersWithInvalidDepts = await prisma.stakeholder.count({
      where: {
        masterDepartmentId: { not: null },
        masterDepartment: null
      }
    })

    if (stakeholdersWithInvalidDepts > 0) {
      const error = `${stakeholdersWithInvalidDepts} stakeholders have invalid masterDepartmentId references`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    // Check cross-organization integrity
    console.log('  🏢 Checking cross-organization integrity...')
    
    const crossOrgRoleIssues = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM stakeholders s
      JOIN projects p ON s."projectId" = p.id
      JOIN master_roles mr ON s."masterRoleId" = mr.id
      WHERE p."organizationId" != mr."organizationId"
    `

    const crossOrgDeptIssues = await prisma.$queryRaw`
      SELECT COUNT(*) as count FROM stakeholders s
      JOIN projects p ON s."projectId" = p.id
      JOIN master_departments md ON s."masterDepartmentId" = md.id
      WHERE p."organizationId" != md."organizationId"
    `

    // Type assertion for the query results
    const roleIssueCount = (crossOrgRoleIssues as any)[0]?.count || 0
    const deptIssueCount = (crossOrgDeptIssues as any)[0]?.count || 0

    if (roleIssueCount > 0) {
      const error = `${roleIssueCount} stakeholders reference master roles from different organizations`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    if (deptIssueCount > 0) {
      const error = `${deptIssueCount} stakeholders reference master departments from different organizations`
      console.error(`  ❌ ${error}`)
      errors.push(error)
    }

    // Test a few actual relationship queries to ensure they work
    console.log('  🔗 Testing relationship queries...')
    
    const stakeholderWithRelations = await prisma.stakeholder.findFirst({
      where: {
        OR: [
          { masterRoleId: { not: null } },
          { masterDepartmentId: { not: null } }
        ]
      },
      include: {
        masterRole: true,
        masterDepartment: true,
        project: {
          include: {
            organization: true
          }
        }
      }
    })

    if (stakeholderWithRelations) {
      console.log(`  ✅ Successfully queried stakeholder relations for: ${stakeholderWithRelations.name}`)
    }

    if (errors.length === 0) {
      console.log('  ✅ Integrity validation passed')
    }

    return { passed: errors.length === 0, errors }

  } catch (error) {
    const errorMsg = `Integrity validation failed: ${error}`
    console.error(`  ❌ ${errorMsg}`)
    errors.push(errorMsg)
    return { passed: false, errors }
  }
}

/**
 * Main validation function
 */
async function validateMigration(): Promise<ValidationResults> {
  console.log('🔍 Starting migration validation...\n')

  try {
    const [schemaValidation, dataValidation, integrityValidation] = await Promise.all([
      validateSchema(),
      validateData(),
      validateIntegrity()
    ])

    const results: ValidationResults = {
      schemaValidation,
      dataValidation,
      integrityValidation
    }

    // Summary
    console.log('\n📊 Validation Summary:')
    console.log(`  Schema: ${schemaValidation.passed ? '✅ PASSED' : '❌ FAILED'}`)
    console.log(`  Data: ${dataValidation.passed ? '✅ PASSED' : '❌ FAILED'}`)
    console.log(`  Integrity: ${integrityValidation.passed ? '✅ PASSED' : '❌ FAILED'}`)

    const overallPassed = schemaValidation.passed && dataValidation.passed && integrityValidation.passed

    if (overallPassed) {
      console.log('\n🎉 Migration validation PASSED! ✅')
      console.log('The role/department migration was successful.')
    } else {
      console.log('\n❌ Migration validation FAILED!')
      console.log('Please review the errors above and fix the issues.')
      
      // List all errors
      const allErrors = [
        ...schemaValidation.errors,
        ...dataValidation.errors,
        ...integrityValidation.errors
      ]
      
      console.log('\n🚨 All Errors:')
      allErrors.forEach((error, index) => {
        console.log(`  ${index + 1}. ${error}`)
      })
    }

    return results

  } catch (error) {
    console.error('💥 Critical validation error:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI execution
async function main() {
  const results = await validateMigration()
  
  // Exit with appropriate code
  const success = results.schemaValidation.passed && 
                  results.dataValidation.passed && 
                  results.integrityValidation.passed
  
  process.exit(success ? 0 : 1)
}

// Export for use in other scripts
export { validateMigration, validateSchema, validateData, validateIntegrity }

// Run if called directly
if (require.main === module) {
  main().catch((error) => {
    console.error('💥 Validation script failed:', error)
    process.exit(1)
  })
}