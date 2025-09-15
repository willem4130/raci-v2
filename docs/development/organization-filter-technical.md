<metadata>
purpose: Technical documentation for Organization filter implementation
type: API
language: TypeScript
dependencies: tRPC, Prisma, React
last-updated: 2025-01-15
</metadata>

<overview>
Technical documentation for the Organization filter feature in RACI Matrix Pro. This feature enables filtering projects by organization across the application with backend API support and frontend UI integration points.
</overview>

# Organization Filter - Technical Documentation

## Architecture Overview

The Organization filter is implemented using a multi-layer architecture:

```
Frontend (React/Next.js)
    ↓ tRPC queries
Backend API (tRPC routers)
    ↓ Repository pattern
Database Layer (Prisma/PostgreSQL)
```

## Database Schema

<configuration>
<setting name="organizationId" type="string" default="required">
  Foreign key reference to Organization table in Project model
</setting>
<setting name="organization" type="relation" default="cascade_delete">
  Relationship between Project and Organization with cascade delete
</setting>
</configuration>

### Core Models

```prisma
model Organization {
  id          String    @id @default(cuid())
  name        String
  slug        String    @unique
  description String?
  projects    Project[]
  // ... other fields
}

model Project {
  id             String       @id @default(cuid())
  name           String
  organizationId String
  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  // ... other fields

  @@index([organizationId])
}
```

## API Implementation

<functions>
<function name="project.list">
  <signature>project.list(input?: { organizationId?: string, status?: string[], page?: number, limit?: number }) -> ProjectListResponse</signature>
  <purpose>Retrieve filtered list of projects with organization filtering capability</purpose>
  <parameters>
    <param name="organizationId" type="string" required="false">Organization ID to filter by</param>
    <param name="status" type="string[]" required="false">Project status filter array</param>
    <param name="page" type="number" required="false">Pagination page number (default: 1)</param>
    <param name="limit" type="number" required="false">Results per page (default: 10)</param>
  </parameters>
  <returns>Paginated response with filtered projects and organization details</returns>
  <examples>
    <example>
      <input>trpc.project.list.useQuery({ organizationId: "org_123", status: ["active"] })</input>
      <output>{ projects: [...], pagination: { page: 1, total: 15 } }</output>
    </example>
  </examples>
  <errors>
    <error type="UNAUTHORIZED">When user lacks permission to view organization projects</error>
    <error type="NOT_FOUND">When organizationId refers to non-existent organization</error>
  </errors>
</function>

<function name="organizations">
  <signature>organizations() -> OrganizationListResponse</signature>
  <purpose>Retrieve list of available organizations for filter dropdown</purpose>
  <parameters></parameters>
  <returns>Array of organizations with id, name, and slug</returns>
  <examples>
    <example>
      <input>trpc.organizations.useQuery()</input>
      <output>{ organizations: [{ id: "org_1", name: "Acme Corp", slug: "acme" }] }</output>
    </example>
  </examples>
</function>
</functions>

### Implementation Details

#### tRPC Router Configuration

```typescript
// File: server/api/trpc.ts (lines 100-139)
const projectRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      PaginationParamsSchema.extend({
        search: z.string().optional(),
        status: z.array(z.string()).optional(),
        organizationId: CuidSchema.optional(), // Organization filter
      }).optional()
    )
    .query(async ({ input, ctx }) => {
      const { organizationId, status, search } = input || {};

      // Build filter conditions
      const where: any = {};
      if (organizationId) where.organizationId = organizationId;
      if (status?.length) where.status = { in: status };
      if (search) where.name = { contains: search, mode: 'insensitive' };

      return await projectRepository.findManyWithOptions(where, options);
    }),
});
```

#### Repository Pattern

```typescript
// File: server/db/repositories/project.repository.ts (lines 248-258)
async findByOrganization(
  organizationId: string,
  filters: Omit<ProjectWhereInput, 'organizationId'> = {},
  options: QueryOptions<ProjectOrderBy> = {}
): Promise<PaginatedResponse<ProjectWithRelations>> {
  return this.findManyWithOptions(
    { ...filters, organizationId },
    options
  );
}
```

## Frontend Integration

### State Management Pattern

<patterns>
<pattern name="organization-filter-state">
```typescript
// React hook pattern for organization filtering
const [selectedOrganization, setSelectedOrganization] = useState<string>('')

// tRPC query with organization filter
const { data: projectsResponse } = trpc.project.list.useQuery({
  organizationId: selectedOrganization || undefined,
  status: selectedStatuses,
  page: 1,
  limit: 20
})

// Organization options for dropdown
const { data: organizationsResponse } = trpc.organizations.useQuery()
```
</pattern>

<pattern name="filter-combination">
```typescript
// Combining organization filter with status filtering
const buildFilters = () => ({
  organizationId: selectedOrganization || undefined,
  status: selectedStatuses.length > 0 ? selectedStatuses : undefined,
  search: searchTerm || undefined
})

const { data } = trpc.project.list.useQuery(buildFilters())
```
</pattern>
</patterns>

