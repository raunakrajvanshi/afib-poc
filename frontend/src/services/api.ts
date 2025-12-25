import axios from 'axios'
import { UploadECGRequest, APIResponse, AFibDetectionResult } from '../types'

const API_BASE_URL = 'http://localhost:3000/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const getAuthToken = async (userId: string = 'researcher-001', role: string = 'researcher'): Promise<string> => {
  const response = await axios.post<APIResponse<{ token: string }>>(
    `${API_BASE_URL}/auth/token`,
    { userId, role }
  )
  
  if (response.data.success && response.data.data) {
    return response.data.data.token
  }
  
  throw new Error('Failed to get authentication token')
}

export const uploadECG = async (
  token: string,
  ecgData: UploadECGRequest
): Promise<AFibDetectionResult> => {
  const response = await api.post<APIResponse<AFibDetectionResult>>(
    '/ecg/upload',
    ecgData,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  if (response.data.success && response.data.data) {
    return response.data.data
  }

  throw new Error(response.data.error?.message || 'Failed to upload ECG data')
}

export const getResult = async (
  token: string,
  sessionId: string
): Promise<AFibDetectionResult> => {
  const response = await api.get<APIResponse<AFibDetectionResult>>(
    `/results/${sessionId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  )

  if (response.data.success && response.data.data) {
    return response.data.data
  }

  throw new Error(response.data.error?.message || 'Failed to get result')
}

export const generateSampleECG = (durationSeconds: number = 30, samplingRate: number = 250): UploadECGRequest => {
  const dataPoints: Array<{ timestamp: number; value: number }> = []
  const totalPoints = durationSeconds * samplingRate
  
  // Normal heart rate with small variation
  const baseHeartRate = 75
  const rrInterval = 60 / baseHeartRate
  
  // Track beat timing for realistic intervals
  let nextBeatTime = 0
  let beatIndex = 0

  for (let i = 0; i < totalPoints; i++) {
    const time = i / samplingRate
    let value = 0
    
    // Small variation in RR interval (normal rhythm)
    const currentRR = rrInterval * (1 + (Math.random() - 0.5) * 0.05) // ±2.5% variation
    
    // Check if it's time for a new beat
    if (time >= nextBeatTime) {
      nextBeatTime = time + currentRR
      beatIndex++
    }
    
    // Calculate phase within current beat cycle
    const timeSinceBeat = time - (nextBeatTime - currentRR)
    const phase = timeSinceBeat / currentRR
    
    // Generate realistic ECG waveform
    if (phase >= 0 && phase < 1) {
      // P-wave (small, rounded, early in cycle)
      if (phase >= 0.0 && phase < 0.15) {
        const pPhase = phase / 0.15
        value = 0.15 * Math.sin(pPhase * Math.PI) // Small rounded wave
      }
      // PR segment (flat baseline)
      else if (phase >= 0.15 && phase < 0.20) {
        value = 0 // Flat baseline
      }
      // QRS complex (sharp, tall spike)
      else if (phase >= 0.20 && phase < 0.30) {
        const qrsPhase = (phase - 0.20) / 0.10
        // Sharp QRS: Q (down), R (up), S (down)
        if (qrsPhase < 0.2) {
          // Q wave (small downward)
          value = -0.3 * (qrsPhase / 0.2)
        } else if (qrsPhase < 0.6) {
          // R wave (sharp upward)
          value = 1.8 * Math.sin((qrsPhase - 0.2) / 0.4 * Math.PI)
        } else {
          // S wave (downward)
          value = -0.5 * ((qrsPhase - 0.6) / 0.4)
        }
      }
      // ST segment (flat baseline)
      else if (phase >= 0.30 && phase < 0.40) {
        value = 0 // Flat baseline
      }
      // T-wave (broader, rounded)
      else if (phase >= 0.40 && phase < 0.65) {
        const tPhase = (phase - 0.40) / 0.25
        value = 0.35 * Math.sin(tPhase * Math.PI) // Rounded T-wave
      }
      // TP segment (flat baseline between beats)
      else {
        value = 0 // Flat baseline
      }
    }
    
    // Add very minimal noise (real ECGs are relatively clean)
    value += (Math.random() - 0.5) * 0.02 // Only 2% noise
    
    dataPoints.push({
      timestamp: i * 4, // 4ms intervals at 250 Hz
      value: parseFloat(value.toFixed(3))
    })
  }

  return {
    samplingRate,
    dataPoints,
    metadata: {
      source: 'Synthetic Generator - Realistic ECG',
      recordingDate: new Date().toISOString(),
      notes: 'Generated realistic ECG with P-QRS-T complexes'
    }
  }
}

