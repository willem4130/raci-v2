# Socket.io Real-time Collaboration System

## Overview

This document describes the comprehensive Socket.io implementation for RACI Matrix real-time collaboration, providing WebSocket-based features for live updates, user presence, and collaborative editing.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Socket.io Architecture                   │
├─────────────────────────────────────────────────────────────┤
│  Next.js Application                                        │
│    ├─── Custom Server (server.js)                          │
│    ├─── Socket.io Integration                               │
│    └─── React Components with Real-time Hooks              │
├─────────────────────────────────────────────────────────────┤
│  Server-side Components                                     │
│    ├─── Socket Server (server/socket/server.ts)            │
│    ├─── Authentication Middleware                           │
│    ├─── Matrix Event Handlers                               │
│    └─── Presence Management                                 │
├─────────────────────────────────────────────────────────────┤
│  Client-side Components                                     │
│    ├─── Socket Client (lib/socket/client.ts)               │
│    ├─── React Hooks for Real-time Features                 │
│    └─── UI Components for Collaboration                     │
└─────────────────────────────────────────────────────────────┘
```

## Features

### ✅ Core Features Implemented

1. **WebSocket Connection Management**
   - Automatic connection/reconnection logic
   - Authentication middleware with JWT support
   - Connection lifecycle management
   - Heartbeat and latency monitoring

2. **Room-based Matrix Collaboration**
   - Isolated matrix rooms for different projects
   - User presence tracking per room
   - Join/leave room management
   - Room cleanup and optimization

3. **Real-time Matrix Updates**
   - Live RACI assignment changes
   - Conflict detection and resolution
   - Update broadcasting to room members
   - Optimistic updates with rollback

4. **User Presence System**
   - Online/away/offline status tracking
   - Real-time cursor visibility
   - User activity monitoring
   - Collaborative awareness features

5. **Error Handling & Recovery**
   - Graceful connection failures
   - Rate limiting protection
   - Session management
   - Automatic cleanup routines

## File Structure

```
├── server/
│   └── socket/
│       ├── server.ts                 # Main Socket.io server setup
│       ├── middleware/
│       │   └── auth.ts              # Authentication middleware
│       └── handlers/
│           ├── matrix.ts            # Matrix event handlers
│           └── presence.ts          # User presence handlers
├── lib/
│   └── socket/
│       └── client.ts                # Client-side Socket.io integration
├── components/
│   └── socket/
│       ├── SocketProvider.tsx       # React context provider
│       └── MatrixCollaborationDemo.tsx # Demo component
├── types/
│   └── socket.ts                    # TypeScript definitions
├── app/api/
│   ├── socket/route.ts             # Socket.io API status
│   └── socketio/route.ts           # WebSocket upgrade handler
└── server.js                       # Custom Next.js server
```

## Getting Started

### 1. Installation

Socket.io dependencies are already installed:
```bash
npm install socket.io socket.io-client @types/socket.io
```

### 2. Development Server

Start the development server with Socket.io support:
```bash
npm run dev
```

This uses the custom server (`server.js`) which integrates Socket.io with Next.js.

### 3. Production Deployment

For production, build and start with:
```bash
npm run build
npm start
```

### 4. Environment Variables

Add to your `.env.local`:
```bash
# Socket.io Configuration
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
SOCKET_IO_CORS_ORIGIN=http://localhost:3000

# Authentication (replace with your JWT secret)
JWT_SECRET=your_jwt_secret_here
```

## Usage Examples

### Basic Connection Setup

```typescript
import { SocketProvider } from '@/components/socket/SocketProvider';

function App({ children }) {
  return (
    <SocketProvider 
      autoConnect={true}
      userId="user123"
      userName="John Doe"
      userEmail="john@example.com"
    >
      {children}
    </SocketProvider>
  );
}
```

### Matrix Collaboration Hook

```typescript
import { useMatrixCollaboration } from '@/lib/socket/client';

function MatrixComponent({ matrixId }) {
  const {
    matrix,
    users,
    cursors,
    connected,
    updateMatrix,
    updateCursor,
  } = useMatrixCollaboration(matrixId);

  const handleRoleChange = async (assignmentId, newRole) => {
    const update = {
      matrixId,
      assignmentId,
      role: newRole,
      userId: 'current_user_id',
      userName: 'Current User',
      timestamp: new Date().toISOString(),
    };

    const success = await updateMatrix(update);
    if (success) {
      console.log('Update successful');
    }
  };

  // Component JSX...
}
```

### Connection Status Monitoring

```typescript
import { useConnectionStatus } from '@/lib/socket/client';

