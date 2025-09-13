/**
 * Socket.io Client Integration for RACI Matrix Real-time Collaboration
 * 
 * Production-ready client-side Socket.io implementation with React hooks,
 * automatic reconnection, error handling, and comprehensive state management.
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  MatrixData,
  MatrixUpdate,
  UserPresence,
  CursorPosition,
  ConnectionStatus,
  SocketError,
  UseSocketConfig,
  MatrixCollaboration,
  AuthData
} from '@/types/socket';

// Socket instance (singleton)
let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

// Default configuration
const DEFAULT_CONFIG: UseSocketConfig = {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  timeout: 20000,
};

/**
 * Get or create Socket.io client instance
 */
function getSocketInstance(): Socket<ServerToClientEvents, ClientToServerEvents> {
  if (!socket) {
    const serverUrl = process.env.NODE_ENV === 'production' 
      ? process.env.NEXT_PUBLIC_SOCKET_URL || ''
      : 'http://localhost:3000';

    socket = io(serverUrl, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      upgrade: true,
      rememberUpgrade: true,
      ...DEFAULT_CONFIG,
    });

    // Global error handling
    socket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error);
    });

    socket.on('disconnect', (reason) => {
      console.log('🔌 Socket disconnected:', reason);
    });

    socket.on('error', (error: SocketError) => {
      console.error('❌ Socket error:', error);
    });
  }

  return socket;
}

/**
 * Hook for Socket.io connection management
 */
export function useSocket(config: UseSocketConfig = {}) {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latency, setLatency] = useState<number>(0);
  
  const configRef = useRef({ ...DEFAULT_CONFIG, ...config });
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);

  // Initialize socket
  useEffect(() => {
    socketRef.current = getSocketInstance();
    const currentSocket = socketRef.current;

    // Connection event handlers
    const handleConnect = () => {
      console.log('✅ Socket connected');
      setIsConnected(true);
      setIsConnecting(false);
      setError(null);
    };

    const handleDisconnect = (reason: string) => {
      console.log('🔌 Socket disconnected:', reason);
      setIsConnected(false);
      setIsConnecting(false);
    };

    const handleConnectError = (error: any) => {
      console.error('❌ Socket connection error:', error);
      setIsConnected(false);
      setIsConnecting(false);
      setError(error.message || 'Connection failed');
    };

    const handleReconnect = (attempt: number) => {
      console.log(`🔄 Socket reconnected (attempt ${attempt})`);
      setIsConnected(true);
      setIsConnecting(false);
      setError(null);
    };

    const handleReconnectAttempt = (attempt: number) => {
      console.log(`🔄 Socket reconnection attempt ${attempt}`);
      setIsConnecting(true);
    };

    const handleReconnectError = (error: any) => {
      console.error('❌ Socket reconnection error:', error);
      setError(error.message || 'Reconnection failed');
    };

    const handleReconnectFailed = () => {
      console.error('❌ Socket reconnection failed');
      setIsConnecting(false);
      setError('Failed to reconnect after multiple attempts');
    };

    // Attach event listeners
    currentSocket.on('connect', handleConnect);
    currentSocket.on('disconnect', handleDisconnect);
    currentSocket.on('connect_error', handleConnectError);
    (currentSocket as any).on('reconnect', handleReconnect);
    (currentSocket as any).on('reconnect_attempt', handleReconnectAttempt);
    (currentSocket as any).on('reconnect_error', handleReconnectError);
    (currentSocket as any).on('reconnect_failed', handleReconnectFailed);

    // Auto-connect if enabled
    if (configRef.current.autoConnect && !currentSocket.connected) {
      currentSocket.connect();
      setIsConnecting(true);
    }

    return () => {
      // Cleanup event listeners
      currentSocket.off('connect', handleConnect);
      currentSocket.off('disconnect', handleDisconnect);
      currentSocket.off('connect_error', handleConnectError);
      (currentSocket as any).off('reconnect', handleReconnect);
      (currentSocket as any).off('reconnect_attempt', handleReconnectAttempt);
      (currentSocket as any).off('reconnect_error', handleReconnectError);
      (currentSocket as any).off('reconnect_failed', handleReconnectFailed);
    };
  }, []);

  // Heartbeat and latency monitoring
  useEffect(() => {
    if (!isConnected || !socketRef.current) return;

    const heartbeatInterval = setInterval(() => {
      const startTime = Date.now();
      socketRef.current?.emit('ping', (responseTime: number) => {
        const currentLatency = Date.now() - startTime;
        setLatency(currentLatency);
      });
    }, 30000); // Every 30 seconds

    return () => clearInterval(heartbeatInterval);
  }, [isConnected]);

  // Connect method
  const connect = useCallback(async (authData: AuthData): Promise<boolean> => {
    if (!socketRef.current) return false;

    return new Promise((resolve) => {
      const currentSocket = socketRef.current!;
      
      // Set auth data
      currentSocket.auth = authData;
      
      setIsConnecting(true);
      setError(null);

      const onConnect = () => {
        currentSocket.off('connect', onConnect);
        currentSocket.off('connect_error', onConnectError);
        resolve(true);
      };

      const onConnectError = (error: any) => {
        currentSocket.off('connect', onConnect);
        currentSocket.off('connect_error', onConnectError);
        setError(error.message || 'Authentication failed');
        resolve(false);
      };

      currentSocket.on('connect', onConnect);
      currentSocket.on('connect_error', onConnectError);
      
      currentSocket.connect();
    });
  }, []);

  // Disconnect method
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    isConnecting,
    error,
    latency,
    connect,
    disconnect,
  };
}

