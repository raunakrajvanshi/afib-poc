#!/usr/bin/env python3
"""
Convert PhysioNet WFDB format to AFib Detection JSON format

This script converts MIT-BIH AF Database files (.dat/.hea) to our JSON format.

Requirements:
    pip install wfdb

Usage:
    python convert-physionet-wfdb.py <record-name> [output-file] [signal-number]

Example:
    python convert-physionet-wfdb.py 04015 converted_04015.json 0
    python convert-physionet-wfdb.py 04015 converted_04015.json 1
"""

import sys
import json
import os
from datetime import datetime

try:
    import wfdb
except ImportError:
    print("ERROR: wfdb package not installed.")
    print("Install it with: pip install wfdb")
    sys.exit(1)


def convert_wfdb_to_json(record_name, output_file=None, signal_number=0, data_dir='.', max_duration=60):
    """
    Convert WFDB record to AFib Detection JSON format
    
    Args:
        record_name: Name of the WFDB record (e.g., '04015')
        output_file: Output JSON file path (optional)
        signal_number: Which signal to extract (0 or 1, default 0)
        data_dir: Directory containing WFDB files
        max_duration: Maximum duration in seconds to extract (default 60, max 300)
    """
    print(f"📊 Converting PhysioNet WFDB record: {record_name}")
    print(f"   Data directory: {data_dir}")
    print(f"   Signal number: {signal_number}")
    print(f"   Max duration: {max_duration}s\n")
    
    try:
        # Read the WFDB record
        record_path = os.path.join(data_dir, record_name)
        record = wfdb.rdrecord(record_path)
        
        print(f"✅ Successfully read record:")
        print(f"   Record name: {record.record_name}")
        print(f"   Number of signals: {len(record.sig_name)}")
        print(f"   Sampling frequency: {record.fs} Hz")
        print(f"   Signal length: {record.sig_len} samples")
        print(f"   Full duration: {record.sig_len / record.fs:.2f} seconds")
        print(f"   Signal names: {record.sig_name}\n")
        
        # Check signal number
        if signal_number >= len(record.sig_name):
            print(f"❌ Error: Signal number {signal_number} not available.")
            print(f"   Available signals: {list(range(len(record.sig_name)))}")
            sys.exit(1)
        
        # Extract signal data - limit to max_duration seconds
        sampling_rate = int(record.fs)
        max_samples = int(max_duration * sampling_rate)
        actual_samples = min(record.sig_len, max_samples)
        
        # Extract only the first N seconds (or all if shorter)
        signal_data = record.p_signal[:actual_samples, signal_number]
        signal_name = record.sig_name[signal_number]
        
        print(f"📈 Extracting signal: {signal_name}")
        print(f"   Extracted samples: {len(signal_data)} (out of {record.sig_len} total)")
        print(f"   Extracted duration: {len(signal_data) / sampling_rate:.2f}s")
        print(f"   Sampling rate: {sampling_rate} Hz\n")
        
        if len(signal_data) < 2500:
            print(f"⚠️  Warning: Only {len(signal_data)} samples extracted. Minimum recommended: 2500 (10s)")
        
        # Convert to our format - use list comprehension for efficiency
        # Limit to reasonable size to prevent memory issues
        interval_ms = 1000 / sampling_rate
        max_data_points = 300 * sampling_rate  # Max 5 minutes (300 seconds)
        actual_data_points = min(len(signal_data), max_data_points)
        
        data_points = [
            {
                "timestamp": i * interval_ms,
                "value": float(value)
            }
            for i, value in enumerate(signal_data[:actual_data_points])
        ]
        
        if len(signal_data) > max_data_points:
            print(f"⚠️  Warning: Limited to {max_data_points} data points ({max_data_points / sampling_rate:.1f}s) to prevent memory issues")
        
        # Try to read annotations for metadata
        rhythm_info = None
        try:
            annotation = wfdb.rdann(record_path, 'atr')
            afib_count = sum(1 for ann in annotation.aux_note if ann and 'AFIB' in ann)
            total_annotations = len(annotation.aux_note) if annotation.aux_note else 0
            
            if total_annotations > 0:
                rhythm_info = {
                    "afib_annotations": afib_count,
                    "total_annotations": total_annotations,
                    "has_afib": afib_count > 0
                }
                print(f"📋 Rhythm annotations found:")
                print(f"   AFib episodes: {afib_count}")
                print(f"   Total annotations: {total_annotations}\n")
        except Exception as e:
            print(f"⚠️  Could not read rhythm annotations: {e}\n")
        
        # Create output structure
        extracted_duration = len(signal_data) / sampling_rate
        output = {
            "samplingRate": sampling_rate,
            "dataPoints": data_points,
            "metadata": {
                "source": f"MIT-BIH AF Database - Record {record_name}",
                "recordingDate": datetime.now().isoformat(),
                "notes": f"Signal: {signal_name}. Extracted {extracted_duration:.1f}s from {record.sig_len / sampling_rate / 3600:.1f}h recording. Original record: {record_name}",
                "originalRecord": record_name,
                "signalName": signal_name,
                "duration": extracted_duration,
                "fullRecordingDuration": record.sig_len / sampling_rate
            }
        }
        
        # Add rhythm info if available
        if rhythm_info:
            output["metadata"]["rhythmInfo"] = rhythm_info
        
        # Determine output filename
        if not output_file:
            output_file = f"{record_name}_signal{signal_number}.json"
        
        # Write output file (compact format to save space)
        with open(output_file, 'w') as f:
            json.dump(output, f, separators=(',', ':'))  # Compact format
        
        print(f"✅ Conversion complete!")
        print(f"   Output file: {output_file}")
        print(f"   Data points: {len(data_points)}")
        print(f"   Duration: {len(data_points) / sampling_rate:.2f}s")
        if os.path.exists(output_file):
            print(f"   File size: {os.path.getsize(output_file) / 1024 / 1024:.2f} MB\n")
        
        # Validation
        duration = len(data_points) / sampling_rate
        if duration < 10:
            print(f"⚠️  Warning: Duration ({duration:.2f}s) is less than recommended 10s")
        if len(data_points) < 2500:
            print(f"⚠️  Warning: Data points ({len(data_points)}) is less than recommended 2500")
        
        # Return the output data (not just filename) for API use
        return output
        
    except FileNotFoundError as e:
        print(f"❌ Error: File not found: {e}")
        print(f"   Make sure the WFDB files (.dat, .hea) are in: {data_dir}")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        print("\nExample usage:")
        print("  python convert-physionet-wfdb.py 04015")
        print("  python convert-physionet-wfdb.py 04015 output.json")
        print("  python convert-physionet-wfdb.py 04015 output.json 1")
        print("  python convert-physionet-wfdb.py 04015 output.json 1 . 60")
        sys.exit(1)
    
    record_name = sys.argv[1]
    output_file = sys.argv[2] if len(sys.argv) > 2 else None
    signal_number = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    data_dir = sys.argv[4] if len(sys.argv) > 4 else '.'
    max_duration = int(sys.argv[5]) if len(sys.argv) > 5 else 60  # Default 60 seconds
    
    # Limit max duration to prevent memory issues
    max_duration = min(max_duration, 300)  # Max 5 minutes
    
    result = convert_wfdb_to_json(record_name, output_file, signal_number, data_dir, max_duration)
    
    # Output JSON to stdout for API consumption
    print("\n---JSON_OUTPUT_START---")
    print(json.dumps(result))
    print("---JSON_OUTPUT_END---")


if __name__ == '__main__':
    main()

