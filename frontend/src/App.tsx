import { useState, useEffect } from 'react'
import './App.css'
import ECGUpload from './components/ECGUpload'
import WFDBUpload from './components/WFDBUpload'
import ResultsView from './components/ResultsView'
import StreamingView from './components/StreamingView'
import { AFibDetectionResult } from './types'

function App() {
  const [activeTab, setActiveTab] = useState<'upload' | 'wfdb' | 'streaming'>('upload')
  const [result, setResult] = useState<AFibDetectionResult | null>(null)
  const [token, setToken] = useState<string>('')

  // Auto-get token on mount
  useEffect(() => {
    fetch('http://localhost:3000/api/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'researcher-001',
        role: 'researcher'
      })
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setToken(data.data.token)
        }
      })
      .catch(err => console.error('Failed to get token:', err))
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <h1>🫀 AFib Detection System</h1>
        <p className="subtitle">HIPAA-Aligned Research Proof of Concept</p>
        <div className="disclaimer">
          ⚠️ RESEARCH USE ONLY - NOT FOR DIAGNOSTIC USE
        </div>
      </header>

      <nav className="tabs">
        <button
          className={activeTab === 'upload' ? 'active' : ''}
          onClick={() => setActiveTab('upload')}
        >
          📤 Upload ECG Data
        </button>
        <button
          className={activeTab === 'wfdb' ? 'active' : ''}
          onClick={() => setActiveTab('wfdb')}
        >
          📥 Upload WFDB Files
        </button>
        <button
          className={activeTab === 'streaming' ? 'active' : ''}
          onClick={() => setActiveTab('streaming')}
        >
          📡 Real-Time Streaming
        </button>
      </nav>

      <main className="app-main">
        {activeTab === 'upload' && (
          <ECGUpload token={token} onResult={setResult} />
        )}
        {activeTab === 'wfdb' && (
          <WFDBUpload token={token} onResult={setResult} />
        )}
        {activeTab === 'streaming' && <StreamingView token={token} />}
        
        {result && <ResultsView result={result} />}
      </main>

      <footer className="app-footer">
        <p>Built for Healthcare Research | Non-Diagnostic Use Only</p>
      </footer>
    </div>
  )
}

export default App

