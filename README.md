# ECG-Based Atrial Fibrillation Detection – HIPAA-Aligned Proof of Concept

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)

> ⚠️ **RESEARCH USE ONLY - NOT FOR DIAGNOSTIC USE**
>
> This system is a proof-of-concept for research purposes only. It is NOT intended for clinical diagnosis, medical decision-making, or patient care. Always consult qualified healthcare professionals for medical advice.

## Overview

A **HIPAA-aligned research proof-of-concept** system for detecting **Atrial Fibrillation (AFib)** from de-identified ECG datasets. Built with Node.js/TypeScript, this platform demonstrates secure ingestion, processing, and AI-assisted anomaly detection of ECG signals suitable for integration into privacy-first healthcare SaaS platforms.

### Key Features

- ✅ **HIPAA-Compliant Architecture** - Encryption, audit logging, access control
- ✅ **ECG Signal Processing** - Noise filtering, R-peak detection, RR interval extraction
- ✅ **AFib Detection** - Rule-based + lightweight ML classification
- ✅ **Real-Time Streaming** - WebSocket support for live ECG feeds
- ✅ **REST API** - Upload, analyze, and retrieve results
- ✅ **Comprehensive Audit Logs** - Track all system events
- ✅ **Docker Support** - Containerized deployment
- ✅ **Unit Tests** - 70%+ code coverage

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Applications                      │
│              (Research Tools, Data Analysis)                 │
└──────────────────┬──────────────────┬───────────────────────┘
                   │                  │
         REST API  │                  │  WebSocket
         (HTTPS)   │                  │  (WSS)
                   │                  │
┌──────────────────▼──────────────────▼───────────────────────┐
│                   Express HTTP Server                        │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Security Layer (JWT Auth, Rate Limiting, Helmet)     │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  API Routes                                            │ │
│  │  • /api/ecg/upload    • /api/ecg/analyze             │ │
│  │  • /api/results/:id   • /api/audit/logs              │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────┬──────────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────────┐
│                  Core Services Layer                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   Ingestion  │  │  Processing  │  │  Detection   │     │
│  │   Service    │─▶│   Service    │─▶│   Service    │     │
│  │              │  │              │  │              │     │
│  │ • Validation │  │ • Filtering  │  │ • Rule-based │     │
│  │ • PHI Check  │  │ • R-peaks    │  │ • ML Logic   │     │
│  │ • Encryption │  │ • RR Extract │  │ • Confidence │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└──────────────────┬──────────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────────┐
│              Security & Compliance Layer                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │ Encryption   │  │ Audit Logger │  │  Validator   │     │
│  │ (AES-256)    │  │ (Winston)    │  │  (Joi)       │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
```

## Technology Stack

- **Runtime**: Node.js 20.x
- **Language**: TypeScript 5.x
- **Framework**: Express.js
- **WebSocket**: ws library
- **Security**: JWT, bcrypt, helmet, crypto-js
- **Validation**: Joi
- **Logging**: Winston
- **Testing**: Jest
- **Containerization**: Docker

## Installation

### Prerequisites

- Node.js 20.x or higher
- npm or yarn
- Docker (optional)

### Local Setup

1. **Clone the repository**

```bash
git clone <repository-url>
cd afib-gen
```

2. **Install dependencies**

```bash
npm install
```

3. **Configure environment**

```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Build the application**

```bash
npm run build
```

5. **Run tests**

```bash
npm test
```

6. **Start the server**

```bash
# Development mode with hot reload
npm run dev

# Production mode
npm start
```

### Docker Setup

```bash
# Build and run with Docker Compose
docker-compose up -d

# Or build manually
docker build -t afib-detection-poc .
docker run -p 3000:3000 -p 3001:3001 afib-detection-poc
```

## API Documentation

### Authentication

All API endpoints (except `/health` and `/api/auth/token`) require JWT authentication.

**Get Authentication Token** (Demo Only)

```bash
POST /api/auth/token
Content-Type: application/json

{
  "userId": "researcher-001",
  "role": "researcher"
}

Response:
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### ECG Endpoints

#### Upload and Analyze ECG

```bash
POST /api/ecg/upload
Authorization: Bearer <token>
Content-Type: application/json

{
  "samplingRate": 250,
  "dataPoints": [
    { "timestamp": 0, "value": 1.0 },
    { "timestamp": 4, "value": 1.5 },
    ...
  ],
  "metadata": {
    "source": "PhysioNet MIT-BIH AF Database",
    "recordingDate": "2024-01-01T00:00:00Z",
    "notes": "Research sample"
  }
}

Response:
{
  "success": true,
  "data": {
    "sessionId": "uuid",
    "classification": "AFIB_LIKELY",
    "confidence": 0.87,
    "features": {
      "meanRR": 0.82,
      "sdnn": 0.12,
      "rmssd": 0.15,
      "rrIrregularity": 0.25,
      "heartRate": 73.17
    },
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

#### Get Analysis Results

```bash
GET /api/results/:sessionId
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": {
    "sessionId": "uuid",
    "classification": "NORMAL_RHYTHM",
    "confidence": 0.92,
    "features": { ... },
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

### Audit Endpoints

#### Get Audit Logs

```bash
GET /api/audit/logs?limit=100
Authorization: Bearer <token>

Response:
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "timestamp": "2024-01-01T00:00:00.000Z",
      "eventType": "ECG_UPLOAD",
      "userId": "researcher-001",
      "sessionId": "uuid",
      "action": "ECG data uploaded",
      "result": "success"
    }
  ]
}
```

### WebSocket Streaming

Connect to `ws://localhost:3001` for real-time ECG streaming.

**Message Format:**

