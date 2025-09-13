/**
 * Excel Exporter for RACI Matrix Pro
 * 
 * Comprehensive Excel export system using ExcelJS with TypeScript integration,
 * SCEX brand colors, professional formatting, and full feature support.
 */

// ExcelJS will be dynamically imported to avoid webpack bundling issues
type ExcelJS = typeof import('exceljs');
import {
  ExportOptions,
  ExportMatrixData,
  ExportProgress,
  ExportResult,
  ExportError,
  ExportErrorType,
  WorksheetConfig,
  ColumnConfig,
  SCEXColors,
} from '../../types/export';
import {
  excelStyles,
  titleStyle,
  dataCellStyle,
  alternateRowStyle,
  numberCellStyle,
  percentageCellStyle,
  dateCellStyle,
  getRACIStyle,
  getStatusStyle,
  getPriorityStyle,
  columnWidths,
  matrixWorksheetConfig,
  metadataWorksheetConfig,
  validationWorksheetConfig,
  workloadWorksheetConfig,
  hexToARGB,
} from './excel-styles';

// ============================================================================
// Excel Exporter Class
// ============================================================================

/**
 * Professional Excel exporter with full TypeScript type safety
 */
export class ExcelExporter {
  private workbook: any; // Will be ExcelJS.Workbook after dynamic import
  private ExcelJS: any; // Will hold the ExcelJS module
  private progressCallback?: (progress: ExportProgress) => void;
  private currentStep = 0;
  private totalSteps = 0;
  private exportId: string;
  private initialized = false;

  constructor(exportId: string, progressCallback?: (progress: ExportProgress) => void) {
    this.progressCallback = progressCallback;
    this.exportId = exportId;
  }

  /**
   * Initialize ExcelJS and workbook (must be called before use)
   */
  private async initialize(): Promise<void> {
    if (this.initialized) return;
    
    // Dynamic import to avoid webpack bundling issues
    this.ExcelJS = await import('exceljs');
    this.workbook = new this.ExcelJS.Workbook();
    
    // Set workbook properties
    this.setupWorkbookProperties();
    this.initialized = true;
  }

  // ==========================================================================
  // Public Export Methods
  // ==========================================================================

  /**
   * Main export method - creates complete Excel file
   */
  async exportMatrix(data: ExportMatrixData, options: ExportOptions): Promise<Buffer> {
    try {
      // Initialize ExcelJS
      await this.initialize();
      
      // Validate data first
      if (!validateExportData(data)) {
        throw new Error('Invalid export data structure');
      }
      
      this.calculateTotalSteps(options);
      this.updateProgress('Initializing export...', 0);

      // Create worksheets based on options
      await this.createMatrixWorksheet(data, options);
      this.incrementStep('RACI Matrix created');

      if (options.includeMetadata) {
        await this.createMetadataWorksheet(data);
        this.incrementStep('Metadata sheet created');
      }

      if (options.includeValidation && data.validationResults) {
        await this.createValidationWorksheet(data.validationResults);
        this.incrementStep('Validation sheet created');
      }

      if (options.includeWorkload && data.workloadAnalysis) {
        await this.createWorkloadWorksheet(data.workloadAnalysis);
        this.incrementStep('Workload analysis sheet created');
      }

      if (options.includeCharts) {
        await this.createChartsWorksheet(data);
        this.incrementStep('Charts created');
      }

      // Apply final formatting
      await this.applyFinalFormatting(options);
      this.incrementStep('Final formatting applied');

      // Generate buffer
      this.updateProgress('Generating file...', 95);
      const buffer = await this.workbook.xlsx.writeBuffer() as unknown as Buffer;
      
      this.updateProgress('Export completed', 100);
      return buffer;

    } catch (error) {
      const exportError: ExportError = {
        type: 'FILE_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        details: { error },
        timestamp: new Date(),
        exportId: this.exportId,
      };
      throw exportError;
    }
  }

  // ==========================================================================
  // Worksheet Creation Methods
  // ==========================================================================

