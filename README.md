# RoadGuard AI - Road Damage Detection & Repair Advisor

RoadGuard AI is a full-stack web application designed to automatically detect road potholes, draw bounding boxes around defects, estimate severity (Small, Medium, Large), compute material requirements, calculate budget costs, and compile printable PDF maintenance reports.

This project is built using:
- **Frontend**: React SPA (scaffolded with Vite, styled with custom premium CSS).
- **Backend**: FastAPI (Python web framework serving APIs and static uploads).
- **Database**: SQLite (SQLAlchemy ORM for storing inspection history and bounding boxes).
- **AI Model**: YOLOv8 framework (via `ultralytics` with deterministic visual heuristics fallback).

---

## Folder Structure

```
RoadGuard-AI/
├── backend/
│   ├── database.py      # SQLite connection & SQLAlchemy session
│   ├── models.py        # SQLAlchemy database model definition
│   ├── detector.py      # YOLOv8 loading & fallback heuristic engine
│   └── main.py          # FastAPI application & API routers
├── frontend/
│   ├── index.html       # Vite HTML entry point
│   ├── package.json     # Node.js dependencies (React, Lucide icons, Vite)
│   ├── vite.config.js   # Dev proxy configuration (routes /api to uvicorn)
│   └── src/
│       ├── main.jsx     # React loader bootstrap
│       ├── App.jsx      # Core React Dashboard view & PDF generator
│       └── index.css    # Custom premium glassmorphic stylesheet
├── requirements.txt     # Python backend dependencies
└── README.md            # Setup and usage instructions
```

---

## Setup & Running Locally

### Prerequisites
- Python 3.8+ installed on your computer.
- Node.js (with npm) installed on your computer.

### Step 1: Run the Backend FastAPI Server
1. Open your terminal in the workspace directory: `C:\Users\Manasvi\.gemini\antigravity\scratch\RoadGuard-AI\`
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the FastAPI server using Uvicorn:
   ```bash
   uvicorn backend.main:app --reload
   ```
   *The backend will boot up, create the SQLite tables in `./roadguard.db` automatically, and run on [http://127.0.0.1:8000](http://127.0.0.1:8000).*

### Step 2: Run the Frontend React Server
1. Open a second terminal window.
2. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
3. Install Node packages:
   ```bash
   npm install
   ```
4. Launch the Vite development server:
   ```bash
   npm run dev
   ```
   *The React application will launch on [http://localhost:5173](http://localhost:5173) and proxy backend requests automatically.*

---

## Core Features Walkthrough

### 🚀 Easy Upload
- Navigate to the **AI Detector** tab in the navigation bar.
- Drag and drop your road image directly into the dash, or click the dropzone to choose files from your local system.
- The image is securely uploaded to the FastAPI backend, saved in the `uploads/` directory, processed by the YOLO detector, and saved in SQLite.

### 🎯 Interactive Bounding Boxes
- The detected potholes are displayed on the image with color-coded boundaries (Green: Small, Yellow: Medium, Crimson: Large).
- **Edit on the Fly:** Switch the tool to **Select/Move** to drag and reposition bounding boxes, or grab the white handle points to resize the boxes.
- **Draw Boxes:** Select the **Draw Box** tool and click-and-drag across the image to manually annotate any missing potholes. 
- All adjustments are automatically synced back to the database in real-time.

### 📊 Repair Summary, Materials, and Cost Sheet
- **Severity Dashboard**: Shows an overall damage score, priority levels, and count progress indicators.
- **Repair Steps Tab**: Formulates localized engineering steps (e.g., aggregate gravel base layers, compaction courses, sealer emulsions) depending on severity.
- **Cost Sheet Tab**: Aggregates labor charges, asphalt bags, base aggregates, machinery rental, and tack coat materials into an automated invoice.

### 📄 Easy HTML-to-PDF Report Download
- Click the **Generate & Download PDF Report** button on any inspection.
- It loads a clean, printer-optimized invoice. Pressing `Ctrl + P` (or automatic print dialog on page load) allows saving the document directly as a PDF.
