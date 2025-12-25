# AFib Detection Frontend

React + Vite frontend for the ECG-based Atrial Fibrillation Detection system.

## Features

- 📤 **ECG Data Upload** - Upload JSON or CSV ECG files
- 📡 **Real-Time Streaming** - WebSocket-based live ECG streaming
- 📊 **Visual Results** - Charts and graphs for analysis results
- 🎨 **Modern UI** - Beautiful, responsive interface

## Quick Start

### Prerequisites

- Node.js 20.x or higher
- Backend server running on `http://localhost:3000`

### Installation

```bash
cd frontend
npm install
```

### Development

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Usage

### Upload ECG Data

1. Click on "📤 Upload ECG Data" tab
2. Choose a JSON or CSV file, or click "Generate Sample ECG Data"
3. Click "Upload & Analyze"
4. View results with charts and classification

### Real-Time Streaming

1. Click on "📡 Real-Time Streaming" tab
2. Click "Connect to Server"
3. Click "Start Streaming"
4. Watch live ECG signal and real-time analysis

## File Formats

### JSON Format

```json
{
  "samplingRate": 250,
  "dataPoints": [
    {"timestamp": 0, "value": 1.0},
    {"timestamp": 4, "value": 1.5}
  ],
  "metadata": {
    "source": "PhysioNet",
    "notes": "Sample data"
  }
}
```

### CSV Format

```csv
timestamp,value
0,1.0
4,1.5
8,1.2
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ECGUpload.tsx      # Upload component
│   │   ├── ResultsView.tsx    # Results display
│   │   └── StreamingView.tsx   # WebSocket streaming
│   ├── services/
│   │   └── api.ts             # API client
│   ├── types/
│   │   └── index.ts           # TypeScript types
│   ├── App.tsx                # Main app component
│   └── main.tsx              # Entry point
├── package.json
└── vite.config.ts
```

## Technologies

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Recharts** - Charting library
- **Axios** - HTTP client
- **WebSocket** - Real-time communication

## API Integration

The frontend connects to the backend API at `http://localhost:3000/api` and WebSocket at `ws://localhost:3001`.

Proxy configuration is set up in `vite.config.ts` for development.

## Troubleshooting

### Backend Not Running

Make sure the backend server is running on port 3000:
```bash
cd ..
npm run dev
```

### WebSocket Connection Failed

Check that the WebSocket server is running on port 3001.

### CORS Errors

The backend should have CORS enabled. Check `src/app.ts` in the backend.

## License

MIT License - Research Use Only


