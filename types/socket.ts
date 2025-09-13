/**
 * Socket.io Event Definitions for RACI Matrix Real-time Collaboration
 * 
 * Comprehensive type-safe event system for WebSocket communication
 * including matrix updates, user presence, and connection management.
 */

// Core Matrix Event Types
export interface MatrixUpdate {
  matrixId: string;
  assignmentId: string;
  role: 'R' | 'A' | 'C' | 'I' | null;
  userId: string;
  userName: string;
  timestamp: string;
}

export interface MatrixData {
  matrixId: string;
  title: string;
  description?: string;
  assignments: MatrixAssignment[];
  lastModified: string;
}

export interface MatrixAssignment {
  id: string;
  activityId: string;
  roleId: string;
  role: 'R' | 'A' | 'C' | 'I' | null;
  activityName: string;
  roleName: string;
}

// User Presence & Cursor Types
export interface UserPresence {
  userId: string;
  userName: string;
  email?: string;
  avatar?: string;
  cursor?: CursorPosition;
  lastSeen: string;
  status: 'online' | 'away' | 'offline';
}

export interface CursorPosition {
  x: number;
  y: number;
  assignmentId?: string;
  element?: string;
}

// Room and Connection Types
export interface RoomInfo {
  matrixId: string;
  connectedUsers: UserPresence[];
  totalConnections: number;
  lastActivity: string;
}

export interface ConnectionStatus {
  connected: boolean;
  reconnecting: boolean;
  latency: number;
  error?: string;
}

// Authentication Types
export interface AuthData {
  token: string;
  userId: string;
  userName: string;
  email?: string;
}

// Error Types
export interface SocketError {
  type: 'connection' | 'authentication' | 'matrix' | 'presence' | 'room';
  message: string;
  code?: string;
  timestamp: string;
  retryable: boolean;
}

// Server to Client Events
export interface ServerToClientEvents {
  // Matrix Events
  'matrix:updated': (data: MatrixUpdate) => void;
  'matrix:sync': (data: MatrixData) => void;
  'matrix:conflict': (data: { update: MatrixUpdate; conflictWith: MatrixUpdate }) => void;
  
  // User Presence Events  
  'user:joined': (user: UserPresence) => void;
  'user:left': (userId: string) => void;
  'user:presence': (user: UserPresence) => void;
  'user:cursor': (data: { userId: string; cursor: CursorPosition }) => void;
  
  // Room Events
  'room:info': (info: RoomInfo) => void;
  'room:joined': (matrixId: string) => void;
  'room:left': (matrixId: string) => void;
  
  // Connection Events
  'connection:status': (status: ConnectionStatus) => void;
  'heartbeat': () => void;
  
  // Error Events
  'error': (error: SocketError) => void;
  'authentication:failed': (reason: string) => void;
}

// Client to Server Events
export interface ClientToServerEvents {
  // Authentication
  'authenticate': (auth: AuthData, callback: (success: boolean, error?: string) => void) => void;
  
  // Matrix Events
  'matrix:join': (matrixId: string, callback: (success: boolean, data?: MatrixData) => void) => void;
  'matrix:leave': (matrixId: string) => void;
  'matrix:update': (update: MatrixUpdate, callback: (success: boolean, conflict?: MatrixUpdate) => void) => void;
  'matrix:get': (matrixId: string, callback: (data?: MatrixData, error?: string) => void) => void;
  
  // User Presence
  'presence:update': (presence: Partial<UserPresence>) => void;
  'cursor:move': (cursor: CursorPosition) => void;
  'cursor:hide': () => void;
  
  // Connection Management
  'heartbeat': () => void;
  'ping': (callback: (latency: number) => void) => void;
}

// Inter-server Events (for scaling)
export interface InterServerEvents {
  'user:broadcast': (userId: string, event: string, data: any) => void;
  'room:broadcast': (matrixId: string, event: string, data: any) => void;
}

// Socket Data (attached to each socket connection)
export interface SocketData {
  userId: string;
  userName: string;
  email?: string;
  matrixRooms: Set<string>;
  lastActivity: Date;
  authenticated: boolean;
}

// Utility Types for Event Handling
export type EventCallback<T = any> = (data: T) => void;
export type EventCallbackWithAck<T = any, R = boolean> = (data: T, callback: (result: R) => void) => void;

// Rate Limiting Configuration
export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  message: string;
}

// Server Configuration
export interface SocketConfig {
  cors: {
    origin: string | string[];
    credentials: boolean;
  };
  rateLimit: {
    matrix: RateLimitConfig;
    presence: RateLimitConfig;
    general: RateLimitConfig;
  };
  heartbeat: {
    interval: number;
    timeout: number;
  };
  rooms: {
    maxUsersPerRoom: number;
    cleanupInterval: number;
  };
}

// Client Hook Configuration
export interface UseSocketConfig {
  autoConnect?: boolean;
  reconnection?: boolean;
  reconnectionAttempts?: number;
  reconnectionDelay?: number;
  timeout?: number;
}

// Matrix Collaboration State
export interface MatrixCollaboration {
  matrix: MatrixData | null;
  users: UserPresence[];
  cursors: Map<string, CursorPosition>;
  connected: boolean;
  loading: boolean;
  error: string | null;
  lastUpdate: string | null;
}

// Export missing event types that tests expect
export type MatrixUpdateEvent = MatrixUpdate;
export type PresenceEvent = UserPresence;
export type CollaborationEvent = MatrixUpdate | UserPresence;
export type SocketEvents = ServerToClientEvents & ClientToServerEvents;