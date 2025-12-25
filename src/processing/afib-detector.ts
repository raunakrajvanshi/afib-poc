/**
 * AFib Detection Service
 * Rule-based + lightweight ML logic for atrial fibrillation detection
 * RESEARCH ONLY - NOT FOR DIAGNOSTIC USE
 */

import { ECGFeatures, AFibClassification, AFibDetectionResult } from '../types';
import { config } from '../config';

export class AFibDetector {
  private readonly irregularityThreshold: number;
  private readonly confidenceThreshold: number;
  private readonly algorithmVersion = '1.0.0-poc';

  constructor() {
    this.irregularityThreshold = config.afibRrIrregularityThreshold;
    this.confidenceThreshold = config.afibConfidenceThreshold;
  }

  /**
   * Detect AFib using rule-based approach
   */
  detect(sessionId: string, features: ECGFeatures): AFibDetectionResult {
    const startTime = Date.now();

    // Rule-based classification
    const classification = this.classifyRhythm(features);
    const confidence = this.calculateConfidence(features, classification);

    const processingTimeMs = Date.now() - startTime;

    return {
      sessionId,
      classification,
      confidence,
      features,
      timestamp: new Date().toISOString(),
      metadata: {
        processingTimeMs,
        algorithmVersion: this.algorithmVersion
      }
    };
  }

  /**
   * Classify cardiac rhythm based on features
   */
  private classifyRhythm(features: ECGFeatures): AFibClassification {
    const {
      rrIrregularity,
      heartRate,
      rmssd,
      rrIntervals
    } = features;

    // Insufficient data
    if (rrIntervals.length < 10) {
      return AFibClassification.INCONCLUSIVE;
    }

    // AFib indicators:
    // 1. High RR irregularity
    // 2. High RMSSD (beat-to-beat variability)
    // 3. Absence of P-wave pattern (proxy: very irregular RR)

    const isHighlyIrregular = rrIrregularity > this.irregularityThreshold;
    const hasHighVariability = rmssd > 0.08; // 80ms
    const isInNormalHRRange = heartRate >= 50 && heartRate <= 150;

    // Check for consecutive irregular intervals
    const consecutiveIrregular = this.countConsecutiveIrregularIntervals(rrIntervals);
    const hasPatternOfIrregularity = consecutiveIrregular >= 5;

    // AFib scoring
    let afibScore = 0;
    if (isHighlyIrregular) afibScore += 3;
    if (hasHighVariability) afibScore += 2;
    if (hasPatternOfIrregularity) afibScore += 2;
    if (isInNormalHRRange) afibScore += 1;

    // Classification thresholds
    if (afibScore >= 5) {
      return AFibClassification.AFIB_LIKELY;
    } else if (afibScore <= 2) {
      return AFibClassification.NORMAL_RHYTHM;
    } else {
      return AFibClassification.INCONCLUSIVE;
    }
  }

  /**
   * Count consecutive irregular RR intervals
   */
  private countConsecutiveIrregularIntervals(rrIntervals: any[]): number {
    let maxConsecutive = 0;
    let currentConsecutive = 0;

    for (let i = 1; i < rrIntervals.length; i++) {
      const diff = Math.abs(rrIntervals[i].interval - rrIntervals[i - 1].interval);
      const avgInterval = (rrIntervals[i].interval + rrIntervals[i - 1].interval) / 2;
      const relativeDiff = diff / avgInterval;

      if (relativeDiff > 0.12) { // 12% difference
        currentConsecutive++;
        maxConsecutive = Math.max(maxConsecutive, currentConsecutive);
      } else {
        currentConsecutive = 0;
      }
    }

    return maxConsecutive;
  }

  /**
   * Calculate confidence score (0-1)
   */
  private calculateConfidence(features: ECGFeatures, classification: AFibClassification): number {
    const {
      rrIrregularity,
      rmssd,
      rrIntervals
    } = features;

    // Base confidence on data quality and feature strength
    let confidence = 0.5;

    // Data quality factor
    const dataQualityFactor = Math.min(rrIntervals.length / 50, 1.0);
    confidence *= dataQualityFactor;

    // Feature strength factors
    if (classification === AFibClassification.AFIB_LIKELY) {
      // Higher irregularity = higher confidence
      const irregularityFactor = Math.min(rrIrregularity / this.irregularityThreshold, 2.0);
      const variabilityFactor = Math.min(rmssd / 0.08, 2.0);
      confidence += 0.3 * irregularityFactor + 0.2 * variabilityFactor;
    } else if (classification === AFibClassification.NORMAL_RHYTHM) {
      // Lower irregularity = higher confidence
      const regularityFactor = 1.0 - (rrIrregularity / this.irregularityThreshold);
      confidence += 0.4 * Math.max(0, regularityFactor);
    } else {
      // INCONCLUSIVE - lower confidence
      confidence *= 0.6;
    }

    // Clamp to [0, 1]
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Analyze streaming ECG data (rolling window)
   */
  analyzeStreamingData(sessionId: string, recentFeatures: ECGFeatures[]): AFibDetectionResult | null {
    if (recentFeatures.length === 0) {
      return null;
    }

    // Aggregate features from recent windows
    const aggregatedFeatures = this.aggregateFeatures(recentFeatures);
    
    return this.detect(sessionId, aggregatedFeatures);
  }

  /**
   * Aggregate features from multiple windows
   */
  private aggregateFeatures(featuresArray: ECGFeatures[]): ECGFeatures {
    const meanRR = this.average(featuresArray.map(f => f.meanRR));
    const sdnn = this.average(featuresArray.map(f => f.sdnn));
    const rmssd = this.average(featuresArray.map(f => f.rmssd));
    const rrIrregularity = this.average(featuresArray.map(f => f.rrIrregularity));
    const heartRate = this.average(featuresArray.map(f => f.heartRate));

    // Combine all RR intervals
    const allRRIntervals = featuresArray.flatMap(f => f.rrIntervals);

    return {
      meanRR,
      sdnn,
      rmssd,
      rrIrregularity,
      heartRate,
      rrIntervals: allRRIntervals
    };
  }

  /**
   * Calculate average of array
   */
  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  /**
   * Get human-readable interpretation
   */
  getInterpretation(result: AFibDetectionResult): string {
    const { classification, confidence } = result;

    const confidenceLevel = confidence >= 0.8 ? 'high' : confidence >= 0.6 ? 'moderate' : 'low';

    switch (classification) {
      case AFibClassification.AFIB_LIKELY:
        return `Atrial fibrillation likely detected with ${confidenceLevel} confidence (${(confidence * 100).toFixed(1)}%). RESEARCH ONLY - NOT FOR DIAGNOSTIC USE.`;
      case AFibClassification.NORMAL_RHYTHM:
        return `Normal sinus rhythm detected with ${confidenceLevel} confidence (${(confidence * 100).toFixed(1)}%). RESEARCH ONLY - NOT FOR DIAGNOSTIC USE.`;
      case AFibClassification.INCONCLUSIVE:
        return `Inconclusive result. Additional data or analysis may be required. RESEARCH ONLY - NOT FOR DIAGNOSTIC USE.`;
      default:
        return 'Unknown classification';
    }
  }
}

export const afibDetector = new AFibDetector();



