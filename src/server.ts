/**
 * Main server entry point
 * Starts HTTP and WebSocket servers
 */

import { createApp } from './app';
import { ECGStreamServer } from './websocket/ecg-stream';
import { config, validateConfig } from './config';
import { auditLogger } from './audit/logger';

// Validate configuration
try {
  validateConfig();
  console.log('✓ Configuration validated');
} catch (error) {
  console.error('Configuration error:', error);
  process.exit(1);
}

// Create Express app
const app = createApp();

// Start HTTP server
const httpServer = app.listen(config.port, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║  AFib Detection PoC - HIPAA-Aligned Research Platform        ║
╚═══════════════════════════════════════════════════════════════╝

  Environment:     ${config.nodeEnv}
  HTTP Server:     http://localhost:${config.port}
  WebSocket:       ws://localhost:${config.wsPort}
  
  API Endpoints:
    POST /api/auth/token          - Get authentication token
    POST /api/ecg/upload          - Upload ECG data
    POST /api/ecg/analyze         - Analyze ECG session
    GET  /api/results/:sessionId  - Get analysis results
    GET  /api/audit/logs          - Get audit logs
    GET  /api/disclaimer          - View disclaimer
    GET  /health                  - Health check
  
  WebSocket:
    ws://localhost:${config.wsPort}  - Real-time ECG streaming
  
  ⚠️  RESEARCH USE ONLY - NOT FOR DIAGNOSTIC USE
  
`);

  auditLogger.log(
    'API_REQUEST' as any,
    'Server started',
    'success',
    {
      metadata: {
        port: config.port,
        wsPort: config.wsPort,
        nodeEnv: config.nodeEnv
      }
    }
  );
});

// Start WebSocket server
const wsServer = new ECGStreamServer(config.wsPort);
console.log(`✓ WebSocket server listening on port ${config.wsPort}`);

// Graceful shutdown
const shutdown = async () => {
  console.log('\nShutting down gracefully...');
  
  httpServer.close(() => {
    console.log('✓ HTTP server closed');
  });

  wsServer.close();
  console.log('✓ WebSocket server closed');

  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  auditLogger.logError(error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
  auditLogger.logError(new Error(String(reason)));
});



