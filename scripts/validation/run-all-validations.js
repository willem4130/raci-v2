#!/usr/bin/env node
// Master validation script - Runs all RACI Matrix Pro functionality validations
// Created: 2025-01-10 for RACI Matrix Pro session

const { execSync } = require('child_process');
const path = require('path');

console.log('🚀 RACI Matrix Pro - Complete Functionality Validation\n');
console.log('=' .repeat(60));

const validationScripts = [
  {
    name: 'RACI Matrix Core',
    script: 'validate-raci-matrix-core.js',
    description: 'Interactive matrix with drag & drop, bulk operations, TypeScript compliance'
  },
  {
    name: 'Stakeholder Management', 
    script: 'validate-stakeholder-management.js',
    description: 'Add, edit, delete, organize stakeholders with SCEX branding'
  },
  {
    name: 'Task Management',
    script: 'validate-task-management.js', 
    description: 'Complete task lifecycle management with status and priority'
  },
  {
    name: 'Comments System',
    script: 'validate-comments-system.js',
    description: 'Markdown-supported collaborative commenting system'
  },
  {
    name: 'Template System',
    script: 'validate-template-system.js',
    description: 'Robust template creation and management with gallery'
  },
  {
    name: 'Export System',
    script: 'validate-export-system.js',
    description: 'Foundation ready for CSV/PDF/Excel export functionality'
  }
];

let passedValidations = 0;
const results = [];

for (const validation of validationScripts) {
  console.log(`\n🔍 Running ${validation.name} validation...`);
  console.log(`📋 ${validation.description}`);
  console.log('-'.repeat(50));
  
  try {
    const scriptPath = path.join(__dirname, validation.script);
    execSync(`node "${scriptPath}"`, { 
      stdio: 'inherit',
      cwd: process.cwd()
    });
    
    passedValidations++;
    results.push({ ...validation, status: 'PASSED' });
    console.log(`✅ ${validation.name} validation PASSED`);
    
  } catch (error) {
    results.push({ ...validation, status: 'FAILED', error: error.message });
    console.error(`❌ ${validation.name} validation FAILED`);
    console.error(`Error: ${error.message}`);
  }
}

// Summary Report
console.log('\n' + '='.repeat(60));
console.log('📊 VALIDATION SUMMARY REPORT');
console.log('='.repeat(60));

results.forEach(result => {
  const status = result.status === 'PASSED' ? '✅' : '❌';
  console.log(`${status} ${result.name}: ${result.status}`);
});

console.log(`\n📈 Overall Results: ${passedValidations}/${validationScripts.length} validations passed`);

if (passedValidations === validationScripts.length) {
  console.log('\n🎉 ALL VALIDATIONS PASSED! 🎉');
  console.log('🚀 RACI Matrix Pro core functionality is validated and working!');
  console.log('\n✅ Validated Features:');
  console.log('  • Interactive RACI Matrix with drag & drop');
  console.log('  • Bulk operations (multi-select, copy/paste, delete)');
  console.log('  • Stakeholder management (CRUD operations)');
  console.log('  • Task management (complete lifecycle)');
  console.log('  • Comments system (markdown support)');
  console.log('  • Template system (creation & management)');
  console.log('  • Export system foundation (CSV/PDF/Excel ready)');
  console.log('  • SCEX branding consistency');
  console.log('  • TypeScript compliance');
  console.log('  • tRPC API integration');
  
  console.log('\n🎯 Ready for production deployment!');
} else {
  console.log(`\n⚠️  ${validationScripts.length - passedValidations} validation(s) failed`);
  console.log('🔧 Please review and fix the failed validations above');
  process.exit(1);
}

process.exit(0);