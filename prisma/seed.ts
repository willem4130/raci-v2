import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting seed...')

  // Create organizations
  const scexOrg = await prisma.organization.create({
    data: {
      name: 'SCEX',
      slug: 'scex',
      description: 'SCEX organization for RACI matrix management',
      domain: 'scex.nl',
      settings: {
        theme: {
          primary: '#0693e3',
          secondary: '#9b51e0',
          gradient: '135deg'
        }
      }
    }
  })

  const demoOrg = await prisma.organization.create({
    data: {
      name: 'Demo Corporation',
      slug: 'demo-corp',
      description: 'Demo organization for testing RACI matrices',
      domain: 'demo.com'
    }
  })

  // Create users
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@scex.nl',
      name: 'Admin User',
      role: 'admin',
      organizationId: scexOrg.id
    }
  })

  const projectManager = await prisma.user.create({
    data: {
      email: 'pm@scex.nl',
      name: 'Project Manager',
      role: 'member',
      organizationId: scexOrg.id
    }
  })

  const developer = await prisma.user.create({
    data: {
      email: 'dev@scex.nl',
      name: 'Lead Developer',
      role: 'member',
      organizationId: scexOrg.id
    }
  })

  // Create demo project
  const webAppProject = await prisma.project.create({
    data: {
      name: 'RACI Matrix Web Application',
      description: 'Development of modern RACI matrix application with real-time collaboration',
      status: 'active',
      organizationId: scexOrg.id,
      createdById: adminUser.id,
      settings: {
        enableRealTime: true,
        enforceRaciRules: true,
        allowBulkEdit: true
      }
    }
  })

  // Create stakeholders
  const stakeholders = await Promise.all([
    prisma.stakeholder.create({
      data: {
        name: 'Project Manager',
        email: 'pm@scex.nl',
        role: 'Project Manager',
        department: 'PMO',
        team: 'Management',
        color: '#0693e3',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.stakeholder.create({
      data: {
        name: 'Lead Developer',
        email: 'dev@scex.nl',
        role: 'Tech Lead',
        department: 'Engineering',
        team: 'Development',
        color: '#9b51e0',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.stakeholder.create({
      data: {
        name: 'UI/UX Designer',
        email: 'designer@scex.nl',
        role: 'Senior Designer',
        department: 'Design',
        team: 'Creative',
        color: '#ff6b6b',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.stakeholder.create({
      data: {
        name: 'QA Engineer',
        email: 'qa@scex.nl',
        role: 'Quality Assurance',
        department: 'Engineering',
        team: 'QA',
        color: '#51cf66',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.stakeholder.create({
      data: {
        name: 'Business Analyst',
        email: 'ba@scex.nl',
        role: 'Senior BA',
        department: 'Business',
        team: 'Analysis',
        color: '#ffd43b',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.stakeholder.create({
      data: {
        name: 'DevOps Engineer',
        email: 'devops@scex.nl',
        role: 'DevOps Lead',
        department: 'Engineering',
        team: 'Infrastructure',
        color: '#845ef7',
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    })
  ])

  // Create tasks/deliverables
  const tasks = await Promise.all([
    prisma.task.create({
      data: {
        name: 'Requirements Gathering',
        description: 'Gather and document functional and non-functional requirements',
        category: 'Analysis',
        priority: 'high',
        status: 'completed',
        order: 1,
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Database Schema Design',
        description: 'Design normalized PostgreSQL schema with Prisma',
        category: 'Architecture',
        priority: 'high',
        status: 'in_progress',
        order: 2,
        projectId: webAppProject.id,
        createdById: developer.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'UI/UX Wireframes',
        description: 'Create wireframes and mockups for RACI matrix interface',
        category: 'Design',
        priority: 'high',
        status: 'pending',
        order: 3,
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Frontend Implementation',
        description: 'Build React components with drag-and-drop functionality',
        category: 'Development',
        priority: 'high',
        status: 'pending',
        order: 4,
        projectId: webAppProject.id,
        createdById: developer.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'API Development',
        description: 'Create tRPC APIs for RACI matrix operations',
        category: 'Development',
        priority: 'high',
        status: 'pending',
        order: 5,
        projectId: webAppProject.id,
        createdById: developer.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Real-time Collaboration',
        description: 'Implement WebSocket-based real-time editing',
        category: 'Development',
        priority: 'medium',
        status: 'pending',
        order: 6,
        projectId: webAppProject.id,
        createdById: developer.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Testing & QA',
        description: 'Unit, integration, and E2E testing',
        category: 'Quality Assurance',
        priority: 'high',
        status: 'pending',
        order: 7,
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Deployment Setup',
        description: 'Configure CI/CD pipeline and Vercel deployment',
        category: 'DevOps',
        priority: 'medium',
        status: 'pending',
        order: 8,
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'Export Functionality',
        description: 'Implement Excel, PDF, and CSV export features',
        category: 'Features',
        priority: 'medium',
        status: 'pending',
        order: 9,
        projectId: webAppProject.id,
        createdById: developer.id
      }
    }),
    prisma.task.create({
      data: {
        name: 'User Documentation',
        description: 'Create user guides and API documentation',
        category: 'Documentation',
        priority: 'low',
        status: 'pending',
        order: 10,
        projectId: webAppProject.id,
        createdById: adminUser.id
      }
    })
  ])

  // Create RACI assignments with proper RACI rules
  const raciAssignments = [
    // Requirements Gathering
    { taskId: tasks[0].id, stakeholderId: stakeholders[4].id, role: 'A' }, // BA - Accountable
    { taskId: tasks[0].id, stakeholderId: stakeholders[0].id, role: 'R' }, // PM - Responsible
    { taskId: tasks[0].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Lead Dev - Consulted
    { taskId: tasks[0].id, stakeholderId: stakeholders[2].id, role: 'C' }, // Designer - Consulted
    
    // Database Schema Design
    { taskId: tasks[1].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Lead Dev - Accountable
    { taskId: tasks[1].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Lead Dev - Responsible
    { taskId: tasks[1].id, stakeholderId: stakeholders[0].id, role: 'C' }, // PM - Consulted
    { taskId: tasks[1].id, stakeholderId: stakeholders[4].id, role: 'I' }, // BA - Informed
    
    // UI/UX Wireframes
    { taskId: tasks[2].id, stakeholderId: stakeholders[2].id, role: 'A' }, // Designer - Accountable
    { taskId: tasks[2].id, stakeholderId: stakeholders[2].id, role: 'R' }, // Designer - Responsible
    { taskId: tasks[2].id, stakeholderId: stakeholders[4].id, role: 'C' }, // BA - Consulted
    { taskId: tasks[2].id, stakeholderId: stakeholders[0].id, role: 'C' }, // PM - Consulted
    { taskId: tasks[2].id, stakeholderId: stakeholders[1].id, role: 'I' }, // Lead Dev - Informed
    
    // Frontend Implementation
    { taskId: tasks[3].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Lead Dev - Accountable
    { taskId: tasks[3].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Lead Dev - Responsible
    { taskId: tasks[3].id, stakeholderId: stakeholders[2].id, role: 'C' }, // Designer - Consulted
    { taskId: tasks[3].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // API Development
    { taskId: tasks[4].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Lead Dev - Accountable
    { taskId: tasks[4].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Lead Dev - Responsible
    { taskId: tasks[4].id, stakeholderId: stakeholders[4].id, role: 'C' }, // BA - Consulted
    { taskId: tasks[4].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // Real-time Collaboration
    { taskId: tasks[5].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Lead Dev - Accountable
    { taskId: tasks[5].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Lead Dev - Responsible
    { taskId: tasks[5].id, stakeholderId: stakeholders[5].id, role: 'C' }, // DevOps - Consulted
    { taskId: tasks[5].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // Testing & QA
    { taskId: tasks[6].id, stakeholderId: stakeholders[3].id, role: 'A' }, // QA - Accountable
    { taskId: tasks[6].id, stakeholderId: stakeholders[3].id, role: 'R' }, // QA - Responsible
    { taskId: tasks[6].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Lead Dev - Consulted
    { taskId: tasks[6].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // Deployment Setup
    { taskId: tasks[7].id, stakeholderId: stakeholders[5].id, role: 'A' }, // DevOps - Accountable
    { taskId: tasks[7].id, stakeholderId: stakeholders[5].id, role: 'R' }, // DevOps - Responsible
    { taskId: tasks[7].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Lead Dev - Consulted
    { taskId: tasks[7].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // Export Functionality
    { taskId: tasks[8].id, stakeholderId: stakeholders[1].id, role: 'A' }, // Lead Dev - Accountable
    { taskId: tasks[8].id, stakeholderId: stakeholders[1].id, role: 'R' }, // Lead Dev - Responsible
    { taskId: tasks[8].id, stakeholderId: stakeholders[4].id, role: 'C' }, // BA - Consulted
    { taskId: tasks[8].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
    
    // User Documentation
    { taskId: tasks[9].id, stakeholderId: stakeholders[4].id, role: 'A' }, // BA - Accountable
    { taskId: tasks[9].id, stakeholderId: stakeholders[4].id, role: 'R' }, // BA - Responsible
    { taskId: tasks[9].id, stakeholderId: stakeholders[1].id, role: 'C' }, // Lead Dev - Consulted
    { taskId: tasks[9].id, stakeholderId: stakeholders[0].id, role: 'I' }, // PM - Informed
  ]

  // Note: Remove duplicate assignments (same stakeholder can't have both A and R for same task)
  const validAssignments = raciAssignments.filter((assignment, index) => {
    // Find if there's a conflicting assignment (same task + stakeholder but different role)
    const conflictIndex = raciAssignments.findIndex((other, otherIndex) => 
      otherIndex < index && 
      other.taskId === assignment.taskId && 
      other.stakeholderId === assignment.stakeholderId
    )
    return conflictIndex === -1
  })

  await Promise.all(
    validAssignments.map(assignment =>
      prisma.raciAssignment.create({ data: assignment })
    )
  )

  // Create sample templates
  await prisma.template.create({
    data: {
      name: 'Software Development Project',
      description: 'Standard RACI template for software development projects',
      category: 'software_development',
      isPublic: true,
      data: {
        stakeholderRoles: [
          'Project Manager',
          'Tech Lead',
          'Developer',
          'QA Engineer',
          'Business Analyst',
          'DevOps Engineer'
        ],
        taskCategories: [
          'Requirements',
          'Design',
          'Development',
          'Testing',
          'Deployment',
          'Documentation'
        ],
        defaultTasks: [
          'Requirements Gathering',
          'Technical Design',
          'Database Design',
          'Frontend Development',
          'Backend Development',
          'API Development',
          'Unit Testing',
          'Integration Testing',
          'Deployment Setup',
          'User Documentation'
        ]
      }
    }
  })

  await prisma.template.create({
    data: {
      name: 'Marketing Campaign',
      description: 'RACI template for marketing campaign execution',
      category: 'marketing',
      isPublic: true,
      data: {
        stakeholderRoles: [
          'Marketing Manager',
          'Creative Director',
          'Content Writer',
          'Graphic Designer',
          'Social Media Manager',
          'Analytics Specialist'
        ],
        taskCategories: [
          'Strategy',
          'Creative',
          'Content',
          'Execution',
          'Analysis'
        ],
        defaultTasks: [
          'Campaign Strategy',
          'Target Audience Research',
          'Creative Concept',
          'Content Creation',
          'Design Assets',
          'Campaign Launch',
          'Social Media Execution',
          'Performance Analysis'
        ]
      }
    }
  })

  // Create sample comments
  await prisma.comment.create({
    data: {
      content: 'Requirements gathering is complete. All functional requirements documented and approved by stakeholders.',
      taskId: tasks[0].id,
      stakeholderId: stakeholders[4].id,
      authorId: projectManager.id
    }
  })

  await prisma.comment.create({
    data: {
      content: 'Database schema design is in progress. Using PostgreSQL with Prisma for type safety.',
      taskId: tasks[1].id,
      stakeholderId: stakeholders[1].id,
      authorId: developer.id
    }
  })

  // Create audit log entries
  await prisma.auditLog.create({
    data: {
      action: 'CREATE',
      entityType: 'project',
      entityId: webAppProject.id,
      newValues: {
        name: 'RACI Matrix Web Application',
        status: 'active'
      },
      userId: adminUser.id,
      projectId: webAppProject.id
    }
  })

  console.log('✅ Seed completed successfully!')
  console.log(`📊 Created:`)
  console.log(`   • ${2} organizations`)
  console.log(`   • ${3} users`) 
  console.log(`   • ${1} project`)
  console.log(`   • ${stakeholders.length} stakeholders`)
  console.log(`   • ${tasks.length} tasks`)
  console.log(`   • ${validAssignments.length} RACI assignments`)
  console.log(`   • ${2} templates`)
  console.log(`   • ${2} comments`)
  console.log(`   • ${1} audit log entry`)
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error('❌ Seed failed:', e)
    await prisma.$disconnect()
    process.exit(1)
  })