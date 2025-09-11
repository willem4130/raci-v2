/**
 * PDF Layout Templates for RACI Matrix Pro
 * 
 * Professional PDF layout system with reusable templates for title pages,
 * matrix tables, legends, and report sections with SCEX branding.
 */

import { jsPDF } from 'jspdf';
import {
  PDFLayout,
  PDFColors,
  PDFFonts,
  PDFElements,
  PDFTableStyles,
  applyTitleStyle,
  applySubtitleStyle,
  applyHeadingStyle,
  applyBodyStyle,
  applyCaptionStyle,
  setFillColor,
  setTextColor,
  setDrawColor,
  getTextWidth,
  wrapText,
  PDFExportConfig,
} from './pdf-styles';
import type { ExportMatrixData, ExportTask, ExportStakeholder } from '../../types/export';
import type { RACIRole } from '../../lib/types/raci';

// ============================================================================
// Template Interface Definitions
// ============================================================================

export interface PDFPageTemplate {
  render(doc: jsPDF, data: any, config: PDFExportConfig): Promise<void>;
  getPageCount(data: any, config: PDFExportConfig): number;
}

export interface TableDimensions {
  startX: number;
  startY: number;
  cellWidth: number;
  cellHeight: number;
  totalWidth: number;
  totalHeight: number;
  stakeholderColumns: number;
}

export interface PageBreakInfo {
  pageNumber: number;
  startRow: number;
  endRow: number;
  hasMorePages: boolean;
}

// ============================================================================
// Title Page Template
// ============================================================================

export class TitlePageTemplate implements PDFPageTemplate {
  async render(doc: jsPDF, data: ExportMatrixData, config: PDFExportConfig): Promise<void> {
    // Add title page
    this.addTitlePage(doc, data, config);
  }

  getPageCount(): number {
    return 1; // Title page is always 1 page
  }

