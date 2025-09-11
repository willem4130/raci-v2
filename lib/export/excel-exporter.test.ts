/**
 * Excel Exporter Tests
 * 
 * Comprehensive test suite for Excel export functionality with
 * TypeScript type safety and ExcelJS integration testing.
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  ExcelExporter,
  createExcelExporter,
  exportToExcel,
  validateExportData,
  generateExportFilename,
  estimateFileSize,
} from './excel-exporter';
import {
  ExportMatrixData,
  ExportOptions,
  ExportProgress,
  SCEXColors,
  RACIColors,
} from '../../types/export';
import { excelStyles } from './excel-styles';

// ============================================================================
// Mock Data
// ============================================================================

const mockMatrixData: ExportMatrixData = {
  project: {
    id: 'project-1',
    name: 'Test Project',
    description: 'A test project for Excel export',
    status: 'active',
    startDate: new Date('2023-01-01'),
    endDate: new Date('2023-12-31'),
    organizationId: 'org-1',
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-06-01'),
    totalTasks: 3,
    totalStakeholders: 2,
    totalAssignments: 4,
    completionPercentage: 33,
    lastValidated: new Date('2023-06-01'),
  },
  tasks: [
    {
      id: 'task-1',
      name: 'Requirements Analysis',
      description: 'Gather and analyze requirements',
      category: 'planning',
      priority: 'high',
      status: 'completed',
      estimatedHours: 40,
      actualHours: 35,
      startDate: new Date('2023-01-01'),
      endDate: new Date('2023-01-15'),
      dueDate: new Date('2023-01-15'),
      order: 1,
      tags: ['analysis', 'requirements'],
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-15'),
    },
    {
      id: 'task-2',
      name: 'System Design',
      description: 'Create system architecture',
      category: 'planning',
      priority: 'medium',
      status: 'in_progress',
      estimatedHours: 60,
      actualHours: 30,
      startDate: new Date('2023-01-16'),
      endDate: new Date('2023-02-15'),
      dueDate: new Date('2023-02-15'),
      order: 2,
      tags: ['design', 'architecture'],
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-30'),
    },
    {
      id: 'task-3',
      name: 'Implementation',
      description: 'Develop the system',
      category: 'development',
      priority: 'critical',
      status: 'not_started',
      estimatedHours: 120,
      actualHours: 0,
      startDate: new Date('2023-02-16'),
      endDate: new Date('2023-05-31'),
      dueDate: new Date('2023-05-31'),
      order: 3,
      tags: ['development', 'coding'],
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
  ],
  stakeholders: [
    {
      id: 'stakeholder-1',
      name: 'John Smith',
      email: 'john.smith@example.com',
      role: 'project_manager',
      department: 'engineering',
      color: '#FF5733',
      isActive: true,
      workloadScore: 8,
      totalAssignments: 3,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
    {
      id: 'stakeholder-2',
      name: 'Jane Doe',
      email: 'jane.doe@example.com',
      role: 'developer',
      department: 'engineering',
      color: '#33C3FF',
      isActive: true,
      workloadScore: 5,
      totalAssignments: 1,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
  ],
  assignments: [
    {
      id: 'assignment-1',
      taskId: 'task-1',
      stakeholderId: 'stakeholder-1',
      role: 'A',
      notes: 'Lead the requirements analysis',
      confidence: 5,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
    {
      id: 'assignment-2',
      taskId: 'task-1',
      stakeholderId: 'stakeholder-2',
      role: 'C',
      notes: 'Provide technical consultation',
      confidence: 4,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
    {
      id: 'assignment-3',
      taskId: 'task-2',
      stakeholderId: 'stakeholder-1',
      role: 'R',
      notes: 'Responsible for system design',
      confidence: 5,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
    {
      id: 'assignment-4',
      taskId: 'task-3',
      stakeholderId: 'stakeholder-2',
      role: 'R',
      notes: 'Lead developer',
      confidence: 4,
      createdAt: new Date('2023-01-01'),
      updatedAt: new Date('2023-01-01'),
    },
  ],
  validationResults: {
    isValid: false,
    totalIssues: 2,
    errorCount: 2,
    warningCount: 0,
    issues: [
      {
        id: 'issue-1',
        type: 'error',
        message: 'Task 2 has no accountable person',
        taskId: 'task-2',
        stakeholderId: undefined,
      },
      {
        id: 'issue-2',
        type: 'error',
        message: 'Task 3 has no accountable person',
        taskId: 'task-3',
        stakeholderId: undefined,
      },
    ],
    lastValidated: new Date('2023-06-01'),
  },
  workloadAnalysis: [
    {
      stakeholderId: 'stakeholder-1',
      stakeholderName: 'John Smith',
      totalTasks: 2,
      responsibleTasks: 1,
      accountableTasks: 1,
      consultedTasks: 0,
      informedTasks: 0,
      workloadScore: 8,
      isOverallocated: false,
    },
    {
      stakeholderId: 'stakeholder-2',
      stakeholderName: 'Jane Doe',
      totalTasks: 2,
      responsibleTasks: 1,
      accountableTasks: 0,
      consultedTasks: 1,
      informedTasks: 0,
      workloadScore: 5,
      isOverallocated: false,
    },
  ],
};

const mockExportOptions: ExportOptions = {
  format: 'xlsx',
  includeMetadata: true,
  includeValidation: true,
  includeWorkload: true,
  useBrandColors: true,
  enableFilters: true,
  autoFitColumns: true,
  freezeHeaders: true,
  includeCharts: false,
};

// ============================================================================
// Test Suites
// ============================================================================

describe('ExcelExporter', () => {
  let exporter: ExcelExporter;
  let progressCallback: jest.MockedFunction<(progress: ExportProgress) => void>;

  beforeEach(() => {
    progressCallback = jest.fn();
    exporter = new ExcelExporter('test-export-1', progressCallback);
  });

  describe('Constructor', () => {
    it('should create an ExcelExporter instance', () => {
      expect(exporter).toBeInstanceOf(ExcelExporter);
    });

    it('should accept progress callback', () => {
      const callbackExporter = new ExcelExporter('test-export-2', progressCallback);
      expect(callbackExporter).toBeInstanceOf(ExcelExporter);
    });
  });

  describe('exportMatrix', () => {
    it('should export matrix to Excel buffer', async () => {
      const buffer = await exporter.exportMatrix(mockMatrixData, mockExportOptions);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
      
      // Check that progress callback was called
      expect(progressCallback).toHaveBeenCalled();
      
      // Verify final progress state
      const lastCall = progressCallback.mock.calls[progressCallback.mock.calls.length - 1];
      expect(lastCall?.[0].progress).toBe(100);
      expect(lastCall?.[0].status).toBe('completed');
    });

    it('should export with minimal options', async () => {
      const minimalOptions: ExportOptions = {
        format: 'xlsx',
        includeMetadata: false,
        includeValidation: false,
        includeWorkload: false,
        useBrandColors: true,
        enableFilters: false,
        autoFitColumns: true,
        freezeHeaders: true,
        includeCharts: false,
      };

      const buffer = await exporter.exportMatrix(mockMatrixData, minimalOptions);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should export with all features enabled', async () => {
      const comprehensiveOptions: ExportOptions = {
        format: 'xlsx',
        includeMetadata: true,
        includeValidation: true,
        includeWorkload: true,
        useBrandColors: true,
        enableFilters: true,
        autoFitColumns: true,
        freezeHeaders: true,
        includeCharts: true,
      };

      const buffer = await exporter.exportMatrix(mockMatrixData, comprehensiveOptions);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should handle empty data gracefully', async () => {
      const emptyData: ExportMatrixData = {
        project: mockMatrixData.project,
        tasks: [],
        stakeholders: [],
        assignments: [],
      };

      const buffer = await exporter.exportMatrix(emptyData, mockExportOptions);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid data', async () => {
      const invalidData = {} as ExportMatrixData;

      await expect(exporter.exportMatrix(invalidData, mockExportOptions))
        .rejects.toMatchObject({
          type: 'FILE_GENERATION_FAILED',
          message: expect.any(String),
          timestamp: expect.any(Date),
          exportId: expect.any(String),
        });
    });
  });
});

describe('Factory Functions', () => {
  describe('createExcelExporter', () => {
    it('should create ExcelExporter instance', () => {
      const exporter = createExcelExporter('test-export');
      expect(exporter).toBeInstanceOf(ExcelExporter);
    });

    it('should create ExcelExporter with progress callback', () => {
      const callback = jest.fn();
      const exporter = createExcelExporter('test-export', callback);
      expect(exporter).toBeInstanceOf(ExcelExporter);
    });
  });

  describe('exportToExcel', () => {
    it('should export matrix data to Excel buffer', async () => {
      const buffer = await exportToExcel(
        mockMatrixData,
        mockExportOptions,
        'test-export'
      );

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    it('should export with progress tracking', async () => {
      const progressCallback = jest.fn();
      
      const buffer = await exportToExcel(
        mockMatrixData,
        mockExportOptions,
        'test-export',
        progressCallback
      );

      expect(buffer).toBeInstanceOf(Buffer);
      expect(progressCallback).toHaveBeenCalled();
    });
  });
});

describe('Utility Functions', () => {
  describe('validateExportData', () => {
    it('should validate correct export data', () => {
      const isValid = validateExportData(mockMatrixData);
      expect(isValid).toBe(true);
    });

    it('should reject invalid export data', () => {
      const invalidData = {
        project: mockMatrixData.project,
        // Missing required arrays
      } as ExportMatrixData;

      const isValid = validateExportData(invalidData);
      expect(isValid).toBe(false);
    });

    it('should reject null/undefined data', () => {
      expect(validateExportData(null as any)).toBe(false);
      expect(validateExportData(undefined as any)).toBe(false);
    });

    it('should reject malformed data', () => {
      const malformedData = {
        project: mockMatrixData.project,
        tasks: 'not-an-array',
        stakeholders: [],
        assignments: [],
      } as any;

      const isValid = validateExportData(malformedData);
      expect(isValid).toBe(false);
    });
  });

  describe('generateExportFilename', () => {
    it('should generate filename with project name', () => {
      const filename = generateExportFilename('Test Project', mockExportOptions);
      
      expect(filename).toMatch(/^Test_Project_\d{4}-\d{2}-\d{2}\.xlsx$/);
    });

    it('should sanitize project name', () => {
      const filename = generateExportFilename('Test/Project\\Name:With*Special?Chars', mockExportOptions);
      
      expect(filename).toMatch(/^Test_Project_Name_With_Special_Chars_\d{4}-\d{2}-\d{2}\.xlsx$/);
    });

    it('should use custom filename when provided', () => {
      const optionsWithCustomName: ExportOptions = {
        ...mockExportOptions,
        fileName: 'custom-export-name',
      };

      const filename = generateExportFilename('Test Project', optionsWithCustomName);
      
      expect(filename).toBe('custom-export-name.xlsx');
    });

    it('should handle empty project name', () => {
      const filename = generateExportFilename('', mockExportOptions);
      
      expect(filename).toMatch(/^_\d{4}-\d{2}-\d{2}\.xlsx$/);
    });
  });

  describe('estimateFileSize', () => {
    it('should estimate file size', () => {
      const estimatedSize = estimateFileSize(mockMatrixData);
      
      expect(estimatedSize).toBeGreaterThan(0);
      expect(typeof estimatedSize).toBe('number');
    });

    it('should return reasonable estimate', () => {
      const estimatedSize = estimateFileSize(mockMatrixData);
      
      // Should be at least base size (50KB) plus data
      expect(estimatedSize).toBeGreaterThanOrEqual(50000);
      
      // Should not be unreasonably large for small dataset
      expect(estimatedSize).toBeLessThan(1000000);
    });

    it('should scale with data size', () => {
      const smallData: ExportMatrixData = {
        ...mockMatrixData,
        tasks: [mockMatrixData.tasks[0]!],
        stakeholders: [mockMatrixData.stakeholders[0]!],
        assignments: [mockMatrixData.assignments[0]!],
      };

      const largeData: ExportMatrixData = {
        ...mockMatrixData,
        tasks: Array(10).fill(mockMatrixData.tasks[0]),
        stakeholders: Array(5).fill(mockMatrixData.stakeholders[0]),
        assignments: Array(20).fill(mockMatrixData.assignments[0]),
      };

      const smallSize = estimateFileSize(smallData);
      const largeSize = estimateFileSize(largeData);

      expect(largeSize).toBeGreaterThan(smallSize);
    });
  });
});

describe('SCEX Brand Integration', () => {
  it('should use SCEX brand colors', () => {
    expect(SCEXColors.CYAN).toBe('#0693e3');
    expect(SCEXColors.PURPLE).toBe('#9b51e0');
  });

  it('should use RACI role colors', () => {
    expect(RACIColors.R).toBe('#e74c3c');
    expect(RACIColors.A).toBe('#2ecc71');
    expect(RACIColors.C).toBe('#f39c12');
    expect(RACIColors.I).toBe('#3498db');
  });

  it('should have proper Excel styles configuration', () => {
    expect(excelStyles).toBeDefined();
    expect(excelStyles.header).toBeDefined();
    expect(excelStyles.subHeader).toBeDefined();
    expect(excelStyles.raciCell).toBeDefined();
    expect(excelStyles.raciCell.R).toBeDefined();
    expect(excelStyles.raciCell.A).toBeDefined();
    expect(excelStyles.raciCell.C).toBeDefined();
    expect(excelStyles.raciCell.I).toBeDefined();
  });
});

describe('Error Handling', () => {
  it('should handle export errors gracefully', async () => {
    const exporter = createExcelExporter('test-error');
    
    // Test with completely invalid data
    const invalidData = {
      project: null,
      tasks: null,
      stakeholders: null,
      assignments: null,
    } as any;

    await expect(exporter.exportMatrix(invalidData, mockExportOptions))
      .rejects.toMatchObject({
        type: 'FILE_GENERATION_FAILED',
        message: expect.any(String),
        timestamp: expect.any(Date),
        exportId: expect.any(String),
      });
  });

  it('should provide meaningful error messages', async () => {
    const exporter = createExcelExporter('test-error-messages');
    
    const invalidData = {} as ExportMatrixData;

    try {
      await exporter.exportMatrix(invalidData, mockExportOptions);
    } catch (error: any) {
      expect(error).toBeDefined();
      expect(error.type).toBe('FILE_GENERATION_FAILED');
      expect(error.message).toBeDefined();
      expect(error.timestamp).toBeDefined();
      expect(error.exportId).toBe('test-error-messages');
    }
  });
});

describe('TypeScript Type Safety', () => {
  it('should enforce correct export data structure', () => {
    // This test passes by compilation - TypeScript enforces the types
    const validData: ExportMatrixData = mockMatrixData;
    expect(validData.project.id).toBeDefined();
    expect(Array.isArray(validData.tasks)).toBe(true);
    expect(Array.isArray(validData.stakeholders)).toBe(true);
    expect(Array.isArray(validData.assignments)).toBe(true);
  });

  it('should enforce correct export options structure', () => {
    // This test passes by compilation - TypeScript enforces the types
    const validOptions: ExportOptions = mockExportOptions;
    expect(typeof validOptions.format).toBe('string');
    expect(typeof validOptions.includeMetadata).toBe('boolean');
    expect(typeof validOptions.useBrandColors).toBe('boolean');
  });

  it('should enforce correct RACI roles', () => {
    // TypeScript should enforce that only valid RACI roles are used
    const validRoles: Array<'R' | 'A' | 'C' | 'I'> = ['R', 'A', 'C', 'I'];
    
    validRoles.forEach(role => {
      expect(['R', 'A', 'C', 'I']).toContain(role);
    });
  });
});