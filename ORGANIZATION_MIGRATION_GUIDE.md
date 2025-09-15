# Organization Management Migration Guide

<metadata>
purpose: Migration guide for upgrading projects to use dynamic organization management
type: migration
language: TypeScript/Prisma
dependencies: Prisma, PostgreSQL, tRPC
last-updated: 2025-09-15
</metadata>

<overview>
This guide covers migrating existing RACI Matrix Pro installations to support dynamic organization management. The migration ensures backward compatibility while enabling new organization features like auto-creation and cleanup.
</overview>

<functions>
<function name="migrateExistingProjects">
  <signature>migrateExistingProjects() -> Promise&lt;MigrationResult&gt;</signature>
  <purpose>Migrate projects without organizations to default organization</purpose>
  <parameters>
    No parameters required
  </parameters>
  <returns>Migration statistics and any errors encountered</returns>
  <examples>
    <example>
      <input>await migrateExistingProjects()</input>
      <output>
        {
          migratedProjects: 25,
          createdOrganizations: 1,
          errors: [],
          status: 'completed'
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="MigrationError">When database constraints prevent migration</error>
    <error type="ValidationError">When project data is corrupted</error>
  </errors>
</function>

<function name="validateMigration">
  <signature>validateMigration() -> Promise&lt;ValidationResult&gt;</signature>
  <purpose>Verify migration completed successfully</purpose>
  <parameters>
    No parameters required
  </parameters>
  <returns>Validation report with any issues found</returns>
  <examples>
    <example>
      <input>await validateMigration()</input>
      <output>
        {
          isValid: true,
          orphanedProjects: 0,
          missingOrganizations: 0,
          warnings: []
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="ValidationError">When data integrity issues are found</error>
  </errors>
</function>
</functions>

<configuration>
<setting name="DEFAULT_ORG_NAME" type="string" default="Default Organization">
  Name for the default organization created during migration
</setting>
<setting name="DEFAULT_ORG_SLUG" type="string" default="default-org">
  Slug for the default organization
</setting>
<setting name="BACKUP_BEFORE_MIGRATION" type="boolean" default="true">
  Whether to create database backup before running migration
</setting>
</configuration>

<patterns>
<pattern name="pre-migration-checklist">
  ```bash
  # 1. Create database backup
  pg_dump $DATABASE_URL > backup_pre_organization_migration.sql

  # 2. Check current schema version
  npx prisma db status

  # 3. Verify no pending migrations
  npx prisma migrate status

  # 4. Test migration in development first
  DATABASE_URL="postgresql://dev_db_url" npx prisma migrate dev

  # 5. Document current project count
  psql $DATABASE_URL -c "SELECT COUNT(*) FROM projects;"
  ```
</pattern>

<pattern name="migration-script">
  ```typescript
  // scripts/migrate-organization-management.ts
  import { PrismaClient } from '@prisma/client';

  const prisma = new PrismaClient();

  async function migrateToOrganizationManagement() {
    console.log('Starting organization management migration...');

    try {
      // Step 1: Create default organization if it doesn't exist
      let defaultOrg = await prisma.organization.findFirst({
        where: { slug: 'default-org' }
      });

      if (!defaultOrg) {
        defaultOrg = await prisma.organization.create({
          data: {
            name: 'Default Organization',
            slug: 'default-org',
            description: 'Default organization for migrated projects'
          }
        });
        console.log('✅ Created default organization:', defaultOrg.id);
      }

      // Step 2: Find projects without organization
      const orphanedProjects = await prisma.project.findMany({
        where: {
          organizationId: null
        }
      });

      console.log(`Found ${orphanedProjects.length} projects to migrate`);

      // Step 3: Migrate projects to default organization
      if (orphanedProjects.length > 0) {
        const updateResult = await prisma.project.updateMany({
          where: {
            organizationId: null
          },
          data: {
            organizationId: defaultOrg.id
          }
        });

        console.log(`✅ Migrated ${updateResult.count} projects to default organization`);
      }

      // Step 4: Validate migration
      const validationResult = await validateMigration();

      if (validationResult.isValid) {
        console.log('✅ Migration completed successfully');
        return {
          success: true,
          migratedProjects: orphanedProjects.length,
          defaultOrgId: defaultOrg.id
        };
      } else {
        throw new Error('Migration validation failed: ' + JSON.stringify(validationResult));
      }

    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    } finally {
      await prisma.$disconnect();
    }
  }

  // Run migration
  if (require.main === module) {
    migrateToOrganizationManagement()
      .then(result => {
        console.log('Migration result:', result);
        process.exit(0);
      })
      .catch(error => {
        console.error('Migration failed:', error);
        process.exit(1);
      });
  }
  ```
</pattern>

<pattern name="validation-script">
  ```typescript
  // scripts/validate-organization-migration.ts
  async function validateMigration() {
    const issues = [];

    // Check for orphaned projects
    const orphanedProjects = await prisma.project.count({
      where: { organizationId: null }
    });

    if (orphanedProjects > 0) {
      issues.push(`${orphanedProjects} projects without organization`);
    }

    // Check for missing default organization
    const defaultOrg = await prisma.organization.findFirst({
      where: { slug: 'default-org' }
    });

    if (!defaultOrg) {
      issues.push('Default organization missing');
    }

    // Check for users without organization
    const orphanedUsers = await prisma.user.count({
      where: { organizationId: null }
    });

    if (orphanedUsers > 0) {
      issues.push(`${orphanedUsers} users without organization`);
    }

    // Verify organization constraints
    const orgsWithoutProjects = await prisma.organization.findMany({
      where: {
        projects: { none: {} },
        slug: { not: 'default-org' }
      }
    });

    return {
      isValid: issues.length === 0,
      orphanedProjects,
      orphanedUsers,
      emptyOrganizations: orgsWithoutProjects.length,
      issues,
      warnings: orgsWithoutProjects.length > 0 ?
        [`${orgsWithoutProjects.length} empty organizations (will be auto-cleaned)`] : []
    };
  }
  ```
</pattern>

<pattern name="rollback-procedure">
  ```typescript
  // Emergency rollback procedure
  async function rollbackOrganizationMigration() {
    console.log('🔄 Starting rollback...');

    try {
      // Option 1: Restore from backup
      // Run: psql $DATABASE_URL < backup_pre_organization_migration.sql

      // Option 2: Remove organization constraints (if schema allows)
      const projectsToReset = await prisma.project.updateMany({
        where: {
          organization: {
            slug: 'default-org'
          }
        },
        data: {
          organizationId: null // Only if schema permits
        }
      });

      console.log(`✅ Reset ${projectsToReset.count} projects`);

      // Remove default organization
      await prisma.organization.delete({
        where: { slug: 'default-org' }
      });

      console.log('✅ Rollback completed');

    } catch (error) {
      console.error('❌ Rollback failed. Restore from backup:', error);
      throw error;
    }
  }
  ```
</pattern>

<pattern name="environment-specific-migration">
  ```bash
  # Development migration
  npm run migrate:org:dev

  # Staging migration with validation
  npm run migrate:org:staging && npm run validate:org:staging

  # Production migration (with backup)
  npm run backup:prod && npm run migrate:org:prod

  # Package.json scripts
  {
    "scripts": {
      "migrate:org:dev": "tsx scripts/migrate-organization-management.ts",
      "migrate:org:staging": "NODE_ENV=staging tsx scripts/migrate-organization-management.ts",
      "migrate:org:prod": "NODE_ENV=production tsx scripts/migrate-organization-management.ts",
      "validate:org": "tsx scripts/validate-organization-migration.ts",
      "backup:prod": "pg_dump $DATABASE_URL > backups/pre-org-migration-$(date +%Y%m%d_%H%M%S).sql"
    }
  }
  ```
</pattern>

<pattern name="user-migration">
  ```typescript
  // Migrate users to organizations
  async function migrateUsersToOrganizations() {
    const defaultOrg = await prisma.organization.findFirst({
      where: { slug: 'default-org' }
    });

    if (!defaultOrg) {
      throw new Error('Default organization not found');
    }

    // Update users without organization
    const updatedUsers = await prisma.user.updateMany({
      where: { organizationId: null },
      data: { organizationId: defaultOrg.id }
    });

    console.log(`✅ Migrated ${updatedUsers.count} users to default organization`);

    return updatedUsers.count;
  }
  ```
</pattern>

<pattern name="frontend-compatibility">
  ```typescript
  // Ensure frontend handles migration gracefully
  const ProjectCreator = () => {
    const { data: orgsData, isLoading, error } = trpc.organizations.useQuery();

    // Handle case where organizations might be loading during migration
    if (isLoading) {
      return <div>Loading organizations...</div>;
    }

    if (error) {
      console.error('Failed to load organizations:', error);
      return <div>Unable to load organizations. Please try again.</div>;
    }

    // Fallback for empty organizations (shouldn't happen after migration)
    if (!orgsData?.organizations?.length) {
      return (
        <div className="text-yellow-600">
          No organizations available. Contact administrator.
        </div>
      );
    }

    return (
      <select value={selectedOrg} onChange={handleOrgChange}>
        <option value="">Select organization</option>
        {orgsData.organizations.map(org => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>
    );
  };
  ```
</pattern>

<pattern name="post-migration-cleanup">
  ```typescript
  // Optional: Clean up after successful migration
  async function postMigrationCleanup() {
    // Remove any temporary migration data
    await prisma.migrationLog.deleteMany({
      where: {
        type: 'organization_migration',
        createdAt: {
          lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days old
        }
      }
    });

    // Update application settings
    await prisma.appSettings.upsert({
      where: { key: 'organization_management_enabled' },
      update: { value: 'true' },
      create: { key: 'organization_management_enabled', value: 'true' }
    });

    console.log('✅ Post-migration cleanup completed');
  }
  ```
</pattern>
</patterns>