  private addTitlePage(doc: jsPDF, data: ExportMatrixData, config: PDFExportConfig): void {
    let currentY = PDFElements.TITLE_PAGE.TITLE_Y;

    // SCEX Logo placeholder (would be replaced with actual logo)
    this.drawLogo(doc, PDFLayout.PAGE.WIDTH / 2, 40);

    // Main title
    applyTitleStyle(doc);
    const title = `RACI Matrix Report`;
    const titleWidth = getTextWidth(doc, title);
    doc.text(title, (PDFLayout.PAGE.WIDTH - titleWidth) / 2, currentY);

    currentY += 20;

    // Project subtitle
    applySubtitleStyle(doc);
    const subtitle = data.project.name;
    const subtitleWidth = getTextWidth(doc, subtitle);
    doc.text(subtitle, (PDFLayout.PAGE.WIDTH - subtitleWidth) / 2, currentY);

    currentY += 30;

    // Project information section
    applyHeadingStyle(doc);
    doc.text('Project Information', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 10;

    applyBodyStyle(doc);
    const projectInfo = [
      { label: 'Project Name:', value: data.project.name },
      { label: 'Description:', value: data.project.description || 'No description provided' },
      { label: 'Status:', value: data.project.status.replace(/_/g, ' ').toUpperCase() },
      { label: 'Start Date:', value: data.project.startDate ? data.project.startDate.toLocaleDateString() : 'Not specified' },
      { label: 'End Date:', value: data.project.endDate ? data.project.endDate.toLocaleDateString() : 'Not specified' },
      { label: 'Created:', value: data.project.createdAt.toLocaleDateString() },
      { label: 'Last Updated:', value: data.project.updatedAt.toLocaleDateString() },
    ];

    for (const info of projectInfo) {
      // Wrap long descriptions
      if (info.label === 'Description:' && info.value.length > 60) {
        const wrappedLines = wrapText(doc, info.value, PDFLayout.CONTENT.WIDTH - 60);
        doc.text(info.label, PDFLayout.MARGINS.LEFT, currentY);
        currentY += 6;
        for (const line of wrappedLines) {
          doc.text(line, PDFLayout.MARGINS.LEFT + 10, currentY);
          currentY += 6;
        }
      } else {
        doc.text(`${info.label} ${info.value}`, PDFLayout.MARGINS.LEFT, currentY);
        currentY += PDFElements.TITLE_PAGE.LINE_SPACING;
      }
    }

    currentY += 15;

    // Statistics section
    applyHeadingStyle(doc);
    doc.text('Matrix Statistics', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 10;

    applyBodyStyle(doc);
    const stats = [
      { label: 'Total Tasks:', value: data.project.totalTasks.toString() },
      { label: 'Total Stakeholders:', value: data.project.totalStakeholders.toString() },
      { label: 'Total Assignments:', value: data.project.totalAssignments.toString() },
      { label: 'Completion:', value: `${data.project.completionPercentage}%` },
    ];

    const leftColumnX = PDFLayout.MARGINS.LEFT;
    const rightColumnX = PDFLayout.PAGE.WIDTH / 2;

    for (let i = 0; i < stats.length; i++) {
      const stat = stats[i];
      if (!stat) continue;
      
      const x = i % 2 === 0 ? leftColumnX : rightColumnX;
      if (i % 2 === 0 && i > 0) currentY += PDFElements.TITLE_PAGE.LINE_SPACING;
      
      doc.text(`${stat.label} ${stat.value}`, x, currentY);
    }

    // Generation timestamp
    currentY = PDFLayout.PAGE.HEIGHT - PDFLayout.MARGINS.BOTTOM - 20;
    applyCaptionStyle(doc);
    const timestamp = `Generated on ${new Date().toLocaleString()}`;
    const timestampWidth = getTextWidth(doc, timestamp);
    doc.text(timestamp, (PDFLayout.PAGE.WIDTH - timestampWidth) / 2, currentY);

    // Footer branding
    currentY += 10;
    const brandText = 'Powered by RACI Matrix Pro | SCEX';
    const brandWidth = getTextWidth(doc, brandText);
    doc.text(brandText, (PDFLayout.PAGE.WIDTH - brandWidth) / 2, currentY);
  }

  private drawLogo(doc: jsPDF, x: number, y: number): void {
    // SCEX logo placeholder - in production, this would load an actual image
    setFillColor(doc, PDFColors.CYAN);
    doc.circle(x - 15, y, 8, 'F');
    
    setFillColor(doc, PDFColors.PURPLE);
    doc.circle(x + 15, y, 8, 'F');
    
    // SCEX text
    applyHeadingStyle(doc);
    setTextColor(doc, PDFColors.CYAN);
    const logoText = 'SCEX';
    const logoWidth = getTextWidth(doc, logoText);
    doc.text(logoText, x - logoWidth / 2, y + 2);
  }
}

// ============================================================================
// RACI Matrix Table Template
// ============================================================================

export class MatrixTableTemplate implements PDFPageTemplate {
  private tasks: ExportTask[] = [];
  private stakeholders: ExportStakeholder[] = [];
  private assignments: any[] = [];

  async render(doc: jsPDF, data: ExportMatrixData, config: PDFExportConfig): Promise<void> {
    this.tasks = data.tasks;
    this.stakeholders = data.stakeholders;
    this.assignments = data.assignments;

    const pageBreaks = this.calculatePageBreaks(data, config);
    
    for (const pageBreak of pageBreaks) {
      if (pageBreak.pageNumber > 1) {
        doc.addPage();
      }
      
      this.renderMatrixPage(doc, data, config, pageBreak);
      this.addPageElements(doc, config, pageBreak.pageNumber, pageBreaks.length);
    }
  }

  getPageCount(data: ExportMatrixData, config: PDFExportConfig): number {
    return this.calculatePageBreaks(data, config).length;
  }

  private calculatePageBreaks(data: ExportMatrixData, config: PDFExportConfig): PageBreakInfo[] {
    const maxRowsPerPage = config.tableConfig.maxRowsPerPage;
    const totalTasks = data.tasks.length;
    const pageBreaks: PageBreakInfo[] = [];

    for (let i = 0; i < totalTasks; i += maxRowsPerPage) {
      const startRow = i;
      const endRow = Math.min(i + maxRowsPerPage - 1, totalTasks - 1);
      const pageNumber = Math.floor(i / maxRowsPerPage) + 1;
      
      pageBreaks.push({
        pageNumber,
        startRow,
        endRow,
        hasMorePages: endRow < totalTasks - 1,
      });
    }

    return pageBreaks;
  }

  private renderMatrixPage(
    doc: jsPDF, 
    data: ExportMatrixData, 
    config: PDFExportConfig, 
    pageBreak: PageBreakInfo
  ): void {
    const dimensions = this.calculateTableDimensions(data, config);
    let currentY = PDFLayout.MARGINS.TOP + (config.pageOptions.showHeader ? 25 : 10);

    // Page title (only on first page)
    if (pageBreak.pageNumber === 1 && config.includeTitle) {
      applyHeadingStyle(doc);
      doc.text(`RACI Matrix - ${data.project.name}`, PDFLayout.MARGINS.LEFT, currentY);
      currentY += 15;
    }

    // Table headers
    if (config.tableConfig.includeHeaders) {
      this.renderTableHeaders(doc, dimensions, currentY, data.stakeholders);
      currentY += dimensions.cellHeight;
    }

    // Table rows for this page
    const pageRows = this.tasks.slice(pageBreak.startRow, pageBreak.endRow + 1);
    for (let i = 0; i < pageRows.length; i++) {
      const task = pageRows[i];
      if (!task) continue;
      
      const actualRowIndex = pageBreak.startRow + i;
      
      this.renderTableRow(
        doc,
        task,
        data.stakeholders,
        data.assignments,
        dimensions,
        currentY,
        actualRowIndex,
        config
      );
      currentY += dimensions.cellHeight;
    }

    // Legend (if configured for bottom and last page, or separate page)
    if (config.legendConfig.position === 'bottom' && !pageBreak.hasMorePages) {
      currentY += 10;
      this.renderLegend(doc, config, PDFLayout.MARGINS.LEFT, currentY);
    }
  }

  private calculateTableDimensions(data: ExportMatrixData, config: PDFExportConfig): TableDimensions {
    const availableWidth = PDFLayout.CONTENT.WIDTH;
    const stakeholderCount = data.stakeholders.length;
    
    // Fixed widths for task info columns
    const taskInfoWidth = PDFTableStyles.CELL.TASK_WIDTH;
    const categoryWidth = 25;
    const priorityWidth = 20;
    const statusWidth = 25;
    
    const fixedColumnsWidth = taskInfoWidth + categoryWidth + priorityWidth + statusWidth;
    const availableForStakeholders = availableWidth - fixedColumnsWidth;
    const stakeholderCellWidth = Math.min(
      PDFTableStyles.CELL.STAKEHOLDER_WIDTH,
      availableForStakeholders / stakeholderCount
    );

    return {
      startX: PDFLayout.MARGINS.LEFT,
      startY: 0, // Will be set when rendering
      cellWidth: stakeholderCellWidth,
      cellHeight: config.tableConfig.compactMode ? 6 : PDFTableStyles.CELL.MIN_HEIGHT,
      totalWidth: fixedColumnsWidth + (stakeholderCellWidth * stakeholderCount),
      totalHeight: 0, // Calculated based on rows
      stakeholderColumns: stakeholderCount,
    };
  }

  private renderTableHeaders(
    doc: jsPDF,
    dimensions: TableDimensions,
    y: number,
    stakeholders: ExportStakeholder[]
  ): void {
    let currentX = dimensions.startX;

    // Header styling
    doc.setFont(PDFFonts.FAMILY, PDFTableStyles.HEADER.FONT_WEIGHT);
    doc.setFontSize(PDFTableStyles.HEADER.FONT_SIZE);
    setTextColor(doc, PDFTableStyles.HEADER.TEXT_COLOR);
    setFillColor(doc, PDFTableStyles.HEADER.BACKGROUND);

    // Task info headers
    const headers = [
      { text: 'Task', width: 60 },
      { text: 'Category', width: 25 },
      { text: 'Priority', width: 20 },
      { text: 'Status', width: 25 },
    ];

    for (const header of headers) {
      // Fill background
      doc.rect(currentX, y, header.width, dimensions.cellHeight, 'F');
      
      // Add border
      setDrawColor(doc, PDFTableStyles.BORDERS.COLOR);
      doc.rect(currentX, y, header.width, dimensions.cellHeight, 'S');
      
      // Add text (centered)
      const textWidth = getTextWidth(doc, header.text);
      const textX = currentX + (header.width - textWidth) / 2;
      const textY = y + dimensions.cellHeight / 2 + 2;
      doc.text(header.text, textX, textY);
      
      currentX += header.width;
    }

    // Stakeholder headers
    for (const stakeholder of stakeholders) {
      // Fill background
      doc.rect(currentX, y, dimensions.cellWidth, dimensions.cellHeight, 'F');
      
      // Add border
      doc.rect(currentX, y, dimensions.cellWidth, dimensions.cellHeight, 'S');
      
      // Add text (rotated for better fit if needed)
      const text = stakeholder.name;
      const maxTextWidth = dimensions.cellWidth - 4;
      let displayText = text;
      
      // Truncate if too long
      while (getTextWidth(doc, displayText) > maxTextWidth && displayText.length > 3) {
        displayText = displayText.slice(0, -4) + '...';
      }
      
      const textWidth = getTextWidth(doc, displayText);
      const textX = currentX + (dimensions.cellWidth - textWidth) / 2;
      const textY = y + dimensions.cellHeight / 2 + 2;
      doc.text(displayText, textX, textY);
      
      currentX += dimensions.cellWidth;
    }
  }

  private renderTableRow(
    doc: jsPDF,
    task: ExportTask,
    stakeholders: ExportStakeholder[],
    assignments: any[],
    dimensions: TableDimensions,
    y: number,
    rowIndex: number,
    config: PDFExportConfig
  ): void {
    let currentX = dimensions.startX;

    // Row background (alternating colors if enabled)
    if (config.tableConfig.alternateRowColors && rowIndex % 2 === 1) {
      setFillColor(doc, PDFTableStyles.ROWS.ODD_BACKGROUND);
      doc.rect(currentX, y, dimensions.totalWidth, dimensions.cellHeight, 'F');
    }

    // Row styling
    doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
    doc.setFontSize(PDFTableStyles.ROWS.FONT_SIZE);
    setTextColor(doc, PDFTableStyles.ROWS.TEXT_COLOR);

    // Task info columns
    const taskInfo = [
      { text: task.name, width: 60 },
      { text: task.category || 'N/A', width: 25 },
      { text: task.priority.toUpperCase(), width: 20 },
      { text: task.status.replace(/_/g, ' ').toUpperCase(), width: 25 },
    ];

    for (const info of taskInfo) {
      // Add border
      if (config.tableConfig.showBorders) {
        setDrawColor(doc, PDFTableStyles.BORDERS.COLOR);
        doc.rect(currentX, y, info.width, dimensions.cellHeight, 'S');
      }
      
      // Add text with truncation if needed
      let displayText = info.text;
      const maxWidth = info.width - 4;
      
      while (getTextWidth(doc, displayText) > maxWidth && displayText.length > 3) {
        displayText = displayText.slice(0, -4) + '...';
      }
      
      const textY = y + dimensions.cellHeight / 2 + 2;
      doc.text(displayText, currentX + 2, textY);
      
      currentX += info.width;
    }

    // RACI assignment columns
    for (const stakeholder of stakeholders) {
      const assignment = assignments.find(a => 
        a.taskId === task.id && a.stakeholderId === stakeholder.id
      );
      
      // Add border
      if (config.tableConfig.showBorders) {
        setDrawColor(doc, PDFTableStyles.BORDERS.COLOR);
        doc.rect(currentX, y, dimensions.cellWidth, dimensions.cellHeight, 'S');
      }
      
      if (assignment) {
        // RACI cell with colored background
        setFillColor(doc, PDFColors.RACI[assignment.role as RACIRole]);
        doc.rect(currentX + 1, y + 1, dimensions.cellWidth - 2, dimensions.cellHeight - 2, 'F');
        
        // RACI text
        doc.setFont(PDFFonts.FAMILY, PDFTableStyles.RACI_CELLS.FONT_WEIGHT);
        doc.setFontSize(PDFTableStyles.RACI_CELLS.FONT_SIZE);
        setTextColor(doc, PDFTableStyles.RACI_CELLS.TEXT_COLOR);
        
        const roleText = assignment.role;
        const textWidth = getTextWidth(doc, roleText);
        const textX = currentX + (dimensions.cellWidth - textWidth) / 2;
        const textY = y + dimensions.cellHeight / 2 + 3;
        doc.text(roleText, textX, textY);
        
        // Reset text color
        setTextColor(doc, PDFTableStyles.ROWS.TEXT_COLOR);
        doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
        doc.setFontSize(PDFTableStyles.ROWS.FONT_SIZE);
      }
      
      currentX += dimensions.cellWidth;
    }
  }

  private addPageElements(doc: jsPDF, config: PDFExportConfig, pageNumber: number, totalPages: number): void {
    // Header
    if (config.pageOptions.showHeader) {
      applyCaptionStyle(doc);
      const headerY = PDFLayout.MARGINS.TOP - 5;
      
      if (config.pageOptions.headerText) {
        doc.text(config.pageOptions.headerText, PDFLayout.MARGINS.LEFT, headerY);
      }
      
      // Header line
      setDrawColor(doc, PDFColors.MEDIUM_GRAY);
      doc.line(
        PDFLayout.MARGINS.LEFT,
        PDFLayout.MARGINS.TOP - 2,
        PDFLayout.PAGE.WIDTH - PDFLayout.MARGINS.RIGHT,
        PDFLayout.MARGINS.TOP - 2
      );
    }

    // Footer
    if (config.pageOptions.showFooter) {
      applyCaptionStyle(doc);
      const footerY = PDFElements.FOOTER.Y_POSITION;
      
      // Footer line
      setDrawColor(doc, PDFColors.MEDIUM_GRAY);
      doc.line(
        PDFLayout.MARGINS.LEFT,
        footerY - 5,
        PDFLayout.PAGE.WIDTH - PDFLayout.MARGINS.RIGHT,
        footerY - 5
      );
      
      if (config.pageOptions.footerText) {
        doc.text(config.pageOptions.footerText, PDFLayout.MARGINS.LEFT, footerY);
      }
      
      if (config.pageOptions.showPageNumbers) {
        const pageText = `Page ${pageNumber} of ${totalPages}`;
        const pageTextWidth = getTextWidth(doc, pageText);
        doc.text(pageText, PDFLayout.PAGE.WIDTH - PDFLayout.MARGINS.RIGHT - pageTextWidth, footerY);
      }
    }
  }

  private renderLegend(doc: jsPDF, config: PDFExportConfig, x: number, y: number): void {
    let currentY = y;

    if (config.legendConfig.includeRACILegend) {
      applyHeadingStyle(doc);
      doc.text('RACI Legend', x, currentY);
      currentY += 10;

      applyBodyStyle(doc);
      const raciRoles = [
        { role: 'R', name: 'Responsible', description: 'Person who performs the work to complete the task', color: PDFColors.RACI.R },
        { role: 'A', name: 'Accountable', description: 'Person who is ultimately answerable for completion', color: PDFColors.RACI.A },
        { role: 'C', name: 'Consulted', description: 'Person who provides input and expertise', color: PDFColors.RACI.C },
        { role: 'I', name: 'Informed', description: 'Person who needs to be kept informed', color: PDFColors.RACI.I },
      ];

      for (const roleInfo of raciRoles) {
        // Color box
        setFillColor(doc, roleInfo.color);
        doc.rect(x, currentY - 3, PDFElements.LEGEND.BOX_SIZE, PDFElements.LEGEND.BOX_SIZE, 'F');
        
        // Role text
        doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.BOLD);
        doc.text(roleInfo.role, x + 6, currentY);
        
        // Description
        doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
        doc.text(`${roleInfo.name}: ${roleInfo.description}`, x + 12, currentY);
        
        currentY += 8;
      }
    }
  }
}

// ============================================================================
// Legend Page Template
// ============================================================================

export class LegendPageTemplate implements PDFPageTemplate {
  async render(doc: jsPDF, data: ExportMatrixData, config: PDFExportConfig): Promise<void> {
    doc.addPage();
    
    let currentY = PDFLayout.MARGINS.TOP + 20;
    
    applyTitleStyle(doc);
    doc.text('RACI Matrix Legend & Guide', PDFLayout.MARGINS.LEFT, currentY);
    currentY += 20;

    // RACI roles explanation
    this.renderRACIExplanation(doc, PDFLayout.MARGINS.LEFT, currentY);
  }

