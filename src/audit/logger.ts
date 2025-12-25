/**
 * Audit logging service for HIPAA compliance
 * Logs all system events without storing ECG waveforms
 */

import winston from 'winston';
import { v4 as uuidv4 } from 'uuid';
import { AuditLogEntry, AuditEventType } from '../types';

class AuditLogger {
  private logger: winston.Logger;
  private auditLogs: AuditLogEntry[] = [];

  constructor() {
    this.logger = winston.createLogger({
      level: process.env.AUDIT_LOG_LEVEL || 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      transports: [
        new winston.transports.File({
          filename: 'logs/audit.log',
          maxsize: 10485760, // 10MB
          maxFiles: 5
        }),
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })
      ]
    });
  }

  /**
   * Log audit event
   */
  log(
    eventType: AuditEventType,
    action: string,
    result: 'success' | 'failure',
    options?: {
      userId?: string;
      sessionId?: string;
      metadata?: Record<string, any>;
      ipAddress?: string;
    }
  ): void {
    const entry: AuditLogEntry = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      eventType,
      action,
      result,
      ...options
    };

    // Store in memory (limited to last 1000 entries)
    this.auditLogs.push(entry);
    if (this.auditLogs.length > 1000) {
      this.auditLogs.shift();
    }

    // Write to file
    this.logger.info('AUDIT', entry);
  }

  /**
   * Log ECG upload event
   */
  logECGUpload(sessionId: string, userId: string, samplingRate: number, dataPointCount: number, result: 'success' | 'failure'): void {
    this.log(AuditEventType.ECG_UPLOAD, 'ECG data uploaded', result, {
      userId,
      sessionId,
      metadata: {
        samplingRate,
        dataPointCount,
        // NOTE: ECG waveform data is NOT logged for privacy
      }
    });
  }

  /**
   * Log signal processing event
   */
  logSignalProcessing(sessionId: string, userId: string, processingTimeMs: number, result: 'success' | 'failure'): void {
    this.log(AuditEventType.SIGNAL_PROCESSING, 'ECG signal processed', result, {
      userId,
      sessionId,
      metadata: {
        processingTimeMs
      }
    });
  }

  /**
   * Log AFib detection event
   */
  logAFibDetection(
    sessionId: string,
    userId: string,
    classification: string,
    confidence: number,
    result: 'success' | 'failure'
  ): void {
    this.log(AuditEventType.AFIB_DETECTION, 'AFib detection performed', result, {
      userId,
      sessionId,
      metadata: {
        classification,
        confidence
      }
    });
  }

  /**
   * Log authentication event
   */
  logAuth(userId: string, result: 'success' | 'failure', ipAddress?: string): void {
    const eventType = result === 'success' ? AuditEventType.AUTH_SUCCESS : AuditEventType.AUTH_FAILURE;
    this.log(eventType, 'User authentication attempt', result, {
      userId,
      ipAddress
    });
  }

  /**
   * Log API request
   */
  logAPIRequest(method: string, path: string, userId?: string, ipAddress?: string, result: 'success' | 'failure' = 'success'): void {
    this.log(AuditEventType.API_REQUEST, `${method} ${path}`, result, {
      userId,
      ipAddress,
      metadata: {
        method,
        path
      }
    });
  }

  /**
   * Log error
   */
  logError(error: Error, context?: Record<string, any>): void {
    this.log(AuditEventType.ERROR, error.message, 'failure', {
      metadata: {
        stack: error.stack,
        ...context
      }
    });
  }

  /**
   * Get recent audit logs
   */
  getRecentLogs(limit: number = 100): AuditLogEntry[] {
    return this.auditLogs.slice(-limit);
  }

  /**
   * Get logs by session ID
   */
  getLogsBySession(sessionId: string): AuditLogEntry[] {
    return this.auditLogs.filter(log => log.sessionId === sessionId);
  }

  /**
   * Get logs by user ID
   */
  getLogsByUser(userId: string): AuditLogEntry[] {
    return this.auditLogs.filter(log => log.userId === userId);
  }

  /**
   * Get logs by event type
   */
  getLogsByEventType(eventType: AuditEventType): AuditLogEntry[] {
    return this.auditLogs.filter(log => log.eventType === eventType);
  }
}

export const auditLogger = new AuditLogger();



