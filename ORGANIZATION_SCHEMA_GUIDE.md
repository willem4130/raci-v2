# Organization Management Database Schema

<metadata>
purpose: Database schema documentation for organization management system
type: database
language: Prisma/PostgreSQL
dependencies: Prisma, PostgreSQL
last-updated: 2025-09-15
</metadata>

<overview>
The organization management system uses a hierarchical structure with Organizations at the top level, containing Users and Projects. Organizations support dynamic creation through project workflows and automatic cleanup when empty.
</overview>

<functions>
<function name="Organization.findMany">
  <signature>Organization.findMany(options?) -> Promise&lt;Organization[]&gt;</signature>
  <purpose>Retrieve organizations with optional filtering and sorting</purpose>
  <parameters>
    <param name="where" type="object" required="false">Filter conditions</param>
    <param name="orderBy" type="object" required="false">Sort configuration</param>
    <param name="include" type="object" required="false">Related data to include</param>
  </parameters>
  <returns>Array of organization records with optional relations</returns>
  <examples>
    <example>
      <input>
        prisma.organization.findMany({
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' }
        })
      </input>
      <output>[{id: 'org1', name: 'Acme Corp', slug: 'acme-corp'}]</output>
    </example>
  </examples>
  <errors>
    <error type="DatabaseError">When connection fails or query is malformed</error>
  </errors>
</function>

<function name="Organization.create">
  <signature>Organization.create(data) -> Promise&lt;Organization&gt;</signature>
  <purpose>Create new organization with auto-generated slug</purpose>
  <parameters>
    <param name="name" type="string" required="true">Organization name</param>
    <param name="description" type="string" required="false">Organization description</param>
    <param name="domain" type="string" required="false">Email domain</param>
    <param name="settings" type="Json" required="false">Configuration settings</param>
  </parameters>
  <returns>Created organization record</returns>
  <examples>
    <example>
      <input>
        prisma.organization.create({
          data: {
            name: 'New Client Corp',
            slug: 'new-client-corp',
            description: 'Technology consulting firm'
          }
        })
      </input>
      <output>{id: 'cuid123', name: 'New Client Corp', slug: 'new-client-corp'}</output>
    </example>
  </examples>
  <errors>
    <error type="UniqueConstraintError">When slug already exists</error>
    <error type="ValidationError">When name is empty or too long</error>
  </errors>
</function>

<function name="Project.count">
  <signature>Project.count({where: {organizationId}}) -> Promise&lt;number&gt;</signature>
  <purpose>Count projects for organization cleanup logic</purpose>
  <parameters>
    <param name="organizationId" type="string" required="true">Organization CUID</param>
  </parameters>
  <returns>Number of projects in organization</returns>
  <examples>
    <example>
      <input>
        prisma.project.count({
          where: { organizationId: 'org123' }
        })
      </input>
      <output>3</output>
    </example>
  </examples>
  <errors>
    <error type="DatabaseError">When organization ID is invalid</error>
  </errors>
</function>
</functions>

<configuration>
<setting name="ORGANIZATION_NAME_MAX_LENGTH" type="number" default="200">
  Maximum characters allowed in organization name
</setting>
<setting name="SLUG_GENERATION_STRATEGY" type="string" default="kebab-case">
  Strategy for auto-generating organization slugs from names
</setting>
<setting name="CASCADE_DELETE_ENABLED" type="boolean" default="true">
  Whether to cascade delete users/projects when organization is deleted
</setting>
</configuration>

<patterns>
<pattern name="organization-model">
  ```prisma
  model Organization {
    id                String             @id @default(cuid())
    name              String             // Required: organization display name
    slug              String             @unique // URL-friendly identifier
    description       String?            // Optional description
    domain            String?            // Email domain for user matching
    settings          Json?              // Flexible configuration storage
    createdAt         DateTime           @default(now())
    updatedAt         DateTime           @updatedAt

    // Relations
    masterDepartments MasterDepartment[] // Organization-wide departments
    masterRoles       MasterRole[]       // Organization-wide roles
    projects          Project[]          // Projects owned by organization
    users             User[]             // Users belonging to organization

    @@map("organizations")
  }
  ```
