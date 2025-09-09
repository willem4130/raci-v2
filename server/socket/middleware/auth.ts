/**
 * Socket.io Authentication Middleware
 * 
 * Secure authentication for WebSocket connections with JWT token validation,
 * session management, and comprehensive security checks.
 */

import { Socket } from 'socket.io';
import { 
  ClientToServerEvents, 
  ServerToClientEvents, 
  InterServerEvents, 
  SocketData,
  AuthData,
  SocketError 
} from '@/types/socket';

// Type for Socket.io socket with our data
type AuthSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

// Authentication configuration
const AUTH_CONFIG = {
  tokenExpiry: 24 * 60 * 60 * 1000, // 24 hours
  maxConcurrentSessions: 5,
  requireEmailVerification: false,
  allowedOrigins: process.env.NODE_ENV === 'production' 
    ? [process.env.NEXTAUTH_URL || 'https://yourdomain.com']
    : ['http://localhost:3000', 'http://127.0.0.1:3000'],
};

// Session store (in production, use Redis or database)
const activeSessions = new Map<string, {
  userId: string;
  userName: string;
  email?: string;
  connectedAt: Date;
  lastActivity: Date;
  socketIds: Set<string>;
}>();

/**
 * Mock JWT token validation (replace with your actual JWT library)
 * In production, use jsonwebtoken or your authentication provider
 */
function validateJWT(token: string): { 
  valid: boolean; 
  payload?: { userId: string; userName: string; email?: string; exp?: number } 
} {
  try {
    // Mock validation - replace with actual JWT verification
    // const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // For demo purposes, we'll create a mock payload from a simple token
    if (!token || token.length < 10) {
      return { valid: false };
    }

    // Mock token format: "user_${userId}_${userName}_${timestamp}"
    const parts = token.split('_');
    if (parts.length < 4 || parts[0] !== 'user') {
      return { valid: false };
    }

    const userId = parts[1]!;
    const userName = parts[2]!;
    const timestamp = parseInt(parts[3]!);
    
    // Check if token is expired (mock expiry check)
    if (Date.now() - timestamp > AUTH_CONFIG.tokenExpiry) {
      return { valid: false };
    }

    return {
      valid: true,
      payload: {
        userId,
        userName,
        email: `${userName}@example.com`, // Mock email
        exp: Math.floor((timestamp + AUTH_CONFIG.tokenExpiry) / 1000)
      }
    };
  } catch (error) {
    console.error('JWT validation error:', error);
    return { valid: false };
  }
}

/**
 * Check if user has too many concurrent sessions
 */
function checkConcurrentSessions(userId: string): boolean {
  const userSessions = Array.from(activeSessions.values()).filter(
    session => session.userId === userId
  );
  
  return userSessions.length < AUTH_CONFIG.maxConcurrentSessions;
}

/**
 * Add user session
 */
function addUserSession(socket: AuthSocket, userId: string, userName: string, email?: string): void {
  const sessionKey = `${userId}_${Date.now()}`;
  
  activeSessions.set(sessionKey, {
    userId,
    userName,
    email,
    connectedAt: new Date(),
    lastActivity: new Date(),
    socketIds: new Set([socket.id])
  });

  // Store session key on socket for cleanup
  (socket as any).sessionKey = sessionKey;
}

/**
 * Remove user session
 */
function removeUserSession(socket: AuthSocket): void {
  const sessionKey = (socket as any).sessionKey;
  if (sessionKey && activeSessions.has(sessionKey)) {
    const session = activeSessions.get(sessionKey)!;
    session.socketIds.delete(socket.id);
    
    // Remove session if no more socket connections
    if (session.socketIds.size === 0) {
      activeSessions.delete(sessionKey);
    }
  }
}

/**
 * Update session activity
 */
function updateSessionActivity(socket: AuthSocket): void {
  const sessionKey = (socket as any).sessionKey;
  if (sessionKey && activeSessions.has(sessionKey)) {
    const session = activeSessions.get(sessionKey)!;
    session.lastActivity = new Date();
  }
}

/**
 * Main authentication middleware
 */
