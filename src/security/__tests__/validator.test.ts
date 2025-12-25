/**
 * Unit tests for ValidationService
 */

import { validationService } from '../validator';

describe('ValidationService', () => {
  describe('validateECGUpload', () => {
    it('should validate correct ECG upload', () => {
      const data = {
        samplingRate: 250,
        dataPoints: [
          { timestamp: 0, value: 1.0 },
          { timestamp: 4, value: 1.5 },
          { timestamp: 8, value: 1.2 }
        ],
        metadata: {
          source: 'PhysioNet',
          recordingDate: '2024-01-01T00:00:00Z'
        }
      };

      const result = validationService.validateECGUpload(data);

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    it('should reject missing required fields', () => {
      const data = {
        dataPoints: [
          { timestamp: 0, value: 1.0 }
        ]
      };

      const result = validationService.validateECGUpload(data);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors?.length).toBeGreaterThan(0);
    });

    it('should reject invalid sampling rate', () => {
      const data = {
        samplingRate: 50, // Too low
        dataPoints: [
          { timestamp: 0, value: 1.0 }
        ]
      };

      const result = validationService.validateECGUpload(data);

      expect(result.valid).toBe(false);
    });

    it('should reject empty data points', () => {
      const data = {
        samplingRate: 250,
        dataPoints: []
      };

      const result = validationService.validateECGUpload(data);

      expect(result.valid).toBe(false);
    });
  });

  describe('checkForPHI', () => {
    it('should detect PHI fields', () => {
      const data = {
        samplingRate: 250,
        patientName: 'John Doe', // PHI field
        dataPoints: []
      };

      const violations = validationService.checkForPHI(data);

      expect(violations.length).toBeGreaterThan(0);
      expect(violations[0].field).toContain('patientName');
    });

    it('should detect nested PHI fields', () => {
      const data = {
        samplingRate: 250,
        metadata: {
          email: 'test@example.com' // PHI field
        }
      };

      const violations = validationService.checkForPHI(data);

      expect(violations.length).toBeGreaterThan(0);
    });

    it('should not flag allowed fields', () => {
      const data = {
        samplingRate: 250,
        dataPoints: [],
        metadata: {
          source: 'PhysioNet',
          notes: 'Test recording'
        }
      };

      const violations = validationService.checkForPHI(data);

      expect(violations.length).toBe(0);
    });
  });

  describe('validateDuration', () => {
    it('should validate correct duration', () => {
      const result = validationService.validateDuration(
        2500, // data points
        250,  // sampling rate
        10,   // min duration
        3600  // max duration
      );

      expect(result.valid).toBe(true);
    });

    it('should reject too short recording', () => {
      const result = validationService.validateDuration(
        1000, // 4 seconds
        250,
        10,
        3600
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('too short');
    });

    it('should reject too long recording', () => {
      const result = validationService.validateDuration(
        1000000, // Very long
        250,
        10,
        3600
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('too long');
    });
  });

  describe('sanitizeMetadata', () => {
    it('should keep allowed fields', () => {
      const metadata = {
        source: 'PhysioNet',
        recordingDate: '2024-01-01',
        notes: 'Test'
      };

      const sanitized = validationService.sanitizeMetadata(metadata);

      expect(sanitized.source).toBe('PhysioNet');
      expect(sanitized.recordingDate).toBe('2024-01-01');
      expect(sanitized.notes).toBe('Test');
    });

    it('should remove disallowed fields', () => {
      const metadata = {
        source: 'PhysioNet',
        patientName: 'John Doe',
        email: 'test@example.com'
      };

      const sanitized = validationService.sanitizeMetadata(metadata);

      expect(sanitized.source).toBe('PhysioNet');
      expect(sanitized.patientName).toBeUndefined();
      expect(sanitized.email).toBeUndefined();
    });
  });
});



