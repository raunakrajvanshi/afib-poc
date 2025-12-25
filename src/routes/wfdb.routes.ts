/**
 * WFDB conversion routes
 * Converts PhysioNet WFDB format to our JSON format
 */

import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { auditLogger } from '../audit/logger';
import { APIResponse } from '../types';
import * as fs from 'fs';
import * as path from 'path';
import multer from 'multer';
import { WFDBConverter } from '../services/wfdb-converter';

const router = Router();

// Configure multer for file uploads
const upload = multer({ 
  dest: 'temp_wfdb/',
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

const uploadFields = upload.fields([
  { name: 'datFile', maxCount: 1 },
  { name: 'heaFile', maxCount: 1 }
]);

/**
 * POST /api/wfdb/convert
 * Convert WFDB files (.dat/.hea) to JSON format
 */
router.post('/convert', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { recordName, signalNumber = 0, dataDir = './temp_wfdb' } = req.body;

    if (!recordName) {
      throw new Error('Record name is required');
    }

    auditLogger.logAPIRequest('POST', '/api/wfdb/convert', userId, req.ip);

    // Check if Python script exists
    const scriptPath = path.join(__dirname, '../../examples/convert-physionet-wfdb.py');
    if (!fs.existsSync(scriptPath)) {
      throw new Error('WFDB converter script not found');
    }

    // Check if WFDB files exist
    const datFile = path.join(dataDir, `${recordName}.dat`);
    const heaFile = path.join(dataDir, `${recordName}.hea`);

    if (!fs.existsSync(datFile) || !fs.existsSync(heaFile)) {
      throw new Error(`WFDB files not found for record ${recordName}. Make sure ${recordName}.dat and ${recordName}.hea exist in ${dataDir}`);
    }

    // Convert using WFDBConverter service
    const convertedData = await WFDBConverter.convertWithPython(
      recordName,
      signalNumber,
      dataDir
    );

    const response: APIResponse = {
      success: true,
      data: convertedData,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    auditLogger.logError(error instanceof Error ? error : new Error(errorMessage), {
      userId: req.user?.userId,
      path: req.path
    });

    const response: APIResponse = {
      success: false,
      error: {
        code: 'WFDB_CONVERSION_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(400).json(response);
  }
});

/**
 * POST /api/wfdb/convert-files
 * Upload WFDB files (.dat/.hea) and convert them
 */
router.post('/convert-files', authenticate, uploadFields, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    
    auditLogger.logAPIRequest('POST', '/api/wfdb/convert-files', userId, req.ip);

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const { recordName, signalNumber = '0', duration = '60' } = req.body;

    if (!files || !files.datFile || !files.heaFile) {
      throw new Error('Both .dat and .hea files are required');
    }

    if (!recordName) {
      throw new Error('Record name is required');
    }

    const datFile = files.datFile[0];
    const heaFile = files.heaFile[0];
    const sigNum = parseInt(signalNumber);

    // Move files to temp directory with correct names
    const tempDir = 'temp_wfdb';

    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const datPath = path.join(tempDir, `${recordName}.dat`);
    const heaPath = path.join(tempDir, `${recordName}.hea`);

    fs.renameSync(datFile.path, datPath);
    fs.renameSync(heaFile.path, heaPath);

    // Convert using Python script (limit to 60 seconds by default)
    const maxDuration = Math.min(parseInt(duration) || 60, 300); // Max 5 minutes
    const convertedData = await WFDBConverter.convertWithPython(
      recordName,
      sigNum,
      tempDir,
      undefined,
      maxDuration
    );

    // Clean up temp files
    try {
      fs.unlinkSync(datPath);
      fs.unlinkSync(heaPath);
    } catch (e) {
      // Ignore cleanup errors
    }

    const response: APIResponse = {
      success: true,
      data: convertedData,
      timestamp: new Date().toISOString()
    };

    res.status(200).json(response);
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    auditLogger.logError(error instanceof Error ? error : new Error(errorMessage), {
      userId: req.user?.userId,
      path: req.path
    });

    const response: APIResponse = {
      success: false,
      error: {
        code: 'WFDB_CONVERSION_ERROR',
        message: errorMessage
      },
      timestamp: new Date().toISOString()
    };

    res.status(400).json(response);
  }
});

export default router;

