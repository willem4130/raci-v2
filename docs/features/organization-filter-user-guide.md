# Organization Filter - User Guide

## Overview

The Organization filter allows users to filter projects on the projects page by client organization. This feature helps manage projects across multiple organizations in a multi-tenant environment.

## Current Implementation Status

**Note:** The organization filter is currently implemented in the backend API but not yet exposed in the frontend UI. This documentation describes the intended functionality once the UI is implemented.

## How to Use the Organization Filter

### Accessing the Filter

1. Navigate to the **Projects** page (`/projects`)
2. Look for the **Organization** filter dropdown (when implemented)
3. The filter will appear alongside any existing status filters

### Filter Options

#### Organization Selection
- **All Organizations**: View projects from all organizations (default view)
- **Specific Organization**: Select a specific client organization to filter projects
- **No Organization** ('Overig'): View projects not assigned to any organization

#### 'Overig' Option
The 'Overig' (Dutch for "Other") option appears when:
- Projects exist without an assigned organization
- Legacy projects were created before organization assignment was required
- Projects were created with invalid or deleted organization references

### Using the Filter

1. **Single Organization Filter**:
   - Select an organization from the dropdown
   - Projects list automatically updates to show only projects for that organization
   - Organization name displays in the filter selection

2. **Combined Filtering**:
   - Organization filter works alongside status filters
   - Example: Show only "Active" projects for "Acme Corp" organization
   - All filters are applied simultaneously (AND logic)

3. **Clear Filter**:
   - Select "All Organizations" to remove organization filtering
   - Projects from all organizations will be displayed

## Project Organization Assignment

### During Project Creation
1. Open the **New Project** dialog
2. In the **Project Details** step, you'll see an **Organization** dropdown
3. Select the appropriate client organization
4. If no organization is selected, the project uses your default organization

### Organization Information Display
- Organization name appears in project cards (when implemented)
- Projects show which organization they belong to
- Organization filter state is preserved during navigation

## Troubleshooting

### Common Issues

#### Filter Not Working
- **Symptom**: Organization filter doesn't affect displayed projects
- **Solution**: Refresh the page and try again
- **Check**: Ensure you have permission to view projects from the selected organization

#### 'Overig' Projects Appearing
- **Symptom**: Projects appear under 'Overig' that should have an organization
- **Cause**: Projects created before organization requirements or data migration issues
- **Solution**: Edit the project to assign it to the correct organization

#### Empty Results
- **Symptom**: No projects show when filtering by organization
- **Possible Causes**:
  - Selected organization has no projects
  - Projects exist but you don't have permission to view them
  - Combination of filters is too restrictive

#### Organization Not Listed
- **Symptom**: Expected organization doesn't appear in filter dropdown
- **Possible Causes**:
  - Organization is inactive
  - You don't have permission to view that organization
  - Organization was recently deleted

### Getting Help

If you encounter issues with the organization filter:

1. **Check Permissions**: Ensure you have access to view projects from the organization
2. **Verify Organization Status**: Confirm the organization is active and not deleted
3. **Clear All Filters**: Reset filters to see if the issue is filter-specific
4. **Contact Support**: Report persistent issues with specific organization names and error messages

## Best Practices

### For Users
- Use organization filters to focus on specific client work
- Combine with status filters for targeted project views
- Regularly review 'Overig' projects and assign them to organizations

### For Administrators
- Ensure all projects have proper organization assignments
- Regularly audit projects without organization assignments
- Monitor 'Overig' category for data quality issues

## Related Features

- **Project Creation**: Organization selection during project setup
- **Status Filtering**: Can be combined with organization filtering
- **Project Management**: Organization assignment affects project visibility
- **Permissions**: Organization-based access control

## Future Enhancements

The organization filter feature may be expanded to include:
- Quick organization switching in the header
- Organization-specific project templates
- Organization-based project statistics
- Bulk organization assignment tools