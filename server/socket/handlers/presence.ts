/**
 * Presence Event Handlers for Real-time User Tracking
 * 
 * Manages user presence, cursor tracking, activity status,
 * and real-time collaboration awareness features.
 */

import { Socket } from 'socket.io';
import { 
  ClientToServerEvents, 
  ServerToClientEvents, 
  InterServerEvents, 
  SocketData,
  UserPresence,
  CursorPosition,
  SocketError 
} from '@/types/socket';
import { requireAuth } from '../middleware/auth';
import { broadcastToMatrix, getSocketServer } from '../server';

// Type for Socket.io socket with our data
type AuthSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

// Presence state management
const userPresence = new Map<string, UserPresence>();
const userCursors = new Map<string, CursorPosition>();
const matrixUserMapping = new Map<string, Set<string>>(); // matrixId -> Set of userIds

// Activity tracking
const USER_ACTIVITY_TIMEOUT = 2 * 60 * 1000; // 2 minutes for 'away' status
const USER_OFFLINE_TIMEOUT = 10 * 60 * 1000; // 10 minutes for 'offline' status

/**
 * Initialize user presence when they connect
 */
export function initializePresence(socket: AuthSocket): void {
  const { userId, userName, email } = socket.data;
  
  const presence: UserPresence = {
    userId,
    userName,
    email,
    lastSeen: new Date().toISOString(),
    status: 'online',
    cursor: undefined
  };
  
  userPresence.set(userId, presence);
  
  console.log(`👤 Initialized presence for user: ${userName} (${userId})`);
}

/**
 * Update user presence information
 */