/**
 * Hook for RACI Matrix real-time collaboration
 */
export function useMatrixCollaboration(matrixId: string | null) {
  const { socket, isConnected } = useSocket();
  
  const [collaboration, setCollaboration] = useState<MatrixCollaboration>({
    matrix: null,
    users: [],
    cursors: new Map(),
    connected: false,
    loading: false,
    error: null,
    lastUpdate: null,
  });

  // Join matrix room
  const joinMatrix = useCallback(async (id: string): Promise<boolean> => {
    if (!socket || !isConnected) {
      setCollaboration(prev => ({ ...prev, error: 'Not connected to server' }));
      return false;
    }

    setCollaboration(prev => ({ ...prev, loading: true, error: null }));

    return new Promise((resolve) => {
      socket.emit('matrix:join', id, (success: boolean, data?: MatrixData) => {
        if (success && data) {
          setCollaboration(prev => ({
            ...prev,
            matrix: data,
            connected: true,
            loading: false,
            error: null,
          }));
          resolve(true);
        } else {
          setCollaboration(prev => ({
            ...prev,
            loading: false,
            error: 'Failed to join matrix room',
          }));
          resolve(false);
        }
      });
    });
  }, [socket, isConnected]);

  // Leave matrix room
  const leaveMatrix = useCallback(() => {
    if (!socket || !matrixId) return;

    socket.emit('matrix:leave', matrixId);
    setCollaboration(prev => ({
      ...prev,
      connected: false,
      users: [],
      cursors: new Map(),
    }));
  }, [socket, matrixId]);

  // Update matrix assignment
  const updateMatrix = useCallback(async (update: MatrixUpdate): Promise<boolean> => {
    if (!socket || !isConnected) {
      setCollaboration(prev => ({ ...prev, error: 'Not connected to server' }));
      return false;
    }

    return new Promise((resolve) => {
      socket.emit('matrix:update', update, (success: boolean, conflict?: MatrixUpdate) => {
        if (success) {
          setCollaboration(prev => ({ ...prev, lastUpdate: new Date().toISOString() }));
          resolve(true);
        } else {
          if (conflict) {
            setCollaboration(prev => ({ 
              ...prev, 
              error: `Conflict detected: ${conflict.userName} also modified this assignment` 
            }));
          } else {
            setCollaboration(prev => ({ ...prev, error: 'Failed to update matrix' }));
          }
          resolve(false);
        }
      });
    });
  }, [socket, isConnected]);

  // Update cursor position
  const updateCursor = useCallback((cursor: CursorPosition) => {
    if (!socket || !isConnected) return;
    socket.emit('cursor:move', cursor);
  }, [socket, isConnected]);

  // Hide cursor
  const hideCursor = useCallback(() => {
    if (!socket || !isConnected) return;
    socket.emit('cursor:hide');
  }, [socket, isConnected]);

  // Update user presence
  const updatePresence = useCallback((presence: Partial<UserPresence>) => {
    if (!socket || !isConnected) return;
    socket.emit('presence:update', presence);
  }, [socket, isConnected]);

  // Set up event listeners
  useEffect(() => {
    if (!socket) return;

    const handleMatrixUpdated = (update: MatrixUpdate) => {
      setCollaboration(prev => {
        if (!prev.matrix) return prev;

        // Update the specific assignment
        const updatedMatrix = { ...prev.matrix };
        const assignment = updatedMatrix.assignments.find(a => a.id === update.assignmentId);
        if (assignment) {
          assignment.role = update.role;
          updatedMatrix.lastModified = update.timestamp;
        }

        return {
          ...prev,
          matrix: updatedMatrix,
          lastUpdate: update.timestamp,
        };
      });
    };

    const handleMatrixSync = (data: MatrixData) => {
      setCollaboration(prev => ({
        ...prev,
        matrix: data,
        lastUpdate: data.lastModified,
      }));
    };

    const handleMatrixConflict = (data: { update: MatrixUpdate; conflictWith: MatrixUpdate }) => {
      setCollaboration(prev => ({
        ...prev,
        error: `Conflict: ${data.conflictWith.userName} also modified this assignment`,
      }));
    };

    const handleUserJoined = (user: UserPresence) => {
      setCollaboration(prev => ({
        ...prev,
        users: [...prev.users.filter(u => u.userId !== user.userId), user],
      }));
    };

    const handleUserLeft = (userId: string) => {
      setCollaboration(prev => ({
        ...prev,
        users: prev.users.filter(u => u.userId !== userId),
        cursors: new Map([...prev.cursors].filter(([id]) => id !== userId)),
      }));
    };

    const handleUserPresence = (user: UserPresence) => {
      setCollaboration(prev => ({
        ...prev,
        users: prev.users.map(u => u.userId === user.userId ? user : u),
      }));
    };

    const handleUserCursor = (data: { userId: string; cursor: CursorPosition }) => {
      setCollaboration(prev => {
        const newCursors = new Map(prev.cursors);
        if (data.cursor.x === -1 && data.cursor.y === -1) {
          // Hide cursor
          newCursors.delete(data.userId);
        } else {
          newCursors.set(data.userId, data.cursor);
        }
        return { ...prev, cursors: newCursors };
      });
    };

    const handleConnectionStatus = (status: ConnectionStatus) => {
      setCollaboration(prev => ({
        ...prev,
        connected: status.connected,
        error: status.error || null,
      }));
    };

    const handleError = (error: SocketError) => {
      setCollaboration(prev => ({
        ...prev,
        error: error.message,
      }));
    };

    // Attach event listeners
    socket.on('matrix:updated', handleMatrixUpdated);
    socket.on('matrix:sync', handleMatrixSync);
    socket.on('matrix:conflict', handleMatrixConflict);
    socket.on('user:joined', handleUserJoined);
    socket.on('user:left', handleUserLeft);
    socket.on('user:presence', handleUserPresence);
    socket.on('user:cursor', handleUserCursor);
    socket.on('connection:status', handleConnectionStatus);
    socket.on('error', handleError);

    return () => {
      // Cleanup event listeners
      socket.off('matrix:updated', handleMatrixUpdated);
      socket.off('matrix:sync', handleMatrixSync);
      socket.off('matrix:conflict', handleMatrixConflict);
      socket.off('user:joined', handleUserJoined);
      socket.off('user:left', handleUserLeft);
      socket.off('user:presence', handleUserPresence);
      socket.off('user:cursor', handleUserCursor);
      socket.off('connection:status', handleConnectionStatus);
      socket.off('error', handleError);
    };
  }, [socket]);

  // Auto-join matrix room when matrixId changes
  useEffect(() => {
    if (matrixId && isConnected) {
      joinMatrix(matrixId);
    } else if (!matrixId) {
      leaveMatrix();
    }

    return () => {
      if (matrixId) {
        leaveMatrix();
      }
    };
  }, [matrixId, isConnected, joinMatrix, leaveMatrix]);

  return {
    ...collaboration,
    joinMatrix,
    leaveMatrix,
    updateMatrix,
    updateCursor,
    hideCursor,
    updatePresence,
  };
}

/**
 * Hook for connection status monitoring
 */
export function useConnectionStatus() {
  const { socket, isConnected, isConnecting, error, latency } = useSocket();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    connected: false,
    reconnecting: false,
    latency: 0,
  });

  useEffect(() => {
    setConnectionStatus({
      connected: isConnected,
      reconnecting: isConnecting,
      latency,
      error: error || undefined,
    });
  }, [isConnected, isConnecting, latency, error]);

  useEffect(() => {
    if (!socket) return;

    const handleConnectionStatus = (status: ConnectionStatus) => {
      setConnectionStatus(status);
    };

    socket.on('connection:status', handleConnectionStatus);

    return () => {
      socket.off('connection:status', handleConnectionStatus);
    };
  }, [socket]);

  return connectionStatus;
}

/**
 * Cleanup function for when component unmounts or app closes
 */
export function cleanup() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

// Cleanup on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', cleanup);
}

// Export individual functions for named imports
export { useSocket as SocketClient };
export { useMatrixCollaboration as createSocketClient };

export default {
  useSocket,
  useMatrixCollaboration,
  useConnectionStatus,
  cleanup,
};