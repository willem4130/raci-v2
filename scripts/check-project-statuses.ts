#!/usr/bin/env ts-node

/**
 * Project Status Checker
 *
 * This script checks what project statuses exist in the database
 * and identifies any invalid ones that don't match the schema.
 */

import { PrismaClient } from '@prisma/client'
import { ProjectStatusSchema } from '../lib/validation/schemas.js'

const prisma = new PrismaClient()

async function checkProjectStatuses() {
  console.log('🔍 Checking project statuses...\n')

  try {
    // Get all unique project statuses
    const statusResults = await prisma.$queryRaw<Array<{ status: string; count: number }>>`
      SELECT status, COUNT(*) as count
      FROM projects
      GROUP BY status
      ORDER BY count DESC
    `

    console.log('📊 Current project statuses in database:')
    console.log('='.repeat(50))

    const validStatuses = ProjectStatusSchema._def.values
    const invalidStatuses: string[] = []

    statusResults.forEach(result => {
      const isValid = validStatuses.includes(result.status as any)
      const icon = isValid ? '✅' : '❌'
      console.log(`${icon} ${result.status}: ${result.count} projects`)

      if (!isValid) {
        invalidStatuses.push(result.status)
      }
    })

    if (invalidStatuses.length > 0) {
      console.log('\n🚨 INVALID STATUSES FOUND:')
      console.log('='.repeat(30))

      for (const status of invalidStatuses) {
        const projects = await prisma.project.findMany({
          where: { status },
          select: {
            id: true,
            name: true,
            status: true,
            organization: {
              select: {
                name: true,
                slug: true
              }
            }
          }
        })

        console.log(`\n❌ Status "${status}" (${projects.length} projects):`)
        projects.forEach(project => {
          console.log(`   - ${project.name} (${project.organization?.name || 'No org'})`)
        })
      }

      console.log('\n💡 Recommendations:')
      console.log('   1. Add "archived" to ProjectStatusSchema in schemas.ts')
      console.log('   2. OR migrate "archived" projects to "completed" status')
      console.log('   3. Update all project queries to handle the new status')

      return false
    } else {
      console.log('\n✅ All project statuses are valid!')
      return true
    }

  } catch (error) {
    console.error('❌ Error checking project statuses:', error)
    return false
  } finally {
    await prisma.$disconnect()
  }
}

// Main execution
async function main() {
  console.log('🚀 Project Status Checker')
  console.log('='.repeat(25))

  const isValid = await checkProjectStatuses()
  process.exit(isValid ? 0 : 1)
}

// Run if this is the main module
main().catch(console.error)