  /**
   * Create the main RACI matrix worksheet
   */
  private async createMatrixWorksheet(data: ExportMatrixData, options: ExportOptions): Promise<void> {
    const worksheet = this.workbook.addWorksheet('RACI Matrix', {
      properties: { tabColor: { argb: hexToARGB(SCEXColors.CYAN) } },
    });

    // Setup columns
    const columns = this.setupMatrixColumns(data.stakeholders);
    worksheet.columns = columns as any;

    // Add title row
    await this.addMatrixTitle(worksheet, data.project.name);

    // Add headers
    await this.addMatrixHeaders(worksheet, data.stakeholders);

    // Add task rows with assignments
    await this.addMatrixRows(worksheet, data.tasks, data.stakeholders, data.assignments);

    // Apply formatting
    await this.formatMatrixWorksheet(worksheet, data, options);

    // Setup filters and frozen panes
    if (options.enableFilters) {
      worksheet.autoFilter = {
        from: { row: 2, column: 1 },
        to: { row: data.tasks.length + 2, column: data.stakeholders.length + 4 },
      };
    }

    if (options.freezeHeaders) {
      worksheet.views = [{
        state: 'frozen',
        xSplit: 1,
        ySplit: 2,
        topLeftCell: 'B3',
      }];
    }
  }

  /**
   * Create project metadata worksheet
   */
  private async createMetadataWorksheet(data: ExportMatrixData): Promise<void> {
    const worksheet = this.workbook.addWorksheet('Project Metadata', {
      properties: { tabColor: { argb: hexToARGB(SCEXColors.PURPLE) } },
    });

    // Project Information Section
    let row = 1;
    worksheet.getCell(`A${row}`).value = 'PROJECT INFORMATION';
    worksheet.getCell(`A${row}`).style = titleStyle as any;
    worksheet.mergeCells(`A${row}:B${row}`);
    row += 2;

    const projectFields = [
      { label: 'Project Name', value: data.project.name },
      { label: 'Description', value: data.project.description || 'N/A' },
      { label: 'Status', value: data.project.status },
      { label: 'Start Date', value: data.project.startDate ? data.project.startDate.toLocaleDateString() : 'N/A' },
      { label: 'End Date', value: data.project.endDate ? data.project.endDate.toLocaleDateString() : 'N/A' },
      { label: 'Created', value: data.project.createdAt.toLocaleDateString() },
      { label: 'Last Updated', value: data.project.updatedAt.toLocaleDateString() },
    ];

    for (const field of projectFields) {
      worksheet.getCell(`A${row}`).value = field.label;
      worksheet.getCell(`A${row}`).style = { ...dataCellStyle, font: { ...dataCellStyle.font, bold: true } } as any;
      worksheet.getCell(`B${row}`).value = field.value;
      worksheet.getCell(`B${row}`).style = dataCellStyle as any;
      row++;
    }

    // Statistics Section
    row += 2;
    worksheet.getCell(`A${row}`).value = 'STATISTICS';
    worksheet.getCell(`A${row}`).style = titleStyle as any;
    worksheet.mergeCells(`A${row}:B${row}`);
    row += 2;

    const statsFields = [
      { label: 'Total Tasks', value: data.project.totalTasks },
      { label: 'Total Stakeholders', value: data.project.totalStakeholders },
      { label: 'Total Assignments', value: data.project.totalAssignments },
      { label: 'Completion Percentage', value: `${data.project.completionPercentage}%` },
    ];

    for (const field of statsFields) {
      worksheet.getCell(`A${row}`).value = field.label;
      worksheet.getCell(`A${row}`).style = { ...dataCellStyle, font: { ...dataCellStyle.font, bold: true } } as any;
      worksheet.getCell(`B${row}`).value = field.value;
      worksheet.getCell(`B${row}`).style = typeof field.value === 'number' ? numberCellStyle as any : dataCellStyle as any;
      row++;
    }

    // Set column widths
    worksheet.getColumn('A').width = columnWidths.description;
    worksheet.getColumn('B').width = columnWidths.description;
  }

