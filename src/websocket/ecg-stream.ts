/**
 * WebSocket server for real-time ECG streaming
 */

import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { authService } from '../security/auth';
import { ecgService } from '../services/ecg-service';
import { auditLogger } from '../audit/logger';
import { StreamECGMessage, ECGDataPoint, AuditEventType } from '../types';

interface ClientSession {
  ws: WebSocket;
  sessionId: string;
  userId: string;
  samplingRate: number;
  dataPointCount: number;
  lastAnalysisTime: number;
}

export class ECGStreamServer {
  private wss: WebSocket.Server;
  private clients: Map<WebSocket, ClientSession> = new Map();
  private readonly analysisInterval = 5000; // Analyze every 5 seconds

  constructor(port: number) {
    this.wss = new WebSocket.Server({ port });
    this.setupServer();
  }

  private setupServer(): void {
    this.wss.on('connection', (ws: WebSocket, req) => {
      this.handleConnection(ws, req);
    });

    // Cleanup interval
    setInterval(() => {
      this.cleanupInactiveSessions();
    }, 60000); // Every minute
  }

  private handleConnection(ws: WebSocket, req: any): void {
    console.log('New WebSocket connection');

    ws.on('message', (data: WebSocket.Data) => {
      this.handleMessage(ws, data);
    });

    ws.on('close', () => {
      this.handleDisconnection(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      auditLogger.logError(error);
    });

    // Send welcome message
    this.sendMessage(ws, {
      type: 'start',
      sessionId: undefined
    });
  }

  private handleMessage(ws: WebSocket, data: WebSocket.Data): void {
    try {
      const message = JSON.parse(data.toString()) as any;

      switch (message.type) {
        case 'auth':
          this.handleAuth(ws, message);
          break;
        case 'start':
          this.handleStreamStart(ws, message);
          break;
        case 'data':
          this.handleDataPoint(ws, message);
          break;
        case 'end':
          this.handleStreamEnd(ws);
          break;
        default:
          this.sendError(ws, 'Unknown message type');
      }
    } catch (error) {
      this.sendError(ws, 'Invalid message format');
    }
  }

  private handleAuth(ws: WebSocket, message: any): void {
    try {
      const { token } = message;
      if (!token) {
        throw new Error('Token required');
      }

      const payload = authService.verifyToken(token);
      
      // Store temporary auth info
      (ws as any).userId = payload.userId;

      this.sendMessage(ws, {
        type: 'start',
        sessionId: undefined
      });

      auditLogger.logAuth(payload.userId, 'success');
    } catch (error) {
      this.sendError(ws, 'Authentication failed');
      ws.close();
    }
  }

  private handleStreamStart(ws: WebSocket, message: any): void {
    const userId = (ws as any).userId || 'anonymous';
    const sessionId = uuidv4();
    const samplingRate = message.samplingRate || 250;

    const session: ClientSession = {
      ws,
      sessionId,
      userId,
      samplingRate,
      dataPointCount: 0,
      lastAnalysisTime: Date.now()
    };

    this.clients.set(ws, session);

    auditLogger.log(
      AuditEventType.ECG_STREAM_START,
      'ECG stream started',
      'success',
      { userId, sessionId, metadata: { samplingRate } }
    );

    this.sendMessage(ws, {
      type: 'start',
      sessionId
    });
  }

  private handleDataPoint(ws: WebSocket, message: any): void {
    const session = this.clients.get(ws);
    if (!session) {
      this.sendError(ws, 'Session not initialized');
      return;
    }

    try {
      const dataPoint: ECGDataPoint = {
        timestamp: message.dataPoint.timestamp || Date.now(),
        value: message.dataPoint.value
      };

      // Process data point
      ecgService.processStreamingPoint(
        session.sessionId,
        dataPoint,
        session.samplingRate
      );

      session.dataPointCount++;

      // Perform analysis at intervals
      const now = Date.now();
      if (now - session.lastAnalysisTime >= this.analysisInterval) {
        this.performStreamingAnalysis(session);
        session.lastAnalysisTime = now;
      }
    } catch (error) {
      this.sendError(ws, 'Failed to process data point');
    }
  }

  private performStreamingAnalysis(session: ClientSession): void {
    const result = ecgService.analyzeStreamingSession(
      session.sessionId,
      session.userId,
      10 // 10 second window
    );

    if (result) {
      this.sendMessage(session.ws, {
        type: 'data',
        sessionId: session.sessionId,
        result
      });
    }
  }

  private handleStreamEnd(ws: WebSocket): void {
    const session = this.clients.get(ws);
    if (!session) {
      return;
    }

    // Final analysis
    const result = ecgService.analyzeStreamingSession(
      session.sessionId,
      session.userId,
      30 // 30 second window for final analysis
    );

    auditLogger.log(
      AuditEventType.ECG_STREAM_END,
      'ECG stream ended',
      'success',
      {
        userId: session.userId,
        sessionId: session.sessionId,
        metadata: {
          dataPointCount: session.dataPointCount,
          duration: session.dataPointCount / session.samplingRate
        }
      }
    );

    if (result) {
      this.sendMessage(ws, {
        type: 'end',
        sessionId: session.sessionId,
        result
      });
    }

    this.clients.delete(ws);
  }

  private handleDisconnection(ws: WebSocket): void {
    const session = this.clients.get(ws);
    if (session) {
      auditLogger.log(
        AuditEventType.ECG_STREAM_END,
        'Client disconnected',
        'success',
        {
          userId: session.userId,
          sessionId: session.sessionId
        }
      );
      this.clients.delete(ws);
    }
  }

  private sendMessage(ws: WebSocket, message: StreamECGMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendError(ws: WebSocket, error: string): void {
    this.sendMessage(ws, {
      type: 'error',
      error
    });
  }

  private cleanupInactiveSessions(): void {
    const now = Date.now();
    const timeout = 300000; // 5 minutes

    for (const [ws, session] of this.clients.entries()) {
      if (now - session.lastAnalysisTime > timeout) {
        ws.close();
        this.clients.delete(ws);
      }
    }
  }

  public close(): void {
    this.wss.close();
  }
}



