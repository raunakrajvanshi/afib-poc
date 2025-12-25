/**
 * JWT-based authentication service
 * Role-based access control for researchers and system users
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { JWTPayload, UserRole } from '../types';

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiry: string;

  constructor() {
    this.jwtSecret = config.jwtSecret;
    this.jwtExpiry = config.jwtExpiry;
  }

  /**
   * Generate JWT token for authenticated user
   */
  generateToken(userId: string, role: UserRole): string {
    const payload: JWTPayload = {
      userId,
      role
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiry
    } as jwt.SignOptions);
  }

  /**
   * Verify and decode JWT token
   */
  verifyToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JWTPayload;
      return decoded;
    } catch (error) {
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Hash password for storage
   */
  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  /**
   * Check if user has required role
   */
  hasRole(payload: JWTPayload, requiredRole: UserRole): boolean {
    return payload.role === requiredRole || payload.role === UserRole.SYSTEM;
  }
}

export const authService = new AuthService();