```javascript
// Client -> Server: Authenticate
{
  "type": "auth",
  "token": "your-jwt-token"
}

// Client -> Server: Start stream
{
  "type": "start",
  "samplingRate": 250
}

// Client -> Server: Send data point
{
  "type": "data",
  "dataPoint": {
    "timestamp": 1234567890,
    "value": 1.5
  }
}

// Server -> Client: Analysis result
{
  "type": "data",
  "sessionId": "uuid",
  "result": {
    "classification": "AFIB_LIKELY",
    "confidence": 0.85,
    ...
  }
}

// Client -> Server: End stream
{
  "type": "end"
}
```

## HIPAA Compliance Considerations

### Data Privacy

✅ **De-identified Data Only** - System only accepts de-identified ECG datasets
✅ **PHI Validation** - Automatic rejection of data containing PHI fields
✅ **Encryption at Rest** - AES-256 encryption for stored data
✅ **Encryption in Transit** - HTTPS/WSS for all communications

### Access Control

✅ **JWT Authentication** - Token-based authentication
✅ **Role-Based Access** - Researcher and System roles
✅ **Rate Limiting** - Protection against abuse

### Audit & Accountability

✅ **Comprehensive Logging** - All events logged with timestamps
✅ **User Attribution** - Actions tied to user IDs
✅ **No PHI in Logs** - ECG waveforms never logged
✅ **Audit Trail Access** - Logs retrievable via API

### Security Best Practices

✅ **Helmet.js** - HTTP security headers
✅ **CORS** - Cross-origin resource sharing controls
✅ **Input Validation** - Joi schema validation
✅ **Error Handling** - Safe error messages (no stack traces in production)

## Signal Processing Pipeline

### 1. Baseline Wander Removal
- Moving average filter to remove low-frequency drift
- Window size: 200 samples (0.8s at 250 Hz)

### 2. Low-Pass Filtering
- Exponential smoothing to reduce high-frequency noise
- Alpha parameter: 0.3

### 3. R-Peak Detection
- Adaptive threshold based on signal statistics
- Minimum peak distance: 300ms (prevents double detection)

### 4. RR Interval Extraction
- Calculate time between consecutive R-peaks
- Convert to seconds for analysis

### 5. Feature Calculation
- **Mean RR**: Average RR interval
- **SDNN**: Standard deviation of RR intervals
- **RMSSD**: Root mean square of successive differences
- **Heart Rate**: 60 / mean RR
- **RR Irregularity**: Coefficient of variation of differences

## AFib Detection Algorithm

### Classification Logic

The system uses a **rule-based scoring approach**:

**AFib Indicators:**
- High RR irregularity (> threshold)
- High RMSSD (> 80ms)
- Pattern of consecutive irregular intervals (≥ 5)
- Normal heart rate range (50-150 bpm)

**Scoring:**
- Score ≥ 5: `AFIB_LIKELY`
- Score ≤ 2: `NORMAL_RHYTHM`
- Score 3-4: `INCONCLUSIVE`

**Confidence Calculation:**
- Based on data quality (number of RR intervals)
- Feature strength (irregularity magnitude)
- Clamped to [0, 1]

### Limitations

⚠️ This is a **research prototype** with limitations:
- Simplified algorithm (not FDA-approved)
- No P-wave analysis (proxy only)
- Limited to rhythm irregularity detection
- Requires clean ECG signals
- Not validated against clinical standards

## Testing

### Run Unit Tests

```bash
npm test
```

### Run Tests with Coverage

```bash
npm test -- --coverage
```

### Test Files

- `src/processing/__tests__/signal-processor.test.ts`
- `src/processing/__tests__/afib-detector.test.ts`
- `src/security/__tests__/validator.test.ts`

## Example Usage

See `examples/` directory for:
- `upload-ecg.js` - Upload ECG data via REST API
- `stream-ecg.js` - Stream ECG data via WebSocket
- `sample-data.json` - Sample ECG dataset

## Project Structure

```
afib-gen/
├── src/
│   ├── config/              # Configuration management
│   ├── types/               # TypeScript type definitions
│   ├── security/            # Auth, encryption, validation
│   ├── audit/               # Audit logging
│   ├── processing/          # Signal processing & AFib detection
│   ├── services/            # Business logic services
│   ├── middleware/          # Express middleware
│   ├── routes/              # API routes
│   ├── websocket/           # WebSocket server
│   ├── app.ts               # Express app setup
│   └── server.ts            # Main entry point
├── examples/                # Usage examples
├── logs/                    # Audit logs (generated)
├── Dockerfile               # Docker configuration
├── docker-compose.yml       # Docker Compose setup
├── package.json             # Dependencies
├── tsconfig.json            # TypeScript config
└── README.md                # This file
```

## Contributing

This is a research proof-of-concept. Contributions should maintain:
- HIPAA compliance considerations
- No PHI handling
- Research-only disclaimer
- Comprehensive testing
- Clear documentation

## License

MIT License - See LICENSE file for details

## Disclaimer

**IMPORTANT: RESEARCH USE ONLY**

This software is provided for research and educational purposes only. It is NOT:
- A medical device
- Intended for diagnostic use
- Validated for clinical use
- FDA-approved or cleared
- Suitable for patient care decisions

The developers and contributors assume NO LIABILITY for any use of this software in clinical or diagnostic settings. Always consult qualified healthcare professionals for medical advice and diagnosis.

## References

- [PhysioNet MIT-BIH AF Database](https://physionet.org/content/afdb/)
- [HIPAA Privacy Rule](https://www.hhs.gov/hipaa/for-professionals/privacy/index.html)
- [Heart Rate Variability Standards](https://www.ahajournals.org/doi/10.1161/01.CIR.93.5.1043)

## Support

For questions or issues, please open an issue on the repository.

---

**Built with ❤️ for healthcare research**



