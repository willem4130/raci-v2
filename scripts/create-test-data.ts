#!/usr/bin/env tsx

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function createSampleData() {
  console.log('🔧 Creating sample data for migration testing...')
  
  try {
    // Get the default organization
    const org = await prisma.organization.findFirst()
    if (!org) throw new Error('No organization found')
    console.log('🏢 Found organization:', org.name)
    
    // Create a test user
    console.log('👤 Creating test user...')
    let user
    try {
      user = await prisma.user.create({
        data: {
          email: 'admin@example.com',
          name: 'System Admin',
          role: 'admin',
          organizationId: org.id
        }
      })
      console.log('✅ Created user:', user.name)
    } catch (error) {
      // User might already exist
      user = await prisma.user.findFirst({
        where: { email: 'admin@example.com' }
      })
      console.log('✅ Using existing user:', user?.name)
    }
    
    if (!user) {
      throw new Error('Could not create or find test user')
    }
    
    // Create a sample project
    console.log('📋 Creating sample project...')
    let project
    try {
      project = await prisma.project.create({
        data: {
          name: 'Sample RACI Project',
          description: 'Test project for role/department migration',
          organizationId: org.id,
          createdById: user.id
        }
      })
      console.log('✅ Created project:', project.name)
    } catch (error) {
      project = await prisma.project.findFirst({
        where: { name: 'Sample RACI Project' }
      })
      console.log('✅ Using existing project:', project?.name)
    }
    
    if (!project) {
      throw new Error('Could not create or find test project')
    }
    
    // Create sample stakeholders with legacy role/department strings
    console.log('👥 Creating sample stakeholders with legacy data...')
    const stakeholders = [
      { name: 'Alice Johnson', role: 'Project Manager', department: 'Engineering', email: 'alice@example.com' },
      { name: 'Bob Smith', role: 'Developer', department: 'Tech', email: 'bob@example.com' },
      { name: 'Carol Davis', role: 'Designer', department: 'UX', email: 'carol@example.com' },
      { name: 'David Wilson', role: 'QA', department: 'Quality Assurance', email: 'david@example.com' },
      { name: 'Eve Brown', role: 'Business Analyst', department: 'Product', email: 'eve@example.com' },
      { name: 'Frank Miller', role: 'Tech Lead', department: 'Development', email: 'frank@example.com' }
    ]
    
    for (const stakeholder of stakeholders) {
      try {
        await prisma.stakeholder.create({
          data: {
            ...stakeholder,
            projectId: project.id,
            color: '#6B7280'
          }
        })
        console.log('  ✅ Created stakeholder:', stakeholder.name)
      } catch (error) {
        console.log('  ⚠️  Stakeholder already exists:', stakeholder.name)
      }
    }
    
    console.log('🎉 Sample data creation completed!')
    
  } catch (error) {
    console.error('❌ Error creating sample data:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  createSampleData().catch(console.error)
}

export { createSampleData }