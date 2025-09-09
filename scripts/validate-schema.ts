import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function validateSchema() {
  console.log('🔍 Validating database schema...')
  
  try {
    // Test basic connectivity
    await prisma.$connect()
    console.log('✅ Database connection successful')

    // Test that all models can be queried
    const models = [
      'organization',
      'user', 
      'project',
      'stakeholder',
      'task',
      'raciAssignment',
      'template',
      'comment',
      'auditLog'
    ]

    for (const model of models) {
      try {
        await (prisma as any)[model].findMany({ take: 1 })
        console.log(`✅ Model '${model}' is accessible`)
      } catch (error) {
        console.error(`❌ Model '${model}' failed:`, error)
        throw error
      }
    }

    // Test RACI constraints
    console.log('\n🔍 Testing RACI business rules...')
    
    const organizations = await prisma.organization.findMany({ take: 1 })
    if (organizations.length === 0) {
      console.log('ℹ️  No data found - run seed script first: npm run db:seed')
      return
    }

    const projects = await prisma.project.findMany({ take: 1 })
    const tasks = await prisma.task.findMany({ take: 3 })
    const stakeholders = await prisma.stakeholder.findMany({ take: 3 })

    console.log(`✅ Found ${projects.length} project(s)`)
    console.log(`✅ Found ${tasks.length} task(s)`)  
    console.log(`✅ Found ${stakeholders.length} stakeholder(s)`)

    // Test RACI assignments
    const raciAssignments = await prisma.raciAssignment.findMany({
      include: {
        task: { select: { name: true } },
        stakeholder: { select: { name: true } }
      },
      take: 5
    })

    console.log(`✅ Found ${raciAssignments.length} RACI assignment(s)`)
    
    if (raciAssignments.length > 0) {
      console.log('\n📋 Sample RACI assignments:')
      raciAssignments.forEach(assignment => {
        console.log(`   ${assignment.role}: ${assignment.stakeholder.name} → ${assignment.task.name}`)
      })
    }

    // Validate RACI rules
    console.log('\n🔍 Validating RACI rules...')
    
    // Check for tasks with multiple Accountable assignments (should not exist)
    const tasksWithMultipleAccountable = await prisma.task.findMany({
      include: {
        raciAssignments: {
          where: { role: 'A' }
        }
      }
    })

    const invalidTasks = tasksWithMultipleAccountable.filter(
      task => task.raciAssignments.length > 1
    )

    if (invalidTasks.length > 0) {
      console.error('❌ Found tasks with multiple Accountable assignments:')
      invalidTasks.forEach(task => {
        console.error(`   Task: ${task.name} has ${task.raciAssignments.length} Accountable assignments`)
      })
    } else {
      console.log('✅ RACI rule validated: No tasks with multiple Accountable assignments')
    }

    // Check for tasks without Accountable assignments
    const tasksWithoutAccountable = await prisma.task.findMany({
      include: {
        raciAssignments: {
          where: { role: 'A' }
        }
      }
    })

    const orphanTasks = tasksWithoutAccountable.filter(
      task => task.raciAssignments.length === 0
    )

    if (orphanTasks.length > 0) {
      console.warn('⚠️  Found tasks without Accountable assignments:')
      orphanTasks.forEach(task => {
        console.warn(`   Task: ${task.name}`)
      })
    } else {
      console.log('✅ RACI rule validated: All tasks have Accountable assignments')
    }

    // Test indexes by running performance-critical queries
    console.log('\n🔍 Testing query performance (indexes)...')
    
    const start = Date.now()
    
    // Matrix query simulation - get all assignments for a project
    if (projects.length > 0) {
      const firstProject = projects[0]
      if (!firstProject) throw new Error('No project found')
      const projectId = firstProject.id
      await prisma.raciAssignment.findMany({
        where: {
          task: { projectId }
        },
        include: {
          task: { select: { name: true, category: true } },
          stakeholder: { select: { name: true, department: true } }
        }
      })
    }

    const queryTime = Date.now() - start
    console.log(`✅ Matrix query completed in ${queryTime}ms`)

    // Test audit log functionality  
    const auditLogs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 3
    })
    console.log(`✅ Found ${auditLogs.length} audit log entries`)

    // Test templates
    const templates = await prisma.template.findMany({
      where: { isPublic: true }
    })
    console.log(`✅ Found ${templates.length} public templates`)

    console.log('\n🎉 Schema validation completed successfully!')
    console.log('\n📊 Summary:')
    console.log(`   • Organizations: ${organizations.length}`)
    console.log(`   • Projects: ${projects.length}`)
    console.log(`   • Tasks: ${tasks.length}`)
    console.log(`   • Stakeholders: ${stakeholders.length}`)
    console.log(`   • RACI Assignments: ${raciAssignments.length}`)
    console.log(`   • Templates: ${templates.length}`)
    console.log(`   • Audit Logs: ${auditLogs.length}`)

  } catch (error) {
    console.error('❌ Schema validation failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

validateSchema()