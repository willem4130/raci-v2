# Testing Guide for RACI Matrix Pro

This document provides comprehensive guidance on testing practices, setup, and execution for the RACI Matrix Pro application.

## Table of Contents

- [Test Structure](#test-structure)
- [Running Tests](#running-tests)
- [Coverage Targets](#coverage-targets)
- [Writing Tests](#writing-tests)
- [CI/CD Integration](#cicd-integration)
- [Debugging Tests](#debugging-tests)
- [Quick Wins](#quick-wins)

## Test Structure

The project uses a structured approach to testing with clear separation between different test types:

```
├── __tests__/
│   └── integration/           # Integration tests
│       ├── raci-matrix.test.ts
│       └── raci-matrix-simple.test.ts
├── lib/
│   └── raci/
│       └── validation-engine.test.ts    # Unit tests
├── server/
│   └── db/repositories/__tests__/       # Repository tests
│       └── project.repository.test.ts
├── jest.config.js             # Jest configuration
├── jest.setup.js              # Test setup and globals
└── docs/TESTING.md            # This file
```

### Test Categories

1. **Unit Tests** (`unit` project)
   - Located in: `lib/**/*.test.ts`, `server/**/*.test.ts`
   - Focus: Individual functions, classes, and modules
   - Fast execution, no external dependencies
   - Coverage target: 80%+

2. **Integration Tests** (`integration` project)
   - Located in: `__tests__/integration/**/*.test.ts`
   - Focus: Component interactions, database operations, API endpoints
   - May require database connections and external services
   - Coverage target: 70%+

## Running Tests

### Available Commands

```bash
# Run all tests
npm test

# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Watch mode for development
npm run test:watch
npm run test:unit:watch

# Coverage reports
npm run test:coverage
npm run test:coverage:unit
npm run test:coverage:integration

# CI/CD optimized runs
npm run test:ci
npm run test:ci:unit
npm run test:ci:integration

# Debug tests
npm run test:debug
```

### Development Workflow

1. **During development**: Use watch mode for rapid feedback
   ```bash
   npm run test:unit:watch
   ```

2. **Before committing**: Run full test suite with coverage
   ```bash
   npm run test:coverage
   ```

3. **CI/CD**: Automated runs use optimized commands
   ```bash
   npm run test:ci
   ```

## Coverage Targets

### Global Targets
- **Branches**: 70%
- **Functions**: 70%
- **Lines**: 70%
- **Statements**: 70%

### Component-Specific Targets
- **Core business logic** (validation engine): 90%+
- **API routes**: 80%+
- **Database repositories**: 85%+
- **Utility functions**: 75%+
- **UI components**: 60%+

### Coverage Reports

Coverage reports are generated in multiple formats:
- **Console**: Real-time feedback during development
- **LCOV**: For CI/CD and external tools (codecov)
- **HTML**: Detailed browsable reports in `coverage/` directory

```bash
# Generate and view HTML coverage report
npm run test:coverage
open coverage/lcov-report/index.html
```

## Writing Tests

### Test File Naming

- Unit tests: `*.test.ts` (alongside source files)
- Integration tests: `*.test.ts` (in `__tests__/integration/`)
- Test utilities: `*.test-utils.ts`

### Best Practices

1. **Descriptive test names**: Use `should` statements
   ```typescript
   test('should validate assignment with valid single Accountable', () => {
     // Test implementation
   });
   ```

2. **Arrange-Act-Assert pattern**:
   ```typescript
   test('should create project successfully', async () => {
     // Arrange
     const projectData = { name: 'Test Project' };
     
     // Act
     const result = await projectService.create(projectData);
     
     // Assert
     expect(result).toHaveProperty('id');
     expect(result.name).toBe('Test Project');
   });
   ```

3. **Use test factories** for consistent test data:
   ```typescript
   function createTestMatrix(overrides = {}) {
     return {
       id: randomUUID(),
       name: 'Test Matrix',
       ...overrides
     };
   }
   ```

4. **Group related tests** using `describe` blocks:
   ```typescript
   describe('ValidationEngine', () => {
     describe('validateAssignment', () => {
       test('should handle valid assignments', () => {});
       test('should detect violations', () => {});
     });
   });
   ```

### Unit Test Guidelines

- Mock external dependencies
- Test edge cases and error conditions
- Keep tests isolated and independent
- Use `beforeEach`/`afterEach` for setup/cleanup

### Integration Test Guidelines

- Test realistic scenarios
- Use test database for data operations
- Clean up after tests
- Consider performance impact

## CI/CD Integration

### GitHub Actions Workflow

The CI pipeline includes:

1. **Lint & Type Check**: Code quality validation
2. **Unit Tests**: Fast feedback on core logic
3. **Integration Tests**: Database and API testing
4. **Build Test**: Ensure application compiles
5. **Security Audit**: npm audit for vulnerabilities

### Pipeline Configuration

- **Node.js Version**: 18 (LTS)
- **Test Database**: PostgreSQL 15
- **Coverage Upload**: Codecov integration
- **Parallel Execution**: Jobs run concurrently for speed

### Environment Variables

Required for CI/CD:
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/raci_test
NODE_ENV=test
```

## Debugging Tests

### Debug Mode

Run tests with Node.js debugger:
```bash
npm run test:debug
```

Then attach your debugger to the Node.js process.

### Common Issues

1. **Import/Module Errors**:
   - Check `moduleNameMapper` in `jest.config.js`
   - Verify `tsconfig.json` paths
   - Ensure proper TypeScript compilation

2. **Database Connection Issues**:
   - Verify `DATABASE_URL` environment variable
   - Check database server status
   - Review migration status

3. **Async Test Issues**:
   - Use `await` for async operations
   - Increase `testTimeout` if needed
   - Handle promise rejections properly

### Useful Debug Commands

```bash
# Run specific test file
npx jest lib/raci/validation-engine.test.ts

# Run tests matching pattern
npx jest --testNamePattern="should validate"

# Verbose output
npx jest --verbose

# Run tests in band (sequential)
npx jest --runInBand
```

## Quick Wins

Based on current test analysis, here are immediate improvement opportunities:

### 1. Fix Existing Test Failures (High Priority)

The validation engine tests have 2 failing tests due to assertion issues:
- `getConflicts` tests expect specific counts but get different results
- Review test expectations vs. actual behavior

**Action**: Update test assertions to match correct behavior or fix the validation logic.

### 2. Increase Integration Test Coverage (Medium Priority)

Current integration tests are failing due to module import issues:
- ESM/CommonJS compatibility problems with superjson
- Missing test database setup

**Action**: 
- Fix module configuration in Jest
- Add proper test database seeding
- Create integration test utilities

### 3. Add API Route Tests (Medium Priority)

No tests currently exist for tRPC routes:
- Create tests for all API endpoints
- Test authentication and authorization
- Validate request/response schemas

**Action**: Add `__tests__/api/` directory with comprehensive API tests.

### 4. Performance Test Optimization (Low Priority)

Current performance test takes 284ms for large datasets:
- Optimize for faster execution
- Add memory usage assertions
- Test with realistic data volumes

**Action**: Review performance test implementations and add benchmarks.

### 5. Add E2E Test Framework (Future Enhancement)

Consider adding Playwright or Cypress for end-to-end testing:
- User workflow testing
- Browser compatibility
- Visual regression testing

## Commands Summary

| Command | Purpose | When to Use |
|---------|---------|-------------|
| `npm test` | All tests | Before committing |
| `npm run test:unit` | Unit tests only | During development |
| `npm run test:integration` | Integration tests | API/DB changes |
| `npm run test:watch` | Watch mode | Active development |
| `npm run test:coverage` | Coverage report | Code review |
| `npm run test:ci` | CI optimized | Automated pipelines |
| `npm run test:debug` | Debug mode | Troubleshooting |

## Configuration Files

- `jest.config.js`: Main Jest configuration with projects
- `jest.setup.js`: Global test setup and utilities
- `.github/workflows/ci.yml`: CI/CD pipeline configuration
- `tsconfig.json`: TypeScript configuration for tests

---

For questions or improvements to this testing guide, please create an issue or submit a pull request.