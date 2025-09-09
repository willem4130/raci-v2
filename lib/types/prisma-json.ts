/**
 * Prisma JSON Field Type Definitions
 * 
 * Defines proper TypeScript types for JSON fields used in the Prisma schema,
 * eliminating the need for 'as any' casts when working with JSON data.
 */

import type {
  RACIRole,
  TaskPriority,
  TaskStatus,
  TaskCategory,
  StakeholderRole,
  Department,
  MatrixTemplate,
  ProjectStatus,
  ValidationSeverity,
} from './raci';

// ============================================================================
// Audit Log Metadata Types
// ============================================================================

/**
 * Metadata structure for audit log entries
 */
export interface AuditLogMetadata {
  /** Changes made in this audit log entry */
  readonly changes: readonly AuditLogChange[];
  /** User agent string from the request */
  readonly userAgent?: string;
  /** IP address of the user making the change */
  readonly ipAddress?: string;
  /** Additional context about the operation */
  readonly context?: Record<string, unknown>;
  /** Request ID for tracing */
  readonly requestId?: string;
  /** Session ID if applicable */
  readonly sessionId?: string;
  /** Source of the change (web, api, mobile, etc.) */
  readonly source?: 'web' | 'api' | 'mobile' | 'system' | 'import' | 'migration';
  /** Batch operation ID if part of bulk operation */
  readonly batchId?: string;
  /** Parent operation ID for nested operations */
  readonly parentOperationId?: string;
  /** Operation duration in milliseconds */
  readonly duration?: number;
  /** Additional flags or metadata */
  readonly flags?: readonly string[];
}

/**
 * Individual change within an audit log entry
 */
export interface AuditLogChange {
  /** Field that was changed */
  readonly field: string;
  /** Previous value */
  readonly oldValue: unknown;
  /** New value */
  readonly newValue: unknown;
  /** Type of change */
  readonly changeType: 'create' | 'update' | 'delete' | 'assign' | 'unassign';
  /** Whether this field is considered sensitive */
  readonly isSensitive?: boolean;
}

/**
 * Timeline statistics data structure for audit analytics
 */
export interface AuditTimelineData {
  /** Date of the activity */
  readonly date: string; // ISO date string
  /** Number of activities on this date */
  readonly count: number;
  /** Types of activities and their counts */
  readonly activities: Record<string, number>;
}

// ============================================================================
// Project Settings Types
// ============================================================================

/**
 * Project-level configuration settings stored as JSON
 */
export interface ProjectSettings {
  /** Default matrix template to use for new matrices in this project */
  readonly defaultMatrixTemplate: MatrixTemplate;
  /** Whether stakeholders are shared across matrices in this project */
  readonly sharedStakeholders: boolean;
  /** Enable matrix versioning and change history */
  readonly enableVersioning: boolean;
  /** Require approval for certain changes */
  readonly requireApproval: boolean;
  /** Notification preferences */
  readonly notificationSettings: NotificationSettings;
  /** Custom field definitions */
  readonly customFields: readonly CustomFieldDefinition[];
  /** Workflow automation rules */
  readonly automationRules: readonly AutomationRule[];
  /** Integration settings */
  readonly integrations: IntegrationSettings;
  /** Access control settings */
  readonly accessControl: AccessControlSettings;
}

/**
 * Organization-level settings stored as JSON
 */
export interface OrganizationSettings {
  /** Default project settings template */
  readonly defaultProjectSettings: Partial<ProjectSettings>;
  /** Branding configuration */
  readonly branding: BrandingSettings;
  /** Security policies */
  readonly security: SecuritySettings;
  /** Billing and subscription info */
  readonly subscription: SubscriptionSettings;
  /** Feature flags */
  readonly features: FeatureFlags;
  /** Audit retention policy */
  readonly auditRetention: AuditRetentionSettings;
}

/**
 * Notification preferences and settings
 */
export interface NotificationSettings {
  /** Enable email notifications */
  readonly emailNotifications: boolean;
  /** Notify on assignment changes */
  readonly assignmentChanges: boolean;
  /** Notify on matrix updates */
  readonly matrixUpdates: boolean;
  /** Send weekly digest emails */
  readonly weeklyDigest: boolean;
  /** Notify on comments */
  readonly commentNotifications: boolean;
  /** Notify on validation issues */
  readonly validationAlerts: boolean;
  /** Custom notification channels */
  readonly customChannels: readonly NotificationChannel[];
}

