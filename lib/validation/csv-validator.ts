/**
 * CSV Validation Engine for RACI Matrix Pro
 * 
 * Comprehensive validation system for CSV import data with advanced
 * error detection, conflict resolution, and data integrity checks.
 */

import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import type {
  RawCSVData,
  ProcessedCSVRow,
  CSVFieldMapping,
  CSVValidationIssue,
  CSVValidationSummary,
  CSVConflict,
  CSVValidationIssueType,
  CSVValidationSeverity,
  CSVConflictType,
  ConflictResolutionStrategy,
  CSVImportOptions,
  CSVFieldType,
} from '@/types/csv';
import type {
  RACIRole,
  TaskPriority,
  TaskStatus,
  StakeholderRole,
  Department,
  Task,
  Stakeholder,
  RACIAssignment,
} from '@/lib/types/raci';
import { RACI_ROLES, isRACIRole } from '@/lib/types/raci';

// ============================================================================
// Validation Engine Class
// ============================================================================

export class CSVValidationEngine {
  private readonly existingData: {
    tasks: Task[];
    stakeholders: Stakeholder[];
    assignments: RACIAssignment[];
  };
  
  private validationRules: Map<string, ValidationRule>;
  private customValidators: Map<string, CustomValidator>;

  constructor(existingData?: {
    tasks?: Task[];
    stakeholders?: Stakeholder[];
    assignments?: RACIAssignment[];
  }) {
    this.existingData = {
      tasks: existingData?.tasks || [],
      stakeholders: existingData?.stakeholders || [],
      assignments: existingData?.assignments || [],
    };
    
    this.validationRules = new Map();
    this.customValidators = new Map();
    this.initializeDefaultRules();
  }

  /**
   * Validate parsed CSV data with comprehensive checks
   */
  async validateCSVData(
    rawData: RawCSVData,
    fieldMappings: CSVFieldMapping[],
    options: CSVImportOptions
  ): Promise<{
    processedRows: ProcessedCSVRow[];
    validationSummary: CSVValidationSummary;
    conflicts: CSVConflict[];
  }> {
    const processedRows: ProcessedCSVRow[] = [];
    const allIssues: CSVValidationIssue[] = [];
    const conflicts: CSVConflict[] = [];

    // Process each row
    for (let i = 0; i < rawData.rows.length; i++) {
      const rawRow = rawData.rows[i];
      if (!rawRow) continue;
      
      if (options.validation.skipEmptyRows && this.isEmptyRow(rawRow)) {
        continue;
      }

      const processedRow = await this.validateRow(
        rawRow,
        i,
        fieldMappings,
        options,
        processedRows
      );

      processedRows.push(processedRow);
      allIssues.push(...processedRow.issues);
      
      if (processedRow.conflict) {
        conflicts.push(processedRow.conflict);
      }
    }

    // Generate validation summary
    const validationSummary = this.generateValidationSummary(
      processedRows,
      allIssues
    );

    return {
      processedRows,
      validationSummary,
      conflicts,
    };
  }

  /**
   * Validate individual row
   */
  private async validateRow(
    rawRow: Record<string, any>,
    index: number,
    fieldMappings: CSVFieldMapping[],
    options: CSVImportOptions,
    previousRows: ProcessedCSVRow[]
  ): Promise<ProcessedCSVRow> {
    const issues: CSVValidationIssue[] = [];
    const mappedData: Record<string, any> = {};

    // Map and validate each field
    for (const mapping of fieldMappings) {
      const rawValue = rawRow[mapping.sourceField];
      const validationResult = await this.validateField(
        rawValue,
        mapping,
        rawRow,
        index,
        previousRows
      );

      mappedData[mapping.targetField] = validationResult.value;
      issues.push(...validationResult.issues);
    }

    // Run cross-field validation
    const crossFieldIssues = await this.validateCrossFields(
      mappedData,
      index,
      options
    );
    issues.push(...crossFieldIssues);

    // Check for business rule violations
    const businessRuleIssues = await this.validateBusinessRules(
      mappedData,
      index,
      options
    );
    issues.push(...businessRuleIssues);

    // Detect conflicts with existing data
    const conflict = await this.detectConflicts(
      mappedData,
      index,
      options.strategy
    );

    const isValid = !issues.some(issue => issue.severity === 'error');

    return {
      index,
      raw: rawRow,
      mapped: mappedData,
      issues,
      isValid,
      conflict,
    };
  }

