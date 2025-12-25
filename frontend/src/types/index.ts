export interface ECGDataPoint {
  timestamp: number
  value: number
}

export interface UploadECGRequest {
  samplingRate: number
  dataPoints: ECGDataPoint[]
  metadata?: {
    source?: string
    recordingDate?: string
    notes?: string
  }
}

export interface AFibDetectionResult {
  sessionId: string
  classification: 'AFIB_LIKELY' | 'NORMAL_RHYTHM' | 'INCONCLUSIVE'
  confidence: number
  features: {
    meanRR: number
    sdnn: number
    rmssd: number
    rrIrregularity: number
    heartRate: number
    rrIntervals: Array<{
      index: number
      interval: number
      timestamp: number
    }>
  }
  timestamp: string
  metadata?: {
    processingTimeMs: number
    algorithmVersion: string
  }
}

export interface APIResponse<T = any> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
  timestamp: string
}


