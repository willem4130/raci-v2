/**
 * CSV Parser for RACI Matrix Pro
 * 
 * High-performance CSV parsing and data processing engine using PapaParse
 * with comprehensive error handling, progress tracking, and data normalization.
 */

import Papa from 'papaparse';
import { v4 as uuidv4 } from 'uuid';
import type {
  RawCSVData,
  ProcessedCSVRow,
  CSVFieldMapping,
  CSVImportOptions,
  CSVParseStatus,
  CSVOperationResult,
  CSVBatchConfig,
  CSVValidationSummary,
  CSVConflict,
} from '@/types/csv';
import { CSVValidationEngine, createCSVValidationEngine } from '@/lib/validation/csv-validator';

// ============================================================================
// CSV Parser Configuration
// ============================================================================

interface CSVParseConfig {
  /** Maximum file size in bytes (default: 10MB) */
  maxFileSize: number;
  /** Maximum number of rows to process (default: 10000) */
  maxRows: number;
  /** Batch processing configuration */
  batchConfig: CSVBatchConfig;
  /** Enable streaming for large files */
  enableStreaming: boolean;
  /** Delimiter detection settings */
  delimiterDetection: {
    enabled: boolean;
    candidates: string[];
    sampleSize: number;
  };
  /** Header detection settings */
  headerDetection: {
    enabled: boolean;
    skipEmptyLines: boolean;
    transformHeader: (header: string) => string;
  };
  /** Error handling configuration */
  errorHandling: {
    maxParseErrors: number;
    continueOnError: boolean;
    logErrors: boolean;
  };
}

const DEFAULT_PARSE_CONFIG: CSVParseConfig = {
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxRows: 10000,
  batchConfig: {
    batchSize: 100,
    batchDelay: 10,
    maxConcurrency: 3,
    transactional: true,
  },
  enableStreaming: true,
  delimiterDetection: {
    enabled: true,
    candidates: [',', ';', '\t', '|'],
    sampleSize: 1024,
  },
  headerDetection: {
    enabled: true,
    skipEmptyLines: true,
    transformHeader: (header: string) => header.trim().toLowerCase().replace(/\s+/g, '_'),
  },
  errorHandling: {
    maxParseErrors: 50,
    continueOnError: true,
    logErrors: true,
  },
};

// ============================================================================
// CSV Parser Class
// ============================================================================

export class CSVParser {
  private config: CSVParseConfig;
  private validationEngine: CSVValidationEngine;
  private parseStatus: CSVParseStatus = 'idle';
  private operationId: string;
  
  // Progress tracking
  private progressCallbacks: Array<(progress: CSVParseProgress) => void> = [];
  private currentProgress: CSVParseProgress = {
    operationId: '',
    status: 'idle',
    phase: 'parsing',
    progress: 0,
    rowsProcessed: 0,
    totalRows: 0,
    startedAt: new Date(),
    processingSpeed: 0,
  };

  constructor(
    config?: Partial<CSVParseConfig>,
    existingData?: {
      tasks?: any[];
      stakeholders?: any[];
      assignments?: any[];
    }
  ) {
    this.config = { ...DEFAULT_PARSE_CONFIG, ...config };
    this.validationEngine = createCSVValidationEngine(existingData);
    this.operationId = uuidv4();
    this.currentProgress.operationId = this.operationId;
  }

