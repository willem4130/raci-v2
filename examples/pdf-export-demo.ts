/**
 * PDF Export Demo
 * 
 * Demonstrates the comprehensive PDF export system for RACI Matrix Pro
 */

import { createPDFExporter, generatePDFFilename } from '../lib/export/pdf-exporter';
import { defaultPDFConfig } from '../lib/export/pdf-styles';
import type { ExportMatrixData } from '../types/export';

// Mock data for demonstration
const mockMatrixData: ExportMatrixData = {
  project: {
    id: 'demo-project-1',
    name: 'Website Redesign Project',
    description: 'Complete redesign of corporate website with new branding and improved user experience',
    status: 'active',
    startDate: new Date('2024-01-15'),
    endDate: new Date('2024-06-30'),
    organizationId: 'scex-org',
    createdAt: new Date('2024-01-10'),
    updatedAt: new Date('2024-01-20'),
    totalTasks: 12,
    totalStakeholders: 8,
    totalAssignments: 24,
    completionPercentage: 65,
  },
  tasks: [
    {
      id: 'task-1',
      name: 'Requirements Gathering',
      description: 'Collect and document all functional and non-functional requirements',
      category: 'planning',
      priority: 'high',
      status: 'completed',
      estimatedHours: 40,
      actualHours: 35,
      startDate: new Date('2024-01-15'),
      endDate: new Date('2024-01-25'),
      dueDate: new Date('2024-01-25'),
      order: 1,
      tags: ['analysis', 'documentation'],
      createdAt: new Date('2024-01-10'),
      updatedAt: new Date('2024-01-26'),
    },
    {
      id: 'task-2',
      name: 'UI/UX Design',
      description: 'Create wireframes, mockups, and interactive prototypes',
      category: 'development',
      priority: 'high',
      status: 'in_progress',
      estimatedHours: 80,
      actualHours: 45,
      startDate: new Date('2024-01-20'),
      endDate: new Date('2024-02-15'),
      dueDate: new Date('2024-02-15'),
      order: 2,
      tags: ['design', 'ux'],
      createdAt: new Date('2024-01-10'),
      updatedAt: new Date('2024-02-01'),
    },
    {
      id: 'task-3',
      name: 'Frontend Development',
      description: 'Implement responsive frontend using React and TypeScript',
      category: 'development',
      priority: 'high',
      status: 'not_started',
      estimatedHours: 120,
      actualHours: undefined,
      startDate: new Date('2024-02-10'),
      endDate: new Date('2024-04-10'),
      dueDate: new Date('2024-04-10'),
      order: 3,
      tags: ['development', 'frontend'],
      createdAt: new Date('2024-01-10'),
      updatedAt: new Date('2024-01-10'),
    },
    {
      id: 'task-4',
      name: 'Content Migration',
      description: 'Migrate existing content and optimize for SEO',
      category: 'maintenance',
      priority: 'medium',
      status: 'not_started',
      estimatedHours: 60,
      actualHours: undefined,
      startDate: new Date('2024-03-01'),
      endDate: new Date('2024-03-30'),
      dueDate: new Date('2024-03-30'),
      order: 4,
      tags: ['content', 'seo'],
      createdAt: new Date('2024-01-10'),
      updatedAt: new Date('2024-01-10'),
    },
  ],
  stakeholders: [
    {
      id: 'stakeholder-1',
      name: 'Sarah Johnson',
      email: 'sarah.johnson@scex.com',
      role: 'project_manager',
      department: 'product',
      isActive: true,
      workloadScore: 85,
      totalAssignments: 8,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    },
    {
      id: 'stakeholder-2',
      name: 'Mike Chen',
      email: 'mike.chen@scex.com',
      role: 'designer',
      department: 'design',
      isActive: true,
      workloadScore: 92,
      totalAssignments: 6,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    },
    {
      id: 'stakeholder-3',
      name: 'Emily Davis',
      email: 'emily.davis@scex.com',
      role: 'developer',
      department: 'engineering',
      isActive: true,
      workloadScore: 78,
      totalAssignments: 5,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    },
    {
      id: 'stakeholder-4',
      name: 'David Wilson',
      email: 'david.wilson@scex.com',
      role: 'business_owner',
      department: 'marketing',
      isActive: true,
      workloadScore: 45,
      totalAssignments: 3,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    },
  ],
  assignments: [
    { id: 'assign-1', taskId: 'task-1', stakeholderId: 'stakeholder-1', role: 'A', notes: 'Overall accountability', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-2', taskId: 'task-1', stakeholderId: 'stakeholder-4', role: 'R', notes: 'Define business requirements', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-3', taskId: 'task-1', stakeholderId: 'stakeholder-2', role: 'C', notes: 'Design input needed', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-4', taskId: 'task-1', stakeholderId: 'stakeholder-3', role: 'I', notes: 'Technical constraints awareness', confidence: 3, createdAt: new Date(), updatedAt: new Date() },
    
    { id: 'assign-5', taskId: 'task-2', stakeholderId: 'stakeholder-2', role: 'A', notes: 'Design ownership', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-6', taskId: 'task-2', stakeholderId: 'stakeholder-2', role: 'R', notes: 'Create designs', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-7', taskId: 'task-2', stakeholderId: 'stakeholder-1', role: 'C', notes: 'Project guidance', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-8', taskId: 'task-2', stakeholderId: 'stakeholder-4', role: 'C', notes: 'Brand alignment', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-9', taskId: 'task-2', stakeholderId: 'stakeholder-3', role: 'I', notes: 'Implementation feasibility', confidence: 3, createdAt: new Date(), updatedAt: new Date() },
    
    { id: 'assign-10', taskId: 'task-3', stakeholderId: 'stakeholder-3', role: 'A', notes: 'Technical delivery', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-11', taskId: 'task-3', stakeholderId: 'stakeholder-3', role: 'R', notes: 'Code implementation', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-12', taskId: 'task-3', stakeholderId: 'stakeholder-2', role: 'C', notes: 'Design specifications', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-13', taskId: 'task-3', stakeholderId: 'stakeholder-1', role: 'I', notes: 'Progress updates', confidence: 3, createdAt: new Date(), updatedAt: new Date() },
    
    { id: 'assign-14', taskId: 'task-4', stakeholderId: 'stakeholder-4', role: 'A', notes: 'Content ownership', confidence: 5, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-15', taskId: 'task-4', stakeholderId: 'stakeholder-4', role: 'R', notes: 'Content migration', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-16', taskId: 'task-4', stakeholderId: 'stakeholder-3', role: 'C', notes: 'Technical implementation', confidence: 4, createdAt: new Date(), updatedAt: new Date() },
    { id: 'assign-17', taskId: 'task-4', stakeholderId: 'stakeholder-1', role: 'I', notes: 'Timeline awareness', confidence: 3, createdAt: new Date(), updatedAt: new Date() },
  ],
  validationResults: {
    isValid: true,
    totalIssues: 2,
    errorCount: 0,
    warningCount: 2,
    issues: [
      {
        id: 'warning-1',
        type: 'warning',
        message: 'Task "Frontend Development" has high estimated hours (120h) - consider breaking down',
        taskId: 'task-3',
        stakeholderId: undefined,
      },
      {
        id: 'warning-2',
        type: 'warning',
        message: 'Stakeholder "Mike Chen" has high workload score (92) - may be overallocated',
        taskId: undefined,
        stakeholderId: 'stakeholder-2',
      },
    ],
    lastValidated: new Date(),
  },
  workloadAnalysis: [
    {
      stakeholderId: 'stakeholder-1',
      stakeholderName: 'Sarah Johnson',
      totalTasks: 4,
      responsibleTasks: 0,
      accountableTasks: 1,
      consultedTasks: 1,
      informedTasks: 2,
      workloadScore: 85,
      isOverallocated: false,
    },
    {
      stakeholderId: 'stakeholder-2',
      stakeholderName: 'Mike Chen',
      totalTasks: 4,
      responsibleTasks: 1,
      accountableTasks: 1,
      consultedTasks: 2,
      informedTasks: 1,
      workloadScore: 92,
      isOverallocated: true,
    },
    {
      stakeholderId: 'stakeholder-3',
      stakeholderName: 'Emily Davis',
      totalTasks: 4,
      responsibleTasks: 1,
      accountableTasks: 1,
      consultedTasks: 2,
      informedTasks: 0,
      workloadScore: 78,
      isOverallocated: false,
    },
    {
      stakeholderId: 'stakeholder-4',
      stakeholderName: 'David Wilson',
      totalTasks: 3,
      responsibleTasks: 2,
      accountableTasks: 1,
      consultedTasks: 1,
      informedTasks: 0,
      workloadScore: 45,
      isOverallocated: false,
    },
  ],
};

// Demo function to showcase PDF export capabilities
export async function demonstratePDFExport(): Promise<void> {
  console.log('🎯 RACI Matrix Pro - PDF Export System Demo');
  console.log('=' .repeat(50));
  
  try {
    // 1. Basic PDF Export
    console.log('\n📄 Creating basic PDF export...');
    const exportId = `demo_${Date.now()}`;
    const exporter = createPDFExporter(exportId, (progress) => {
      console.log(`   Progress: ${progress.progress}% - ${progress.currentStep}`);
    });
    
    const basicPdfBuffer = await exporter.quickExport(mockMatrixData);
    console.log(`✅ Basic PDF created: ${basicPdfBuffer.length} bytes`);
    
    // 2. Comprehensive PDF Export
    console.log('\n📊 Creating comprehensive PDF export...');
    const comprehensivePdfBuffer = await exporter.comprehensiveExport(mockMatrixData);
    console.log(`✅ Comprehensive PDF created: ${comprehensivePdfBuffer.length} bytes`);
    
    // 3. Custom Configuration Export
    console.log('\n⚙️ Creating custom configured PDF export...');
    const customPdfBuffer = await exporter.exportMatrix(mockMatrixData, {
      paperSize: 'a4',
      includeHeader: true,
      includeSummary: true,
      includeMatrix: true,
      includeTaskDetails: true,
      includeStakeholderDetails: true,
      includeSignatures: true,
      pdfConfig: {
        ...defaultPDFConfig,
        includeTitle: true,
        includeSummary: true,
        pageOptions: {
          ...defaultPDFConfig.pageOptions,
          headerText: 'SCEX Website Redesign Project',
          footerText: 'Confidential - Internal Use Only',
        },
        legendConfig: {
          ...defaultPDFConfig.legendConfig,
          position: 'separate-page',
        },
      },
      orientation: 'landscape',
      quality: 'high',
      watermark: 'DRAFT',
    });
    console.log(`✅ Custom PDF created: ${customPdfBuffer.length} bytes`);
    
    // 4. Generate filename examples
    console.log('\n📝 Filename generation examples:');
    const filenames = [
      generatePDFFilename('Website Redesign', {}),
      generatePDFFilename('Website Redesign', {}),
    ];
    filenames.forEach(filename => console.log(`   - ${filename}`));
    
    // 5. Feature Summary
    console.log('\n🎉 PDF Export System Features:');
    console.log('   ✅ Professional title pages with SCEX branding');
    console.log('   ✅ Multi-page RACI matrices with proper pagination');
    console.log('   ✅ Colorized RACI roles with legend explanations');
    console.log('   ✅ Validation results and issue reporting');
    console.log('   ✅ Stakeholder workload analysis charts');
    console.log('   ✅ Executive summary with recommendations');
    console.log('   ✅ Signature pages for approvals');
    console.log('   ✅ Customizable headers, footers, and watermarks');
    console.log('   ✅ A4 landscape format optimized for printing');
    console.log('   ✅ Progress tracking during generation');
    console.log('   ✅ TypeScript type safety throughout');
    
    console.log('\n🎯 Integration Points:');
    console.log('   📦 Components: PDFExportButton, PDFPreview');
    console.log('   🔧 Core Engine: PDFExporter class with jsPDF');
    console.log('   🎨 Styling: SCEX brand colors and professional layouts');
    console.log('   📋 Templates: Modular page templates for flexibility');
    console.log('   ⚡ Performance: Efficient rendering with progress tracking');
    
    console.log('\n✨ Ready for production use in RACI Matrix Pro!');
    
  } catch (error) {
    console.error('❌ Demo failed:', error);
  }
}

// Example usage in a React component context
export const PDFExportUsageExample = `
// In a React component
import { PDFExportButton, PDFPreview } from '../components/export';

function ProjectExportPage({ matrixId, projectName, matrixData }) {
  return (
    <div className="export-section">
      <h2>Export Options</h2>
      
      {/* PDF Export Button with advanced options */}
      <PDFExportButton
        matrixId={matrixId}
        projectName={projectName}
        showAdvancedOptions={true}
        onExportComplete={(result) => {
          console.log('PDF exported:', result.fileName);
        }}
        onExportError={(error) => {
          console.error('Export failed:', error);
        }}
      />
      
      {/* PDF Preview Component */}
      <PDFPreview
        data={matrixData}
        showControls={true}
        onConfigChange={(config) => {
          console.log('Config updated:', config);
        }}
      />
    </div>
  );
}
`;

// Run demo if this file is executed directly
if (require.main === module) {
  demonstratePDFExport().catch(console.error);
}