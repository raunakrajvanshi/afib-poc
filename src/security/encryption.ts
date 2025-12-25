/**
 * Encryption utilities for HIPAA compliance
 * AES-256 encryption for data at rest
 */

import CryptoJS from 'crypto-js';
import { config } from '../config';

export class EncryptionService {
  private readonly encryptionKey: string;

  constructor() {
    this.encryptionKey = config.encryptionKey;
  }

  /**
   * Encrypt sensitive data using AES-256
   */
  encrypt(data: string): string {
    try {
      const encrypted = CryptoJS.AES.encrypt(data, this.encryptionKey);
      return encrypted.toString();
    } catch (error) {
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt encrypted data
   */
  decrypt(encryptedData: string): string {
    try {
      const decrypted = CryptoJS.AES.decrypt(encryptedData, this.encryptionKey);
      return decrypted.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      throw new Error('Decryption failed');
    }
  }

  /**
   * Encrypt ECG data for storage
   */
  encryptECGData(data: any): string {
    const jsonString = JSON.stringify(data);
    return this.encrypt(jsonString);
  }

  /**
   * Decrypt ECG data from storage
   */
  decryptECGData<T>(encryptedData: string): T {
    const decrypted = this.decrypt(encryptedData);
    return JSON.parse(decrypted) as T;
  }

  /**
   * Hash sensitive identifiers (one-way)
   */
  hash(data: string): string {
    return CryptoJS.SHA256(data).toString();
  }
}

export const encryptionService = new EncryptionService();



