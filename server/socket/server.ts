/**
 * Socket.io Server Setup for RACI Matrix Real-time Collaboration
 * 
 * Production-ready Socket.io server with Next.js integration,
 * room management, authentication, and comprehensive error handling.
 */

import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { 
  ServerToClientEvents, 
  ClientToServerEvents, 
  InterServerEvents, 
  SocketData,
  SocketConfig,
  RoomInfo,
  ConnectionStatus 
} from '@/types/socket';
import { authenticateSocket } from './middleware/auth';
import { matrixHandlers } from './handlers/matrix';
import { presenceHandlers } from './handlers/presence';

// Global Socket.io server instance
let io: SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
> | null = null;

// Server configuration
const SOCKET_CONFIG: SocketConfig = {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? [process.env.NEXTAUTH_URL || 'https://yourdomain.com']
      : ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  },
  rateLimit: {
    matrix: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 100,
      message: 'Too many matrix updates'
    },
    presence: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 60,
      message: 'Too many presence updates'
    },
    general: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 1000,
      message: 'Too many requests'
    }
  },
  heartbeat: {
    interval: 25000, // 25 seconds
    timeout: 5000,   // 5 seconds
  },
  rooms: {
    maxUsersPerRoom: 50,
    cleanupInterval: 300000, // 5 minutes
  }
};

// Rate limiting store (in production, use Redis)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

/**
 * Rate limiter middleware
 */
function createRateLimit(config: typeof SOCKET_CONFIG.rateLimit.general) {
  return (socketId: string): boolean => {
    const now = Date.now();
    const key = socketId;
    const limit = rateLimitStore.get(key);

    if (!limit || now > limit.resetTime) {
      rateLimitStore.set(key, {
        count: 1,
        resetTime: now + config.windowMs
      });
      return true;
    }

    if (limit.count >= config.maxRequests) {
      return false;
    }

    limit.count++;
    return true;
  };
}

const matrixRateLimit = createRateLimit(SOCKET_CONFIG.rateLimit.matrix);
const presenceRateLimit = createRateLimit(SOCKET_CONFIG.rateLimit.presence);
const generalRateLimit = createRateLimit(SOCKET_CONFIG.rateLimit.general);

/**
 * Initialize Socket.io server
 */
export function initializeSocketServer(httpServer: HTTPServer): SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
> {
  if (io) {
    console.log('🔄 Socket.io server already initialized');
    return io;
  }

  console.log('🚀 Initializing Socket.io server...');

  io = new SocketIOServer(httpServer, {
    cors: SOCKET_CONFIG.cors,
    pingTimeout: SOCKET_CONFIG.heartbeat.timeout,
    pingInterval: SOCKET_CONFIG.heartbeat.interval,
    transports: ['websocket', 'polling'],
    allowEIO3: true, // Allow Engine.IO v3 clients
    
    // Connection state recovery
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
      skipMiddlewares: true,
    },
  });

  // Authentication middleware
  io.use(authenticateSocket);

  // Connection event handler
  io.on('connection', (socket) => {
    const { userId, userName } = socket.data;
    
    console.log(`👤 User connected: ${userName} (${userId})`);

    // Initialize socket data
    socket.data.matrixRooms = new Set();
    socket.data.lastActivity = new Date();

    // Send connection status
    const connectionStatus: ConnectionStatus = {
      connected: true,
      reconnecting: false,
      latency: 0,
      error: undefined
    };
    socket.emit('connection:status', connectionStatus);

    // Rate limiting wrapper
    const withRateLimit = (
      rateLimit: (socketId: string) => boolean,
      handler: (...args: any[]) => void,
      errorMessage: string
    ) => {
      return (...args: any[]) => {
        if (!rateLimit(socket.id)) {
          socket.emit('error', {
            type: 'connection',
            message: errorMessage,
            timestamp: new Date().toISOString(),
            retryable: true
          });
          return;
        }
        handler(...args);
      };
    };

    // Matrix event handlers with rate limiting
    socket.on('matrix:join', withRateLimit(
      matrixRateLimit,
      (matrixId: string, callback) => {
        matrixHandlers.joinMatrix(socket, matrixId, callback);
      },
      SOCKET_CONFIG.rateLimit.matrix.message
    ));

    socket.on('matrix:leave', withRateLimit(
      matrixRateLimit,
      (matrixId: string) => {
        matrixHandlers.leaveMatrix(socket, matrixId);
      },
      SOCKET_CONFIG.rateLimit.matrix.message
    ));

    socket.on('matrix:update', withRateLimit(
      matrixRateLimit,
      (update, callback) => {
        matrixHandlers.updateMatrix(socket, update, callback);
      },
      SOCKET_CONFIG.rateLimit.matrix.message
    ));

    socket.on('matrix:get', withRateLimit(
      matrixRateLimit,
      (matrixId: string, callback) => {
        matrixHandlers.getMatrix(socket, matrixId, callback);
      },
      SOCKET_CONFIG.rateLimit.matrix.message
    ));

    // Presence event handlers with rate limiting
    socket.on('presence:update', withRateLimit(
      presenceRateLimit,
      (presence) => {
        presenceHandlers.updatePresence(socket, presence);
      },
      SOCKET_CONFIG.rateLimit.presence.message
    ));

    socket.on('cursor:move', withRateLimit(
      presenceRateLimit,
      (cursor) => {
        presenceHandlers.moveCursor(socket, cursor);
      },
      SOCKET_CONFIG.rateLimit.presence.message
    ));

    socket.on('cursor:hide', withRateLimit(
      presenceRateLimit,
      () => {
        presenceHandlers.hideCursor(socket);
      },
      SOCKET_CONFIG.rateLimit.presence.message
    ));

    // Connection management
    socket.on('heartbeat', () => {
      socket.data.lastActivity = new Date();
      socket.emit('heartbeat');
    });

    socket.on('ping', (callback) => {
      const startTime = Date.now();
      callback(Date.now() - startTime);
    });

    // Disconnect handler
    socket.on('disconnect', (reason) => {
      console.log(`👤 User disconnected: ${userName} (${userId}) - Reason: ${reason}`);
      
      // Leave all matrix rooms and notify other users
      socket.data.matrixRooms.forEach(matrixId => {
        matrixHandlers.leaveMatrix(socket, matrixId);
      });

      // Update presence to offline
      presenceHandlers.setOffline(socket);
    });

    // Error handling
    socket.on('error', (error) => {
      console.error(`❌ Socket error for user ${userName}:`, error);
    });
  });

  // Server-level error handling
  io.engine.on('connection_error', (error: any) => {
    console.error('❌ Connection error:', error);
  });

  // Periodic cleanup of inactive connections and rooms
  setInterval(() => {
    cleanupInactiveConnections();
    cleanupEmptyRooms();
  }, SOCKET_CONFIG.rooms.cleanupInterval);

  console.log('✅ Socket.io server initialized successfully');
  return io;
}

