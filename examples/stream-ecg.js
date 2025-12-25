/**
 * Example: Stream ECG data via WebSocket
 * 
 * Usage: node examples/stream-ecg.js
 */

const WebSocket = require('ws');
const http = require('http');

// Configuration
const API_HOST = 'localhost';
const API_PORT = 3000;
const WS_PORT = 3001;
const SAMPLING_RATE = 250; // Hz
const STREAM_DURATION = 30; // seconds

// Get authentication token
function getAuthToken() {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      userId: 'researcher-001',
      role: 'researcher'
    });

    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: '/api/auth/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        const response = JSON.parse(body);
        if (response.success) {
          resolve(response.data.token);
        } else {
          reject(new Error('Failed to get token'));
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// Generate realistic ECG data point
let lastBeatTime = 0;
let currentRR = 0.8; // Initial RR interval
let beatPhase = 0;

function generateECGPoint(index, samplingRate) {
  const time = index / samplingRate;
  let value = 0;
  
  // Small natural variation in RR interval
  if (time >= lastBeatTime + currentRR) {
    currentRR = 0.8 * (1 + (Math.random() - 0.5) * 0.05); // ±2.5% variation
    lastBeatTime = time;
    beatPhase = 0;
  }
  
  const phase = (time - lastBeatTime) / currentRR;
  
  // Generate realistic ECG waveform
  if (phase >= 0 && phase < 1) {
    // P-wave
    if (phase >= 0.0 && phase < 0.15) {
      const pPhase = phase / 0.15;
      value = 0.15 * Math.sin(pPhase * Math.PI);
    }
    // PR segment (flat)
    else if (phase >= 0.15 && phase < 0.20) {
      value = 0;
    }
    // QRS complex (sharp spike)
    else if (phase >= 0.20 && phase < 0.30) {
      const qrsPhase = (phase - 0.20) / 0.10;
      if (qrsPhase < 0.2) {
        value = -0.3 * (qrsPhase / 0.2);
      } else if (qrsPhase < 0.6) {
        value = 1.8 * Math.sin((qrsPhase - 0.2) / 0.4 * Math.PI);
      } else {
        value = -0.5 * ((qrsPhase - 0.6) / 0.4);
      }
    }
    // ST segment (flat)
    else if (phase >= 0.30 && phase < 0.40) {
      value = 0;
    }
    // T-wave
    else if (phase >= 0.40 && phase < 0.65) {
      const tPhase = (phase - 0.40) / 0.25;
      value = 0.35 * Math.sin(tPhase * Math.PI);
    }
    // TP segment (flat baseline)
    else {
      value = 0;
    }
  }
  
  // Minimal noise
  value += (Math.random() - 0.5) * 0.02;

  return {
    timestamp: Date.now(),
    value: parseFloat(value.toFixed(3))
  };
}

// Main streaming function
async function streamECG() {
  try {
    console.log('🔐 Getting authentication token...');
    const token = await getAuthToken();
    console.log('✓ Token received\n', token);

    console.log(`📡 Connecting to WebSocket server (ws://localhost:${WS_PORT})...`);
    const ws = new WebSocket(`ws://localhost:${WS_PORT}`);

    ws.on('open', () => {
      console.log('✓ Connected to WebSocket server\n');

      // Authenticate
      console.log('🔐 Authenticating...');
      ws.send(JSON.stringify({
        type: 'auth',
        token: token
      }));

      // Start stream
      setTimeout(() => {
        console.log('📊 Starting ECG stream...');
        ws.send(JSON.stringify({
          type: 'start',
          samplingRate: SAMPLING_RATE
        }));

        // Stream data points
        let pointIndex = 0;
        const totalPoints = STREAM_DURATION * SAMPLING_RATE;
        const intervalMs = 1000 / SAMPLING_RATE; // Time between samples

        const streamInterval = setInterval(() => {
          if (pointIndex >= totalPoints) {
            clearInterval(streamInterval);
            
            // End stream
            console.log('\n📤 Ending stream...');
            ws.send(JSON.stringify({ type: 'end' }));
            
            setTimeout(() => {
              ws.close();
            }, 1000);
            return;
          }

          const dataPoint = generateECGPoint(pointIndex, SAMPLING_RATE);
          ws.send(JSON.stringify({
            type: 'data',
            dataPoint: dataPoint
          }));

          pointIndex++;

          // Progress indicator
          if (pointIndex % (SAMPLING_RATE * 5) === 0) {
            const seconds = pointIndex / SAMPLING_RATE;
            console.log(`  ⏱️  ${seconds}s / ${STREAM_DURATION}s streamed...`);
          }
        }, intervalMs);
      }, 500);
    });

    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      
      if (message.type === 'start' && message.sessionId) {
        console.log(`✓ Stream started (Session: ${message.sessionId})\n`);
      } else if (message.type === 'data' && message.result) {
        console.log('\n📊 Real-time Analysis Result:');
        console.log('─────────────────────────────────────────');
        console.log(`Classification:  ${message.result.classification}`);
        console.log(`Confidence:      ${(message.result.confidence * 100).toFixed(1)}%`);
        console.log(`Heart Rate:      ${message.result.features.heartRate.toFixed(1)} bpm`);
        console.log('─────────────────────────────────────────\n');
      } else if (message.type === 'end' && message.result) {
        console.log('\n✓ Stream ended\n');
        console.log('📋 Final Analysis Results:');
        console.log('═════════════════════════════════════════');
        console.log(`Session ID:      ${message.sessionId}`);
        console.log(`Classification:  ${message.result.classification}`);
        console.log(`Confidence:      ${(message.result.confidence * 100).toFixed(1)}%`);
        console.log('\n📈 ECG Features:');
        console.log(`  Mean RR:       ${message.result.features.meanRR.toFixed(3)}s`);
        console.log(`  SDNN:          ${message.result.features.sdnn.toFixed(3)}s`);
        console.log(`  RMSSD:         ${message.result.features.rmssd.toFixed(3)}s`);
        console.log(`  Irregularity:  ${message.result.features.rrIrregularity.toFixed(3)}`);
        console.log(`  Heart Rate:    ${message.result.features.heartRate.toFixed(1)} bpm`);
        console.log('═════════════════════════════════════════');
        console.log('\n⚠️  RESEARCH ONLY - NOT FOR DIAGNOSTIC USE\n');
      } else if (message.type === 'error') {
        console.error('✗ Error:', message.error);
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error.message);
    });

    ws.on('close', () => {
      console.log('Connection closed');
    });

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

streamECG();


