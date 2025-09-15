# Organization Filter - Integration Guide

## Overview

This document provides integration notes for the Organization filter feature, covering tRPC infrastructure integration, database relationships, performance considerations, and future enhancement roadmap.

## tRPC Infrastructure Integration

### Current Integration Points

The Organization filter leverages the existing tRPC infrastructure:

```typescript
// Main tRPC router (server/api/trpc.ts)
export const appRouter = createTRPCRouter({
  project: projectRouter,           // Contains organizationId filtering
  organizations: organizationsQuery // Provides organization list
})
```

### API Surface

| Endpoint | Purpose | Status |
|----------|---------|---------|
| `project.list` | Project filtering with organizationId | ✅ Implemented |
| `organizations` | Organization list for dropdown | ✅ Implemented |
| `project.create*` | Organization assignment during creation | ✅ Implemented |

### Query Integration

```typescript
// Existing query pattern that supports organization filtering
const { data: projectsResponse } = trpc.project.list.useQuery({
  page: 1,
  limit: 20,
  status: ['planning', 'active', 'completed', 'on_hold'],
  organizationId: selectedOrgId // ← Organization filter parameter
})
```

## Database Schema Relationships

### Entity Relationship Diagram

```
Organization (1) ←→ (N) Project ←→ (N) Stakeholder
     ↓                   ↓              ↓
     |             Task (N) ←→ (N) Assignment
     |                   ↓
     └→ MasterRole/MasterDepartment
```

### Key Relationships

1. **Organization → Project**: One-to-many with cascade delete
2. **Organization → Users**: One-to-many for user assignment
3. **Organization → MasterRole/MasterDepartment**: Organization-scoped master data

### Foreign Key Constraints

```sql
-- Project table constraints
ALTER TABLE projects
ADD CONSTRAINT fk_project_organization
FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;

-- Index for performance
CREATE INDEX idx_projects_organization_id ON projects(organization_id);
CREATE INDEX idx_projects_status_organization ON projects(status, organization_id);
```

## Performance Considerations

### Database Performance

#### Query Optimization
- **Index Usage**: `organizationId` is indexed for O(log n) filtering performance
- **Compound Indexes**: Status + Organization compound index for common filter combinations
- **Query Planning**: Prisma generates optimized queries with proper JOIN strategies

#### Performance Metrics

| Operation | Expected Performance | Optimization |
|-----------|---------------------|--------------|
| Organization filter | < 100ms | Indexed organizationId |
| Combined status + org filter | < 150ms | Compound index |
| Organization list query | < 50ms | Cached, limited fields |

### Frontend Performance

#### Caching Strategy
```typescript
// tRPC query configuration for optimal performance
const { data: organizations } = trpc.organizations.useQuery(undefined, {
  staleTime: 10 * 60 * 1000, // 10 minutes - organizations change infrequently
  cacheTime: 30 * 60 * 1000  // 30 minutes in memory
})

const { data: projects } = trpc.project.list.useQuery(filters, {
  keepPreviousData: true, // Smooth filter transitions
  staleTime: 30 * 1000    // 30 seconds - projects change more frequently
})
```

#### Memory Optimization
- Organization list cached globally to avoid repeated API calls
- Project queries use pagination to limit memory usage
- Filter state managed at component level to avoid unnecessary re-renders

## Error Handling Integration

### Error Scenarios

1. **Organization Not Found**
   ```typescript
   if (!organization) {
     throw new TRPCError({
       code: 'NOT_FOUND',
       message: 'Organization not found or access denied'
     })
   }
   ```

2. **Permission Denied**
   ```typescript
   // User lacks permission to view organization projects
   throw new TRPCError({
     code: 'UNAUTHORIZED',
     message: 'Insufficient permissions for organization'
   })
   ```

3. **Frontend Error Boundaries**
   ```typescript
   const { data, error } = trpc.project.list.useQuery(
     { organizationId },
     {
       onError: (error) => {
         if (error.data?.code === 'NOT_FOUND') {
           setSelectedOrganization('') // Reset filter
           toast.error('Organization no longer available')
         }
       }
     }
   )
   ```

## State Management Integration

### URL State Synchronization

```typescript
// Sync organization filter with URL params
const [searchParams, setSearchParams] = useSearchParams()

const organizationId = searchParams.get('org') || ''
const handleOrganizationChange = (orgId: string) => {
  const newParams = new URLSearchParams(searchParams)
  if (orgId) {
    newParams.set('org', orgId)
  } else {
    newParams.delete('org')
  }
  setSearchParams(newParams)
}
```

### Global State Considerations

- Organization filter state is component-local (projects page)
- Organization list cached globally via tRPC
- User's default organization stored in session/context
- Filter preferences could be persisted in localStorage

## Testing Integration

### Test Data Setup

