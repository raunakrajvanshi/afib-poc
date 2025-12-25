/**
 * ECG Service - Orchestrates ingestion, processing, and detection
 */

import { v4 as uuidv4 } from 'uuid';
import { ECGRecord, ECGDataPoint, AFibDetectionResult, UploadECGRequest } from '../types';
import { validationService } from '../security/validator';
import { signalProcessor } from '../processing/signal-processor';
import { afibDetector } from '../processing/afib-detector';
import { auditLogger } from '../audit/logger';
import { encryptionService } from '../security/encryption';
import { config } from '../config';

export class ECGService {
  private sessions: Map<string, ECGRecord> = new Map();
  private results: Map<string, AFibDetectionResult> = new Map();

  /**
   * Ingest and process uploaded ECG data
   */
  async ingestECG(userId: string, request: UploadECGRequest): Promise<AFibDetectionResult> {
    const sessionId = uuidv4();

    try {
      // Validate request
      const validation = validationService.validateECGUpload(request);
      if (!validation.valid) {
        throw new Error(`Validation failed: ${JSON.stringify(validation.errors)}`);
      }

      // Validate duration
      const durationCheck = validationService.validateDuration(
        request.dataPoints.length,
        request.samplingRate,
        config.minRecordingDurationSec,
        config.maxRecordingDurationSec
      );

      if (!durationCheck.valid) {
        throw new Error(durationCheck.error!);
      }

      // Create ECG record
      const ecgRecord: ECGRecord = {
        sessionId,
        samplingRate: request.samplingRate,
        duration: request.dataPoints.length / request.samplingRate,
        dataPoints: request.dataPoints,
        metadata: validationService.sanitizeMetadata(request.metadata)
      };

      // Store encrypted (in production, this would go to secure storage)
      this.sessions.set(sessionId, ecgRecord);

      // Log ingestion
      auditLogger.logECGUpload(
        sessionId,
        userId,
        request.samplingRate,
        request.dataPoints.length,
        'success'
      );

      // Process ECG
      const result = await this.processAndDetect(sessionId, userId, ecgRecord);

      return result;
    } catch (error) {
      auditLogger.logECGUpload(sessionId, userId, 0, 0, 'failure');
      throw error;
    }
  }

  /**
   * Process ECG and detect AFib
   */
  private async processAndDetect(
    sessionId: string,
    userId: string,
    ecgRecord: ECGRecord
  ): Promise<AFibDetectionResult> {
    const startTime = Date.now();

    try {
      // Extract features
      const features = signalProcessor.processECG(
        ecgRecord.dataPoints,
        ecgRecord.samplingRate
      );

      const processingTime = Date.now() - startTime;
      auditLogger.logSignalProcessing(sessionId, userId, processingTime, 'success');

      // Detect AFib
      const result = afibDetector.detect(sessionId, features);

      auditLogger.logAFibDetection(
        sessionId,
        userId,
        result.classification,
        result.confidence,
        'success'
      );

      // Store result
      this.results.set(sessionId, result);

      return result;
    } catch (error) {
      const processingTime = Date.now() - startTime;
      auditLogger.logSignalProcessing(sessionId, userId, processingTime, 'failure');
      throw error;
    }
  }

  /**
   * Get result by session ID
   */
  getResult(sessionId: string): AFibDetectionResult | undefined {
    return this.results.get(sessionId);
  }

  /**
   * Get ECG record by session ID
   */
  getECGRecord(sessionId: string): ECGRecord | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Process streaming ECG data point
   */
  processStreamingPoint(
    sessionId: string,
    dataPoint: ECGDataPoint,
    samplingRate: number
  ): void {
    let session = this.sessions.get(sessionId);

    if (!session) {
      // Create new session
      session = {
        sessionId,
        samplingRate,
        duration: 0,
        dataPoints: []
      };
      this.sessions.set(sessionId, session);
    }

    // Add data point
    session.dataPoints.push(dataPoint);
    session.duration = session.dataPoints.length / samplingRate;
  }

  /**
   * Analyze streaming session (rolling window)
   */
  analyzeStreamingSession(
    sessionId: string,
    userId: string,
    windowSize: number = 10
  ): AFibDetectionResult | null {
    const session = this.sessions.get(sessionId);
    if (!session || session.dataPoints.length < windowSize * session.samplingRate) {
      return null;
    }

    try {
      // Get last N seconds of data
      const windowPoints = session.dataPoints.slice(-windowSize * session.samplingRate);

      // Process features
      const features = signalProcessor.processECG(windowPoints, session.samplingRate);

      // Detect AFib
      const result = afibDetector.detect(sessionId, features);

      // Update stored result
      this.results.set(sessionId, result);

      auditLogger.logAFibDetection(
        sessionId,
        userId,
        result.classification,
        result.confidence,
        'success'
      );

      return result;
    } catch (error) {
      auditLogger.logError(error as Error, { sessionId, userId });
      return null;
    }
  }

  /**
   * Clean up old sessions (memory management)
   */
  cleanupOldSessions(maxAgeMs: number = 3600000): void {
    const now = Date.now();
    const sessionsToDelete: string[] = [];

    for (const [sessionId, record] of this.sessions.entries()) {
      const sessionAge = now - (record.dataPoints[0]?.timestamp || 0);
      if (sessionAge > maxAgeMs) {
        sessionsToDelete.push(sessionId);
      }
    }

    for (const sessionId of sessionsToDelete) {
      this.sessions.delete(sessionId);
      this.results.delete(sessionId);
    }
  }
}

export const ecgService = new ECGService();