  /**
   * Validate individual field with type checking and constraints
   */
  private async validateField(
    rawValue: any,
    mapping: CSVFieldMapping,
    row: Record<string, any>,
    rowIndex: number,
    previousRows: ProcessedCSVRow[]
  ): Promise<{
    value: any;
    issues: CSVValidationIssue[];
  }> {
    const issues: CSVValidationIssue[] = [];
    let value = rawValue;

    // Handle empty values
    if (this.isEmptyValue(rawValue)) {
      if (mapping.required) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: mapping.targetField,
          severity: 'error',
          type: 'required_field_missing',
          message: `Required field '${mapping.targetField}' is missing`,
          currentValue: rawValue,
        }));
        return { value: mapping.defaultValue, issues };
      } else {
        return { value: mapping.defaultValue, issues };
      }
    }

    // Apply custom transformation
    if (mapping.transform) {
      try {
        value = mapping.transform(value, row);
      } catch (error) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: mapping.targetField,
          severity: 'error',
          type: 'data_type_mismatch',
          message: `Transformation failed: ${error}`,
          currentValue: rawValue,
        }));
        return { value: rawValue, issues };
      }
    }

    // Type validation
    const typeValidationResult = this.validateFieldType(
      value,
      mapping.dataType,
      rowIndex,
      mapping.targetField
    );
    
    value = typeValidationResult.value;
    issues.push(...typeValidationResult.issues);

    // Field-specific validation
    if (mapping.validation) {
      const fieldValidationIssues = this.validateFieldConstraints(
        value,
        mapping.validation,
        rowIndex,
        mapping.targetField,
        row
      );
      issues.push(...fieldValidationIssues);
    }

    // Domain-specific validation
    const domainValidationIssues = await this.validateDomainRules(
      value,
      mapping.targetField,
      rowIndex,
      row,
      previousRows
    );
    issues.push(...domainValidationIssues);

    return { value, issues };
  }

  /**
   * Validate field data type and convert if necessary
   */
  private validateFieldType(
    value: any,
    expectedType: CSVFieldType,
    rowIndex: number,
    fieldName: string
  ): { value: any; issues: CSVValidationIssue[] } {
    const issues: CSVValidationIssue[] = [];

    try {
      switch (expectedType) {
        case 'string':
          return { value: String(value), issues };

        case 'number':
          const numValue = Number(value);
          if (isNaN(numValue)) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'error',
              type: 'data_type_mismatch',
              message: `Expected number, got '${value}'`,
              currentValue: value,
              expectedValue: 'number',
            }));
            return { value: null, issues };
          }
          return { value: numValue, issues };

        case 'boolean':
          const boolValue = this.parseBoolean(value);
          if (boolValue === null) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'error',
              type: 'data_type_mismatch',
              message: `Expected boolean, got '${value}'`,
              currentValue: value,
              expectedValue: 'true/false',
            }));
            return { value: null, issues };
          }
          return { value: boolValue, issues };

        case 'date':
          const dateValue = this.parseDate(value);
          if (!dateValue) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'error',
              type: 'data_type_mismatch',
              message: `Invalid date format: '${value}'`,
              currentValue: value,
              expectedValue: 'YYYY-MM-DD or ISO date',
            }));
            return { value: null, issues };
          }
          return { value: dateValue, issues };

        case 'email':
          if (!this.isValidEmail(value)) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'error',
              type: 'invalid_format',
              message: `Invalid email format: '${value}'`,
              currentValue: value,
              expectedValue: 'valid email address',
            }));
            return { value: null, issues };
          }
          return { value: String(value), issues };

        case 'url':
          if (!this.isValidUrl(value)) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'error',
              type: 'invalid_format',
              message: `Invalid URL format: '${value}'`,
              currentValue: value,
              expectedValue: 'valid URL',
            }));
            return { value: null, issues };
          }
          return { value: String(value), issues };

        case 'array':
          const arrayValue = this.parseArray(value);
          return { value: arrayValue, issues };

        case 'id':
          if (!this.isValidId(value)) {
            issues.push(this.createValidationIssue({
              rowIndex,
              fieldName,
              severity: 'warning',
              type: 'invalid_format',
              message: `Invalid ID format: '${value}' - will generate new ID`,
              currentValue: value,
              expectedValue: 'UUID format',
            }));
            return { value: uuidv4(), issues };
          }
          return { value: String(value), issues };

        default:
          return { value, issues };
      }
    } catch (error) {
      issues.push(this.createValidationIssue({
        rowIndex,
        fieldName,
        severity: 'error',
        type: 'data_type_mismatch',
        message: `Type conversion failed: ${error}`,
        currentValue: value,
      }));
      return { value: null, issues };
    }
  }

  /**
   * Validate field constraints (length, pattern, etc.)
   */
  private validateFieldConstraints(
    value: any,
    validation: NonNullable<CSVFieldMapping['validation']>,
    rowIndex: number,
    fieldName: string,
    row: Record<string, any>
  ): CSVValidationIssue[] {
    const issues: CSVValidationIssue[] = [];

    // String length validation
    if (typeof value === 'string') {
      if (validation.minLength && value.length < validation.minLength) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'constraint_violation',
          message: `Value too short: minimum ${validation.minLength} characters`,
          currentValue: value,
          expectedValue: `≥${validation.minLength} characters`,
        }));
      }

      if (validation.maxLength && value.length > validation.maxLength) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'constraint_violation',
          message: `Value too long: maximum ${validation.maxLength} characters`,
          currentValue: value,
          expectedValue: `≤${validation.maxLength} characters`,
        }));
      }

      if (validation.pattern && !validation.pattern.test(value)) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'invalid_format',
          message: `Value doesn't match required pattern`,
          currentValue: value,
        }));
      }
    }

    // Enum value validation
    if (validation.allowedValues && !validation.allowedValues.includes(String(value))) {
      issues.push(this.createValidationIssue({
        rowIndex,
        fieldName,
        severity: 'error',
        type: 'invalid_enum_value',
        message: `Invalid value: '${value}'. Allowed values: ${validation.allowedValues.join(', ')}`,
        currentValue: value,
        expectedValue: validation.allowedValues,
      }));
    }

    // Custom validation
    if (validation.custom) {
      const customResult = validation.custom(value, row);
      if (customResult !== true) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'business_rule_violation',
          message: typeof customResult === 'string' ? customResult : 'Custom validation failed',
          currentValue: value,
        }));
      }
    }

    return issues;
  }

  /**
   * Validate domain-specific business rules
   */
  private async validateDomainRules(
    value: any,
    fieldName: string,
    rowIndex: number,
    row: Record<string, any>,
    previousRows: ProcessedCSVRow[]
  ): Promise<CSVValidationIssue[]> {
    const issues: CSVValidationIssue[] = [];

    // RACI role validation
    if (fieldName === 'role' && !isRACIRole(value)) {
      issues.push(this.createValidationIssue({
        rowIndex,
        fieldName,
        severity: 'error',
        type: 'invalid_enum_value',
        message: `Invalid RACI role: '${value}'. Must be one of: ${RACI_ROLES.join(', ')}`,
        currentValue: value,
        expectedValue: RACI_ROLES,
      }));
    }

    // Task priority validation
    if (fieldName === 'priority') {
      const validPriorities = ['low', 'medium', 'high', 'critical'];
      if (!validPriorities.includes(value)) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'invalid_enum_value',
          message: `Invalid priority: '${value}'. Must be one of: ${validPriorities.join(', ')}`,
          currentValue: value,
          expectedValue: validPriorities,
        }));
      }
    }

    // Task status validation
    if (fieldName === 'status') {
      const validStatuses = ['not_started', 'in_progress', 'completed', 'on_hold', 'cancelled'];
      if (!validStatuses.includes(value)) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'invalid_enum_value',
          message: `Invalid status: '${value}'. Must be one of: ${validStatuses.join(', ')}`,
          currentValue: value,
          expectedValue: validStatuses,
        }));
      }
    }

    // Email uniqueness check (for stakeholders)
    if (fieldName === 'email' && value) {
      const duplicateInCSV = previousRows.find(
        row => row.mapped.email === value && row.mapped.email !== null
      );
      if (duplicateInCSV) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'error',
          type: 'duplicate_key',
          message: `Duplicate email found in CSV at row ${duplicateInCSV.index + 1}`,
          currentValue: value,
        }));
      }
    }

    // Name uniqueness check within scope
    if (fieldName === 'name' && value) {
      const duplicateInCSV = previousRows.find(
        row => row.mapped.name === value
      );
      if (duplicateInCSV) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName,
          severity: 'warning',
          type: 'duplicate_key',
          message: `Duplicate name found in CSV at row ${duplicateInCSV.index + 1}`,
          currentValue: value,
          suggestion: 'Consider adding a suffix to make names unique',
        }));
      }
    }

    return issues;
  }

  /**
   * Validate cross-field relationships
   */
  private async validateCrossFields(
    mappedData: Record<string, any>,
    rowIndex: number,
    options: CSVImportOptions
  ): Promise<CSVValidationIssue[]> {
    const issues: CSVValidationIssue[] = [];

    // Date range validation
    if (mappedData.startDate && mappedData.endDate) {
      const start = new Date(mappedData.startDate);
      const end = new Date(mappedData.endDate);
      
      if (start > end) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: 'endDate',
          severity: 'error',
          type: 'constraint_violation',
          message: 'End date must be after start date',
          currentValue: mappedData.endDate,
        }));
      }
    }

    // Hour estimates validation
    if (mappedData.estimatedHours && mappedData.actualHours) {
      const estimated = Number(mappedData.estimatedHours);
      const actual = Number(mappedData.actualHours);
      
      if (actual > estimated * 3) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: 'actualHours',
          severity: 'warning',
          type: 'business_rule_violation',
          message: 'Actual hours significantly exceed estimate (>300%)',
          currentValue: mappedData.actualHours,
        }));
      }
    }

    // Status and completion validation
    if (mappedData.status === 'completed' && mappedData.endDate) {
      const endDate = new Date(mappedData.endDate);
      const now = new Date();
      
      if (endDate > now) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: 'status',
          severity: 'warning',
          type: 'business_rule_violation',
          message: 'Task marked as completed but end date is in the future',
          currentValue: mappedData.status,
        }));
      }
    }

    return issues;
  }

  /**
   * Validate business rules
   */
  private async validateBusinessRules(
    mappedData: Record<string, any>,
    rowIndex: number,
    options: CSVImportOptions
  ): Promise<CSVValidationIssue[]> {
    const issues: CSVValidationIssue[] = [];

    // Run custom validation rules
    for (const rule of options.validation.customRules || []) {
      try {
        const ruleIssues = rule.validator({ 
          index: rowIndex,
          raw: {},
          mapped: mappedData,
          issues: [],
          isValid: true,
        }, []);
        issues.push(...ruleIssues);
      } catch (error) {
        issues.push(this.createValidationIssue({
          rowIndex,
          fieldName: 'general',
          severity: 'error',
          type: 'business_rule_violation',
          message: `Custom validation rule '${rule.name}' failed: ${error}`,
          currentValue: mappedData,
        }));
      }
    }

    return issues;
  }

  /**
   * Detect conflicts with existing data
   */
  private async detectConflicts(
    mappedData: Record<string, any>,
    rowIndex: number,
    strategy: ConflictResolutionStrategy
  ): Promise<CSVConflict | undefined> {
    // Skip conflict detection for certain strategies
    if (strategy === 'create_version') {
      return undefined;
    }

    // Check for ID conflicts
    if (mappedData.id) {
      const existingRecord = this.findExistingRecord(mappedData.id, mappedData);
      if (existingRecord) {
        return this.createConflict({
          rowIndex,
          type: 'duplicate_id',
          fieldName: 'id',
          existingValue: existingRecord,
          newValue: mappedData,
          severity: 'error',
        });
      }
    }

    // Check for email conflicts (stakeholders)
    if (mappedData.email) {
      const existingStakeholder = this.existingData.stakeholders.find(
        s => s.email === mappedData.email
      );
      if (existingStakeholder) {
        return this.createConflict({
          rowIndex,
          type: 'email_conflict',
          fieldName: 'email',
          existingValue: existingStakeholder,
          newValue: mappedData,
          severity: 'warning',
        });
      }
    }

    // Check for name conflicts
    if (mappedData.name) {
      const existingRecord = this.findExistingRecordByName(mappedData.name, mappedData);
      if (existingRecord) {
        return this.createConflict({
          rowIndex,
          type: 'name_conflict',
          fieldName: 'name',
          existingValue: existingRecord,
          newValue: mappedData,
          severity: 'warning',
        });
      }
    }

    return undefined;
  }

  /**
   * Generate comprehensive validation summary
   */
  private generateValidationSummary(
    processedRows: ProcessedCSVRow[],
    allIssues: CSVValidationIssue[]
  ): CSVValidationSummary {
    const totalRows = processedRows.length;
    const validRows = processedRows.filter(row => row.isValid).length;
    const invalidRows = totalRows - validRows;

    const issuesBySeverity = allIssues.reduce((acc, issue) => {
      acc[issue.severity] = (acc[issue.severity] || 0) + 1;
      return acc;
    }, {} as Record<CSVValidationSeverity, number>);

    const issuesByType = allIssues.reduce((acc, issue) => {
      acc[issue.type] = (acc[issue.type] || 0) + 1;
      return acc;
    }, {} as Record<CSVValidationIssueType, number>);

    const errorCount = issuesBySeverity.error || 0;
    const isValid = errorCount === 0;
    const score = totalRows > 0 ? Math.round((validRows / totalRows) * 100) : 0;

    return {
      totalRows,
      validRows,
      invalidRows,
      totalIssues: allIssues.length,
      issuesBySeverity,
      issuesByType,
      isValid,
      score,
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private initializeDefaultRules(): void {
    // Initialize default validation rules
    // Can be extended with custom rules
  }

  private isEmptyRow(row: Record<string, any>): boolean {
    return Object.values(row).every(value => 
      value === null || value === undefined || String(value).trim() === ''
    );
  }

  private isEmptyValue(value: any): boolean {
    return value === null || value === undefined || String(value).trim() === '';
  }

  private parseBoolean(value: any): boolean | null {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const lower = value.toLowerCase().trim();
      if (['true', 'yes', '1', 'on'].includes(lower)) return true;
      if (['false', 'no', '0', 'off'].includes(lower)) return false;
    }
    if (typeof value === 'number') {
      return value !== 0;
    }
    return null;
  }

  private parseDate(value: any): Date | null {
    if (value instanceof Date) return value;
    if (typeof value === 'string' || typeof value === 'number') {
      const date = new Date(value);
      return isNaN(date.getTime()) ? null : date;
    }
    return null;
  }

  private parseArray(value: any): any[] {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return value.split(',').map(item => item.trim());
      }
    }
    return [value];
  }

  private isValidEmail(value: any): boolean {
    if (typeof value !== 'string') return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  }

  private isValidUrl(value: any): boolean {
    if (typeof value !== 'string') return false;
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }

  private isValidId(value: any): boolean {
    if (typeof value !== 'string') return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(value);
  }

  private findExistingRecord(id: string, mappedData: Record<string, any>): any {
    // Check tasks
    const existingTask = this.existingData.tasks.find(t => t.id === id);
    if (existingTask) return existingTask;

    // Check stakeholders
    const existingStakeholder = this.existingData.stakeholders.find(s => s.id === id);
    if (existingStakeholder) return existingStakeholder;

    // Check assignments
    const existingAssignment = this.existingData.assignments.find(a => a.id === id);
    if (existingAssignment) return existingAssignment;

    return null;
  }

  private findExistingRecordByName(name: string, mappedData: Record<string, any>): any {
    // Check tasks by name
    if ('description' in mappedData) {
      return this.existingData.tasks.find(t => t.name === name);
    }

    // Check stakeholders by name
    if ('email' in mappedData || 'role' in mappedData) {
      return this.existingData.stakeholders.find(s => s.name === name);
    }

    return null;
  }

  private createValidationIssue(params: {
    rowIndex: number;
    fieldName: string;
    severity: CSVValidationSeverity;
    type: CSVValidationIssueType;
    message: string;
    currentValue?: any;
    expectedValue?: any;
    suggestion?: string;
  }): CSVValidationIssue {
    return {
      id: uuidv4(),
      rowIndex: params.rowIndex,
      fieldName: params.fieldName,
      severity: params.severity,
      type: params.type,
      message: params.message,
      currentValue: params.currentValue,
      expectedValue: params.expectedValue,
      suggestion: params.suggestion,
    };
  }

  private createConflict(params: {
    rowIndex: number;
    type: CSVConflictType;
    fieldName: string;
    existingValue: any;
    newValue: any;
    severity: CSVValidationSeverity;
  }): CSVConflict {
    const availableResolutions: ConflictResolutionStrategy[] = [];
    
    // Determine available resolution strategies based on conflict type
    switch (params.type) {
      case 'duplicate_id':
        availableResolutions.push('skip', 'update', 'replace');
        break;
      case 'email_conflict':
      case 'name_conflict':
        availableResolutions.push('skip', 'update', 'merge', 'manual');
        break;
      default:
        availableResolutions.push('skip', 'manual');
    }

    return {
      id: uuidv4(),
      rowIndex: params.rowIndex,
      type: params.type,
      fieldName: params.fieldName,
      existingValue: params.existingValue,
      newValue: params.newValue,
      suggestedResolution: availableResolutions[0] || 'skip',
      availableResolutions,
      severity: params.severity,
      context: {
        conflictType: params.type,
        affectedField: params.fieldName,
      },
    };
  }
}

