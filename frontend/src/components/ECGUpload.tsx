import { useState } from 'react'
import { UploadECGRequest, AFibDetectionResult } from '../types'
import { uploadECG, generateSampleECG } from '../services/api'
import './ECGUpload.css'

interface ECGUploadProps {
  token: string
  onResult: (result: AFibDetectionResult) => void
}

export default function ECGUpload({ token, onResult }: ECGUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [useSample, setUseSample] = useState(false)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setError(null)
    }
  }

  const handleFileUpload = async () => {
    if (!file) {
      setError('Please select a file')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const text = await file.text()
      let ecgData: UploadECGRequest

      // Try to parse as JSON
      try {
        const json = JSON.parse(text)
        ecgData = json
      } catch {
        // Try CSV format
        const lines = text.split('\n').filter(line => line.trim())
        const dataPoints = lines.map((line, index) => {
          const [timestamp, value] = line.split(',').map(v => parseFloat(v.trim()))
          return {
            timestamp: timestamp || index * 4,
            value: value || 0
          }
        })

        ecgData = {
          samplingRate: 250,
          dataPoints,
          metadata: {
            source: file.name,
            notes: 'Uploaded from CSV file'
          }
        }
      }

      const result = await uploadECG(token, ecgData)
      onResult(result)
    } catch (err: any) {
      setError(err.message || 'Failed to upload ECG data')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateSample = async () => {
    setLoading(true)
    setError(null)

    try {
      const sampleData = generateSampleECG(30, 250)
      const result = await uploadECG(token, sampleData)
      onResult(result)
    } catch (err: any) {
      setError(err.message || 'Failed to generate and upload sample')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="ecg-upload">
      <div className="upload-card">
        <h2>Upload ECG Data</h2>
        <p className="description">
          Upload ECG data in JSON or CSV format for AFib detection analysis
        </p>

        <div className="upload-options">
          <div className="option">
            <label className="file-label">
              <input
                type="file"
                accept=".json,.csv"
                onChange={handleFileChange}
                disabled={loading}
              />
              <span className="file-button">Choose File</span>
              {file && <span className="file-name">{file.name}</span>}
            </label>
            <button
              onClick={handleFileUpload}
              disabled={loading || !file}
              className="upload-button"
            >
              {loading ? 'Uploading...' : 'Upload & Analyze'}
            </button>
          </div>

          <div className="divider">
            <span>OR</span>
          </div>

          <button
            onClick={handleGenerateSample}
            disabled={loading}
            className="sample-button"
          >
            {loading ? 'Generating...' : '🎲 Generate Sample ECG Data'}
          </button>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        <div className="file-format-info">
          <h3>Supported Formats:</h3>
          <ul>
            <li><strong>JSON:</strong> <code>{`{"samplingRate": 250, "dataPoints": [{"timestamp": 0, "value": 1.0}, ...]}`}</code></li>
            <li><strong>CSV:</strong> <code>timestamp,value</code> (one point per line)</li>
          </ul>
        </div>
      </div>
    </div>
  )
}


