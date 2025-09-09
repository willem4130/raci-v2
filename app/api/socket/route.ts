/**
 * Socket.io API Route for Next.js App Router
 * 
 * Integrates Socket.io server with Next.js using API routes,
 * providing WebSocket functionality for real-time collaboration.
 */

import { NextRequest, NextResponse } from 'next/server';
import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { initializeSocketServer, getSocketServer } from '@/server/socket/server';

// Store the HTTP server instance
let httpServer: HTTPServer | null = null;

/**
 * GET handler - Returns Socket.io server status
 */
export async function GET() {
  try {
    const io = getSocketServer();
    
    if (!io) {
      return NextResponse.json(
        { error: 'Socket.io server not initialized' },
        { status: 503 }
      );
    }

    // Get server statistics
    const sockets = await io.fetchSockets();
    const rooms = await io.sockets.adapter.rooms;
    
    const stats = {
      status: 'running',
      connectedClients: sockets.length,
      totalRooms: rooms.size,
      matrixRooms: Array.from(rooms.keys()).filter(name => name.startsWith('matrix:')).length,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json(stats);

  } catch (error) {
    console.error('Socket.io status error:', error);
    return NextResponse.json(
      { error: 'Failed to get Socket.io status' },
      { status: 500 }
    );
  }
}

/**
 * POST handler - Initialize Socket.io server
 */
export async function POST(request: NextRequest) {
  try {
    const existingServer = getSocketServer();
    
    if (existingServer) {
      return NextResponse.json({
        message: 'Socket.io server already running',
        status: 'running'
      });
    }

    // In Next.js API routes, we need to create an HTTP server
    // This is a simplified approach - in production, you might want to use a custom server
    const { createServer } = await import('http');
    
    if (!httpServer) {
      httpServer = createServer();
    }

    // Initialize Socket.io server
    const io = initializeSocketServer(httpServer);
    
    return NextResponse.json({
      message: 'Socket.io server initialized successfully',
      status: 'running'
    });

  } catch (error) {
    console.error('Socket.io initialization error:', error);
    return NextResponse.json(
      { error: 'Failed to initialize Socket.io server' },
      { status: 500 }
    );
  }
}

/**
 * DELETE handler - Stop Socket.io server
 */
export async function DELETE() {
  try {
    const io = getSocketServer();
    
    if (!io) {
      return NextResponse.json({
        message: 'Socket.io server not running',
        status: 'stopped'
      });
    }

    // Close all connections
    io.close(() => {
      console.log('Socket.io server stopped');
    });

    if (httpServer) {
      httpServer.close();
      httpServer = null;
    }

    return NextResponse.json({
      message: 'Socket.io server stopped successfully',
      status: 'stopped'
    });

  } catch (error) {
    console.error('Socket.io shutdown error:', error);
    return NextResponse.json(
      { error: 'Failed to stop Socket.io server' },
      { status: 500 }
    );
  }
}