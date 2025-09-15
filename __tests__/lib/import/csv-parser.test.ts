/**
 * CSV Parser Tests
 * Tests CSV import functionality with comprehensive validation
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { CSVParser, parseCSVFile, validateCSVStructure } from '../../../lib/import/csv-parser';
import type { CSVParseResult, CSVParseOptions, RACIMatrixCSV } from '../../../types/csv';

// Mock Papa Parse
jest.mock('papaparse', () => ({
  parse: jest.fn(),
}));

import Papa from 'papaparse';
const mockPapa = Papa as jest.Mocked<typeof Papa>;

describe('CSVParser', () => {
  let parser: CSVParser;
  let mockProgressCallback: jest.MockedFunction<(progress: number) => void>;

  const validCSVData = `Task,John Doe,Jane Smith,Bob Wilson
Define Requirements,A,R,C
Design Architecture,R,A,I
Implementation,R,R,A
Testing,C,R,A
Deployment,I,C,A`;

  const invalidCSVData = `Task,Stakeholder
Define Requirements,X
Design Architecture,Y`;

  beforeEach(() => {
    mockProgressCallback = jest.fn();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Constructor', () => {
    it('should create CSVParser instance', () => {
      parser = new CSVParser();
      expect(parser).toBeInstanceOf(CSVParser);
    });

    it('should accept config options', () => {
      parser = new CSVParser({ maxFileSize: 5000000 });
      expect(parser).toBeInstanceOf(CSVParser);
    });
  });

  describe('parseFile', () => {
    beforeEach(() => {
      parser = new CSVParser(mockProgressCallback);
    });

    it('should parse valid CSV file successfully', async () => {
      const mockParsedData = {
        data: [
          ['Task', 'John Doe', 'Jane Smith', 'Bob Wilson'],
          ['Define Requirements', 'A', 'R', 'C'],
          ['Design Architecture', 'R', 'A', 'I'],
          ['Implementation', 'R', 'R', 'A'],
          ['Testing', 'C', 'R', 'A'],
          ['Deployment', 'I', 'C', 'A'],
        ],
        errors: [],
        meta: {
          delimiter: ',',
          linebreak: '\n',
          aborted: false,
          fields: ['Task', 'John Doe', 'Jane Smith', 'Bob Wilson'],
        },
      };

      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete(mockParsedData), 0);
        }
        return {} as any;
      });

      const file = new File([validCSVData], 'test.csv', { type: 'text/csv' });
      const options: CSVParseOptions = {
        header: true,
        delimiter: ',',
        skipEmptyLines: true,
      };

      const result = await parser.parseCSVFile(file, [], options);

      expect(result.success).toBe(true);
      expect(result.data?.tasks).toHaveLength(5);
      expect(result.data?.stakeholders).toHaveLength(3);
      expect(result.data?.assignments).toHaveLength(15);
      expect(mockProgressCallback).toHaveBeenCalledWith(0);
      expect(mockProgressCallback).toHaveBeenCalledWith(100);
    });

    it('should handle CSV parsing errors', async () => {
      const mockError = new Error('Parse error');
      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete({
            data: [],
            errors: [{ type: 'Delimiter', code: 'UndetectableDelimiter', message: 'Unable to detect delimiter', row: 0 }],
            meta: { delimiter: '', linebreak: '', aborted: true },
          }), 0);
        }
        return {} as any;
      });

      const file = new File([invalidCSVData], 'test.csv', { type: 'text/csv' });
      const result = await parser.parseCSVFile(file, []);

      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors![0]).toContain('CSV parsing failed');
    });

    it('should validate RACI roles', async () => {
      const invalidRoleData = {
        data: [
          ['Task', 'John Doe', 'Jane Smith'],
          ['Define Requirements', 'X', 'Y'], // Invalid roles
          ['Design Architecture', 'A', 'R'],
        ],
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      };

      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete(invalidRoleData), 0);
        }
        return {} as any;
      });

      const file = new File(['test'], 'test.csv', { type: 'text/csv' });
      const result = await parser.parseCSVFile(file, []);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('Invalid RACI role'));
    });

    it('should handle empty files', async () => {
      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete({
            data: [],
            errors: [],
            meta: { delimiter: '', linebreak: '', aborted: false },
          }), 0);
        }
        return {} as any;
      });

      const file = new File([''], 'empty.csv', { type: 'text/csv' });
      const result = await parser.parseCSVFile(file, []);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual('CSV file is empty or contains no valid data');
    });

    it('should validate minimum requirements', async () => {
      const insufficientData = {
        data: [
          ['Task', 'Stakeholder'],
          ['Single Task', 'A'],
        ],
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      };

      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete(insufficientData), 0);
        }
        return {} as any;
      });

      const file = new File(['test'], 'test.csv', { type: 'text/csv' });
      const result = await parser.parseCSVFile(file, []);

      expect(result.success).toBe(false);
      expect(result.errors).toContainEqual(expect.stringContaining('At least 2 stakeholders required'));
    });
  });

  describe('parseText', () => {
    beforeEach(() => {
      parser = new CSVParser();
    });

    it('should parse CSV text successfully', async () => {
      const mockParsedData = {
        data: [
          ['Task', 'John Doe', 'Jane Smith'],
          ['Define Requirements', 'A', 'R'],
          ['Design Architecture', 'R', 'A'],
        ],
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      };

      mockPapa.parse.mockReturnValue(mockParsedData);

      const result = await parser.parseText(validCSVData);

      expect(result.success).toBe(true);
      expect(result.data?.tasks).toHaveLength(2);
      expect(result.data?.stakeholders).toHaveLength(2);
      expect(mockPapa.parse).toHaveBeenCalledWith(validCSVData, expect.objectContaining({
        header: false,
        skipEmptyLines: true,
        delimiter: ',',
      }));
    });

    it('should handle malformed CSV text', async () => {
      const mockParsedData = {
        data: [['Incomplete'], ['Row']],
        errors: [{ type: 'FieldMismatch', code: 'TooFewFields', message: 'Too few fields', row: 1 }],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      };

      mockPapa.parse.mockReturnValue(mockParsedData);

      const result = await parser.parseText('Incomplete,CSV\nRow');

      expect(result.success).toBe(false);
      expect(result.errors).toContain('CSV parsing failed: Too few fields at row 1');
    });
  });

  describe('Utility Functions', () => {
    describe('parseCSVFile', () => {
      it('should parse CSV file using utility function', async () => {
        const mockParsedData = {
          data: [
            ['Task', 'Stakeholder1', 'Stakeholder2'],
            ['Task1', 'A', 'R'],
            ['Task2', 'R', 'A'],
          ],
          errors: [],
          meta: { delimiter: ',', linebreak: '\n', aborted: false },
        };

        mockPapa.parse.mockImplementation((file, options) => {
          if (options?.complete) {
            setTimeout(() => options.complete(mockParsedData), 0);
          }
          return {} as any;
        });

        const file = new File([validCSVData], 'test.csv', { type: 'text/csv' });
        const result = await parseCSVFile(file, undefined, mockProgressCallback);

        expect(result.success).toBe(true);
        expect(mockProgressCallback).toHaveBeenCalled();
      });
    });

    describe('validateCSVStructure', () => {
      it('should validate correct CSV structure', () => {
        const validStructure = [
          ['Task', 'John Doe', 'Jane Smith'],
          ['Task 1', 'A', 'R'],
          ['Task 2', 'R', 'A'],
        ];

        const result = validateCSVStructure(validStructure);

        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('should detect invalid structure', () => {
        const invalidStructure = [
          ['Task'],
          ['Task 1', 'A'],
        ];

        const result = validateCSVStructure(invalidStructure);

        expect(result.isValid).toBe(false);
        expect(result.errors).toContainEqual(expect.stringContaining('At least 2 stakeholders required'));
      });

      it('should detect inconsistent row lengths', () => {
        const inconsistentStructure = [
          ['Task', 'Stakeholder1', 'Stakeholder2'],
          ['Task 1', 'A'], // Missing column
          ['Task 2', 'R', 'A'],
        ];

        const result = validateCSVStructure(inconsistentStructure);

        expect(result.isValid).toBe(false);
        expect(result.errors).toContainEqual(expect.stringContaining('Inconsistent number of columns'));
      });

      it('should detect invalid RACI roles', () => {
        const invalidRoles = [
          ['Task', 'Stakeholder1', 'Stakeholder2'],
          ['Task 1', 'X', 'Y'], // Invalid roles
        ];

        const result = validateCSVStructure(invalidRoles);

        expect(result.isValid).toBe(false);
        expect(result.errors).toContainEqual(expect.stringContaining('Invalid RACI role'));
      });
    });
  });

  describe('Data Transformation', () => {
    beforeEach(() => {
      parser = new CSVParser();
    });

    it('should transform CSV data to RACI matrix format', async () => {
      const csvData = [
        ['Task', 'PM', 'Developer', 'Analyst'],
        ['Requirements', 'A', 'C', 'R'],
        ['Development', 'R', 'A', 'C'],
        ['Testing', 'C', 'A', 'R'],
      ];

      mockPapa.parse.mockReturnValue({
        data: csvData,
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      });

      const result = await parser.parseText('test');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();

      const { tasks, stakeholders, assignments } = result.data!;

      // Check tasks
      expect(tasks).toHaveLength(3);
      expect(tasks[0].name).toBe('Requirements');
      expect(tasks[1].name).toBe('Development');
      expect(tasks[2].name).toBe('Testing');

      // Check stakeholders
      expect(stakeholders).toHaveLength(3);
      expect(stakeholders[0].name).toBe('PM');
      expect(stakeholders[1].name).toBe('Developer');
      expect(stakeholders[2].name).toBe('Analyst');

      // Check assignments
      expect(assignments).toHaveLength(9); // 3 tasks × 3 stakeholders
      
      const pmRequirements = assignments.find(a => 
        a.taskId === tasks[0].id && a.stakeholderId === stakeholders[0].id
      );
      expect(pmRequirements?.role).toBe('accountable');
    });

    it('should handle empty cells as no assignment', async () => {
      const csvData = [
        ['Task', 'PM', 'Developer'],
        ['Requirements', 'A', ''],
        ['Development', '', 'R'],
      ];

      mockPapa.parse.mockReturnValue({
        data: csvData,
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      });

      const result = await parser.parseText('test');

      expect(result.success).toBe(true);
      
      const { assignments } = result.data!;
      
      // Should only have assignments where roles are specified
      expect(assignments).toHaveLength(2);
      expect(assignments.every(a => a.role !== null)).toBe(true);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    beforeEach(() => {
      parser = new CSVParser();
    });

    it('should handle very large CSV files', async () => {
      const largeCsvData = [
        ['Task', ...Array.from({ length: 50 }, (_, i) => `Stakeholder${i}`)],
        ...Array.from({ length: 100 }, (_, taskIndex) => 
          [`Task${taskIndex}`, ...Array.from({ length: 50 }, () => 'R')]
        ),
      ];

      mockPapa.parse.mockImplementation((file, options) => {
        if (options?.complete) {
          setTimeout(() => options.complete({
            data: largeCsvData,
            errors: [],
            meta: { delimiter: ',', linebreak: '\n', aborted: false },
          }), 0);
        }
        return {} as any;
      });

      const file = new File(['large'], 'large.csv', { type: 'text/csv' });
      const result = await parser.parseCSVFile(file, []);

      expect(result.success).toBe(true);
      expect(result.data?.tasks).toHaveLength(100);
      expect(result.data?.stakeholders).toHaveLength(50);
      expect(result.data?.assignments).toHaveLength(5000); // 100 × 50
    });

    it('should handle special characters in names', async () => {
      const specialCharData = [
        ['Task', 'José García', 'François Müller', '张三'],
        ['Requirements Analysis', 'A', 'R', 'C'],
        ['Design & Architecture', 'R', 'A', 'I'],
      ];

      mockPapa.parse.mockReturnValue({
        data: specialCharData,
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      });

      const result = await parser.parseText('test');

      expect(result.success).toBe(true);
      expect(result.data?.stakeholders[0].name).toBe('José García');
      expect(result.data?.stakeholders[1].name).toBe('François Müller');
      expect(result.data?.stakeholders[2].name).toBe('张三');
      expect(result.data?.tasks[1].name).toBe('Design & Architecture');
    });

    it('should provide detailed error information', async () => {
      const problematicData = [
        ['Task', 'Stakeholder1', 'Stakeholder2'],
        ['', 'A', 'R'], // Empty task name
        ['Task with invalid role', 'Z', 'A'], // Invalid role
        ['Task 3'], // Missing columns
      ];

      mockPapa.parse.mockReturnValue({
        data: problematicData,
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      });

      const result = await parser.parseText('test');

      expect(result.success).toBe(false);
      expect(result.errors).toContain('Empty task name at row 2');
      expect(result.errors).toContainEqual(expect.stringContaining('Invalid RACI role'));
      expect(result.errors).toContainEqual(expect.stringContaining('Inconsistent number of columns'));
    });
  });

  describe('TypeScript Type Safety', () => {
    it('should enforce correct result types', async () => {
      parser = new CSVParser();
      
      mockPapa.parse.mockReturnValue({
        data: [
          ['Task', 'Stakeholder'],
          ['Task1', 'A'],
          ['Task2', 'R'],
        ],
        errors: [],
        meta: { delimiter: ',', linebreak: '\n', aborted: false },
      });

      const result: CSVParseResult = await parser.parseText('test');

      // Type checking
      expect(typeof result.success).toBe('boolean');
      if (result.success && result.data) {
        expect(Array.isArray(result.data.tasks)).toBe(true);
        expect(Array.isArray(result.data.stakeholders)).toBe(true);
        expect(Array.isArray(result.data.assignments)).toBe(true);
      } else {
        expect(Array.isArray(result.errors)).toBe(true);
      }
    });

    it('should enforce correct options types', () => {
      const validOptions: CSVParseOptions = {
        hasHeader: true,
        delimiter: ',',
        encoding: 'utf-8',
        skipEmptyLines: true,
        maxRows: 1000,
      };

      expect(typeof validOptions.hasHeader).toBe('boolean');
      expect(typeof validOptions.delimiter).toBe('string');
      expect(typeof validOptions.encoding).toBe('string');
    });
  });
});