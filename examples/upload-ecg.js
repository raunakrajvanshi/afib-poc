/**
 * Example: Upload ECG data via REST API
 * 
 * Usage: node examples/upload-ecg.js
 */

const http = require('http');

// Configuration
const API_HOST = 'localhost';
const API_PORT = 3000;

// Step 1: Get authentication token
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

// Step 2: Generate synthetic ECG data
function generateSyntheticECG(durationSeconds = 30, samplingRate = 250) {
  const dataPoints = [];
  const totalPoints = durationSeconds * samplingRate;

  for (let i = 0; i < totalPoints; i++) {
    const time = i / samplingRate;
    
    // Simulate ECG with some irregularity for AFib detection
    const heartRate = 75 + Math.random() * 20 - 10; // 65-85 bpm with variation
    const rrInterval = 60 / heartRate;
    
    // Simple sine wave approximation with noise
    const value = Math.sin(time * 2 * Math.PI / rrInterval) + 
                  Math.random() * 0.2 - 0.1;

    dataPoints.push({
      timestamp: i * 4, // 4ms between samples at 250 Hz
      value: parseFloat(value.toFixed(3))
    });
  }

  return {
    samplingRate,
    dataPoints,
    metadata: {
      source: 'Synthetic ECG Generator',
      recordingDate: new Date().toISOString(),
      notes: 'Example synthetic ECG data for testing'
    }
  };
}

// Step 3: Upload ECG data
function uploadECG(token, ecgData) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(ecgData);

    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: '/api/ecg/upload',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        const response = JSON.parse(body);
        resolve(response);
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

// Main execution
async function main() {
  try {
    console.log('🔐 Step 1: Getting authentication token...');
    const token = await getAuthToken();
    console.log('✓ Token received');

    console.log('\n📊 Step 2: Generating synthetic ECG data...');
    const ecgData = generateSyntheticECG(30, 250);
    console.log(`✓ Generated ${ecgData.dataPoints.length} data points (${ecgData.dataPoints.length / ecgData.samplingRate}s)`);

    console.log('\n📤 Step 3: Uploading ECG data...');
    const result = await uploadECG(token, ecgData);

    if (result.success) {
      console.log('✓ Upload successful!\n');
      console.log('📋 Analysis Results:');
      console.log('─────────────────────────────────────────');
      console.log(`Session ID:      ${result.data.sessionId}`);
      console.log(`Classification:  ${result.data.classification}`);
      console.log(`Confidence:      ${(result.data.confidence * 100).toFixed(1)}%`);
      console.log('\n📈 ECG Features:');
      console.log(`  Mean RR:       ${result.data.features.meanRR.toFixed(3)}s`);
      console.log(`  SDNN:          ${result.data.features.sdnn.toFixed(3)}s`);
      console.log(`  RMSSD:         ${result.data.features.rmssd.toFixed(3)}s`);
      console.log(`  Irregularity:  ${result.data.features.rrIrregularity.toFixed(3)}`);
      console.log(`  Heart Rate:    ${result.data.features.heartRate.toFixed(1)} bpm`);
      console.log('─────────────────────────────────────────');
      console.log('\n⚠️  RESEARCH ONLY - NOT FOR DIAGNOSTIC USE');
    } else {
      console.error('✗ Upload failed:', result.error);
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();



