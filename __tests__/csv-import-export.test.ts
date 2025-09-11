/**
 * Comprehensive Test Suite for CSV Import/Export System
 * 
 * Tests for CSV parsing, validation, export, and round-trip compatibility
 * ensuring robust data integrity and error handling.
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { 
  createCSVParser, 
  parseCSVFile, 
  analyzeCSV 
} from '@/lib/import/csv-parser';
import { 
  createCSVExporter,
  exportTasksToCSV,
  exportStakeholdersToCSV,
  exportAssignmentsToCSV 
} from '@/lib/export/csv-exporter';
import { 
  CSVValidationEngine,
  createCSVValidationEngine,
  createDefaultFieldMappings 
} from '@/lib/validation/csv-validator';
import type {
  CSVImportOptions,
  CSVExportOptions,
  CSVFieldMapping,
  RawCSVData,
  ProcessedCSVRow,
} from '@/types/csv';
import type {
  Task,
  Stakeholder,
  RACIAssignment,
  Matrix,
} from '@/lib/types/raci';

// ============================================================================
// Test Data Setup
// ============================================================================

const mockTasks: Task[] = [
  {
    id: 'task-1',
    name: 'Define Requirements',
    description: 'Gather and document project requirements',
    category: 'planning',
    priority: 'high',
    status: 'not_started',
    estimatedHours: 40,
    actualHours: null,
    startDate: new Date('2024-01-15'),
    endDate: new Date('2024-01-30'),
    parentTaskId: null,
    order: 1,
    tags: ['requirements', 'planning'],
    matrixId: 'matrix-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
  {
    id: 'task-2',
    name: 'Create Design',
    description: 'Design user interface and experience',
    category: 'development',
    priority: 'medium',
    status: 'in_progress',
    estimatedHours: 60,
    actualHours: 30,
    startDate: new Date('2024-02-01'),
    endDate: new Date('2024-02-20'),
    parentTaskId: null,
    order: 2,
    tags: ['design', 'ui'],
    matrixId: 'matrix-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
];

const mockStakeholders: Stakeholder[] = [
  {
    id: 'stakeholder-1',
    name: 'John Smith',
    email: 'john.smith@example.com',
    role: 'project_manager',
    department: 'engineering',
    isExternal: false,
    organization: null,
    notes: null,
    color: '#3b82f6',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
  {
    id: 'stakeholder-2',
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    role: 'developer',
    department: 'engineering',
    isExternal: false,
    organization: null,
    notes: null,
    color: '#10b981',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
];

const mockAssignments: RACIAssignment[] = [
  {
    id: 'assignment-1',
    stakeholderId: 'stakeholder-1',
    taskId: 'task-1',
    matrixId: 'matrix-1',
    role: 'A',
    notes: 'Overall accountable for requirements',
    confidence: 5,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
  },
  {
    id: 'assignment-2',
    stakeholderId: 'stakeholder-2',
    taskId: 'task-1',
    matrixId: 'matrix-1',
    role: 'R',
    notes: 'Responsible for technical requirements',
    confidence: 4,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
  },
];

const mockMatrix: Matrix = {
  id: 'matrix-1',
  name: 'Project Alpha RACI Matrix',
  description: 'RACI matrix for Project Alpha',
  template: 'software_development',
  projectId: 'project-1',
  version: 1,
  isActive: true,
  settings: {
    enforceAccountableRule: true,
    requireResponsible: true,
    allowMultipleAccountable: false,
    showConfidenceScores: true,
    enableComments: true,
    enableAuditTrail: true,
    defaultTaskPriority: 'medium',
    colorScheme: 'default',
  },
  metadata: {
    totalTasks: 2,
    totalStakeholders: 2,
    totalAssignments: 2,
    completionPercentage: 50,
    lastActivityAt: new Date('2024-01-01'),
    collaboratorCount: 1,
    exportCount: 0,
  },
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  createdBy: 'user-1',
  updatedBy: 'user-1',
  deletedAt: null,
  isDeleted: false,
};

// Sample CSV content for testing
const sampleTasksCSV = `id,name,description,priority,status,estimated_hours,start_date,end_date
task-3,Test Task,Test task description,high,not_started,20,2024-03-01,2024-03-15
task-4,Another Task,Another test task,medium,in_progress,30,2024-03-16,2024-03-30`;

const sampleStakeholdersCSV = `id,name,email,role,department,is_external
stakeholder-3,Bob Wilson,bob.wilson@example.com,analyst,product,false
stakeholder-4,Alice Brown,alice.brown@example.com,designer,design,false`;

const sampleAssignmentsCSV = `task_name,stakeholder_name,role,notes,confidence
Test Task,Bob Wilson,A,Accountable for testing,5
Test Task,Alice Brown,C,Consulted on design,4
Another Task,Bob Wilson,R,Responsible for analysis,5`;

// ============================================================================
// CSV Parser Tests
// ============================================================================

describe('CSV Parser', () => {
  let parser: ReturnType<typeof createCSVParser>;

  beforeEach(() => {
    parser = createCSVParser();
  });

  describe('File Analysis', () => {
    it('should analyze CSV structure correctly', async () => {
      const csvBlob = new Blob([sampleTasksCSV], { type: 'text/csv' });
      const file = new File([csvBlob], 'tasks.csv', { type: 'text/csv' });

      const result = await parser.analyzeCSVStructure(file);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.headers).toEqual([
        'id', 'name', 'description', 'priority', 'status', 
        'estimated_hours', 'start_date', 'end_date'
      ]);
      expect(result.data!.sampleRows).toHaveLength(2);
      expect(result.data!.detectedDelimiter).toBe(',');
    });

    it('should detect different delimiters', async () => {
      const semicolonCSV = sampleTasksCSV.replace(/,/g, ';');
      const csvBlob = new Blob([semicolonCSV], { type: 'text/csv' });
      const file = new File([csvBlob], 'tasks.csv', { type: 'text/csv' });

      const result = await parser.analyzeCSVStructure(file);

      expect(result.success).toBe(true);
      expect(result.data!.detectedDelimiter).toBe(';');
    });

    it('should generate suggested mappings', async () => {
      const csvBlob = new Blob([sampleTasksCSV], { type: 'text/csv' });
      const file = new File([csvBlob], 'tasks.csv', { type: 'text/csv' });

      const result = await parser.analyzeCSVStructure(file);

      expect(result.success).toBe(true);
      expect(result.data!.suggestedMappings).toBeDefined();
      
      const nameMapping = result.data!.suggestedMappings.find(m => m.sourceField === 'name');
      expect(nameMapping).toBeDefined();
      expect(nameMapping!.targetField).toBe('name');
      expect(nameMapping!.dataType).toBe('string');
    });
  });

  describe('Data Parsing and Validation', () => {
    it('should parse CSV file with validation', async () => {
      const csvBlob = new Blob([sampleTasksCSV], { type: 'text/csv' });
      const file = new File([csvBlob], 'tasks.csv', { type: 'text/csv' });

      const fieldMappings = createDefaultFieldMappings('tasks');
      const importOptions: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: {
          strict: true,
          allowPartial: false,
          maxErrors: 100,
          skipEmptyRows: true,
          customRules: [],
        },
        transformation: {
          normalizeText: true,
          convertDates: true,
          generateIds: true,
          mergeDuplicates: false,
        },
        tracking: {
          enabled: true,
          updateFrequency: 10,
        },
      };

      const result = await parser.parseCSVFile(file, fieldMappings, importOptions);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.processedRows).toHaveLength(2);
      expect(result.data!.validationSummary).toBeDefined();
    });

    it('should handle validation errors properly', async () => {
      // CSV with invalid data
      const invalidCSV = `id,name,description,priority,status
invalid-id,,Test description,invalid-priority,invalid-status`;
      
      const csvBlob = new Blob([invalidCSV], { type: 'text/csv' });
      const file = new File([csvBlob], 'invalid.csv', { type: 'text/csv' });

      const fieldMappings = createDefaultFieldMappings('tasks');
      const importOptions: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: {
          strict: true,
          allowPartial: false,
          maxErrors: 100,
          skipEmptyRows: true,
          customRules: [],
        },
        transformation: {
          normalizeText: true,
          convertDates: true,
          generateIds: true,
          mergeDuplicates: false,
        },
        tracking: {
          enabled: true,
          updateFrequency: 10,
        },
      };

      const result = await parser.parseCSVFile(file, fieldMappings, importOptions);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.validationSummary.issuesBySeverity.error || 0).toBeGreaterThan(0);
      expect(result.data!.processedRows[0]?.isValid).toBe(false);
    });
  });

  describe('Template Generation', () => {
    it('should generate task template', async () => {
      const result = await parser.generateCSVTemplate('tasks', true);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.csvContent).toContain('id,name,description');
      expect(result.data!.headers).toContain('name');
      expect(result.data!.templateInfo.name).toBe('Tasks Template');
    });

    it('should generate stakeholder template', async () => {
      const result = await parser.generateCSVTemplate('stakeholders', true);

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('id,name,email');
      expect(result.data!.headers).toContain('email');
    });

    it('should generate assignment template', async () => {
      const result = await parser.generateCSVTemplate('assignments', true);

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('task_name,stakeholder_name,role');
      expect(result.data!.headers).toContain('role');
    });
  });
});

// ============================================================================
// CSV Validator Tests
// ============================================================================

describe('CSV Validation Engine', () => {
  let validator: CSVValidationEngine;

  beforeEach(() => {
    validator = createCSVValidationEngine({
      tasks: mockTasks,
      stakeholders: mockStakeholders,
      assignments: mockAssignments,
    });
  });

  describe('Field Validation', () => {
    it('should validate RACI roles correctly', async () => {
      const rawData: RawCSVData = {
        file: { name: 'test.csv', size: 100, type: 'text/csv', lastModified: Date.now() },
        rows: [{ role: 'A' }, { role: 'X' }],
        headers: ['role'],
        meta: { delimiter: ',', linebreak: '\n', aborted: false, truncated: false, cursor: 0 },
        errors: [],
      };

      const fieldMappings: CSVFieldMapping[] = [{
        sourceField: 'role',
        targetField: 'role',
        dataType: 'enum',
        required: true,
      }];

      const options: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
        transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
        tracking: { enabled: true, updateFrequency: 10 },
      };

      const result = await validator.validateCSVData(rawData, fieldMappings, options);

      expect(result.processedRows).toHaveLength(2);
      expect(result.processedRows).toBeDefined();
      expect(result.processedRows[0]?.isValid).toBe(true);
      expect(result.processedRows[1]?.isValid).toBe(false);
      expect(result.validationSummary.issuesBySeverity.error || 0).toBeGreaterThan(0);
    });

    it('should validate email addresses', async () => {
      const rawData: RawCSVData = {
        file: { name: 'test.csv', size: 100, type: 'text/csv', lastModified: Date.now() },
        rows: [
          { email: 'valid@example.com' }, 
          { email: 'invalid-email' }
        ],
        headers: ['email'],
        meta: { delimiter: ',', linebreak: '\n', aborted: false, truncated: false, cursor: 0 },
        errors: [],
      };

      const fieldMappings: CSVFieldMapping[] = [{
        sourceField: 'email',
        targetField: 'email',
        dataType: 'email',
        required: false,
      }];

      const options: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
        transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
        tracking: { enabled: true, updateFrequency: 10 },
      };

      const result = await validator.validateCSVData(rawData, fieldMappings, options);

      expect(result.processedRows).toBeDefined();
      expect(result.processedRows).toBeDefined();
      expect(result.processedRows[0]?.isValid).toBe(true);
      expect(result.processedRows[1]?.isValid).toBe(false);
    });

    it('should validate required fields', async () => {
      const rawData: RawCSVData = {
        file: { name: 'test.csv', size: 100, type: 'text/csv', lastModified: Date.now() },
        rows: [
          { name: 'Valid Name' }, 
          { name: '' }
        ],
        headers: ['name'],
        meta: { delimiter: ',', linebreak: '\n', aborted: false, truncated: false, cursor: 0 },
        errors: [],
      };

      const fieldMappings: CSVFieldMapping[] = [{
        sourceField: 'name',
        targetField: 'name',
        dataType: 'string',
        required: true,
      }];

      const options: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
        transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
        tracking: { enabled: true, updateFrequency: 10 },
      };

      const result = await validator.validateCSVData(rawData, fieldMappings, options);

      expect(result.processedRows).toBeDefined();
      expect(result.processedRows).toBeDefined();
      expect(result.processedRows[0]?.isValid).toBe(true);
      expect(result.processedRows[1]?.isValid).toBe(false);
    });
  });

  describe('Conflict Detection', () => {
    it('should detect ID conflicts', async () => {
      const rawData: RawCSVData = {
        file: { name: 'test.csv', size: 100, type: 'text/csv', lastModified: Date.now() },
        rows: [{ id: 'task-1', name: 'Conflicting Task' }], // task-1 already exists in mockTasks
        headers: ['id', 'name'],
        meta: { delimiter: ',', linebreak: '\n', aborted: false, truncated: false, cursor: 0 },
        errors: [],
      };

      const fieldMappings: CSVFieldMapping[] = [
        { sourceField: 'id', targetField: 'id', dataType: 'id', required: false },
        { sourceField: 'name', targetField: 'name', dataType: 'string', required: true },
      ];

      const options: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
        transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
        tracking: { enabled: true, updateFrequency: 10 },
      };

      const result = await validator.validateCSVData(rawData, fieldMappings, options);

      expect(result.conflicts).toBeDefined();
      expect(result.conflicts).toHaveLength(1);
      expect(result.conflicts?.[0]?.type).toBe('duplicate_id');
    });

    it('should detect email conflicts', async () => {
      const rawData: RawCSVData = {
        file: { name: 'test.csv', size: 100, type: 'text/csv', lastModified: Date.now() },
        rows: [{ 
          id: 'new-stakeholder', 
          name: 'New Person', 
          email: 'john.smith@example.com' // Email already exists
        }],
        headers: ['id', 'name', 'email'],
        meta: { delimiter: ',', linebreak: '\n', aborted: false, truncated: false, cursor: 0 },
        errors: [],
      };

      const fieldMappings: CSVFieldMapping[] = [
        { sourceField: 'id', targetField: 'id', dataType: 'id', required: false },
        { sourceField: 'name', targetField: 'name', dataType: 'string', required: true },
        { sourceField: 'email', targetField: 'email', dataType: 'email', required: false },
      ];

      const options: CSVImportOptions = {
        matrixId: 'matrix-1',
        strategy: 'skip',
        fieldMappings,
        validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
        transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
        tracking: { enabled: true, updateFrequency: 10 },
      };

      const result = await validator.validateCSVData(rawData, fieldMappings, options);

      expect(result.conflicts).toBeDefined();
      expect(result.conflicts).toHaveLength(1);
      expect(result.conflicts?.[0]?.type).toBe('email_conflict');
    });
  });
});

// ============================================================================
// CSV Exporter Tests
// ============================================================================

describe('CSV Exporter', () => {
  let exporter: ReturnType<typeof createCSVExporter>;

  beforeEach(() => {
    exporter = createCSVExporter();
  });

  describe('Task Export', () => {
    it('should export tasks to CSV format', async () => {
      const exportOptions: CSVExportOptions = {
        includeHeaders: true,
        delimiter: ',',
        lineEnding: '\n',
        quoteStyle: 'minimal',
        dateFormat: 'YYYY-MM-DD',
        includeMetadata: false,
        includeAuditFields: false,
        includeSoftDeleted: false,
        fieldSelection: {
          includeAll: true,
          includedFields: [],
          excludedFields: [],
        },
        filters: {},
        sorting: [],
      };

      const result = await exporter.exportTasks(mockTasks, exportOptions);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.csvContent).toContain('id,name,description');
      expect(result.data!.csvContent).toContain('Define Requirements');
      expect(result.data!.csvContent).toContain('Create Design');
    });

    it('should respect field selection options', async () => {
      const exportOptions: CSVExportOptions = {
        includeHeaders: true,
        delimiter: ',',
        lineEnding: '\n',
        quoteStyle: 'minimal',
        dateFormat: 'YYYY-MM-DD',
        includeMetadata: false,
        includeAuditFields: false,
        includeSoftDeleted: false,
        fieldSelection: {
          includeAll: false,
          includedFields: ['id', 'name', 'priority'],
          excludedFields: [],
        },
        filters: {},
        sorting: [],
      };

      const result = await exporter.exportTasks(mockTasks, exportOptions);

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('id,name,priority');
      expect(result.data!.csvContent).not.toContain('description');
    });

    it('should apply filters correctly', async () => {
      const exportOptions: CSVExportOptions = {
        includeHeaders: true,
        delimiter: ',',
        lineEnding: '\n',
        quoteStyle: 'minimal',
        dateFormat: 'YYYY-MM-DD',
        includeMetadata: false,
        includeAuditFields: false,
        includeSoftDeleted: false,
        fieldSelection: {
          includeAll: true,
          includedFields: [],
          excludedFields: [],
        },
        filters: {
          priorityFilter: ['high'],
        },
        sorting: [],
      };

      const result = await exporter.exportTasks(mockTasks, exportOptions);

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('Define Requirements');
      expect(result.data!.csvContent).not.toContain('Create Design');
    });
  });

  describe('Stakeholder Export', () => {
    it('should export stakeholders to CSV format', async () => {
      const exportOptions: CSVExportOptions = {
        includeHeaders: true,
        delimiter: ',',
        lineEnding: '\n',
        quoteStyle: 'minimal',
        dateFormat: 'YYYY-MM-DD',
        includeMetadata: false,
        includeAuditFields: false,
        includeSoftDeleted: false,
        fieldSelection: {
          includeAll: true,
          includedFields: [],
          excludedFields: [],
        },
        filters: {},
        sorting: [],
      };

      const result = await exporter.exportStakeholders(mockStakeholders, exportOptions);

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('id,name,email');
      expect(result.data!.csvContent).toContain('John Smith');
      expect(result.data!.csvContent).toContain('jane.doe@example.com');
    });
  });

  describe('Assignment Export', () => {
    it('should export assignments to CSV format', async () => {
      const exportOptions: CSVExportOptions = {
        includeHeaders: true,
        delimiter: ',',
        lineEnding: '\n',
        quoteStyle: 'minimal',
        dateFormat: 'YYYY-MM-DD',
        includeMetadata: false,
        includeAuditFields: false,
        includeSoftDeleted: false,
        fieldSelection: {
          includeAll: true,
          includedFields: [],
          excludedFields: [],
        },
        filters: {},
        sorting: [],
      };

      const result = await exporter.exportAssignments(
        mockAssignments, 
        mockTasks, 
        mockStakeholders, 
        exportOptions
      );

      expect(result.success).toBe(true);
      expect(result.data!.csvContent).toContain('assignment_id');
      expect(result.data!.csvContent).toContain('Define Requirements');
      expect(result.data!.csvContent).toContain('John Smith');
    });
  });

  describe('Template Generation', () => {
    it('should generate task template', async () => {
      const result = await exporter.generateTemplate('tasks', true);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data).toContain('id,name,description');
    });

    it('should generate empty template without examples', async () => {
      const result = await exporter.generateTemplate('tasks', false);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data).toContain('id,name,description');
      // Should not contain example data
      expect(result.data).not.toContain('Define Requirements');
    });
  });
});

// ============================================================================
// Round-trip Compatibility Tests
// ============================================================================

describe('CSV Round-trip Compatibility', () => {
  it('should maintain data integrity through export-import cycle', async () => {
    // 1. Export existing data to CSV
    const exporter = createCSVExporter();
    const exportOptions: CSVExportOptions = {
      includeHeaders: true,
      delimiter: ',',
      lineEnding: '\n',
      quoteStyle: 'minimal',
      dateFormat: 'YYYY-MM-DD',
      includeMetadata: false,
      includeAuditFields: false,
      includeSoftDeleted: false,
      fieldSelection: {
        includeAll: true,
        includedFields: [],
        excludedFields: ['createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'isDeleted'],
      },
      filters: {},
      sorting: [],
    };

    const exportResult = await exporter.exportTasks(mockTasks, exportOptions);
    expect(exportResult.success).toBe(true);

    // 2. Parse the exported CSV back
    const parser = createCSVParser();
    const csvBlob = new Blob([exportResult.data!.csvContent!], { type: 'text/csv' });
    const file = new File([csvBlob], 'exported-tasks.csv', { type: 'text/csv' });

    const fieldMappings = createDefaultFieldMappings('tasks');
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
      validation: {
        strict: false, // Allow some flexibility for round-trip
        allowPartial: true,
        maxErrors: 100,
        skipEmptyRows: true,
        customRules: [],
      },
      transformation: {
        normalizeText: true,
        convertDates: true,
        generateIds: false, // Don't generate new IDs for existing data
        mergeDuplicates: false,
      },
      tracking: {
        enabled: true,
        updateFrequency: 10,
      },
    };

    const importResult = await parser.parseCSVFile(file, fieldMappings, importOptions);
    expect(importResult.success).toBe(true);

    // 3. Verify data integrity
    const processedRows = importResult.data!.processedRows;
    expect(processedRows).toHaveLength(mockTasks.length);

    // Check that key data fields are preserved
    const importedTask1 = processedRows.find(row => row.mapped.name === 'Define Requirements');
    expect(importedTask1).toBeDefined();
    expect(importedTask1!.mapped.priority).toBe('high');
    expect(importedTask1!.mapped.status).toBe('not_started');
    expect(importedTask1!.mapped.estimatedHours).toBe(40);

    const importedTask2 = processedRows.find(row => row.mapped.name === 'Create Design');
    expect(importedTask2).toBeDefined();
    expect(importedTask2!.mapped.priority).toBe('medium');
    expect(importedTask2!.mapped.status).toBe('in_progress');
  });

  it('should handle stakeholder round-trip correctly', async () => {
    // Export stakeholders
    const exporter = createCSVExporter();
    const exportOptions: CSVExportOptions = {
      includeHeaders: true,
      delimiter: ',',
      lineEnding: '\n',
      quoteStyle: 'minimal',
      dateFormat: 'YYYY-MM-DD',
      includeMetadata: false,
      includeAuditFields: false,
      includeSoftDeleted: false,
      fieldSelection: {
        includeAll: true,
        includedFields: [],
        excludedFields: ['createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'isDeleted', 'color'],
      },
      filters: {},
      sorting: [],
    };

    const exportResult = await exporter.exportStakeholders(mockStakeholders, exportOptions);
    expect(exportResult.success).toBe(true);

    // Import them back
    const parser = createCSVParser();
    const csvBlob = new Blob([exportResult.data!.csvContent!], { type: 'text/csv' });
    const file = new File([csvBlob], 'exported-stakeholders.csv', { type: 'text/csv' });

    const fieldMappings = createDefaultFieldMappings('stakeholders');
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
      validation: {
        strict: false,
        allowPartial: true,
        maxErrors: 100,
        skipEmptyRows: true,
        customRules: [],
      },
      transformation: {
        normalizeText: true,
        convertDates: true,
        generateIds: false,
        mergeDuplicates: false,
      },
      tracking: {
        enabled: true,
        updateFrequency: 10,
      },
    };

    const importResult = await parser.parseCSVFile(file, fieldMappings, importOptions);
    expect(importResult.success).toBe(true);

    // Verify stakeholder data
    const processedRows = importResult.data!.processedRows;
    expect(processedRows).toHaveLength(mockStakeholders.length);

    const johnSmith = processedRows.find(row => row.mapped.name === 'John Smith');
    expect(johnSmith).toBeDefined();
    expect(johnSmith!.mapped.email).toBe('john.smith@example.com');
    expect(johnSmith!.mapped.role).toBe('project_manager');
    expect(johnSmith!.mapped.department).toBe('engineering');
  });
});

// ============================================================================
// Error Handling Tests
// ============================================================================

describe('Error Handling', () => {
  it('should handle file size limits', async () => {
    const parser = createCSVParser({ maxFileSize: 100 }); // Very small limit
    
    const largeContent = 'a'.repeat(1000);
    const csvBlob = new Blob([largeContent], { type: 'text/csv' });
    const file = new File([csvBlob], 'large.csv', { type: 'text/csv' });

    const fieldMappings = createDefaultFieldMappings('tasks');
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
      validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
      transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
      tracking: { enabled: true, updateFrequency: 10 },
    };

    const result = await parser.parseCSVFile(file, fieldMappings, importOptions);
    expect(result.success).toBe(false);
    expect(result.error).toContain('file size');
  });

  it('should handle malformed CSV', async () => {
    const malformedCSV = 'name,email\nJohn,"unclosed quote\nJane,jane@example.com';
    const csvBlob = new Blob([malformedCSV], { type: 'text/csv' });
    const file = new File([csvBlob], 'malformed.csv', { type: 'text/csv' });

    const parser = createCSVParser();
    const result = await parser.analyzeCSVStructure(file);

    // Should still succeed but with warnings/errors
    expect(result.success).toBe(true);
    // Parse errors should be captured in the result
  });

  it('should handle empty files', async () => {
    const csvBlob = new Blob([''], { type: 'text/csv' });
    const file = new File([csvBlob], 'empty.csv', { type: 'text/csv' });

    const parser = createCSVParser();
    const fieldMappings = createDefaultFieldMappings('tasks');
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
      validation: { strict: true, allowPartial: false, maxErrors: 100, skipEmptyRows: true, customRules: [] },
      transformation: { normalizeText: true, convertDates: true, generateIds: true, mergeDuplicates: false },
      tracking: { enabled: true, updateFrequency: 10 },
    };

    const result = await parser.parseCSVFile(file, fieldMappings, importOptions);
    expect(result.success).toBe(false);
    expect(result.error).toContain('empty');
  });
});

// ============================================================================
// Performance Tests
// ============================================================================

describe('Performance Tests', () => {
  it('should handle large datasets efficiently', async () => {
    // Generate a large dataset
    const largeTasksCSV = ['id,name,description,priority,status'];
    for (let i = 0; i < 1000; i++) {
      largeTasksCSV.push(`task-${i},Task ${i},Description ${i},medium,not_started`);
    }

    const csvBlob = new Blob([largeTasksCSV.join('\n')], { type: 'text/csv' });
    const file = new File([csvBlob], 'large-tasks.csv', { type: 'text/csv' });

    const parser = createCSVParser();
    const startTime = Date.now();

    const result = await parser.analyzeCSVStructure(file);
    
    const endTime = Date.now();
    const processingTime = endTime - startTime;

    expect(result.success).toBe(true);
    expect(result.data!.statistics.totalRows).toBe(1000);
    expect(processingTime).toBeLessThan(5000); // Should complete within 5 seconds
  });
});

export {};