/**
 * Express application setup
 */

import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { auditLogger } from './audit/logger';
import ecgRoutes from './routes/ecg.routes';
import auditRoutes from './routes/audit.routes';
import wfdbRoutes from './routes/wfdb.routes';
import { authService } from './security/auth';
import { UserRole, HealthCheckResponse, APIResponse } from './types';

export const createApp = (): Application => {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: config.nodeEnv === 'production' ? false : '*',
    credentials: true
  }));

  // Rate limiting
  const limiter = rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMaxRequests,
    message: 'Too many requests from this IP, please try again later'
  });
  app.use('/api/', limiter);

  // Body parsing
  app.use(express.json({ limit: `${config.maxEcgUploadSizeMb}mb` }));
  app.use(express.urlencoded({ extended: true, limit: `${config.maxEcgUploadSizeMb}mb` }));

  // Request logging
  app.use((req, res, next) => {
    auditLogger.logAPIRequest(req.method, req.path, req.user?.userId, req.ip);
    next();
  });

  // Health check endpoint
  app.get('/health', (req, res) => {
    const response: HealthCheckResponse = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0'
    };
    res.status(200).json(response);
  });

  // Demo authentication endpoint (for testing)
  app.post('/api/auth/token', (req, res) => {
    try {
      const { userId, role } = req.body;

      if (!userId || !role) {
        throw new Error('userId and role are required');
      }

      if (!Object.values(UserRole).includes(role)) {
        throw new Error('Invalid role');
      }

      const token = authService.generateToken(userId, role as UserRole);

      const response: APIResponse<{ token: string }> = {
        success: true,
        data: { token },
        timestamp: new Date().toISOString()
      };

      res.status(200).json(response);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      const response: APIResponse = {
        success: false,
        error: {
          code: 'AUTH_ERROR',
          message: errorMessage
        },
        timestamp: new Date().toISOString()
      };

      res.status(400).json(response);
    }
  });

  // API routes
  app.use('/api/ecg', ecgRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/wfdb', wfdbRoutes);

  // Disclaimer endpoint
  app.get('/api/disclaimer', (req, res) => {
    res.status(200).json({
      success: true,
      data: {
        title: 'Research Use Only - Non-Diagnostic Disclaimer',
        content: [
          'This ECG-based Atrial Fibrillation Detection system is a PROOF OF CONCEPT for research purposes only.',
          'This system is NOT intended for diagnostic use.',
          'This system is NOT a medical device.',
          'This system has NOT been validated for clinical use.',
          'This system uses de-identified data only and complies with HIPAA privacy requirements.',
          'Results should NOT be used to make medical decisions.',
          'Always consult qualified healthcare professionals for medical advice.'
        ]
      },
      timestamp: new Date().toISOString()
    });
  });

  // Error handlers (must be last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};


