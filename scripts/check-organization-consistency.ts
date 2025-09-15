#!/usr/bin/env ts-node

/**
 * Organization Data Consistency Check
 *
 * This script checks for inconsistencies between organization project counts
 * and the actual number of projects in the database.
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function checkOrganizationConsistency() {
  console.log('🔍 Checking organization data consistency...\n')

  try {
    // Get all organizations with their computed counts
    const organizations = await prisma.organization.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: {
            projects: true,
            users: true,
            masterRoles: true,
            masterDepartments: true,
          },
        },
      },
    })

    console.log(`Found ${organizations.length} organizations:\n`)

    // Check each organization's actual vs computed project count
    const inconsistencies: Array<{
      org: string
      slug: string
      computedCount: number
      actualCount: number
      actualProjects: Array<{ id: string; name: string; status: string }>
    }> = []

    for (const org of organizations) {
      // Get actual projects for this organization
      const actualProjects = await prisma.project.findMany({
        where: { organizationId: org.id },
        select: {
          id: true,
          name: true,
          status: true,
        },
      })

      const actualCount = actualProjects.length
      const computedCount = org._count.projects

      console.log(`📋 ${org.name} (@${org.slug}):`)
      console.log(`   Computed count: ${computedCount}`)
      console.log(`   Actual count: ${actualCount}`)
      console.log(`   Users: ${org._count.users}`)
      console.log(`   Roles: ${org._count.masterRoles}`)
      console.log(`   Departments: ${org._count.masterDepartments}`)

      if (actualCount !== computedCount) {
        console.log(`   ⚠️  INCONSISTENCY DETECTED!`)
        inconsistencies.push({
          org: org.name,
          slug: org.slug,
          computedCount,
          actualCount,
          actualProjects,
        })
      } else {
        console.log(`   ✅ Consistent`)
      }

      if (actualProjects.length > 0) {
        console.log(`   Projects:`)
        actualProjects.forEach(project => {
          console.log(`     - ${project.name} (${project.status})`)
        })
      }

      console.log('')
    }

    // Report inconsistencies
    if (inconsistencies.length > 0) {
      console.log('\n🚨 INCONSISTENCIES FOUND:')
      console.log('='.repeat(50))

      inconsistencies.forEach(({ org, slug, computedCount, actualCount, actualProjects }) => {
        console.log(`\n❌ ${org} (@${slug}):`)
        console.log(`   Expected: ${computedCount} projects`)
        console.log(`   Found: ${actualCount} projects`)
        console.log(`   Difference: ${actualCount - computedCount}`)

        if (actualProjects.length > 0) {
          console.log(`   Actual projects:`)
          actualProjects.forEach(project => {
            console.log(`     - ${project.id}: ${project.name} (${project.status})`)
          })
        }
      })

      console.log(`\n💡 Recommendations:`)
      console.log(`   1. Check for orphaned projects with incorrect organizationId`)
      console.log(`   2. Verify Prisma schema relationships are correct`)
      console.log(`   3. Consider running database migration or data cleanup`)
      console.log(`   4. Check for concurrent updates that may have caused inconsistency`)

      return false
    } else {
      console.log('✅ All organization counts are consistent!')
      return true
    }

  } catch (error) {
    console.error('❌ Error checking consistency:', error)
    return false
  } finally {
    await prisma.$disconnect()
  }
}

// Additional diagnostic queries
async function runDiagnostics() {
  console.log('\n🔧 Running diagnostic queries...\n')

  try {
    // Check for projects with invalid organizationId using raw query
    const orphanedProjectsRaw = await prisma.$queryRaw<Array<{ id: string; name: string; status: string }>>`
      SELECT id, name, status
      FROM projects
      WHERE "organizationId" IS NULL OR "organizationId" = ''
    `

    if (orphanedProjectsRaw.length > 0) {
      console.log(`⚠️  Found ${orphanedProjectsRaw.length} orphaned projects (no organization):`)
      orphanedProjectsRaw.forEach(project => {
        console.log(`   - ${project.id}: ${project.name} (${project.status})`)
      })
    } else {
      console.log('✅ No orphaned projects found')
    }

    // Check for projects with invalid organizationId by doing a raw query
    const projectsWithInvalidOrgRaw = await prisma.$queryRaw<Array<{ id: string; name: string; organizationId: string }>>`
      SELECT p.id, p.name, p."organizationId"
      FROM projects p
      LEFT JOIN organizations o ON p."organizationId" = o.id
      WHERE p."organizationId" IS NOT NULL AND o.id IS NULL
    `

    if (projectsWithInvalidOrgRaw.length > 0) {
      console.log(`\n⚠️  Found ${projectsWithInvalidOrgRaw.length} projects with invalid organizationId:`)
      projectsWithInvalidOrgRaw.forEach(project => {
        console.log(`   - ${project.id}: ${project.name} (orgId: ${project.organizationId})`)
      })
    } else {
      console.log('✅ No projects with invalid organizationId found')
    }

    // Total summary
    const totalProjects = await prisma.project.count()
    const totalOrgs = await prisma.organization.count()

    console.log(`\n📊 Database Summary:`)
    console.log(`   Total organizations: ${totalOrgs}`)
    console.log(`   Total projects: ${totalProjects}`)

  } catch (error) {
    console.error('❌ Error running diagnostics:', error)
  }
}

// Main execution
async function main() {
  console.log('🚀 Organization Consistency Checker')
  console.log('='.repeat(40))

  const isConsistent = await checkOrganizationConsistency()
  await runDiagnostics()

  process.exit(isConsistent ? 0 : 1)
}

// Run if this is the main module
main().catch(console.error)