  /**
   * Create validation results worksheet
   */
  private async createValidationWorksheet(validationResults: NonNullable<ExportMatrixData['validationResults']>): Promise<void> {
    const worksheet = this.workbook.addWorksheet('Validation Results', {
      properties: { tabColor: { argb: 'FF6B6B' } },
    });

    // Title
    worksheet.getCell('A1').value = 'VALIDATION RESULTS';
    worksheet.getCell('A1').style = titleStyle as any;
    worksheet.mergeCells('A1:D1');

    // Summary
    let row = 3;
    const summaryFields = [
      { label: 'Overall Status', value: validationResults.isValid ? 'VALID' : 'INVALID' },
      { label: 'Total Issues', value: validationResults.totalIssues },
      { label: 'Errors', value: validationResults.errorCount },
      { label: 'Warnings', value: validationResults.warningCount },
      { label: 'Last Validated', value: validationResults.lastValidated.toLocaleDateString() },
    ];

    for (const field of summaryFields) {
      worksheet.getCell(`A${row}`).value = field.label;
      worksheet.getCell(`A${row}`).style = { ...dataCellStyle, font: { ...dataCellStyle.font, bold: true } } as any;
      worksheet.getCell(`B${row}`).value = field.value;
      worksheet.getCell(`B${row}`).style = field.label === 'Overall Status' 
        ? getStatusStyle(field.value as string) as any
        : dataCellStyle as any;
      row++;
    }

    // Issues table
    if (validationResults.issues.length > 0) {
      row += 2;
      worksheet.getCell(`A${row}`).value = 'ISSUES FOUND';
      worksheet.getCell(`A${row}`).style = titleStyle as any;
      worksheet.mergeCells(`A${row}:D${row}`);
      row += 2;

      // Headers
      const headers = ['Type', 'Message', 'Task ID', 'Stakeholder ID'];
      headers.forEach((header, index) => {
        const cell = worksheet.getCell(row, index + 1);
        cell.value = header;
        cell.style = excelStyles.header as any;
      });
      row++;

      // Issues data
      for (const issue of validationResults.issues) {
        worksheet.getCell(row, 1).value = issue.type.toUpperCase();
        worksheet.getCell(row, 1).style = getStatusStyle(issue.type) as any;
        
        worksheet.getCell(row, 2).value = issue.message;
        worksheet.getCell(row, 2).style = dataCellStyle as any;
        
        worksheet.getCell(row, 3).value = issue.taskId || 'N/A';
        worksheet.getCell(row, 3).style = dataCellStyle as any;
        
        worksheet.getCell(row, 4).value = issue.stakeholderId || 'N/A';
        worksheet.getCell(row, 4).style = dataCellStyle as any;
        
        row++;
      }
    }

    // Set column widths
    worksheet.getColumn('A').width = columnWidths.status;
    worksheet.getColumn('B').width = columnWidths.description;
    worksheet.getColumn('C').width = columnWidths.id;
    worksheet.getColumn('D').width = columnWidths.id;
  }

  /**
   * Create workload analysis worksheet
   */
  private async createWorkloadWorksheet(workloadAnalysis: NonNullable<ExportMatrixData['workloadAnalysis']>): Promise<void> {
    const worksheet = this.workbook.addWorksheet('Workload Analysis', {
      properties: { tabColor: { argb: 'FFD93D' } },
    });

    // Title
    worksheet.getCell('A1').value = 'STAKEHOLDER WORKLOAD ANALYSIS';
    worksheet.getCell('A1').style = titleStyle as any;
    worksheet.mergeCells('A1:I1');

    // Headers
    const headers = [
      'Stakeholder', 'Total Tasks', 'Responsible', 'Accountable', 
      'Consulted', 'Informed', 'Workload Score', 'Status'
    ];
    
    let row = 3;
    headers.forEach((header, index) => {
      const cell = worksheet.getCell(row, index + 1);
      cell.value = header;
      cell.style = excelStyles.header as any;
    });
    row++;

    // Workload data
    for (const stakeholder of workloadAnalysis) {
      const cells = [
        { value: stakeholder.stakeholderName, style: dataCellStyle },
        { value: stakeholder.totalTasks, style: numberCellStyle },
        { value: stakeholder.responsibleTasks, style: numberCellStyle },
        { value: stakeholder.accountableTasks, style: numberCellStyle },
        { value: stakeholder.consultedTasks, style: numberCellStyle },
        { value: stakeholder.informedTasks, style: numberCellStyle },
        { value: stakeholder.workloadScore, style: numberCellStyle },
        { 
          value: stakeholder.isOverallocated ? 'OVERALLOCATED' : 'NORMAL', 
          style: getStatusStyle(stakeholder.isOverallocated ? 'blocked' : 'active')
        },
      ];

      cells.forEach((cellData, index) => {
        const cell = worksheet.getCell(row, index + 1);
        cell.value = cellData.value;
        cell.style = cellData.style as any;
      });
      
      row++;
    }

    // Set column widths
    worksheet.getColumn('A').width = columnWidths.stakeholderName;
    for (let i = 2; i <= 7; i++) {
      worksheet.getColumn(i).width = columnWidths.number;
    }
    worksheet.getColumn('H').width = columnWidths.status;
  }