</pattern>

<pattern name="project-organization-relationship">
  ```prisma
  model Project {
    id             String       @id @default(cuid())
    name           String
    description    String?
    status         String       @default("active")
    settings       Json?
    organizationId String       // Required foreign key
    createdById    String
    createdAt      DateTime     @default(now())
    updatedAt      DateTime     @updatedAt

    // Relations
    createdBy      User         @relation(fields: [createdById], references: [id])
    organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

    // Other relations...
    stakeholders   Stakeholder[]
    tasks          Task[]

    @@index([organizationId]) // Index for efficient organization queries
    @@map("projects")
  }
  ```
</pattern>

<pattern name="user-organization-relationship">
  ```prisma
  model User {
    id             String       @id @default(cuid())
    email          String       @unique
    name           String?
    avatar         String?
    role           String       @default("member")
    isActive       Boolean      @default(true)
    organizationId String       // Required foreign key
    createdAt      DateTime     @default(now())
    updatedAt      DateTime     @updatedAt

    // Relations
    organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
    projects       Project[]    // Projects created by user

    @@index([organizationId])
    @@map("users")
  }
  ```
</pattern>

<pattern name="auto-cleanup-query">
  ```typescript
  // Query to find organizations with no projects for cleanup
  const emptyOrganizations = await prisma.organization.findMany({
    where: {
      projects: {
        none: {} // Organizations with zero projects
      },
      slug: {
        not: 'default-org' // Preserve default organization
      }
    },
    select: {
      id: true,
      name: true,
      createdAt: true
    }
  });

  // Delete empty organizations (cascades to users)
  for (const org of emptyOrganizations) {
    await prisma.organization.delete({
      where: { id: org.id }
    });
  }
  ```
</pattern>

<pattern name="organization-creation-with-slug">
  ```typescript
  // Create organization with auto-generated slug
  const createOrganization = async (name: string) => {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    try {
      return await prisma.organization.create({
        data: {
          name,
          slug,
          description: `Organization for ${name}`,
        }
      });
    } catch (error) {
      if (error.code === 'P2002') { // Unique constraint violation
        // Handle duplicate slug by appending timestamp
        const uniqueSlug = `${slug}-${Date.now()}`;
        return await prisma.organization.create({
          data: {
            name,
            slug: uniqueSlug,
          }
        });
      }
      throw error;
    }
  };
  ```
</pattern>

<pattern name="project-count-check">
  ```typescript
  // Check if organization can be safely deleted
  const canDeleteOrganization = async (organizationId: string) => {
    const projectCount = await prisma.project.count({
      where: { organizationId }
    });

    const userCount = await prisma.user.count({
      where: { organizationId }
    });

    return {
      canDelete: projectCount === 0 && userCount === 0,
      projectCount,
      userCount,
      blockers: [
        ...(projectCount > 0 ? [`${projectCount} active projects`] : []),
        ...(userCount > 0 ? [`${userCount} users`] : [])
      ]
    };
  };
  ```
</pattern>

<pattern name="efficient-organization-queries">
  ```typescript
  // Optimized query for organization dropdown
  const getOrganizationsForDropdown = async () => {
    return await prisma.organization.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: {
            projects: true // Include project count for UI
          }
        }
      },
      orderBy: [
        { name: 'asc' }
      ]
    });
  };

  // Query with project statistics
  const getOrganizationWithStats = async (id: string) => {
    return await prisma.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            projects: true,
            users: true,
            masterRoles: true,
            masterDepartments: true
          }
        },
        projects: {
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true
          },
          orderBy: { createdAt: 'desc' },
          take: 5 // Recent projects
        }
      }
    });
  };
  ```
</pattern>
</patterns>