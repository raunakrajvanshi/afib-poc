import { useState, useEffect, useRef } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import './StreamingView.css'

interface StreamingViewProps {
  token: string
}

interface StreamDataPoint {
  timestamp: number
  value: number
}

interface StreamResult {
  classification: string
  confidence: number
  heartRate: number
}

export default function StreamingView({ token }: StreamingViewProps) {
  const [connected, setConnected] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [dataPoints, setDataPoints] = useState<StreamDataPoint[]>([])
  const [result, setResult] = useState<StreamResult | null>(null)
  const [sessionId, setSessionId] = useState<string>('')
  const wsRef = useRef<WebSocket | null>(null)
  const dataPointIndexRef = useRef(0)

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  const connectWebSocket = () => {
    try {
      const ws = new WebSocket('ws://localhost:3001')
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        // Authenticate
        ws.send(JSON.stringify({
          type: 'auth',
          token: token
        }))
      }

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data)

        if (message.type === 'start' && message.sessionId) {
          setSessionId(message.sessionId)
        } else if (message.type === 'data' && message.result) {
          setResult({
            classification: message.result.classification,
            confidence: message.result.confidence,
            heartRate: message.result.features.heartRate
          })
        } else if (message.type === 'end' && message.result) {
          setResult({
            classification: message.result.classification,
            confidence: message.result.confidence,
            heartRate: message.result.features.heartRate
          })
          setStreaming(false)
        } else if (message.type === 'error') {
          console.error('WebSocket error:', message.error)
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        setConnected(false)
      }

      ws.onclose = () => {
        setConnected(false)
        setStreaming(false)
      }
    } catch (error) {
      console.error('Failed to connect:', error)
    }
  }

  const startStream = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      connectWebSocket()
      setTimeout(() => startStream(), 500)
      return
    }

    setStreaming(true)
    setDataPoints([])
    dataPointIndexRef.current = 0

    // Start stream
    wsRef.current.send(JSON.stringify({
      type: 'start',
      samplingRate: 250
    }))

    // Generate and send synthetic data points
    const interval = setInterval(() => {
      if (!streaming || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        clearInterval(interval)
        return
      }

      const time = dataPointIndexRef.current / 250
      let value = 0
      
      // Track beat timing for realistic ECG
      if (!(wsRef.current as any).beatTracker) {
        (wsRef.current as any).beatTracker = { lastBeatTime: 0, currentRR: 0.8 }
      }
      const tracker = (wsRef.current as any).beatTracker
      
      // Small natural variation in RR interval
      if (time >= tracker.lastBeatTime + tracker.currentRR) {
        tracker.currentRR = 0.8 * (1 + (Math.random() - 0.5) * 0.05)
        tracker.lastBeatTime = time
      }
      
      const phase = (time - tracker.lastBeatTime) / tracker.currentRR
      
      // Generate realistic ECG waveform
      if (phase >= 0 && phase < 1) {
        // P-wave
        if (phase >= 0.0 && phase < 0.15) {
          const pPhase = phase / 0.15
          value = 0.15 * Math.sin(pPhase * Math.PI)
        }
        // PR segment (flat)
        else if (phase >= 0.15 && phase < 0.20) {
          value = 0
        }
        // QRS complex (sharp spike)
        else if (phase >= 0.20 && phase < 0.30) {
          const qrsPhase = (phase - 0.20) / 0.10
          if (qrsPhase < 0.2) {
            value = -0.3 * (qrsPhase / 0.2)
          } else if (qrsPhase < 0.6) {
            value = 1.8 * Math.sin((qrsPhase - 0.2) / 0.4 * Math.PI)
          } else {
            value = -0.5 * ((qrsPhase - 0.6) / 0.4)
          }
        }
        // ST segment (flat)
        else if (phase >= 0.30 && phase < 0.40) {
          value = 0
        }
        // T-wave
        else if (phase >= 0.40 && phase < 0.65) {
          const tPhase = (phase - 0.40) / 0.25
          value = 0.35 * Math.sin(tPhase * Math.PI)
        }
        // TP segment (flat baseline)
        else {
          value = 0
        }
      }
      
      // Minimal noise
      value += (Math.random() - 0.5) * 0.02

      const dataPoint = {
        timestamp: Date.now(),
        value: parseFloat(value.toFixed(3))
      }

      // Add to chart (keep last 500 points)
      setDataPoints(prev => {
        const newPoints = [...prev, dataPoint]
        return newPoints.slice(-500)
      })

      // Send to server
      wsRef.current.send(JSON.stringify({
        type: 'data',
        dataPoint: dataPoint
      }))

      dataPointIndexRef.current++

      // Stop after 30 seconds
      if (dataPointIndexRef.current >= 30 * 250) {
        clearInterval(interval)
        stopStream()
      }
    }, 4) // 4ms = 250 Hz
  }

  const stopStream = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'end' }))
    }
    setStreaming(false)
  }

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close()
    }
    setConnected(false)
    setStreaming(false)
    setDataPoints([])
    setResult(null)
  }

  const chartData = dataPoints.map((point, index) => ({
    index,
    value: point.value,
    time: index / 250
  }))

  const getClassificationColor = () => {
    if (!result) return '#6b7280'
    switch (result.classification) {
      case 'AFIB_LIKELY':
        return '#ef4444'
      case 'NORMAL_RHYTHM':
        return '#10b981'
      case 'INCONCLUSIVE':
        return '#f59e0b'
      default:
        return '#6b7280'
    }
  }

  return (
    <div className="streaming-view">
      <div className="streaming-card">
        <h2>Real-Time ECG Streaming</h2>
        <p className="description">
          Stream ECG data in real-time and receive live AFib detection analysis
        </p>

        <div className="connection-status">
          <div className={`status-indicator ${connected ? 'connected' : 'disconnected'}`}>
            <span className="status-dot"></span>
            {connected ? 'Connected' : 'Disconnected'}
          </div>
          {sessionId && (
            <div className="session-id">
              Session: {sessionId.substring(0, 8)}...
            </div>
          )}
        </div>

        <div className="stream-controls">
          {!connected ? (
            <button onClick={connectWebSocket} className="connect-button">
              🔌 Connect to Server
            </button>
          ) : (
            <>
              {!streaming ? (
                <button onClick={startStream} className="start-button">
                  ▶️ Start Streaming
                </button>
              ) : (
                <button onClick={stopStream} className="stop-button">
                  ⏹️ Stop Streaming
                </button>
              )}
              <button onClick={disconnect} className="disconnect-button">
                Disconnect
              </button>
            </>
          )}
        </div>

        {result && (
          <div className="stream-result">
            <div className="result-badge" style={{ borderColor: getClassificationColor() }}>
              <div className="result-label">Current Classification</div>
              <div className="result-value" style={{ color: getClassificationColor() }}>
                {result.classification.replace('_', ' ')}
              </div>
              <div className="result-metrics">
                <span>Confidence: {(result.confidence * 100).toFixed(1)}%</span>
                <span>Heart Rate: {result.heartRate.toFixed(1)} bpm</span>
              </div>
            </div>
          </div>
        )}

        {dataPoints.length > 0 && (
          <div className="stream-chart">
            <h3>Live ECG Signal</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis 
                  dataKey="time" 
                  label={{ value: 'Time (s)', position: 'insideBottom', offset: -5 }}
                  stroke="#666"
                />
                <YAxis 
                  label={{ value: 'Amplitude', angle: -90, position: 'insideLeft' }}
                  stroke="#666"
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    border: '1px solid #ccc',
                    borderRadius: '8px'
                  }}
                />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#667eea" 
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {!streaming && dataPoints.length === 0 && (
          <div className="empty-state">
            <p>Click "Start Streaming" to begin real-time ECG analysis</p>
          </div>
        )}
      </div>
    </div>
  )
}

