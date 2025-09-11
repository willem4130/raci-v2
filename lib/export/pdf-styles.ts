/**
 * PDF Styling Constants for RACI Matrix Pro
 * 
 * Professional PDF styling system with SCEX brand colors, typography,
 * and layout configurations for presentation-ready RACI reports.
 */

import { jsPDF } from 'jspdf';

// ============================================================================
// SCEX Brand Colors for PDF
// ============================================================================

export const PDFColors = {
  // SCEX Primary Colors
  CYAN: '#0693e3',
  PURPLE: '#9b51e0',
  
  // SCEX Supporting Colors
  LIGHT_CYAN: '#b3e5fc',
  LIGHT_PURPLE: '#e1bee7',
  
  // RACI Role Colors (Professional palette)
  RACI: {
    R: '#e74c3c', // Red for Responsible
    A: '#2ecc71', // Green for Accountable
    C: '#f39c12', // Orange for Consulted
    I: '#3498db', // Blue for Informed
  },
  
  // Neutral Colors
  WHITE: '#ffffff',
  LIGHT_GRAY: '#f5f5f5',
  MEDIUM_GRAY: '#cccccc',
  DARK_GRAY: '#666666',
  BLACK: '#000000',
  
  // Status Colors
  SUCCESS: '#27ae60',
  WARNING: '#f39c12',
  ERROR: '#e74c3c',
  INFO: '#3498db',
} as const;

// ============================================================================
// Typography Settings
// ============================================================================

export const PDFFonts = {
  // Font sizes (in points)
  SIZES: {
    TITLE: 24,
    SUBTITLE: 18,
    HEADING: 14,
    SUBHEADING: 12,
    BODY: 10,
    CAPTION: 8,
    SMALL: 7,
  },
  
  // Font weights (simulated with bold/normal)
  WEIGHTS: {
    NORMAL: 'normal' as const,
    BOLD: 'bold' as const,
  },
  
  // Default font family (jsPDF default)
  FAMILY: 'helvetica' as const,
} as const;

// ============================================================================
// Layout Constants
// ============================================================================

export const PDFLayout = {
  // Page dimensions (A4 landscape in mm)
  PAGE: {
    WIDTH: 297,
    HEIGHT: 210,
    ORIENTATION: 'landscape' as const,
  },
  
  // Margins (in mm)
  MARGINS: {
    TOP: 20,
    BOTTOM: 20,
    LEFT: 20,
    RIGHT: 20,
  },
  
  // Content area dimensions
  CONTENT: {
    WIDTH: 297 - 40, // PAGE.WIDTH - LEFT - RIGHT margins
    HEIGHT: 210 - 40, // PAGE.HEIGHT - TOP - BOTTOM margins
  },
  
  // Line heights (multipliers)
  LINE_HEIGHTS: {
    TITLE: 1.2,
    HEADING: 1.3,
    BODY: 1.4,
    TIGHT: 1.1,
  },
  
  // Spacing (in mm)
  SPACING: {
    SMALL: 2,
    MEDIUM: 5,
    LARGE: 10,
    XLARGE: 15,
  },
} as const;

// ============================================================================
// Table Styling
// ============================================================================

export const PDFTableStyles = {
  // Cell dimensions (in mm)
  CELL: {
    MIN_HEIGHT: 8,
    PADDING: 2,
    RACI_WIDTH: 15,
    TASK_WIDTH: 60,
    STAKEHOLDER_WIDTH: 25,
  },
  
  // Border settings
  BORDERS: {
    WIDTH: 0.5,
    COLOR: PDFColors.MEDIUM_GRAY,
    STYLE: 'solid' as const,
  },
  
  // Header styling
  HEADER: {
    BACKGROUND: PDFColors.CYAN,
    TEXT_COLOR: PDFColors.WHITE,
    FONT_SIZE: PDFFonts.SIZES.SUBHEADING,
    FONT_WEIGHT: PDFFonts.WEIGHTS.BOLD,
  },
  
  // Row styling
  ROWS: {
    EVEN_BACKGROUND: PDFColors.WHITE,
    ODD_BACKGROUND: PDFColors.LIGHT_GRAY,
    TEXT_COLOR: PDFColors.BLACK,
    FONT_SIZE: PDFFonts.SIZES.BODY,
  },
  
  // RACI cell specific styling
  RACI_CELLS: {
    FONT_SIZE: PDFFonts.SIZES.HEADING,
    FONT_WEIGHT: PDFFonts.WEIGHTS.BOLD,
    TEXT_COLOR: PDFColors.WHITE,
  },
} as const;