  getPageCount(): number {
    return 1;
  }

  private renderRACIExplanation(doc: jsPDF, x: number, y: number): void {
    let currentY = y;

    applyHeadingStyle(doc);
    doc.text('RACI Roles Explained', x, currentY);
    currentY += 15;

    const roles = [
      {
        role: 'R',
        name: 'Responsible',
        color: PDFColors.RACI.R,
        description: 'The person who performs the work to complete the task. This is the person who actually does the job.',
        guidelines: [
          'Should have the skills and knowledge to complete the task',
          'May be multiple people for complex tasks',
          'Must coordinate with Accountable person',
          'Reports progress and issues to Accountable',
        ],
      },
      {
        role: 'A',
        name: 'Accountable',
        color: PDFColors.RACI.A,
        description: 'The person who is ultimately answerable for the correct completion of the task. Only one person should be Accountable per task.',
        guidelines: [
          'Has decision-making authority',
          'Ensures quality and timely completion',
          'Only one person per task (avoid confusion)',
          'Signs off on completed work',
        ],
      },
      {
        role: 'C',
        name: 'Consulted',
        color: PDFColors.RACI.C,
        description: 'People who provide input and expertise before decisions are made. Two-way communication.',
        guidelines: [
          'Subject matter experts',
          'Provide feedback and recommendations',
          'Must be consulted before decisions',
          'Two-way communication required',
        ],
      },
      {
        role: 'I',
        name: 'Informed',
        color: PDFColors.RACI.I,
        description: 'People who need to be kept informed of progress and decisions. One-way communication.',
        guidelines: [
          'Need to know outcomes and decisions',
          'One-way communication (receive updates)',
          'May include stakeholders affected by outcomes',
          'Informed after decisions are made',
        ],
      },
    ];

    for (const roleInfo of roles) {
      // Role header with color box
      setFillColor(doc, roleInfo.color);
      doc.rect(x, currentY - 4, 8, 8, 'F');
      
      applyHeadingStyle(doc);
      setTextColor(doc, roleInfo.color);
      doc.text(`${roleInfo.role} - ${roleInfo.name}`, x + 12, currentY);
      currentY += 10;

      // Description
      applyBodyStyle(doc);
      const wrappedDescription = wrapText(doc, roleInfo.description, PDFLayout.CONTENT.WIDTH - 20);
      for (const line of wrappedDescription) {
        doc.text(line, x + 12, currentY);
        currentY += 6;
      }

      currentY += 5;

      // Guidelines
      doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.BOLD);
      doc.text('Best Practices:', x + 12, currentY);
      currentY += 8;

      doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
      for (const guideline of roleInfo.guidelines) {
        doc.text(`• ${guideline}`, x + 16, currentY);
        currentY += 6;
      }

      currentY += 10;
    }
  }
}

// ============================================================================
// Template Factory
// ============================================================================

export class PDFTemplateFactory {
  static createTitlePage(): TitlePageTemplate {
    return new TitlePageTemplate();
  }

  static createMatrixTable(): MatrixTableTemplate {
    return new MatrixTableTemplate();
  }

  static createLegendPage(): LegendPageTemplate {
    return new LegendPageTemplate();
  }

  static getAllTemplates(): {
    titlePage: TitlePageTemplate;
    matrixTable: MatrixTableTemplate;
    legendPage: LegendPageTemplate;
  } {
    return {
      titlePage: this.createTitlePage(),
      matrixTable: this.createMatrixTable(),
      legendPage: this.createLegendPage(),
    };
  }
}

// Note: Template classes are already exported inline above