/**
 * Get the Socket.io server instance
 */
export function getSocketServer(): SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
> | null {
  return io;
}

/**
 * Broadcast to all users in a matrix room
 */
export function broadcastToMatrix(
  matrixId: string, 
  event: keyof ServerToClientEvents, 
  data: any
): void {
  if (!io) return;
  
  io.to(`matrix:${matrixId}`).emit(event, data);
}

/**
 * Broadcast to all connected users
 */
export function broadcastToAll(
  event: keyof ServerToClientEvents, 
  data: any
): void {
  if (!io) return;
  
  io.emit(event, data);
}

/**
 * Get room information
 */
export async function getRoomInfo(matrixId: string): Promise<RoomInfo | null> {
  if (!io) return null;

  const roomName = `matrix:${matrixId}`;
  const sockets = await io.in(roomName).fetchSockets();
  
  const connectedUsers = sockets.map(socket => ({
    userId: socket.data.userId,
    userName: socket.data.userName,
    email: socket.data.email,
    lastSeen: socket.data.lastActivity.toISOString(),
    status: 'online' as const,
  }));

  return {
    matrixId,
    connectedUsers,
    totalConnections: sockets.length,
    lastActivity: new Date().toISOString(),
  };
}

/**
 * Clean up inactive connections
 */
function cleanupInactiveConnections(): void {
  if (!io) return;

  const cutoffTime = Date.now() - (15 * 60 * 1000); // 15 minutes

  io.sockets.sockets.forEach((socket) => {
    if (socket.data.lastActivity.getTime() < cutoffTime) {
      console.log(`🧹 Cleaning up inactive connection: ${socket.data.userName}`);
      socket.disconnect(true);
    }
  });
}

/**
 * Clean up empty rooms
 */
async function cleanupEmptyRooms(): Promise<void> {
  if (!io) return;

  const rooms = await io.sockets.adapter.rooms;
  
  rooms.forEach(async (sockets, roomName) => {
    if (roomName.startsWith('matrix:') && sockets.size === 0) {
      console.log(`🧹 Cleaning up empty room: ${roomName}`);
      // Room will be automatically cleaned up by Socket.io when empty
    }
  });
}

/**
 * Get server statistics
 */
export async function getServerStats() {
  if (!io) return null;

  const sockets = await io.fetchSockets();
  const rooms = await io.sockets.adapter.rooms;
  
  const matrixRooms = Array.from(rooms.keys()).filter(name => 
    name.startsWith('matrix:')
  );

  return {
    totalConnections: sockets.length,
    totalRooms: matrixRooms.length,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  };
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, closing Socket.io server...');
  if (io) {
    io.close(() => {
      console.log('✅ Socket.io server closed');
      process.exit(0);
    });
  }
});

export default {
  initializeSocketServer,
  getSocketServer,
  broadcastToMatrix,
  broadcastToAll,
  getRoomInfo,
  getServerStats,
};