// ============================================================================
// Page Elements
// ============================================================================

export const PDFElements = {
  // Title page elements
  TITLE_PAGE: {
    LOGO_SIZE: 30,
    TITLE_Y: 60,
    SUBTITLE_Y: 80,
    INFO_START_Y: 100,
    LINE_SPACING: 8,
  },
  
  // Header and footer
  HEADER: {
    HEIGHT: 15,
    BORDER_WIDTH: 1,
    FONT_SIZE: PDFFonts.SIZES.CAPTION,
  },
  
  FOOTER: {
    HEIGHT: 10,
    Y_POSITION: PDFLayout.PAGE.HEIGHT - PDFLayout.MARGINS.BOTTOM + 5,
    FONT_SIZE: PDFFonts.SIZES.CAPTION,
    TEXT_COLOR: PDFColors.DARK_GRAY,
  },
  
  // Legend
  LEGEND: {
    BOX_SIZE: 4,
    SPACING: 15,
    TEXT_OFFSET: 2,
    FONT_SIZE: PDFFonts.SIZES.BODY,
  },
} as const;

// ============================================================================
// Color Utility Functions
// ============================================================================

/**
 * Convert hex color to RGB values for jsPDF
 */
export const hexToRGB = (hex: string): [number, number, number] => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return [
    parseInt(result[1] || '0', 16),
    parseInt(result[2] || '0', 16),
    parseInt(result[3] || '0', 16),
  ];
};

/**
 * Apply color to jsPDF instance
 */
export const setFillColor = (doc: jsPDF, color: string): void => {
  const [r, g, b] = hexToRGB(color);
  doc.setFillColor(r, g, b);
};

/**
 * Apply text color to jsPDF instance
 */
export const setTextColor = (doc: jsPDF, color: string): void => {
  const [r, g, b] = hexToRGB(color);
  doc.setTextColor(r, g, b);
};

/**
 * Apply draw color to jsPDF instance
 */
export const setDrawColor = (doc: jsPDF, color: string): void => {
  const [r, g, b] = hexToRGB(color);
  doc.setDrawColor(r, g, b);
};

// ============================================================================
// Style Application Functions
// ============================================================================

/**
 * Apply title styling to jsPDF instance
 */
export const applyTitleStyle = (doc: jsPDF): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.BOLD);
  doc.setFontSize(PDFFonts.SIZES.TITLE);
  setTextColor(doc, PDFColors.CYAN);
};

/**
 * Apply subtitle styling to jsPDF instance
 */
export const applySubtitleStyle = (doc: jsPDF): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
  doc.setFontSize(PDFFonts.SIZES.SUBTITLE);
  setTextColor(doc, PDFColors.PURPLE);
};

/**
 * Apply heading styling to jsPDF instance
 */
export const applyHeadingStyle = (doc: jsPDF): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.BOLD);
  doc.setFontSize(PDFFonts.SIZES.HEADING);
  setTextColor(doc, PDFColors.BLACK);
};

/**
 * Apply body text styling to jsPDF instance
 */
export const applyBodyStyle = (doc: jsPDF): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
  doc.setFontSize(PDFFonts.SIZES.BODY);
  setTextColor(doc, PDFColors.BLACK);
};

/**
 * Apply caption styling to jsPDF instance
 */
