/**
 * Custom Next.js Server with Socket.io Integration
 * 
 * Production-ready custom server that combines Next.js with Socket.io
 * for real-time RACI matrix collaboration features.
 */

const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = parseInt(process.env.PORT, 10) || 3000;

// Initialize Next.js
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  // Create HTTP server
  const httpServer = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error occurred handling', req.url, err);
      res.statusCode = 500;
      res.end('internal server error');
    }
  });

  // Initialize Socket.io server (using dynamic import for ES modules)
  let initializeSocketServer;
  
  // Dynamic import for TypeScript modules
  import('./server/socket/server.js').then(({ initializeSocketServer: init }) => {
    initializeSocketServer = init;
    
    // Initialize Socket.io
    const io = initializeSocketServer(httpServer);
    console.log('✅ Socket.io server initialized with Next.js');
    
    // Start the server
    httpServer.listen(port, () => {
      console.log(`🚀 Server ready on http://${hostname}:${port}`);
      console.log(`🔌 Socket.io ready for connections`);
    });
  }).catch((err) => {
    console.error('Failed to load Socket.io server:', err);
    
    // Fallback: start server without Socket.io
    httpServer.listen(port, () => {
      console.log(`🚀 Server ready on http://${hostname}:${port} (without Socket.io)`);
      console.warn('⚠️  Socket.io not available - real-time features disabled');
    });
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    httpServer.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing HTTP server');
    httpServer.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  });
}).catch((err) => {
  console.error('Error starting server:', err);
  process.exit(1);
});