/**
 * Excel Styles and Formatting Configuration
 * 
 * Comprehensive styling system for Excel exports with SCEX brand colors,
 * RACI role color coding, and professional formatting standards.
 */

import { 
  ExcelCellStyle, 
  ExcelStylesConfig, 
  SCEXColors, 
  RACIColors,
  ExcelFont,
  ExcelAlignment 
} from '../../types/export';

// ============================================================================
// Base Font Configurations
// ============================================================================

/** Standard font configuration */
const baseFont: ExcelFont = {
  name: 'Segoe UI',
  size: 10,
  bold: false,
  italic: false,
  color: SCEXColors.DARK_GRAY,
};

/** Header font configuration */
const headerFont: ExcelFont = {
  ...baseFont,
  size: 12,
  bold: true,
  color: SCEXColors.WHITE,
};

/** Subheader font configuration */
const subHeaderFont: ExcelFont = {
  ...baseFont,
  size: 11,
  bold: true,
  color: SCEXColors.DARK_GRAY,
};

/** Title font configuration */
const titleFont: ExcelFont = {
  ...baseFont,
  size: 14,
  bold: true,
  color: SCEXColors.DARK_GRAY,
};

// ============================================================================
// Base Alignment Configurations
// ============================================================================

/** Center alignment */
const centerAlignment: ExcelAlignment = {
  horizontal: 'center',
  vertical: 'middle',
  wrapText: true,
};

/** Left alignment */
const leftAlignment: ExcelAlignment = {
  horizontal: 'left',
  vertical: 'middle',
  wrapText: true,
};

/** Right alignment */
const rightAlignment: ExcelAlignment = {
  horizontal: 'right',
  vertical: 'middle',
  wrapText: false,
};

// ============================================================================
// Border Configurations
// ============================================================================

/** Standard border style */
const standardBorder = {
  top: { style: 'thin', color: SCEXColors.DARK_GRAY },
  left: { style: 'thin', color: SCEXColors.DARK_GRAY },
  bottom: { style: 'thin', color: SCEXColors.DARK_GRAY },
  right: { style: 'thin', color: SCEXColors.DARK_GRAY },
};

/** Thick border style for headers */
const thickBorder = {
  top: { style: 'thick', color: SCEXColors.DARK_GRAY },
  left: { style: 'thick', color: SCEXColors.DARK_GRAY },
  bottom: { style: 'thick', color: SCEXColors.DARK_GRAY },
  right: { style: 'thick', color: SCEXColors.DARK_GRAY },
};

/** No border style */
const noBorder = {};

// ============================================================================
// Fill/Background Configurations
// ============================================================================

/** SCEX Cyan header fill */
const cyanHeaderFill = {
  type: 'pattern' as const,
  pattern: 'solid',
  fgColor: { argb: SCEXColors.CYAN.replace('#', 'FF') },
};

/** SCEX Purple header fill */
const purpleHeaderFill = {
  type: 'pattern' as const,
  pattern: 'solid',
  fgColor: { argb: SCEXColors.PURPLE.replace('#', 'FF') },
};

/** Light gray fill for alternate rows */
const lightGrayFill = {
  type: 'pattern' as const,
  pattern: 'solid',
  fgColor: { argb: SCEXColors.LIGHT_GRAY.replace('#', 'FF') },
};

/** White fill */
const whiteFill = {
  type: 'pattern' as const,
  pattern: 'solid',
  fgColor: { argb: SCEXColors.WHITE.replace('#', 'FF') },
};

// ============================================================================
// RACI Role Specific Styles
// ============================================================================

/** Responsible (R) cell style */
const responsibleStyle: ExcelCellStyle = {
  font: {
    ...baseFont,
    bold: true,
    color: SCEXColors.WHITE,
  },
  fill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: RACIColors.R.replace('#', 'FF') },
  },
  alignment: centerAlignment,
  border: standardBorder,
};

/** Accountable (A) cell style */
const accountableStyle: ExcelCellStyle = {
  font: {
    ...baseFont,
    bold: true,
    color: SCEXColors.WHITE,
  },
  fill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: RACIColors.A.replace('#', 'FF') },
  },
  alignment: centerAlignment,
  border: standardBorder,
};

/** Consulted (C) cell style */
const consultedStyle: ExcelCellStyle = {
  font: {
    ...baseFont,
    bold: true,
    color: SCEXColors.WHITE,
  },
  fill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: RACIColors.C.replace('#', 'FF') },
  },
  alignment: centerAlignment,
  border: standardBorder,
};

/** Informed (I) cell style */
const informedStyle: ExcelCellStyle = {
  font: {
    ...baseFont,
    bold: true,
    color: SCEXColors.WHITE,
  },
  fill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: RACIColors.I.replace('#', 'FF') },
  },
  alignment: centerAlignment,
  border: standardBorder,
};

