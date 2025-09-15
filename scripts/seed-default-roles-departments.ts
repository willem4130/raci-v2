#!/usr/bin/env tsx

/**
 * Seed script to populate default roles and departments
 * 
 * This script creates the default master roles and departments
 * from the hardcoded values in lib/types/stakeholder.ts
 */

import { PrismaClient } from '@prisma/client'
import { STAKEHOLDER_ROLES, STAKEHOLDER_DEPARTMENTS } from '@/lib/types/stakeholder'

const prisma = new PrismaClient()

// Default role definitions with display names and descriptions
const DEFAULT_ROLES = [
  {
    key: 'project_manager',
    name: 'Project Manager',
    description: 'Responsible for planning, executing, and closing projects',
    color: '#3B82F6'
  },
  {
    key: 'team_lead',
    name: 'Team Lead',
    description: 'Leads and manages a team of professionals',
    color: '#8B5CF6'
  },
  {
    key: 'developer',
    name: 'Developer',
    description: 'Designs, codes, and maintains software applications',
    color: '#22C55E'
  },
  {
    key: 'analyst',
    name: 'Analyst',
    description: 'Analyzes data and business requirements',
    color: '#EAB308'
  },
  {
    key: 'designer',
    name: 'Designer',
    description: 'Creates user interfaces and user experiences',
    color: '#EC4899'
  },
  {
    key: 'qa_engineer',
    name: 'QA Engineer',
    description: 'Ensures software quality through testing',
    color: '#F97316'
  },
  {
    key: 'architect',
    name: 'Architect',
    description: 'Designs system architecture and technical solutions',
    color: '#6B7280'
  },
  {
    key: 'business_owner',
    name: 'Business Owner',
    description: 'Owns business requirements and decisions',
    color: '#14B8A6'
  },
  {
    key: 'consultant',
    name: 'Consultant',
    description: 'Provides expert advice and guidance',
    color: '#F59E0B'
  },
  {
    key: 'other',
    name: 'Other',
    description: 'Other role not listed above',
    color: '#6B7280'
  }
]

// Default department definitions with display names and descriptions
const DEFAULT_DEPARTMENTS = [
  {
    key: 'engineering',
    name: 'Engineering',
    description: 'Software development and technical implementation',
    color: '#3B82F6'
  },
  {
    key: 'product',
    name: 'Product',
    description: 'Product strategy, management, and development',
    color: '#8B5CF6'
  },
  {
    key: 'design',
    name: 'Design',
    description: 'User experience and interface design',
    color: '#EC4899'
  },
  {
    key: 'marketing',
    name: 'Marketing',
    description: 'Marketing campaigns, branding, and promotion',
    color: '#EF4444'
  },
  {
    key: 'sales',
    name: 'Sales',
    description: 'Customer acquisition and revenue generation',
    color: '#22C55E'
  },
  {
    key: 'hr',
    name: 'Human Resources',
    description: 'People management and organizational development',
    color: '#EAB308'
  },
  {
    key: 'finance',
    name: 'Finance',
    description: 'Financial planning, analysis, and management',
    color: '#F97316'
  },
  {
    key: 'operations',
    name: 'Operations',
    description: 'Business operations and process management',
    color: '#6B7280'
  },
  {
    key: 'legal',
    name: 'Legal',
    description: 'Legal compliance and risk management',
    color: '#14B8A6'
  },
  {
    key: 'other',
    name: 'Other',
    description: 'Other department not listed above',
    color: '#6B7280'
  }
]

async function seedDefaultRolesAndDepartments(organizationId?: string) {
  console.log('🌱 Starting default roles and departments seeding...')

  try {
    // Get all organizations or use specific one
    const organizations = organizationId 
      ? await prisma.organization.findMany({ where: { id: organizationId } })
      : await prisma.organization.findMany()

    if (organizations.length === 0) {
      console.log('⚠️  No organizations found. Creating default organization...')
      
      const defaultOrg = await prisma.organization.create({
        data: {
          name: 'Default Organization',
          slug: 'default-org',
          description: 'Default organization for RACI system'
        }
      })
      
      organizations.push(defaultOrg)
      console.log(`✅ Created default organization: ${defaultOrg.name}`)
    }

    for (const org of organizations) {
      console.log(`\n📋 Processing organization: ${org.name} (${org.id})`)

      // Seed master roles
      console.log('  📝 Seeding master roles...')
      let rolesCreated = 0
      let rolesSkipped = 0

      for (const roleData of DEFAULT_ROLES) {
        try {
          // Check if role already exists
          const existingRole = await prisma.masterRole.findFirst({
            where: {
              organizationId: org.id,
              name: roleData.name
            }
          })

          if (existingRole) {
            rolesSkipped++
            continue
          }

          await prisma.masterRole.create({
            data: {
              name: roleData.name,
              description: roleData.description,
              color: roleData.color,
              isDefault: true,
              isActive: true,
              organizationId: org.id
            }
          })
          rolesCreated++
        } catch (error) {
          console.error(`    ❌ Failed to create role ${roleData.name}:`, error)
        }
      }

      console.log(`  ✅ Roles: ${rolesCreated} created, ${rolesSkipped} skipped`)

      // Seed master departments
      console.log('  📝 Seeding master departments...')
      let departmentsCreated = 0
      let departmentsSkipped = 0

      for (const deptData of DEFAULT_DEPARTMENTS) {
        try {
          // Check if department already exists
          const existingDept = await prisma.masterDepartment.findFirst({
            where: {
              organizationId: org.id,
              name: deptData.name
            }
          })

          if (existingDept) {
            departmentsSkipped++
            continue
          }

          await prisma.masterDepartment.create({
            data: {
              name: deptData.name,
              description: deptData.description,
              color: deptData.color,
              isDefault: true,
              isActive: true,
              organizationId: org.id
            }
          })
          departmentsCreated++
        } catch (error) {
          console.error(`    ❌ Failed to create department ${deptData.name}:`, error)
        }
      }

      console.log(`  ✅ Departments: ${departmentsCreated} created, ${departmentsSkipped} skipped`)
    }

    console.log('\n🎉 Default roles and departments seeding completed successfully!')

  } catch (error) {
    console.error('❌ Error during seeding:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

// CLI execution
async function main() {
  const organizationId = process.argv[2] // Optional organization ID argument
  
  if (organizationId) {
    console.log(`🎯 Seeding for specific organization: ${organizationId}`)
  } else {
    console.log('🌍 Seeding for all organizations')
  }

  await seedDefaultRolesAndDepartments(organizationId)
}

// Export for use in other scripts
export { seedDefaultRolesAndDepartments, DEFAULT_ROLES, DEFAULT_DEPARTMENTS }

// Run if called directly
if (require.main === module) {
  main()
    .catch((error) => {
      console.error('💥 Script failed:', error)
      process.exit(1)
    })
}