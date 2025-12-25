/**
 * WFDB Converter Service
 * Handles conversion of PhysioNet WFDB files to our JSON format
 * Uses a simplified approach that reads WFDB header and binary data
 */

import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface WFDBConversionOptions {
  recordName: string;
  signalNumber?: number;
  dataDir?: string;
  startTime?: number; // seconds
  duration?: number; // seconds
}

export class WFDBConverter {
  /**
   * Convert WFDB record using Python script
   */
  static async convertWithPython(
    recordName: string,
    signalNumber: number = 0,
    dataDir: string = './temp_wfdb',
    startTime?: number,
    duration: number = 60  // Default 60 seconds to prevent memory issues
  ): Promise<any> {
    const scriptPath = path.join(__dirname, '../../examples/convert-physionet-wfdb.py');
    
    if (!fs.existsSync(scriptPath)) {
      throw new Error('WFDB converter script not found. Please ensure convert-physionet-wfdb.py exists.');
    }

    // Check if files exist
    const datFile = path.join(dataDir, `${recordName}.dat`);
    const heaFile = path.join(dataDir, `${recordName}.hea`);

    if (!fs.existsSync(datFile) || !fs.existsSync(heaFile)) {
      throw new Error(`WFDB files not found: ${datFile} or ${heaFile}`);
    }

    // Generate output filename
    const outputFile = path.join(dataDir, `${recordName}_${Date.now()}.json`);

    // Build command - limit to 60 seconds by default to prevent memory issues
    // Limit duration to max 300 seconds (5 minutes)
    const maxDuration = Math.min(duration || 60, 300);
    let command = `python3 "${scriptPath}" "${recordName}" "${outputFile}" ${signalNumber} "${dataDir}" ${maxDuration}`;

    try {
      const { stdout, stderr } = await execAsync(command, {
        timeout: 120000, // 120 second timeout for large files
        maxBuffer: 100 * 1024 * 1024 // 100MB buffer for JSON output
      });

      // Filter out info messages from stderr
      if (stderr && !stderr.includes('Warning') && !stderr.includes('INFO') && 
          !stderr.includes('📊') && !stderr.includes('✅') && !stderr.includes('📈')) {
        console.warn('Conversion warnings:', stderr);
      }

      // Extract JSON from stdout (between markers) or read from file
      let convertedData: any;
      
      // Check if stdout contains JSON output markers
      const jsonStart = stdout.indexOf('---JSON_OUTPUT_START---');
      const jsonEnd = stdout.indexOf('---JSON_OUTPUT_END---');
      
      if (jsonStart !== -1 && jsonEnd !== -1) {
        // Extract JSON from stdout
        const jsonStr = stdout.substring(jsonStart + 22, jsonEnd).trim();
        try {
          convertedData = JSON.parse(jsonStr);
        } catch (parseError) {
          // If parsing fails, try reading from file
          if (fs.existsSync(outputFile)) {
            convertedData = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
          } else {
            throw new Error(`Failed to parse JSON output: ${parseError}`);
          }
        }
      } else if (fs.existsSync(outputFile)) {
        // Read from file if no stdout markers
        convertedData = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
      } else {
        throw new Error('Conversion failed - no output received. Check Python script output.');
      }

      // Clean up
      try {
        if (fs.existsSync(outputFile)) {
          fs.unlinkSync(outputFile);
        }
      } catch (e) {
        // Ignore cleanup errors
      }

      return convertedData;
    } catch (error: any) {
      throw new Error(`WFDB conversion failed: ${error.message}`);
    }
  }

  /**
   * Check if Python and wfdb package are available
   */
  static async checkDependencies(): Promise<{ python: boolean; wfdb: boolean }> {
    try {
      await execAsync('python3 --version');
      const python = true;
      
      try {
        await execAsync('python3 -c "import wfdb"');
        return { python: true, wfdb: true };
      } catch {
        return { python: true, wfdb: false };
      }
    } catch {
      return { python: false, wfdb: false };
    }
  }
}