// ============================================================================
// Complete Styles Configuration
// ============================================================================

/** Main styles configuration for Excel exports */
export const excelStyles: ExcelStylesConfig = {
  /** Main header style (SCEX Cyan) */
  header: {
    font: headerFont,
    fill: cyanHeaderFill,
    alignment: centerAlignment,
    border: thickBorder,
  },

  /** Sub-header style (SCEX Purple) */
  subHeader: {
    font: subHeaderFont,
    fill: purpleHeaderFill,
    alignment: centerAlignment,
    border: standardBorder,
  },

  /** Task name cell style */
  taskName: {
    font: {
      ...baseFont,
      bold: true,
    },
    fill: lightGrayFill,
    alignment: leftAlignment,
    border: standardBorder,
  },

  /** Stakeholder name cell style */
  stakeholderName: {
    font: {
      ...baseFont,
      bold: true,
    },
    fill: whiteFill,
    alignment: centerAlignment,
    border: standardBorder,
  },

  /** RACI role specific styles */
  raciCell: {
    R: responsibleStyle,
    A: accountableStyle,
    C: consultedStyle,
    I: informedStyle,
  },

  /** Metadata cell style */
  metadata: {
    font: baseFont,
    fill: whiteFill,
    alignment: leftAlignment,
    border: standardBorder,
  },

  /** Border-only style */
  border: {
    border: standardBorder,
  },
};

// ============================================================================
// Additional Style Helpers
// ============================================================================

/** Title style for worksheet titles */
export const titleStyle: ExcelCellStyle = {
  font: titleFont,
  fill: whiteFill,
  alignment: centerAlignment,
  border: noBorder,
};

/** Data cell style for regular content */
export const dataCellStyle: ExcelCellStyle = {
  font: baseFont,
  fill: whiteFill,
  alignment: leftAlignment,
  border: standardBorder,
};

/** Alternate row style for better readability */
export const alternateRowStyle: ExcelCellStyle = {
  font: baseFont,
  fill: lightGrayFill,
  alignment: leftAlignment,
  border: standardBorder,
};

/** Number/percentage cell style */
export const numberCellStyle: ExcelCellStyle = {
  font: baseFont,
  fill: whiteFill,
  alignment: rightAlignment,
  border: standardBorder,
  numFmt: '#,##0.00',
};

/** Percentage cell style */
export const percentageCellStyle: ExcelCellStyle = {
  font: baseFont,
  fill: whiteFill,
  alignment: rightAlignment,
  border: standardBorder,
  numFmt: '0.00%',
};

/** Date cell style */
export const dateCellStyle: ExcelCellStyle = {
  font: baseFont,
  fill: whiteFill,
  alignment: centerAlignment,
  border: standardBorder,
  numFmt: 'mm/dd/yyyy',
};

