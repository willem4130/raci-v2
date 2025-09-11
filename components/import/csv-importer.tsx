/**
 * CSV Importer Component for RACI Matrix Pro
 * 
 * Comprehensive CSV import interface with file upload, data preview,
 * column mapping, validation, conflict resolution, and progress tracking.
 */

'use client';

import React, { useState, useCallback, useRef, useMemo } from 'react';
import { useDropzone } from 'react-dropzone';
import type {
  RawCSVData,
  ProcessedCSVRow,
  CSVFieldMapping,
  CSVImportOptions,
  CSVValidationSummary,
  CSVConflict,
  ConflictResolutionStrategy,
  CSVValidationIssue,
  CSVOperationResult,
} from '@/types/csv';
import { createCSVParser } from '@/lib/import/csv-parser';
import { createDefaultFieldMappings } from '@/lib/validation/csv-validator';

// ============================================================================
// Component Types and Interfaces
// ============================================================================

interface CSVImporterProps {
  /** Matrix ID for import context */
  matrixId: string;
  /** Import type */
  importType: 'tasks' | 'stakeholders' | 'assignments' | 'full_matrix';
  /** Maximum file size (bytes) */
  maxFileSize?: number;
  /** Default import options */
  defaultOptions?: Partial<CSVImportOptions>;
  /** Custom field mappings */
  customMappings?: CSVFieldMapping[];
  /** Existing data for conflict detection */
  existingData?: {
    tasks?: any[];
    stakeholders?: any[];
    assignments?: any[];
  };
  /** Callback when import completes */
  onImportComplete?: (result: ImportResult) => void;
  /** Callback when import fails */
  onImportError?: (error: string) => void;
  /** Progress callback */
  onProgress?: (progress: number) => void;
  /** Custom CSS classes */
  className?: string;
}

interface ImportResult {
  processedRows: ProcessedCSVRow[];
  validationSummary: CSVValidationSummary;
  conflicts: CSVConflict[];
  importedCount: number;
  skippedCount: number;
  errorCount: number;
}

type ImportStep = 
  | 'upload'
  | 'preview' 
  | 'mapping'
  | 'validation'
  | 'conflicts'
  | 'importing'
  | 'complete';

interface ImportState {
  step: ImportStep;
  file: File | null;
  rawData: RawCSVData | null;
  fieldMappings: CSVFieldMapping[];
  processedRows: ProcessedCSVRow[];
  validationSummary: CSVValidationSummary | null;
  conflicts: CSVConflict[];
  importOptions: CSVImportOptions;
  progress: number;
  error: string | null;
}

// ============================================================================
// Default Import Options
// ============================================================================