  /**
   * Create charts worksheet for visualizations
   */
  private async createChartsWorksheet(data: ExportMatrixData): Promise<void> {
    const worksheet = this.workbook.addWorksheet('Charts & Analytics', {
      properties: { tabColor: { argb: 'FF9A8C' } },
    });

    // Title
    worksheet.getCell('A1').value = 'PROJECT ANALYTICS';
    worksheet.getCell('A1').style = titleStyle as any;
    worksheet.mergeCells('A1:F1');

    // Task status distribution
    const statusCounts = this.calculateStatusDistribution(data.tasks);
    let row = 3;
    
    worksheet.getCell(`A${row}`).value = 'Task Status Distribution';
    worksheet.getCell(`A${row}`).style = { ...titleStyle, font: { ...titleStyle.font, size: 12 } } as any;
    worksheet.mergeCells(`A${row}:B${row}`);
    row += 2;

    Object.entries(statusCounts).forEach(([status, count]) => {
      worksheet.getCell(`A${row}`).value = status.replace(/_/g, ' ').toUpperCase();
      worksheet.getCell(`A${row}`).style = dataCellStyle as any;
      worksheet.getCell(`B${row}`).value = count;
      worksheet.getCell(`B${row}`).style = numberCellStyle as any;
      row++;
    });

    // RACI distribution
    row += 2;
    const raciCounts = this.calculateRACIDistribution(data.assignments);
    
    worksheet.getCell(`A${row}`).value = 'RACI Role Distribution';
    worksheet.getCell(`A${row}`).style = { ...titleStyle, font: { ...titleStyle.font, size: 12 } } as any;
    worksheet.mergeCells(`A${row}:B${row}`);
    row += 2;

    Object.entries(raciCounts).forEach(([role, count]) => {
      worksheet.getCell(`A${row}`).value = this.getRoleDescription(role as 'R' | 'A' | 'C' | 'I');
      worksheet.getCell(`A${row}`).style = getRACIStyle(role as 'R' | 'A' | 'C' | 'I') as any;
      worksheet.getCell(`B${row}`).value = count;
      worksheet.getCell(`B${row}`).style = numberCellStyle as any;
      row++;
    });

    // Set column widths
    worksheet.getColumn('A').width = columnWidths.description;
    worksheet.getColumn('B').width = columnWidths.number;
  }

  // ==========================================================================
  // Matrix Worksheet Helper Methods
  // ==========================================================================

  /**
   * Setup matrix columns configuration
   */
  private setupMatrixColumns(stakeholders: ExportMatrixData['stakeholders']): ColumnConfig[] {
    const baseColumns: ColumnConfig[] = [
      { key: 'task', header: 'Task', width: columnWidths.taskName },
      { key: 'category', header: 'Category', width: columnWidths.category },
      { key: 'priority', header: 'Priority', width: columnWidths.priority },
      { key: 'status', header: 'Status', width: columnWidths.status },
    ];

    const stakeholderColumns = stakeholders.map(stakeholder => ({
      key: stakeholder.id,
      header: stakeholder.name,
      width: columnWidths.raciCell,
    }));

    return [...baseColumns, ...stakeholderColumns];
  }

  /**
   * Add matrix title row
   */
  private async addMatrixTitle(worksheet: any, projectName: string): Promise<void> {
    worksheet.getCell('A1').value = `RACI Matrix - ${projectName}`;
    worksheet.getCell('A1').style = titleStyle as any;
    worksheet.mergeCells('A1:Z1'); // Merge across many columns
  }

  /**
   * Add matrix headers
   */
  private async addMatrixHeaders(worksheet: any, stakeholders: ExportMatrixData['stakeholders']): Promise<void> {
    const headers = ['Task', 'Category', 'Priority', 'Status', ...stakeholders.map(s => s.name)];
    
    headers.forEach((header, index) => {
      const cell = worksheet.getCell(2, index + 1);
      cell.value = header;
      cell.style = index < 4 ? excelStyles.header as any : excelStyles.subHeader as any;
    });
  }

