// Jest setup file for RACI Matrix Pro
// Global test configuration and utilities

// Extend expect with custom matchers
require('@testing-library/jest-dom');

// Mock superjson to avoid ES module issues
jest.mock('superjson', () => ({
  default: {
    stringify: JSON.stringify,
    parse: JSON.parse,
    serialize: (obj) => ({ json: obj, meta: {} }),
    deserialize: (obj) => obj.json || obj,
  },
  stringify: JSON.stringify,
  parse: JSON.parse,
  serialize: (obj) => ({ json: obj, meta: {} }),
  deserialize: (obj) => obj.json || obj,
}));

// Mock uuid to avoid ES module issues
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'mock-uuid-v4'),
  v1: jest.fn(() => 'mock-uuid-v1'),
  NIL: '00000000-0000-0000-0000-000000000000',
}));

// Mock Request and Response for Node.js environment
global.Request = class Request {
  constructor(url, init) {
    this.url = url;
    this.method = init?.method || 'GET';
    this.headers = new Headers(init?.headers);
    this.body = init?.body;
  }
};

global.Response = class Response {
  constructor(body, init) {
    this.body = body;
    this.status = init?.status || 200;
    this.statusText = init?.statusText || 'OK';
    this.headers = new Headers(init?.headers);
  }
  
  async json() {
    return JSON.parse(this.body);
  }
  
  async text() {
    return this.body;
  }
};

global.Headers = class Headers {
  constructor(init) {
    this.map = new Map();
    if (init) {
      if (init instanceof Headers) {
        this.map = new Map(init.map);
      } else if (Array.isArray(init)) {
        init.forEach(([key, value]) => this.map.set(key.toLowerCase(), value));
      } else {
        Object.entries(init).forEach(([key, value]) => this.map.set(key.toLowerCase(), value));
      }
    }
  }
  
  get(name) {
    return this.map.get(name.toLowerCase());
  }
  
  set(name, value) {
    this.map.set(name.toLowerCase(), value);
  }
  
  has(name) {
    return this.map.has(name.toLowerCase());
  }
  
  delete(name) {
    this.map.delete(name.toLowerCase());
  }
  
  entries() {
    return this.map.entries();
  }
};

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