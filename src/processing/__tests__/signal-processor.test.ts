/**
 * Unit tests for SignalProcessor
 */

import { SignalProcessor } from '../signal-processor';
import { ECGDataPoint } from '../../types';

describe('SignalProcessor', () => {
  let processor: SignalProcessor;

  beforeEach(() => {
    processor = new SignalProcessor();
  });

  describe('removeBaselineWander', () => {
    it('should remove baseline wander from ECG signal', () => {
      const dataPoints: ECGDataPoint[] = Array.from({ length: 300 }, (_, i) => ({
        timestamp: i * 4,
        value: Math.sin(i * 0.1) + 0.5 // Signal with baseline offset
      }));

      const filtered = processor.removeBaselineWander(dataPoints);

      expect(filtered.length).toBe(dataPoints.length);
      
      // Check that baseline is closer to zero
      const avgFiltered = filtered.reduce((sum, p) => sum + p.value, 0) / filtered.length;
      expect(Math.abs(avgFiltered)).toBeLessThan(0.2);
    });

    it('should return original data if too short', () => {
      const dataPoints: ECGDataPoint[] = [
        { timestamp: 0, value: 1.0 },
        { timestamp: 4, value: 1.5 }
      ];

      const filtered = processor.removeBaselineWander(dataPoints);
      expect(filtered).toEqual(dataPoints);
    });
  });

  describe('lowPassFilter', () => {
    it('should smooth ECG signal', () => {
      const dataPoints: ECGDataPoint[] = [
        { timestamp: 0, value: 1.0 },
        { timestamp: 4, value: 5.0 },
        { timestamp: 8, value: 2.0 },
        { timestamp: 12, value: 4.0 }
      ];

      const filtered = processor.lowPassFilter(dataPoints);

      expect(filtered.length).toBe(dataPoints.length);
      expect(filtered[0].value).toBe(1.0);
      
      // Check smoothing effect
      expect(Math.abs(filtered[1].value - 5.0)).toBeGreaterThan(0);
    });
  });

  describe('detectRPeaks', () => {
    it('should detect R-peaks in ECG signal', () => {
      // Create synthetic ECG with clear peaks
      const samplingRate = 250;
      const dataPoints: ECGDataPoint[] = [];
      
      for (let i = 0; i < 1000; i++) {
        const time = i / samplingRate;
        // Simulate peaks every 0.8 seconds (75 bpm)
        const value = Math.sin(time * 2 * Math.PI * 1.25) > 0.7 ? 2.0 : 0.5;
        dataPoints.push({ timestamp: i * 4, value });
      }

      const peaks = processor.detectRPeaks(dataPoints, samplingRate);

      expect(peaks.length).toBeGreaterThan(0);
      expect(peaks.length).toBeLessThan(dataPoints.length);
    });
  });

  describe('extractRRIntervals', () => {
    it('should extract RR intervals from peaks', () => {
      const peaks = [100, 300, 500, 700]; // Peak indices
      const samplingRate = 250;
      const dataPoints: ECGDataPoint[] = Array.from({ length: 1000 }, (_, i) => ({
        timestamp: i * 4,
        value: 1.0
      }));

      const rrIntervals = processor.extractRRIntervals(peaks, dataPoints, samplingRate);

      expect(rrIntervals.length).toBe(3);
      expect(rrIntervals[0].interval).toBeCloseTo(0.8, 1);
      expect(rrIntervals[1].interval).toBeCloseTo(0.8, 1);
    });
  });

  describe('calculateHRVMetrics', () => {
    it('should calculate HRV metrics correctly', () => {
      const rrIntervals = [
        { index: 1, interval: 0.8, timestamp: 200 },
        { index: 2, interval: 0.82, timestamp: 405 },
        { index: 3, interval: 0.78, timestamp: 600 },
        { index: 4, interval: 0.81, timestamp: 802 }
      ];

      const metrics = processor.calculateHRVMetrics(rrIntervals);

      expect(metrics.meanRR).toBeCloseTo(0.8025, 2);
      expect(metrics.sdnn).toBeGreaterThan(0);
      expect(metrics.rmssd).toBeGreaterThan(0);
      expect(metrics.heartRate).toBeCloseTo(75, 0);
    });

    it('should return zeros for empty intervals', () => {
      const metrics = processor.calculateHRVMetrics([]);

      expect(metrics.meanRR).toBe(0);
      expect(metrics.sdnn).toBe(0);
      expect(metrics.rmssd).toBe(0);
      expect(metrics.heartRate).toBe(0);
    });
  });

  describe('calculateRRIrregularity', () => {
    it('should calculate irregularity for regular rhythm', () => {
      const regularIntervals = [
        { index: 1, interval: 0.8, timestamp: 200 },
        { index: 2, interval: 0.8, timestamp: 400 },
        { index: 3, interval: 0.8, timestamp: 600 },
        { index: 4, interval: 0.8, timestamp: 800 }
      ];

      const irregularity = processor.calculateRRIrregularity(regularIntervals);
      expect(irregularity).toBeLessThan(0.1);
    });

    it('should calculate irregularity for irregular rhythm', () => {
      const irregularIntervals = [
        { index: 1, interval: 0.8, timestamp: 200 },
        { index: 2, interval: 0.6, timestamp: 350 },
        { index: 3, interval: 0.9, timestamp: 575 },
        { index: 4, interval: 0.7, timestamp: 750 }
      ];

      const irregularity = processor.calculateRRIrregularity(irregularIntervals);
      expect(irregularity).toBeGreaterThan(0.1);
    });
  });

  describe('processECG', () => {
    it('should process complete ECG and extract features', () => {
      // Create synthetic ECG data
      const samplingRate = 250;
      const dataPoints: ECGDataPoint[] = [];
      
      for (let i = 0; i < 2500; i++) {
        const time = i / samplingRate;
        const value = Math.sin(time * 2 * Math.PI * 1.25) + Math.random() * 0.1;
        dataPoints.push({ timestamp: i * 4, value });
      }

      const features = processor.processECG(dataPoints, samplingRate);

      expect(features.meanRR).toBeGreaterThan(0);
      expect(features.sdnn).toBeGreaterThan(0);
      expect(features.rmssd).toBeGreaterThan(0);
      expect(features.heartRate).toBeGreaterThan(0);
      expect(features.rrIrregularity).toBeGreaterThanOrEqual(0);
      expect(features.rrIntervals.length).toBeGreaterThan(0);
    });
  });
});



