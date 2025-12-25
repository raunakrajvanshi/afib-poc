/**
 * Core type definitions for AFib Detection PoC
 * HIPAA-aligned, research-only, non-diagnostic
 */

export enum UserRole {
  RESEARCHER = 'researcher',
  SYSTEM = 'system'
}

export enum AFibClassification {
  AFIB_LIKELY = 'AFIB_LIKELY',
  NORMAL_RHYTHM = 'NORMAL_RHYTHM',
  INCONCLUSIVE = 'INCONCLUSIVE'
}

export enum AuditEventType {
  ECG_UPLOAD = 'ECG_UPLOAD',
  ECG_STREAM_START = 'ECG_STREAM_START',
  ECG_STREAM_END = 'ECG_STREAM_END',
  SIGNAL_PROCESSING = 'SIGNAL_PROCESSING',
  AFIB_DETECTION = 'AFIB_DETECTION',
  AUTH_SUCCESS = 'AUTH_SUCCESS',
  AUTH_FAILURE = 'AUTH_FAILURE',
  API_REQUEST = 'API_REQUEST',
  ERROR = 'ERROR'
}

export interface JWTPayload {
  userId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface ECGDataPoint {
  timestamp: number;
  value: number;
}

export interface ECGRecord {
  sessionId: string;
  samplingRate: number;
  duration: number;
  dataPoints: ECGDataPoint[];
  metadata?: {
    source?: string;
    recordingDate?: string;
    notes?: string;
  };
}

export interface RRInterval {
  index: number;
  interval: number;
  timestamp: number;
}

export interface ECGFeatures {
  meanRR: number;
  sdnn: number;
  rmssd: number;
  rrIrregularity: number;
  heartRate: number;
  rrIntervals: RRInterval[];
}

export interface AFibDetectionResult {
  sessionId: string;
  classification: AFibClassification;
  confidence: number;
  features: ECGFeatures;
  timestamp: string;
  metadata?: {
    processingTimeMs: number;
    algorithmVersion: string;
  };
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  eventType: AuditEventType;
  userId?: string;
  sessionId?: string;
  action: string;
  result: 'success' | 'failure';
  metadata?: Record<string, any>;
  ipAddress?: string;
}

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: ValidationError[];
  };
  timestamp: string;
}

export interface UploadECGRequest {
  samplingRate: number;
  dataPoints: ECGDataPoint[];
  metadata?: {
    source?: string;
    recordingDate?: string;
    notes?: string;
  };
}

export interface StreamECGMessage {
  type: 'data' | 'start' | 'end' | 'error';
  sessionId?: string;
  dataPoint?: ECGDataPoint;
  result?: AFibDetectionResult;
  error?: string;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  uptime: number;
  version: string;
}

/**
 * Configuration interfaces
 */
export interface AppConfig {
  port: number;
  wsPort: number;
  nodeEnv: string;
  jwtSecret: string;
  jwtExpiry: string;
  encryptionKey: string;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  maxEcgUploadSizeMb: number;
  samplingRateHz: number;
  minRecordingDurationSec: number;
  maxRecordingDurationSec: number;
  afibRrIrregularityThreshold: number;
  afibConfidenceThreshold: number;
}



