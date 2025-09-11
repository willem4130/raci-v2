// Jest setup file for RACI Matrix Pro
// Global test configuration and utilities

// Extend expect with custom matchers
import '@testing-library/jest-dom';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/raci_v2_test';
process.env.NEXTAUTH_SECRET = 'test-secret';
process.env.NEXTAUTH_URL = 'http://localhost:3000';

// Mock Next.js router
jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
    pathname: '/',
    query: {},
    asPath: '/',
  }),
}));

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
    refresh: jest.fn(),
    pathname: '/',
    searchParams: new URLSearchParams(),
  }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

// Mock WebSocket/Socket.IO for real-time features
global.WebSocket = jest.fn();

// Mock File API for CSV uploads
Object.defineProperty(global, 'File', {
  value: class File {
    constructor(bits, name, options = {}) {
      this.bits = bits;
      this.name = name;
      this.type = options.type || '';
      this.size = bits.reduce((acc, bit) => acc + bit.length, 0);
      this.lastModified = Date.now();
    }
  },
});

// Mock URL.createObjectURL for file handling
Object.defineProperty(global.URL, 'createObjectURL', {
  value: jest.fn(() => 'mocked-url'),
});

Object.defineProperty(global.URL, 'revokeObjectURL', {
  value: jest.fn(),
});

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

// Mock IntersectionObserver
global.IntersectionObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Global test timeout
jest.setTimeout(30000);

// Custom test utilities
global.createMockUser = () => ({
  id: 'test-user-id',
  email: 'test@example.com',
  name: 'Test User',
  role: 'user',
});

global.createMockProject = () => ({
  id: 'test-project-id',
  name: 'Test Project',
  description: 'A test project',
  status: 'planning',
  organizationId: 'test-org-id',
  createdById: 'test-user-id',
  createdAt: new Date(),
  updatedAt: new Date(),
});

global.createMockTask = () => ({
  id: 'test-task-id',
  name: 'Test Task',
  description: 'A test task',
  status: 'pending',
  priority: 'medium',
  projectId: 'test-project-id',
  createdAt: new Date(),
  updatedAt: new Date(),
});

global.createMockStakeholder = () => ({
  id: 'test-stakeholder-id',
  name: 'Test Stakeholder',
  email: 'stakeholder@example.com',
  role: 'Team Member',
  department: 'Engineering',
  projectId: 'test-project-id',
  createdAt: new Date(),
  updatedAt: new Date(),
});

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks();
});