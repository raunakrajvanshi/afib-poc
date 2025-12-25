/**
 * Application configuration management
 * Loads and validates environment variables
 */

import dotenv from 'dotenv';
import { AppConfig } from '../types';

dotenv.config();

const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key] || defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const getEnvNumber = (key: string, defaultValue: number): number => {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
};

const getEnvFloat = (key: string, defaultValue: number): number => {
  const value = process.env[key];
  return value ? parseFloat(value) : defaultValue;
};

export const config: AppConfig = {
  // Server
  port: getEnvNumber('PORT', 3000),
  wsPort: getEnvNumber('WS_PORT', 3001),
  nodeEnv: getEnvVar('NODE_ENV', 'development'),

  // Security
  jwtSecret: getEnvVar('JWT_SECRET', 'dev-secret-change-in-production'),
  jwtExpiry: getEnvVar('JWT_EXPIRY', '24h'),
  encryptionKey: getEnvVar('ENCRYPTION_KEY', 'dev-encryption-key-32-chars!!'),

  // Rate limiting
  rateLimitWindowMs: getEnvNumber('RATE_LIMIT_WINDOW_MS', 900000),
  rateLimitMaxRequests: getEnvNumber('RATE_LIMIT_MAX_REQUESTS', 100),

  // ECG Processing
  maxEcgUploadSizeMb: getEnvNumber('MAX_ECG_UPLOAD_SIZE_MB', 10),
  samplingRateHz: getEnvNumber('SAMPLING_RATE_HZ', 250),
  minRecordingDurationSec: getEnvNumber('MIN_RECORDING_DURATION_SEC', 10),
  maxRecordingDurationSec: getEnvNumber('MAX_RECORDING_DURATION_SEC', 3600),

  // AFib Detection
  afibRrIrregularityThreshold: getEnvFloat('AFIB_RR_IRREGULARITY_THRESHOLD', 0.15),
  afibConfidenceThreshold: getEnvFloat('AFIB_CONFIDENCE_THRESHOLD', 0.7)
};

// Validate critical configuration
export const validateConfig = (): void => {
  if (config.nodeEnv === 'production') {
    if (config.jwtSecret === 'dev-secret-change-in-production') {
      throw new Error('JWT_SECRET must be changed in production');
    }
    if (config.encryptionKey === 'dev-encryption-key-32-chars!!') {
      throw new Error('ENCRYPTION_KEY must be changed in production');
    }
    if (config.encryptionKey.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be exactly 32 characters');
    }
  }

  if (config.samplingRateHz < 100 || config.samplingRateHz > 1000) {
    throw new Error('SAMPLING_RATE_HZ must be between 100 and 1000 Hz');
  }

  if (config.afibRrIrregularityThreshold < 0 || config.afibRrIrregularityThreshold > 1) {
    throw new Error('AFIB_RR_IRREGULARITY_THRESHOLD must be between 0 and 1');
  }
};

export default config;