  /**
   * Add matrix task rows with assignments
   */
  private async addMatrixRows(
    worksheet: any, 
    tasks: ExportMatrixData['tasks'],
    stakeholders: ExportMatrixData['stakeholders'],
    assignments: ExportMatrixData['assignments']
  ): Promise<void> {
    let row = 3;
    
    for (const task of tasks) {
      // Task info columns
      worksheet.getCell(row, 1).value = task.name;
      worksheet.getCell(row, 1).style = excelStyles.taskName as any;
      
      worksheet.getCell(row, 2).value = task.category || 'N/A';
      worksheet.getCell(row, 2).style = dataCellStyle as any;
      
      worksheet.getCell(row, 3).value = task.priority;
      worksheet.getCell(row, 3).style = getPriorityStyle(task.priority) as any;
      
      worksheet.getCell(row, 4).value = task.status.replace(/_/g, ' ').toUpperCase();
      worksheet.getCell(row, 4).style = getStatusStyle(task.status) as any;

      // RACI assignments
      stakeholders.forEach((stakeholder, index) => {
        const assignment = assignments.find(a => 
          a.taskId === task.id && a.stakeholderId === stakeholder.id
        );
        
        const cell = worksheet.getCell(row, index + 5);
        if (assignment) {
          cell.value = assignment.role;
          cell.style = getRACIStyle(assignment.role) as any;
        } else {
          cell.value = '';
          cell.style = dataCellStyle as any;
        }
      });

      row++;
    }
  }

  /**
   * Apply comprehensive formatting to matrix worksheet
   */
  private async formatMatrixWorksheet(
    worksheet: any, 
    data: ExportMatrixData, 
    options: ExportOptions
  ): Promise<void> {
    // Set row heights
    worksheet.getRow(1).height = 25; // Title row
    worksheet.getRow(2).height = 20; // Header row

    // Auto-fit columns if requested
    if (options.autoFitColumns) {
      worksheet.columns.forEach((column: any) => {
        if (column.width && column.width < 8) {
          column.width = 8; // Minimum width
        }
      });
    }

    // Apply alternating row colors
    for (let row = 3; row <= data.tasks.length + 2; row++) {
      if (row % 2 === 0) {
        for (let col = 1; col <= 4; col++) {
          const cell = worksheet.getCell(row, col);
          if (!cell.style.fill) {
            cell.style = { ...cell.style, ...alternateRowStyle } as any;
          }
        }
      }
    }

    // Add conditional formatting for overdue tasks
    const today = new Date();
    for (let row = 3; row <= data.tasks.length + 2; row++) {
      const task = data.tasks[row - 3];
      if (task && task.dueDate && task.dueDate < today && task.status !== 'completed') {
        // Highlight overdue tasks
        const cell = worksheet.getCell(row, 1);
        cell.style = {
          ...cell.style,
          font: { ...cell.style.font, color: { argb: 'FFFF0000' } }, // Red text
        };
      }
    }
  }

  // ==========================================================================
  // Utility Methods
  // ==========================================================================

  /**
   * Setup workbook properties with metadata
   */
  private setupWorkbookProperties(): void {
    this.workbook.creator = 'RACI Matrix Pro';
    this.workbook.lastModifiedBy = 'RACI Matrix Pro';
    this.workbook.created = new Date();
    this.workbook.modified = new Date();
    this.workbook.lastPrinted = new Date();
    
    // Add custom properties
    (this.workbook.properties as any).company = 'SCEX';
    (this.workbook.properties as any).manager = 'RACI Matrix Pro System';
  }

  /**
   * Calculate total steps for progress tracking
   */
  private calculateTotalSteps(options: ExportOptions): void {
    let steps = 2; // Matrix + final formatting
    if (options.includeMetadata) steps++;
    if (options.includeValidation) steps++;
    if (options.includeWorkload) steps++;
    if (options.includeCharts) steps++;
    
    this.totalSteps = steps;
  }

  /**
   * Update progress and notify callback
   */
  private updateProgress(currentStep: string, progress: number): void {
    if (this.progressCallback) {
      this.progressCallback({
        exportId: this.exportId,
        status: progress === 100 ? 'completed' : 'processing',
        progress,
        currentStep,
        totalSteps: this.totalSteps,
        startedAt: new Date(),
      });
    }
  }

