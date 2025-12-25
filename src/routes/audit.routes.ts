/**
 * Audit API routes
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { auditLogger } from '../audit/logger';
import { APIResponse, AuditLogEntry, UserRole } from '../types';

const router = Router();

/**
 * GET /api/audit/logs
 * Get recent audit logs (requires researcher role)
 */
router.get('/logs', authenticate, requireRole(UserRole.RESEARCHER), (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = parseInt(req.query.limit as string) || 100;

    auditLogger.logAPIRequest('GET', '/api/audit/logs', userId, req.ip);

    const logs = auditLogger.getRecentLogs(limit);

    const response: APIResponse<AuditLogEntry[]> = {
      success: true,
      data: logs,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    const response: APIResponse = {
      success: false,
      error: {
        code: 'AUDIT_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/audit/logs/session/:sessionId
 * Get audit logs for specific session
 */
router.get('/logs/session/:sessionId', authenticate, (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { sessionId } = req.params;

    auditLogger.logAPIRequest('GET', `/api/audit/logs/session/${sessionId}`, userId, req.ip);

    const logs = auditLogger.getLogsBySession(sessionId);

    const response: APIResponse<AuditLogEntry[]> = {
      success: true,
      data: logs,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    const response: APIResponse = {
      success: false,
      error: {
        code: 'AUDIT_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(500).json(response);
  }
});

export default router;



