/**
 * Unit tests for AFibDetector
 */

import { AFibDetector } from '../afib-detector';
import { ECGFeatures, AFibClassification } from '../../types';

describe('AFibDetector', () => {
  let detector: AFibDetector;

  beforeEach(() => {
    detector = new AFibDetector();
  });

  describe('detect', () => {
    it('should classify normal rhythm', () => {
      const features: ECGFeatures = {
        meanRR: 0.8,
        sdnn: 0.03,
        rmssd: 0.04,
        rrIrregularity: 0.05,
        heartRate: 75,
        rrIntervals: Array.from({ length: 20 }, (_, i) => ({
          index: i,
          interval: 0.8 + (Math.random() - 0.5) * 0.02,
          timestamp: i * 800
        }))
      };

      const result = detector.detect('test-session', features);

      expect(result.sessionId).toBe('test-session');
      expect(result.classification).toBe(AFibClassification.NORMAL_RHYTHM);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    });

    it('should classify AFib likely', () => {
      const features: ECGFeatures = {
        meanRR: 0.75,
        sdnn: 0.12,
        rmssd: 0.15,
        rrIrregularity: 0.25,
        heartRate: 80,
        rrIntervals: Array.from({ length: 20 }, (_, i) => ({
          index: i,
          interval: 0.75 + (Math.random() - 0.5) * 0.3,
          timestamp: i * 750
        }))
      };

      const result = detector.detect('test-session', features);

      expect(result.classification).toBe(AFibClassification.AFIB_LIKELY);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should classify as inconclusive with insufficient data', () => {
      const features: ECGFeatures = {
        meanRR: 0.8,
        sdnn: 0.05,
        rmssd: 0.06,
        rrIrregularity: 0.1,
        heartRate: 75,
        rrIntervals: Array.from({ length: 5 }, (_, i) => ({
          index: i,
          interval: 0.8,
          timestamp: i * 800
        }))
      };

      const result = detector.detect('test-session', features);

      expect(result.classification).toBe(AFibClassification.INCONCLUSIVE);
    });

    it('should include metadata in result', () => {
      const features: ECGFeatures = {
        meanRR: 0.8,
        sdnn: 0.03,
        rmssd: 0.04,
        rrIrregularity: 0.05,
        heartRate: 75,
        rrIntervals: Array.from({ length: 20 }, (_, i) => ({
          index: i,
          interval: 0.8,
          timestamp: i * 800
        }))
      };

      const result = detector.detect('test-session', features);

      expect(result.metadata).toBeDefined();
      expect(result.metadata?.processingTimeMs).toBeGreaterThanOrEqual(0);
      expect(result.metadata?.algorithmVersion).toBeDefined();
    });
  });

  describe('getInterpretation', () => {
    it('should provide interpretation for AFib likely', () => {
      const result = {
        sessionId: 'test',
        classification: AFibClassification.AFIB_LIKELY,
        confidence: 0.85,
        features: {} as ECGFeatures,
        timestamp: new Date().toISOString()
      };

      const interpretation = detector.getInterpretation(result);

      expect(interpretation).toContain('Atrial fibrillation likely');
      expect(interpretation).toContain('RESEARCH ONLY');
      expect(interpretation).toContain('NOT FOR DIAGNOSTIC USE');
    });

    it('should provide interpretation for normal rhythm', () => {
      const result = {
        sessionId: 'test',
        classification: AFibClassification.NORMAL_RHYTHM,
        confidence: 0.75,
        features: {} as ECGFeatures,
        timestamp: new Date().toISOString()
      };

      const interpretation = detector.getInterpretation(result);

      expect(interpretation).toContain('Normal sinus rhythm');
      expect(interpretation).toContain('RESEARCH ONLY');
    });

    it('should provide interpretation for inconclusive', () => {
      const result = {
        sessionId: 'test',
        classification: AFibClassification.INCONCLUSIVE,
        confidence: 0.45,
        features: {} as ECGFeatures,
        timestamp: new Date().toISOString()
      };

      const interpretation = detector.getInterpretation(result);

      expect(interpretation).toContain('Inconclusive');
      expect(interpretation).toContain('RESEARCH ONLY');
    });
  });
});



