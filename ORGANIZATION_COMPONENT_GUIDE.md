# Organization Management Component Guide

<metadata>
purpose: Component usage guide for organization selection in project creation
type: component
language: TypeScript/React
dependencies: React, tRPC, Next.js
last-updated: 2025-09-15
</metadata>

<overview>
The ProjectCreator component provides a seamless organization selection experience with automatic dropdown population and dynamic organization creation. Users can select existing organizations or enter custom names that are automatically added to the system.
</overview>

<functions>
<function name="ProjectCreator">
  <signature>ProjectCreator({isOpen, onClose}: ProjectCreatorProps) -> JSX.Element</signature>
  <purpose>Main component for project creation with integrated organization management</purpose>
  <parameters>
    <param name="isOpen" type="boolean" required="true">Controls modal visibility</param>
    <param name="onClose" type="function" required="true">Callback when modal closes</param>
  </parameters>
  <returns>Modal dialog with organization selection and project creation form</returns>
  <examples>
    <example>
      <input>
        &lt;ProjectCreator
          isOpen={showModal}
          onClose={() => setShowModal(false)}
        /&gt;
      </input>
      <output>Renders project creation modal with organization dropdown</output>
    </example>
  </examples>
  <errors>
    <error type="LoadingError">When organization data fails to load</error>
    <error type="ValidationError">When form validation fails</error>
  </errors>
</function>

<function name="useOrganizations">
  <signature>useOrganizations() -> {data, isLoading, error}</signature>
  <purpose>Hook for fetching organization list for dropdowns</purpose>
  <parameters>
    No parameters required
  </parameters>
  <returns>tRPC query result with organizations array</returns>
  <examples>
    <example>
      <input>
        const { data: organizationsResponse, isLoading } =
          trpc.organizations.useQuery();
      </input>
      <output>
        {
          data: { organizations: [...] },
          isLoading: false,
          error: null
        }
      </output>
    </example>
  </examples>
  <errors>
    <error type="NetworkError">When API request fails</error>
  </errors>
</function>
</functions>

<configuration>
<setting name="ORGANIZATION_FIELD_REQUIRED" type="boolean" default="false">
  Whether organization selection is mandatory for project creation
</setting>
<setting name="SHOW_ORGANIZATION_HELP_TEXT" type="boolean" default="true">
  Display helper text explaining organization purpose
</setting>
<setting name="DEFAULT_ORGANIZATION_PLACEHOLDER" type="string" default="Select an organization">
  Placeholder text for organization dropdown
</setting>
</configuration>

<patterns>
<pattern name="basic-usage">
  ```typescript
  import ProjectCreator from '@/components/projects/project-creator';

  function ProjectsPage() {
    const [showCreator, setShowCreator] = useState(false);

    return (
      <div>
        <button onClick={() => setShowCreator(true)}>
          Create Project
        </button>

        <ProjectCreator
          isOpen={showCreator}
          onClose={() => setShowCreator(false)}
        />
      </div>
    );
  }
  ```
</pattern>

<pattern name="organization-selection">
  ```typescript
  // Organization selection state management
  const [selectedOrganization, setSelectedOrganization] = useState<string>('');

  // Fetch organizations for dropdown
  const { data: organizationsResponse, isLoading: organizationsLoading } =
    trpc.organizations.useQuery();

  // Handle organization selection
  const handleOrgChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedOrganization(e.target.value);
  };

  // Render organization dropdown
  <div>
    <label htmlFor="organizationSelect">Organization</label>
    {organizationsLoading ? (
      <div>Loading organizations...</div>
    ) : (
      <select
        id="organizationSelect"
        value={selectedOrganization}
        onChange={handleOrgChange}
      >
        <option value="">Select an organization</option>
        {organizationsResponse?.organizations?.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>
    )}
  </div>
  ```
</pattern>

<pattern name="project-creation-with-org">
  ```typescript
  // Project creation with organization handling
  const createProject = () => {
    if (!projectName.trim()) return;

    setIsCreating(true);

    if (selectedTemplate) {
      createFromTemplateMutation.mutate({
        templateId: selectedTemplate.id,
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
        organizationId: selectedOrganization || undefined, // Auto-creates if custom name
      });
    } else {
      createBlankProjectMutation.mutate({
        name: projectName.trim(),
        description: projectDescription.trim() || undefined,
        organizationId: selectedOrganization || undefined,
      });
    }
  };
  ```
</pattern>

<pattern name="loading-states">
  ```typescript
  // Handle various loading states
  const renderOrganizationField = () => {
    if (organizationsLoading) {
      return (
        <div className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500">
          Loading organizations...
        </div>
      );
    }

    if (!organizationsResponse?.organizations?.length) {
      return (
        <div className="text-center py-4 text-gray-500">
          No organizations available
        </div>
      );
    }

    return (
      <select
        value={selectedOrganization}
        onChange={handleOrgChange}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan"
        disabled={isCreating}
      >
        <option value="">Select an organization</option>
        {organizationsResponse.organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>
    );
  };
  ```
</pattern>

<pattern name="error-handling">
  ```typescript
  // Handle organization-related errors
  const createProjectMutation = trpc.project.createFromTemplate.useMutation({
    onSuccess: (result) => {
      setIsCreating(false);
      onClose();
      router.push(`/projects/${result.project.id}`);
      router.refresh();
    },
    onError: (error) => {
      setIsCreating(false);

      if (error.message.includes('organization')) {
        toast.error('Organization error: ' + error.message);
      } else {
        toast.error('Failed to create project: ' + error.message);
      }
    }
  });
  ```
</pattern>

<pattern name="form-reset">
  ```typescript
  // Reset form state including organization selection
  const resetForm = () => {
    setStep('template');
    setSelectedTemplate(null);
    setProjectName('');
    setProjectDescription('');
    setSelectedOrganization(''); // Reset organization selection
    setIsCreating(false);
  };

  // Reset on modal close
  const handleClose = () => {
    resetForm();
    onClose();
  };
  ```
</pattern>

<pattern name="accessible-labels">
  ```typescript
  // Proper accessibility labels for organization field
  <div>
    <label
      htmlFor="organizationSelect"
      className="block text-sm font-medium text-gray-700 mb-2"
    >
      Organization
    </label>
    <select
      id="organizationSelect"
      value={selectedOrganization}
      onChange={handleOrgChange}
      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-scex-cyan focus:border-scex-cyan text-gray-900"
      disabled={isCreating}
      aria-describedby="organizationHelp"
    >
      <option value="">Select an organization</option>
      {/* ... options ... */}
    </select>
    <p id="organizationHelp" className="mt-1 text-xs text-gray-500">
      Choose the client organization for this project
    </p>
  </div>
  ```
</pattern>
</patterns>