```typescript
// Test helper for organization-filtered scenarios
export const createTestOrganization = async (name: string) => {
  return await prisma.organization.create({
    data: {
      name,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      projects: {
        create: [
          { name: `${name} Project 1`, status: 'active' },
          { name: `${name} Project 2`, status: 'planning' }
        ]
      }
    }
  })
}
```

### Integration Test Patterns

```typescript
describe('Organization Filter Integration', () => {
  it('should filter projects and maintain other filters', async () => {
    // Setup: Create organizations with projects
    const org1 = await createTestOrganization('Acme Corp')
    const org2 = await createTestOrganization('Beta Inc')

    // Test: Filter by organization
    const result = await caller.project.list({
      organizationId: org1.id,
      status: ['active']
    })

    // Verify: Only Acme Corp active projects returned
    expect(result.projects).toHaveLength(1)
    expect(result.projects[0].organizationId).toBe(org1.id)
    expect(result.projects[0].status).toBe('active')
  })
})
```

## Migration and Deployment

### Database Migration Strategy

1. **Phase 1**: Add optional organizationId to projects (nullable)
2. **Phase 2**: Assign default organization to existing projects
3. **Phase 3**: Make organizationId required
4. **Phase 4**: Add indexes and constraints

```sql
-- Migration scripts
-- Phase 1: Add column
ALTER TABLE projects ADD COLUMN organization_id TEXT;

-- Phase 2: Assign default organization
UPDATE projects SET organization_id = (
  SELECT id FROM organizations WHERE slug = 'default-org' LIMIT 1
) WHERE organization_id IS NULL;

-- Phase 3: Make required
ALTER TABLE projects ALTER COLUMN organization_id SET NOT NULL;

-- Phase 4: Add constraints and indexes
ALTER TABLE projects ADD CONSTRAINT fk_project_organization
FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE;
CREATE INDEX idx_projects_organization_id ON projects(organization_id);
```

### Deployment Checklist

- [ ] Database migration scripts tested
- [ ] Default organization exists in production
- [ ] Existing projects have organization assignments
- [ ] tRPC endpoints deployed and tested
- [ ] Frontend filter UI implemented
- [ ] Error handling tested
- [ ] Performance benchmarks met

## Future Enhancement Possibilities

### Near-term Enhancements

1. **Frontend UI Implementation**
   - Add organization filter dropdown to projects page
   - Integrate with existing status filtering
   - Add organization display in project cards

2. **Enhanced Filtering**
   - Multi-organization selection
   - Organization search/autocomplete
   - Recently used organizations

3. **User Experience**
   - Remember last selected organization
   - Default to user's primary organization
   - Quick organization switching

### Medium-term Enhancements

1. **Organization Hierarchies**
   ```sql
   ALTER TABLE organizations ADD COLUMN parent_organization_id TEXT;
   ALTER TABLE organizations ADD CONSTRAINT fk_parent_organization
   FOREIGN KEY (parent_organization_id) REFERENCES organizations(id);
   ```

2. **Cross-Organization Projects**
   ```sql
   CREATE TABLE project_organizations (
     project_id TEXT NOT NULL,
     organization_id TEXT NOT NULL,
     role TEXT NOT NULL, -- 'primary', 'secondary', 'stakeholder'
     PRIMARY KEY (project_id, organization_id)
   );
   ```

3. **Organization-Scoped Features**
   - Organization-specific templates
   - Organization-level settings and branding
   - Organization-based permissions

### Long-term Enhancements

1. **Multi-Tenant Architecture**
   - Complete data isolation by organization
   - Organization-specific subdomains
   - Independent organization databases

2. **Advanced Analytics**
   - Organization-level project metrics
   - Cross-organization reporting
   - Organization performance dashboards

3. **Integration Capabilities**
   - SSO integration per organization
   - External system integrations (CRM, Project Management)
   - API access controls by organization

## Monitoring and Observability

### Key Metrics to Monitor

1. **Performance Metrics**
   - Average query time for organization filtering
   - Cache hit rates for organization lists
   - Memory usage for filtered result sets

2. **Business Metrics**
   - Organization filter usage frequency
   - Most frequently filtered organizations
   - Projects without organization assignment

3. **Error Metrics**
   - Permission denied errors by organization
   - Not found errors for organization filters
   - Failed organization assignment attempts

### Alerting

```typescript
// Example monitoring integration
export const logOrganizationFilterUsage = (organizationId: string, userId: string) => {
  analytics.track('organization_filter_used', {
    organizationId,
    userId,
    timestamp: new Date()
  })
}
```

## Security Considerations

### Data Access Controls

1. **Organization Isolation**: Users only see projects from authorized organizations
2. **Permission Inheritance**: Organization permissions cascade to projects
3. **Audit Trail**: Organization filter usage logged for security audit

### Implementation Notes

- Organization filtering happens at query level, not UI level
- Backend enforces organization access permissions
- No organization data exposed to unauthorized users
- Cascade deletes maintain referential integrity

This integration guide provides the foundation for implementing and extending the Organization filter feature while maintaining system performance, security, and scalability.