export const applyCaptionStyle = (doc: jsPDF): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.NORMAL);
  doc.setFontSize(PDFFonts.SIZES.CAPTION);
  setTextColor(doc, PDFColors.DARK_GRAY);
};

/**
 * Apply RACI cell styling based on role
 */
export const applyRACIStyle = (doc: jsPDF, role: 'R' | 'A' | 'C' | 'I'): void => {
  doc.setFont(PDFFonts.FAMILY, PDFFonts.WEIGHTS.BOLD);
  doc.setFontSize(PDFTableStyles.RACI_CELLS.FONT_SIZE);
  setTextColor(doc, PDFTableStyles.RACI_CELLS.TEXT_COLOR);
  setFillColor(doc, PDFColors.RACI[role]);
};

// ============================================================================
// Layout Helper Functions
// ============================================================================

/**
 * Calculate available content width
 */
export const getContentWidth = (): number => {
  return PDFLayout.CONTENT.WIDTH;
};

/**
 * Calculate available content height
 */
export const getContentHeight = (): number => {
  return PDFLayout.CONTENT.HEIGHT;
};

/**
 * Get X position for centered text
 */
export const getCenterX = (textWidth: number): number => {
  return (PDFLayout.PAGE.WIDTH - textWidth) / 2;
};

/**
 * Calculate text width for given font settings
 */
export const getTextWidth = (doc: jsPDF, text: string): number => {
  return doc.getTextWidth(text);
};

/**
 * Word wrap text to fit within specified width
 */
export const wrapText = (
  doc: jsPDF,
  text: string,
  maxWidth: number
): string[] => {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const testWidth = doc.getTextWidth(testLine);

    if (testWidth <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        // Word is too long, force break
        lines.push(word);
      }
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
};

// ============================================================================
// Export Types for PDF Configuration
// ============================================================================

export interface PDFPageOptions {
  showHeader: boolean;
  showFooter: boolean;
  showPageNumbers: boolean;
  headerText?: string;
  footerText?: string;
}

export interface PDFTableConfig {
  includeHeaders: boolean;
  alternateRowColors: boolean;
  showBorders: boolean;
  compactMode: boolean;
  maxRowsPerPage: number;
}

export interface PDFLegendConfig {
  includeRACILegend: boolean;
  includeStatusLegend: boolean;
  includePriorityLegend: boolean;
  position: 'top' | 'bottom' | 'separate-page';
}

export interface PDFExportConfig {
  pageOptions: PDFPageOptions;
  tableConfig: PDFTableConfig;
  legendConfig: PDFLegendConfig;
  includeTitle: boolean;
  includeSummary: boolean;
  includeSignatures: boolean;
}

// ============================================================================
// Default Configurations
// ============================================================================

export const defaultPDFConfig: PDFExportConfig = {
  pageOptions: {
    showHeader: true,
    showFooter: true,
    showPageNumbers: true,
    headerText: 'RACI Matrix Report',
    footerText: 'Generated by RACI Matrix Pro | SCEX',
  },
  tableConfig: {
    includeHeaders: true,
    alternateRowColors: true,
    showBorders: true,
    compactMode: false,
    maxRowsPerPage: 15,
  },
  legendConfig: {
    includeRACILegend: true,
    includeStatusLegend: true,
    includePriorityLegend: true,
    position: 'bottom',
  },
  includeTitle: true,
  includeSummary: true,
  includeSignatures: false,
};

// ============================================================================
// Export
// ============================================================================

export type PDFColorKey = keyof typeof PDFColors;
export type RACIColor = keyof typeof PDFColors.RACI;

// Export PDFExportOptions interface
export interface PDFExportOptions {
  pdfConfig: PDFExportConfig;
  orientation: 'portrait' | 'landscape';
  paperSize: 'a4' | 'letter' | 'legal';
  quality: 'draft' | 'standard' | 'high';
  includeSignatures: boolean;
  watermark?: string;
}