/**
 * Custom notification channel configuration
 */
export interface NotificationChannel {
  /** Channel identifier */
  readonly id: string;
  /** Channel type */
  readonly type: 'email' | 'slack' | 'webhook' | 'sms';
  /** Channel name */
  readonly name: string;
  /** Channel configuration */
  readonly config: Record<string, unknown>;
  /** Whether channel is enabled */
  readonly enabled: boolean;
}

/**
 * Custom field definition for extending core entities
 */
export interface CustomFieldDefinition {
  /** Field identifier */
  readonly id: string;
  /** Human-readable field name */
  readonly name: string;
  /** Field data type */
  readonly type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'multiselect';
  /** Field description */
  readonly description?: string;
  /** Whether field is required */
  readonly required: boolean;
  /** Options for select/multiselect fields */
  readonly options?: readonly string[];
  /** Default value */
  readonly defaultValue?: unknown;
  /** Validation rules */
  readonly validation?: Record<string, unknown>;
}

/**
 * Automation rule for workflow automation
 */
export interface AutomationRule {
  /** Rule identifier */
  readonly id: string;
  /** Rule name */
  readonly name: string;
  /** Rule description */
  readonly description?: string;
  /** Rule trigger conditions */
  readonly trigger: AutomationTrigger;
  /** Actions to perform */
  readonly actions: readonly AutomationAction[];
  /** Whether rule is enabled */
  readonly enabled: boolean;
}

/**
 * Automation trigger condition
 */
export interface AutomationTrigger {
  /** Event type that triggers the rule */
  readonly event: 'assignment_created' | 'assignment_updated' | 'task_created' | 'task_updated' | 'validation_failed';
  /** Additional conditions */
  readonly conditions: Record<string, unknown>;
}

/**
 * Automation action to perform
 */
export interface AutomationAction {
  /** Action type */
  readonly type: 'send_notification' | 'assign_role' | 'create_task' | 'update_field';
  /** Action configuration */
  readonly config: Record<string, unknown>;
}

/**
 * Integration settings for external systems
 */
export interface IntegrationSettings {
  /** Slack integration */
  readonly slack?: SlackIntegration;
  /** Microsoft Teams integration */
  readonly teams?: TeamsIntegration;
  /** Jira integration */
  readonly jira?: JiraIntegration;
  /** Custom webhooks */
  readonly webhooks: readonly WebhookIntegration[];
}

/**
 * Slack integration configuration
 */
export interface SlackIntegration {
  /** Whether integration is enabled */
  readonly enabled: boolean;
  /** Workspace ID */
  readonly workspaceId: string;
  /** Bot token (encrypted) */
  readonly botToken: string;
  /** Default channel for notifications */
  readonly defaultChannel: string;
  /** Channel mappings for specific events */
  readonly channelMappings: Record<string, string>;
}

/**
 * Microsoft Teams integration configuration
 */
export interface TeamsIntegration {
  /** Whether integration is enabled */
  readonly enabled: boolean;
  /** Tenant ID */
  readonly tenantId: string;
  /** Application ID */
  readonly applicationId: string;
  /** Team and channel configurations */
  readonly teams: readonly TeamsConfig[];
}

/**
 * Teams configuration
 */
export interface TeamsConfig {
  /** Team ID */
  readonly teamId: string;
  /** Channel ID */
  readonly channelId: string;
  /** Notification types for this channel */
  readonly notificationTypes: readonly string[];
}

/**
 * Jira integration configuration
 */
export interface JiraIntegration {
  /** Whether integration is enabled */
  readonly enabled: boolean;
  /** Jira instance URL */
  readonly instanceUrl: string;
  /** API token (encrypted) */
  readonly apiToken: string;
  /** Default project key */
  readonly defaultProject: string;
  /** Issue type mappings */
  readonly issueTypeMappings: Record<string, string>;
}

/**
 * Webhook integration configuration
 */
