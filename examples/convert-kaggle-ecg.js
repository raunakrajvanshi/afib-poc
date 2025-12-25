/**
 * Convert Kaggle ECG Dataset to AFib Detection Format
 * 
 * This script converts the Kaggle ECG dataset format to the format
 * required by the AFib Detection system.
 * 
 * Usage:
 *   node examples/convert-kaggle-ecg.js <input-file> <output-file> [sampling-rate]
 * 
 * Example:
 *   node examples/convert-kaggle-ecg.js kaggle_ecg.csv converted_ecg.json 250
 */

const fs = require('fs');
const path = require('path');

function convertKaggleECG(inputFile, outputFile, samplingRate = 250) {
  console.log(`📊 Converting Kaggle ECG dataset...`);
  console.log(`   Input: ${inputFile}`);
  console.log(`   Output: ${outputFile}`);
  console.log(`   Sampling Rate: ${samplingRate} Hz\n`);

  try {
    // Read the input file
    const fileContent = fs.readFileSync(inputFile, 'utf-8');
    const lines = fileContent.trim().split('\n');
    
    // Check if it's CSV format
    const isCSV = inputFile.endsWith('.csv');
    
    let ecgData;
    
    if (isCSV) {
      // Parse CSV format
      // Expected format: Each row is a sample, columns are time points
      // Or: First column is label, rest are ECG values
      
      const header = lines[0].split(',');
      const isLabeled = header[0].toLowerCase().includes('label') || 
                       header[0].toLowerCase().includes('class') ||
                       header[0].toLowerCase().includes('target');
      
      if (isLabeled) {
        // Format: label,value1,value2,value3,...
        console.log('   Detected labeled CSV format');
        const dataRows = lines.slice(1).map(line => {
          const values = line.split(',').map(v => parseFloat(v.trim()));
          return values.slice(1); // Skip label column
        });
        
        // Use first row as sample
        ecgData = dataRows[0] || dataRows[Math.floor(dataRows.length / 2)];
      } else {
        // Format: value1,value2,value3,... (no header or header is just column names)
        console.log('   Detected unlabeled CSV format');
        const dataRows = lines.map(line => {
          return line.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
        });
        
        // Use first row as sample
        ecgData = dataRows[0] || dataRows[Math.floor(dataRows.length / 2)];
      }
    } else {
      // Try JSON format
      console.log('   Detected JSON format');
      const jsonData = JSON.parse(fileContent);
      
      // Handle different JSON structures
      if (Array.isArray(jsonData)) {
        // Array of values
        ecgData = jsonData;
      } else if (jsonData.data || jsonData.values || jsonData.ecg) {
        // Nested structure
        ecgData = jsonData.data || jsonData.values || jsonData.ecg;
      } else if (jsonData.dataPoints) {
        // Already in our format
        console.log('   Already in AFib Detection format!');
        fs.writeFileSync(outputFile, JSON.stringify(jsonData, null, 2));
        console.log('✅ Conversion complete (already in correct format)');
        return;
      } else {
        throw new Error('Unknown JSON format');
      }
    }
    
    if (!Array.isArray(ecgData) || ecgData.length === 0) {
      throw new Error('No valid ECG data found');
    }
    
    // Convert to our format
    const intervalMs = 1000 / samplingRate; // Time between samples in milliseconds
    const dataPoints = ecgData.map((value, index) => ({
      timestamp: index * intervalMs,
      value: parseFloat(value) || 0
    }));
    
    const output = {
      samplingRate: samplingRate,
      dataPoints: dataPoints,
      metadata: {
        source: `Kaggle ECG Dataset - ${path.basename(inputFile)}`,
        recordingDate: new Date().toISOString(),
        notes: `Converted from Kaggle format. Original data points: ${ecgData.length}`
      }
    };
    
    // Write output file
    fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
    
    console.log(`✅ Conversion complete!`);
    console.log(`   Data points: ${dataPoints.length}`);
    console.log(`   Duration: ${(dataPoints.length / samplingRate).toFixed(2)}s`);
    console.log(`   Output saved to: ${outputFile}\n`);
    
    // Validate the output
    const validation = validateOutput(output);
    if (validation.valid) {
      console.log('✅ Output validation passed!');
    } else {
      console.log('⚠️  Validation warnings:');
      validation.errors?.forEach(err => console.log(`   - ${err.message}`));
    }
    
  } catch (error) {
    console.error('❌ Conversion failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

function validateOutput(data) {
  const errors = [];
  
  if (!data.samplingRate || data.samplingRate < 100 || data.samplingRate > 1000) {
    errors.push({ message: 'Sampling rate must be between 100 and 1000 Hz' });
  }
  
  if (!data.dataPoints || data.dataPoints.length === 0) {
    errors.push({ message: 'No data points found' });
  }
  
  if (data.dataPoints && data.dataPoints.length < 2500) {
    errors.push({ message: `Only ${data.dataPoints.length} data points. Minimum recommended: 2500 (10s at 250Hz)` });
  }
  
  const duration = data.dataPoints ? data.dataPoints.length / data.samplingRate : 0;
  if (duration < 10) {
    errors.push({ message: `Duration too short: ${duration.toFixed(2)}s. Minimum recommended: 10s` });
  }
  
  return {
    valid: errors.length === 0,
    errors: errors.length > 0 ? errors : undefined
  };
}

// Main execution
const args = process.argv.slice(2);

if (args.length < 2) {
  console.log(`
Usage: node convert-kaggle-ecg.js <input-file> <output-file> [sampling-rate]

Arguments:
  input-file      Path to Kaggle ECG CSV/JSON file
  output-file     Path to output JSON file
  sampling-rate   Sampling rate in Hz (default: 250)

Examples:
  node convert-kaggle-ecg.js kaggle_ecg.csv converted_ecg.json
  node convert-kaggle-ecg.js kaggle_ecg.csv converted_ecg.json 200
  node convert-kaggle-ecg.js data.csv output.json 360

Supported formats:
  - CSV: Comma-separated values (with or without labels)
  - JSON: Array of values or nested structure

Note: The Kaggle dataset is for MI detection, not AFib.
      This converter allows you to test the system with the data,
      but results may not be accurate for AFib detection.
  `);
  process.exit(1);
}

const inputFile = args[0];
const outputFile = args[1];
const samplingRate = args[2] ? parseInt(args[2], 10) : 250;

if (!fs.existsSync(inputFile)) {
  console.error(`❌ Error: Input file not found: ${inputFile}`);
  process.exit(1);
}

convertKaggleECG(inputFile, outputFile, samplingRate);


