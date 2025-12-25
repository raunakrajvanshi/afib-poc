/**
 * Data validation service
 * Ensures no PHI fields and validates ECG data schema
 */

import Joi from 'joi';
import { ValidationError } from '../types';

// Prohibited PHI field names (case-insensitive)
const PROHIBITED_PHI_FIELDS = [
  'name',
  'firstname',
  'lastname',
  'fullname',
  'email',
  'phone',
  'phonenumber',
  'address',
  'street',
  'city',
  'state',
  'zip',
  'zipcode',
  'postalcode',
  'ssn',
  'socialsecurity',
  'dob',
  'dateofbirth',
  'birthdate',
  'mrn',
  'medicalrecordnumber',
  'patientid',
  'patientname',
  'license',
  'driverlicense',
  'passport',
  'accountnumber',
  'certificatenumber',
  'vehicleidentifier',
  'deviceidentifier',
  'ipaddress',
  'biometric',
  'photograph',
  'photo'
];

export class ValidationService {
  /**
   * ECG data point schema
   */
  private ecgDataPointSchema = Joi.object({
    timestamp: Joi.number().required().min(0),
    value: Joi.number().required()
  });

  /**
   * ECG upload request schema
   */
  private uploadECGSchema = Joi.object({
    samplingRate: Joi.number().required().min(100).max(1000),
    dataPoints: Joi.array().items(this.ecgDataPointSchema).min(1).max(1000000).required(),
    metadata: Joi.object({
      source: Joi.string().max(100),
      recordingDate: Joi.string().isoDate(),
      notes: Joi.string().max(500),
      // WFDB conversion metadata (safe, non-PHI fields)
      originalRecord: Joi.string().max(50).optional(),
      signalName: Joi.string().max(50).optional(),
      duration: Joi.number().min(0).optional(),
      fullRecordingDuration: Joi.number().min(0).optional(),
      rhythmInfo: Joi.object({
        afib_annotations: Joi.number().min(0).optional(),
        total_annotations: Joi.number().min(0).optional(),
        has_afib: Joi.boolean().optional()
      }).optional()
    }).optional()
  });

  /**
   * Validate ECG upload request
   */
  validateECGUpload(data: any): { valid: boolean; errors?: ValidationError[] } {
    const { error } = this.uploadECGSchema.validate(data, { abortEarly: false });

    if (error) {
      const errors: ValidationError[] = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value
      }));
      return { valid: false, errors };
    }

    // Check for PHI fields
    const phiViolations = this.checkForPHI(data);
    if (phiViolations.length > 0) {
      return { valid: false, errors: phiViolations };
    }

    return { valid: true };
  }

  /**
   * Check for prohibited PHI fields in data
   */
  checkForPHI(data: any, path: string = ''): ValidationError[] {
    const violations: ValidationError[] = [];

    if (typeof data !== 'object' || data === null) {
      return violations;
    }

    for (const key in data) {
      const normalizedKey = key.toLowerCase().replace(/[_-]/g, '');
      const currentPath = path ? `${path}.${key}` : key;

      if (PROHIBITED_PHI_FIELDS.includes(normalizedKey)) {
        violations.push({
          field: currentPath,
          message: `Prohibited PHI field detected: ${key}`,
          value: '[REDACTED]'
        });
      }

      // Recursively check nested objects
      if (typeof data[key] === 'object' && data[key] !== null) {
        violations.push(...this.checkForPHI(data[key], currentPath));
      }
    }

    return violations;
  }

  /**
   * Validate sampling rate
   */
  validateSamplingRate(samplingRate: number, expectedRate: number, tolerance: number = 10): boolean {
    return Math.abs(samplingRate - expectedRate) <= tolerance;
  }

  /**
   * Validate recording duration
   */
  validateDuration(dataPoints: number, samplingRate: number, minDuration: number, maxDuration: number): { valid: boolean; error?: string } {
    const durationSeconds = dataPoints / samplingRate;

    if (durationSeconds < minDuration) {
      return {
        valid: false,
        error: `Recording too short: ${durationSeconds.toFixed(2)}s (minimum: ${minDuration}s)`
      };
    }

    if (durationSeconds > maxDuration) {
      return {
        valid: false,
        error: `Recording too long: ${durationSeconds.toFixed(2)}s (maximum: ${maxDuration}s)`
      };
    }

    return { valid: true };
  }

  /**
   * Sanitize metadata to remove any potential PHI
   */
  sanitizeMetadata(metadata: any): any {
    if (!metadata || typeof metadata !== 'object') {
      return {};
    }

    const sanitized: any = {};
    const allowedFields = [
      'source', 
      'recordingDate', 
      'notes',
      'originalRecord',  // WFDB record identifier (safe, public data)
      'signalName',       // Signal label (safe, technical metadata)
      'duration',         // Extracted duration (safe, numeric)
      'fullRecordingDuration', // Full file duration (safe, numeric)
      'rhythmInfo'        // Rhythm annotation info (safe, technical metadata)
    ];

    for (const field of allowedFields) {
      if (metadata[field] !== undefined) {
        if (field === 'rhythmInfo' && typeof metadata[field] === 'object') {
          // Recursively sanitize nested rhythmInfo object
          sanitized[field] = this.sanitizeMetadata(metadata[field]);
        } else {
          sanitized[field] = metadata[field];
        }
      }
    }

    return sanitized;
  }
}

export const validationService = new ValidationService();