export function authenticateSocket(
  socket: AuthSocket,
  next: (err?: Error) => void
): void {
  console.log(`🔐 Authenticating socket connection: ${socket.id}`);

  // Check origin
  const origin = socket.handshake.headers.origin;
  if (origin && !AUTH_CONFIG.allowedOrigins.includes(origin)) {
    const error = new Error('Unauthorized origin');
    (error as any).data = {
      type: 'authentication',
      message: 'Connection from unauthorized origin',
      code: 'INVALID_ORIGIN'
    };
    return next(error);
  }

  // Get authentication data from handshake
  const authData = socket.handshake.auth as AuthData;
  
  if (!authData || !authData.token) {
    const error = new Error('Authentication required');
    (error as any).data = {
      type: 'authentication',
      message: 'No authentication token provided',
      code: 'NO_TOKEN'
    };
    return next(error);
  }

  // Validate JWT token
  const { valid, payload } = validateJWT(authData.token);
  
  if (!valid || !payload) {
    const error = new Error('Invalid token');
    (error as any).data = {
      type: 'authentication',
      message: 'Invalid or expired authentication token',
      code: 'INVALID_TOKEN'
    };
    return next(error);
  }

  // Check concurrent sessions
  if (!checkConcurrentSessions(payload.userId)) {
    const error = new Error('Too many sessions');
    (error as any).data = {
      type: 'authentication',
      message: 'Maximum concurrent sessions exceeded',
      code: 'MAX_SESSIONS'
    };
    return next(error);
  }

  // Set socket data
  socket.data = {
    userId: payload.userId,
    userName: payload.userName,
    email: payload.email,
    matrixRooms: new Set(),
    lastActivity: new Date(),
    authenticated: true,
  };

  // Add to session store
  addUserSession(socket, payload.userId, payload.userName, payload.email);

  // Set up session cleanup on disconnect
  socket.on('disconnect', () => {
    removeUserSession(socket);
    console.log(`🔓 User session ended: ${payload.userName} (${socket.id})`);
  });

  // Update activity on any event
  const originalEmit = socket.emit.bind(socket);
  socket.emit = function(event: any, ...args: any[]) {
    updateSessionActivity(socket);
    return originalEmit(event, ...args);
  } as any;

  console.log(`✅ User authenticated: ${payload.userName} (${payload.userId})`);
  next();
}

/**
 * Middleware to check if socket is authenticated (for use in event handlers)
 */
export function requireAuth(socket: AuthSocket): boolean {
  if (!socket.data.authenticated) {
    const error: SocketError = {
      type: 'authentication',
      message: 'Authentication required for this action',
      timestamp: new Date().toISOString(),
      retryable: false,
      code: 'AUTH_REQUIRED'
    };
    socket.emit('error', error);
    return false;
  }
  
  updateSessionActivity(socket);
  return true;
}

/**
 * Get user session info
 */
export function getUserSession(userId: string) {
  const userSessions = Array.from(activeSessions.entries()).filter(
    ([_, session]) => session.userId === userId
  );
  
  return userSessions.map(([key, session]) => ({
    sessionKey: key,
    ...session,
    socketIds: Array.from(session.socketIds)
  }));
}

/**
 * Get all active sessions (admin function)
 */
export function getAllActiveSessions() {
  return Array.from(activeSessions.entries()).map(([key, session]) => ({
    sessionKey: key,
    ...session,
    socketIds: Array.from(session.socketIds)
  }));
}

/**
 * Force disconnect user sessions
 */
export function disconnectUserSessions(userId: string): number {
  let disconnectedCount = 0;
  
  activeSessions.forEach((session, key) => {
    if (session.userId === userId) {
      session.socketIds.forEach(socketId => {
        // TODO: Get socket by ID and disconnect it
        // This would require access to the io instance
        disconnectedCount++;
      });
      activeSessions.delete(key);
    }
  });
  
  return disconnectedCount;
}

/**
 * Clean up expired sessions
 */
export function cleanupExpiredSessions(): number {
  const now = Date.now();
  const expiredSessions: string[] = [];
  
  activeSessions.forEach((session, key) => {
    const sessionAge = now - session.lastActivity.getTime();
    if (sessionAge > AUTH_CONFIG.tokenExpiry) {
      expiredSessions.push(key);
    }
  });
  
  expiredSessions.forEach(key => activeSessions.delete(key));
  
  if (expiredSessions.length > 0) {
    console.log(`🧹 Cleaned up ${expiredSessions.length} expired sessions`);
  }
  
  return expiredSessions.length;
}

// Cleanup expired sessions every 30 minutes
setInterval(cleanupExpiredSessions, 30 * 60 * 1000);

/**
 * Generate mock authentication token (for testing)
 * In production, this would be handled by your authentication service
 */
export function generateMockToken(userId: string, userName: string): string {
  const timestamp = Date.now();
  return `user_${userId}_${userName}_${timestamp}`;
}

export default {
  authenticateSocket,
  requireAuth,
  getUserSession,
  getAllActiveSessions,
  disconnectUserSessions,
  cleanupExpiredSessions,
  generateMockToken,
};