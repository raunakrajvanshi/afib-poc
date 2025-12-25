/**
 * ECG API routes
 */

import { Router, Request, Response } from 'express';
import { ecgService } from '../services/ecg-service';
import { authenticate } from '../middleware/auth.middleware';
import { auditLogger } from '../audit/logger';
import { APIResponse, UploadECGRequest, AFibDetectionResult } from '../types';

const router = Router();

/**
 * POST /api/ecg/upload
 * Upload and analyze ECG data
 */
router.post('/upload', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const uploadRequest: UploadECGRequest = req.body;

    auditLogger.logAPIRequest('POST', '/api/ecg/upload', userId, req.ip);

    const result = await ecgService.ingestECG(userId, uploadRequest);

    const response: APIResponse<AFibDetectionResult> = {
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    const response: APIResponse = {
      success: false,
      error: {
        code: 'PROCESSING_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(400).json(response);
  }
});

/**
 * POST /api/ecg/analyze
 * Analyze previously uploaded ECG by session ID
 */
router.post('/analyze', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { sessionId } = req.body;

    if (!sessionId) {
      throw new Error('Session ID is required');
    }

    auditLogger.logAPIRequest('POST', '/api/ecg/analyze', userId, req.ip);

    const ecgRecord = ecgService.getECGRecord(sessionId);
    if (!ecgRecord) {
      throw new Error('Session not found');
    }

    // Re-analyze
    const result = ecgService.analyzeStreamingSession(sessionId, userId, 30);
    if (!result) {
      throw new Error('Insufficient data for analysis');
    }

    const response: APIResponse<AFibDetectionResult> = {
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    const response: APIResponse = {
      success: false,
      error: {
        code: 'ANALYSIS_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(400).json(response);
  }
});

/**
 * GET /api/results/:sessionId
 * Get analysis result by session ID
 */
router.get('/results/:sessionId', authenticate, (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { sessionId } = req.params;

    auditLogger.logAPIRequest('GET', `/api/results/${sessionId}`, userId, req.ip);

    const result = ecgService.getResult(sessionId);
    if (!result) {
      throw new Error('Result not found');
    }

    const response: APIResponse<AFibDetectionResult> = {
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    const response: APIResponse = {
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(404).json(response);
  }
});

export default router;



