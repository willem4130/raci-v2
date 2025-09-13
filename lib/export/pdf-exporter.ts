/**
 * PDF Exporter for RACI Matrix Pro
 * 
 * Professional PDF export system using jsPDF with TypeScript integration,
 * SCEX brand colors, comprehensive layouts, and presentation-ready formatting.
 */

import { jsPDF } from 'jspdf';
import {
  ExportOptions,
  ExportMatrixData,
  ExportProgress,
  ExportResult,
  ExportError,
  ExportErrorType,
} from '../../types/export';
import {
  PDFLayout,
  PDFExportConfig,
  defaultPDFConfig,
} from './pdf-styles';
import {
  PDFTemplateFactory,
  TitlePageTemplate,
  MatrixTableTemplate,
  LegendPageTemplate,
} from './pdf-templates';

// ============================================================================
// PDF Export Options Extension
// ============================================================================

export interface PDFExportOptions {
  /** PDF-specific configuration (optional) */
  pdfConfig?: PDFExportConfig;
  /** Page orientation */
  orientation: 'portrait' | 'landscape';
  /** Paper size */
  paperSize: 'a4' | 'letter' | 'legal';
  /** Quality settings */
  quality: 'draft' | 'standard' | 'high';
  /** Include signatures section */
  includeSignatures: boolean;
  /** Watermark text (optional) */
  watermark?: string;
  /** PDF format (for compatibility) */
  format?: 'pdf';
  /** Include header flag */
  includeHeader: boolean;
  /** Include summary section */
  includeSummary: boolean;
  /** Include RACI matrix table */
  includeMatrix: boolean;
  /** Include detailed task information */
  includeTaskDetails: boolean;
  /** Include detailed stakeholder information */
  includeStakeholderDetails: boolean;
  /** Custom filename (optional) */
  fileName?: string;
}

export interface PDFGenerationProgress {
  phase: 'initializing' | 'title-page' | 'matrix-pages' | 'legend' | 'finalizing';
  currentPage: number;
  totalPages: number;
  message: string;
}

// ============================================================================
// Main PDF Exporter Class
// ============================================================================

export class PDFExporter {
  private doc: jsPDF;
  private progressCallback?: (progress: ExportProgress) => void;
  private currentStep = 0;
  private totalSteps = 0;
  private exportId: string;
  private templates: {
    titlePage: TitlePageTemplate;
    matrixTable: MatrixTableTemplate;
    legendPage: LegendPageTemplate;
  };

  constructor(exportId: string, progressCallback?: (progress: ExportProgress) => void) {
    this.exportId = exportId;
    this.progressCallback = progressCallback;
    this.templates = PDFTemplateFactory.getAllTemplates();
    
    // Initialize jsPDF with landscape A4 by default
    this.doc = new jsPDF({
      orientation: PDFLayout.PAGE.ORIENTATION,
      unit: 'mm',
      format: 'a4',
    });
    
    this.setupDocumentProperties();
  }

  // ==========================================================================
  // Public Export Methods
  // ==========================================================================

  /**
   * Main export method - creates complete PDF file
   */
  async exportMatrix(
    data: ExportMatrixData, 
    options: Partial<PDFExportOptions> = {}
  ): Promise<Buffer> {
    try {
      // Validate and prepare options
      const exportOptions = this.prepareExportOptions(options);
      
      // Validate data
      if (!this.validateExportData(data)) {
        throw new Error('Invalid export data structure');
      }

      // Calculate total steps for progress tracking
      this.calculateTotalSteps(data, exportOptions);
      this.updateProgress('Initializing PDF export...', 0);

      // Configure document for options
      this.configureDocument(exportOptions);

      // Generate PDF content based on configuration
      await this.generatePDFContent(data, exportOptions);

      // Apply final touches
      await this.applyFinalFormatting(data, exportOptions);

      // Generate buffer
      this.updateProgress('Generating PDF file...', 95);
      const pdfBuffer = this.doc.output('arraybuffer');
      const buffer = Buffer.from(pdfBuffer);

      this.updateProgress('PDF export completed', 100);
      return buffer;

    } catch (error) {
      const exportError: ExportError = {
        type: 'FILE_GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown PDF generation error',
        details: { error, exportId: this.exportId },
        timestamp: new Date(),
        exportId: this.exportId,
      };
      throw exportError;
    }
  }

