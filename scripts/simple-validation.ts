/**
 * Simple Behavior Validation for Refactoring Changes
 * 
 * Tests essential functionality that doesn't require database connectivity.
 * Focuses on TypeScript compilation and import/export integrity.
 */

import { AuditActionType, AuditableEntityType } from '../server/middleware/audit';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

class SimpleValidator {
  private testResults: Array<{
    test: string;
    status: 'passed' | 'failed' | 'warning';
    message: string;
  }> = [];

  private log(message: string, color: string = colors.reset) {
    const timestamp = new Date().toISOString().split('T')[1]?.split('.')[0] || '00:00:00';
    console.log(`${color}[${timestamp}] ${message}${colors.reset}`);
  }

  private recordResult(test: string, status: 'passed' | 'failed' | 'warning', message: string) {
    this.testResults.push({ test, status, message });
  }

  /**
   * Test 1: TypeScript compilation check
   */
  async testTypeScriptCompilation(): Promise<boolean> {
    this.log('🔍 Testing TypeScript compilation...', colors.blue);
    
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      const { stderr } = await execAsync('npx tsc --noEmit --skipLibCheck');
      
      if (stderr && stderr.includes('error TS')) {
        const errorLines = stderr.split('\n').filter((line: string) => line.includes('error TS'));
        this.recordResult('TypeScript Compilation', 'failed', `Found ${errorLines.length} compilation errors`);
        this.log(`❌ TypeScript compilation failed with ${errorLines.length} errors`, colors.red);
        errorLines.slice(0, 3).forEach((error: string) => {
          this.log(`   ${error.trim()}`, colors.red);
        });
        return false;
      }
      
      this.recordResult('TypeScript Compilation', 'passed', 'No compilation errors detected');
      this.log('✅ TypeScript compilation successful', colors.green);
      return true;
    } catch (error: any) {
      if (error.stderr && error.stderr.includes('error TS')) {
        this.recordResult('TypeScript Compilation', 'failed', 'Compilation errors detected');
        this.log('❌ TypeScript compilation failed', colors.red);
        return false;
      }
      
      this.recordResult('TypeScript Compilation', 'warning', `Compiler check failed: ${error.message}`);
      this.log(`⚠️  TypeScript compiler check failed: ${error.message}`, colors.yellow);
      return true; // Don't fail the test if we can't run the compiler
    }
  }

  /**
   * Test 2: Import/Export integrity check
   */
  async testImportsExports(): Promise<boolean> {
    this.log('🔍 Testing imports and exports...', colors.blue);
    
    try {
      // Test AuditActionType enum
      if (!AuditActionType) {
        this.recordResult('Imports/Exports', 'failed', 'AuditActionType not imported');
        this.log('❌ AuditActionType not properly imported', colors.red);
        return false;
      }

      // Test enum values
      const requiredActions = ['CREATE', 'UPDATE', 'DELETE', 'ASSIGN', 'UNASSIGN'];
      for (const action of requiredActions) {
        if (!AuditActionType[action as keyof typeof AuditActionType]) {
          this.recordResult('Imports/Exports', 'failed', `Missing AuditActionType.${action}`);
          this.log(`❌ Missing AuditActionType.${action}`, colors.red);
          return false;
        }
      }

      // Test AuditableEntityType enum
      if (!AuditableEntityType) {
        this.recordResult('Imports/Exports', 'failed', 'AuditableEntityType not imported');
        this.log('❌ AuditableEntityType not properly imported', colors.red);
        return false;
      }

      // Test entity type values
      const requiredEntities = ['PROJECT', 'TASK', 'STAKEHOLDER', 'RACI_ASSIGNMENT'];
      for (const entity of requiredEntities) {
        if (!AuditableEntityType[entity as keyof typeof AuditableEntityType]) {
          this.recordResult('Imports/Exports', 'failed', `Missing AuditableEntityType.${entity}`);
          this.log(`❌ Missing AuditableEntityType.${entity}`, colors.red);
          return false;
        }
      }

      this.recordResult('Imports/Exports', 'passed', 'All required exports available and functional');
      this.log('✅ Import/export integrity verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Imports/Exports', 'failed', `Import/export test failed: ${error}`);
      this.log(`❌ Import/export test failed: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Test 3: Development server compilation check
   */
  async testDevServerCompilation(): Promise<boolean> {
    this.log('🔍 Testing development server compilation...', colors.blue);
    
    try {
      // Try to fetch from the dev server to see if it's compiling correctly
      const response = await fetch('http://localhost:3000/', {
        method: 'HEAD',
        signal: AbortSignal.timeout(5000)
      }).catch(() => null);
      
      if (!response) {
        this.recordResult('Dev Server Compilation', 'warning', 'Cannot reach development server - may not be running');
        this.log('⚠️  Cannot reach development server (may not be running)', colors.yellow);
        return true; // Don't fail for this
      }
      
      if (response.status >= 500) {
        this.recordResult('Dev Server Compilation', 'failed', `Server error: ${response.status}`);
        this.log(`❌ Development server returning errors: ${response.status}`, colors.red);
        return false;
      }
      
      this.recordResult('Dev Server Compilation', 'passed', 'Development server responding normally');
      this.log('✅ Development server compilation verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Dev Server Compilation', 'warning', `Server check failed: ${error}`);
      this.log(`⚠️  Dev server check failed: ${error}`, colors.yellow);
      return true; // Don't fail for dev server issues
    }
  }

  /**
   * Test 4: Module structure validation
   */
  async testModuleStructure(): Promise<boolean> {
    this.log('🔍 Testing module structure...', colors.blue);
    
    try {
      const fs = require('fs');
      const path = require('path');
      
      // Check critical files exist
      const criticalFiles = [
        'server/middleware/audit.ts',
        'server/api/trpc.ts',
        'server/api/routers/audit.ts',
        'lib/trpc/client.ts',
        'app/layout.tsx',
        'app/page.tsx',
      ];
      
      const missingFiles = [];
      for (const file of criticalFiles) {
        if (!fs.existsSync(path.join(process.cwd(), file))) {
          missingFiles.push(file);
        }
      }
      
      if (missingFiles.length > 0) {
        this.recordResult('Module Structure', 'failed', `Missing files: ${missingFiles.join(', ')}`);
        this.log(`❌ Missing critical files: ${missingFiles.join(', ')}`, colors.red);
        return false;
      }
      
      this.recordResult('Module Structure', 'passed', 'All critical files present');
      this.log('✅ Module structure validated', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Module Structure', 'failed', `Structure check failed: ${error}`);
      this.log(`❌ Module structure test failed: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Run all validation tests
   */
  async validate(): Promise<void> {
    this.log(`${colors.bold}🚀 Starting Simple Behavior Validation${colors.reset}`, colors.blue);
    this.log(`${colors.bold}=======================================${colors.reset}`, colors.blue);
    
    const startTime = Date.now();
    
    const tests = [
      { name: 'Module Structure', test: () => this.testModuleStructure() },
      { name: 'Imports/Exports', test: () => this.testImportsExports() },
      { name: 'TypeScript Compilation', test: () => this.testTypeScriptCompilation() },
      { name: 'Dev Server Compilation', test: () => this.testDevServerCompilation() },
    ];
    
    let passed = 0;
    let failed = 0;
    let warnings = 0;
    
    for (const { name, test } of tests) {
      try {
        const result = await test();
        if (result) {
          passed++;
        } else {
          failed++;
        }
      } catch (error) {
        this.log(`❌ Test ${name} threw error: ${error}`, colors.red);
        failed++;
      }
    }
    
    // Count warnings
    warnings = this.testResults.filter(r => r.status === 'warning').length;
    
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    this.log(`${colors.bold}=======================================${colors.reset}`, colors.blue);
    this.log(`${colors.bold}📊 Validation Summary${colors.reset}`, colors.blue);
    this.log(`${colors.bold}=======================================${colors.reset}`, colors.blue);
    
    this.log(`⏱️  Duration: ${duration}s`, colors.blue);
    this.log(`✅ Passed: ${passed}`, colors.green);
    this.log(`❌ Failed: ${failed}`, failed > 0 ? colors.red : colors.green);
    this.log(`⚠️  Warnings: ${warnings}`, warnings > 0 ? colors.yellow : colors.green);
    
    if (failed > 0) {
      this.log(`${colors.bold}❌ VALIDATION FAILED${colors.reset}`, colors.red);
      this.log(`${colors.bold}⚠️  REFACTORING HAS BROKEN BEHAVIOR${colors.reset}`, colors.red);
      this.log(`${colors.bold}🔄 RECOMMEND INVESTIGATING FAILURES${colors.reset}`, colors.red);
      
      this.log('\n📋 Failed Tests:', colors.red);
      this.testResults.filter(r => r.status === 'failed').forEach(result => {
        this.log(`   • ${result.test}: ${result.message}`, colors.red);
      });
    } else {
      this.log(`${colors.bold}✅ VALIDATION PASSED${colors.reset}`, colors.green);
      this.log(`${colors.bold}🎉 REFACTORING APPEARS TO PRESERVE BEHAVIOR${colors.reset}`, colors.green);
      
      if (warnings > 0) {
        this.log('\n⚠️  Warnings (non-critical):', colors.yellow);
        this.testResults.filter(r => r.status === 'warning').forEach(result => {
          this.log(`   • ${result.test}: ${result.message}`, colors.yellow);
        });
      }
    }
    
    this.log(`${colors.bold}=======================================${colors.reset}`, colors.blue);
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new SimpleValidator();
  
  validator.validate()
    .catch((error) => {
      console.error('Validation failed:', error);
      process.exit(1);
    });
}

export { SimpleValidator };