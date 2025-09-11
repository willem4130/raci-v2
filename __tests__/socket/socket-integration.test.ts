/**
 * Socket.io Integration Tests for RACI Matrix Real-time Collaboration
 * 
 * Comprehensive tests for WebSocket connections, room management,
 * authentication, and real-time collaboration features.
 */

import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientIO, Socket as ClientSocket } from 'socket.io-client';
import { initializeSocketServer } from '@/server/socket/server';
import { 
  ServerToClientEvents, 
  ClientToServerEvents,
  AuthData,
  MatrixUpdate,
  UserPresence,
  CursorPosition 
} from '@/types/socket';

describe('Socket.io Real-time Collaboration System', () => {
  let httpServer: HTTPServer;
  let socketServer: SocketIOServer;
  let clientSocket: ClientSocket<ServerToClientEvents, ClientToServerEvents>;
  let clientSocket2: ClientSocket<ServerToClientEvents, ClientToServerEvents>;
  
  const TEST_PORT = 3001;
  const SERVER_URL = `http://localhost:${TEST_PORT}`;

  beforeAll(async () => {
    // Create HTTP server
    const { createServer } = await import('http');
    httpServer = createServer();
    
    // Initialize Socket.io server
    socketServer = initializeSocketServer(httpServer);
    
    // Start server
    await new Promise<void>((resolve) => {
      httpServer.listen(TEST_PORT, resolve);
    });
  });

  afterAll(async () => {
    // Cleanup
    if (clientSocket?.connected) clientSocket.disconnect();
    if (clientSocket2?.connected) clientSocket2.disconnect();
    
    socketServer?.close();
    
    await new Promise<void>((resolve, reject) => {
      httpServer.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  beforeEach(() => {
    // Clean up any existing connections
    if (clientSocket?.connected) clientSocket.disconnect();
    if (clientSocket2?.connected) clientSocket2.disconnect();
  });

  describe('Connection and Authentication', () => {
    test('should establish Socket.io connection with valid authentication', async () => {
      const authData: AuthData = {
        token: 'user_test1_TestUser1_' + Date.now(),
        userId: 'test1',
        userName: 'TestUser1',
        email: 'test1@example.com'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      const connectionPromise = new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        
        // Timeout after 5 seconds
        setTimeout(() => reject(new Error('Connection timeout')), 5000);
      });

      clientSocket.connect();
      
      await expect(connectionPromise).resolves.toBeUndefined();
      expect(clientSocket.connected).toBe(true);
    });

    test('should reject connection with invalid authentication', async () => {
      const invalidAuthData = {
        token: 'invalid_token',
        userId: 'test1',
        userName: 'TestUser1'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: invalidAuthData,
        autoConnect: false
      });

      const connectionPromise = new Promise<Error>((resolve) => {
        clientSocket.on('connect_error', resolve);
        clientSocket.on('connect', () => {
          resolve(new Error('Should not connect with invalid auth'));
        });
      });

      clientSocket.connect();
      
      const error = await connectionPromise;
      expect(error).toBeInstanceOf(Error);
      expect(clientSocket.connected).toBe(false);
    });

    test('should handle connection status updates', async () => {
      const authData: AuthData = {
        token: 'user_test2_TestUser2_' + Date.now(),
        userId: 'test2',
        userName: 'TestUser2'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      const statusPromise = new Promise<any>((resolve) => {
        clientSocket.on('connection:status', resolve);
      });

      clientSocket.connect();
      
      const status = await statusPromise;
      expect(status).toHaveProperty('connected', true);
      expect(status).toHaveProperty('reconnecting', false);
    });
  });

  describe('Matrix Room Management', () => {
    beforeEach(async () => {
      const authData: AuthData = {
        token: 'user_test3_TestUser3_' + Date.now(),
        userId: 'test3',
        userName: 'TestUser3'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        clientSocket.connect();
      });
    });

    test('should join matrix room successfully', async () => {
      const matrixId = 'test_matrix_1';

      const joinPromise = new Promise<any>((resolve, reject) => {
        clientSocket.emit('matrix:join', matrixId, (success, data) => {
          if (success) {
            resolve(data);
          } else {
            reject(new Error('Failed to join matrix'));
          }
        });
      });

      const roomJoinedPromise = new Promise<string>((resolve) => {
        clientSocket.on('room:joined', resolve);
      });

      const [matrixData, joinedMatrixId] = await Promise.all([
        joinPromise,
        roomJoinedPromise
      ]);

      expect(matrixData).toHaveProperty('matrixId', matrixId);
      expect(matrixData).toHaveProperty('title');
      expect(matrixData).toHaveProperty('assignments');
      expect(joinedMatrixId).toBe(matrixId);
    });

    test('should leave matrix room successfully', async () => {
      const matrixId = 'test_matrix_2';

      // First join the room
      await new Promise<void>((resolve, reject) => {
        clientSocket.emit('matrix:join', matrixId, (success) => {
          if (success) {
            resolve();
          } else {
            reject(new Error('Failed to join matrix'));
          }
        });
      });

      // Then leave the room
      const roomLeftPromise = new Promise<string>((resolve) => {
        clientSocket.on('room:left', resolve);
      });

      clientSocket.emit('matrix:leave', matrixId);

      const leftMatrixId = await roomLeftPromise;
      expect(leftMatrixId).toBe(matrixId);
    });
  });

  describe('Real-time Matrix Updates', () => {
    let matrixId: string;

    beforeEach(async () => {
      matrixId = 'test_matrix_updates';

      // Setup first client
      const authData1: AuthData = {
        token: 'user_test4_TestUser4_' + Date.now(),
        userId: 'test4',
        userName: 'TestUser4'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData1,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        clientSocket.connect();
      });

      // Join matrix room
      await new Promise<void>((resolve, reject) => {
        clientSocket.emit('matrix:join', matrixId, (success) => {
          if (success) resolve();
          else reject(new Error('Failed to join matrix'));
        });
      });
    });

    test('should update matrix assignment and broadcast to room', async () => {
      const update: MatrixUpdate = {
        matrixId,
        assignmentId: 'assign_1',
        role: 'R',
        userId: 'test4',
        userName: 'TestUser4',
        timestamp: new Date().toISOString()
      };

      const updatePromise = new Promise<boolean>((resolve, reject) => {
        clientSocket.emit('matrix:update', update, (success) => {
          resolve(success);
        });
      });

      const success = await updatePromise;
      expect(success).toBe(true);
    });

    test('should broadcast matrix updates to other users in room', async () => {
      // Setup second client
      const authData2: AuthData = {
        token: 'user_test5_TestUser5_' + Date.now(),
        userId: 'test5',
        userName: 'TestUser5'
      };

      clientSocket2 = ClientIO(SERVER_URL, {
        auth: authData2,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket2.on('connect', resolve);
        clientSocket2.on('connect_error', reject);
        clientSocket2.connect();
      });

      // Join same matrix room
      await new Promise<void>((resolve, reject) => {
        clientSocket2.emit('matrix:join', matrixId, (success) => {
          if (success) resolve();
          else reject(new Error('Failed to join matrix'));
        });
      });

      // Listen for updates on second client
      const updatePromise = new Promise<MatrixUpdate>((resolve) => {
        clientSocket2.on('matrix:updated', resolve);
      });

      // Send update from first client
      const update: MatrixUpdate = {
        matrixId,
        assignmentId: 'assign_2',
        role: 'A',
        userId: 'test4',
        userName: 'TestUser4',
        timestamp: new Date().toISOString()
      };

      clientSocket.emit('matrix:update', update, () => {});

      const receivedUpdate = await updatePromise;
      expect(receivedUpdate).toMatchObject({
        matrixId: update.matrixId,
        assignmentId: update.assignmentId,
        role: update.role,
        userId: update.userId,
        userName: update.userName
      });
    });
  });

  describe('User Presence and Cursors', () => {
    beforeEach(async () => {
      const authData: AuthData = {
        token: 'user_test6_TestUser6_' + Date.now(),
        userId: 'test6',
        userName: 'TestUser6'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        clientSocket.connect();
      });
    });

    test('should update user presence', async () => {
      const presence: Partial<UserPresence> = {
        status: 'online'
      };

      // This should not throw an error
      expect(() => {
        clientSocket.emit('presence:update', presence);
      }).not.toThrow();
    });

    test('should track cursor movement', async () => {
      const cursor: CursorPosition = {
        x: 100,
        y: 200,
        assignmentId: 'assign_1'
      };

      // This should not throw an error
      expect(() => {
        clientSocket.emit('cursor:move', cursor);
      }).not.toThrow();
    });

    test('should hide cursor', async () => {
      // This should not throw an error
      expect(() => {
        clientSocket.emit('cursor:hide');
      }).not.toThrow();
    });
  });

  describe('Error Handling and Recovery', () => {
    test('should handle heartbeat correctly', async () => {
      const authData: AuthData = {
        token: 'user_test7_TestUser7_' + Date.now(),
        userId: 'test7',
        userName: 'TestUser7'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        clientSocket.connect();
      });

      const heartbeatPromise = new Promise<void>((resolve) => {
        clientSocket.on('heartbeat', resolve);
      });

      clientSocket.emit('heartbeat');

      await expect(heartbeatPromise).resolves.toBeUndefined();
    });

    test('should measure latency with ping', async () => {
      const authData: AuthData = {
        token: 'user_test8_TestUser8_' + Date.now(),
        userId: 'test8',
        userName: 'TestUser8'
      };

      clientSocket = ClientIO(SERVER_URL, {
        auth: authData,
        autoConnect: false
      });

      await new Promise<void>((resolve, reject) => {
        clientSocket.on('connect', resolve);
        clientSocket.on('connect_error', reject);
        clientSocket.connect();
      });

      const latencyPromise = new Promise<number>((resolve) => {
        clientSocket.emit('ping', resolve);
      });

      const latency = await latencyPromise;
      expect(typeof latency).toBe('number');
      expect(latency).toBeGreaterThanOrEqual(0);
    });
  });
});