export interface WebhookIntegration {
  /** Webhook identifier */
  readonly id: string;
  /** Webhook name */
  readonly name: string;
  /** Webhook URL */
  readonly url: string;
  /** HTTP method */
  readonly method: 'POST' | 'PUT' | 'PATCH';
  /** Headers to include */
  readonly headers: Record<string, string>;
  /** Events that trigger this webhook */
  readonly events: readonly string[];
  /** Whether webhook is enabled */
  readonly enabled: boolean;
  /** Retry configuration */
  readonly retryConfig: WebhookRetryConfig;
}

/**
 * Webhook retry configuration
 */
export interface WebhookRetryConfig {
  /** Maximum number of retry attempts */
  readonly maxRetries: number;
  /** Initial delay between retries in milliseconds */
  readonly initialDelay: number;
  /** Delay multiplier for exponential backoff */
  readonly backoffMultiplier: number;
  /** Maximum delay between retries */
  readonly maxDelay: number;
}

/**
 * Access control settings
 */
export interface AccessControlSettings {
  /** Default permissions for new users */
  readonly defaultPermissions: readonly string[];
  /** Role-based permissions */
  readonly rolePermissions: Record<string, readonly string[]>;
  /** IP address restrictions */
  readonly ipRestrictions: readonly string[];
  /** Require 2FA for sensitive operations */
  readonly require2FA: boolean;
  /** Session timeout in minutes */
  readonly sessionTimeout: number;
}

/**
 * Branding settings for organization
 */
export interface BrandingSettings {
  /** Organization logo URL */
  readonly logoUrl?: string;
  /** Primary brand color */
  readonly primaryColor: string;
  /** Secondary brand color */
  readonly secondaryColor: string;
  /** Custom CSS overrides */
  readonly customCss?: string;
  /** Favicon URL */
  readonly faviconUrl?: string;
}

/**
 * Security settings
 */
export interface SecuritySettings {
  /** Password policy */
  readonly passwordPolicy: PasswordPolicy;
  /** Login attempt limits */
  readonly loginAttempts: LoginAttemptSettings;
  /** Data encryption settings */
  readonly encryption: EncryptionSettings;
  /** Audit logging settings */
  readonly auditLogging: AuditLoggingSettings;
}

/**
 * Password policy configuration
 */
export interface PasswordPolicy {
  /** Minimum password length */
  readonly minLength: number;
  /** Require uppercase letters */
  readonly requireUppercase: boolean;
  /** Require lowercase letters */
  readonly requireLowercase: boolean;
  /** Require numbers */
  readonly requireNumbers: boolean;
  /** Require special characters */
  readonly requireSpecialChars: boolean;
  /** Password expiry in days */
  readonly expiryDays?: number;
  /** Number of previous passwords to remember */
  readonly preventReuse: number;
}

/**
 * Login attempt settings
 */
export interface LoginAttemptSettings {
  /** Maximum failed attempts before lockout */
  readonly maxAttempts: number;
  /** Lockout duration in minutes */
  readonly lockoutDuration: number;
  /** Reset attempts after this duration in minutes */
  readonly resetDuration: number;
}

/**
 * Encryption settings
 */
export interface EncryptionSettings {
  /** Enable field-level encryption */
  readonly fieldEncryption: boolean;
  /** Encryption algorithm */
  readonly algorithm: string;
  /** Key rotation schedule */
  readonly keyRotationDays: number;
}

/**
 * Audit logging settings
 */
export interface AuditLoggingSettings {
  /** Enable audit logging */
  readonly enabled: boolean;
  /** Log level */
  readonly logLevel: 'minimal' | 'standard' | 'detailed';
  /** Include IP addresses */
  readonly includeIpAddresses: boolean;
  /** Include user agents */
  readonly includeUserAgents: boolean;
  /** Log data changes */
  readonly logDataChanges: boolean;
}

/**
 * Subscription settings
 */
export interface SubscriptionSettings {
  /** Subscription plan */
  readonly plan: 'free' | 'starter' | 'professional' | 'enterprise';
  /** Plan limits */
  readonly limits: SubscriptionLimits;
  /** Billing information */
  readonly billing: BillingSettings;
  /** Feature entitlements */
  readonly entitlements: readonly string[];
}

/**
 * Subscription limits
 */