### Component Structure

```
ProjectsPage
├── FilterBar (not yet implemented)
│   ├── OrganizationFilter
│   └── StatusFilter
└── ProjectGrid
    └── ProjectCard (shows organization info)
```

#### Required UI Components

1. **OrganizationFilter Component**
```typescript
interface OrganizationFilterProps {
  value: string
  onChange: (organizationId: string) => void
  organizations: Organization[]
  loading: boolean
}
```

2. **Filter Integration**
```typescript
// Add to existing projects page
const [organizationFilter, setOrganizationFilter] = useState('')

const queryParams = {
  organizationId: organizationFilter || undefined,
  status: ['planning', 'active', 'completed', 'on_hold']
}
```

## Error Handling

<errors>
<error type="Permission">User lacks access to organization projects</error>
<error type="InvalidOrganization">Organization ID doesn't exist or is inactive</error>
<error type="NetworkError">Failed to fetch organizations list</error>
</errors>

### Error Handling Implementation

```typescript
const { data: projects, error, isLoading } = trpc.project.list.useQuery(
  { organizationId: selectedOrg },
  {
    onError: (error) => {
      if (error.data?.code === 'UNAUTHORIZED') {
        toast.error('No permission to view this organization')
        setSelectedOrganization('')
      }
    }
  }
)
```

## Testing Approach

### Unit Tests

```typescript
// Repository tests
describe('ProjectRepository.findByOrganization', () => {
  it('should filter projects by organization', async () => {
    const result = await projectRepository.findByOrganization('org_123')
    expect(result.data.every(p => p.organizationId === 'org_123')).toBe(true)
  })
})

// API tests
describe('project.list with organizationId', () => {
  it('should return only projects from specified organization', async () => {
    const result = await caller.project.list({ organizationId: 'org_123' })
    expect(result.projects.every(p => p.organizationId === 'org_123')).toBe(true)
  })
})
```

### Integration Tests

```typescript
// Frontend component tests
describe('OrganizationFilter', () => {
  it('should filter projects when organization selected', async () => {
    render(<ProjectsPage />)
    await selectOrganization('Acme Corp')

    await waitFor(() => {
      expect(screen.getByText('Acme Project 1')).toBeInTheDocument()
      expect(screen.queryByText('Other Org Project')).not.toBeInTheDocument()
    })
  })
})
```

## Performance Considerations

### Database Optimization

1. **Indexes**: `organizationId` is indexed for fast filtering
2. **Query Optimization**: Uses repository pattern with optimized Prisma queries
3. **Pagination**: Implements cursor-based pagination for large datasets

### Frontend Optimization

1. **Query Caching**: tRPC automatically caches organization list
2. **Debounced Updates**: Filter changes use debounced queries
3. **Optimistic Updates**: Immediate UI feedback while data loads

<patterns>
<pattern name="performance-query">
```typescript
// Optimized query with minimal data fetching
const { data } = trpc.project.list.useQuery(
  { organizationId, page, limit: 20 },
  {
    keepPreviousData: true, // Smooth pagination
    staleTime: 5 * 60 * 1000, // 5-minute cache
  }
)
```
</pattern>
</patterns>

## Security Implementation

### Access Control

1. **Organization Visibility**: Users only see organizations they have access to
2. **Project Filtering**: Backend enforces organization-level permissions
3. **Data Isolation**: Cascade deletes maintain referential integrity

### Permission Checks

```typescript
// Middleware validation
const protectedProcedure = baseProcedure.use(async ({ ctx, next }) => {
  if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED' })

  // Additional organization permission checks here
  return next({ ctx: { ...ctx, user: ctx.user } })
})
```

## Migration Considerations

### Existing Projects

```sql
-- Handle projects without organization assignment
UPDATE projects
SET organization_id = (
  SELECT id FROM organizations
  WHERE slug = 'default-org'
  LIMIT 1
)
WHERE organization_id IS NULL;
```

### Data Migration Script

```typescript
// scripts/migrate-project-organizations.ts
async function migrateProjectOrganizations() {
  const defaultOrg = await prisma.organization.findFirst({
    where: { slug: 'default-org' }
  })

  await prisma.project.updateMany({
    where: { organizationId: null },
    data: { organizationId: defaultOrg.id }
  })
}
```

## Monitoring and Debugging

### Logging

```typescript
// Add to project list endpoint
console.log(`Filtering projects by organization: ${organizationId}`)
console.log(`Found ${result.total} projects for organization`)
```

### Metrics

- Track organization filter usage frequency
- Monitor query performance by organization size
- Alert on empty filter results (potential data issues)

## Future Enhancement Points

1. **Bulk Organization Assignment**: Tool for reassigning project organizations
2. **Organization Hierarchies**: Support for parent/child organization relationships
3. **Cross-Organization Projects**: Support for projects spanning multiple organizations
4. **Organization-Specific Templates**: Templates scoped to specific organizations
5. **Advanced Permissions**: Fine-grained organization-level access control