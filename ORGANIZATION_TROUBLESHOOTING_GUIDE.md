# Organization Management Troubleshooting Guide

<metadata>
purpose: Troubleshooting guide for organization management feature issues
type: troubleshooting
language: TypeScript/PostgreSQL
dependencies: Prisma, tRPC, React
last-updated: 2025-09-15
</metadata>

<overview>
This guide covers common issues with the organization management feature including auto-cleanup problems, performance issues with large datasets, security concerns, and integration patterns for other components.
</overview>

<functions>
<function name="diagnoseOrganizationIssues">
  <signature>diagnoseOrganizationIssues() -> Promise&lt;DiagnosticReport&gt;</signature>
  <purpose>Run comprehensive diagnostics on organization management system</purpose>
  <parameters>
    No parameters required
  </parameters>
  <returns>Report with identified issues and recommended fixes</returns>
  <examples>
    <example>
      <input>await diagnoseOrganizationIssues()</input>
      <output>
        {
          status: 'issues_found',
          issues: ['orphaned_projects', 'missing_default_org'],
          recommendations: ['run_migration', 'create_default_org']
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="SystemError">When diagnostic tools cannot access database</error>
  </errors>
</function>

<function name="repairOrganizationData">
  <signature>repairOrganizationData(issues: string[]) -> Promise&lt;RepairResult&gt;</signature>
  <purpose>Automatically fix common organization data issues</purpose>
  <parameters>
    <param name="issues" type="string[]" required="true">List of issues to repair</param>
  </parameters>
  <returns>Results of repair operations</returns>
  <examples>
    <example>
      <input>repairOrganizationData(['orphaned_projects'])</input>
      <output>
        {
          repaired: 15,
          failed: 0,
          details: 'Moved 15 projects to default organization'
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="RepairError">When automatic repair fails</error>
  </errors>
</function>
</functions>

<configuration>
<setting name="AUTO_CLEANUP_INTERVAL" type="number" default="3600000">
  Interval in milliseconds for running auto-cleanup (1 hour default)
</setting>
<setting name="MAX_ORGANIZATIONS_PER_QUERY" type="number" default="100">
  Maximum organizations returned in single query for performance
</setting>
<setting name="ENABLE_DEBUG_LOGGING" type="boolean" default="false">
  Enable detailed logging for organization operations
</setting>
</configuration>

<patterns>
<pattern name="common-issue-1-auto-cleanup-not-working">
  ```typescript
  // Problem: Organizations not being auto-cleaned when empty
  // Symptoms: Organization dropdown shows many empty organizations

  // Diagnosis
  async function checkAutoCleanup() {
    const emptyOrgs = await prisma.organization.findMany({
      where: {
        projects: { none: {} },
        slug: { not: 'default-org' }
      },
      include: {
        _count: {
          select: { projects: true, users: true }
        }
      }
    });

    console.log(`Found ${emptyOrgs.length} empty organizations`);
    return emptyOrgs;
  }

  // Solution: Manual cleanup with verification
  async function manualCleanup() {
    const emptyOrgs = await checkAutoCleanup();

    for (const org of emptyOrgs) {
      // Double-check no users or projects
      const hasUsers = await prisma.user.count({
        where: { organizationId: org.id }
      });

      if (hasUsers === 0) {
        await prisma.organization.delete({
          where: { id: org.id }
        });
        console.log(`✅ Deleted empty organization: ${org.name}`);
      } else {
        console.log(`⚠️ Skipping ${org.name} - has ${hasUsers} users`);
      }
    }
  }
  ```
</pattern>

<pattern name="common-issue-2-dropdown-performance">
  ```typescript
  // Problem: Organization dropdown loads slowly with many organizations
  // Symptoms: UI freezes or takes >2 seconds to load

  // Diagnosis: Check organization count
  const orgCount = await prisma.organization.count();
  console.log(`Total organizations: ${orgCount}`);

  // Solution 1: Pagination for large datasets
  const getOrganizationsPaginated = async (search?: string) => {
    return await prisma.organization.findMany({
      where: search ? {
        name: { contains: search, mode: 'insensitive' }
      } : undefined,
      select: { id: true, name: true }, // Only needed fields
      orderBy: { name: 'asc' },
      take: 50 // Limit results
    });
  };

  // Solution 2: Implement search/filtering
  const OrganizationSelect = () => {
    const [search, setSearch] = useState('');
    const { data } = trpc.organizations.useQuery({ search });

    return (
      <div>
        <input
          type="text"
          placeholder="Search organizations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select>
          {data?.organizations?.map(org => (
            <option key={org.id} value={org.id}>{org.name}</option>
          ))}
        </select>
      </div>
    );
  };

  // Solution 3: Add database indexes
  // In Prisma schema:
  // @@index([name]) // For search performance
  ```
</pattern>

<pattern name="common-issue-3-missing-default-organization">
  ```typescript
  // Problem: "No default organization found" error
  // Symptoms: Project creation fails, users can't create projects

  // Diagnosis
  const checkDefaultOrg = async () => {
    const defaultOrg = await prisma.organization.findFirst({
      where: { slug: 'default-org' }
    });

    if (!defaultOrg) {
      console.log('❌ Default organization missing');
      return false;
    }

    console.log('✅ Default organization exists:', defaultOrg.name);
    return true;
  };

  // Solution: Create default organization
  const createDefaultOrganization = async () => {
    try {
      const defaultOrg = await prisma.organization.create({
        data: {
          name: 'Default Organization',
          slug: 'default-org',
          description: 'Default organization for projects without specific client'
        }
      });

      console.log('✅ Created default organization:', defaultOrg.id);
      return defaultOrg;
    } catch (error) {
      if (error.code === 'P2002') {
        console.log('⚠️ Default organization already exists');
        return await prisma.organization.findFirst({
          where: { slug: 'default-org' }
        });
      }
      throw error;
    }
  };
  ```
</pattern>

<pattern name="common-issue-4-duplicate-organization-names">
  ```typescript
  // Problem: Users can create organizations with duplicate names
  // Symptoms: Confusing dropdown with multiple "Acme Corp" entries

  // Prevention: Validation in tRPC
  const createProjectWithOrgValidation = protectedProcedure
    .input(z.object({
      name: z.string(),
      organizationName: z.string().optional()
    }))
    .mutation(async ({ input, ctx }) => {
      if (input.organizationName) {
        // Check for existing organization with same name
        const existingOrg = await prisma.organization.findFirst({
          where: {
            name: { equals: input.organizationName, mode: 'insensitive' }
          }
        });

        if (existingOrg) {
          // Use existing organization
          return createProject({ ...input, organizationId: existingOrg.id });
        } else {
          // Create new organization
          const newOrg = await prisma.organization.create({
            data: {
              name: input.organizationName,
              slug: generateSlug(input.organizationName)
            }
          });
          return createProject({ ...input, organizationId: newOrg.id });
        }
      }
    });

  // Cleanup: Merge duplicate organizations
  const mergeDuplicateOrganizations = async () => {
    const duplicates = await prisma.$queryRaw`
      SELECT name, COUNT(*) as count, ARRAY_AGG(id) as ids
      FROM organizations
      GROUP BY LOWER(name)
      HAVING COUNT(*) > 1
    `;

    for (const duplicate of duplicates) {
      const [keepId, ...removeIds] = duplicate.ids;

      // Move projects to the organization we're keeping
      await prisma.project.updateMany({
        where: { organizationId: { in: removeIds } },
        data: { organizationId: keepId }
      });

      // Delete duplicate organizations
      await prisma.organization.deleteMany({
        where: { id: { in: removeIds } }
      });

      console.log(`✅ Merged ${removeIds.length} duplicate "${duplicate.name}" organizations`);
    }
  };
  ```
</pattern>

<pattern name="common-issue-5-organization-access-control">
  ```typescript
  // Problem: Users accessing organizations they shouldn't
  // Symptoms: Security violations, unauthorized project access

  // Solution: Proper access control middleware
  const orgAccessMiddleware = protectedProcedure
    .use(async ({ ctx, next }) => {
      const user = ctx.user;

      // Check if user belongs to organization
      if (ctx.input?.organizationId &&
          ctx.input.organizationId !== user.organizationId) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Access denied to this organization'
        });
      }

      return next();
    });

  // Apply to organization-sensitive operations
  const secureProjectList = orgAccessMiddleware
    .input(z.object({ organizationId: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const projects = await prisma.project.findMany({
        where: {
          organizationId: input.organizationId || ctx.user.organizationId
        }
      });

      return { projects };
    });

  // Organization visibility check
  const getVisibleOrganizations = async (userId: string) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { organization: true }
    });

    if (user.role === 'admin') {
      // Admins see all organizations
      return await prisma.organization.findMany();
    } else {
      // Regular users only see their organization
      return [user.organization];
    }
  };
  ```
</pattern>

<pattern name="common-issue-6-organization-slug-conflicts">
  ```typescript
  // Problem: Slug generation creates conflicts
  // Symptoms: "Unique constraint violation" errors

  // Solution: Smart slug generation with conflict resolution
  const generateUniqueSlug = async (name: string): Promise<string> => {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    let slug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await prisma.organization.findFirst({
        where: { slug }
      });

      if (!existing) {
        return slug;
      }

      slug = `${baseSlug}-${counter}`;
      counter++;

      // Prevent infinite loops
      if (counter > 1000) {
        throw new Error('Unable to generate unique slug');
      }
    }
  };

  // Usage in organization creation
  const createOrganization = async (name: string) => {
    const slug = await generateUniqueSlug(name);

    return await prisma.organization.create({
      data: { name, slug }
    });
  };
  ```
</pattern>

<pattern name="diagnostic-tools">
  ```typescript
  // Comprehensive diagnostic function
  const runOrganizationDiagnostics = async () => {
    const results = {
      timestamp: new Date(),
      issues: [],
      warnings: [],
      stats: {}
    };

    // Check 1: Default organization exists
    const defaultOrg = await prisma.organization.findFirst({
      where: { slug: 'default-org' }
    });
    if (!defaultOrg) {
      results.issues.push('missing_default_organization');
    }

    // Check 2: Orphaned projects
    const orphanedProjects = await prisma.project.count({
      where: { organizationId: null }
    });
    if (orphanedProjects > 0) {
      results.issues.push(`${orphanedProjects}_orphaned_projects`);
    }

    // Check 3: Empty organizations
    const emptyOrgs = await prisma.organization.count({
      where: {
        projects: { none: {} },
        users: { none: {} },
        slug: { not: 'default-org' }
      }
    });
    if (emptyOrgs > 0) {
      results.warnings.push(`${emptyOrgs}_empty_organizations`);
    }

    // Check 4: Performance metrics
    const orgCount = await prisma.organization.count();
    const avgProjectsPerOrg = await prisma.$queryRaw`
      SELECT AVG(project_count) as avg_projects
      FROM (
        SELECT COUNT(p.id) as project_count
        FROM organizations o
        LEFT JOIN projects p ON o.id = p.organization_id
        GROUP BY o.id
      ) subquery
    `;

    results.stats = {
      totalOrganizations: orgCount,
      averageProjectsPerOrg: avgProjectsPerOrg[0]?.avg_projects || 0,
      emptyOrganizations: emptyOrgs
    };

    return results;
  };

  // Performance monitoring
  const monitorOrganizationPerformance = async () => {
    const start = Date.now();

    const orgs = await prisma.organization.findMany({
      take: 100,
      include: { _count: { select: { projects: true } } }
    });

    const queryTime = Date.now() - start;

    if (queryTime > 1000) {
      console.warn(`⚠️ Slow organization query: ${queryTime}ms`);
      console.log('Consider adding database indexes or pagination');
    }

    return { queryTime, organizationCount: orgs.length };
  };
  ```
</pattern>

<pattern name="best-practices-integration">
  ```typescript
  // Integration with other components - best practices

  // 1. Stakeholder management integration
  const createStakeholderWithOrgValidation = async (input) => {
    // Verify stakeholder's organization matches project's organization
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      select: { organizationId: true }
    });

    if (input.organizationId && input.organizationId !== project.organizationId) {
      throw new Error('Stakeholder organization must match project organization');
    }

    return createStakeholder(input);
  };

  // 2. Template system integration
  const createProjectFromTemplate = async (templateId, projectData) => {
    const template = await getTemplate(templateId);

    // Ensure template compatibility with target organization
    if (template.organizationSpecific &&
        template.organizationId !== projectData.organizationId) {
      throw new Error('Template not available for this organization');
    }

    return createProject(projectData);
  };

  // 3. Export functionality integration
  const exportProjectData = async (projectId, options) => {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { organization: true }
    });

    // Include organization context in export
    return {
      project,
      organization: project.organization,
      exportedAt: new Date(),
      ...generateExportData(project, options)
    };
  };
  ```
</pattern>
</patterns>