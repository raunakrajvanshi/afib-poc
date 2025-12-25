/**
 * Authentication middleware
 */

import { Request, Response, NextFunction } from 'express';
import { authService } from '../security/auth';
import { auditLogger } from '../audit/logger';
import { JWTPayload, UserRole } from '../types';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * Verify JWT token middleware
 */
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  try {
    const token = authService.extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'No authentication token provided'
        },
        timestamp: new Date().toISOString()
      });
      return;
    }

    const payload = authService.verifyToken(token);
    req.user = payload;

    auditLogger.logAuth(payload.userId, 'success', req.ip);
    next();
  } catch (error) {
    auditLogger.logAuth('unknown', 'failure', req.ip);
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token'
      },
      timestamp: new Date().toISOString()
    });
  }
};

/**
 * Require specific role middleware
 */
export const requireRole = (role: UserRole) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required'
        },
        timestamp: new Date().toISOString()
      });
      return;
    }

    if (!authService.hasRole(req.user, role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions'
        },
        timestamp: new Date().toISOString()
      });
      return;
    }

    next();
  };
};



