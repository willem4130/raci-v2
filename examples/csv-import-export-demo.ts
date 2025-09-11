/**
 * CSV Import/Export System Demo
 * 
 * Demonstrates the complete CSV import/export workflow
 * for RACI Matrix Pro with TypeScript type safety.
 */

import { createCSVParser } from '@/lib/import/csv-parser';
import { createCSVExporter } from '@/lib/export/csv-exporter';
import { createDefaultFieldMappings } from '@/lib/validation/csv-validator';
import type {
  CSVImportOptions,
  CSVExportOptions,
  CSVFieldMapping,
} from '@/types/csv';

// ============================================================================
// Sample Data for Demo
// ============================================================================

const sampleTasks = [
  {
    id: 'task-1',
    name: 'Define Requirements',
    description: 'Gather and document project requirements',
    category: 'planning',
    priority: 'high',
    status: 'not_started',
    estimatedHours: 40,
    actualHours: null,
    startDate: new Date('2024-01-15'),
    endDate: new Date('2024-01-30'),
    parentTaskId: null,
    order: 1,
    tags: ['requirements', 'planning'],
    matrixId: 'matrix-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
  {
    id: 'task-2',
    name: 'Create Design',
    description: 'Design user interface and experience',
    category: 'development',
    priority: 'medium',
    status: 'in_progress',
    estimatedHours: 60,
    actualHours: 30,
    startDate: new Date('2024-02-01'),
    endDate: new Date('2024-02-20'),
    parentTaskId: null,
    order: 2,
    tags: ['design', 'ui'],
    matrixId: 'matrix-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
] as const;

const sampleStakeholders = [
  {
    id: 'stakeholder-1',
    name: 'John Smith',
    email: 'john.smith@example.com',
    role: 'project_manager',
    department: 'engineering',
    isExternal: false,
    organization: null,
    notes: null,
    color: '#3b82f6',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
  {
    id: 'stakeholder-2',
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    role: 'developer',
    department: 'engineering',
    isExternal: false,
    organization: null,
    notes: null,
    color: '#10b981',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    createdBy: 'user-1',
    updatedBy: 'user-1',
    deletedAt: null,
    isDeleted: false,
  },
] as const;

// ============================================================================
// Demo Functions
// ============================================================================

/**
 * Demonstrate CSV export functionality
 */
export async function demoCSVExport() {
  console.log('🚀 Starting CSV Export Demo');
  
  try {
    // Create exporter
    const exporter = createCSVExporter();
    
    // Configure export options
    const exportOptions: CSVExportOptions = {
      includeHeaders: true,
      delimiter: ',',
      lineEnding: '\n',
      quoteStyle: 'minimal',
      dateFormat: 'YYYY-MM-DD',
      includeMetadata: false,
      includeAuditFields: false,
      includeSoftDeleted: false,
      fieldSelection: {
        includeAll: true,
        includedFields: [],
        excludedFields: ['createdAt', 'updatedAt', 'createdBy', 'updatedBy'],
      },
      filters: {},
      sorting: [
        { field: 'priority', direction: 'desc' },
        { field: 'name', direction: 'asc' },
      ],
    };
    
    // Export tasks
    console.log('📝 Exporting tasks...');
    const taskExportResult = await exporter.exportTasks([...sampleTasks] as any[], exportOptions);
    
    if (taskExportResult.success) {
      console.log('✅ Task export successful');
      console.log('📊 Export statistics:', taskExportResult.data?.statistics);
      console.log('📄 CSV preview:', taskExportResult.data?.csvContent?.slice(0, 200) + '...');
    } else {
      console.error('❌ Task export failed:', taskExportResult.error);
    }
    
    // Export stakeholders
    console.log('\n👥 Exporting stakeholders...');
    const stakeholderExportResult = await exporter.exportStakeholders([...sampleStakeholders] as any[], exportOptions);
    
    if (stakeholderExportResult.success) {
      console.log('✅ Stakeholder export successful');
      console.log('📊 Export statistics:', stakeholderExportResult.data?.statistics);
      console.log('📄 CSV preview:', stakeholderExportResult.data?.csvContent?.slice(0, 200) + '...');
    } else {
      console.error('❌ Stakeholder export failed:', stakeholderExportResult.error);
    }
    
    console.log('\n🎉 CSV Export Demo completed successfully!');
    
  } catch (error) {
    console.error('💥 Demo failed:', error);
  }
}

/**
 * Demonstrate CSV import functionality
 */
export async function demoCSVImport() {
  console.log('🚀 Starting CSV Import Demo');
  
  try {
    // Sample CSV data for import
    const sampleTasksCSV = `id,name,description,priority,status,estimated_hours
task-3,Test Integration,Test the complete integration,high,not_started,25
task-4,Deploy System,Deploy to production environment,critical,not_started,15
task-5,User Training,Train end users on the system,medium,not_started,30`;

    // Create parser
    const parser = createCSVParser();
    
    // Create mock file
    const csvBlob = new Blob([sampleTasksCSV], { type: 'text/csv' });
    const mockFile = new File([csvBlob], 'import-tasks.csv', { type: 'text/csv' });
    
    // Analyze CSV structure first
    console.log('🔍 Analyzing CSV structure...');
    const analysisResult = await parser.analyzeCSVStructure(mockFile);
    
    if (analysisResult.success) {
      console.log('✅ CSV analysis successful');
      console.log('📋 Headers detected:', analysisResult.data?.headers);
      console.log('🔄 Delimiter detected:', analysisResult.data?.detectedDelimiter);
      console.log('📊 Sample rows:', analysisResult.data?.sampleRows?.length);
      console.log('🎯 Data quality score:', analysisResult.data?.statistics?.dataQuality);
    } else {
      console.error('❌ CSV analysis failed:', analysisResult.error);
      return;
    }
    
    // Configure field mappings
    const fieldMappings: CSVFieldMapping[] = createDefaultFieldMappings('tasks');
    console.log('\n🗺️ Field mappings configured:', fieldMappings.length, 'mappings');
    
    // Configure import options
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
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
    
    // Parse and validate CSV
    console.log('📝 Parsing and validating CSV...');
    const parseResult = await parser.parseCSVFile(mockFile, fieldMappings, importOptions);
    
    if (parseResult.success) {
      console.log('✅ CSV parsing successful');
      console.log('📊 Validation summary:', {
        totalRows: parseResult.data?.validationSummary.totalRows,
        validRows: parseResult.data?.validationSummary.validRows,
        invalidRows: parseResult.data?.validationSummary.invalidRows,
        isValid: parseResult.data?.validationSummary.isValid,
        score: parseResult.data?.validationSummary.score + '%',
      });
      
      console.log('⚠️ Conflicts detected:', parseResult.data?.conflicts.length);
      console.log('🔍 Issues found:', parseResult.data?.validationSummary.totalIssues);
      
      if (parseResult.data?.processedRows) {
        console.log('\n📋 Processed rows preview:');
        parseResult.data.processedRows.slice(0, 2).forEach((row, index) => {
          console.log(`  Row ${index + 1}:`, {
            name: row.mapped.name,
            priority: row.mapped.priority,
            isValid: row.isValid,
            issues: row.issues.length,
          });
        });
      }
    } else {
      console.error('❌ CSV parsing failed:', parseResult.error);
    }
    
    console.log('\n🎉 CSV Import Demo completed successfully!');
    
  } catch (error) {
    console.error('💥 Demo failed:', error);
  }
}

/**
 * Demonstrate round-trip compatibility
 */
export async function demoRoundTrip() {
  console.log('🚀 Starting Round-trip Compatibility Demo');
  
  try {
    // 1. Export data to CSV
    console.log('📤 Step 1: Exporting data to CSV...');
    const exporter = createCSVExporter();
    
    const exportOptions: CSVExportOptions = {
      includeHeaders: true,
      delimiter: ',',
      lineEnding: '\n',
      quoteStyle: 'minimal',
      dateFormat: 'YYYY-MM-DD',
      includeMetadata: false,
      includeAuditFields: false,
      includeSoftDeleted: false,
      fieldSelection: {
        includeAll: true,
        includedFields: [],
        excludedFields: ['createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt', 'isDeleted', 'matrixId'],
      },
      filters: {},
      sorting: [],
    };
    
    const exportResult = await exporter.exportTasks([...sampleTasks] as any[], exportOptions);
    
    if (!exportResult.success) {
      console.error('❌ Export failed:', exportResult.error);
      return;
    }
    
    console.log('✅ Export successful, CSV size:', exportResult.data?.file.size, 'bytes');
    
    // 2. Import the exported CSV back
    console.log('\n📥 Step 2: Importing CSV back...');
    const parser = createCSVParser();
    
    const csvContent = exportResult.data?.csvContent;
    if (!csvContent) {
      console.error('❌ No CSV content to import');
      return;
    }
    
    const csvBlob = new Blob([csvContent], { type: 'text/csv' });
    const mockFile = new File([csvBlob], 'roundtrip-test.csv', { type: 'text/csv' });
    
    const fieldMappings = createDefaultFieldMappings('tasks');
    const importOptions: CSVImportOptions = {
      matrixId: 'matrix-1',
      strategy: 'skip',
      fieldMappings,
      validation: {
        strict: false, // More lenient for round-trip
        allowPartial: true,
        maxErrors: 100,
        skipEmptyRows: true,
        customRules: [],
      },
      transformation: {
        normalizeText: true,
        convertDates: true,
        generateIds: false, // Don't generate new IDs
        mergeDuplicates: false,
      },
      tracking: {
        enabled: true,
        updateFrequency: 10,
      },
    };
    
    const importResult = await parser.parseCSVFile(mockFile, fieldMappings, importOptions);
    
    if (!importResult.success) {
      console.error('❌ Import failed:', importResult.error);
      return;
    }
    
    console.log('✅ Import successful');
    
    // 3. Compare original vs imported data
    console.log('\n🔍 Step 3: Comparing data integrity...');
    const importedRows = importResult.data?.processedRows || [];
    
    console.log('📊 Comparison results:');
    console.log(`  Original tasks: ${sampleTasks.length}`);
    console.log(`  Imported tasks: ${importedRows.length}`);
    console.log(`  Valid imported tasks: ${importedRows.filter(r => r.isValid).length}`);
    
    // Check specific data integrity
    const originalTask1 = sampleTasks[0];
    const importedTask1 = importedRows.find(r => r.mapped.name === originalTask1.name);
    
    if (importedTask1) {
      console.log('\n✅ Data integrity check for "Define Requirements":');
      console.log('  Name match:', importedTask1.mapped.name === originalTask1.name);
      console.log('  Priority match:', importedTask1.mapped.priority === originalTask1.priority);
      console.log('  Status match:', importedTask1.mapped.status === originalTask1.status);
      console.log('  Estimated hours match:', Number(importedTask1.mapped.estimatedHours) === originalTask1.estimatedHours);
    } else {
      console.log('⚠️ Could not find imported task for comparison');
    }
    
    console.log('\n🎉 Round-trip Compatibility Demo completed successfully!');
    
  } catch (error) {
    console.error('💥 Demo failed:', error);
  }
}

/**
 * Run all demos
 */
export async function runAllDemos() {
  console.log('🌟 Running Complete CSV Import/Export Demo Suite\n');
  console.log('=' .repeat(60));
  
  await demoCSVExport();
  
  console.log('\n' + '=' .repeat(60));
  
  await demoCSVImport();
  
  console.log('\n' + '=' .repeat(60));
  
  await demoRoundTrip();
  
  console.log('\n' + '=' .repeat(60));
  console.log('🎊 All demos completed successfully!');
}

// Export for use in other files
export default {
  demoCSVExport,
  demoCSVImport,
  demoRoundTrip,
  runAllDemos,
};