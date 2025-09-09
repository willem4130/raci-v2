/**
 * Socket.io Integration Route for Next.js App Router
 * 
 * Handles WebSocket upgrade requests and initializes Socket.io server
 * with proper Next.js integration for real-time collaboration.
 */

import { NextRequest } from 'next/server';
import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { initializeSocketServer, getSocketServer } from '@/server/socket/server';

// Global variables to store server instances
let httpServer: HTTPServer | null = null;
let socketServer: SocketIOServer | null = null;

/**
 * Handle WebSocket upgrade requests
 */
export async function GET(request: NextRequest) {
  // Check if this is a WebSocket upgrade request
  const upgrade = request.headers.get('upgrade');
  
  if (upgrade !== 'websocket') {
    // Return Socket.io server status for regular HTTP requests
    try {
      const io = getSocketServer();
      
      const response = {
        status: io ? 'running' : 'not_initialized',
        timestamp: new Date().toISOString(),
        message: io ? 'Socket.io server is running' : 'Socket.io server not initialized'
      };

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: 'Failed to check server status' }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }
  }

  // For WebSocket upgrade, we need to handle this differently
  // Next.js API routes don't directly support WebSocket upgrades
  // We'll return instructions for the client
  return new Response(JSON.stringify({
    message: 'WebSocket upgrade not supported in this route',
    instructions: 'Use Socket.io client to connect to the main server',
    socketPath: '/socket.io/',
  }), {
    status: 426, // Upgrade Required
    headers: {
      'Content-Type': 'application/json',
      'Upgrade': 'websocket',
    },
  });
}