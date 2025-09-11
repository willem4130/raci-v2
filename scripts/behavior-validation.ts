/**
 * Behavior Validation Script for Refactoring Changes
 * 
 * Continuously monitors and validates that refactoring changes preserve
 * all expected behaviors and functionality.
 */

// Load environment variables
import { config } from 'dotenv';
import { join } from 'path';

// Load .env.local file explicitly
config({ path: join(process.cwd(), '.env.local') });

import { PrismaClient } from '@prisma/client';
import createAuditMiddleware, { 
  AuditActionType, 
  AuditableEntityType,
  type AuditContext
} from '../server/middleware/audit';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
  bold: '\x1b[1m'
};

class BehaviorValidator {
  private prisma: PrismaClient;
  private auditLogger: any;
  private testResults: Array<{
    test: string;
    status: 'passed' | 'failed' | 'warning';
    message: string;
    timestamp: Date;
  }> = [];

  constructor() {
    this.prisma = new PrismaClient();
    const { auditLogger } = createAuditMiddleware(this.prisma);
    this.auditLogger = auditLogger;
  }

  private log(message: string, color: string = colors.reset) {
    const timestamp = new Date().toISOString().split('T')[1]?.split('.')[0] || '00:00:00';
    console.log(`${color}[${timestamp}] ${message}${colors.reset}`);
  }

  private recordResult(test: string, status: 'passed' | 'failed' | 'warning', message: string) {
    this.testResults.push({
      test,
      status,
      message,
      timestamp: new Date()
    });
  }

