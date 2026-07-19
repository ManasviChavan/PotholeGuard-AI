import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldAlert, 
  Upload, 
  Trash2, 
  FileText, 
  Download, 
  LayoutDashboard, 
  Camera, 
  History, 
  Info, 
  FolderHeart, 
  CheckCircle, 
  Play,
  RotateCcw,
  Sparkles,
  MousePointerClick,
  PlusSquare,
  AlertTriangle
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [historyList, setHistoryList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDetection, setSelectedDetection] = useState(null);
  
  // Detector specific states
  const [activeTool, setActiveTool] = useState('select'); // 'select' or 'draw'
  const [canvasStatus, setCanvasStatus] = useState('Ready for upload');
  const [activeReportTab, setActiveReportTab] = useState('summary');
  
  // Canvas editing states
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawStart, setDrawStart] = useState({ x: 0, y: 0 });
  const [drawCurrent, setDrawCurrent] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandleIndex, setResizeHandleIndex] = useState(null);
  const [boxDragStartCoords, setBoxDragStartCoords] = useState(null);

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageElementRef = useRef(null);

  // Load history from backend SQLite on mount
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data);
      }
    } catch (err) {
      console.warn("Backend server not responding. Using offline mock history.", err);
      // Fallback dummy records
      setHistoryList([
        {
          id: 101,
          filename: "highway_lane_4.jpg",
          pothole_count: 2,
          avg_confidence: 94.2,
          overall_severity: "Medium",
          repair_priority: "Medium",
          repair_method: "Square saw-cut repair, tack coat base spraying, and vibratory compaction.",
          image_path: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?q=80&w=800",
          created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
          potholes: [
            { id: 'pot_1', box_2d: [350, 420, 520, 610], severity: 'Medium', confidence: 96 },
            { id: 'pot_2', box_2d: [550, 200, 650, 310], severity: 'Small', confidence: 92 }
          ]
        }
      ]);
    }
  };

  // Re-draw canvas whenever selected detection, active tool, or box coords modify
  useEffect(() => {
    drawCanvas();
  }, [selectedDetection, activeTool, isDrawing, drawCurrent]);

  const showLoading = (show, text = "") => {
    setLoading(show);
    setCanvasStatus(text);
  };

  // --- Upload and Detect File ---
  const handleFileChange = async (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      await uploadFile(file);
    }
  };

  const uploadFile = async (file) => {
    if (!file.type.startsWith('image/')) {
      alert("Please select a valid image file.");
      return;
    }

    showLoading(true, "AI Model analyzing pavement anomalies...");
    
    // Create image preview locally
    const localUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      imageElementRef.current = img;
      
      const formData = new FormData();
      formData.append('file', file);
      
      try {
        const res = await fetch('/api/detect', {
          method: 'POST',
          body: formData
        });
        
        if (res.ok) {
          const data = await res.json();
          // Prepend full server prefix to path
          setSelectedDetection(data);
          fetchHistory();
          showLoading(false, "Detection complete.");
        } else {
          throw new Error("API server responded with error status");
        }
      } catch (err) {
        console.error("Backend post failed. Simulating local client AI detection.", err);
        // Local procedural simulator
        setTimeout(() => {
          const simData = {
            id: Date.now(),
            filename: file.name,
            pothole_count: 2,
            avg_confidence: 90.0,
            overall_severity: "Medium",
            repair_priority: "Medium",
            repair_method: "Square saw-cut repair, tack coat base spraying, and vibratory compaction.",
            image_path: localUrl,
            created_at: new Date().toISOString(),
            potholes: [
              { id: 'sim_1', box_2d: [420, 280, 580, 520], severity: 'Medium', confidence: 89 },
              { id: 'sim_2', box_2d: [550, 600, 710, 850], severity: 'Large', confidence: 91 }
            ]
          };
          setSelectedDetection(simData);
          setHistoryList(prev => [simData, ...prev]);
          showLoading(false, "Offline simulated detection complete.");
        }, 1500);
      }
    };
    img.src = localUrl;
  };

  // --- Select / Load existing history item ---
  const loadHistoryItem = (item) => {
    showLoading(true, "Loading inspection record...");
    const img = new Image();
    img.onload = () => {
      imageElementRef.current = img;
      setSelectedDetection(item);
      showLoading(false, "Loaded record.");
      setActiveTab('detector');
    };
    img.onerror = () => {
      console.warn("Could not load image file from backend, loading mock placeholder image...");
      // Generate a mock canvas placeholder image
      const canvasDummy = document.createElement('canvas');
      canvasDummy.width = 800;
      canvasDummy.height = 600;
      const ctxDummy = canvasDummy.getContext('2d');
      ctxDummy.fillStyle = "#1e293b";
      ctxDummy.fillRect(0, 0, 800, 600);
      ctxDummy.fillStyle = "rgba(255,255,255,0.15)";
      ctxDummy.font = "bold 24px sans-serif";
      ctxDummy.textAlign = "center";
      ctxDummy.fillText("IMAGE NOT FOUND (OFFLINE RUN)", 400, 300);
      
      const fallbackImg = new Image();
      fallbackImg.onload = () => {
        imageElementRef.current = fallbackImg;
        setSelectedDetection(item);
        showLoading(false, "Loaded record with local fallback.");
        setActiveTab('detector');
      };
      fallbackImg.src = canvasDummy.toDataURL();
    };
    img.crossOrigin = "anonymous"; // permit cross origin load
    img.src = item.image_path;
  };

  // --- Delete record ---
  const deleteHistoryItem = async (id, e) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to permanently erase this inspection report?")) return;
    
    try {
      await fetch(`/api/history/${id}`, { method: 'DELETE' });
      fetchHistory();
      if (selectedDetection && selectedDetection.id === id) {
        setSelectedDetection(null);
        imageElementRef.current = null;
      }
    } catch (err) {
      // Offline local delete
      setHistoryList(prev => prev.filter(item => item.id !== id));
      if (selectedDetection && selectedDetection.id === id) {
        setSelectedDetection(null);
        imageElementRef.current = null;
      }
    }
  };

  // --- Copy report details to clipboard for sharing ---
  const handleShareReport = () => {
    if (!selectedDetection) return;
    const costs = { Small: 950, Medium: 2650, Large: 8600 };
    const totalCost = selectedDetection.potholes.reduce((acc, curr) => acc + (costs[curr.severity] || 2650), 0);
    
    const summaryText = `🚧 ROADGUARD AI INSPECTION REPORT 🚧\n` +
      `---------------------------------------\n` +
      `File Name: ${selectedDetection.filename}\n` +
      `Date: ${new Date(selectedDetection.created_at).toLocaleDateString()}\n` +
      `Potholes Detected: ${selectedDetection.potholes.length}\n` +
      `Overall Severity: ${selectedDetection.overall_severity}\n` +
      `Repair Priority: ${selectedDetection.repair_priority}\n` +
      `Estimated Repair Budget: ₹${totalCost.toLocaleString('en-IN')}\n` +
      `Recommended Repair Method: ${selectedDetection.repair_method}\n` +
      `---------------------------------------\n` +
      `Generated by RoadGuard AI Systems.`;
      
    navigator.clipboard.writeText(summaryText)
      .then(() => {
        setCanvasStatus("Report copied to clipboard!");
        alert("Detailed report summary copied to clipboard! You can now paste and share it anywhere (WhatsApp, Email, Slack, etc.).");
      })
      .catch(err => {
        console.error("Failed to copy text: ", err);
      });
  };

  // --- Compile printable HTML and trigger browser print dialog client-side ---
  const handleDownloadPDF = (itemToPrint = selectedDetection) => {
    if (!itemToPrint) return;
    const costs = { Small: 950, Medium: 2650, Large: 8600 };
    
    const potholeRows = itemToPrint.potholes.map((p, idx) => `
      <tr>
        <td>Pothole #${idx + 1}</td>
        <td>${p.severity}</td>
        <td>${p.box_2d.join(', ')}</td>
        <td>${p.confidence}%</td>
      </tr>
    `).join('');

    // Standalone material calculations for the item
    let coldMixBags = 0;
    let emulsionLiters = 0;
    let aggregateBags = 0;
    let laborHrs = 0;
    
    itemToPrint.potholes.forEach(p => {
      if (p.severity === 'Small') {
        coldMixBags += 2; emulsionLiters += 2; laborHrs += 0.5;
      } else if (p.severity === 'Medium') {
        coldMixBags += 6; emulsionLiters += 4; laborHrs += 1.5;
      } else {
        coldMixBags += 0; emulsionLiters += 10; aggregateBags += 4; laborHrs += 3.0;
      }
    });

    const materialsList = [];
    if (coldMixBags > 0) materialsList.push({ desc: "Cold-Mix Asphalt (25kg bags) @ ₹300", qty: coldMixBags, price: 300, total: coldMixBags * 300 });
    if (emulsionLiters > 0) materialsList.push({ desc: "Asphalt Tack Coat Emulsion (L) @ ₹100", qty: emulsionLiters, price: 100, total: emulsionLiters * 100 });
    if (aggregateBags > 0) {
      materialsList.push({ desc: "Crushed Aggregate Base (25kg bags) @ ₹150", qty: aggregateBags, price: 150, total: aggregateBags * 150 });
      materialsList.push({ desc: "Hot-Mix Asphalt (bulk ton) @ ₹6,000", qty: 0.5, price: 6000, total: 3000 });
      materialsList.push({ desc: "Plate Compactor/Saw Rental @ ₹2,500", qty: 1, price: 2500, total: 2500 });
    }
    if (laborHrs > 0) materialsList.push({ desc: "Inspection & Labor (hours) @ ₹300", qty: laborHrs, price: 300, total: laborHrs * 300 });

    const costRows = materialsList.map(item => `
      <tr>
        <td>${item.desc}</td>
        <td>${item.qty}</td>
        <td>₹${item.total.toLocaleString('en-IN')}</td>
      </tr>
    `).join('');
    
    const grandTotal = materialsList.reduce((acc, curr) => acc + curr.total, 0);
    
    const printHtml = `
      <html>
      <head>
        <title>RoadGuard AI Report - ${itemToPrint.filename}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 2.5rem; color: #1e293b; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0ea5e9; padding-bottom: 1rem; margin-bottom: 2rem; }
          h2 { color: #0284c7; margin: 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
          th, td { border: 1px solid #cbd5e1; padding: 0.75rem; text-align: left; }
          th { background-color: #f8fafc; font-weight: 600; }
          .footer { border-top: 1px solid #e2e8f0; margin-top: 3rem; padding-top: 1rem; text-align: center; font-size: 0.8rem; color: #64748b; }
          .badge { display: inline-block; padding: 0.25rem 0.5rem; border-radius: 4px; font-weight: bold; font-size: 0.8rem; }
          .badge-High { background-color: #fee2e2; color: #991b1b; }
          .badge-Medium { background-color: #fef3c7; color: #92400e; }
          .badge-Low { background-color: #dcfce7; color: #166534; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h2>RoadGuard AI Pothole Inspection Report</h2>
            <p>Inspection ID: #${itemToPrint.id} | Image: ${itemToPrint.filename}</p>
          </div>
          <div style="text-align: right;">
            <p><strong>Generated At:</strong> ${new Date(itemToPrint.created_at).toLocaleString()}</p>
            <span class="badge badge-${itemToPrint.repair_priority}">Priority: ${itemToPrint.repair_priority}</span>
          </div>
        </div>
        
        <h3>1. Road Condition Summary</h3>
        <table>
          <tr><th>Metric</th><th>Reading</th></tr>
          <tr><td>Total Potholes Detected</td><td><strong>${itemToPrint.pothole_count}</strong></td></tr>
          <tr><td>Average Detection Confidence</td><td>${itemToPrint.avg_confidence}%</td></tr>
          <tr><td>Overall Damage Severity</td><td><strong>${itemToPrint.overall_severity}</strong></td></tr>
          <tr><td>Est. Total Repair Cost</td><td><strong>₹${grandTotal.toLocaleString('en-IN')}</strong></td></tr>
        </table>
        
        <h3>2. Bounding Box Inventory Coords</h3>
        <table>
          <thead>
            <tr><th>Defect Ref</th><th>Severity</th><th>Normalized Coords [ymin, xmin, ymax, xmax]</th><th>Confidence</th></tr>
          </thead>
          <tbody>
            ${potholeRows || "<tr><td colspan='4' style='text-align:center;'>No potholes recorded.</td></tr>"}
          </tbody>
        </table>
        
        <h3>3. Technical Repair Recommendations</h3>
        <p><strong>Primary Repair Method:</strong> ${itemToPrint.repair_method}</p>
        <p>Ensure standard compaction and aggregate filling checks are performed. Apply Tack Emulsion sealants to prevent moisture cracks.</p>
        
        <h3>4. Cost Analysis Detail</h3>
        <table>
          <thead>
            <tr><th>Required Item</th><th>Quantity</th><th>Subtotal Cost</th></tr>
          </thead>
          <tbody>
            ${costRows}
          </tbody>
        </table>
        
        <div class="footer">
          <p>RoadGuard AI Database Systems. Certified inspection record. Costing is AI estimated.</p>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(printHtml);
    printWindow.document.close();
    
    printWindow.onload = function() {
      printWindow.print();
    };
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  // --- Interactive Canvas Operations ---
  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageElementRef.current) return;
    
    const ctx = canvas.getContext('2d');
    const container = canvas.parentElement;
    
    const cWidth = container.clientWidth;
    const cHeight = container.clientHeight;
    
    const imgWidth = imageElementRef.current.width;
    const imgHeight = imageElementRef.current.height;
    
    const scale = Math.min(cWidth / imgWidth, cHeight / imgHeight);
    canvas.width = imgWidth * scale;
    canvas.height = imgHeight * scale;
    
    // Clear and draw
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageElementRef.current, 0, 0, canvas.width, canvas.height);
    
    // Draw existing boxes
    if (selectedDetection && selectedDetection.potholes) {
      selectedDetection.potholes.forEach(p => {
        const isSelected = selectedDetection.selectedPotholeId === p.id;
        drawBox(ctx, canvas, p, isSelected);
      });
    }

    // Draw active drawing box
    if (activeTool === 'draw' && isDrawing) {
      const x = drawStart.x;
      const y = drawStart.y;
      const w = drawCurrent.x - drawStart.x;
      const h = drawCurrent.y - drawStart.y;
      
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.fillRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  };

  const drawBox = (ctx, canvas, pothole, isSelected) => {
    const [ymin, xmin, ymax, xmax] = pothole.box_2d;
    
    // Normalized to absolute canvas mapping
    const x = (xmin / 1000) * canvas.width;
    const y = (ymin / 1000) * canvas.height;
    const w = ((xmax - xmin) / 1000) * canvas.width;
    const h = ((ymax - ymin) / 1000) * canvas.height;
    
    let color = '#10b981'; // Small
    let colorRgb = '16, 185, 129';
    if (pothole.severity === 'Medium') {
      color = '#f59e0b';
      colorRgb = '245, 158, 11';
    } else if (pothole.severity === 'Large') {
      color = '#ef4444';
      colorRgb = '239, 68, 68';
    }

    // Fill
    ctx.fillStyle = isSelected ? `rgba(${colorRgb}, 0.25)` : `rgba(${colorRgb}, 0.08)`;
    ctx.fillRect(x, y, w, h);
    
    // Border
    ctx.strokeStyle = color;
    ctx.lineWidth = isSelected ? 3 : 2;
    if (!isSelected) ctx.setLineDash([6, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    // Tag text
    const label = `Pothole [${pothole.severity}] ${pothole.confidence}%`;
    ctx.font = "bold 10px 'Inter', sans-serif";
    const textWidth = ctx.measureText(label).width;
    
    ctx.fillStyle = color;
    ctx.fillRect(x - (isSelected ? 1.5 : 0), y - 18, textWidth + 12, 18);
    
    ctx.fillStyle = '#070913';
    ctx.fillText(label, x + 6, y - 5);
    
    // Anchor Handles if selected
    if (isSelected) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      const handleSize = 5;
      
      const handles = [
        { x: x, y: y },         // TL
        { x: x + w, y: y },     // TR
        { x: x + w, y: y + h }, // BR
        { x: x, y: y + h }      // BL
      ];
      
      handles.forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, handleSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }
  };

  // Canvas Interactions mouse coordinates
  const getCanvasMousePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const checkHandleCollision = (pos, pothole) => {
    const canvas = canvasRef.current;
    const [ymin, xmin, ymax, xmax] = pothole.box_2d;
    const x = (xmin / 1000) * canvas.width;
    const y = (ymin / 1000) * canvas.height;
    const w = ((xmax - xmin) / 1000) * canvas.width;
    const h = ((ymax - ymin) / 1000) * canvas.height;
    
    const handles = [
      { x: x, y: y },         // TL (0)
      { x: x + w, y: y },     // TR (1)
      { x: x + w, y: y + h }, // BR (2)
      { x: x, y: y + h }      // BL (3)
    ];
    
    const tolerance = 7;
    for (let i = 0; i < handles.length; i++) {
      const dx = pos.x - handles[i].x;
      const dy = pos.y - handles[i].y;
      if (Math.sqrt(dx * dx + dy * dy) <= tolerance) {
        return i;
      }
    }
    return -1;
  };

  const checkInsideBoxCollision = (pos) => {
    const canvas = canvasRef.current;
    if (!selectedDetection || !selectedDetection.potholes) return null;
    
    // Search backward to get top boxes
    for (let i = selectedDetection.potholes.length - 1; i >= 0; i--) {
      const p = selectedDetection.potholes[i];
      const [ymin, xmin, ymax, xmax] = p.box_2d;
      const x = (xmin / 1000) * canvas.width;
      const y = (ymin / 1000) * canvas.height;
      const w = ((xmax - xmin) / 1000) * canvas.width;
      const h = ((ymax - ymin) / 1000) * canvas.height;
      
      if (pos.x >= x && pos.x <= x + w && pos.y >= y && pos.y <= y + h) {
        return p;
      }
    }
    return null;
  };

  const handleMouseDown = (e) => {
    if (!selectedDetection) return;
    const pos = getCanvasMousePos(e);
    
    if (activeTool === 'draw') {
      setIsDrawing(true);
      setDrawStart(pos);
      setDrawCurrent(pos);
      return;
    }
    
    // Check handles of selected item
    if (selectedDetection.selectedPotholeId) {
      const selected = selectedDetection.potholes.find(p => p.id === selectedDetection.selectedPotholeId);
      if (selected) {
        const handleIdx = checkHandleCollision(pos, selected);
        if (handleIdx !== -1) {
          setIsResizing(true);
          setResizeHandleIndex(handleIdx);
          return;
        }
      }
    }
    
    // Check inside box clicks
    const clicked = checkInsideBoxCollision(pos);
    if (clicked) {
      setSelectedDetection(prev => ({ ...prev, selectedPotholeId: clicked.id }));
      setIsDragging(true);
      setDragStart(pos);
      setBoxDragStartCoords([...clicked.box_2d]);
      return;
    }
    
    // Clicked empty space
    setSelectedDetection(prev => ({ ...prev, selectedPotholeId: null }));
  };

  const handleMouseMove = (e) => {
    if (!selectedDetection || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    
    const isInside = (
      e.clientX >= rect.left && e.clientX <= rect.right &&
      e.clientY >= rect.top && e.clientY <= rect.bottom
    );
    
    if (!isInside && !isDrawing && !isDragging && !isResizing) return;
    
    const pos = {
      x: Math.max(0, Math.min(e.clientX - rect.left, canvasRef.current.width)),
      y: Math.max(0, Math.min(e.clientY - rect.top, canvasRef.current.height))
    };

    if (isDrawing) {
      setDrawCurrent(pos);
    } else if (isDragging && selectedDetection.selectedPotholeId) {
      const dx = ((pos.x - dragStart.x) / canvasRef.current.width) * 1000;
      const dy = ((pos.y - dragStart.y) / canvasRef.current.height) * 1000;
      
      const newPotholes = selectedDetection.potholes.map(p => {
        if (p.id === selectedDetection.selectedPotholeId) {
          const [ymin, xmin, ymax, xmax] = boxDragStartCoords;
          const w = xmax - xmin;
          const h = ymax - ymin;
          
          let newX = Math.max(0, Math.min(1000 - w, xmin + dx));
          let newY = Math.max(0, Math.min(1000 - h, ymin + dy));
          
          return {
            ...p,
            box_2d: [
              Math.round(newY),
              Math.round(newX),
              Math.round(newY + h),
              Math.round(newX + w)
            ]
          };
        }
        return p;
      });
      
      setSelectedDetection(prev => ({ ...prev, potholes: newPotholes }));
    } else if (isResizing && selectedDetection.selectedPotholeId) {
      const targetX = Math.round((pos.x / canvasRef.current.width) * 1000);
      const targetY = Math.round((pos.y / canvasRef.current.height) * 1000);
      
      const newPotholes = selectedDetection.potholes.map(p => {
        if (p.id === selectedDetection.selectedPotholeId) {
          let [ymin, xmin, ymax, xmax] = p.box_2d;
          
          if (resizeHandleIndex === 0) { // TL
            xmin = Math.min(xmax - 50, Math.max(0, targetX));
            ymin = Math.min(ymax - 50, Math.max(0, targetY));
          } else if (resizeHandleIndex === 1) { // TR
            xmax = Math.max(xmin + 50, Math.min(1000, targetX));
            ymin = Math.min(ymax - 50, Math.max(0, targetY));
          } else if (resizeHandleIndex === 2) { // BR
            xmax = Math.max(xmin + 50, Math.min(1000, targetX));
            ymax = Math.max(ymin + 50, Math.min(1000, targetY));
          } else if (resizeHandleIndex === 3) { // BL
            xmin = Math.min(xmax - 50, Math.max(0, targetX));
            ymax = Math.max(ymin + 50, Math.min(1000, targetY));
          }
          
          return { ...p, box_2d: [ymin, xmin, ymax, xmax] };
        }
        return p;
      });
      
      setSelectedDetection(prev => ({ ...prev, potholes: newPotholes }));
    }
  };

  const handleMouseUp = () => {
    if (isDrawing) {
      setIsDrawing(false);
      const canvas = canvasRef.current;
      const w = Math.abs(drawCurrent.x - drawStart.x);
      const h = Math.abs(drawCurrent.y - drawStart.y);
      
      if (w > 15 && h > 15) {
        const xmin = Math.round((Math.min(drawStart.x, drawCurrent.x) / canvas.width) * 1000);
        const xmax = Math.round((Math.max(drawStart.x, drawCurrent.x) / canvas.width) * 1000);
        const ymin = Math.round((Math.min(drawStart.y, drawCurrent.y) / canvas.height) * 1000);
        const ymax = Math.round((Math.max(drawStart.y, drawCurrent.y) / canvas.height) * 1000);
        
        const wPct = xmax - xmin;
        let sev = "Small";
        if (wPct > 200) sev = "Large";
        else if (wPct > 100) sev = "Medium";

        const newBox = {
          id: 'manual_' + Date.now(),
          box_2d: [ymin, xmin, ymax, xmax],
          severity: sev,
          confidence: 100,
          description: "Operator manually marked defect."
        };
        
        const updatedBoxes = [...selectedDetection.potholes, newBox];
        saveUpdatedBoxesToDb(updatedBoxes, newBox.id);
        setCanvasStatus("Manually added pothole box.");
        setActiveTool('select');
      }
    }
    
    if (isDragging || isResizing) {
      setIsDragging(false);
      setIsResizing(false);
      setResizeHandleIndex(null);
      setBoxDragStartCoords(null);
      saveUpdatedBoxesToDb(selectedDetection.potholes, selectedDetection.selectedPotholeId);
    }
  };

  const handleTouchStart = (e) => {
    if (!canvasRef.current || !selectedDetection) return;
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const mouseEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY
      };
      handleMouseDown(mouseEvent);
    }
  };

  const handleTouchMove = (e) => {
    if (!canvasRef.current || !selectedDetection) return;
    if (e.touches.length === 1) {
      // Prevent viewport scrolling when editing canvas bounding boxes
      e.preventDefault();
      const touch = e.touches[0];
      const mouseEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY
      };
      handleMouseMove(mouseEvent);
    }
  };

  const handleTouchEnd = () => {
    handleMouseUp();
  };

  // Sync edits back to FastAPI database
  const saveUpdatedBoxesToDb = async (boxes, selectedId) => {
    // Optimistic state update
    setSelectedDetection(prev => {
      const count = boxes.length;
      let score = 0;
      let overall = "Small";
      let priority = "Low";
      let method = "No repairs needed.";
      
      if (count > 0) {
        const sevCounts = { Small: 0, Medium: 0, Large: 0 };
        boxes.forEach(b => sevCounts[b.severity]++);
        if (sevCounts.Large > 0) {
          overall = "Large"; priority = "High";
          method = "Full-depth excavation and asphalt subgrade replacement.";
        } else if (sevCounts.Medium > 0) {
          overall = "Medium"; priority = "Medium";
          method = "Square saw-cut repair, tack coat base spraying, and vibratory compaction.";
        } else {
          overall = "Small"; priority = "Low";
          method = "Cold-patch 'Throw and Roll' fill repair.";
        }
      }
      
      return {
        ...prev,
        potholes: boxes,
        pothole_count: count,
        overall_severity: overall,
        repair_priority: priority,
        repair_method: method,
        selectedPotholeId: selectedId
      };
    });

    try {
      const res = await fetch(`/api/history/${selectedDetection.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ potholes: boxes })
      });
      if (res.ok) {
        fetchHistory();
      }
    } catch (err) {
      console.warn("Could not sync manual updates to SQLite database.", err);
    }
  };

  const deleteSelectedBox = () => {
    if (!selectedDetection || !selectedDetection.selectedPotholeId) return;
    const remaining = selectedDetection.potholes.filter(p => p.id !== selectedDetection.selectedPotholeId);
    saveUpdatedBoxesToDb(remaining, null);
    setCanvasStatus("Erased selected pothole.");
  };

  const updateBoxSeverity = (id, sev) => {
    const updated = selectedDetection.potholes.map(p => {
      if (p.id === id) return { ...p, severity: sev };
      return p;
    });
    saveUpdatedBoxesToDb(updated, id);
  };

  // --- Dynamic Dashboard computations ---
  const calculateTotalInspected = () => historyList.length;
  const calculateSevereCount = () => historyList.filter(d => d.overall_severity === 'Large').length;
  const calculateAvgPotholes = () => {
    if (historyList.length === 0) return 0;
    const sum = historyList.reduce((acc, curr) => acc + curr.pothole_count, 0);
    return (sum / historyList.length).toFixed(1);
  };
  const calculateTotalBudget = () => {
    let total = 0;
    const costs = { Small: 950, Medium: 2650, Large: 8600 };
    historyList.forEach(item => {
      item.potholes.forEach(p => {
        total += costs[p.severity || "Medium"];
      });
    });
    return total;
  };

  // Potholes count helper for specific detection
  const getPotholesCountBySeverity = (sev) => {
    if (!selectedDetection || !selectedDetection.potholes) return 0;
    return selectedDetection.potholes.filter(p => p.severity === sev).length;
  };

  // Damage Index calculator for gauge representation (0-100)
  const getDamageIndex = () => {
    if (!selectedDetection) return 0;
    const counts = {
      Small: getPotholesCountBySeverity('Small'),
      Medium: getPotholesCountBySeverity('Medium'),
      Large: getPotholesCountBySeverity('Large')
    };
    return Math.min(100, (counts.Small * 10) + (counts.Medium * 30) + (counts.Large * 65));
  };

  // Materials aggregate calculations
  const calculateMaterialsList = () => {
    if (!selectedDetection || !selectedDetection.potholes) return [];
    
    let coldMixBags = 0;
    let emulsionLiters = 0;
    let aggregateBags = 0;
    let laborHrs = 0;
    
    selectedDetection.potholes.forEach(p => {
      if (p.severity === 'Small') {
        coldMixBags += 2; emulsionLiters += 2; laborHrs += 0.5;
      } else if (p.severity === 'Medium') {
        coldMixBags += 6; emulsionLiters += 4; laborHrs += 1.5;
      } else {
        coldMixBags += 0; emulsionLiters += 10; aggregateBags += 4; laborHrs += 3.0;
      }
    });

    const items = [];
    if (coldMixBags > 0) items.push({ desc: "Cold-Mix Asphalt (25kg bags) @ ₹300", qty: coldMixBags, price: 300, total: coldMixBags * 300 });
    if (emulsionLiters > 0) items.push({ desc: "Asphalt Tack Coat Emulsion (L) @ ₹100", qty: emulsionLiters, price: 100, total: emulsionLiters * 100 });
    if (aggregateBags > 0) {
      items.push({ desc: "Crushed Aggregate Base (25kg bags) @ ₹150", qty: aggregateBags, price: 150, total: aggregateBags * 150 });
      items.push({ desc: "Hot-Mix Asphalt (bulk ton) @ ₹6,000", qty: 0.5, price: 6000, total: 3000 });
      items.push({ desc: "Plate Compactor/Saw Rental @ ₹2,500", qty: 1, price: 2500, total: 2500 });
    }
    if (laborHrs > 0) items.push({ desc: "Inspection & Labor (hours) @ ₹300", qty: laborHrs, price: 300, total: laborHrs * 300 });

    return items;
  };

  const getDominantSteps = () => {
    if (!selectedDetection || selectedDetection.potholes.length === 0) return [];
    const counts = {
      Small: getPotholesCountBySeverity('Small'),
      Medium: getPotholesCountBySeverity('Medium'),
      Large: getPotholesCountBySeverity('Large')
    };
    
    const smallSteps = [
      "Clean out the pothole of all loose gravel, debris, and water.",
      "Apply Tack Coat emulsion sealant on bottom and inner vertical edges.",
      "Pack Cold-Mix Asphalt Patch compound into the cavity, overfilling slightly.",
      "Compact firmly with a tamping block or drive over with a vehicle wheel."
    ];
    
    const mediumSteps = [
      "Mark a rectangular boundaries 15cm around the damaged pavement.",
      "Cut neat vertical edges using an asphalt concrete saw.",
      "Clean and excavate down to firm base. Apply tack emulsion liberally.",
      "Pour cold asphalt mix in 5cm courses, compacting each layer with plates.",
      "Screed the surface level and run final passes with a compactor."
    ];

    const largeSteps = [
      "Excavate failed pavement down to the aggregate subgrade base layer.",
      "Backfill with crushed gravel base material and compact thoroughly.",
      "Apply priming seal oil to the aggregate subbase and saw-cut margins.",
      "Shovel Hot-Mix asphalt into the prepared repair pit.",
      "Run multiple passes of a mechanical vibratory roller to compact level."
    ];

    if (counts.Large > 0) return largeSteps;
    if (counts.Medium > 0) return mediumSteps;
    return smallSteps;
  };

  const getMaterialsTotalCost = (materials) => {
    return materials.reduce((acc, curr) => acc + curr.total, 0);
  };

  return (
    <div className="app-container">
      {/* Navigation Header */}
      <header className="app-header">
        <div className="header-logo">
          <div className="logo-icon">🚧</div>
          <div className="logo-text">
            <h1>RoadGuard <span>AI</span></h1>
            <p>React + FastAPI + SQLite YOLOv8 Inspector</p>
          </div>
        </div>
        <nav className="header-nav">
          <button 
            className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={16} /> Dashboard
          </button>
          <button 
            className={`nav-btn ${activeTab === 'detector' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('detector');
              // trigger canvas re-render on load
              setTimeout(drawCanvas, 50);
            }}
          >
            <Camera size={16} /> AI Detector
          </button>
          <button 
            className={`nav-btn ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={16} /> Reports History
          </button>
          <button 
            className={`nav-btn ${activeTab === 'about' ? 'active' : ''}`}
            onClick={() => setActiveTab('about')}
          >
            <Info size={16} /> About Model
          </button>
        </nav>
      </header>

      {/* Main Container Panels */}
      <main className="app-main">
        
        {/* TAB 1: DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <div className="home-container">
            <div className="hero-banner glass-card">
              <h2>Autonomous Road Maintenance Intelligence</h2>
              <p>
                Analyze pavement conditions using state-of-the-art YOLOv8 deep learning. 
                Identify potholes, track severity logs, aggregate repair budgets, and download 
                detailed engineering job cards to keep roadways safe.
              </p>
              <button className="btn btn-primary" onClick={() => setActiveTab('detector')}>
                <Sparkles size={16} /> Run Road Inspection
              </button>
            </div>

            {/* Metrics cards */}
            <div className="home-stats-grid">
              <div className="glass-card stat-card">
                <div className="stat-icon"><Camera size={24} /></div>
                <div className="stat-info">
                  <span className="stat-val">{calculateTotalInspected()}</span>
                  <span className="stat-lbl">Road Inspections</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon"><ShieldAlert size={24} style={{color: '#ef4444'}} /></div>
                <div className="stat-info">
                  <span className="stat-val" style={{color: '#ef4444'}}>{calculateSevereCount()}</span>
                  <span className="stat-lbl">Severe Risk Sites</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon"><PlusSquare size={24} /></div>
                <div className="stat-info">
                  <span className="stat-val">{calculateAvgPotholes()}</span>
                  <span className="stat-lbl">Avg Potholes / Site</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon"><Download size={24} style={{color: '#38bdf8'}} /></div>
                <div className="stat-info">
                  <span className="stat-val" style={{color: '#38bdf8'}}>₹{calculateTotalBudget().toLocaleString('en-IN')}</span>
                  <span className="stat-lbl">Est. Repair Budget</span>
                </div>
              </div>
            </div>

            {/* Recent inspections list */}
            <div className="glass-card" style={{padding: '1.25rem'}}>
              <h3 style={{marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                <History size={18} /> Recent Pavement Logs
              </h3>
              {historyList.length === 0 ? (
                <p className="text-muted" style={{textAlign: 'center', padding: '2rem'}}>No inspection records found in SQLite. Run detection first!</p>
              ) : (
                <div className="history-table-container">
                  <table className="history-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Filename</th>
                        <th>Potholes Count</th>
                        <th>Avg Confidence</th>
                        <th>Severity State</th>
                        <th>Priority</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyList.slice(0, 5).map(item => (
                        <tr key={item.id}>
                          <td>{new Date(item.created_at).toLocaleDateString()}</td>
                          <td>{item.filename}</td>
                          <td><strong>{item.pothole_count}</strong></td>
                          <td>{item.avg_confidence}%</td>
                          <td>
                            <span style={{
                              color: item.overall_severity === 'Large' ? '#ef4444' : (item.overall_severity === 'Medium' ? '#f59e0b' : '#10b981'),
                              fontWeight: '600'
                            }}>
                              {item.overall_severity}
                            </span>
                          </td>
                          <td>
                            <span className={`badge badge-${item.repair_priority}`}>{item.repair_priority}</span>
                          </td>
                          <td>
                            <button className="btn btn-sm btn-primary" onClick={() => loadHistoryItem(item)}>
                              Analyze
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DETECTOR VIEW */}
        {activeTab === 'detector' && (
          <div className="detector-container">
            {/* Sidebar Controls */}
            <div className="detector-sidebar">
              
              {/* File input */}
              <div className="glass-card" style={{padding: '1.25rem'}}>
                <h3 style={{marginBottom: '0.75rem', fontSize: '1rem'}}><Camera size={16} /> Road Image Upload</h3>
                <div className="dropzone-container" onClick={() => fileInputRef.current.click()}>
                  <Upload className="dropzone-icon" />
                  <p style={{fontSize: '0.85rem', fontWeight: '500'}}>Click to select road image</p>
                  <span style={{fontSize: '0.7rem', color: 'var(--text-muted)'}}>Supports JPG, PNG, WEBP</span>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{display: 'none'}} 
                    accept="image/*"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {/* Bounding box list */}
              <div className="glass-card" style={{padding: '1.25rem', flex: 1}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem'}}>
                  <h3 style={{fontSize: '1rem'}}>Potholes Inventory</h3>
                  <span className="badge-count" style={{
                    background: 'rgba(255,255,255,0.08)',
                    borderRadius: '12px',
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.75rem',
                    fontWeight: '600'
                  }}>
                    {selectedDetection ? selectedDetection.potholes.length : 0}
                  </span>
                </div>
                <div className="inventory-list">
                  {!selectedDetection || selectedDetection.potholes.length === 0 ? (
                    <div style={{textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem', padding: '2rem 1rem'}}>
                      No road potholes identified. Upload an image to start analysis.
                    </div>
                  ) : (
                    selectedDetection.potholes.map((p, idx) => (
                      <div 
                        key={p.id}
                        className={`inventory-item ${selectedDetection.selectedPotholeId === p.id ? 'active' : ''}`}
                        style={{'--border-color': p.severity === 'Large' ? '#ef4444' : (p.severity === 'Medium' ? '#f59e0b' : '#10b981')}}
                        onClick={() => setSelectedDetection(prev => ({ ...prev, selectedPotholeId: p.id }))}
                      >
                        <div>
                          <strong>Pothole #{idx + 1}</strong>
                          <div style={{fontSize: '0.7rem', color: 'var(--text-muted)'}}>
                            Coords: {p.box_2d.join(', ')} | Conf: {p.confidence}%
                          </div>
                        </div>
                        <div style={{display: 'flex', gap: '0.4rem'}} onClick={e => e.stopPropagation()}>
                          <select 
                            value={p.severity}
                            onChange={(e) => updateBoxSeverity(p.id, e.target.value)}
                            style={{
                              background: 'rgba(0,0,0,0.4)', 
                              border: '1px solid rgba(255,255,255,0.1)', 
                              color: '#fff',
                              borderRadius: '4px',
                              fontSize: '0.75rem'
                            }}
                          >
                            <option value="Small">Small</option>
                            <option value="Medium">Medium</option>
                            <option value="Large">Large</option>
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Canvas workspace */}
            <div className="canvas-panel">
              <div className="glass-card canvas-card" style={{display: 'flex', flexDirection: 'column'}}>
                
                {/* Toolbar */}
                <div className="canvas-toolbar">
                  <div className="toolbar-group">
                    <button 
                      className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`}
                      onClick={() => setActiveTool('select')}
                      disabled={!selectedDetection}
                    >
                      <MousePointerClick size={14} /> Select / Move
                    </button>
                    <button 
                      className={`tool-btn ${activeTool === 'draw' ? 'active' : ''}`}
                      onClick={() => setActiveTool('draw')}
                      disabled={!selectedDetection}
                    >
                      <PlusSquare size={14} /> Draw Box
                    </button>
                  </div>
                  
                  <div className="toolbar-group">
                    <button 
                      className="tool-btn" 
                      onClick={deleteSelectedBox}
                      disabled={!selectedDetection || !selectedDetection.selectedPotholeId}
                      style={{color: '#fca5a5'}}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                  
                  <span className="text-muted" style={{fontSize: '0.75rem'}}>{canvasStatus}</span>
                </div>

                {/* Draw viewport */}
                <div className="canvas-container">
                  {loading && (
                    <div className="loading-overlay">
                      <div className="spinner"></div>
                      <p style={{fontSize: '0.9rem', color: 'var(--accent-cyan)', fontWeight: '600'}}>{canvasStatus}</p>
                    </div>
                  )}
                  {!selectedDetection ? (
                    <div style={{textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem'}}>
                      <Upload size={32} style={{marginBottom: '0.5rem', opacity: '0.3'}} />
                      <p>Awaiting Road Image Upload</p>
                    </div>
                  ) : (
                    <canvas 
                      ref={canvasRef}
                      onMouseDown={handleMouseDown}
                      onMouseMove={handleMouseMove}
                      onMouseUp={handleMouseUp}
                      onTouchStart={handleTouchStart}
                      onTouchMove={handleTouchMove}
                      onTouchEnd={handleTouchEnd}
                    />
                  )}
                </div>
                
                <div className="canvas-footer">
                  💡 <strong>Agentic Feedback Loop:</strong> Select "Draw Box" to manually outline missed potholes, or drag corner handles to adjust existing boxes. SQLite updates details automatically.
                </div>
              </div>

              {/* Dynamic Dashboard details */}
              {selectedDetection ? (
                <div className="report-grid">
                  
                  {/* Gauge indicator panel */}
                  <div className="glass-card metrics-panel">
                    <h3 style={{fontSize: '1rem', marginBottom: '0.75rem'}}>Severity Dashboard</h3>
                    
                    <div className="metrics-row">
                      <div className="radial-meter">
                        <svg viewBox="0 0 100 100">
                          <circle className="meter-bg" cx="50" cy="50" r="40" />
                          <circle 
                            className="meter-fill" 
                            cx="50" 
                            cy="50" 
                            r="40" 
                            style={{
                              strokeDasharray: '251.2',
                              strokeDashoffset: (251.2 - (251.2 * getDamageIndex()) / 100).toString(),
                              stroke: getDamageIndex() > 70 ? '#ef4444' : (getDamageIndex() > 35 ? '#f59e0b' : '#10b981')
                            }}
                          />
                        </svg>
                        <div className="meter-text">
                          <span className="val">{getDamageIndex()}</span>
                          <span className="lbl">Index</span>
                        </div>
                      </div>
                      <div className="metrics-status">
                        <h4 style={{
                          color: getDamageIndex() > 70 ? '#ef4444' : (getDamageIndex() > 35 ? '#f59e0b' : '#10b981')
                        }}>
                          {getDamageIndex() > 70 ? "Critical Hazard" : (getDamageIndex() > 35 ? "Scheduled Repairs" : "Safe/Minor Wear")}
                        </h4>
                        <p>{selectedDetection.filename}</p>
                      </div>
                    </div>

                    <div className="progress-list">
                      <div className="progress-item">
                        <div className="progress-info">
                          <span>Small Potholes</span>
                          <strong>{getPotholesCountBySeverity('Small')}</strong>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{
                            width: `${(getPotholesCountBySeverity('Small') / Math.max(1, selectedDetection.potholes.length)) * 100}%`,
                            background: '#10b981'
                          }}></div>
                        </div>
                      </div>
                      <div className="progress-item">
                        <div className="progress-info">
                          <span>Medium Potholes</span>
                          <strong>{getPotholesCountBySeverity('Medium')}</strong>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{
                            width: `${(getPotholesCountBySeverity('Medium') / Math.max(1, selectedDetection.potholes.length)) * 100}%`,
                            background: '#f59e0b'
                          }}></div>
                        </div>
                      </div>
                      <div className="progress-item">
                        <div className="progress-info">
                          <span>Large Potholes</span>
                          <strong>{getPotholesCountBySeverity('Large')}</strong>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{
                            width: `${(getPotholesCountBySeverity('Large') / Math.max(1, selectedDetection.potholes.length)) * 100}%`,
                            background: '#ef4444'
                          }}></div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Advisor report tabs */}
                  <div className="glass-card advisor-panel">
                    <div className="advisor-tabs">
                      <button 
                        className={`tab-btn ${activeReportTab === 'summary' ? 'active' : ''}`}
                        onClick={() => setActiveReportTab('summary')}
                      >
                        Summary
                      </button>
                      <button 
                        className={`tab-btn ${activeReportTab === 'steps' ? 'active' : ''}`}
                        onClick={() => setActiveReportTab('steps')}
                      >
                        Repair steps
                      </button>
                      <button 
                        className={`tab-btn ${activeReportTab === 'costs' ? 'active' : ''}`}
                        onClick={() => setActiveReportTab('costs')}
                      >
                        Cost Sheet
                      </button>
                    </div>

                    <div className="tab-content">
                      {activeReportTab === 'summary' && (
                        <div>
                          <div className={`alert-box ${getDamageIndex() > 70 ? 'danger' : (getDamageIndex() > 35 ? 'warning' : '')}`}>
                            <AlertTriangle size={16} />
                            <span>Action Rating: {selectedDetection.repair_priority} Priority</span>
                          </div>
                          <p style={{fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5'}}>
                            Inspected pavement structure contains {selectedDetection.potholes.length} active defects. 
                            The dominant road deterioration is classified under <strong>{selectedDetection.overall_severity} Repair category</strong>.
                            Recommended maintenance strategy: <em>{selectedDetection.repair_method}</em>
                          </p>
                        </div>
                      )}

                      {activeReportTab === 'steps' && (
                        <div>
                          <h4 className="tab-title">Engineering repair guidelines</h4>
                          <ul className="step-list">
                            {getDominantSteps().map((step, idx) => (
                              <li key={idx} className="step-item" data-index={idx + 1}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeReportTab === 'costs' && (
                        <div>
                          <h4 className="tab-title">Estimated bill of materials</h4>
                          <table className="cost-table">
                            <thead>
                              <tr>
                                <th>Item</th>
                                <th>Qty</th>
                                <th>Subtotal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {calculateMaterialsList().map((item, idx) => (
                                <tr key={idx}>
                                  <td>{item.desc}</td>
                                  <td>{item.qty}</td>
                                  <td>₹{item.total.toLocaleString('en-IN')}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colSpan="2"><strong>Grand Total:</strong></td>
                                <td><strong>₹{getMaterialsTotalCost(calculateMaterialsList()).toLocaleString('en-IN')}</strong></td>
                              </tr>
                          </table>
                          <p style={{fontSize: '0.75rem', opacity: 0.6, marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem'}}><Info size={12} /> Costing is AI estimated.</p>
                        </div>
                      )}
                    </div>

                    <div className="action-footer" style={{ display: 'flex', gap: '0.75rem' }}>
                      <button 
                        className="btn btn-primary"
                        onClick={handleDownloadPDF}
                        style={{ flex: 1 }}
                      >
                        <FileText size={16} /> Download PDF
                      </button>
                      <button 
                        className="btn" 
                        onClick={handleShareReport}
                        style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-primary)', flex: 1 }}
                      >
                        <Sparkles size={16} style={{ color: 'var(--accent-cyan)', marginRight: '0.25rem' }} /> Share Report
                      </button>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="glass-card" style={{padding: '2rem', marginTop: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)'}}>
                  <Info size={32} style={{margin: '0 auto 0.75rem', opacity: '0.4', display: 'block'}} />
                  <h4 style={{marginBottom: '0.25rem'}}>Awaiting Pavement Data</h4>
                  <p style={{fontSize: '0.8rem'}}>Upload a road image in the left panel to display the severity index dashboard, recommended repair steps, and estimated material cost sheet.</p>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 3: REPORTS HISTORY LIST */}
        {activeTab === 'history' && (
          <div className="history-container">
            <div className="history-header">
              <h2>Inspections Record Database (SQLite)</h2>
              <span className="text-muted" style={{fontSize: '0.85rem'}}>Total logged: {historyList.length} sites</span>
            </div>

            <div className="glass-card history-table-container">
              {historyList.length === 0 ? (
                <div style={{padding: '3rem', textAlign: 'center', color: 'var(--text-muted)'}}>
                  No inspection logs stored in SQLite database. Upload an image to record detection.
                </div>
              ) : (
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Date</th>
                      <th>Filename</th>
                      <th>Potholes Count</th>
                      <th>Avg Conf.</th>
                      <th>Overall Severity</th>
                      <th>Priority</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyList.map(item => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td>{new Date(item.created_at).toLocaleString()}</td>
                        <td>{item.filename}</td>
                        <td><strong>{item.pothole_count}</strong></td>
                        <td>{item.avg_confidence}%</td>
                        <td>
                          <span style={{
                            color: item.overall_severity === 'Large' ? '#ef4444' : (item.overall_severity === 'Medium' ? '#f59e0b' : '#10b981'),
                            fontWeight: '600'
                          }}>
                            {item.overall_severity}
                          </span>
                        </td>
                        <td>
                          <span className={`badge badge-${item.repair_priority}`}>{item.repair_priority}</span>
                        </td>
                        <td className="history-actions">
                          <button 
                            className="action-btn"
                            title="Open in Inspector Canvas"
                            onClick={() => loadHistoryItem(item)}
                          >
                            <Camera size={14} />
                          </button>
                          <button 
                            className="action-btn"
                            title="Generate PDF Report"
                            onClick={() => handleDownloadPDF(item)}
                          >
                            <FileText size={14} />
                          </button>
                          <button 
                            className="action-btn btn-delete"
                            title="Erase Inspection from Database"
                            onClick={(e) => deleteHistoryItem(item.id, e)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: ABOUT AI MODEL */}
        {activeTab === 'about' && (
          <div className="about-container">
            <div className="hero-banner glass-card" style={{padding: '2rem 1.5rem', textAlign: 'left', alignItems: 'flex-start'}}>
              <h2 style={{fontSize: '1.75rem', marginBottom: '0.5rem'}}>AI YOLOv8 Training &amp; Predict Pipeline</h2>
              <p style={{fontSize: '0.95rem', color: 'var(--text-secondary)', maxWidth: '100%'}}>
                RoadGuard AI leverages Ultralytics YOLOv8 (You Only Look Once v8) object detection model 
                to process pavement digital surface photos, drawing exact bounding boxes and scoring classifications.
              </p>
            </div>

            <div className="about-grid">
              
              <div className="glass-card about-card">
                <h3>YOLOv8 Object Detection Features</h3>
                <p>
                  YOLOv8 frames detection as a single regression task, mapping pixels to bounding boxes and classes instantly. 
                  This real-time speed allows deployment on municipal inspection vehicles or dashboard cameras.
                </p>
                <div className="code-block">
                  # Train YOLOv8 model locally<br />
                  from ultralytics import YOLO<br />
                  model = YOLO('yolov8n.yaml') # load architecture<br />
                  model.train(data='pothole_dataset.yaml', epochs=50, imgsz=640)<br />
                  model.val() # validate model on test split
                </div>
                <p>
                  <strong>SQLite Integration:</strong> Stores inspection coordinates as serialized JSON text arrays, 
                  allowing operators to modify bounding boxes on the frontend. The database triggers automatic 
                  recalculations of material requirements and repair budgets.
                </p>
              </div>

              <div className="glass-card about-card">
                <h3>RoadGuard-AI Folder Structure</h3>
                <div className="code-block" style={{fontFamily: 'Courier New', color: '#10b981'}}>
                  RoadGuard-AI/<br />
                  ├── backend/<br />
                  │   ├── database.py   (SQLite session)<br />
                  │   ├── models.py     (Inspections DB table)<br />
                  │   ├── detector.py   (YOLOv8 framework)<br />
                  │   └── main.py       (FastAPI API endpoints)<br />
                  ├── frontend/<br />
                  │   ├── src/<br />
                  │   │   ├── App.jsx   (React Dashboard component)<br />
                  │   │   └── index.css (Custom CSS stylesheet)<br />
                  │   ├── vite.config.js<br />
                  │   └── index.html<br />
                  ├── requirements.txt  (FastAPI & YOLO packages)<br />
                  └── README.md
                </div>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer style={{
        textAlign: 'center',
        padding: '1rem 0',
        borderTop: '1px solid rgba(255,255,255,0.05)',
        fontSize: '0.75rem',
        color: 'var(--text-muted)'
      }}>
        &copy; 2026 RoadGuard AI Road inspection. Built with React SPA and FastAPI SQLite engine.
      </footer>
    </div>
  );
}
