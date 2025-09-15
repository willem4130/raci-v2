# Organization Management API Documentation

<metadata>
purpose: API documentation for dynamic organization management in project creation
type: API
language: TypeScript
dependencies: tRPC, Prisma, Zod
last-updated: 2025-09-15
</metadata>

<overview>
The Organization Management API provides dynamic organization handling for project creation. Organizations are automatically managed - new organizations are created when users enter custom names, and organizations are automatically removed when all associated projects are deleted.
</overview>

<functions>
<function name="organizations">
  <signature>organizations() -> Promise&lt;{organizations: Organization[]}&gt;</signature>
  <purpose>Retrieves all organizations for dropdown display in project creation</purpose>
  <parameters>
    No parameters required
  </parameters>
  <returns>Array of organization objects containing id, name, and slug</returns>
  <examples>
    <example>
      <input>trpc.organizations.useQuery()</input>
      <output>
        {
          organizations: [
            { id: "org1", name: "Acme Corp", slug: "acme-corp" },
            { id: "org2", name: "Tech Solutions", slug: "tech-solutions" }
          ]
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="DatabaseError">When database connection fails</error>
  </errors>
</function>

<function name="createProject">
  <signature>createProject(input: CreateProjectInput) -> Promise&lt;ProjectCreateOutput&gt;</signature>
  <purpose>Creates new project and handles organization auto-creation</purpose>
  <parameters>
    <param name="name" type="string" required="true">Project name (1-200 chars)</param>
    <param name="description" type="string" required="false">Project description</param>
    <param name="organizationId" type="string" required="false">Existing organization ID or custom name</param>
  </parameters>
  <returns>Created project with organization details</returns>
  <examples>
    <example>
      <input>
        createProject({
          name: "New Project",
          organizationId: "Custom Org Name"
        })
      </input>
      <output>
        {
          project: {
            id: "proj123",
            name: "New Project",
            organizationId: "org456"
          }
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="NOT_FOUND">When no default organization exists and none specified</error>
    <error type="VALIDATION_ERROR">When project name is invalid</error>
  </errors>
</function>

<function name="createBlank">
  <signature>createBlank(input: CreateBlankInput) -> Promise&lt;ProjectCreateOutput&gt;</signature>
  <purpose>Creates blank project with organization handling</purpose>
  <parameters>
    <param name="name" type="string" required="true">Project name (1-200 chars)</param>
    <param name="description" type="string" required="false">Project description</param>
    <param name="organizationId" type="string" required="false">Organization ID or custom name</param>
  </parameters>
  <returns>Created blank project with organization</returns>
  <examples>
    <example>
      <input>
        createBlank({
          name: "Blank Project",
          organizationId: "New Client Corp"
        })
      </input>
      <output>
        {
          project: {
            id: "proj789",
            name: "Blank Project",
            organizationId: "org999"
          }
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="NOT_FOUND">When default organization missing</error>
  </errors>
</function>

<function name="createFromTemplate">
  <signature>createFromTemplate(input: CreateFromTemplateInput) -> Promise&lt;ProjectCreateOutput&gt;</signature>
  <purpose>Creates project from template with organization management</purpose>
  <parameters>
    <param name="templateId" type="string" required="true">Template CUID</param>
    <param name="name" type="string" required="true">Project name</param>
    <param name="description" type="string" required="false">Project description</param>
    <param name="organizationId" type="string" required="false">Organization ID or name</param>
  </parameters>
  <returns>Project created from template with tasks and stakeholders</returns>
  <examples>
    <example>
      <input>
        createFromTemplate({
          templateId: "tmpl123",
          name: "Software Project",
          organizationId: "Dev Team Inc"
        })
      </input>
      <output>
        {
          project: {
            id: "proj456",
            name: "Software Project",
            organizationId: "org777"
          }
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="NOT_FOUND">When template doesn't exist</error>
    <error type="TEMPLATE_ERROR">When template data is corrupted</error>
  </errors>
</function>
</functions>

<configuration>
<setting name="DEFAULT_ORG_SLUG" type="string" default="default-org">
  Slug for fallback organization when none specified by user
</setting>
<setting name="AUTO_CLEANUP_ENABLED" type="boolean" default="true">
  Whether to automatically remove organizations with no projects
</setting>
<setting name="MAX_ORG_NAME_LENGTH" type="number" default="200">
  Maximum length for organization names
</setting>
</configuration>

<patterns>
<pattern name="auto-creation">
  ```typescript
  // Organization auto-creation in project creation
  let organizationId = input.organizationId || ctx.user.organizationId;

  if (!organizationId) {
    // Find or create default organization
    const defaultOrg = await prisma.organization.findFirst({
      where: { slug: 'default-org' }
    });

    if (!defaultOrg) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'No default organization found. Please specify an organization.',
      });
    }

    organizationId = defaultOrg.id;
  }
  ```
</pattern>

<pattern name="dropdown-integration">
  ```typescript
  // Frontend usage in project creator
  const { data: organizationsResponse, isLoading: organizationsLoading } =
    trpc.organizations.useQuery();

  // Render dropdown
  <select value={selectedOrganization} onChange={handleOrgChange}>
    <option value="">Select an organization</option>
    {organizationsResponse?.organizations?.map((org) => (
      <option key={org.id} value={org.id}>
        {org.name}
      </option>
    ))}
  </select>
  ```
</pattern>

<pattern name="error-handling">
  ```typescript
  // Robust error handling for organization operations
  try {
    const project = await createProject(input);
    return { project };
  } catch (error) {
    if (error.code === 'NOT_FOUND') {
      // Handle missing organization
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Please select or create an organization'
      });
    }
    throw error;
  }
  ```
</pattern>
</patterns>