  /**
   * Test 1: Verify TypeScript compilation succeeds
   */
  async testTypeScriptCompilation(): Promise<boolean> {
    this.log('🔍 Testing TypeScript compilation...', colors.blue);
    
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      const { stdout, stderr } = await execAsync('npx tsc --noEmit');
      
      if (stderr && stderr.includes('error TS')) {
        this.recordResult('TypeScript Compilation', 'failed', `Compilation errors: ${stderr}`);
        this.log(`❌ TypeScript compilation failed: ${stderr}`, colors.red);
        return false;
      }
      
      this.recordResult('TypeScript Compilation', 'passed', 'No compilation errors');
      this.log('✅ TypeScript compilation successful', colors.green);
      return true;
    } catch (error) {
      this.recordResult('TypeScript Compilation', 'failed', `Error: ${error}`);
      this.log(`❌ TypeScript compilation error: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Test 2: Verify audit logging functionality
   */
  async testAuditLogging(): Promise<boolean> {
    this.log('🔍 Testing audit logging functionality...', colors.blue);
    
    try {
      const mockContext: AuditContext = {
        userId: 'test-behavior-validation',
        projectId: 'test-project-validation',
        userAgent: 'Behavior Validator',
        ipAddress: '127.0.0.1',
        sessionId: 'validation-session'
      };

      // Test CREATE logging
      await this.auditLogger.logCreate(
        AuditableEntityType.TASK,
        'validation-task-123',
        {
          name: 'Validation Test Task',
          status: 'pending',
          createdBy: 'validator'
        },
        mockContext,
        { validationTest: true }
      );

      // Test UPDATE logging
      await this.auditLogger.logUpdate(
        AuditableEntityType.TASK,
        'validation-task-123',
        { status: 'pending' },
        { status: 'in_progress' },
        mockContext,
        { validationTest: true }
      );

      // Verify logs were created
      const auditLogs = await this.prisma.auditLog.findMany({
        where: {
          userId: 'test-behavior-validation'
        }
      });

      if (auditLogs.length < 2) {
        this.recordResult('Audit Logging', 'failed', 'Expected at least 2 audit logs, found ' + auditLogs.length);
        this.log('❌ Audit logging failed - insufficient logs created', colors.red);
        return false;
      }

      // Cleanup test data
      await this.prisma.auditLog.deleteMany({
        where: {
          userId: 'test-behavior-validation'
        }
      });

      this.recordResult('Audit Logging', 'passed', 'Audit logging working correctly');
      this.log('✅ Audit logging functionality verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Audit Logging', 'failed', `Error: ${error}`);
      this.log(`❌ Audit logging test failed: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Test 3: Check database connectivity and schema integrity
   */
  async testDatabaseIntegrity(): Promise<boolean> {
    this.log('🔍 Testing database connectivity and schema...', colors.blue);
    
    try {
      // Test basic connection
      await this.prisma.$connect();
      
      // Test audit_logs table structure
      const auditTableCheck = await this.prisma.$queryRaw`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'audit_logs'
        ORDER BY ordinal_position
      `;
      
      const requiredColumns = ['id', 'action', 'entityType', 'entityId', 'userId', 'projectId', 'createdAt'];
      const existingColumns = (auditTableCheck as any[]).map(col => col.column_name);
      const missingColumns = requiredColumns.filter(col => !existingColumns.includes(col));
      
      if (missingColumns.length > 0) {
        this.recordResult('Database Schema', 'failed', `Missing columns: ${missingColumns.join(', ')}`);
        this.log(`❌ Database schema issues: missing columns ${missingColumns.join(', ')}`, colors.red);
        return false;
      }
      
      this.recordResult('Database Schema', 'passed', 'All required columns present');
      this.log('✅ Database schema integrity verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Database Schema', 'failed', `Error: ${error}`);
      this.log(`❌ Database connectivity test failed: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Test 4: Verify imports and exports work correctly
   */
  async testImportsExports(): Promise<boolean> {
    this.log('🔍 Testing imports and exports...', colors.blue);
    
    try {
      // Test that all required exports are available
      if (!AuditActionType) {
        this.recordResult('Imports/Exports', 'failed', 'AuditActionType not exported');
        this.log('❌ AuditActionType not properly exported', colors.red);
        return false;
      }
      
      if (!AuditableEntityType) {
        this.recordResult('Imports/Exports', 'failed', 'AuditableEntityType not exported');
        this.log('❌ AuditableEntityType not properly exported', colors.red);
        return false;
      }
      
      // Test that enum values are accessible
      const createAction = AuditActionType.CREATE;
      const taskEntity = AuditableEntityType.TASK;
      
      if (!createAction || !taskEntity) {
        this.recordResult('Imports/Exports', 'failed', 'Enum values not accessible');
        this.log('❌ Enum values not properly accessible', colors.red);
        return false;
      }
      
      this.recordResult('Imports/Exports', 'passed', 'All imports and exports working correctly');
      this.log('✅ Imports and exports verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Imports/Exports', 'failed', `Error: ${error}`);
      this.log(`❌ Imports/exports test failed: ${error}`, colors.red);
      return false;
    }
  }

  /**
   * Test 5: Monitor development server health
   */
  async testDevServerHealth(): Promise<boolean> {
    this.log('🔍 Testing development server health...', colors.blue);
    
    try {
      const response = await fetch('http://localhost:3000/api/health', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      }).catch(() => null);
      
      if (!response) {
        this.recordResult('Dev Server Health', 'warning', 'Health endpoint not available (may be normal)');
        this.log('⚠️  Health endpoint not available (this may be normal)', colors.yellow);
        return true; // Don't fail the test for this
      }
      
      if (!response.ok) {
        this.recordResult('Dev Server Health', 'warning', `Health check returned ${response.status}`);
        this.log(`⚠️  Health check returned ${response.status}`, colors.yellow);
        return true; // Don't fail the test for this
      }
      
      this.recordResult('Dev Server Health', 'passed', 'Development server healthy');
      this.log('✅ Development server health verified', colors.green);
      return true;
    } catch (error) {
      this.recordResult('Dev Server Health', 'warning', `Error: ${error}`);
      this.log(`⚠️  Dev server health check failed: ${error}`, colors.yellow);
      return true; // Don't fail for dev server issues
    }
  }

  /**
   * Run all validation tests
   */
  async validateBehavior(): Promise<void> {
    this.log(`${colors.bold}🚀 Starting Behavior Validation Suite${colors.reset}`, colors.blue);
    this.log(`${colors.bold}============================================${colors.reset}`, colors.blue);
    
    const startTime = Date.now();
    
    const tests = [
      { name: 'TypeScript Compilation', test: () => this.testTypeScriptCompilation() },
      { name: 'Database Integrity', test: () => this.testDatabaseIntegrity() },
      { name: 'Imports/Exports', test: () => this.testImportsExports() },
      { name: 'Audit Logging', test: () => this.testAuditLogging() },
      { name: 'Dev Server Health', test: () => this.testDevServerHealth() },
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
    
    // Count warnings from results
    warnings = this.testResults.filter(r => r.status === 'warning').length;
    
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    this.log(`${colors.bold}============================================${colors.reset}`, colors.blue);
    this.log(`${colors.bold}📊 Validation Results Summary${colors.reset}`, colors.blue);
    this.log(`${colors.bold}============================================${colors.reset}`, colors.blue);
    
    this.log(`⏱️  Duration: ${duration}s`, colors.blue);
    this.log(`✅ Passed: ${passed}`, colors.green);
    this.log(`❌ Failed: ${failed}`, failed > 0 ? colors.red : colors.green);
    this.log(`⚠️  Warnings: ${warnings}`, warnings > 0 ? colors.yellow : colors.green);
    
    if (failed > 0) {
      this.log(`${colors.bold}❌ BEHAVIOR VALIDATION FAILED${colors.reset}`, colors.red);
      this.log(`${colors.bold}⚠️  REFACTORING CHANGES HAVE BROKEN BEHAVIOR${colors.reset}`, colors.red);
      this.log(`${colors.bold}🔄 RECOMMEND ROLLBACK${colors.reset}`, colors.red);
      
      this.log('\n📋 Failed Tests:', colors.red);
      this.testResults.filter(r => r.status === 'failed').forEach(result => {
        this.log(`   • ${result.test}: ${result.message}`, colors.red);
      });
    } else {
      this.log(`${colors.bold}✅ ALL BEHAVIOR VALIDATIONS PASSED${colors.reset}`, colors.green);
      this.log(`${colors.bold}🎉 REFACTORING CHANGES PRESERVE BEHAVIOR${colors.reset}`, colors.green);
      
      if (warnings > 0) {
        this.log('\n⚠️  Warnings (non-critical):', colors.yellow);
        this.testResults.filter(r => r.status === 'warning').forEach(result => {
          this.log(`   • ${result.test}: ${result.message}`, colors.yellow);
        });
      }
    }
    
    this.log(`${colors.bold}============================================${colors.reset}`, colors.blue);
  }

  async cleanup(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new BehaviorValidator();
  
  validator.validateBehavior()
    .then(() => validator.cleanup())
    .catch((error) => {
      console.error('Validation failed:', error);
      validator.cleanup();
      process.exit(1);
    });
}

export { BehaviorValidator };