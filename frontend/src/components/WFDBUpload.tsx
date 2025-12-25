import { useState } from 'react'
import { AFibDetectionResult } from '../types'
import { uploadECG } from '../services/api'
import './WFDBUpload.css'

interface WFDBUploadProps {
  token: string
  onResult: (result: AFibDetectionResult) => void
}

export default function WFDBUpload({ token, onResult }: WFDBUploadProps) {
  const [datFile, setDatFile] = useState<File | null>(null)
  const [heaFile, setHeaFile] = useState<File | null>(null)
  const [recordName, setRecordName] = useState('')
  const [signalNumber, setSignalNumber] = useState(0)
  const [duration, setDuration] = useState(60)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [converting, setConverting] = useState(false)

  const handleDatFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setDatFile(file)
      
      // Auto-extract record name from filename (e.g., "04015.dat" -> "04015")
      const name = file.name.replace(/\.(dat|hea)$/i, '')
      setRecordName(name)
      setError(null)
    }
  }

  const handleHeaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setHeaFile(e.target.files[0])
      setError(null)
    }
  }

  const handleConvertAndUpload = async () => {
    if (!datFile || !heaFile) {
      setError('Please select both .dat and .hea files')
      return
    }

    if (!recordName) {
      setError('Please enter a record name')
      return
    }

    setLoading(true)
    setConverting(true)
    setError(null)

    try {
      // Step 1: Upload files to backend
      const formData = new FormData()
      formData.append('datFile', datFile)
      formData.append('heaFile', heaFile)
      formData.append('recordName', recordName)
      formData.append('signalNumber', signalNumber.toString())
      formData.append('duration', duration.toString())

      const uploadResponse = await fetch('http://localhost:3000/api/wfdb/convert-files', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json()
        throw new Error(errorData.error?.message || 'Conversion failed')
      }

      const convertedData = await uploadResponse.json()

      if (!convertedData.success || !convertedData.data) {
        throw new Error('Invalid response from conversion service')
      }

      setConverting(false)

      // Step 2: Upload converted JSON to ECG analysis endpoint
      const result = await uploadECG(token, convertedData.data)
      onResult(result)

    } catch (err: any) {
      setError(err.message || 'Failed to convert and upload WFDB files')
      setConverting(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="wfdb-upload">
      <div className="wfdb-card">
        <h2>📥 Upload PhysioNet WFDB Files</h2>
        <p className="description">
          Upload MIT-BIH AF Database files (.dat and .hea) for automatic conversion and analysis
        </p>

        <div className="wfdb-form">
          <div className="file-group">
            <label className="file-label">
              <span className="file-label-text">.dat File (ECG Signal Data)</span>
              <input
                type="file"
                accept=".dat"
                onChange={handleDatFileChange}
                disabled={loading}
              />
              {datFile && (
                <span className="file-name">✓ {datFile.name}</span>
              )}
            </label>
          </div>

          <div className="file-group">
            <label className="file-label">
              <span className="file-label-text">.hea File (Header/Metadata)</span>
              <input
                type="file"
                accept=".hea"
                onChange={handleHeaFileChange}
                disabled={loading}
              />
              {heaFile && (
                <span className="file-name">✓ {heaFile.name}</span>
              )}
            </label>
          </div>

          <div className="form-group">
            <label>
              Record Name:
              <input
                type="text"
                value={recordName}
                onChange={(e) => setRecordName(e.target.value)}
                placeholder="e.g., 04015"
                disabled={loading}
              />
            </label>
          </div>

          <div className="form-group">
            <label>
              Signal Number:
              <select
                value={signalNumber}
                onChange={(e) => setSignalNumber(parseInt(e.target.value))}
                disabled={loading}
              >
                <option value={0}>Signal 0 (usually Lead II)</option>
                <option value={1}>Signal 1 (usually V1)</option>
              </select>
            </label>
          </div>

          <div className="form-group">
            <label>
              Duration (seconds):
              <input
                type="number"
                min="10"
                max="300"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 60)}
                disabled={loading}
                title="Extract first N seconds (10-300s, default 60s). Large files are automatically limited."
              />
              <small style={{ display: 'block', color: '#666', marginTop: '0.25rem' }}>
                Extract first {duration}s (recommended: 30-60s for testing)
              </small>
            </label>
          </div>

          <button
            onClick={handleConvertAndUpload}
            disabled={loading || !datFile || !heaFile || !recordName}
            className="convert-button"
          >
            {loading ? (
              converting ? (
                '🔄 Converting WFDB files...'
              ) : (
                '📤 Uploading converted data...'
              )
            ) : (
              '🔄 Convert & Analyze'
            )}
          </button>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        <div className="wfdb-info">
          <h3>📋 Instructions:</h3>
          <ol>
            <li>Download WFDB files from <a href="https://physionet.org/content/afdb/1.0.0/" target="_blank" rel="noopener noreferrer">PhysioNet</a></li>
            <li>Select both <code>.dat</code> and <code>.hea</code> files for the same record</li>
            <li>Enter the record name (e.g., "04015")</li>
            <li>Choose signal number (0 or 1)</li>
            <li>Click "Convert & Analyze"</li>
          </ol>
          <p className="note">
            <strong>Note:</strong> Requires Python and <code>wfdb</code> package on the backend.
            Large files may take 30-60 seconds to convert.
          </p>
        </div>
      </div>
    </div>
  )
}

