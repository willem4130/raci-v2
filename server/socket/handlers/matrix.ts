/**
 * Matrix Event Handlers for RACI Real-time Collaboration
 * 
 * Handles matrix room management, real-time updates, conflict resolution,
 * and synchronization for collaborative RACI matrix editing.
 */

import { Socket } from 'socket.io';
import { 
  ClientToServerEvents, 
  ServerToClientEvents, 
  InterServerEvents, 
  SocketData,
  MatrixData,
  MatrixUpdate,
  MatrixAssignment,
  SocketError 
} from '@/types/socket';
import { requireAuth } from '../middleware/auth';
import { broadcastToMatrix, getRoomInfo, getSocketServer } from '../server';

// Type for Socket.io socket with our data
type AuthSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

// In-memory matrix state (in production, use Redis or database)
const matrixState = new Map<string, {
  data: MatrixData;
  lastUpdate: Date;
  updateHistory: MatrixUpdate[];
  connectedUsers: Set<string>;
}>();

// Pending updates for conflict resolution
const pendingUpdates = new Map<string, MatrixUpdate[]>();

/**
 * Mock database operations (replace with actual database calls)
 */
const mockDatabase = {
  async getMatrix(matrixId: string): Promise<MatrixData | null> {
    // Simulate database call
    const cached = matrixState.get(matrixId);
    if (cached) {
      return cached.data;
    }

    // Mock matrix data
    const mockMatrix: MatrixData = {
      matrixId,
      title: `RACI Matrix ${matrixId}`,
      description: `Collaborative RACI matrix for project ${matrixId}`,
      assignments: [
        {
          id: 'assign_1',
          activityId: 'activity_1',
          roleId: 'role_1',
          role: 'R',
          activityName: 'Define Requirements',
          roleName: 'Product Manager'
        },
        {
          id: 'assign_2',
          activityId: 'activity_1',
          roleId: 'role_2',
          role: 'A',
          activityName: 'Define Requirements',
          roleName: 'Business Analyst'
        },
        {
          id: 'assign_3',
          activityId: 'activity_2',
          roleId: 'role_1',
          role: 'C',
          activityName: 'Design Solution',
          roleName: 'Product Manager'
        },
      ],
      lastModified: new Date().toISOString()
    };

    // Cache the matrix
    matrixState.set(matrixId, {
      data: mockMatrix,
      lastUpdate: new Date(),
      updateHistory: [],
      connectedUsers: new Set()
    });

    return mockMatrix;
  },

  async updateMatrix(matrixId: string, update: MatrixUpdate): Promise<boolean> {
    try {
      const cached = matrixState.get(matrixId);
      if (!cached) return false;

      // Find and update the assignment
      const assignment = cached.data.assignments.find(a => a.id === update.assignmentId);
      if (!assignment) return false;

      assignment.role = update.role;
      cached.data.lastModified = update.timestamp;
      cached.lastUpdate = new Date();
      cached.updateHistory.push(update);

      // Keep only last 100 updates
      if (cached.updateHistory.length > 100) {
        cached.updateHistory = cached.updateHistory.slice(-100);
      }

      return true;
    } catch (error) {
      console.error('Database update error:', error);
      return false;
    }
  },

  async getUpdateHistory(matrixId: string, since?: string): Promise<MatrixUpdate[]> {
    const cached = matrixState.get(matrixId);
    if (!cached) return [];

    if (since) {
      const sinceTime = new Date(since).getTime();
      return cached.updateHistory.filter(update => 
        new Date(update.timestamp).getTime() > sinceTime
      );
    }

    return cached.updateHistory.slice(-20); // Last 20 updates
  }
};

/**
 * Join a matrix room for real-time collaboration
 */
