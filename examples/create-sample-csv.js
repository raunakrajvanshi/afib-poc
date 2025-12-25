/**
 * Create Sample CSV ECG File
 * 
 * Generates a sample CSV file in the correct format for upload
 * 
 * Usage: node examples/create-sample-csv.js [output-file] [duration-seconds]
 * 
 * Example:
 *   node examples/create-sample-csv.js sample_ecg.csv 30
 */

const fs = require('fs');

function generateSampleCSV(durationSeconds = 30, samplingRate = 250, outputFile = 'sample_ecg.csv') {
  console.log(`📊 Generating sample CSV ECG file...`);
  console.log(`   Duration: ${durationSeconds}s`);
  console.log(`   Sampling Rate: ${samplingRate} Hz`);
  console.log(`   Output: ${outputFile}\n`);

  const totalPoints = durationSeconds * samplingRate;
  const intervalMs = 1000 / samplingRate;
  
  // Generate CSV content
  let csvContent = 'timestamp,value\n';
  
  // Generate realistic ECG with proper P-QRS-T complexes
  const baseHeartRate = 75;
  const baseRRInterval = 60 / baseHeartRate;
  let nextBeatTime = 0;
  
  for (let i = 0; i < totalPoints; i++) {
    const time = i / samplingRate;
    let value = 0;
    
    // Small natural variation in RR interval
    const rrVariation = 1 + (Math.random() - 0.5) * 0.04;
    const currentRR = baseRRInterval * rrVariation;
    
    if (time >= nextBeatTime) {
      nextBeatTime = time + currentRR;
    }
    
    const timeSinceBeat = time - (nextBeatTime - currentRR);
    const phase = timeSinceBeat / currentRR;
    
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
    
    const timestamp = i * intervalMs;
    csvContent += `${timestamp},${value.toFixed(3)}\n`;
  }

  // Write to file
  fs.writeFileSync(outputFile, csvContent);

  console.log(`✅ CSV file created successfully!`);
  console.log(`   Data points: ${totalPoints}`);
  console.log(`   File size: ${(fs.statSync(outputFile).size / 1024).toFixed(2)} KB`);
  console.log(`   Ready to upload!\n`);
  
  console.log(`📤 Upload instructions:`);
  console.log(`   1. Open http://localhost:5173`);
  console.log(`   2. Click "📤 Upload ECG Data"`);
  console.log(`   3. Select: ${outputFile}`);
  console.log(`   4. Click "Upload & Analyze"\n`);
}

// Main execution
const args = process.argv.slice(2);
const outputFile = args[0] || 'sample_ecg.csv';
const duration = args[1] ? parseInt(args[1], 10) : 30;

if (duration < 10) {
  console.error('⚠️  Warning: Duration should be at least 10 seconds for best results');
}

generateSampleCSV(duration, 250, outputFile);