  /**
   * Quick export with minimal options
   */
  async quickExport(data: ExportMatrixData): Promise<Buffer> {
    return this.exportMatrix(data, {
      orientation: 'landscape',
      paperSize: 'a4',
      quality: 'standard',
      includeHeader: true,
      includeSummary: false,
      includeMatrix: true,
      includeTaskDetails: false,
      includeStakeholderDetails: false,
      includeSignatures: false,
      pdfConfig: defaultPDFConfig,
    });
  }

  /**
   * Comprehensive export with all features
   */
  async comprehensiveExport(data: ExportMatrixData): Promise<Buffer> {
    return this.exportMatrix(data, {
      orientation: 'landscape',
      paperSize: 'a4',
      quality: 'high',
      includeHeader: true,
      includeSummary: true,
      includeMatrix: true,
      includeTaskDetails: true,
      includeStakeholderDetails: true,
      includeSignatures: true,
      pdfConfig: {
        ...defaultPDFConfig,
        legendConfig: {
          ...defaultPDFConfig.legendConfig,
          position: 'separate-page',
        },
      },
    });
  }

  // ==========================================================================
  // PDF Generation Methods
  // ==========================================================================

  private async generatePDFContent(
    data: ExportMatrixData,
    options: PDFExportOptions
  ): Promise<void> {
    // Title page
    if (options.pdfConfig?.includeTitle) {
      this.updateProgress('Creating title page...', this.getProgressPercentage());
      await this.templates.titlePage.render(this.doc, data, options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }

    // Main RACI matrix
    this.updateProgress('Generating RACI matrix...', this.getProgressPercentage());
    await this.templates.matrixTable.render(this.doc, data, options.pdfConfig || defaultPDFConfig);
    this.incrementStep();

    // Legend page (if separate)
    if (options.pdfConfig?.legendConfig?.position === 'separate-page') {
      this.updateProgress('Creating legend page...', this.getProgressPercentage());
      await this.templates.legendPage.render(this.doc, data, options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }

    // Additional sections based on options (disabled - property doesn't exist)
    if (false && data.validationResults) {
      this.updateProgress('Adding validation results...', this.getProgressPercentage());
      // await this.addValidationSection(data.validationResults, options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }

    if (false && data.workloadAnalysis) { // includeWorkload property doesn't exist
      this.updateProgress('Adding workload analysis...', this.getProgressPercentage());
      // await this.addWorkloadSection(data.workloadAnalysis, options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }

    if (options.includeSummary) {
      this.updateProgress('Creating summary section...', this.getProgressPercentage());
      await this.addSummarySection(data, options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }

    if (options.includeSignatures) {
      this.updateProgress('Adding signature section...', this.getProgressPercentage());
      await this.addSignatureSection(options.pdfConfig || defaultPDFConfig);
      this.incrementStep();
    }
  }

  private async addValidationSection(
    validationResults: NonNullable<ExportMatrixData['validationResults']>,
    config: PDFExportConfig
  ): Promise<void> {
    this.doc.addPage();
    
    let currentY = PDFLayout.MARGINS.TOP + 20;
    
    // Section title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(18);
    this.doc.text('Validation Results', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 15;

    // Summary
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(12);
    
    const statusColor = validationResults.isValid ? '#27ae60' : '#e74c3c';
    this.doc.setTextColor(statusColor);
    this.doc.text(
      `Overall Status: ${validationResults.isValid ? 'VALID' : 'INVALID'}`, 
      PDFLayout.MARGINS.LEFT, 
      currentY
    );
    currentY += 10;

    // Reset color
    this.doc.setTextColor('#000000');
    
    const summaryLines = [
      `Total Issues Found: ${validationResults.totalIssues}`,
      `Errors: ${validationResults.errorCount}`,
      `Warnings: ${validationResults.warningCount}`,
      `Last Validated: ${validationResults.lastValidated.toLocaleDateString()}`,
    ];

    for (const line of summaryLines) {
      this.doc.text(line, PDFLayout.MARGINS.LEFT, currentY);
      currentY += 8;
    }

    // Issues details (if any)
    if (validationResults.issues.length > 0) {
      currentY += 10;
      this.doc.setFont('helvetica', 'bold');
      this.doc.text('Issues Found:', PDFLayout.MARGINS.LEFT, currentY);
      currentY += 10;

      this.doc.setFont('helvetica', 'normal');
      for (const issue of validationResults.issues.slice(0, 20)) { // Limit to first 20 issues
        const issueColor = issue.type === 'error' ? '#e74c3c' : '#f39c12';
        this.doc.setTextColor(issueColor);
        this.doc.text(`• ${issue.type.toUpperCase()}: ${issue.message}`, PDFLayout.MARGINS.LEFT + 5, currentY);
        currentY += 6;

        // Check if we need a new page
        if (currentY > PDFLayout.PAGE.HEIGHT - PDFLayout.MARGINS.BOTTOM - 20) {
          this.doc.addPage();
          currentY = PDFLayout.MARGINS.TOP + 20;
        }
      }
      
      // Reset color
      this.doc.setTextColor('#000000');

      if (validationResults.issues.length > 20) {
        currentY += 5;
        this.doc.text(
          `... and ${validationResults.issues.length - 20} more issues`,
          PDFLayout.MARGINS.LEFT + 5,
          currentY
        );
      }
    }
  }

  private async addWorkloadSection(
    workloadAnalysis: NonNullable<ExportMatrixData['workloadAnalysis']>,
    config: PDFExportConfig
  ): Promise<void> {
    this.doc.addPage();
    
    let currentY = PDFLayout.MARGINS.TOP + 20;
    
    // Section title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(18);
    this.doc.text('Stakeholder Workload Analysis', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 20;

    // Table headers
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    
    const headers = ['Stakeholder', 'Total', 'R', 'A', 'C', 'I', 'Score', 'Status'];
    const colWidths = [60, 20, 15, 15, 15, 15, 25, 30];
    let currentX = PDFLayout.MARGINS.LEFT;
    
    // Draw header background
    this.doc.setFillColor('#0693e3');
    this.doc.rect(currentX, currentY - 4, colWidths.reduce((a, b) => a + b, 0), 8, 'F');
    
    // Header text
    this.doc.setTextColor('#ffffff');
    for (let i = 0; i < headers.length; i++) {
      this.doc.text(headers[i] || '', currentX + 2, currentY);
      currentX += colWidths[i] || 0;
    }
    currentY += 10;

    // Reset styling for data rows
    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor('#000000');

    // Data rows
    for (let i = 0; i < workloadAnalysis.length; i++) {
      const stakeholder = workloadAnalysis[i];
      if (!stakeholder) continue;
      
      // Alternating row colors
      if (i % 2 === 1) {
        this.doc.setFillColor('#f5f5f5');
        this.doc.rect(PDFLayout.MARGINS.LEFT, currentY - 4, colWidths.reduce((a, b) => a + b, 0), 8, 'F');
      }

      currentX = PDFLayout.MARGINS.LEFT;
      const rowData = [
        stakeholder.stakeholderName.substring(0, 25), // Truncate long names
        stakeholder.totalTasks.toString(),
        stakeholder.responsibleTasks.toString(),
        stakeholder.accountableTasks.toString(),
        stakeholder.consultedTasks.toString(),
        stakeholder.informedTasks.toString(),
        stakeholder.workloadScore.toFixed(1),
        stakeholder.isOverallocated ? 'OVER' : 'OK',
      ];

      for (let j = 0; j < rowData.length; j++) {
        // Color code the status column
        if (j === 7) {
          this.doc.setTextColor(stakeholder.isOverallocated ? '#e74c3c' : '#27ae60');
        }
        
        this.doc.text(rowData[j] || '', currentX + 2, currentY);
        
        // Reset color
        if (j === 7) {
          this.doc.setTextColor('#000000');
        }
        
        currentX += colWidths[j] || 0;
      }
      
      currentY += 8;

      // Check if we need a new page
      if (currentY > PDFLayout.PAGE.HEIGHT - PDFLayout.MARGINS.BOTTOM - 20) {
        this.doc.addPage();
        currentY = PDFLayout.MARGINS.TOP + 20;
      }
    }
  }

  private async addSummarySection(
    data: ExportMatrixData,
    config: PDFExportConfig
  ): Promise<void> {
    this.doc.addPage();
    
    let currentY = PDFLayout.MARGINS.TOP + 20;
    
    // Section title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(18);
    this.doc.text('Executive Summary', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 20;

    // Key metrics
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(12);
    
    const metrics = [
      `Project: ${data.project.name}`,
      `Status: ${data.project.status.replace(/_/g, ' ').toUpperCase()}`,
      `Total Tasks: ${data.project.totalTasks}`,
      `Total Stakeholders: ${data.project.totalStakeholders}`,
      `Total Assignments: ${data.project.totalAssignments}`,
      `Completion: ${data.project.completionPercentage}%`,
    ];

    for (const metric of metrics) {
      this.doc.text(`• ${metric}`, PDFLayout.MARGINS.LEFT, currentY);
      currentY += 8;
    }

    currentY += 10;

    // RACI distribution
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.doc.text('RACI Role Distribution', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 10;

    const raciCounts = this.calculateRACIDistribution(data.assignments);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(12);

    Object.entries(raciCounts).forEach(([role, count]) => {
      const percentage = ((count / data.assignments.length) * 100).toFixed(1);
      this.doc.text(`• ${this.getRoleDescription(role as any)}: ${count} (${percentage}%)`, PDFLayout.MARGINS.LEFT, currentY);
      currentY += 8;
    });

    // Recommendations section
    currentY += 15;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.doc.text('Recommendations', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 10;

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(12);

    const recommendations = this.generateRecommendations(data);
    for (const recommendation of recommendations) {
      this.doc.text(`• ${recommendation}`, PDFLayout.MARGINS.LEFT, currentY);
      currentY += 8;
    }
  }

  private async addSignatureSection(config: PDFExportConfig): Promise<void> {
    this.doc.addPage();
    
    let currentY = PDFLayout.MARGINS.TOP + 40;
    
    // Section title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(18);
    this.doc.text('Approval & Signatures', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 30;

    // Signature blocks
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(12);

    const signatureBlocks = [
      'Project Manager',
      'Business Owner',
      'Technical Lead',
      'Quality Assurance',
    ];

    const blocksPerRow = 2;
    const blockWidth = (PDFLayout.CONTENT.WIDTH - 20) / blocksPerRow;
    const blockHeight = 50;

    for (let i = 0; i < signatureBlocks.length; i++) {
      const row = Math.floor(i / blocksPerRow);
      const col = i % blocksPerRow;
      
      const x = PDFLayout.MARGINS.LEFT + (col * blockWidth) + (col * 20);
      const y = currentY + (row * (blockHeight + 30));

      // Role title
      this.doc.setFont('helvetica', 'bold');
      this.doc.text(signatureBlocks[i] || '', x, y);

      // Signature line
      this.doc.setFont('helvetica', 'normal');
      this.doc.line(x, y + 20, x + blockWidth - 20, y + 20);
      this.doc.text('Signature', x, y + 30);

      // Date line
      this.doc.line(x, y + 40, x + blockWidth - 20, y + 40);
      this.doc.text('Date', x, y + 50);
    }
  }

  // ==========================================================================
  // Configuration and Setup Methods
  // ==========================================================================

  private setupDocumentProperties(): void {
    // Set document metadata
    this.doc.setProperties({
      title: 'RACI Matrix Report',
      subject: 'Professional RACI Matrix Analysis',
      author: 'RACI Matrix Pro',
      creator: 'SCEX RACI Matrix System',
      keywords: 'RACI, matrix, responsibility, accountability',
    });
  }

  private prepareExportOptions(options: Partial<PDFExportOptions>): PDFExportOptions {
    return {
      pdfConfig: options.pdfConfig ?? defaultPDFConfig,
      orientation: options.orientation ?? 'landscape',
      paperSize: options.paperSize ?? 'a4',
      quality: options.quality ?? 'standard',
      includeSignatures: options.includeSignatures ?? false,
      includeHeader: options.includeHeader ?? true,
      includeSummary: options.includeSummary ?? true,
      includeMatrix: options.includeMatrix ?? true,
      includeTaskDetails: options.includeTaskDetails ?? true,
      includeStakeholderDetails: options.includeStakeholderDetails ?? true,
      watermark: options.watermark,
      format: options.format,
    };
  }

  private configureDocument(options: PDFExportOptions): void {
    // Apply watermark if specified
    if (options.watermark) {
      this.applyWatermark(options.watermark);
    }
  }

  private applyWatermark(watermarkText: string): void {
    // This would be called on each page - simplified implementation
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(60);
    this.doc.setTextColor(200, 200, 200); // Light gray
    
    // Rotate and center the watermark
    const centerX = PDFLayout.PAGE.WIDTH / 2;
    const centerY = PDFLayout.PAGE.HEIGHT / 2;
    
    this.doc.text(watermarkText, centerX, centerY, {
      angle: 45,
      align: 'center',
    });
  }

  // ==========================================================================
  // Utility Methods
  // ==========================================================================

  private validateExportData(data: ExportMatrixData): boolean {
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
  }

  private calculateTotalSteps(data: ExportMatrixData, options: PDFExportOptions): void {
    let steps = 2; // Base steps: content generation + finalization
    
    if (options.pdfConfig?.includeTitle) steps++;
    // if (options.includeValidation && data.validationResults) steps++;
    // if (options.includeWorkload && data.workloadAnalysis) steps++;
    if (options.includeSummary) steps++;
    if (options.includeSignatures) steps++;
    if (options.pdfConfig?.legendConfig?.position === 'separate-page') steps++;
    
    this.totalSteps = steps;
  }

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

  private incrementStep(): void {
    this.currentStep++;
  }

  private getProgressPercentage(): number {
    return Math.floor((this.currentStep / this.totalSteps) * 90); // Reserve 10% for final processing
  }

  private async applyFinalFormatting(
    data: ExportMatrixData,
    options: PDFExportOptions
  ): Promise<void> {
    // Apply any final document-wide formatting
    // This could include things like page numbering adjustments, 
    // table of contents generation, etc.
    
    this.updateProgress('Applying final formatting...', 90);
  }

  private calculateRACIDistribution(assignments: ExportMatrixData['assignments']): Record<string, number> {
    const distribution: Record<string, number> = { R: 0, A: 0, C: 0, I: 0 };
    assignments.forEach(assignment => {
      distribution[assignment.role] = (distribution[assignment.role] || 0) + 1;
    });
    return distribution;
  }

  private getRoleDescription(role: 'R' | 'A' | 'C' | 'I'): string {
    const descriptions = {
      'R': 'Responsible',
      'A': 'Accountable', 
      'C': 'Consulted',
      'I': 'Informed',
    };
    return descriptions[role] || role;
  }

  private generateRecommendations(data: ExportMatrixData): string[] {
    const recommendations: string[] = [];
    
    // Analyze the data and generate intelligent recommendations
    const taskCount = data.tasks.length;
    const stakeholderCount = data.stakeholders.length;
    const assignmentCount = data.assignments.length;
    
    if (assignmentCount / taskCount < 2) {
      recommendations.push('Consider adding more role assignments per task to ensure clear responsibility');
    }
    
    if (stakeholderCount > taskCount) {
      recommendations.push('Review if all stakeholders are necessary or if some tasks can be consolidated');
    }
    
    recommendations.push('Regular review of RACI assignments is recommended as the project evolves');
    recommendations.push('Ensure all stakeholders understand their roles and responsibilities');
    
    return recommendations;
  }
}

// ============================================================================
// Export Factory Functions
// ============================================================================

/**
 * Create a new PDF exporter instance
 */
export const createPDFExporter = (
  exportId: string,
  progressCallback?: (progress: ExportProgress) => void
): PDFExporter => {
  return new PDFExporter(exportId, progressCallback);
};

/**
 * Quick export function for simple use cases
 */
export const exportToPDF = async (
  data: ExportMatrixData,
  options: Partial<PDFExportOptions> = {},
  exportId: string,
  progressCallback?: (progress: ExportProgress) => void
): Promise<Buffer> => {
  const exporter = createPDFExporter(exportId, progressCallback);
  return await exporter.exportMatrix(data, options);
};

/**
 * Generate safe filename for PDF export
 */
export const generatePDFFilename = (projectName: string, options: Partial<PDFExportOptions>): string => {
  const safeProjectName = projectName.replace(/[^a-zA-Z0-9]/g, '_');
  const timestamp = new Date().toISOString().split('T')[0];
  const customName = options.fileName || `RACI_${safeProjectName}_${timestamp}`;
  return `${customName}.pdf`;
};

/**
 * Estimate PDF file size
 */
export const estimatePDFFileSize = (data: ExportMatrixData, options: Partial<PDFExportOptions>): number => {
  // Rough estimation based on content
  const baseSize = 100000; // 100KB base PDF overhead
  const taskSize = data.tasks.length * 500; // ~500 bytes per task in PDF
  const stakeholderSize = data.stakeholders.length * 300; // ~300 bytes per stakeholder
  const assignmentSize = data.assignments.length * 200; // ~200 bytes per assignment
  
  let additionalSize = 0;
  // if (options.includeValidation) additionalSize += 50000; // Property doesn't exist
  // if (options.includeWorkload) additionalSize += 30000; // Property doesn't exist
  if (options.includeSummary) additionalSize += 20000;
  if (options.includeSignatures) additionalSize += 15000;
  
  return baseSize + taskSize + stakeholderSize + assignmentSize + additionalSize;
};

// ============================================================================
// Main Export
// ============================================================================

export { PDFExporter as default };