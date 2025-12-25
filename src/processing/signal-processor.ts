/**
 * ECG Signal Processing Service
 * Implements noise filtering, R-peak detection, and RR interval extraction
 */

import { ECGDataPoint, RRInterval, ECGFeatures } from '../types';

export class SignalProcessor {
  /**
   * Apply baseline wander removal using moving average filter
   */
  removeBaselineWander(dataPoints: ECGDataPoint[], windowSize: number = 200): ECGDataPoint[] {
    if (dataPoints.length < windowSize) {
      return dataPoints;
    }

    const filtered: ECGDataPoint[] = [];
    const halfWindow = Math.floor(windowSize / 2);

    for (let i = 0; i < dataPoints.length; i++) {
      const start = Math.max(0, i - halfWindow);
      const end = Math.min(dataPoints.length, i + halfWindow + 1);
      
      let sum = 0;
      for (let j = start; j < end; j++) {
        sum += dataPoints[j].value;
      }
      const baseline = sum / (end - start);

      filtered.push({
        timestamp: dataPoints[i].timestamp,
        value: dataPoints[i].value - baseline
      });
    }

    return filtered;
  }

  /**
   * Apply simple low-pass filter to reduce high-frequency noise
   */
  lowPassFilter(dataPoints: ECGDataPoint[], alpha: number = 0.3): ECGDataPoint[] {
    if (dataPoints.length === 0) {
      return [];
    }

    const filtered: ECGDataPoint[] = [dataPoints[0]];

    for (let i = 1; i < dataPoints.length; i++) {
      const filteredValue = alpha * dataPoints[i].value + (1 - alpha) * filtered[i - 1].value;
      filtered.push({
        timestamp: dataPoints[i].timestamp,
        value: filteredValue
      });
    }

    return filtered;
  }

  /**
   * Detect R-peaks using adaptive threshold method
   */
  detectRPeaks(dataPoints: ECGDataPoint[], samplingRate: number): number[] {
    const peaks: number[] = [];
    
    // Calculate moving average and standard deviation
    const windowSize = Math.floor(samplingRate * 0.2); // 200ms window
    const threshold = this.calculateAdaptiveThreshold(dataPoints, windowSize);

    // Find local maxima above threshold
    const minPeakDistance = Math.floor(samplingRate * 0.3); // 300ms minimum between peaks

    for (let i = windowSize; i < dataPoints.length - windowSize; i++) {
      const current = dataPoints[i].value;
      const prev = dataPoints[i - 1].value;
      const next = dataPoints[i + 1].value;

      // Check if local maximum and above threshold
      if (current > prev && current > next && current > threshold) {
        // Check minimum distance from last peak
        if (peaks.length === 0 || (i - peaks[peaks.length - 1]) >= minPeakDistance) {
          peaks.push(i);
        }
      }
    }

    return peaks;
  }

  /**
   * Calculate adaptive threshold for R-peak detection
   */
  private calculateAdaptiveThreshold(dataPoints: ECGDataPoint[], windowSize: number): number {
    let sum = 0;
    let sumSquares = 0;

    for (const point of dataPoints) {
      sum += Math.abs(point.value);
      sumSquares += point.value * point.value;
    }

    const mean = sum / dataPoints.length;
    const variance = (sumSquares / dataPoints.length) - (mean * mean);
    const stdDev = Math.sqrt(Math.max(0, variance));

    return mean + 0.5 * stdDev;
  }

  /**
   * Extract RR intervals from R-peak indices
   */
  extractRRIntervals(peaks: number[], dataPoints: ECGDataPoint[], samplingRate: number): RRInterval[] {
    const rrIntervals: RRInterval[] = [];

    for (let i = 1; i < peaks.length; i++) {
      const interval = (peaks[i] - peaks[i - 1]) / samplingRate; // in seconds
      rrIntervals.push({
        index: i,
        interval,
        timestamp: dataPoints[peaks[i]].timestamp
      });
    }

    return rrIntervals;
  }

  /**
   * Calculate heart rate variability metrics
   */
  calculateHRVMetrics(rrIntervals: RRInterval[]): {
    meanRR: number;
    sdnn: number;
    rmssd: number;
    heartRate: number;
  } {
    if (rrIntervals.length === 0) {
      return { meanRR: 0, sdnn: 0, rmssd: 0, heartRate: 0 };
    }

    // Mean RR interval
    const meanRR = rrIntervals.reduce((sum, rr) => sum + rr.interval, 0) / rrIntervals.length;

    // SDNN (Standard Deviation of NN intervals)
    const variance = rrIntervals.reduce((sum, rr) => {
      return sum + Math.pow(rr.interval - meanRR, 2);
    }, 0) / rrIntervals.length;
    const sdnn = Math.sqrt(variance);

    // RMSSD (Root Mean Square of Successive Differences)
    let sumSquaredDiffs = 0;
    for (let i = 1; i < rrIntervals.length; i++) {
      const diff = rrIntervals[i].interval - rrIntervals[i - 1].interval;
      sumSquaredDiffs += diff * diff;
    }
    const rmssd = Math.sqrt(sumSquaredDiffs / (rrIntervals.length - 1));

    // Heart rate (beats per minute)
    const heartRate = meanRR > 0 ? 60 / meanRR : 0;

    return { meanRR, sdnn, rmssd, heartRate };
  }

  /**
   * Calculate RR interval irregularity score
   */
  calculateRRIrregularity(rrIntervals: RRInterval[]): number {
    if (rrIntervals.length < 2) {
      return 0;
    }

    // Calculate coefficient of variation of successive differences
    let sumDiffs = 0;
    let sumSquaredDiffs = 0;

    for (let i = 1; i < rrIntervals.length; i++) {
      const diff = Math.abs(rrIntervals[i].interval - rrIntervals[i - 1].interval);
      sumDiffs += diff;
      sumSquaredDiffs += diff * diff;
    }

    const meanDiff = sumDiffs / (rrIntervals.length - 1);
    const variance = (sumSquaredDiffs / (rrIntervals.length - 1)) - (meanDiff * meanDiff);
    const stdDev = Math.sqrt(Math.max(0, variance));

    // Coefficient of variation
    return meanDiff > 0 ? stdDev / meanDiff : 0;
  }

  /**
   * Process ECG data and extract all features
   */
  processECG(dataPoints: ECGDataPoint[], samplingRate: number): ECGFeatures {
    // Step 1: Remove baseline wander
    const filtered = this.removeBaselineWander(dataPoints);

    // Step 2: Apply low-pass filter
    const smoothed = this.lowPassFilter(filtered);

    // Step 3: Detect R-peaks
    const peaks = this.detectRPeaks(smoothed, samplingRate);

    // Step 4: Extract RR intervals
    const rrIntervals = this.extractRRIntervals(peaks, dataPoints, samplingRate);

    // Step 5: Calculate HRV metrics
    const hrvMetrics = this.calculateHRVMetrics(rrIntervals);

    // Step 6: Calculate irregularity
    const rrIrregularity = this.calculateRRIrregularity(rrIntervals);

    return {
      ...hrvMetrics,
      rrIrregularity,
      rrIntervals
    };
  }
}

export const signalProcessor = new SignalProcessor();



