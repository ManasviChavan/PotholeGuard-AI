import os
import json
import uuid
import shutil
from fastapi import FastAPI, Depends, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse
from sqlalchemy.orm import Session
from typing import List, Dict, Any

from .database import engine, get_db, Base
from .models import PotholeDetection
from .detector import detect_potholes

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="RoadGuard AI Backend", version="1.0.0")

# Setup CORS for frontend React requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify actual frontend URL e.g. http://localhost:5173
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup uploads storage directory
UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

@app.post("/api/detect")
async def upload_and_detect(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """
    Receives road image upload, runs YOLO model / fallback heuristic detection,
    stores result in SQLite database, and returns analysis response.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are permitted.")
        
    try:
        # Read file bytes
        file_bytes = await file.read()
        
        # Save unique file to disk
        file_ext = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        with open(file_path, "wb") as buffer:
            buffer.write(file_bytes)
            
        # Run detection pipeline
        analysis = detect_potholes(file_bytes, file.filename)
        
        # Save database entry
        db_detection = PotholeDetection(
            filename=file.filename,
            pothole_count=analysis["pothole_count"],
            avg_confidence=analysis["avg_confidence"],
            overall_severity=analysis["overall_severity"],
            repair_priority=analysis["repair_priority"],
            repair_method=analysis["repair_method"],
            image_path=f"/uploads/{unique_filename}",
            boxes_json=json.dumps(analysis["potholes"])
        )
        
        db.add(db_detection)
        db.commit()
        db.refresh(db_detection)
        
        return {
            "id": db_detection.id,
            "filename": db_detection.filename,
            "pothole_count": db_detection.pothole_count,
            "avg_confidence": db_detection.avg_confidence,
            "overall_severity": db_detection.overall_severity,
            "repair_priority": db_detection.repair_priority,
            "repair_method": db_detection.repair_method,
            "image_path": db_detection.image_path,
            "created_at": db_detection.created_at.isoformat(),
            "potholes": analysis["potholes"]
        }
        
    except Exception as e:
        # Cleanup files in case of errors
        if 'file_path' in locals() and os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(e)}")

@app.get("/api/history")
def get_history(db: Session = Depends(get_db)):
    """
    Fetch all previous pothole inspection reports from SQLite DB.
    """
    detections = db.query(PotholeDetection).order_by(PotholeDetection.created_at.desc()).all()
    history = []
    for d in detections:
        try:
            boxes = json.loads(d.boxes_json)
        except Exception:
            boxes = []
            
        history.append({
            "id": d.id,
            "filename": d.filename,
            "pothole_count": d.pothole_count,
            "avg_confidence": d.avg_confidence,
            "overall_severity": d.overall_severity,
            "repair_priority": d.repair_priority,
            "repair_method": d.repair_method,
            "image_path": d.image_path,
            "created_at": d.created_at.isoformat(),
            "potholes": boxes
        })
    return history

@app.get("/api/history/{detection_id}")
def get_detection_by_id(detection_id: int, db: Session = Depends(get_db)):
    """
    Fetch specific pothole inspection by SQLite ID.
    """
    d = db.query(PotholeDetection).filter(PotholeDetection.id == detection_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Inspection report not found.")
        
    try:
        boxes = json.loads(d.boxes_json)
    except Exception:
        boxes = []
        
    return {
        "id": d.id,
        "filename": d.filename,
        "pothole_count": d.pothole_count,
        "avg_confidence": d.avg_confidence,
        "overall_severity": d.overall_severity,
        "repair_priority": d.repair_priority,
        "repair_method": d.repair_method,
        "image_path": d.image_path,
        "created_at": d.created_at.isoformat(),
        "potholes": boxes
    }

@app.put("/api/history/{detection_id}")
def update_detection_boxes(detection_id: int, payload: Dict[str, Any], db: Session = Depends(get_db)):
    """
    Updates the bounding boxes in the database (representing manual operator correction).
    Recalculates counts, severity, and repair prioritizations automatically.
    """
    d = db.query(PotholeDetection).filter(PotholeDetection.id == detection_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Inspection report not found.")
        
    new_boxes = payload.get("potholes", [])
    
    # Recalculate metrics
    count = len(new_boxes)
    if count == 0:
        avg_conf = 0.0
        overall = "Small"
        priority = "Low"
        method = "No repairs needed. Road is in safe condition."
    else:
        avg_conf = sum(b.get("confidence", 100) for b in new_boxes) / count
        
        severity_counts = {"Small": 0, "Medium": 0, "Large": 0}
        for b in new_boxes:
            sev = b.get("severity", "Medium")
            severity_counts[sev] = severity_counts.get(sev, 0) + 1
            
        if severity_counts.get("Large", 0) > 0:
            overall = "Large"
            priority = "High"
            method = "Full-depth excavation and asphalt subgrade replacement."
        elif severity_counts.get("Medium", 0) > 0:
            overall = "Medium"
            priority = "Medium"
            method = "Square saw-cut repair, tack coat base spraying, and vibratory compaction."
        else:
            overall = "Small"
            priority = "Low"
            method = "Cold-patch 'Throw and Roll' fill repair."
            
    # Save updates
    d.pothole_count = count
    d.avg_confidence = round(avg_conf, 1)
    d.overall_severity = overall
    d.repair_priority = priority
    d.repair_method = method
    d.boxes_json = json.dumps(new_boxes)
    
    db.commit()
    db.refresh(d)
    
    return {
        "id": d.id,
        "pothole_count": d.pothole_count,
        "avg_confidence": d.avg_confidence,
        "overall_severity": d.overall_severity,
        "repair_priority": d.repair_priority,
        "repair_method": d.repair_method,
        "potholes": new_boxes
    }

@app.delete("/api/history/{detection_id}")
def delete_detection(detection_id: int, db: Session = Depends(get_db)):
    """
    Remove inspection record from SQLite database and erase associated upload image from disk.
    """
    d = db.query(PotholeDetection).filter(PotholeDetection.id == detection_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Inspection report not found.")
        
    # Delete file from local folder
    if d.image_path:
        # Convert url /uploads/filename.jpg to relative disk path ./uploads/filename.jpg
        disk_path = d.image_path.lstrip('/')
        if os.path.exists(disk_path):
            try:
                os.remove(disk_path)
            except Exception as e:
                logger.error(f"Failed to delete disk image: {e}")
                
    db.delete(d)
    db.commit()
    return {"status": "success", "message": "Inspection report removed successfully."}

@app.get("/api/report/{detection_id}/html", response_class=HTMLResponse)
def get_html_printable_report(detection_id: int, db: Session = Depends(get_db)):
    """
    Returns an HTML page specifically formatted for download/print.
    """
    d = db.query(PotholeDetection).filter(PotholeDetection.id == detection_id).first()
    if not d:
        raise HTMLResponse(content="<h1>Report Not Found</h1>", status_code=404)
        
    try:
        boxes = json.loads(d.boxes_json)
    except Exception:
        boxes = []
        
    pothole_rows_html = "".join([
        f"<tr><td>Pothole #{idx+1}</td><td>{b['severity']}</td><td>{b['box_2d']}</td><td>{b['confidence']}%</td></tr>"
        for idx, b in enumerate(boxes)
    ])
    
    # Calculate costs simple formula
    costs = {"Small": 950, "Medium": 2650, "Large": 8600}
    total_cost = sum(costs.get(b.get("severity", "Medium"), 2650) for b in boxes)
    
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>RoadGuard AI Report - {d.filename}</title>
        <style>
            body {{ font-family: Arial, sans-serif; padding: 2.5rem; color: #1e293b; line-height: 1.5; }}
            .header {{ display: flex; justify-content: space-between; border-bottom: 2px solid #0284c7; padding-bottom: 1rem; margin-bottom: 2rem; }}
            h2 {{ color: #0284c7; margin: 0; }}
            table {{ width: 100%; border-collapse: collapse; margin-top: 1.5rem; }}
            th, td {{ border: 1px solid #cbd5e1; padding: 0.75rem; text-align: left; }}
            th {{ background-color: #f8fafc; font-weight: 600; }}
            .footer {{ border-top: 1px solid #e2e8f0; margin-top: 3rem; padding-top: 1rem; text-align: center; font-size: 0.8rem; color: #64748b; }}
            .badge {{ display: inline-block; padding: 0.25rem 0.5rem; border-radius: 4px; font-weight: bold; font-size: 0.8rem; }}
            .badge-High {{ background-color: #fee2e2; color: #991b1b; }}
            .badge-Medium {{ background-color: #fef3c7; color: #92400e; }}
            .badge-Low {{ background-color: #dcfce7; color: #166534; }}
        </style>
    </head>
    <body>
        <div class="header">
            <div>
                <h2>RoadGuard AI Pothole Inspection Report</h2>
                <p>Inspection ID: #{d.id} | Image: {d.filename}</p>
            </div>
            <div style="text-align: right;">
                <p><strong>Generated At:</strong> {d.created_at.strftime('%Y-%m-%d %H:%M')}</p>
                <p><span class="badge badge-{d.repair_priority}">Priority: {d.repair_priority}</span></p>
            </div>
        </div>
        
        <h3>1. Road Condition Summary</h3>
        <table>
            <tr><th>Metric</th><th>Reading</th></tr>
            <tr><td>Total Potholes Detected</td><td><strong>{d.pothole_count}</strong></td></tr>
            <tr><td>Average Detection Confidence</td><td>{d.avg_confidence}%</td></tr>
            <tr><td>Overall Damage Severity</td><td><strong>{d.overall_severity}</strong></td></tr>
            <tr><td>Est. Total Repair Cost</td><td><strong>₹{total_cost:,}</strong></td></tr>
        </table>
        
        <h3>2. Bounding Box Inventory Coords</h3>
        <table>
            <thead>
                <tr><th>Defect Ref</th><th>Severity</th><th>Normalized Coords [ymin, xmin, ymax, xmax]</th><th>Confidence</th></tr>
            </thead>
            <tbody>
                {pothole_rows_html if pothole_rows_html else "<tr><td colspan='4' style='text-align:center;'>No potholes recorded in database.</td></tr>"}
            </tbody>
        </table>
        
        <h3>3. Technical Repair Recommendations</h3>
        <p><strong>Primary Repair Method:</strong> {d.repair_method}</p>
        <p>Ensure standard compaction and aggregate filling checks are performed. Apply Tack Emulsion sealants to prevent moisture cracks.</p>
        
        <script>
            window.onload = function() {{ window.print(); }}
        </script>
        <div class="footer">
            <p>RoadGuard AI Database Systems. Certified inspection record. Costing is AI estimated.</p>
        </div>
    </body>
    </html>
    """
    return HTMLResponse(content=html_content)
