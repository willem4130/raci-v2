// Jest setup file for RACI Matrix Pro
// Global test configuration and utilities

// Extend expect with custom matchers if needed
// import '@testing-library/jest-dom';

// Mock environment variables
process.env.NODE_ENV = 'test';

// Set up global test utilities
global.console = {
  ...console,
  // Silence console.log in tests unless explicitly needed
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Global test timeout
jest.setTimeout(10000);