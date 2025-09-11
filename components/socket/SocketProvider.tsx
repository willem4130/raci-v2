/**
 * Socket.io Provider Component for RACI Matrix Real-time Collaboration
 * 
 * Provides Socket.io context and connection management for the entire application.
 * Handles authentication, connection state, and global Socket.io events.
 */

'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useSocket } from '@/lib/socket/client';
import type { AuthData, ConnectionStatus, SocketError } from '@/types/socket';

interface SocketContextValue {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  latency: number;
  connectionStatus: ConnectionStatus | null;
  connect: (authData: AuthData) => Promise<boolean>;
  disconnect: () => void;
  clearError: () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

interface SocketProviderProps {
  children: React.ReactNode;
  autoConnect?: boolean;
  userId?: string;
  userName?: string;
  userEmail?: string;
}

/**
 * Socket.io Provider Component
 */
export function SocketProvider({ 
  children, 
  autoConnect = false, 
  userId,
  userName,
  userEmail 
}: SocketProviderProps) {
  const { socket, isConnected, isConnecting, error, latency, connect, disconnect } = useSocket();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  // Handle Socket.io events
  useEffect(() => {
    if (!socket) return;

    const handleConnectionStatus = (status: ConnectionStatus) => {
      setConnectionStatus(status);
      if (status.error) {
        setLastError(status.error);
      }
    };

    const handleError = (socketError: SocketError) => {
      console.error('Socket error:', socketError);
      setLastError(socketError.message);
    };

    const handleConnect = () => {
      console.log('✅ Connected to Socket.io server');
      setLastError(null);
    };

    const handleDisconnect = (reason: string) => {
      console.log('🔌 Disconnected from Socket.io server:', reason);
      if (reason === 'io client disconnect') {
        // Client initiated disconnect - don't show error
        setLastError(null);
      } else {
        setLastError(`Disconnected: ${reason}`);
      }
    };

    const handleConnectError = (err: any) => {
      console.error('❌ Connection error:', err);
      setLastError(err.message || 'Failed to connect to server');
    };

    // Attach event listeners
    socket.on('connection:status', handleConnectionStatus);
    socket.on('error', handleError);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    return () => {
      // Cleanup event listeners
      socket.off('connection:status', handleConnectionStatus);
      socket.off('error', handleError);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
    };
  }, [socket]);

  // Auto-connect if enabled and user data is available
  useEffect(() => {
    if (autoConnect && userId && userName && !isConnected && !isConnecting) {
      const authData: AuthData = {
        token: `user_${userId}_${userName}_${Date.now()}`, // Mock token - replace with real JWT
        userId,
        userName,
        email: userEmail,
      };

      connect(authData).catch((err) => {
        console.error('Auto-connect failed:', err);
        setLastError('Auto-connect failed');
      });
    }
  }, [autoConnect, userId, userName, userEmail, isConnected, isConnecting, connect]);

  // Handle connection method
  const handleConnect = useCallback(async (authData: AuthData): Promise<boolean> => {
    setLastError(null);
    try {
      return await connect(authData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Connection failed';
      setLastError(errorMessage);
      return false;
    }
  }, [connect]);

  // Handle disconnect method
  const handleDisconnect = useCallback(() => {
    setLastError(null);
    disconnect();
  }, [disconnect]);

  // Clear error method
  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  const contextValue: SocketContextValue = {
    isConnected,
    isConnecting,
    error: error || lastError,
    latency,
    connectionStatus,
    connect: handleConnect,
    disconnect: handleDisconnect,
    clearError,
  };

  return (
    <SocketContext.Provider value={contextValue}>
      {children}
    </SocketContext.Provider>
  );
}

/**
 * Hook to use Socket.io context
 */
export function useSocketContext(): SocketContextValue {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocketContext must be used within a SocketProvider');
  }
  return context;
}

/**
 * Connection Status Display Component
 */
export function ConnectionStatus() {
  const { isConnected, isConnecting, error, latency, clearError } = useSocketContext();

  if (error) {
    return (
      <div className="flex items-center space-x-2 px-3 py-2 bg-red-50 border border-red-200 rounded-md">
        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
        <span className="text-sm text-red-700">
          Connection Error: {error}
        </span>
        <button
          onClick={clearError}
          className="text-red-500 hover:text-red-700 text-sm underline ml-2"
        >
          Dismiss
        </button>
      </div>
    );
  }

  if (isConnecting) {
    return (
      <div className="flex items-center space-x-2 px-3 py-2 bg-yellow-50 border border-yellow-200 rounded-md">
        <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
        <span className="text-sm text-yellow-700">Connecting...</span>
      </div>
    );
  }

  if (isConnected) {
    return (
      <div className="flex items-center space-x-2 px-3 py-2 bg-green-50 border border-green-200 rounded-md">
        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        <span className="text-sm text-green-700">
          Connected {latency > 0 && `(${latency}ms)`}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-md">
      <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
      <span className="text-sm text-gray-600">Disconnected</span>
    </div>
  );
}

/**
 * Connect Button Component
 */
interface ConnectButtonProps {
  userId: string;
  userName: string;
  userEmail?: string;
  className?: string;
}

export function ConnectButton({ userId, userName, userEmail, className = '' }: ConnectButtonProps) {
  const { isConnected, isConnecting, connect, disconnect } = useSocketContext();

  const handleToggleConnection = async () => {
    if (isConnected) {
      disconnect();
    } else {
      const authData: AuthData = {
        token: `user_${userId}_${userName}_${Date.now()}`, // Mock token - replace with real JWT
        userId,
        userName,
        email: userEmail,
      };

      await connect(authData);
    }
  };

  return (
    <button
      onClick={handleToggleConnection}
      disabled={isConnecting}
      className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
        isConnected
          ? 'bg-red-600 hover:bg-red-700 text-white'
          : 'bg-blue-600 hover:bg-blue-700 text-white'
      } disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      {isConnecting ? 'Connecting...' : isConnected ? 'Disconnect' : 'Connect'}
    </button>
  );
}

export default SocketProvider;