export async function joinMatrix(
  socket: AuthSocket, 
  matrixId: string, 
  callback: (success: boolean, data?: MatrixData) => void
): Promise<void> {
  if (!requireAuth(socket)) {
    callback(false);
    return;
  }

  try {
    console.log(`🏠 User ${socket.data.userName} joining matrix room: ${matrixId}`);

    // Get matrix data
    const matrixData = await mockDatabase.getMatrix(matrixId);
    if (!matrixData) {
      const error: SocketError = {
        type: 'matrix',
        message: 'Matrix not found',
        code: 'MATRIX_NOT_FOUND',
        timestamp: new Date().toISOString(),
        retryable: false
      };
      socket.emit('error', error);
      callback(false);
      return;
    }

    // Join the Socket.io room
    const roomName = `matrix:${matrixId}`;
    await socket.join(roomName);
    
    // Add to user's matrix rooms
    socket.data.matrixRooms.add(matrixId);

    // Add user to matrix state
    const cached = matrixState.get(matrixId);
    if (cached) {
      cached.connectedUsers.add(socket.data.userId);
    }

    // Notify other users in the room
    socket.to(roomName).emit('user:joined', {
      userId: socket.data.userId,
      userName: socket.data.userName,
      email: socket.data.email,
      lastSeen: new Date().toISOString(),
      status: 'online'
    });

    // Send room info to the new user
    const roomInfo = await getRoomInfo(matrixId);
    if (roomInfo) {
      socket.emit('room:info', roomInfo);
    }

    // Send matrix data and confirm join
    socket.emit('room:joined', matrixId);
    callback(true, matrixData);

    console.log(`✅ User ${socket.data.userName} joined matrix ${matrixId}`);

  } catch (error) {
    console.error('Error joining matrix room:', error);
    
    const socketError: SocketError = {
      type: 'matrix',
      message: 'Failed to join matrix room',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
    callback(false);
  }
}

/**
 * Leave a matrix room
 */
export async function leaveMatrix(socket: AuthSocket, matrixId: string): Promise<void> {
  try {
    console.log(`🚪 User ${socket.data.userName} leaving matrix room: ${matrixId}`);

    const roomName = `matrix:${matrixId}`;
    
    // Remove from Socket.io room
    await socket.leave(roomName);
    
    // Remove from user's matrix rooms
    socket.data.matrixRooms.delete(matrixId);

    // Remove user from matrix state
    const cached = matrixState.get(matrixId);
    if (cached) {
      cached.connectedUsers.delete(socket.data.userId);
    }

    // Notify other users in the room
    socket.to(roomName).emit('user:left', socket.data.userId);

    // Send confirmation
    socket.emit('room:left', matrixId);

    console.log(`✅ User ${socket.data.userName} left matrix ${matrixId}`);

  } catch (error) {
    console.error('Error leaving matrix room:', error);
    
    const socketError: SocketError = {
      type: 'matrix',
      message: 'Failed to leave matrix room',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
  }
}

/**
 * Update matrix assignment with conflict resolution
 */
export async function updateMatrix(
  socket: AuthSocket, 
  update: MatrixUpdate, 
  callback: (success: boolean, conflict?: MatrixUpdate) => void
): Promise<void> {
  if (!requireAuth(socket)) {
    callback(false);
    return;
  }

  try {
    console.log(`🔄 Matrix update from ${socket.data.userName}:`, update);

    // Validate the update
    if (!update.matrixId || !update.assignmentId || update.userId !== socket.data.userId) {
      const error: SocketError = {
        type: 'matrix',
        message: 'Invalid update data',
        code: 'INVALID_UPDATE',
        timestamp: new Date().toISOString(),
        retryable: false
      };
      socket.emit('error', error);
      callback(false);
      return;
    }

    // Check if user is in the matrix room
    if (!socket.data.matrixRooms.has(update.matrixId)) {
      const error: SocketError = {
        type: 'matrix',
        message: 'Must join matrix room before updating',
        code: 'NOT_IN_ROOM',
        timestamp: new Date().toISOString(),
        retryable: false
      };
      socket.emit('error', error);
      callback(false);
      return;
    }

    // Check for pending updates (conflict detection)
    const pendingKey = `${update.matrixId}:${update.assignmentId}`;
    const pending = pendingUpdates.get(pendingKey) || [];
    
    // Look for conflicts in recent updates
    const cached = matrixState.get(update.matrixId);
    if (cached) {
      const recentUpdates = cached.updateHistory.slice(-10); // Check last 10 updates
      const conflictUpdate = recentUpdates.find(recent => 
        recent.assignmentId === update.assignmentId &&
        recent.userId !== update.userId &&
        new Date(recent.timestamp).getTime() > (Date.now() - 5000) // Within 5 seconds
      );

      if (conflictUpdate) {
        console.log('⚠️ Conflict detected:', conflictUpdate);
        
        // Notify about conflict and send the conflicting update
        socket.emit('matrix:conflict', { update, conflictWith: conflictUpdate });
        callback(false, conflictUpdate);
        return;
      }
    }

    // Add to pending updates
    pending.push(update);
    pendingUpdates.set(pendingKey, pending);

    // Apply the update to database
    const success = await mockDatabase.updateMatrix(update.matrixId, update);
    
    if (success) {
      // Remove from pending updates
      const updatedPending = pending.filter(u => u !== update);
      if (updatedPending.length === 0) {
        pendingUpdates.delete(pendingKey);
      } else {
        pendingUpdates.set(pendingKey, updatedPending);
      }

      // Broadcast update to all users in the room
      const roomName = `matrix:${update.matrixId}`;
      socket.to(roomName).emit('matrix:updated', update);

      // Send updated matrix data for synchronization
      const updatedMatrix = await mockDatabase.getMatrix(update.matrixId);
      if (updatedMatrix) {
        const io = getSocketServer();
        if (io) {
          io.to(roomName).emit('matrix:sync', updatedMatrix);
        }
      }

      callback(true);
      console.log(`✅ Matrix update applied successfully`);

    } else {
      // Remove from pending updates on failure
      const updatedPending = pending.filter(u => u !== update);
      if (updatedPending.length === 0) {
        pendingUpdates.delete(pendingKey);
      } else {
        pendingUpdates.set(pendingKey, updatedPending);
      }

      const error: SocketError = {
        type: 'matrix',
        message: 'Failed to update matrix',
        code: 'UPDATE_FAILED',
        timestamp: new Date().toISOString(),
        retryable: true
      };
      socket.emit('error', error);
      callback(false);
    }

  } catch (error) {
    console.error('Error updating matrix:', error);
    
    const socketError: SocketError = {
      type: 'matrix',
      message: 'Internal error during matrix update',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
    callback(false);
  }
}

/**
 * Get matrix data
 */
export async function getMatrix(
  socket: AuthSocket, 
  matrixId: string, 
  callback: (data?: MatrixData, error?: string) => void
): Promise<void> {
  if (!requireAuth(socket)) {
    callback(undefined, 'Authentication required');
    return;
  }

  try {
    console.log(`📊 Getting matrix data: ${matrixId} for user ${socket.data.userName}`);

    const matrixData = await mockDatabase.getMatrix(matrixId);
    
    if (matrixData) {
      callback(matrixData);
    } else {
      callback(undefined, 'Matrix not found');
    }

  } catch (error) {
    console.error('Error getting matrix:', error);
    callback(undefined, 'Internal server error');
  }
}

/**
 * Sync matrix state for user (on reconnection)
 */
export async function syncMatrix(socket: AuthSocket, matrixId: string): Promise<void> {
  try {
    const matrixData = await mockDatabase.getMatrix(matrixId);
    if (matrixData) {
      socket.emit('matrix:sync', matrixData);
      
      // Send recent update history
      const history = await mockDatabase.getUpdateHistory(matrixId);
      history.forEach(update => {
        socket.emit('matrix:updated', update);
      });
    }
  } catch (error) {
    console.error('Error syncing matrix:', error);
  }
}

/**
 * Get matrix statistics
 */
export function getMatrixStats() {
  return {
    totalMatrices: matrixState.size,
    totalUpdates: Array.from(matrixState.values()).reduce(
      (sum, matrix) => sum + matrix.updateHistory.length, 0
    ),
    pendingUpdates: pendingUpdates.size,
    timestamp: new Date().toISOString()
  };
}

/**
 * Clean up matrix state (remove inactive matrices)
 */
export function cleanupMatrixState(): void {
  const now = Date.now();
  const inactiveThreshold = 60 * 60 * 1000; // 1 hour

  matrixState.forEach((state, matrixId) => {
    if (state.connectedUsers.size === 0 && 
        (now - state.lastUpdate.getTime()) > inactiveThreshold) {
      console.log(`🧹 Cleaning up inactive matrix: ${matrixId}`);
      matrixState.delete(matrixId);
    }
  });

  // Clean up pending updates
  const expiredUpdates: string[] = [];
  pendingUpdates.forEach((updates, key) => {
    const validUpdates = updates.filter(update => 
      (now - new Date(update.timestamp).getTime()) < 30000 // 30 seconds
    );
    
    if (validUpdates.length === 0) {
      expiredUpdates.push(key);
    } else if (validUpdates.length !== updates.length) {
      pendingUpdates.set(key, validUpdates);
    }
  });

  expiredUpdates.forEach(key => pendingUpdates.delete(key));
}

// Clean up every 15 minutes
setInterval(cleanupMatrixState, 15 * 60 * 1000);

export const matrixHandlers = {
  joinMatrix,
  leaveMatrix,
  updateMatrix,
  getMatrix,
  syncMatrix,
  getMatrixStats,
  cleanupMatrixState,
};

export default matrixHandlers;