const DEFAULT_IMPORT_OPTIONS: CSVImportOptions = {
  matrixId: '',
  strategy: 'skip',
  fieldMappings: [],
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

// ============================================================================
// CSV Importer Component
// ============================================================================

export function CSVImporter({
  matrixId,
  importType,
  maxFileSize = 10 * 1024 * 1024, // 10MB
  defaultOptions = {},
  customMappings = [],
  existingData = {},
  onImportComplete,
  onImportError,
  onProgress,
  className = '',
}: CSVImporterProps) {
  // State management
  const [state, setState] = useState<ImportState>({
    step: 'upload',
    file: null,
    rawData: null,
    fieldMappings: customMappings.length > 0 ? customMappings : createDefaultFieldMappings(
      importType === 'full_matrix' ? 'tasks' : importType
    ),
    processedRows: [],
    validationSummary: null,
    conflicts: [],
    importOptions: {
      ...DEFAULT_IMPORT_OPTIONS,
      matrixId,
      ...defaultOptions,
    },
    progress: 0,
    error: null,
  });

  const csvParserRef = useRef(createCSVParser({}, existingData));

  // File drop zone configuration
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv'],
      'text/plain': ['.csv'],
    },
    maxSize: maxFileSize,
    multiple: false,
    onDrop: handleFileUpload,
    onDropRejected: (fileRejections) => {
      const error = fileRejections[0]?.errors[0]?.message || 'File upload failed';
      setState(prev => ({ ...prev, error }));
    },
  });

  // Handle file upload
  async function handleFileUpload(acceptedFiles: File[]) {
    const file = acceptedFiles[0];
    if (!file) return;

    setState(prev => ({
      ...prev,
      step: 'preview',
      file,
      error: null,
      progress: 10,
    }));

    try {
      // Parse CSV file
      const parser = csvParserRef.current;
      parser.onProgress((progress) => {
        setState(prev => ({ ...prev, progress: 10 + (progress.progress * 0.3) }));
        onProgress?.(10 + (progress.progress * 0.3));
      });

      const result = await parser.analyzeCSVStructure(file);
      
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to parse CSV file');
      }

      // At this point, result.data is guaranteed to exist
      const csvData = result.data;

      setState(prev => ({
        ...prev,
        rawData: {
          file: {
            name: file.name,
            size: file.size,
            type: file.type,
            lastModified: file.lastModified,
          },
          rows: csvData.sampleRows,
          headers: csvData.headers,
          meta: {
            delimiter: csvData.detectedDelimiter,
            linebreak: '\n',
            aborted: false,
            truncated: false,
            cursor: 0,
          },
          errors: [],
        },
        fieldMappings: csvData.suggestedMappings.length > 0 
          ? csvData.suggestedMappings 
          : prev.fieldMappings,
        progress: 40,
      }));

    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to process file',
        step: 'upload',
        progress: 0,
      }));
    }
  }

  // Handle mapping configuration
  const handleMappingChange = useCallback((mappings: CSVFieldMapping[]) => {
    setState(prev => ({
      ...prev,
      fieldMappings: mappings,
    }));
  }, []);

  // Proceed to validation step
  const handleProceedToValidation = useCallback(async () => {
    if (!state.rawData || !state.file) return;

    setState(prev => ({ ...prev, step: 'validation', progress: 50 }));

    try {
      const parser = csvParserRef.current;
      const importOptions = {
        ...state.importOptions,
        fieldMappings: state.fieldMappings,
      };

      parser.onProgress((progress) => {
        setState(prev => ({ ...prev, progress: 50 + (progress.progress * 0.3) }));
        onProgress?.(50 + (progress.progress * 0.3));
      });

      const result = await parser.parseCSVFile(state.file, state.fieldMappings, importOptions);
      
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Validation failed');
      }

      // At this point, result.data is guaranteed to exist
      const validationData = result.data;

      const hasConflicts = validationData.conflicts.length > 0;
      const nextStep = hasConflicts ? 'conflicts' : 'importing';

      setState(prev => ({
        ...prev,
        step: nextStep,
        processedRows: validationData.processedRows,
        validationSummary: validationData.validationSummary,
        conflicts: validationData.conflicts,
        progress: 80,
      }));

      if (!hasConflicts) {
        handleImportData();
      }

    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Validation failed',
        step: 'validation',
      }));
    }
  }, [state.rawData, state.file, state.fieldMappings, state.importOptions]);

  // Handle conflict resolution
  const handleConflictResolution = useCallback((resolvedConflicts: CSVConflict[]) => {
    setState(prev => ({
      ...prev,
      conflicts: resolvedConflicts,
    }));
  }, []);

  // Proceed with import after conflict resolution
  const handleProceedWithImport = useCallback(() => {
    setState(prev => ({ ...prev, step: 'importing' }));
    handleImportData();
  }, []);

  // Handle actual data import
  const handleImportData = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, step: 'importing', progress: 90 }));

      // Simulate import process - in real implementation, this would call your API
      await new Promise(resolve => setTimeout(resolve, 2000));

      const result: ImportResult = {
        processedRows: state.processedRows,
        validationSummary: state.validationSummary!,
        conflicts: state.conflicts,
        importedCount: state.processedRows.filter(row => row.isValid).length,
        skippedCount: state.processedRows.filter(row => !row.isValid).length,
        errorCount: state.validationSummary?.issuesBySeverity.error || 0,
      };

      setState(prev => ({
        ...prev,
        step: 'complete',
        progress: 100,
      }));

      onImportComplete?.(result);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Import failed';
      setState(prev => ({ ...prev, error: errorMessage }));
      onImportError?.(errorMessage);
    }
  }, [state.processedRows, state.validationSummary, state.conflicts, onImportComplete, onImportError]);

  // Reset importer
  const handleReset = useCallback(() => {
    setState({
      step: 'upload',
      file: null,
      rawData: null,
      fieldMappings: customMappings.length > 0 ? customMappings : createDefaultFieldMappings(
        importType === 'full_matrix' ? 'tasks' : importType
      ),
      processedRows: [],
      validationSummary: null,
      conflicts: [],
      importOptions: {
        ...DEFAULT_IMPORT_OPTIONS,
        matrixId,
        ...defaultOptions,
      },
      progress: 0,
      error: null,
    });
  }, [customMappings, importType, matrixId, defaultOptions]);

  // Render based on current step
  const renderStep = () => {
    switch (state.step) {
      case 'upload':
        return (
          <FileUploadStep
            getRootProps={getRootProps}
            getInputProps={getInputProps}
            isDragActive={isDragActive}
            error={state.error}
            maxFileSize={maxFileSize}
            importType={importType}
          />
        );

      case 'preview':
        return (
          <DataPreviewStep
            rawData={state.rawData}
            onProceed={() => setState(prev => ({ ...prev, step: 'mapping' }))}
            onBack={handleReset}
          />
        );

      case 'mapping':
        return (
          <FieldMappingStep
            rawData={state.rawData}
            fieldMappings={state.fieldMappings}
            onMappingChange={handleMappingChange}
            onProceed={handleProceedToValidation}
            onBack={() => setState(prev => ({ ...prev, step: 'preview' }))}
          />
        );

      case 'validation':
        return (
          <ValidationStep
            validationSummary={state.validationSummary}
            processedRows={state.processedRows}
            onProceed={handleProceedToValidation}
            onBack={() => setState(prev => ({ ...prev, step: 'mapping' }))}
          />
        );

      case 'conflicts':
        return (
          <ConflictResolutionStep
            conflicts={state.conflicts}
            onConflictsResolved={handleConflictResolution}
            onProceed={handleProceedWithImport}
            onBack={() => setState(prev => ({ ...prev, step: 'validation' }))}
          />
        );

      case 'importing':
        return (
          <ImportingStep
            progress={state.progress}
            processedRows={state.processedRows}
          />
        );

      case 'complete':
        return (
          <ImportCompleteStep
            validationSummary={state.validationSummary!}
            conflicts={state.conflicts}
            onReset={handleReset}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className={`max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg ${className}`}>
      {/* Progress indicator */}
      <ImportProgressIndicator
        currentStep={state.step}
        progress={state.progress}
        error={state.error}
      />

      {/* Step content */}
      <div className="mt-8">
        {renderStep()}
      </div>
    </div>
  );
}

// ============================================================================
// Progress Indicator Component
// ============================================================================

interface ImportProgressIndicatorProps {
  currentStep: ImportStep;
  progress: number;
  error: string | null;
}

function ImportProgressIndicator({ currentStep, progress, error }: ImportProgressIndicatorProps) {
  const steps = [
    { key: 'upload', label: 'Upload File', icon: '📁' },
    { key: 'preview', label: 'Preview Data', icon: '👀' },
    { key: 'mapping', label: 'Map Fields', icon: '🗺️' },
    { key: 'validation', label: 'Validate', icon: '✅' },
    { key: 'conflicts', label: 'Resolve Conflicts', icon: '⚠️' },
    { key: 'importing', label: 'Importing', icon: '⏳' },
    { key: 'complete', label: 'Complete', icon: '🎉' },
  ];

  const currentStepIndex = steps.findIndex(step => step.key === currentStep);

  return (
    <div className="mb-8">
      {/* Step indicators */}
      <div className="flex items-center justify-between mb-4">
        {steps.map((step, index) => (
          <div
            key={step.key}
            className={`flex items-center ${
              index < steps.length - 1 ? 'flex-1' : ''
            }`}
          >
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                index < currentStepIndex
                  ? 'bg-green-500 text-white'
                  : index === currentStepIndex
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}
            >
              {index < currentStepIndex ? '✓' : step.icon}
            </div>
            <span
              className={`ml-2 text-sm ${
                index <= currentStepIndex ? 'text-gray-900' : 'text-gray-500'
              }`}
            >
              {step.label}
            </span>
            {index < steps.length - 1 && (
              <div className="flex-1 h-px bg-gray-300 mx-4" />
            )}
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${
            error ? 'bg-red-500' : 'bg-blue-500'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-md">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Import Error</h3>
              <div className="mt-2 text-sm text-red-700">{error}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// File Upload Step Component
// ============================================================================

interface FileUploadStepProps {
  getRootProps: () => any;
  getInputProps: () => any;
  isDragActive: boolean;
  error: string | null;
  maxFileSize: number;
  importType: string;
}

function FileUploadStep({
  getRootProps,
  getInputProps,
  isDragActive,
  error,
  maxFileSize,
  importType,
}: FileUploadStepProps) {
  const formatFileSize = (bytes: number) => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Import {importType}
        </h2>
        <p className="text-gray-600">
          Upload your CSV file to import {importType} into the RACI matrix
        </p>
      </div>

      {/* File drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors ${
          isDragActive
            ? 'border-blue-500 bg-blue-50'
            : error
            ? 'border-red-300 bg-red-50'
            : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
        }`}
      >
        <input {...getInputProps()} />
        
        <div className="space-y-4">
          <svg
            className={`mx-auto h-12 w-12 ${
              error ? 'text-red-400' : 'text-gray-400'
            }`}
            stroke="currentColor"
            fill="none"
            viewBox="0 0 48 48"
          >
            <path
              d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          
          <div>
            <p className="text-lg font-medium text-gray-900">
              {isDragActive ? 'Drop your CSV file here' : 'Upload CSV file'}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Drag and drop your file here, or click to browse
            </p>
          </div>
          
          <div className="text-xs text-gray-400">
            Maximum file size: {formatFileSize(maxFileSize)}
          </div>
        </div>
      </div>

      {/* Format requirements */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-blue-900 mb-2">
          CSV Format Requirements
        </h3>
        <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
          <li>File must be in CSV format (.csv extension)</li>
          <li>First row should contain column headers</li>
          <li>Use comma, semicolon, or tab as delimiter</li>
          <li>Text containing special characters should be quoted</li>
          <li>Date format: YYYY-MM-DD or MM/DD/YYYY</li>
        </ul>
      </div>

      {/* Download template link */}
      <div className="text-center">
        <button className="text-blue-600 hover:text-blue-500 text-sm font-medium">
          Download CSV template for {importType}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Data Preview Step Component (Simplified for brevity)
// ============================================================================

interface DataPreviewStepProps {
  rawData: RawCSVData | null;
  onProceed: () => void;
  onBack: () => void;
}

function DataPreviewStep({ rawData, onProceed, onBack }: DataPreviewStepProps) {
  if (!rawData) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Data Preview</h2>
        <div className="text-sm text-gray-500">
          {rawData.rows.length} rows • {rawData.headers.length} columns
        </div>
      </div>

      {/* Data table preview */}
      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {rawData.headers.map((header, index) => (
                <th
                  key={index}
                  className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {rawData.rows.slice(0, 5).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {rawData.headers.map((header, colIndex) => (
                  <td
                    key={colIndex}
                    className="px-4 py-2 text-sm text-gray-900 max-w-xs truncate"
                  >
                    {row[header] || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Action buttons */}
      <div className="flex justify-between">
        <button
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
        >
          Back
        </button>
        <button
          onClick={onProceed}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
        >
          Configure Field Mapping
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Field Mapping Step Component (Simplified)
// ============================================================================

interface FieldMappingStepProps {
  rawData: RawCSVData | null;
  fieldMappings: CSVFieldMapping[];
  onMappingChange: (mappings: CSVFieldMapping[]) => void;
  onProceed: () => void;
  onBack: () => void;
}

function FieldMappingStep({
  rawData,
  fieldMappings,
  onMappingChange,
  onProceed,
  onBack,
}: FieldMappingStepProps) {
  if (!rawData) return null;

  const handleMappingUpdate = (index: number, field: keyof CSVFieldMapping, value: any) => {
    const updatedMappings = [...fieldMappings];
    updatedMappings[index] = { ...updatedMappings[index], [field]: value } as CSVFieldMapping;
    onMappingChange(updatedMappings);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Field Mapping</h2>
      <p className="text-gray-600">
        Map your CSV columns to the corresponding data fields
      </p>

      {/* Mapping table */}
      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                CSV Column
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                Target Field
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                Data Type
              </th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                Required
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {fieldMappings.map((mapping, index) => (
              <tr key={index}>
                <td className="px-4 py-2 text-sm text-gray-900">
                  <select
                    value={mapping.sourceField}
                    onChange={(e) => handleMappingUpdate(index, 'sourceField', e.target.value)}
                    className="w-full p-1 border border-gray-300 rounded text-sm"
                  >
                    <option value="">Select column...</option>
                    {rawData.headers.map(header => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2 text-sm text-gray-900">
                  {mapping.targetField}
                </td>
                <td className="px-4 py-2 text-sm text-gray-900">
                  {mapping.dataType}
                </td>
                <td className="px-4 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={mapping.required}
                    onChange={(e) => handleMappingUpdate(index, 'required', e.target.checked)}
                    className="rounded border-gray-300"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Action buttons */}
      <div className="flex justify-between">
        <button
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
        >
          Back
        </button>
        <button
          onClick={onProceed}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
        >
          Validate Data
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Simplified Step Components (for brevity)
// ============================================================================

function ValidationStep({ 
  validationSummary, 
  processedRows, 
  onProceed, 
  onBack 
}: { 
  validationSummary: CSVValidationSummary | null;
  processedRows: ProcessedCSVRow[];
  onProceed: () => void; 
  onBack: () => void; 
}) {
  return (
    <div className="text-center space-y-4">
      <h2 className="text-2xl font-bold text-gray-900">Validating Data...</h2>
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
    </div>
  );
}

function ConflictResolutionStep({ 
  conflicts, 
  onConflictsResolved,
  onProceed, 
  onBack 
}: { 
  conflicts: CSVConflict[];
  onConflictsResolved: (resolvedConflicts: CSVConflict[]) => void;
  onProceed: () => void; 
  onBack: () => void;
}) {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Resolve Conflicts</h2>
      <p className="text-gray-600">{conflicts.length} conflicts found</p>
      <div className="flex justify-between">
        <button onClick={onBack} className="px-4 py-2 bg-gray-300 rounded">Back</button>
        <button onClick={onProceed} className="px-4 py-2 bg-blue-600 text-white rounded">Proceed</button>
      </div>
    </div>
  );
}

function ImportingStep({ 
  progress, 
  processedRows 
}: { 
  progress: number; 
  processedRows: ProcessedCSVRow[]; 
}) {
  return (
    <div className="text-center space-y-4">
      <h2 className="text-2xl font-bold text-gray-900">Importing Data...</h2>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-gray-600">{Math.round(progress)}% complete</p>
    </div>
  );
}

function ImportCompleteStep({ 
  validationSummary, 
  conflicts,
  onReset 
}: { 
  validationSummary: CSVValidationSummary; 
  conflicts: CSVConflict[];
  onReset: () => void;
}) {
  return (
    <div className="text-center space-y-6">
      <div className="text-green-600">
        <svg className="mx-auto h-16 w-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <h2 className="text-2xl font-bold text-gray-900">Import Complete!</h2>
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <p className="text-green-800">
          Successfully imported {validationSummary.validRows} of {validationSummary.totalRows} rows
        </p>
      </div>
      <button
        onClick={onReset}
        className="px-6 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700"
      >
        Import Another File
      </button>
    </div>
  );
}

// ============================================================================
// Export Default
// ============================================================================

export default CSVImporter;