export interface SubscriptionLimits {
  /** Maximum number of projects */
  readonly maxProjects: number;
  /** Maximum number of matrices per project */
  readonly maxMatricesPerProject: number;
  /** Maximum number of tasks per matrix */
  readonly maxTasksPerMatrix: number;
  /** Maximum number of stakeholders per project */
  readonly maxStakeholdersPerProject: number;
  /** Maximum file upload size in MB */
  readonly maxFileUploadMB: number;
  /** API rate limit per hour */
  readonly apiRateLimit: number;
}

/**
 * Billing settings
 */
export interface BillingSettings {
  /** Billing cycle */
  readonly cycle: 'monthly' | 'annual';
  /** Next billing date */
  readonly nextBillingDate: string; // ISO date string
  /** Payment method */
  readonly paymentMethod?: 'card' | 'invoice';
  /** Billing contact */
  readonly billingContact?: BillingContact;
}

/**
 * Billing contact information
 */
export interface BillingContact {
  /** Contact name */
  readonly name: string;
  /** Contact email */
  readonly email: string;
  /** Company name */
  readonly company?: string;
  /** Billing address */
  readonly address?: BillingAddress;
}

/**
 * Billing address
 */
export interface BillingAddress {
  /** Street address line 1 */
  readonly line1: string;
  /** Street address line 2 */
  readonly line2?: string;
  /** City */
  readonly city: string;
  /** State or province */
  readonly state: string;
  /** Postal code */
  readonly postalCode: string;
  /** Country code */
  readonly country: string;
}

/**
 * Feature flags for the organization
 */
export interface FeatureFlags {
  /** Enable advanced validation rules */
  readonly advancedValidation: boolean;
  /** Enable real-time collaboration */
  readonly realTimeCollaboration: boolean;
  /** Enable custom fields */
  readonly customFields: boolean;
  /** Enable automation rules */
  readonly automationRules: boolean;
  /** Enable advanced reporting */
  readonly advancedReporting: boolean;
  /** Enable API access */
  readonly apiAccess: boolean;
  /** Enable SSO integration */
  readonly ssoIntegration: boolean;
  /** Enable audit export */
  readonly auditExport: boolean;
}

/**
 * Audit retention settings
 */
export interface AuditRetentionSettings {
  /** Retention period in days */
  readonly retentionDays: number;
  /** Archive old audit logs */
  readonly enableArchive: boolean;
  /** Archive storage location */
  readonly archiveStorage?: 's3' | 'gcs' | 'azure';
  /** Archive after days */
  readonly archiveAfterDays?: number;
  /** Auto-delete archived logs after days */
  readonly deleteArchivedAfterDays?: number;
}

// ============================================================================
// Template Data Types
// ============================================================================

/**
 * Template data structure for pre-built RACI matrices
 */
export interface TemplateData {
  /** Template metadata */
  readonly metadata: TemplateMetadata;
  /** Pre-defined tasks in this template */
  readonly tasks: readonly TemplateTask[];
  /** Pre-defined stakeholder roles in this template */
  readonly stakeholderRoles: readonly TemplateStakeholderRole[];
  /** Pre-defined assignments between tasks and roles */
  readonly assignments: readonly TemplateAssignment[];
  /** Template configuration settings */
  readonly settings: TemplateSettings;
}

/**
 * Template metadata
 */
export interface TemplateMetadata {
  /** Template version */
  readonly version: string;
  /** Template author */
  readonly author: string;
  /** Template description */
  readonly description: string;
  /** Tags for categorization */
  readonly tags: readonly string[];
  /** Industry or domain this template is for */
  readonly industry?: string;
  /** Project type this template is suitable for */
  readonly projectType?: string;
  /** Estimated project duration */
  readonly estimatedDuration?: string;
  /** Complexity level */
  readonly complexity: 'simple' | 'moderate' | 'complex' | 'enterprise';
  /** Last updated timestamp */
  readonly lastUpdated: string; // ISO date string
}

/**
 * Pre-defined task in a template
 */
