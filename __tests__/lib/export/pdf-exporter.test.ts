/**
 * PDF Export Tests
 * Tests PDF generation with comprehensive coverage of all export options
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { PDFExporter, createPDFExporter, exportToPDF, PDFExportOptions } from '../../../lib/export/pdf-exporter';
import type { ExportData } from '../../../types/export';
import type { RACIRole } from '../../../lib/types/raci';

// Mock jsPDF
const mockAddPage = jest.fn();
const mockText = jest.fn();
const mockRect = jest.fn();
const mockSetFontSize = jest.fn();
const mockSetTextColor = jest.fn();
const mockSetFillColor = jest.fn();
const mockSetDrawColor = jest.fn();
const mockSetLineWidth = jest.fn();
const mockOutput = jest.fn();
const mockSave = jest.fn();

jest.mock('jspdf', () => {
  return jest.fn().mockImplementation(() => ({
    addPage: mockAddPage,
    text: mockText,
    rect: mockRect,
    setFontSize: mockSetFontSize,
    setTextColor: mockSetTextColor,
    setFillColor: mockSetFillColor,
    setDrawColor: mockSetDrawColor,
    setLineWidth: mockSetLineWidth,
    output: mockOutput,
    save: mockSave,
    internal: {
      pageSize: { getWidth: () => 210, getHeight: () => 297 },
    },
  }));
});

describe('PDFExporter', () => {
  let exporter: PDFExporter;
  let mockProgressCallback: jest.MockedFunction<(progress: import('../../../types/export').ExportProgress) => void>;

  const sampleExportData: ExportData = {
    project: {
      id: 'project-1',
      name: 'Sample Project',
      description: 'A sample project for testing',
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
      totalTasks: 3,
      totalStakeholders: 3,
      totalAssignments: 4,
      completionPercentage: 33,
    },
    tasks: [
      {
        id: 'task-1',
        name: 'Define Requirements',
        description: 'Gather and document requirements',
        status: 'completed',
        priority: 'high',
        order: 1,
        tags: ['requirements'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'task-2',
        name: 'Design Architecture',
        description: 'Create system architecture',
        status: 'in_progress',
        priority: 'high',
        order: 2,
        tags: ['design'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'task-3',
        name: 'Implementation',
        description: 'Implement the solution',
        status: 'not_started',
        priority: 'medium',
        order: 3,
        tags: ['development'],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    stakeholders: [
      {
        id: 'stakeholder-1',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'Project Manager',
        department: 'IT',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'stakeholder-2',
        name: 'Jane Smith',
        email: 'jane@example.com',
        role: 'Developer',
        department: 'Engineering',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'stakeholder-3',
        name: 'Bob Wilson',
        email: 'bob@example.com',
        role: 'Business Analyst',
        department: 'Business',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    assignments: [
      {
        id: 'assign-1',
        taskId: 'task-1',
        stakeholderId: 'stakeholder-1',
        role: 'A' as RACIRole,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'assign-2',
        taskId: 'task-1',
        stakeholderId: 'stakeholder-2',
        role: 'R' as RACIRole,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'assign-3',
        taskId: 'task-2',
        stakeholderId: 'stakeholder-2',
        role: 'A' as RACIRole,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'assign-4',
        taskId: 'task-2',
        stakeholderId: 'stakeholder-3',
        role: 'C' as RACIRole,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  };

  beforeEach(() => {
    mockProgressCallback = jest.fn((progress: import('../../../types/export').ExportProgress) => {});
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Constructor', () => {
    it('should create a PDFExporter instance', () => {
      exporter = new PDFExporter('test-filename.pdf');
      expect(exporter).toBeInstanceOf(PDFExporter);
    });

    it('should accept progress callback', () => {
      exporter = new PDFExporter('test-filename.pdf', mockProgressCallback);
      expect(exporter).toBeInstanceOf(PDFExporter);
    });
  });

  describe('exportMatrix', () => {
    beforeEach(() => {
      exporter = new PDFExporter('test-filename.pdf', mockProgressCallback);
      mockOutput.mockReturnValue('mock-pdf-buffer');
    });

    it('should export matrix to PDF buffer', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      const result = await exporter.exportMatrix(sampleExportData, options);

      expect(result).toBe('mock-pdf-buffer');
      expect(mockProgressCallback).toHaveBeenCalledWith(expect.objectContaining({ progress: 0 }));
      expect(mockProgressCallback).toHaveBeenCalledWith(expect.objectContaining({ progress: 100 }));
      expect(mockOutput).toHaveBeenCalledWith('arraybuffer');
    });

    it('should export with minimal options', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: false,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
        quality: 'standard',
        includeSignatures: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      expect(mockOutput).toHaveBeenCalledWith('arraybuffer');
      expect(mockProgressCallback).toHaveBeenCalled();
    });

    it('should export with landscape orientation', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'landscape',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      expect(mockOutput).toHaveBeenCalledWith('arraybuffer');
    });

    it('should handle empty data gracefully', async () => {
      const emptyData: ExportData = {
        project: sampleExportData.project,
        tasks: [],
        stakeholders: [],
        assignments: [],
      };

      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      const result = await exporter.exportMatrix(emptyData, options);

      expect(result).toBe('mock-pdf-buffer');
      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('No tasks'), expect.any(Number), expect.any(Number));
    });

    it('should throw error for invalid data', async () => {
      const invalidData = null as any;
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      await expect(exporter.exportMatrix(invalidData, options)).rejects.toThrow('Invalid export data');
    });
  });

  describe('Factory Functions', () => {
    it('should create PDFExporter instance', () => {
      const exporter = createPDFExporter('test-export-id');
      expect(exporter).toBeInstanceOf(PDFExporter);
    });

    it('should create PDFExporter with progress callback', () => {
      const exporter = createPDFExporter('test-export-id', mockProgressCallback);
      expect(exporter).toBeInstanceOf(PDFExporter);
    });
  });

  describe('Utility Function - exportToPDF', () => {
    beforeEach(() => {
      mockOutput.mockReturnValue('mock-pdf-buffer');
    });

    it('should export matrix data to PDF buffer', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      const result = await exportToPDF(sampleExportData, options, 'test-export-id');

      expect(result).toBe('mock-pdf-buffer');
    });

    it('should export with progress tracking', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      const result = await exportToPDF(sampleExportData, options, 'test-export-id', mockProgressCallback);

      expect(result).toBe('mock-pdf-buffer');
      expect(mockProgressCallback).toHaveBeenCalledWith(expect.objectContaining({ progress: 0 }));
      expect(mockProgressCallback).toHaveBeenCalledWith(expect.objectContaining({ progress: 100 }));
    });
  });

  describe('PDF Content Generation', () => {
    beforeEach(() => {
      exporter = new PDFExporter('test-export-id');
      mockOutput.mockReturnValue('mock-pdf-buffer');
    });

    it('should include project header when requested', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: false,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
        quality: 'standard',
        includeSignatures: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('Sample Project'), expect.any(Number), expect.any(Number));
    });

    it('should include summary when requested', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        quality: 'standard',
        includeSignatures: false,
        includeHeader: false,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('Summary'), expect.any(Number), expect.any(Number));
      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('3 tasks'), expect.any(Number), expect.any(Number));
      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('3 stakeholders'), expect.any(Number), expect.any(Number));
    });

    it('should draw RACI matrix grid', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        quality: 'standard',
        includeSignatures: false,
        includeHeader: false,
        includeSummary: false,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      // Should draw grid lines
      expect(mockRect).toHaveBeenCalled();
      // Should set colors for RACI roles
      expect(mockSetFillColor).toHaveBeenCalled();
      // Should write task and stakeholder names
      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('Define Requirements'), expect.any(Number), expect.any(Number));
      expect(mockText).toHaveBeenCalledWith(expect.stringContaining('John Doe'), expect.any(Number), expect.any(Number));
    });

    it('should use different colors for RACI roles', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        quality: 'standard',
        includeSignatures: false,
        includeHeader: false,
        includeSummary: false,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      // Should call setFillColor for different roles
      expect(mockSetFillColor).toHaveBeenCalled();
      expect(mockText).toHaveBeenCalledWith('A', expect.any(Number), expect.any(Number)); // Accountable
      expect(mockText).toHaveBeenCalledWith('R', expect.any(Number), expect.any(Number)); // Responsible
      expect(mockText).toHaveBeenCalledWith('C', expect.any(Number), expect.any(Number)); // Consulted
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      exporter = new PDFExporter('test-export-id');
    });

    it('should handle PDF generation errors gracefully', async () => {
      mockOutput.mockImplementation(() => {
        throw new Error('PDF generation failed');
      });

      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      await expect(exporter.exportMatrix(sampleExportData, options)).rejects.toThrow('PDF export failed');
    });

    it('should provide meaningful error messages', async () => {
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      await expect(exporter.exportMatrix(undefined as any, options)).rejects.toThrow('Invalid export data');
    });
  });

  describe('Large Dataset Handling', () => {
    it('should handle large matrices efficiently', async () => {
      const largeData: ExportData = {
        project: sampleExportData.project,
        tasks: Array.from({ length: 50 }, (_, i) => ({
          id: `task-${i}`,
          name: `Task ${i}`,
          description: `Description for task ${i}`,
          status: 'not_started' as const,
          priority: 'medium' as const,
          order: i,
          tags: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
        stakeholders: Array.from({ length: 20 }, (_, i) => ({
          id: `stakeholder-${i}`,
          name: `Stakeholder ${i}`,
          email: `stakeholder${i}@example.com`,
          role: 'Team Member',
          department: 'Department A',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
        assignments: [],
      };

      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'landscape',
        quality: 'standard',
        includeSignatures: false,
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: false,
        includeStakeholderDetails: false,
      };

      mockOutput.mockReturnValue('large-pdf-buffer');

      const result = await exporter.exportMatrix(largeData, options);

      expect(result).toBe('large-pdf-buffer');
      expect(mockAddPage).toHaveBeenCalled(); // Should add pages for large content
    });
  });

  describe('TypeScript Type Safety', () => {
    it('should enforce correct export data structure', () => {
      const validData: ExportData = sampleExportData;
      
      expect(typeof validData.project.id).toBe('string');
      expect(Array.isArray(validData.tasks)).toBe(true);
      expect(Array.isArray(validData.stakeholders)).toBe(true);
      expect(Array.isArray(validData.assignments)).toBe(true);
    });

    it('should enforce correct PDF options structure', () => {
      const validOptions: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      expect(typeof validOptions.format).toBe('string');
      expect(typeof validOptions.orientation).toBe('string');
      expect(typeof validOptions.includeHeader).toBe('boolean');
    });
  });

  describe('Performance Tests', () => {
    it('should complete export within reasonable time', async () => {
      exporter = new PDFExporter('test-export-id');
      mockOutput.mockReturnValue('performance-test-buffer');

      const startTime = Date.now();
      
      const options: PDFExportOptions = {
        paperSize: 'a4',
        orientation: 'portrait',
        includeHeader: true,
        includeSummary: true,
        includeMatrix: true,
        includeTaskDetails: true,
        includeStakeholderDetails: true,
        quality: 'standard',
        includeSignatures: false,
      };

      await exporter.exportMatrix(sampleExportData, options);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });
});