  /**
   * Increment step and update progress
   */
  private incrementStep(description: string): void {
    this.currentStep++;
    const progress = Math.floor((this.currentStep / this.totalSteps) * 90); // Leave 10% for final processing
    this.updateProgress(description, progress);
  }

  /**
   * Apply final formatting to all worksheets
   */
  private async applyFinalFormatting(options: ExportOptions): Promise<void> {
    this.workbook.eachSheet((worksheet: any) => {
      // Ensure all cells have proper borders
      worksheet.eachRow({ includeEmpty: false }, (row: any) => {
        row.eachCell({ includeEmpty: false }, (cell: any) => {
          if (!cell.style.border) {
            cell.style = { ...cell.style, ...excelStyles.border } as any;
          }
        });
      });

      // Set print settings
      worksheet.pageSetup = {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        margins: {
          left: 0.7,
          right: 0.7,
          top: 0.75,
          bottom: 0.75,
          header: 0.3,
          footer: 0.3,
        },
      };
    });
  }

  /**
   * Calculate task status distribution
   */
  private calculateStatusDistribution(tasks: ExportMatrixData['tasks']): Record<string, number> {
    const distribution: Record<string, number> = {};
    tasks.forEach(task => {
      distribution[task.status] = (distribution[task.status] || 0) + 1;
    });
    return distribution;
  }

  /**
   * Calculate RACI role distribution
   */
  private calculateRACIDistribution(assignments: ExportMatrixData['assignments']): Record<string, number> {
    const distribution: Record<string, number> = {};
    assignments.forEach(assignment => {
      distribution[assignment.role] = (distribution[assignment.role] || 0) + 1;
    });
    return distribution;
  }

  /**
   * Get descriptive text for RACI roles
   */
  private getRoleDescription(role: 'R' | 'A' | 'C' | 'I'): string {
    const descriptions = {
      'R': 'Responsible',
      'A': 'Accountable',
      'C': 'Consulted',
      'I': 'Informed',
    };
    return descriptions[role];
  }
}

// ============================================================================
// Export Factory Functions
// ============================================================================

/**
 * Create a new Excel exporter instance
 */
export const createExcelExporter = (
  exportId: string, 
  progressCallback?: (progress: ExportProgress) => void
): ExcelExporter => {
  return new ExcelExporter(exportId, progressCallback);
};

/**
 * Quick export function for simple use cases
 */
export const exportToExcel = async (
  data: ExportMatrixData,
  options: ExportOptions,
  exportId: string,
  progressCallback?: (progress: ExportProgress) => void
): Promise<Buffer> => {
  const exporter = createExcelExporter(exportId, progressCallback);
  return await exporter.exportMatrix(data, options);
};

// ============================================================================
// Type-safe Export Helpers
// ============================================================================

/**
 * Validate export data structure
 */
export const validateExportData = (data: ExportMatrixData): boolean => {
  try {
    return !!(
      data &&
      typeof data === 'object' &&
      data.project &&
      typeof data.project === 'object' &&
      data.project.id &&
      data.project.name &&
      Array.isArray(data.tasks) &&
      Array.isArray(data.stakeholders) &&
      Array.isArray(data.assignments)
    );
  } catch {
    return false;
  }
};

/**
 * Generate safe filename for export
 */
export const generateExportFilename = (projectName: string, options: ExportOptions): string => {
  const safeProjectName = projectName.replace(/[^a-zA-Z0-9]/g, '_');
  const timestamp = new Date().toISOString().split('T')[0];
  const customName = options.fileName || `${safeProjectName}_${timestamp}`;
  return `${customName}.xlsx`;
};

/**
 * Calculate estimated file size
 */
export const estimateFileSize = (data: ExportMatrixData): number => {
  // Rough estimation based on data size
  const baseSize = 50000; // 50KB base Excel overhead
  const taskSize = data.tasks.length * 200; // ~200 bytes per task
  const stakeholderSize = data.stakeholders.length * 150; // ~150 bytes per stakeholder
  const assignmentSize = data.assignments.length * 100; // ~100 bytes per assignment
  
  return baseSize + taskSize + stakeholderSize + assignmentSize;
};

// ============================================================================
// Main Export
// ============================================================================

export { ExcelExporter as default };