/** Status cell styles */
export const statusStyles = {
  active: {
    font: { ...baseFont, bold: true, color: RACIColors.A },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFE8F5E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  inactive: {
    font: { ...baseFont, bold: true, color: RACIColors.R },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFFDE8E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  completed: {
    font: { ...baseFont, bold: true, color: RACIColors.A },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFE8F5E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  pending: {
    font: { ...baseFont, bold: true, color: RACIColors.C },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFFFF2E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  blocked: {
    font: { ...baseFont, bold: true, color: RACIColors.R },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFFDE8E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
};

/** Priority cell styles */
export const priorityStyles = {
  low: {
    font: { ...baseFont, color: RACIColors.I },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFE8F4FD' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  medium: {
    font: { ...baseFont, color: RACIColors.C },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFFFF2E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  high: {
    font: { ...baseFont, bold: true, color: RACIColors.R },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: 'FFFDE8E8' } },
    alignment: centerAlignment,
    border: standardBorder,
  },
  critical: {
    font: { ...baseFont, bold: true, color: SCEXColors.WHITE },
    fill: { type: 'pattern' as const, pattern: 'solid', fgColor: { argb: RACIColors.R.replace('#', 'FF') } },
    alignment: centerAlignment,
    border: standardBorder,
  },
};

// ============================================================================
// Column Width Configurations
// ============================================================================

/** Standard column widths for different content types */
export const columnWidths = {
  /** Task names - wider for longer descriptions */
  taskName: 30,
  /** Stakeholder names - medium width */
  stakeholderName: 20,
  /** RACI cells - narrow for single characters */
  raciCell: 6,
  /** Status columns */
  status: 15,
  /** Priority columns */
  priority: 12,
  /** Date columns */
  date: 12,
  /** Number columns */
  number: 10,
  /** Percentage columns */
  percentage: 10,
  /** Description/notes - extra wide */
  description: 40,
  /** Email addresses */
  email: 25,
  /** Department/role */
  department: 18,
  /** ID columns (usually hidden) */
  id: 8,
  /** Category columns */
  category: 15,
  /** Tags columns */
  tags: 20,
} as const;

// ============================================================================
// Worksheet Configurations
// ============================================================================

/** Default worksheet configuration */
export const defaultWorksheetConfig = {
  /** Freeze top 2 rows (title + headers) */
  frozen: { rows: 2, columns: 1 },
  /** Enable filters on headers */
  filters: true,
  /** SCEX Purple tab color */
  tabColor: SCEXColors.PURPLE.replace('#', ''),
};

/** Matrix worksheet specific configuration */
export const matrixWorksheetConfig = {
  ...defaultWorksheetConfig,
  name: 'RACI Matrix',
  tabColor: SCEXColors.CYAN.replace('#', ''),
};

/** Metadata worksheet configuration */
export const metadataWorksheetConfig = {
  ...defaultWorksheetConfig,
  name: 'Project Metadata',
  frozen: { rows: 1, columns: 0 },
  filters: false,
  tabColor: SCEXColors.PURPLE.replace('#', ''),
};

/** Validation results worksheet configuration */
export const validationWorksheetConfig = {
  ...defaultWorksheetConfig,
  name: 'Validation Results',
  tabColor: 'FF6B6B', // Light red for issues
};

/** Workload analysis worksheet configuration */
export const workloadWorksheetConfig = {
  ...defaultWorksheetConfig,
  name: 'Workload Analysis',
  tabColor: 'FFD93D', // Yellow for analysis
};

// ============================================================================
// Export Functions
// ============================================================================

/** Get RACI cell style by role */
export const getRACIStyle = (role: 'R' | 'A' | 'C' | 'I'): ExcelCellStyle => {
  return excelStyles.raciCell[role];
};

/** Get status style by status value */
export const getStatusStyle = (status: string): ExcelCellStyle => {
  const normalizedStatus = status.toLowerCase().replace(/[^a-z]/g, '');
  return statusStyles[normalizedStatus as keyof typeof statusStyles] || dataCellStyle;
};

/** Get priority style by priority value */
export const getPriorityStyle = (priority: string): ExcelCellStyle => {
  const normalizedPriority = priority.toLowerCase();
  return priorityStyles[normalizedPriority as keyof typeof priorityStyles] || dataCellStyle;
};

/** Convert hex color to Excel ARGB format */
export const hexToARGB = (hex: string): string => {
  return hex.startsWith('#') ? 'FF' + hex.substring(1).toUpperCase() : hex;
};

/** Create a custom fill with any color */
export const createCustomFill = (color: string) => ({
  type: 'pattern' as const,
  pattern: 'solid',
  fgColor: { argb: hexToARGB(color) },
});

/** Create a gradient fill (for advanced styling) */
export const createGradientFill = (startColor: string, endColor: string) => ({
  type: 'gradient' as const,
  gradient: 'linear',
  degree: 90,
  stops: [
    { position: 0, color: { argb: hexToARGB(startColor) } },
    { position: 1, color: { argb: hexToARGB(endColor) } },
  ],
});

// ============================================================================
// Validation and Helper Functions
// ============================================================================

/** Validate that a style object has required properties */
export const validateStyle = (style: ExcelCellStyle): boolean => {
  try {
    // Basic validation - ensure style object is well-formed
    if (!style || typeof style !== 'object') return false;
    
    // Check font properties if present
    if (style.font && typeof style.font !== 'object') return false;
    
    // Check fill properties if present
    if (style.fill && (!style.fill.type || !style.fill.pattern)) return false;
    
    return true;
  } catch {
    return false;
  }
};

/** Merge two styles, with the second style taking precedence */
export const mergeStyles = (baseStyle: ExcelCellStyle, overrideStyle: ExcelCellStyle): ExcelCellStyle => {
  return {
    font: { ...baseStyle.font, ...overrideStyle.font },
    fill: overrideStyle.fill || baseStyle.fill,
    alignment: { ...baseStyle.alignment, ...overrideStyle.alignment },
    border: { ...baseStyle.border, ...overrideStyle.border },
    numFmt: overrideStyle.numFmt || baseStyle.numFmt,
  };
};

// ============================================================================
// Style Exports
// ============================================================================

export {
  excelStyles as default,
  baseFont,
  headerFont,
  subHeaderFont,
  titleFont,
  centerAlignment,
  leftAlignment,
  rightAlignment,
  standardBorder,
  thickBorder,
  cyanHeaderFill,
  purpleHeaderFill,
  lightGrayFill,
  whiteFill,
  responsibleStyle,
  accountableStyle,
  consultedStyle,
  informedStyle,
};