// ============================================================================
// Type Definitions for Internal Use
// ============================================================================

interface ValidationRule {
  name: string;
  description: string;
  validator: (value: any, context: any) => boolean | string;
}

interface CustomValidator {
  name: string;
  validator: (row: ProcessedCSVRow, allRows: ProcessedCSVRow[]) => CSVValidationIssue[];
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create validation engine with existing data context
 */
export function createCSVValidationEngine(existingData?: {
  tasks?: Task[];
  stakeholders?: Stakeholder[];
  assignments?: RACIAssignment[];
}): CSVValidationEngine {
  return new CSVValidationEngine(existingData);
}

/**
 * Create default field mappings for common CSV formats
 */
export function createDefaultFieldMappings(type: 'tasks' | 'stakeholders' | 'assignments'): CSVFieldMapping[] {
  switch (type) {
    case 'tasks':
      return [
        {
          sourceField: 'id',
          targetField: 'id',
          dataType: 'id',
          required: false,
          description: 'Unique task identifier',
        },
        {
          sourceField: 'name',
          targetField: 'name',
          dataType: 'string',
          required: true,
          validation: { minLength: 1, maxLength: 255 },
          description: 'Task name or title',
        },
        {
          sourceField: 'description',
          targetField: 'description',
          dataType: 'string',
          required: false,
          validation: { maxLength: 1000 },
          description: 'Task description',
        },
        {
          sourceField: 'priority',
          targetField: 'priority',
          dataType: 'enum',
          required: false,
          defaultValue: 'medium',
          validation: { allowedValues: ['low', 'medium', 'high', 'critical'] },
          description: 'Task priority level',
        },
        {
          sourceField: 'status',
          targetField: 'status',
          dataType: 'enum',
          required: false,
          defaultValue: 'not_started',
          validation: { allowedValues: ['not_started', 'in_progress', 'completed', 'on_hold', 'cancelled'] },
          description: 'Current task status',
        },
      ];

    case 'stakeholders':
      return [
        {
          sourceField: 'id',
          targetField: 'id',
          dataType: 'id',
          required: false,
          description: 'Unique stakeholder identifier',
        },
        {
          sourceField: 'name',
          targetField: 'name',
          dataType: 'string',
          required: true,
          validation: { minLength: 1, maxLength: 255 },
          description: 'Stakeholder full name',
        },
        {
          sourceField: 'email',
          targetField: 'email',
          dataType: 'email',
          required: false,
          description: 'Email address',
        },
        {
          sourceField: 'role',
          targetField: 'role',
          dataType: 'string',
          required: false,
          defaultValue: 'other',
          description: 'Stakeholder role or position',
        },
        {
          sourceField: 'department',
          targetField: 'department',
          dataType: 'string',
          required: false,
          defaultValue: 'other',
          description: 'Department or team',
        },
      ];

    case 'assignments':
      return [
        {
          sourceField: 'task_name',
          targetField: 'taskId',
          dataType: 'string',
          required: true,
          description: 'Task name or ID',
        },
        {
          sourceField: 'stakeholder_name',
          targetField: 'stakeholderId',
          dataType: 'string',
          required: true,
          description: 'Stakeholder name or ID',
        },
        {
          sourceField: 'role',
          targetField: 'role',
          dataType: 'enum',
          required: true,
          validation: { allowedValues: RACI_ROLES },
          description: 'RACI role assignment',
        },
        {
          sourceField: 'notes',
          targetField: 'notes',
          dataType: 'string',
          required: false,
          validation: { maxLength: 500 },
          description: 'Assignment notes or comments',
        },
      ];

    default:
      return [];
  }
}

/**
 * Validate CSV import options
 */
export function validateCSVImportOptions(options: any): CSVImportOptions {
  // Add runtime validation using Zod schemas
  // This would use the schemas defined in types/csv.ts
  return options as CSVImportOptions;
}