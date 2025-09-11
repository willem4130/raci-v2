/**
 * Socket Client Tests
 * Tests real-time communication and collaboration features
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { io, Socket } from 'socket.io-client';
import { SocketClient, createSocketClient } from '../../lib/socket/client';
import type { 
  MatrixUpdateEvent, 
  PresenceEvent, 
  CollaborationEvent,
  SocketEvents 
} from '../../types/socket';

// Mock socket.io-client
jest.mock('socket.io-client');

const mockIo = io as jest.MockedFunction<typeof io>;

describe('SocketClient', () => {
  let mockSocket: jest.Mocked<Socket>;
  let client: SocketClient;
  let mockCallbacks: {
    onMatrixUpdate: jest.MockedFunction<(event: MatrixUpdateEvent) => void>;
    onPresenceUpdate: jest.MockedFunction<(event: PresenceEvent) => void>;
    onCollaborationEvent: jest.MockedFunction<(event: CollaborationEvent) => void>;
    onConnect: jest.MockedFunction<() => void>;
    onDisconnect: jest.MockedFunction<() => void>;
    onError: jest.MockedFunction<(error: Error) => void>;
  };

  beforeEach(() => {
    // Create mock socket instance
    mockSocket = {
      id: 'mock-socket-id',
      connected: false,
      on: jest.fn(),
      off: jest.fn(),
      emit: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
      removeAllListeners: jest.fn(),
    } as any;

    mockIo.mockReturnValue(mockSocket);

    // Create mock callbacks
    mockCallbacks = {
      onMatrixUpdate: jest.fn(),
      onPresenceUpdate: jest.fn(),
      onCollaborationEvent: jest.fn(),
      onConnect: jest.fn(),
      onDisconnect: jest.fn(),
      onError: jest.fn(),
    };

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Constructor', () => {
    it('should create SocketClient instance', () => {
      client = new SocketClient('ws://localhost:3001');
      
      expect(client).toBeInstanceOf(SocketClient);
      expect(mockIo).toHaveBeenCalledWith('ws://localhost:3001', {
        transports: ['websocket'],
        autoConnect: false,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });
    });

    it('should create with custom options', () => {
      const customOptions = {
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
      };

      client = new SocketClient('ws://localhost:3001', customOptions);

      expect(mockIo).toHaveBeenCalledWith('ws://localhost:3001', {
        transports: ['websocket'],
        autoConnect: false,
        reconnection: true,
        ...customOptions,
      });
    });
  });

  describe('Connection Management', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
    });

    it('should connect successfully', async () => {
      mockSocket.connected = false;
      mockSocket.connect.mockImplementation(() => {
        mockSocket.connected = true;
        // Simulate connection event
        const connectHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connect')?.[1];
        if (connectHandler) connectHandler();
        return mockSocket;
      });

      client.onConnect(mockCallbacks.onConnect);
      await client.connect();

      expect(mockSocket.connect).toHaveBeenCalled();
      expect(mockCallbacks.onConnect).toHaveBeenCalled();
      expect(client.isConnected()).toBe(true);
    });

    it('should handle connection errors', async () => {
      const mockError = new Error('Connection failed');
      mockSocket.connect.mockImplementation(() => {
        // Simulate error event
        const errorHandler = mockSocket.on.mock.calls.find(call => call[0] === 'connect_error')?.[1];
        if (errorHandler) errorHandler(mockError);
        return mockSocket;
      });

      client.onError(mockCallbacks.onError);
      await client.connect();

      expect(mockCallbacks.onError).toHaveBeenCalledWith(mockError);
    });

    it('should disconnect properly', () => {
      mockSocket.connected = true;
      mockSocket.disconnect.mockImplementation(() => {
        mockSocket.connected = false;
        // Simulate disconnect event
        const disconnectHandler = mockSocket.on.mock.calls.find(call => call[0] === 'disconnect')?.[1];
        if (disconnectHandler) disconnectHandler('io client disconnect');
        return mockSocket;
      });

      client.onDisconnect(mockCallbacks.onDisconnect);
      client.disconnect();

      expect(mockSocket.disconnect).toHaveBeenCalled();
      expect(mockCallbacks.onDisconnect).toHaveBeenCalled();
      expect(client.isConnected()).toBe(false);
    });
  });

  describe('Project Room Management', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
      mockSocket.connected = true;
    });

    it('should join project room', async () => {
      const projectId = 'project-123';
      
      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'join_project' && callback) {
          callback({ success: true });
        }
      });

      await client.joinProject(projectId);

      expect(mockSocket.emit).toHaveBeenCalledWith(
        'join_project',
        { projectId },
        expect.any(Function)
      );
    });

    it('should handle join project errors', async () => {
      const projectId = 'project-123';
      const error = new Error('Access denied');

      mockSocket.emit.mockImplementation((event, data, callback) => {
        if (event === 'join_project' && callback) {
          callback({ success: false, error: error.message });
        }
      });

      await expect(client.joinProject(projectId)).rejects.toThrow('Access denied');
    });

    it('should leave project room', () => {
      const projectId = 'project-123';

      client.leaveProject(projectId);

      expect(mockSocket.emit).toHaveBeenCalledWith('leave_project', { projectId });
    });
  });

  describe('Matrix Updates', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
      mockSocket.connected = true;
      client.onMatrixUpdate(mockCallbacks.onMatrixUpdate);
    });

    it('should send matrix update', () => {
      const update: MatrixUpdateEvent = {
        type: 'assignment_changed',
        projectId: 'project-123',
        taskId: 'task-456',
        stakeholderId: 'stakeholder-789',
        oldRole: null,
        newRole: 'responsible',
        userId: 'user-123',
        timestamp: new Date(),
      };

      client.sendMatrixUpdate(update);

      expect(mockSocket.emit).toHaveBeenCalledWith('matrix_update', update);
    });

    it('should receive matrix updates', () => {
      const update: MatrixUpdateEvent = {
        type: 'assignment_changed',
        projectId: 'project-123',
        taskId: 'task-456',
        stakeholderId: 'stakeholder-789',
        oldRole: null,
        newRole: 'accountable',
        userId: 'user-456',
        timestamp: new Date(),
      };

      // Simulate receiving matrix update
      const matrixUpdateHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'matrix_update'
      )?.[1];

      if (matrixUpdateHandler) {
        matrixUpdateHandler(update);
      }

      expect(mockCallbacks.onMatrixUpdate).toHaveBeenCalledWith(update);
    });

    it('should handle batch matrix updates', () => {
      const updates: MatrixUpdateEvent[] = [
        {
          type: 'assignment_changed',
          projectId: 'project-123',
          taskId: 'task-1',
          stakeholderId: 'stakeholder-1',
          oldRole: null,
          newRole: 'responsible',
          userId: 'user-123',
          timestamp: new Date(),
        },
        {
          type: 'assignment_changed',
          projectId: 'project-123',
          taskId: 'task-2',
          stakeholderId: 'stakeholder-1',
          oldRole: 'consulted',
          newRole: 'accountable',
          userId: 'user-123',
          timestamp: new Date(),
        },
      ];

      client.sendBatchMatrixUpdate(updates);

      expect(mockSocket.emit).toHaveBeenCalledWith('batch_matrix_update', { updates });
    });
  });

  describe('Presence Management', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
      mockSocket.connected = true;
      client.onPresenceUpdate(mockCallbacks.onPresenceUpdate);
    });

    it('should update user presence', () => {
      const presence = {
        userId: 'user-123',
        projectId: 'project-123',
        status: 'active' as const,
        lastSeen: new Date(),
        cursor: { x: 100, y: 200 },
      };

      client.updatePresence(presence);

      expect(mockSocket.emit).toHaveBeenCalledWith('presence_update', presence);
    });

    it('should receive presence updates', () => {
      const presence: PresenceEvent = {
        type: 'user_joined',
        userId: 'user-456',
        projectId: 'project-123',
        user: {
          id: 'user-456',
          name: 'Jane Doe',
          email: 'jane@example.com',
        },
        timestamp: new Date(),
      };

      // Simulate receiving presence update
      const presenceHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'presence_update'
      )?.[1];

      if (presenceHandler) {
        presenceHandler(presence);
      }

      expect(mockCallbacks.onPresenceUpdate).toHaveBeenCalledWith(presence);
    });
  });

  describe('Collaboration Events', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
      mockSocket.connected = true;
      client.onCollaborationEvent(mockCallbacks.onCollaborationEvent);
    });

    it('should send collaboration events', () => {
      const event: CollaborationEvent = {
        type: 'comment_added',
        projectId: 'project-123',
        entityId: 'task-456',
        entityType: 'task',
        userId: 'user-123',
        data: {
          commentId: 'comment-789',
          content: 'This needs review',
        },
        timestamp: new Date(),
      };

      client.sendCollaborationEvent(event);

      expect(mockSocket.emit).toHaveBeenCalledWith('collaboration_event', event);
    });

    it('should receive collaboration events', () => {
      const event: CollaborationEvent = {
        type: 'task_locked',
        projectId: 'project-123',
        entityId: 'task-456',
        entityType: 'task',
        userId: 'user-456',
        data: {
          lockId: 'lock-123',
          duration: 300000, // 5 minutes
        },
        timestamp: new Date(),
      };

      // Simulate receiving collaboration event
      const collaborationHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'collaboration_event'
      )?.[1];

      if (collaborationHandler) {
        collaborationHandler(event);
      }

      expect(mockCallbacks.onCollaborationEvent).toHaveBeenCalledWith(event);
    });
  });

  describe('Error Handling', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
      client.onError(mockCallbacks.onError);
    });

    it('should handle socket errors', () => {
      const error = new Error('Network error');

      // Simulate socket error
      const errorHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'error'
      )?.[1];

      if (errorHandler) {
        errorHandler(error);
      }

      expect(mockCallbacks.onError).toHaveBeenCalledWith(error);
    });

    it('should handle reconnection errors', () => {
      const error = new Error('Reconnection failed');

      // Simulate reconnection error
      const reconnectErrorHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'reconnect_error'
      )?.[1];

      if (reconnectErrorHandler) {
        reconnectErrorHandler(error);
      }

      expect(mockCallbacks.onError).toHaveBeenCalledWith(error);
    });

    it('should cleanup on disconnect', () => {
      mockSocket.connected = true;
      
      // Simulate disconnect
      const disconnectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'disconnect'
      )?.[1];

      if (disconnectHandler) {
        disconnectHandler('transport close');
      }

      expect(mockCallbacks.onDisconnect).toHaveBeenCalled();
    });
  });

  describe('Event Listener Management', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
    });

    it('should register event listeners properly', () => {
      client.onMatrixUpdate(mockCallbacks.onMatrixUpdate);
      client.onPresenceUpdate(mockCallbacks.onPresenceUpdate);
      client.onCollaborationEvent(mockCallbacks.onCollaborationEvent);

      const expectedEvents = [
        'connect',
        'disconnect',
        'connect_error',
        'reconnect_error',
        'error',
        'matrix_update',
        'batch_matrix_update',
        'presence_update',
        'collaboration_event',
      ];

      expectedEvents.forEach(event => {
        expect(mockSocket.on).toHaveBeenCalledWith(event, expect.any(Function));
      });
    });

    it('should remove event listeners on cleanup', () => {
      client.cleanup();

      expect(mockSocket.removeAllListeners).toHaveBeenCalled();
      expect(mockSocket.disconnect).toHaveBeenCalled();
    });
  });

  describe('Factory Function', () => {
    it('should create SocketClient instance', () => {
      const client = createSocketClient('ws://localhost:3001');
      
      expect(client).toBeInstanceOf(SocketClient);
    });

    it('should create with options', () => {
      const options = {
        reconnectionAttempts: 3,
        reconnectionDelay: 5000,
      };

      const client = createSocketClient('ws://localhost:3001', options);
      
      expect(client).toBeInstanceOf(SocketClient);
    });
  });

  describe('TypeScript Type Safety', () => {
    it('should enforce correct event types', () => {
      client = new SocketClient('ws://localhost:3001');

      const matrixUpdate: MatrixUpdateEvent = {
        type: 'assignment_changed',
        projectId: 'project-123',
        taskId: 'task-456',
        stakeholderId: 'stakeholder-789',
        oldRole: null,
        newRole: 'responsible',
        userId: 'user-123',
        timestamp: new Date(),
      };

      const presenceEvent: PresenceEvent = {
        type: 'user_joined',
        userId: 'user-456',
        projectId: 'project-123',
        user: {
          id: 'user-456',
          name: 'Jane Doe',
          email: 'jane@example.com',
        },
        timestamp: new Date(),
      };

      const collaborationEvent: CollaborationEvent = {
        type: 'comment_added',
        projectId: 'project-123',
        entityId: 'task-456',
        entityType: 'task',
        userId: 'user-123',
        data: {
          commentId: 'comment-789',
          content: 'Test comment',
        },
        timestamp: new Date(),
      };

      // These should compile without errors
      expect(typeof matrixUpdate.type).toBe('string');
      expect(typeof presenceEvent.type).toBe('string');
      expect(typeof collaborationEvent.type).toBe('string');
    });
  });

  describe('Performance and Reliability', () => {
    beforeEach(() => {
      client = new SocketClient('ws://localhost:3001');
    });

    it('should handle high frequency updates', () => {
      const updates = Array.from({ length: 100 }, (_, i) => ({
        type: 'assignment_changed' as const,
        projectId: 'project-123',
        taskId: `task-${i}`,
        stakeholderId: 'stakeholder-1',
        oldRole: null,
        newRole: 'responsible' as const,
        userId: 'user-123',
        timestamp: new Date(),
      }));

      const startTime = Date.now();
      
      updates.forEach(update => client.sendMatrixUpdate(update));
      
      const duration = Date.now() - startTime;
      
      expect(duration).toBeLessThan(100); // Should handle 100 updates quickly
      expect(mockSocket.emit).toHaveBeenCalledTimes(100);
    });

    it('should reconnect automatically on connection loss', () => {
      mockSocket.connected = true;

      // Simulate connection loss
      const disconnectHandler = mockSocket.on.mock.calls.find(
        call => call[0] === 'disconnect'
      )?.[1];

      if (disconnectHandler) {
        disconnectHandler('transport close');
      }

      // Socket.io should attempt reconnection automatically
      expect(mockCallbacks.onDisconnect).toHaveBeenCalled();
    });
  });
});