export interface TemplateTask {
  /** Task identifier within template */
  readonly id: string;
  /** Task name */
  readonly name: string;
  /** Task description */
  readonly description?: string;
  /** Task category */
  readonly category: TaskCategory;
  /** Suggested priority */
  readonly priority: TaskPriority;
  /** Estimated duration */
  readonly estimatedDuration?: string;
  /** Dependencies on other template tasks */
  readonly dependencies: readonly string[];
  /** Task order in the matrix */
  readonly order: number;
  /** Whether this task is optional */
  readonly optional: boolean;
  /** Tags for this task */
  readonly tags: readonly string[];
}

/**
 * Pre-defined stakeholder role in a template
 */
export interface TemplateStakeholderRole {
  /** Role identifier within template */
  readonly id: string;
  /** Role name */
  readonly name: string;
  /** Role description */
  readonly description?: string;
  /** Stakeholder role type */
  readonly role: StakeholderRole;
  /** Department this role typically belongs to */
  readonly department: Department;
  /** Whether this is an external role */
  readonly isExternal: boolean;
  /** Suggested color for visual identification */
  readonly color: string;
  /** Skills or qualifications for this role */
  readonly skills: readonly string[];
  /** Typical workload for this role */
  readonly workloadLevel: 'low' | 'medium' | 'high';
}

/**
 * Pre-defined assignment in a template
 */
export interface TemplateAssignment {
  /** Task ID within template */
  readonly taskId: string;
  /** Stakeholder role ID within template */
  readonly stakeholderRoleId: string;
  /** RACI role assignment */
  readonly role: RACIRole;
  /** Notes about this assignment */
  readonly notes?: string;
  /** Confidence level of this assignment */
  readonly confidence: number; // 1-5 scale
}

/**
 * Template configuration settings
 */
export interface TemplateSettings {
  /** Allow customization of tasks */
  readonly allowTaskCustomization: boolean;
  /** Allow customization of stakeholder roles */
  readonly allowRoleCustomization: boolean;
  /** Allow customization of assignments */
  readonly allowAssignmentCustomization: boolean;
  /** Validation rules to apply */
  readonly validationRules: readonly string[];
  /** Default matrix settings */
  readonly defaultMatrixSettings: Partial<MatrixSettings>;
}

/**
 * Matrix settings that can be included in templates
 */
export interface MatrixSettings {
  /** Enforce single accountable rule */
  readonly enforceAccountableRule: boolean;
  /** Require at least one responsible per task */
  readonly requireResponsible: boolean;
  /** Allow multiple accountable assignments */
  readonly allowMultipleAccountable: boolean;
  /** Show confidence scores in matrix */
  readonly showConfidenceScores: boolean;
  /** Enable comments on assignments */
  readonly enableComments: boolean;
  /** Enable audit trail */
  readonly enableAuditTrail: boolean;
  /** Default task priority */
  readonly defaultTaskPriority: TaskPriority;
  /** Color scheme */
  readonly colorScheme: 'default' | 'colorblind' | 'high_contrast';
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if a value is valid AuditLogMetadata
 */
export function isAuditLogMetadata(value: unknown): value is AuditLogMetadata {
  return (
    typeof value === 'object' &&
    value !== null &&
    'changes' in value &&
    Array.isArray((value as any).changes)
  );
}

/**
 * Type guard to check if a value is valid ProjectSettings
 */
export function isProjectSettings(value: unknown): value is ProjectSettings {
  return (
    typeof value === 'object' &&
    value !== null &&
    'defaultMatrixTemplate' in value &&
    'sharedStakeholders' in value &&
    'enableVersioning' in value
  );
}

/**
 * Type guard to check if a value is valid TemplateData
 */
export function isTemplateData(value: unknown): value is TemplateData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'metadata' in value &&
    'tasks' in value &&
    'stakeholderRoles' in value &&
    Array.isArray((value as any).tasks) &&
    Array.isArray((value as any).stakeholderRoles)
  );
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Extract specific audit log metadata types
 */
export type AuditMetadataForEntity<T extends string> = AuditLogMetadata & {
  readonly context: {
    readonly entityType: T;
    readonly [key: string]: unknown;
  };
};

/**
 * Settings union type for all possible settings
 */
export type AllSettings = ProjectSettings | OrganizationSettings;

/**
 * Template data union for different template types
 */
export type TypedTemplateData<T extends MatrixTemplate = MatrixTemplate> = TemplateData & {
  readonly metadata: TemplateMetadata & {
    readonly templateType: T;
  };
};