  /**
   * Parse CSV file with comprehensive validation and processing
   */
  async parseCSVFile(
    file: File,
    fieldMappings: CSVFieldMapping[],
    options: CSVImportOptions
  ): Promise<CSVOperationResult<{
    processedRows: ProcessedCSVRow[];
    validationSummary: CSVValidationSummary;
    conflicts: CSVConflict[];
    metadata: CSVParseMetadata;
  }>> {
    try {
      this.parseStatus = 'parsing';
      this.updateProgress({ status: 'parsing', phase: 'parsing' });

      // Validate file constraints
      const fileValidation = this.validateFileConstraints(file);
      if (!fileValidation.success) {
        return {
          success: false,
          data: null,
          error: fileValidation.error,
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      // Parse raw CSV data
      const rawData = await this.parseRawCSV(file);
      if (!rawData.success || !rawData.data) {
        return {
          success: false,
          data: null,
          error: rawData.error || 'Failed to parse CSV',
          warnings: rawData.warnings,
          metadata: this.createMetadata(0, 0),
        };
      }

      this.updateProgress({ 
        phase: 'validating',
        totalRows: rawData.data.rows.length,
      });

      // Validate and process data
      const validationResult = await this.validationEngine.validateCSVData(
        rawData.data,
        fieldMappings,
        options
      );

      this.updateProgress({ 
        phase: 'mapping',
        progress: 80,
        rowsProcessed: validationResult.processedRows.length,
      });

      // Apply data transformations
      const transformedRows = await this.applyDataTransformations(
        validationResult.processedRows,
        options
      );

      this.updateProgress({ 
        status: 'complete',
        progress: 100,
      });

      this.parseStatus = 'complete';

      return {
        success: true,
        data: {
          processedRows: transformedRows,
          validationSummary: validationResult.validationSummary,
          conflicts: validationResult.conflicts,
          metadata: this.createMetadata(
            rawData.data.rows.length,
            transformedRows.length
          ),
        },
        error: null,
        warnings: rawData.warnings,
        metadata: this.createMetadata(
          rawData.data.rows.length,
          transformedRows.length
        ),
      };

    } catch (error) {
      this.parseStatus = 'error';
      this.updateProgress({ status: 'error' });

      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Unknown parsing error',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Parse CSV from text content
   */
  async parseCSVText(
    csvText: string,
    fieldMappings: CSVFieldMapping[],
    options: CSVImportOptions,
    fileName = 'text-input.csv'
  ): Promise<CSVOperationResult<{
    processedRows: ProcessedCSVRow[];
    validationSummary: CSVValidationSummary;
    conflicts: CSVConflict[];
    metadata: CSVParseMetadata;
  }>> {
    // Create a mock file object for text input
    const textBlob = new Blob([csvText], { type: 'text/csv' });
    const mockFile = new File([textBlob], fileName, { type: 'text/csv' });
    
    return this.parseCSVFile(mockFile, fieldMappings, options);
  }

  /**
   * Detect CSV format and suggest field mappings
   */
  async analyzeCSVStructure(file: File): Promise<CSVOperationResult<{
    headers: string[];
    sampleRows: Record<string, any>[];
    detectedDelimiter: string;
    suggestedMappings: CSVFieldMapping[];
    dataTypes: Record<string, string>;
    statistics: CSVAnalysisStatistics;
  }>> {
    try {
      // Read sample of file for analysis
      const sampleSize = Math.min(this.config.delimiterDetection.sampleSize, file.size);
      const sampleBlob = file.slice(0, sampleSize);
      const sampleText = await this.readFileAsText(sampleBlob);

      // Detect delimiter
      const delimiter = this.detectDelimiter(sampleText);

      // Parse headers and sample rows
      const parseResult = await this.parseSampleData(file, delimiter);
      if (!parseResult.success || !parseResult.data) {
        return {
          success: false,
          data: null,
          error: parseResult.error || 'Failed to analyze CSV structure',
          warnings: [],
          metadata: this.createMetadata(0, 0),
        };
      }

      const { headers, sampleRows, totalRows } = parseResult.data;

      // Analyze data types
      const dataTypes = this.analyzeDataTypes(headers, sampleRows);

      // Generate suggested mappings
      const suggestedMappings = this.generateSuggestedMappings(headers, dataTypes);

      // Calculate statistics
      const statistics = this.calculateAnalysisStatistics(sampleRows, totalRows);

      return {
        success: true,
        data: {
          headers,
          sampleRows,
          detectedDelimiter: delimiter,
          suggestedMappings,
          dataTypes,
          statistics,
        },
        error: null,
        warnings: [],
        metadata: this.createMetadata(totalRows, sampleRows.length),
      };

    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Analysis failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Generate CSV template for download
   */
  generateCSVTemplate(
    type: 'tasks' | 'stakeholders' | 'assignments' | 'full_matrix',
    includeExamples = true
  ): CSVOperationResult<{
    csvContent: string;
    headers: string[];
    templateInfo: CSVTemplateInfo;
  }> {
    try {
      const template = this.createTemplate(type, includeExamples);
      const csvContent = Papa.unparse(template.data, {
        header: true,
        delimiter: ',',
        quotes: false,
      });

      return {
        success: true,
        data: {
          csvContent,
          headers: template.headers,
          templateInfo: template.info,
        },
        error: null,
        warnings: [],
        metadata: this.createMetadata(template.data.length, template.data.length),
      };

    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : 'Template generation failed',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }
  }

  /**
   * Add progress callback
   */
  onProgress(callback: (progress: CSVParseProgress) => void): void {
    this.progressCallbacks.push(callback);
  }

  /**
   * Get current parsing status
   */
  getStatus(): CSVParseStatus {
    return this.parseStatus;
  }

  /**
   * Get current progress
   */
  getProgress(): CSVParseProgress {
    return { ...this.currentProgress };
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private validateFileConstraints(file: File): CSVOperationResult<void> {
    const warnings: string[] = [];

    // Check file size
    if (file.size > this.config.maxFileSize) {
      return {
        success: false,
        data: null,
        error: `File size ${this.formatFileSize(file.size)} exceeds maximum allowed size ${this.formatFileSize(this.config.maxFileSize)}`,
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }

    // Check file type
    if (!file.type.includes('csv') && !file.name.toLowerCase().endsWith('.csv')) {
      warnings.push('File does not appear to be a CSV file. Proceeding with parsing attempt.');
    }

    // Check if file is empty
    if (file.size === 0) {
      return {
        success: false,
        data: null,
        error: 'File is empty',
        warnings: [],
        metadata: this.createMetadata(0, 0),
      };
    }

    return {
      success: true,
      data: null,
      error: null,
      warnings,
      metadata: this.createMetadata(0, 0),
    };
  }

  private async parseRawCSV(file: File): Promise<CSVOperationResult<RawCSVData>> {
    return new Promise((resolve) => {
      const warnings: string[] = [];
      let rowCount = 0;

      const papaConfig: Papa.ParseConfig = {
        header: true,
        skipEmptyLines: this.config.headerDetection.skipEmptyLines,
        transformHeader: this.config.headerDetection.transformHeader,
        delimiter: '', // Auto-detect
        complete: (results) => {
          if (results.errors.length > 0 && !this.config.errorHandling.continueOnError) {
            resolve({
              success: false,
              data: null,
              error: `Parse errors: ${results.errors.map(e => e.message).join(', ')}`,
              warnings,
              metadata: this.createMetadata(0, 0),
            });
            return;
          }

          if (results.errors.length > this.config.errorHandling.maxParseErrors) {
            resolve({
              success: false,
              data: null,
              error: `Too many parse errors (${results.errors.length}). Maximum allowed: ${this.config.errorHandling.maxParseErrors}`,
              warnings,
              metadata: this.createMetadata(0, 0),
            });
            return;
          }

          if (results.data.length > this.config.maxRows) {
            warnings.push(`File contains ${results.data.length} rows. Only first ${this.config.maxRows} rows will be processed.`);
            results.data = results.data.slice(0, this.config.maxRows);
          }

          const rawData: RawCSVData = {
            file: {
              name: file.name,
              size: file.size,
              type: file.type,
              lastModified: file.lastModified,
            },
            rows: results.data as Record<string, any>[],
            headers: results.meta.fields || [],
            meta: {
              delimiter: results.meta.delimiter,
              linebreak: results.meta.linebreak,
              aborted: results.meta.aborted,
              truncated: results.meta.truncated,
              cursor: results.meta.cursor,
            },
            errors: results.errors.map(error => ({
              type: error.type,
              code: error.code,
              message: error.message,
              row: error.row || 0,
            })),
          };

          if (results.errors.length > 0) {
            warnings.push(`${results.errors.length} parse errors encountered`);
          }

          resolve({
            success: true,
            data: rawData,
            error: null,
            warnings,
            metadata: this.createMetadata(results.data.length, results.data.length),
          });
        },
        error: (error) => {
          resolve({
            success: false,
            data: null,
            error: error.message,
            warnings,
            metadata: this.createMetadata(0, 0),
          });
        },
        step: (row) => {
          rowCount++;
          if (rowCount % this.config.batchConfig.batchSize === 0) {
            this.updateProgress({
              progress: Math.min(50, (rowCount / this.config.maxRows) * 50),
              rowsProcessed: rowCount,
            });
          }
        },
      };

      Papa.parse(file, papaConfig);
    });
  }

  private async parseSampleData(
    file: File,
    delimiter: string
  ): Promise<CSVOperationResult<{
    headers: string[];
    sampleRows: Record<string, any>[];
    totalRows: number;
  }>> {
    return new Promise((resolve) => {
      const sampleRows: Record<string, any>[] = [];
      let headers: string[] = [];
      let totalRows = 0;

      Papa.parse(file, {
        header: true,
        delimiter,
        skipEmptyLines: true,
        transformHeader: this.config.headerDetection.transformHeader,
        preview: 10, // Only parse first 10 rows for analysis
        complete: (results) => {
          headers = results.meta.fields || [];
          
          resolve({
            success: true,
            data: {
              headers,
              sampleRows: results.data as Record<string, any>[],
              totalRows: results.data.length,
            },
            error: null,
            warnings: [],
            metadata: this.createMetadata(results.data.length, results.data.length),
          });
        },
        error: (error) => {
          resolve({
            success: false,
            data: null,
            error: error.message,
            warnings: [],
            metadata: this.createMetadata(0, 0),
          });
        },
      });
    });
  }

  private detectDelimiter(sampleText: string): string {
    const { candidates } = this.config.delimiterDetection;
    const delimiters = candidates.map(delimiter => ({
      delimiter,
      count: (sampleText.match(new RegExp(`\\${delimiter}`, 'g')) || []).length,
    }));

    // Sort by frequency and return the most common
    delimiters.sort((a, b) => b.count - a.count);
    return delimiters[0]?.delimiter || ',';
  }

  private analyzeDataTypes(
    headers: string[],
    sampleRows: Record<string, any>[]
  ): Record<string, string> {
    const dataTypes: Record<string, string> = {};

    for (const header of headers) {
      const values = sampleRows
        .map(row => row[header])
        .filter(value => value !== null && value !== undefined && value !== '');

      if (values.length === 0) {
        dataTypes[header] = 'string';
        continue;
      }

      // Check for common data types
      if (values.every(value => this.isValidDate(value))) {
        dataTypes[header] = 'date';
      } else if (values.every(value => this.isValidNumber(value))) {
        dataTypes[header] = 'number';
      } else if (values.every(value => this.isValidBoolean(value))) {
        dataTypes[header] = 'boolean';
      } else if (values.every(value => this.isValidEmail(value))) {
        dataTypes[header] = 'email';
      } else if (values.every(value => this.isValidUrl(value))) {
        dataTypes[header] = 'url';
      } else if (this.isLikelyEnum(values)) {
        dataTypes[header] = 'enum';
      } else {
        dataTypes[header] = 'string';
      }
    }

    return dataTypes;
  }

  private generateSuggestedMappings(
    headers: string[],
    dataTypes: Record<string, string>
  ): CSVFieldMapping[] {
    const mappings: CSVFieldMapping[] = [];
    
    // Common field mappings based on header names
    const commonMappings: Record<string, Partial<CSVFieldMapping>> = {
      'id': { targetField: 'id', dataType: 'id' },
      'name': { targetField: 'name', dataType: 'string', required: true },
      'title': { targetField: 'name', dataType: 'string', required: true },
      'description': { targetField: 'description', dataType: 'string' },
      'email': { targetField: 'email', dataType: 'email' },
      'role': { targetField: 'role', dataType: 'string' },
      'priority': { targetField: 'priority', dataType: 'enum' },
      'status': { targetField: 'status', dataType: 'enum' },
      'start_date': { targetField: 'startDate', dataType: 'date' },
      'end_date': { targetField: 'endDate', dataType: 'date' },
      'estimated_hours': { targetField: 'estimatedHours', dataType: 'number' },
      'actual_hours': { targetField: 'actualHours', dataType: 'number' },
    };

    for (const header of headers) {
      const lowerHeader = header.toLowerCase();
      const commonMapping = commonMappings[lowerHeader];
      const detectedType = dataTypes[header];

      mappings.push({
        sourceField: header,
        targetField: commonMapping?.targetField || header,
        dataType: (commonMapping?.dataType as any) || detectedType,
        required: commonMapping?.required || false,
        description: `Mapped from column: ${header}`,
      });
    }

    return mappings;
  }

  private calculateAnalysisStatistics(
    sampleRows: Record<string, any>[],
    totalRows: number
  ): CSVAnalysisStatistics {
    const headers = Object.keys(sampleRows[0] || {});
    
    return {
      totalRows,
      sampleSize: sampleRows.length,
      columnCount: headers.length,
      completeness: this.calculateCompleteness(sampleRows, headers),
      duplicates: this.findDuplicateRows(sampleRows),
      uniqueValues: this.calculateUniqueValues(sampleRows, headers),
      dataQuality: this.assessDataQuality(sampleRows, headers),
    };
  }

  private async applyDataTransformations(
    processedRows: ProcessedCSVRow[],
    options: CSVImportOptions
  ): Promise<ProcessedCSVRow[]> {
    if (!options.transformation) {
      return processedRows;
    }

    const transformedRows = [...processedRows];

    for (const row of transformedRows) {
      // Normalize text fields
      if (options.transformation.normalizeText) {
        for (const [key, value] of Object.entries(row.mapped)) {
          if (typeof value === 'string') {
            row.mapped[key] = value.trim().replace(/\s+/g, ' ');
          }
        }
      }

      // Generate missing IDs
      if (options.transformation.generateIds) {
        if (!row.mapped.id || row.mapped.id === '') {
          row.mapped.id = uuidv4();
        }
      }
    }

    return transformedRows;
  }

  private createTemplate(
    type: 'tasks' | 'stakeholders' | 'assignments' | 'full_matrix',
    includeExamples: boolean
  ): CSVTemplateData {
    const templates = {
      tasks: {
        headers: ['id', 'name', 'description', 'priority', 'status', 'estimated_hours', 'start_date', 'end_date'],
        data: includeExamples ? [
          {
            id: 'task-001',
            name: 'Define Requirements',
            description: 'Gather and document project requirements',
            priority: 'high',
            status: 'not_started',
            estimated_hours: '40',
            start_date: '2024-01-15',
            end_date: '2024-01-30'
          },
          {
            id: 'task-002',
            name: 'Create Design',
            description: 'Design user interface and user experience',
            priority: 'medium',
            status: 'in_progress',
            estimated_hours: '60',
            start_date: '2024-02-01',
            end_date: '2024-02-20'
          }
        ] : [{}],
        info: {
          name: 'Tasks Template',
          description: 'Template for importing task data',
          instructions: 'Fill in task information. ID field is optional and will be generated if empty.',
        },
      },
      stakeholders: {
        headers: ['id', 'name', 'email', 'role', 'department', 'is_external'],
        data: includeExamples ? [
          {
            id: 'stakeholder-001',
            name: 'John Smith',
            email: 'john.smith@example.com',
            role: 'project_manager',
            department: 'engineering',
            is_external: 'false'
          },
          {
            id: 'stakeholder-002',
            name: 'Jane Doe',
            email: 'jane.doe@example.com',
            role: 'developer',
            department: 'engineering',
            is_external: 'false'
          }
        ] : [{}],
        info: {
          name: 'Stakeholders Template',
          description: 'Template for importing stakeholder data',
          instructions: 'Fill in stakeholder information. Email should be unique.',
        },
      },
      assignments: {
        headers: ['task_name', 'stakeholder_name', 'role', 'notes', 'confidence'],
        data: includeExamples ? [
          {
            task_name: 'Define Requirements',
            stakeholder_name: 'John Smith',
            role: 'A',
            notes: 'Overall accountable for requirements gathering',
            confidence: '5'
          },
          {
            task_name: 'Define Requirements',
            stakeholder_name: 'Jane Doe',
            role: 'R',
            notes: 'Responsible for technical requirements',
            confidence: '4'
          }
        ] : [{}],
        info: {
          name: 'Assignments Template',
          description: 'Template for importing RACI assignments',
          instructions: 'Use exact task and stakeholder names. Role must be R, A, C, or I.',
        },
      },
      full_matrix: {
        headers: [
          'task_id', 'task_name', 'task_description', 'task_priority', 'task_status',
          'stakeholder_id', 'stakeholder_name', 'stakeholder_email', 'stakeholder_role',
          'assignment_role', 'assignment_notes'
        ],
        data: includeExamples ? [
          {
            task_id: 'task-001',
            task_name: 'Define Requirements',
            task_description: 'Gather and document project requirements',
            task_priority: 'high',
            task_status: 'not_started',
            stakeholder_id: 'stakeholder-001',
            stakeholder_name: 'John Smith',
            stakeholder_email: 'john.smith@example.com',
            stakeholder_role: 'project_manager',
            assignment_role: 'A',
            assignment_notes: 'Overall accountable'
          }
        ] : [{}],
        info: {
          name: 'Full Matrix Template',
          description: 'Complete RACI matrix template with all data',
          instructions: 'Each row represents one assignment. Include all task and stakeholder details.',
        },
      },
    };

    return templates[type];
  }

  private updateProgress(updates: Partial<CSVParseProgress>): void {
    this.currentProgress = {
      ...this.currentProgress,
      ...updates,
      processingSpeed: this.calculateProcessingSpeed(),
    };

    // Notify all progress callbacks
    this.progressCallbacks.forEach(callback => callback(this.currentProgress));
  }

  private calculateProcessingSpeed(): number {
    const timeElapsed = (Date.now() - this.currentProgress.startedAt.getTime()) / 1000;
    return timeElapsed > 0 ? this.currentProgress.rowsProcessed / timeElapsed : 0;
  }

  private createMetadata(totalRecords: number, processedRecords: number) {
    return {
      operationId: this.operationId,
      timestamp: new Date(),
      processingTime: Date.now() - this.currentProgress.startedAt.getTime(),
      recordsProcessed: processedRecords,
    };
  }

  private readFileAsText(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  private formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  // Data validation helpers
  private isValidDate(value: any): boolean {
    if (!value) return false;
    const date = new Date(value);
    return !isNaN(date.getTime());
  }

  private isValidNumber(value: any): boolean {
    return !isNaN(Number(value)) && isFinite(Number(value));
  }

  private isValidBoolean(value: any): boolean {
    const str = String(value).toLowerCase();
    return ['true', 'false', '1', '0', 'yes', 'no'].includes(str);
  }

  private isValidEmail(value: any): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(String(value));
  }

  private isValidUrl(value: any): boolean {
    try {
      new URL(String(value));
      return true;
    } catch {
      return false;
    }
  }

  private isLikelyEnum(values: any[]): boolean {
    const uniqueValues = new Set(values.map(v => String(v).toLowerCase()));
    return uniqueValues.size <= Math.max(5, values.length * 0.1);
  }

  private calculateCompleteness(rows: Record<string, any>[], headers: string[]): Record<string, number> {
    const completeness: Record<string, number> = {};
    
    for (const header of headers) {
      const nonEmptyCount = rows.filter(row => 
        row[header] !== null && row[header] !== undefined && String(row[header]).trim() !== ''
      ).length;
      completeness[header] = rows.length > 0 ? (nonEmptyCount / rows.length) * 100 : 0;
    }
    
    return completeness;
  }

  private findDuplicateRows(rows: Record<string, any>[]): number {
    const seen = new Set();
    let duplicates = 0;
    
    for (const row of rows) {
      const rowString = JSON.stringify(row);
      if (seen.has(rowString)) {
        duplicates++;
      } else {
        seen.add(rowString);
      }
    }
    
    return duplicates;
  }

  private calculateUniqueValues(rows: Record<string, any>[], headers: string[]): Record<string, number> {
    const uniqueValues: Record<string, number> = {};
    
    for (const header of headers) {
      const values = new Set(rows.map(row => row[header]));
      uniqueValues[header] = values.size;
    }
    
    return uniqueValues;
  }

  private assessDataQuality(rows: Record<string, any>[], headers: string[]): number {
    if (rows.length === 0 || headers.length === 0) return 0;
    
    let qualityScore = 0;
    let totalChecks = 0;
    
    // Check completeness
    const completeness = this.calculateCompleteness(rows, headers);
    const avgCompleteness = Object.values(completeness).reduce((a, b) => a + b, 0) / headers.length;
    qualityScore += avgCompleteness;
    totalChecks++;
    
    // Check for duplicates
    const duplicateRatio = this.findDuplicateRows(rows) / rows.length;
    qualityScore += (1 - duplicateRatio) * 100;
    totalChecks++;
    
    return totalChecks > 0 ? qualityScore / totalChecks : 0;
  }
}

// ============================================================================
// Type Definitions
// ============================================================================

interface CSVParseProgress {
  operationId: string;
  status: CSVParseStatus;
  phase: 'parsing' | 'validating' | 'mapping' | 'transforming';
  progress: number;
  rowsProcessed: number;
  totalRows: number;
  startedAt: Date;
  processingSpeed: number;
}

interface CSVParseMetadata {
  operationId: string;
  timestamp: Date;
  processingTime: number;
  recordsProcessed: number;
}

interface CSVAnalysisStatistics {
  totalRows: number;
  sampleSize: number;
  columnCount: number;
  completeness: Record<string, number>;
  duplicates: number;
  uniqueValues: Record<string, number>;
  dataQuality: number;
}

interface CSVTemplateData {
  headers: string[];
  data: Record<string, any>[];
  info: CSVTemplateInfo;
}

interface CSVTemplateInfo {
  name: string;
  description: string;
  instructions: string;
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create CSV parser with default configuration
 */
export function createCSVParser(
  config?: Partial<CSVParseConfig>,
  existingData?: {
    tasks?: any[];
    stakeholders?: any[];
    assignments?: any[];
  }
): CSVParser {
  return new CSVParser(config, existingData);
}

/**
 * Parse CSV file with minimal configuration
 */
export async function parseCSVFile(
  file: File,
  fieldMappings: CSVFieldMapping[],
  options: CSVImportOptions
): Promise<CSVOperationResult<{
  processedRows: ProcessedCSVRow[];
  validationSummary: CSVValidationSummary;
  conflicts: CSVConflict[];
}>> {
  const parser = createCSVParser();
  const result = await parser.parseCSVFile(file, fieldMappings, options);
  
  return {
    success: result.success,
    data: result.data ? {
      processedRows: result.data.processedRows,
      validationSummary: result.data.validationSummary,
      conflicts: result.data.conflicts,
    } : null,
    error: result.error,
    warnings: result.warnings,
    metadata: result.metadata,
  };
}

/**
 * Quick CSV structure analysis
 */
export async function analyzeCSV(file: File) {
  const parser = createCSVParser();
  return parser.analyzeCSVStructure(file);
}