export function updatePresence(socket: AuthSocket, presenceUpdate: Partial<UserPresence>): void {
  if (!requireAuth(socket)) return;
  
  try {
    const { userId } = socket.data;
    const currentPresence = userPresence.get(userId);
    
    if (!currentPresence) {
      initializePresence(socket);
      return;
    }
    
    // Update presence with new data
    const updatedPresence: UserPresence = {
      ...currentPresence,
      ...presenceUpdate,
      userId, // Ensure userId cannot be changed
      lastSeen: new Date().toISOString(),
      status: presenceUpdate.status || 'online'
    };
    
    userPresence.set(userId, updatedPresence);
    
    // Broadcast presence update to all matrices user is connected to
    socket.data.matrixRooms.forEach(matrixId => {
      const roomName = `matrix:${matrixId}`;
      socket.to(roomName).emit('user:presence', updatedPresence);
    });
    
    console.log(`📡 Presence updated for user: ${socket.data.userName}`);
    
  } catch (error) {
    console.error('Error updating presence:', error);
    
    const socketError: SocketError = {
      type: 'presence',
      message: 'Failed to update user presence',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
  }
}

/**
 * Update user cursor position
 */
export function moveCursor(socket: AuthSocket, cursor: CursorPosition): void {
  if (!requireAuth(socket)) return;
  
  try {
    const { userId } = socket.data;
    
    // Validate cursor data
    if (typeof cursor.x !== 'number' || typeof cursor.y !== 'number') {
      const error: SocketError = {
        type: 'presence',
        message: 'Invalid cursor coordinates',
        code: 'INVALID_CURSOR',
        timestamp: new Date().toISOString(),
        retryable: false
      };
      socket.emit('error', error);
      return;
    }
    
    // Update cursor position
    userCursors.set(userId, cursor);
    
    // Update presence with cursor
    const currentPresence = userPresence.get(userId);
    if (currentPresence) {
      currentPresence.cursor = cursor;
      currentPresence.lastSeen = new Date().toISOString();
      currentPresence.status = 'online';
      userPresence.set(userId, currentPresence);
    }
    
    // Broadcast cursor movement to all matrices user is connected to
    socket.data.matrixRooms.forEach(matrixId => {
      const roomName = `matrix:${matrixId}`;
      socket.to(roomName).emit('user:cursor', { userId, cursor });
    });
    
    // Also broadcast presence update
    if (currentPresence) {
      socket.data.matrixRooms.forEach(matrixId => {
        const roomName = `matrix:${matrixId}`;
        socket.to(roomName).emit('user:presence', currentPresence);
      });
    }
    
  } catch (error) {
    console.error('Error updating cursor:', error);
    
    const socketError: SocketError = {
      type: 'presence',
      message: 'Failed to update cursor position',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
  }
}

/**
 * Hide user cursor
 */
export function hideCursor(socket: AuthSocket): void {
  if (!requireAuth(socket)) return;
  
  try {
    const { userId } = socket.data;
    
    // Remove cursor from tracking
    userCursors.delete(userId);
    
    // Update presence to remove cursor
    const currentPresence = userPresence.get(userId);
    if (currentPresence) {
      currentPresence.cursor = undefined;
      currentPresence.lastSeen = new Date().toISOString();
      userPresence.set(userId, currentPresence);
    }
    
    // Broadcast cursor hide to all matrices user is connected to
    socket.data.matrixRooms.forEach(matrixId => {
      const roomName = `matrix:${matrixId}`;
      socket.to(roomName).emit('user:cursor', { userId, cursor: { x: -1, y: -1 } }); // -1,-1 indicates hidden
    });
    
    // Also broadcast presence update
    if (currentPresence) {
      socket.data.matrixRooms.forEach(matrixId => {
        const roomName = `matrix:${matrixId}`;
        socket.to(roomName).emit('user:presence', currentPresence);
      });
    }
    
  } catch (error) {
    console.error('Error hiding cursor:', error);
    
    const socketError: SocketError = {
      type: 'presence',
      message: 'Failed to hide cursor',
      timestamp: new Date().toISOString(),
      retryable: true
    };
    socket.emit('error', socketError);
  }
}

/**
 * Set user status to offline when they disconnect
 */
export function setOffline(socket: AuthSocket): void {
  try {
    const { userId } = socket.data;
    
    // Update presence to offline
    const currentPresence = userPresence.get(userId);
    if (currentPresence) {
      currentPresence.status = 'offline';
      currentPresence.lastSeen = new Date().toISOString();
      currentPresence.cursor = undefined;
      userPresence.set(userId, currentPresence);
      
      // Broadcast offline status to all matrices user was connected to
      socket.data.matrixRooms.forEach(matrixId => {
        const roomName = `matrix:${matrixId}`;
        socket.to(roomName).emit('user:presence', currentPresence);
        
        // Remove from matrix user mapping
        const matrixUsers = matrixUserMapping.get(matrixId);
        if (matrixUsers) {
          matrixUsers.delete(userId);
          if (matrixUsers.size === 0) {
            matrixUserMapping.delete(matrixId);
          }
        }
      });
    }
    
    // Remove cursor tracking
    userCursors.delete(userId);
    
    console.log(`👋 User went offline: ${socket.data.userName} (${userId})`);
    
  } catch (error) {
    console.error('Error setting user offline:', error);
  }
}

/**
 * Add user to matrix presence tracking
 */
export function addUserToMatrix(userId: string, matrixId: string): void {
  let matrixUsers = matrixUserMapping.get(matrixId);
  if (!matrixUsers) {
    matrixUsers = new Set();
    matrixUserMapping.set(matrixId, matrixUsers);
  }
  matrixUsers.add(userId);
}

/**
 * Remove user from matrix presence tracking
 */
export function removeUserFromMatrix(userId: string, matrixId: string): void {
  const matrixUsers = matrixUserMapping.get(matrixId);
  if (matrixUsers) {
    matrixUsers.delete(userId);
    if (matrixUsers.size === 0) {
      matrixUserMapping.delete(matrixId);
    }
  }
}

/**
 * Get all users present in a matrix
 */
export function getMatrixUsers(matrixId: string): UserPresence[] {
  const matrixUsers = matrixUserMapping.get(matrixId);
  if (!matrixUsers) return [];
  
  const users: UserPresence[] = [];
  matrixUsers.forEach(userId => {
    const presence = userPresence.get(userId);
    if (presence) {
      users.push(presence);
    }
  });
  
  return users.filter(user => user.status !== 'offline');
}

/**
 * Get user cursor position
 */
export function getUserCursor(userId: string): CursorPosition | undefined {
  return userCursors.get(userId);
}

/**
 * Get all user presences
 */
export function getAllPresences(): UserPresence[] {
  return Array.from(userPresence.values());
}

/**
 * Update user activity (called periodically)
 */
export function updateUserActivity(userId: string): void {
  const presence = userPresence.get(userId);
  if (presence && presence.status === 'online') {
    presence.lastSeen = new Date().toISOString();
    userPresence.set(userId, presence);
  }
}

/**
 * Check and update user activity statuses
 */
export function checkUserActivity(): void {
  const now = Date.now();
  const io = getSocketServer();
  
  userPresence.forEach((presence, userId) => {
    const lastSeen = new Date(presence.lastSeen).getTime();
    const timeSinceActivity = now - lastSeen;
    
    let newStatus = presence.status;
    
    if (timeSinceActivity > USER_OFFLINE_TIMEOUT) {
      newStatus = 'offline';
    } else if (timeSinceActivity > USER_ACTIVITY_TIMEOUT && presence.status === 'online') {
      newStatus = 'away';
    }
    
    if (newStatus !== presence.status) {
      presence.status = newStatus;
      userPresence.set(userId, presence);
      
      // Broadcast status change to all matrices the user is in
      matrixUserMapping.forEach((users, matrixId) => {
        if (users.has(userId) && io) {
          io.to(`matrix:${matrixId}`).emit('user:presence', presence);
        }
      });
      
      console.log(`📊 User status changed: ${presence.userName} -> ${newStatus}`);
    }
  });
}

/**
 * Clean up offline users
 */
export function cleanupOfflineUsers(): void {
  const now = Date.now();
  const offlineUsersToRemove: string[] = [];
  
  userPresence.forEach((presence, userId) => {
    const lastSeen = new Date(presence.lastSeen).getTime();
    const timeSinceActivity = now - lastSeen;
    
    // Remove users who have been offline for more than 1 hour
    if (presence.status === 'offline' && timeSinceActivity > (60 * 60 * 1000)) {
      offlineUsersToRemove.push(userId);
    }
  });
  
  offlineUsersToRemove.forEach(userId => {
    userPresence.delete(userId);
    userCursors.delete(userId);
    
    // Remove from all matrix mappings
    matrixUserMapping.forEach((users, matrixId) => {
      users.delete(userId);
      if (users.size === 0) {
        matrixUserMapping.delete(matrixId);
      }
    });
  });
  
  if (offlineUsersToRemove.length > 0) {
    console.log(`🧹 Cleaned up ${offlineUsersToRemove.length} offline users`);
  }
}

/**
 * Get presence statistics
 */
export function getPresenceStats() {
  const presences = Array.from(userPresence.values());
  
  return {
    totalUsers: presences.length,
    onlineUsers: presences.filter(p => p.status === 'online').length,
    awayUsers: presences.filter(p => p.status === 'away').length,
    offlineUsers: presences.filter(p => p.status === 'offline').length,
    activeCursors: userCursors.size,
    activeMatrices: matrixUserMapping.size,
    timestamp: new Date().toISOString()
  };
}

/**
 * Broadcast presence info to a specific matrix room
 */
export function broadcastMatrixPresence(matrixId: string): void {
  const users = getMatrixUsers(matrixId);
  const io = getSocketServer();
  
  if (io) {
    users.forEach(user => {
      io.to(`matrix:${matrixId}`).emit('user:presence', user);
      
      const cursor = getUserCursor(user.userId);
      if (cursor) {
        io.to(`matrix:${matrixId}`).emit('user:cursor', { 
          userId: user.userId, 
          cursor 
        });
      }
    });
  }
}

// Check user activity every 30 seconds
setInterval(checkUserActivity, 30 * 1000);

// Clean up offline users every 15 minutes
setInterval(cleanupOfflineUsers, 15 * 60 * 1000);

export const presenceHandlers = {
  initializePresence,
  updatePresence,
  moveCursor,
  hideCursor,
  setOffline,
  addUserToMatrix,
  removeUserFromMatrix,
  getMatrixUsers,
  getUserCursor,
  getAllPresences,
  updateUserActivity,
  checkUserActivity,
  cleanupOfflineUsers,
  getPresenceStats,
  broadcastMatrixPresence,
};

export default presenceHandlers;