function ConnectionIndicator() {
  const { connected, reconnecting, latency, error } = useConnectionStatus();

  return (
    <div className={`status ${connected ? 'connected' : 'disconnected'}`}>
      {reconnecting ? 'Reconnecting...' : connected ? `Connected (${latency}ms)` : 'Disconnected'}
      {error && <span className="error">{error}</span>}
    </div>
  );
}
```

## API Reference

### Server Events (Client → Server)

| Event | Parameters | Description |
|-------|------------|-------------|
| `matrix:join` | `matrixId`, `callback` | Join a matrix room |
| `matrix:leave` | `matrixId` | Leave a matrix room |
| `matrix:update` | `MatrixUpdate`, `callback` | Update matrix assignment |
| `matrix:get` | `matrixId`, `callback` | Get matrix data |
| `presence:update` | `Partial<UserPresence>` | Update user presence |
| `cursor:move` | `CursorPosition` | Move user cursor |
| `cursor:hide` | - | Hide user cursor |
| `heartbeat` | - | Heartbeat ping |
| `ping` | `callback` | Latency measurement |

### Client Events (Server → Client)

| Event | Parameters | Description |
|-------|------------|-------------|
| `matrix:updated` | `MatrixUpdate` | Matrix assignment changed |
| `matrix:sync` | `MatrixData` | Full matrix synchronization |
| `matrix:conflict` | `ConflictData` | Update conflict detected |
| `user:joined` | `UserPresence` | User joined room |
| `user:left` | `userId` | User left room |
| `user:presence` | `UserPresence` | User presence update |
| `user:cursor` | `CursorData` | User cursor movement |
| `room:info` | `RoomInfo` | Room information |
| `room:joined` | `matrixId` | Room join confirmation |
| `room:left` | `matrixId` | Room leave confirmation |
| `connection:status` | `ConnectionStatus` | Connection status |
| `heartbeat` | - | Heartbeat response |
| `error` | `SocketError` | Error occurred |

## Security Features

### Authentication
- JWT token validation
- Session management
- Origin verification
- Rate limiting per user

### Rate Limiting
- Matrix updates: 100 requests/15min
- Presence updates: 60 requests/1min  
- General requests: 1000 requests/15min

### Data Validation
- Input sanitization
- Type checking with TypeScript
- Event payload validation
- Assignment permission checks

## Performance Optimizations

### Connection Management
- Connection pooling
- Automatic cleanup of inactive connections
- Memory leak prevention
- Efficient event delegation

### Data Synchronization
- Optimistic updates
- Conflict resolution
- Update batching
- State reconciliation

### Resource Cleanup
- Inactive room cleanup (15 min interval)
- Expired session cleanup (30 min interval)
- Memory usage monitoring
- Graceful shutdown handling

## Testing

Run the comprehensive Socket.io tests:
```bash
npm test __tests__/socket/socket-integration.test.ts
```

Tests cover:
- Connection and authentication
- Matrix room management  
- Real-time updates
- User presence tracking
- Error handling and recovery

## Monitoring and Debugging

### Server Statistics
Access server stats via API:
```bash
GET /api/socket
```

Returns:
```json
{
  "status": "running",
  "connectedClients": 15,
  "totalRooms": 5,
  "matrixRooms": 3,
  "uptime": 3600,
  "timestamp": "2024-01-09T10:00:00Z"
}
```

### Development Logging
Enable debug logging:
```bash
DEBUG=socket.io* npm run dev
```

### Production Monitoring
- Monitor connection counts
- Track error rates
- Measure latency metrics
- Alert on high resource usage

## Troubleshooting

### Common Issues

1. **Connection Failures**
   - Check authentication tokens
   - Verify CORS settings
   - Ensure server is running

2. **Message Delivery Issues**
   - Check room membership
   - Verify event names
   - Monitor rate limiting

3. **Performance Problems**
   - Monitor connection counts  
   - Check memory usage
   - Review cleanup intervals

### Debug Commands

```bash
# Check Socket.io status
curl http://localhost:3000/api/socket

# Monitor WebSocket connections
netstat -an | grep :3000

# Check server processes
ps aux | grep node
```

## Deployment Considerations

### Production Requirements
- Use Redis for session storage
- Implement proper JWT authentication
- Configure load balancing
- Set up monitoring and logging
- Use environment-specific configs

### Scaling
- Enable sticky sessions
- Use Redis adapter for multi-server
- Implement horizontal scaling
- Monitor resource usage
- Optimize database queries

---

For more information, see the implementation files and test cases.