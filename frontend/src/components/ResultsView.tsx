import { AFibDetectionResult } from '../types'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import './ResultsView.css'

interface ResultsViewProps {
  result: AFibDetectionResult
}

export default function ResultsView({ result }: ResultsViewProps) {
  const getClassificationColor = () => {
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

  const getClassificationIcon = () => {
    switch (result.classification) {
      case 'AFIB_LIKELY':
        return '⚠️'
      case 'NORMAL_RHYTHM':
        return '✅'
      case 'INCONCLUSIVE':
        return '❓'
      default:
        return '📊'
    }
  }

  // Prepare RR interval data for chart
  const rrChartData = result.features.rrIntervals.slice(0, 50).map((rr, index) => ({
    index: index + 1,
    interval: rr.interval,
    timestamp: rr.timestamp
  }))

  return (
    <div className="results-view">
      <div className="results-card">
        <h2>Analysis Results</h2>

        <div className="classification-section">
          <div className="classification-badge" style={{ borderColor: getClassificationColor() }}>
            <span className="classification-icon">{getClassificationIcon()}</span>
            <div>
              <div className="classification-label">Classification</div>
              <div className="classification-value" style={{ color: getClassificationColor() }}>
                {result.classification.replace('_', ' ')}
              </div>
            </div>
            <div className="confidence-badge">
              {(result.confidence * 100).toFixed(1)}% Confidence
            </div>
          </div>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-label">Heart Rate</div>
            <div className="feature-value">{result.features.heartRate.toFixed(1)} bpm</div>
          </div>
          <div className="feature-card">
            <div className="feature-label">Mean RR</div>
            <div className="feature-value">{result.features.meanRR.toFixed(3)}s</div>
          </div>
          <div className="feature-card">
            <div className="feature-label">SDNN</div>
            <div className="feature-value">{result.features.sdnn.toFixed(3)}s</div>
          </div>
          <div className="feature-card">
            <div className="feature-label">RMSSD</div>
            <div className="feature-value">{result.features.rmssd.toFixed(3)}s</div>
          </div>
          <div className="feature-card">
            <div className="feature-label">RR Irregularity</div>
            <div className="feature-value">{result.features.rrIrregularity.toFixed(3)}</div>
          </div>
          <div className="feature-card">
            <div className="feature-label">RR Intervals</div>
            <div className="feature-value">{result.features.rrIntervals.length}</div>
          </div>
        </div>

        {result.features.rrIntervals.length > 0 && (
          <div className="chart-section">
            <h3>RR Interval Pattern (First 50 Intervals)</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={rrChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis 
                  dataKey="index" 
                  label={{ value: 'Interval Number', position: 'insideBottom', offset: -5 }}
                  stroke="#666"
                />
                <YAxis 
                  label={{ value: 'RR Interval (s)', angle: -90, position: 'insideLeft' }}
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
                  dataKey="interval" 
                  stroke={getClassificationColor()} 
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="metadata-section">
          <div className="metadata-item">
            <span className="metadata-label">Session ID:</span>
            <span className="metadata-value">{result.sessionId}</span>
          </div>
          <div className="metadata-item">
            <span className="metadata-label">Timestamp:</span>
            <span className="metadata-value">{new Date(result.timestamp).toLocaleString()}</span>
          </div>
          {result.metadata && (
            <>
              <div className="metadata-item">
                <span className="metadata-label">Processing Time:</span>
                <span className="metadata-value">{result.metadata.processingTimeMs}ms</span>
              </div>
              <div className="metadata-item">
                <span className="metadata-label">Algorithm Version:</span>
                <span className="metadata-value">{result.metadata.algorithmVersion}</span>
              </div>
            </>
          )}
        </div>

        <div className="disclaimer-box">
          <strong>⚠️ Research Use Only</strong>
          <p>This analysis is for research purposes only and is NOT intended for diagnostic use. Always consult qualified healthcare professionals for medical advice.</p>
        </div>
      </div>
    </div>
  )
}


