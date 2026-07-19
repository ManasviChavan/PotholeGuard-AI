/**
 * PotholeGuard AI - Core Application Logic
 * Implements Canvas Operations, Gemini API integration, 
 * Interactive Box Editing, Repair Calculations, and Report PDF Generation.
 */

// --- Constants & Config ---
const CONFIG = {
  GEMINI_MODEL: 'gemini-2.0-flash',
  API_URL: 'https://generativelanguage.googleapis.com/v1beta/models',
  DEFAULT_COSTS: {
    Small: {
      volume: 0.015, // m3
      materials: [
        { name: 'Cold-Mix Asphalt Patch (25kg bags) @ ₹300', qty: 2, unitPrice: 300, total: 600 },
        { name: 'Asphalt Tack Coat / Emulsion (Liters) @ ₹100', qty: 2, unitPrice: 100, total: 200 },
        { name: 'Standard Labor Charge (hours) @ ₹300', qty: 0.5, unitPrice: 300, total: 150 }
      ],
      totalCost: 950,
      steps: [
        "Clean out the pothole of all loose debris, dirt, and standing water.",
        "Apply a thin, even coat of Asphalt Tack Coat emulsion to the bottom and vertical edges.",
        "Fill the hole with Cold-Mix Asphalt Patch, overfilling by about 1.5 cm above the surface.",
        "Compact the mix firmly using a hand tamper or drive over it with a vehicle wheel.",
        "Verify the patch is flush with the surrounding road surface to prevent water pooling."
      ]
    },
    Medium: {
      volume: 0.06, // m3
      materials: [
        { name: 'Cold-Mix Asphalt Patch (25kg bags) @ ₹300', qty: 6, unitPrice: 300, total: 1800 },
        { name: 'Asphalt Tack Coat / Emulsion (Liters) @ ₹100', qty: 4, unitPrice: 100, total: 400 },
        { name: 'Standard Labor Charge (hours) @ ₹300', qty: 1.5, unitPrice: 300, total: 450 }
      ],
      totalCost: 2650,
      steps: [
        "Mark a rectangular outline around the pothole extending 15cm into sound pavement.",
        "Chop vertical edges along the marked outline using a pavement saw or jackhammer.",
        "Clear out all loose asphalt, dust, and water. Ensure the base is dry and firm.",
        "Apply Tack Coat emulsion liberally to the base and the cut vertical edges.",
        "Pour asphalt mix in 5cm layers, compacting each layer with a vibratory plate compactor.",
        "Apply the final layer, leaving it slightly crowned, and compact until completely level."
      ]
    },
    Large: {
      volume: 0.22, // m3
      materials: [
        { name: 'Hot-Mix Asphalt (bulk metric ton) @ ₹6,000', qty: 0.5, unitPrice: 6000, total: 3000 },
        { name: 'Crushed Aggregate Base (25kg bags) @ ₹150', qty: 4, unitPrice: 150, total: 600 },
        { name: 'Asphalt Tack Coat / Emulsion (Liters) @ ₹100', qty: 10, unitPrice: 100, total: 1000 },
        { name: 'Heavy Machinery Rental (Plate Compactor/Saw) @ ₹2,500', qty: 1, unitPrice: 2500, total: 2500 },
        { name: 'Specialist Labor Charge (hours) @ ₹500', qty: 3, unitPrice: 500, total: 1500 }
      ],
      totalCost: 8600,
      steps: [
        "Sawcut a neat rectangular box around the failed area down to the sub-base depth.",
        "Excavate all damaged asphalt and unstable subgrade soil (approx 15-20cm depth).",
        "Add Crushed Aggregate Base (gravel), level it, and compact it thoroughly with mechanical tampers.",
        "Spray a heavy primer coat of Asphalt Tack Emulsion on the compacted gravel and cut edges.",
        "Shovel Hot-Mix Asphalt into the cavity (or cold patch if hot-mix is unavailable).",
        "Compact the hot mix using a mechanical vibratory roller to match the surrounding road grade.",
        "Seal the perimeter joint seams with hot liquid asphalt to prevent future water ingress."
      ]
    }
  },
  // Preset demo cases linked to generated image assets
  DEMOS: {
    minor: {
      imagePath: 'road_minor.jpg',
      potholes: [
        { id: 'pot_1', box_2d: [350, 420, 520, 610], severity: 'Small', confidence: 96, description: 'Minor road surface erosion with minor depth.' }
      ]
    },
    medium: {
      imagePath: 'road_medium.jpg',
      potholes: [
        { id: 'pot_1', box_2d: [320, 240, 500, 480], severity: 'Medium', confidence: 91, description: 'Intermediate structural pothole.' },
        { id: 'pot_2', box_2d: [480, 580, 620, 780], severity: 'Small', confidence: 88, description: 'Small surface cracking with minor pothole.' }
      ]
    },
    severe: {
      imagePath: 'road_severe.jpg',
      potholes: [
        { id: 'pot_1', box_2d: [380, 150, 620, 500], severity: 'Large', confidence: 94, description: 'Deep, water-filled severe pothole.' },
        { id: 'pot_2', box_2d: [280, 550, 450, 720], severity: 'Medium', confidence: 89, description: 'Sub-base failure pothole.' },
        { id: 'pot_3', box_2d: [550, 520, 720, 850], severity: 'Large', confidence: 92, description: 'Severe edge cracking pothole.' }
      ]
    }
  }
};

// --- App State ---
const state = {
  apiKey: localStorage.getItem('potholeguard_apikey') || '',
  currentImageSrc: '',
  currentImageElement: null,
  activeDemo: 'minor',
  potholes: [],
  selectedBoxId: null,
  activeTool: 'select', // 'select', 'draw'
  isDrawing: false,
  drawStart: { x: 0, y: 0 },
  drawCurrent: { x: 0, y: 0 },
  isResizing: false,
  resizeHandleIndex: null, // 0: tl, 1: tr, 2: br, 3: bl
  isDragging: false,
  dragStart: { x: 0, y: 0 },
  boxDragStartCoords: null,
  canvasScale: 1,
  offsetX: 0,
  offsetY: 0
};

// --- DOM Elements ---
const DOM = {
  apiKeyInput: document.getElementById('api-key-input'),
  toggleKeyBtn: document.getElementById('toggle-key-btn'),
  apiStatusText: document.getElementById('api-status-text'),
  dropzone: document.getElementById('dropzone'),
  fileUpload: document.getElementById('file-upload'),
  demoBtns: document.querySelectorAll('.btn-demo'),
  potholeCount: document.getElementById('pothole-count'),
  inventoryList: document.getElementById('inventory-list'),
  toolSelect: document.getElementById('tool-select'),
  toolDraw: document.getElementById('tool-draw'),
  btnDeleteSelected: document.getElementById('btn-delete-selected'),
  btnClearAll: document.getElementById('btn-clear-all'),
  canvasStatus: document.getElementById('canvas-status'),
  loadingOverlay: document.getElementById('loading-overlay'),
  loadingText: document.getElementById('loading-text'),
  canvas: document.getElementById('road-canvas'),
  damageGauge: document.getElementById('damage-gauge'),
  damageScore: document.getElementById('damage-score'),
  damageStatus: document.getElementById('damage-status'),
  damageDesc: document.getElementById('damage-desc'),
  countSmall: document.getElementById('count-small'),
  countMedium: document.getElementById('count-medium'),
  countLarge: document.getElementById('count-large'),
  barSmall: document.getElementById('bar-small'),
  barMedium: document.getElementById('bar-medium'),
  barLarge: document.getElementById('bar-large'),
  tabBtns: document.querySelectorAll('.tab-btn'),
  tabPanes: document.querySelectorAll('.tab-pane'),
  analysisAlert: document.getElementById('analysis-alert'),
  analysisSummaryText: document.getElementById('analysis-summary-text'),
  statRisk: document.getElementById('stat-risk'),
  statSafety: document.getElementById('stat-safety'),
  repairMethodTitle: document.getElementById('repair-method-title'),
  repairMethodDesc: document.getElementById('repair-method-desc'),
  repairStepsList: document.getElementById('repair-steps-list'),
  costTableBody: document.getElementById('cost-table-body'),
  totalCostVal: document.getElementById('total-cost-val'),
  btnDownloadReport: document.getElementById('btn-download-report'),
  btnShareReport: document.getElementById('btn-share-report'),
  printableReport: document.getElementById('printable-report'),
  printDate: document.getElementById('print-date')
};

// Canvas Context
const ctx = DOM.canvas.getContext('2d');

// --- Initialization ---
function init() {
  // Setup API Key UI
  if (state.apiKey) {
    DOM.apiKeyInput.value = state.apiKey;
    updateApiStatus(true);
  }
  
  // Set Date
  DOM.printDate.textContent = "Date: " + new Date().toLocaleDateString();

  // Attach Event Listeners
  setupEventListeners();
  
  // Load Default Demo
  loadDemo('minor');
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // API key events
  DOM.apiKeyInput.addEventListener('input', (e) => {
    state.apiKey = e.target.value.trim();
    localStorage.setItem('potholeguard_apikey', state.apiKey);
    updateApiStatus(!!state.apiKey);
  });
  
  DOM.toggleKeyBtn.addEventListener('click', () => {
    const type = DOM.apiKeyInput.getAttribute('type') === 'password' ? 'text' : 'password';
    DOM.apiKeyInput.setAttribute('type', type);
    DOM.toggleKeyBtn.querySelector('i').classList.toggle('fa-eye');
    DOM.toggleKeyBtn.querySelector('i').classList.toggle('fa-eye-slash');
  });

  // Upload events
  DOM.dropzone.addEventListener('click', () => DOM.fileUpload.click());
  DOM.fileUpload.addEventListener('change', handleFileUpload);
  
  DOM.dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    DOM.dropzone.classList.add('dragover');
  });
  
  DOM.dropzone.addEventListener('dragleave', () => {
    DOM.dropzone.classList.remove('dragover');
  });
  
  DOM.dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    DOM.dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  });

  // Demo selection
  DOM.demoBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.demoBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadDemo(btn.dataset.demo);
    });
  });

  // Tools configuration
  DOM.toolSelect.addEventListener('click', () => setTool('select'));
  DOM.toolDraw.addEventListener('click', () => setTool('draw'));
  DOM.btnDeleteSelected.addEventListener('click', deleteSelectedPothole);
  DOM.btnClearAll.addEventListener('click', clearAllPotholes);

  // Tab navigation
  DOM.tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      DOM.tabBtns.forEach(b => b.classList.remove('active'));
      DOM.tabPanes.forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Download Report Button
  DOM.btnDownloadReport.addEventListener('click', generatePDFReport);

  // Share Report Button
  DOM.btnShareReport.addEventListener('click', shareTextReport);

  // Canvas Mouse/Touch Events
  DOM.canvas.addEventListener('mousedown', handleCanvasMouseDown);
  window.addEventListener('mousemove', handleCanvasMouseMove);
  window.addEventListener('mouseup', handleCanvasMouseUp);
  DOM.canvas.addEventListener('dblclick', handleCanvasDblClick);

  // Canvas Touch Events (Mobile Touch Support)
  DOM.canvas.addEventListener('touchstart', handleCanvasTouchStart, { passive: false });
  DOM.canvas.addEventListener('touchmove', handleCanvasTouchMove, { passive: false });
  DOM.canvas.addEventListener('touchend', handleCanvasTouchEnd);

  // Resize listener
  window.addEventListener('resize', resizeCanvasElement);
}

// --- API Status Handler ---
function updateApiStatus(hasKey) {
  if (hasKey) {
    DOM.apiStatusText.innerHTML = '<i class="fa-solid fa-circle-check"></i> Gemini Live Mode Enabled';
    DOM.apiStatusText.classList.add('live');
  } else {
    DOM.apiStatusText.innerHTML = '<i class="fa-solid fa-circle-dot"></i> Using simulation fallback (Ready)';
    DOM.apiStatusText.classList.remove('live');
  }
}

// --- Load Image Demo ---
function loadDemo(demoKey) {
  state.activeDemo = demoKey;
  const demo = CONFIG.DEMOS[demoKey];
  if (!demo) return;
  
  showLoading(true, "Loading pre-packaged road sample...");
  
  const img = new Image();
  img.onload = function() {
    state.currentImageElement = img;
    state.currentImageSrc = demo.imagePath;
    
    // Set standard resolution canvas
    resizeCanvasElement();
    
    // Load presets
    state.potholes = JSON.parse(JSON.stringify(demo.potholes)); // Deep copy
    state.selectedBoxId = null;
    
    updateUI();
    showLoading(false);
    updateCanvasStatus("Loaded road sample: " + demoKey);
  };
  img.onerror = function() {
    // If not found in relative project dir, search absolute local config folder or use fallback colored base64 block
    console.warn("Could not find local asset path " + demo.imagePath + ", loading simulated road image...");
    loadFallbackCanvas(demoKey);
  };
  
  // Try loading relative road images first
  img.src = demo.imagePath;
}

// Fallback when images aren't present locally yet (generates grid canvas placeholder simulating road surface)
function loadFallbackCanvas(demoKey) {
  const canvasDummy = document.createElement('canvas');
  canvasDummy.width = 800;
  canvasDummy.height = 600;
  const ctxDummy = canvasDummy.getContext('2d');
  
  // Draw simulated asphalt
  ctxDummy.fillStyle = "#1e293b";
  ctxDummy.fillRect(0, 0, 800, 600);
  
  // Yellow road lines
  ctxDummy.strokeStyle = "#eab308";
  ctxDummy.lineWidth = 10;
  ctxDummy.setLineDash([40, 30]);
  ctxDummy.beginPath();
  ctxDummy.moveTo(400, 0);
  ctxDummy.lineTo(400, 600);
  ctxDummy.stroke();
  
  // Road cracks
  ctxDummy.strokeStyle = "#0f172a";
  ctxDummy.lineWidth = 4;
  ctxDummy.setLineDash([]);
  ctxDummy.beginPath();
  ctxDummy.moveTo(100, 100); ctxDummy.lineTo(150, 180); ctxDummy.lineTo(120, 240);
  ctxDummy.moveTo(600, 400); ctxDummy.lineTo(650, 450); ctxDummy.lineTo(680, 520);
  ctxDummy.stroke();

  // Text label
  ctxDummy.fillStyle = "rgba(255,255,255,0.15)";
  ctxDummy.font = "bold 24px 'Outfit', sans-serif";
  ctxDummy.textAlign = "center";
  ctxDummy.fillText("SIMULATED ROAD SURFACE (" + demoKey.toUpperCase() + ")", 400, 300);

  const img = new Image();
  img.onload = function() {
    state.currentImageElement = img;
    state.currentImageSrc = canvasDummy.toDataURL();
    resizeCanvasElement();
    
    state.potholes = JSON.parse(JSON.stringify(CONFIG.DEMOS[demoKey].potholes));
    state.selectedBoxId = null;
    updateUI();
    showLoading(false);
  };
  img.src = canvasDummy.toDataURL();
}

// --- File Upload Handlers ---
function handleFileUpload(e) {
  if (e.target.files.length > 0) {
    processFile(e.target.files[0]);
  }
}

function processFile(file) {
  if (!file.type.startsWith('image/')) {
    alert("Please select a valid road image file.");
    return;
  }

  showLoading(true, "Reading image data...");
  const reader = new FileReader();
  reader.onload = function(event) {
    const img = new Image();
    img.onload = function() {
      state.currentImageElement = img;
      state.currentImageSrc = event.target.result;
      
      // De-activate demo buttons
      DOM.demoBtns.forEach(b => b.classList.remove('active'));
      
      resizeCanvasElement();
      
      // Clear current boxes before run
      state.potholes = [];
      state.selectedBoxId = null;
      
      // Execute pothole detection
      runPotholeDetection(event.target.result);
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

// --- Core AI Pothole Detection Trigger ---
async function runPotholeDetection(imageBase64) {
  showLoading(true, "Agent is analyzing image with AI...");
  updateCanvasStatus("Connecting to AI Engine...");
  
  if (!state.apiKey) {
    // FALLBACK SIMULATION MODE
    setTimeout(() => {
      // Procedurally generate some bounding boxes based on typical pavement shapes
      generateProceduralPotholes();
      updateUI();
      showLoading(false);
      updateCanvasStatus("Simulation complete. Potholes generated.");
    }, 2000);
    return;
  }
  
  // LIVE GEMINI AI MODE
  try {
    const base64Data = imageBase64.split(',')[1];
    const mimeType = imageBase64.split(';')[0].split(':')[1];
    
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: "Analyze this road image. Detect all potholes. For each pothole, provide a bounding box as normalized coordinates [ymin, xmin, ymax, xmax] (from 0 to 1000), severity (Small, Medium, or Large), and a confidence score between 0.5 and 1.0. If no potholes are found, return an empty array."
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            potholes: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  box_2d: {
                    type: "ARRAY",
                    description: "Normalized coordinates [ymin, xmin, ymax, xmax] on a scale of 0 to 1000",
                    items: { type: "INTEGER" }
                  },
                  severity: { type: "STRING", enum: ["Small", "Medium", "Large"] },
                  confidence: { type: "NUMBER" }
                },
                required: ["box_2d", "severity", "confidence"]
              }
            }
          },
          required: ["potholes"]
        }
      }
    };
    
    const response = await fetch(`${CONFIG.API_URL}/${CONFIG.GEMINI_MODEL}:generateContent?key=${state.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || `HTTP error ${response.status}`);
    }
    
    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    const result = JSON.parse(responseText);
    
    // Map response potholes to state format
    state.potholes = (result.potholes || []).map((p, idx) => ({
      id: 'pot_live_' + idx + '_' + Date.now(),
      box_2d: p.box_2d, // [ymin, xmin, ymax, xmax]
      severity: p.severity || 'Medium',
      confidence: Math.round((p.confidence || 0.85) * 100),
      description: `${p.severity} road defect identified by AI model.`
    }));
    
    updateUI();
    showLoading(false);
    updateCanvasStatus(`AI Engine: Detected ${state.potholes.length} road defects.`);
    
  } catch (error) {
    console.error("AI Detection Error:", error);
    alert(`AI Detection failed: ${error.message}. Switching to simulation fallback.`);
    
    // Trigger simulation fallback on API error
    generateProceduralPotholes();
    updateUI();
    showLoading(false);
    updateCanvasStatus("Simulation fallback complete.");
  }
}

// Generates procedural pothole boxes for custom uploads in simulation mode
function generateProceduralPotholes() {
  // Let's create 2 simulated potholes
  state.potholes = [
    {
      id: 'pot_sim_1',
      box_2d: [420, 280, 580, 520], // ymin, xmin, ymax, xmax (0-1000)
      severity: 'Medium',
      confidence: 87,
      description: 'Simulated pothole representing intermediate road surface failure.'
    },
    {
      id: 'pot_sim_2',
      box_2d: [550, 600, 710, 850],
      severity: 'Large',
      confidence: 93,
      description: 'Simulated severe sub-base collapse requiring aggregate refilling.'
    }
  ];
}

// --- Canvas Operations & Drawing ---
function resizeCanvasElement() {
  if (!state.currentImageElement) return;
  
  const container = DOM.canvas.parentElement;
  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;
  
  const imgWidth = state.currentImageElement.width;
  const imgHeight = state.currentImageElement.height;
  
  // Calculate scaled dimensions fitting inside container
  const scale = Math.min(containerWidth / imgWidth, containerHeight / imgHeight);
  
  DOM.canvas.width = imgWidth * scale;
  DOM.canvas.height = imgHeight * scale;
  
  // Recalculate dimensions
  state.canvasScale = scale;
  state.offsetX = (containerWidth - DOM.canvas.width) / 2;
  state.offsetY = (containerHeight - DOM.canvas.height) / 2;
  
  drawCanvas();
}

function drawCanvas() {
  if (!state.currentImageElement) return;
  
  // Clear
  ctx.clearRect(0, 0, DOM.canvas.width, DOM.canvas.height);
  
  // Draw base image scaled
  ctx.drawImage(state.currentImageElement, 0, 0, DOM.canvas.width, DOM.canvas.height);
  
  // Draw Pothole Bounding Boxes
  state.potholes.forEach(pothole => {
    const isSelected = pothole.id === state.selectedBoxId;
    drawBoundingBox(pothole, isSelected);
  });

  // Draw active drawing box if drawing
  if (state.activeTool === 'draw' && state.isDrawing) {
    drawTempBox();
  }
}

function drawBoundingBox(pothole, isSelected) {
  const [ymin, xmin, ymax, xmax] = pothole.box_2d;
  
  // Translate normalized coords (0-1000) to actual canvas dimensions
  const x = (xmin / 1000) * DOM.canvas.width;
  const y = (ymin / 1000) * DOM.canvas.height;
  const w = ((xmax - xmin) / 1000) * DOM.canvas.width;
  const h = ((ymax - ymin) / 1000) * DOM.canvas.height;
  
  let color = '#fff';
  let colorRgb = '255, 255, 255';
  if (pothole.severity === 'Small') {
    color = varValue('--severity-small');
    colorRgb = varValueRgb('--severity-small-rgb');
  } else if (pothole.severity === 'Medium') {
    color = varValue('--severity-medium');
    colorRgb = varValueRgb('--severity-medium-rgb');
  } else if (pothole.severity === 'Large') {
    color = varValue('--severity-large');
    colorRgb = varValueRgb('--severity-large-rgb');
  }

  // Draw Fill
  ctx.fillStyle = isSelected ? `rgba(${colorRgb}, 0.25)` : `rgba(${colorRgb}, 0.08)`;
  ctx.fillRect(x, y, w, h);
  
  // Draw Border
  ctx.strokeStyle = color;
  ctx.lineWidth = isSelected ? 3 : 2;
  if (isSelected) {
    ctx.setLineDash([]);
  } else {
    ctx.setLineDash([6, 4]);
  }
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]); // Reset dash

  // Draw Label tag
  const labelText = `Pothole [${pothole.severity}] ${pothole.confidence}%`;
  ctx.font = "bold 10px 'Inter', sans-serif";
  const textWidth = ctx.measureText(labelText).width;
  
  // Tag box
  ctx.fillStyle = color;
  ctx.fillRect(x - (isSelected ? 1.5 : 0), y - 18, textWidth + 12, 18);
  
  // Tag text
  ctx.fillStyle = '#05070d';
  ctx.fillText(labelText, x + 6, y - 5);
  
  // Draw resize handles if selected
  if (isSelected) {
    drawResizeHandles(x, y, w, h);
  }
}

function drawResizeHandles(x, y, w, h) {
  const handleSize = 6;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1.5;
  
  // Corner points
  const points = [
    { x: x, y: y },         // TL (0)
    { x: x + w, y: y },     // TR (1)
    { x: x + w, y: y + h }, // BR (2)
    { x: x, y: y + h }      // BL (3)
  ];
  
  points.forEach(pt => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, handleSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

function drawTempBox() {
  const x = state.drawStart.x;
  const y = state.drawStart.y;
  const w = state.drawCurrent.x - state.drawStart.x;
  const h = state.drawCurrent.y - state.drawStart.y;
  
  ctx.strokeStyle = '#00f2fe';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0, 242, 254, 0.15)';
  ctx.fillRect(x, y, w, h);
  ctx.setLineDash([]);
}

// Helpers to get CSS variable values
function varValue(varName) {
  return getComputedStyle(document.body).getPropertyValue(varName).trim();
}
function varValueRgb(varName) {
  // Returns raw numbers e.g. "255, 65, 108"
  return getComputedStyle(document.body).getPropertyValue(varName).trim() || '255, 255, 255';
}

// --- Canvas Interactions (Mouse Move, Drag, Resize, Draw) ---
function getCanvasMousePos(e) {
  const rect = DOM.canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

function handleCanvasTouchStart(e) {
  if (e.touches.length === 1) {
    const touch = e.touches[0];
    const mouseEvent = {
      clientX: touch.clientX,
      clientY: touch.clientY
    };
    handleCanvasMouseDown(mouseEvent);
  }
}

function handleCanvasTouchMove(e) {
  if (e.touches.length === 1) {
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = {
      clientX: touch.clientX,
      clientY: touch.clientY
    };
    handleCanvasMouseMove(mouseEvent);
  }
}

function handleCanvasTouchEnd() {
  handleCanvasMouseUp();
}

function handleCanvasMouseDown(e) {
  const pos = getCanvasMousePos(e);
  
  if (state.activeTool === 'draw') {
    state.isDrawing = true;
    state.drawStart = pos;
    state.drawCurrent = pos;
    return;
  }
  
  // Tool = Select
  // 1. Check if clicking a handle on a selected box
  if (state.selectedBoxId) {
    const selectedPothole = state.potholes.find(p => p.id === state.selectedBoxId);
    if (selectedPothole) {
      const handleIndex = checkHandleCollision(pos, selectedPothole);
      if (handleIndex !== -1) {
        state.isResizing = true;
        state.resizeHandleIndex = handleIndex;
        return;
      }
    }
  }
  
  // 2. Check if clicking inside any box
  const clickedPothole = checkInsideBoxCollision(pos);
  if (clickedPothole) {
    state.selectedBoxId = clickedPothole.id;
    state.isDragging = true;
    state.dragStart = pos;
    // Deep copy coords
    state.boxDragStartCoords = [...clickedPothole.box_2d];
    
    // Highlight list item
    updateUI(false); // Update list and details only, don't fully reload canvas
    drawCanvas();
    return;
  }
  
  // Clicked empty canvas space - Deselect
  state.selectedBoxId = null;
  updateUI(false);
  drawCanvas();
}

function handleCanvasMouseMove(e) {
  if (!state.currentImageElement) return;
  const rect = DOM.canvas.getBoundingClientRect();
  
  // Check boundary check
  const isInsideCanvas = (
    e.clientX >= rect.left && e.clientX <= rect.right &&
    e.clientY >= rect.top && e.clientY <= rect.bottom
  );
  
  if (!isInsideCanvas && !state.isDrawing && !state.isDragging && !state.isResizing) {
    return;
  }
  
  // Calculate relative canvas coords
  const pos = {
    x: Math.max(0, Math.min(e.clientX - rect.left, DOM.canvas.width)),
    y: Math.max(0, Math.min(e.clientY - rect.top, DOM.canvas.height))
  };

  // Cursor styling
  if (!state.isDrawing && !state.isDragging && !state.isResizing) {
    let cursor = 'default';
    if (state.selectedBoxId) {
      const selected = state.potholes.find(p => p.id === state.selectedBoxId);
      if (selected && checkHandleCollision(pos, selected) !== -1) {
        cursor = 'pointer';
      }
    }
    if (cursor === 'default' && checkInsideBoxCollision(pos)) {
      cursor = 'move';
    }
    if (state.activeTool === 'draw') {
      cursor = 'crosshair';
    }
    DOM.canvas.style.cursor = cursor;
  }

  // Active Action logic
  if (state.isDrawing) {
    state.drawCurrent = pos;
    drawCanvas();
  } else if (state.isDragging && state.selectedBoxId) {
    const selected = state.potholes.find(p => p.id === state.selectedBoxId);
    if (selected) {
      // Calculate delta in normalized coordinates (0-1000)
      const dxNormalized = ((pos.x - state.dragStart.x) / DOM.canvas.width) * 1000;
      const dyNormalized = ((pos.y - state.dragStart.y) / DOM.canvas.height) * 1000;
      
      let [ymin, xmin, ymax, xmax] = state.boxDragStartCoords;
      
      // Calculate new coords and clamp to [0-1000]
      const w = xmax - xmin;
      const h = ymax - ymin;
      
      let newXmin = Math.max(0, Math.min(1000 - w, xmin + dxNormalized));
      let newYmin = Math.max(0, Math.min(1000 - h, ymin + dyNormalized));
      
      selected.box_2d = [
        Math.round(newYmin),
        Math.round(newXmin),
        Math.round(newYmin + h),
        Math.round(newXmin + w)
      ];
      
      drawCanvas();
      updateInventoryUI(false);
    }
  } else if (state.isResizing && state.selectedBoxId) {
    const selected = state.potholes.find(p => p.id === state.selectedBoxId);
    if (selected) {
      let [ymin, xmin, ymax, xmax] = selected.box_2d;
      
      // Target handle mouse position normalized
      const targetX = Math.round((pos.x / DOM.canvas.width) * 1000);
      const targetY = Math.round((pos.y / DOM.canvas.height) * 1000);
      
      // Handle modification mapping
      if (state.resizeHandleIndex === 0) { // TL
        xmin = Math.min(xmax - 50, Math.max(0, targetX));
        ymin = Math.min(ymax - 50, Math.max(0, targetY));
      } else if (state.resizeHandleIndex === 1) { // TR
        xmax = Math.max(xmin + 50, Math.min(1000, targetX));
        ymin = Math.min(ymax - 50, Math.max(0, targetY));
      } else if (state.resizeHandleIndex === 2) { // BR
        xmax = Math.max(xmin + 50, Math.min(1000, targetX));
        ymax = Math.max(ymin + 50, Math.min(1000, targetY));
      } else if (state.resizeHandleIndex === 3) { // BL
        xmin = Math.min(xmax - 50, Math.max(0, targetX));
        ymax = Math.max(ymin + 50, Math.min(1000, targetY));
      }
      
      selected.box_2d = [ymin, xmin, ymax, xmax];
      drawCanvas();
      updateInventoryUI(false);
    }
  }
}

function handleCanvasMouseUp(e) {
  if (state.isDrawing) {
    state.isDrawing = false;
    const x1 = state.drawStart.x;
    const y1 = state.drawStart.y;
    const x2 = state.drawCurrent.x;
    const y2 = state.drawCurrent.y;
    
    // Check if the drawn box is large enough to create (min width/height 15px)
    if (Math.abs(x2 - x1) > 15 && Math.abs(y2 - y1) > 15) {
      const xmin = Math.round((Math.min(x1, x2) / DOM.canvas.width) * 1000);
      const xmax = Math.round((Math.max(x1, x2) / DOM.canvas.width) * 1000);
      const ymin = Math.round((Math.min(y1, y2) / DOM.canvas.height) * 1000);
      const ymax = Math.round((Math.max(y1, y2) / DOM.canvas.height) * 1000);
      
      // Calculate approximate size based on vertical depth representation
      const sizePct = (xmax - xmin) / 10;
      let severity = 'Small';
      if (sizePct > 35) severity = 'Large';
      else if (sizePct > 15) severity = 'Medium';
      
      const newPothole = {
        id: 'pot_manual_' + Date.now(),
        box_2d: [ymin, xmin, ymax, xmax],
        severity: severity,
        confidence: 100, // Custom placed is 100% confidence
        description: 'Manually placed road defect.'
      };
      
      state.potholes.push(newPothole);
      state.selectedBoxId = newPothole.id;
      
      // Switch back to select tool
      setTool('select');
      updateUI();
      updateCanvasStatus("Pothole manually added.");
    } else {
      drawCanvas();
    }
  }
  
  if (state.isDragging || state.isResizing) {
    state.isDragging = false;
    state.isResizing = false;
    state.resizeHandleIndex = null;
    state.boxDragStartCoords = null;
    updateUI(false); // Recalculate metrics and update lists
  }
}

// Double click to insert default box at position
function handleCanvasDblClick(e) {
  if (state.activeTool !== 'draw') return;
  const pos = getCanvasMousePos(e);
  
  // normalized size of 80x80 pixels
  const wNormalized = 100;
  const hNormalized = 80;
  const targetX = Math.round((pos.x / DOM.canvas.width) * 1000);
  const targetY = Math.round((pos.y / DOM.canvas.height) * 1000);
  
  const xmin = Math.max(0, Math.min(1000 - wNormalized, targetX - wNormalized / 2));
  const ymin = Math.max(0, Math.min(1000 - hNormalized, targetY - hNormalized / 2));
  
  const newPothole = {
    id: 'pot_manual_' + Date.now(),
    box_2d: [ymin, xmin, ymin + hNormalized, xmin + wNormalized],
    severity: 'Medium',
    confidence: 100,
    description: 'Manually placed road defect.'
  };
  
  state.potholes.push(newPothole);
  state.selectedBoxId = newPothole.id;
  setTool('select');
  updateUI();
  updateCanvasStatus("Pothole placed.");
}

// Collision checkers
function checkHandleCollision(pos, pothole) {
  const [ymin, xmin, ymax, xmax] = pothole.box_2d;
  const x = (xmin / 1000) * DOM.canvas.width;
  const y = (ymin / 1000) * DOM.canvas.height;
  const w = ((xmax - xmin) / 1000) * DOM.canvas.width;
  const h = ((ymax - ymin) / 1000) * DOM.canvas.height;
  
  const points = [
    { x: x, y: y },         // TL (0)
    { x: x + w, y: y },     // TR (1)
    { x: x + w, y: y + h }, // BR (2)
    { x: x, y: y + h }      // BL (3)
  ];
  
  const tolerance = 8; // Collision pixel radius
  for (let i = 0; i < points.length; i++) {
    const dx = pos.x - points[i].x;
    const dy = pos.y - points[i].y;
    if (Math.sqrt(dx * dx + dy * dy) <= tolerance) {
      return i;
    }
  }
  return -1;
}

function checkInsideBoxCollision(pos) {
  // Loop backwards to select topmost drawn boxes first
  for (let i = state.potholes.length - 1; i >= 0; i--) {
    const pothole = state.potholes[i];
    const [ymin, xmin, ymax, xmax] = pothole.box_2d;
    const x = (xmin / 1000) * DOM.canvas.width;
    const y = (ymin / 1000) * DOM.canvas.height;
    const w = ((xmax - xmin) / 1000) * DOM.canvas.width;
    const h = ((ymax - ymin) / 1000) * DOM.canvas.height;
    
    if (pos.x >= x && pos.x <= x + w && pos.y >= y && pos.y <= y + h) {
      return pothole;
    }
  }
  return null;
}

// --- Active Tool Control ---
function setTool(toolName) {
  state.activeTool = toolName;
  if (toolName === 'select') {
    DOM.toolSelect.classList.add('active');
    DOM.toolDraw.classList.remove('active');
    updateCanvasStatus("Selection tool active.");
  } else {
    DOM.toolSelect.classList.remove('active');
    DOM.toolDraw.classList.add('active');
    updateCanvasStatus("Click & drag to draw pothole boxes.");
  }
}

// --- Delete & Clear Operations ---
function deleteSelectedPothole() {
  if (!state.selectedBoxId) return;
  state.potholes = state.potholes.filter(p => p.id !== state.selectedBoxId);
  state.selectedBoxId = null;
  updateUI();
  updateCanvasStatus("Deleted selected pothole.");
}

function clearAllPotholes() {
  if (confirm("Are you sure you want to clear all pothole detections?")) {
    state.potholes = [];
    state.selectedBoxId = null;
    updateUI();
    updateCanvasStatus("Cleared all detections.");
  }
}

// --- Dynamic Interface Rendering (UI Synchronization) ---
function updateUI(redrawImg = true) {
  // Sync pothole count badge
  DOM.potholeCount.textContent = state.potholes.length;
  
  // Enable actions based on pothole count
  const hasPotholes = state.potholes.length > 0;
  DOM.btnDownloadReport.disabled = !hasPotholes;
  DOM.btnShareReport.disabled = !hasPotholes;
  
  // Tool state check
  DOM.btnDeleteSelected.disabled = !state.selectedBoxId;

  // Redraw Canvas if specified
  if (redrawImg) {
    drawCanvas();
  }

  // Update Inventory List Panel
  updateInventoryUI(redrawImg);

  // Compute Metrics & Severity Index
  const metrics = calculateMetrics();
  updateMetricsDashboard(metrics);

  // Generate repair recommendations
  updateAdvisorReport(metrics);
}

// Update the left inventory panel
function updateInventoryUI(redrawCanvasNeeded) {
  if (state.potholes.length === 0) {
    DOM.inventoryList.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-circle-info"></i>
        <p>No potholes detected yet. Upload an image or select a sample above.</p>
      </div>
    `;
    return;
  }

  let html = '';
  state.potholes.forEach((pothole, index) => {
    const isSelected = pothole.id === state.selectedBoxId;
    let badgeClass = 'text-success';
    if (pothole.severity === 'Medium') badgeClass = 'text-warning';
    else if (pothole.severity === 'Large') badgeClass = 'text-danger';

    const widthPx = pothole.box_2d[3] - pothole.box_2d[1];
    const heightPx = pothole.box_2d[2] - pothole.box_2d[0];

    html += `
      <div class="inventory-item ${isSelected ? 'selected' : ''}" 
           style="--border-color: var(--severity-${pothole.severity.toLowerCase()})" 
           onclick="selectPotholeFromList('${pothole.id}')">
        <div class="item-meta">
          <span class="item-title"><i class="fa-solid fa-circle ${badgeClass}"></i> Pothole #${index + 1} (${pothole.severity})</span>
          <span class="item-details">Size: ${widthPx}x${heightPx} px | Conf: ${pothole.confidence}%</span>
        </div>
        <div class="item-actions">
          <select onchange="updatePotholeSeverity('${pothole.id}', this.value)" onclick="event.stopPropagation()" style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.1); color:#fff; border-radius:4px; font-size:0.75rem;">
            <option value="Small" ${pothole.severity === 'Small' ? 'selected' : ''}>Small</option>
            <option value="Medium" ${pothole.severity === 'Medium' ? 'selected' : ''}>Medium</option>
            <option value="Large" ${pothole.severity === 'Large' ? 'selected' : ''}>Large</option>
          </select>
          <button class="btn-icon" onclick="deletePotholeFromList('${pothole.id}', event)" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    `;
  });

  DOM.inventoryList.innerHTML = html;
}

// Inter-component selection
window.selectPotholeFromList = function(id) {
  state.selectedBoxId = id;
  // Trigger redraw and sidebar select
  updateUI(true);
};

window.updatePotholeSeverity = function(id, newSeverity) {
  const selected = state.potholes.find(p => p.id === id);
  if (selected) {
    selected.severity = newSeverity;
    updateUI(true);
  }
};

window.deletePotholeFromList = function(id, e) {
  e.stopPropagation();
  state.potholes = state.potholes.filter(p => p.id !== id);
  if (state.selectedBoxId === id) state.selectedBoxId = null;
  updateUI(true);
  updateCanvasStatus("Deleted pothole.");
};

// --- Computations: Metrics & Damage Index ---
function calculateMetrics() {
  const counts = { Small: 0, Medium: 0, Large: 0 };
  state.potholes.forEach(p => {
    counts[p.severity]++;
  });

  const total = state.potholes.length;
  
  // Damage Score calculation (Damage Index 0 - 100)
  // Weights: Small = 10, Medium = 30, Large = 60
  let rawScore = (counts.Small * 10) + (counts.Medium * 30) + (counts.Large * 65);
  // Cap at 100
  const damageScore = Math.min(100, rawScore);

  return {
    counts,
    total,
    damageScore
  };
}

function updateMetricsDashboard(metrics) {
  // 1. Score text and gauge color
  DOM.damageScore.textContent = metrics.damageScore;
  
  // Radial Gauge fill (Circumference of r=40 is ~251.2)
  const offset = 251.2 - (251.2 * metrics.damageScore) / 100;
  DOM.damageGauge.style.strokeDashoffset = offset;
  
  let statusText = 'Excellent';
  let descText = 'The road surface shows minimal or no pothole damage. Safe for transit.';
  let gaugeColor = 'var(--severity-small)';
  
  if (metrics.damageScore > 75) {
    statusText = 'Critical Failure';
    descText = 'Severe road damage detected with high risks of tire damage, axle failure, and accidents. Repair immediately.';
    gaugeColor = 'var(--severity-large)';
  } else if (metrics.damageScore > 40) {
    statusText = 'Moderate Deterioration';
    descText = 'Multiple potholes present. Deterioration is active and will accelerate. Maintenance scheduled soon.';
    gaugeColor = 'var(--severity-medium)';
  } else if (metrics.damageScore > 0) {
    statusText = 'Minor Damage';
    descText = 'Isolated minor surface defects detected. Low risk, but should be filled to prevent enlargement during rain.';
    gaugeColor = 'var(--severity-small)';
  }
  
  DOM.damageGauge.style.stroke = gaugeColor;
  DOM.damageStatus.textContent = statusText;
  DOM.damageStatus.className = 'legend-status ' + 
    (metrics.damageScore > 75 ? 'text-danger' : (metrics.damageScore > 40 ? 'text-warning' : 'text-success'));
  DOM.damageDesc.textContent = descText;

  // 2. Breakdown progress bars
  DOM.countSmall.textContent = metrics.counts.Small;
  DOM.countMedium.textContent = metrics.counts.Medium;
  DOM.countLarge.textContent = metrics.counts.Large;

  const maxCount = Math.max(1, metrics.counts.Small, metrics.counts.Medium, metrics.counts.Large);
  DOM.barSmall.style.width = ((metrics.counts.Small / maxCount) * 100) + '%';
  DOM.barMedium.style.width = ((metrics.counts.Medium / maxCount) * 100) + '%';
  DOM.barLarge.style.width = ((metrics.counts.Large / maxCount) * 100) + '%';
}

// --- Dynamic Advisor Report Generator ---
function updateAdvisorReport(metrics) {
  if (metrics.total === 0) {
    DOM.analysisAlert.className = "alert-box";
    DOM.analysisAlert.innerHTML = '<i class="fa-solid fa-shield-halved"></i> <span>No road damage detected. Upload an image to analyze.</span>';
    DOM.analysisSummaryText.textContent = "Waiting for road inspection data. Once potholes are identified, the AI will provide a breakdown of the structural integrity, deterioration risks, and prioritize critical repair sites.";
    DOM.statRisk.textContent = "None";
    DOM.statSafety.textContent = "Safe";
    DOM.statSafety.className = "stat-val text-success";
    
    // Repair Steps empty
    DOM.repairMethodTitle.textContent = "Recommended Repair Strategy";
    DOM.repairMethodDesc.textContent = "Select a pothole or detect defects to generate a step-by-step repair instruction manual.";
    DOM.repairStepsList.innerHTML = '<li class="empty-steps-item">No active repair steps. Please run detection.</li>';
    
    // Cost empty
    DOM.costTableBody.innerHTML = `
      <tr>
        <td colspan="3" class="text-center text-muted">No repair costs computed yet.</td>
      </tr>
    `;
    DOM.totalCostVal.textContent = '₹0';
    return;
  }

  // 1. Generate Summary Tab Content
  let alertClass = 'success';
  let alertIcon = 'fa-circle-check';
  let alertTitle = 'Minor Maintenance Required';
  let riskLevel = 'Low - Surface Wear';
  let safetyLevel = 'Passable';
  let safetyClass = 'text-success';

  if (metrics.counts.Large > 0 || metrics.damageScore > 70) {
    alertClass = 'danger';
    alertIcon = 'fa-triangle-exclamation';
    alertTitle = 'HIGH SAFETY RISK: Urgent Structural Repairs Needed';
    riskLevel = 'Extreme - Sub-base washouts';
    safetyLevel = 'UNSAFE';
    safetyClass = 'text-danger';
  } else if (metrics.counts.Medium > 0 || metrics.damageScore > 30) {
    alertClass = 'warning';
    alertIcon = 'fa-triangle-exclamation';
    alertTitle = 'Active Degradation: Scheduled Repair Required';
    riskLevel = 'Medium - Edge cracking deterioration';
    safetyLevel = 'Caution advised';
    safetyClass = 'text-warning';
  }

  DOM.analysisAlert.className = `alert-box ${alertClass}`;
  DOM.analysisAlert.innerHTML = `<i class="fa-solid ${alertIcon}"></i> <span>${alertTitle}</span>`;
  
  DOM.analysisSummaryText.innerHTML = `
    The inspection analyzed ${metrics.total} road defects with an overall <strong>Damage Index of ${metrics.damageScore}/100</strong>.
    ${metrics.counts.Large > 0 ? 'Severe potholes require excavation and aggregate subgrade base compaction immediately.' : ''}
    ${metrics.counts.Medium > 0 ? 'Medium potholes are actively progressing and require saw-cut edging and asphalt compaction.' : ''}
    ${metrics.counts.Small > 0 ? 'Small potholes can be resolved with cold patch throw-and-roll repairs to avoid expansion.' : ''}
    Water drainage checks should be conducted as moisture pooling accelerates pothole propagation.
  `;
  DOM.statRisk.textContent = riskLevel;
  DOM.statSafety.textContent = safetyLevel;
  DOM.statSafety.className = `stat-val ${safetyClass}`;

  // 2. Generate Repair Guide Tab Content
  let dominantSeverity = 'Small';
  if (metrics.counts.Large > 0) dominantSeverity = 'Large';
  else if (metrics.counts.Medium > 0) dominantSeverity = 'Medium';

  DOM.repairMethodTitle.textContent = `${dominantSeverity}-Scale Patching Protocol`;
  DOM.repairMethodDesc.textContent = `Based on the dominant road damage, the agent suggests the following professional repair workflow:`;

  const steps = CONFIG.DEFAULT_COSTS[dominantSeverity].steps;
  let stepsHtml = '';
  steps.forEach((step, idx) => {
    stepsHtml += `<li class="step-item" data-step="${idx + 1}">${step}</li>`;
  });
  DOM.repairStepsList.innerHTML = stepsHtml;

  // 3. Generate Cost & Materials Tab Content
  let costItems = {};
  
  // Aggregate items across all pothole sizes
  ['Small', 'Medium', 'Large'].forEach(severity => {
    const qty = metrics.counts[severity];
    if (qty > 0) {
      const template = CONFIG.DEFAULT_COSTS[severity];
      template.materials.forEach(mat => {
        if (!costItems[mat.name]) {
          costItems[mat.name] = { qty: 0, price: mat.unitPrice, total: 0 };
        }
        costItems[mat.name].qty += mat.qty * qty;
        costItems[mat.name].total += mat.total * qty;
      });
    }
  });

  let costTableHtml = '';
  let grandTotal = 0;

  Object.keys(costItems).forEach(name => {
    const item = costItems[name];
    grandTotal += item.total;
    costTableHtml += `
      <tr>
        <td>${name}</td>
        <td>${item.qty % 1 === 0 ? item.qty : item.qty.toFixed(1)}</td>
        <td>₹${item.total.toLocaleString('en-IN')}</td>
      </tr>
    `;
  });

  DOM.costTableBody.innerHTML = costTableHtml;
  DOM.totalCostVal.textContent = `₹${grandTotal.toLocaleString('en-IN')}`;
}

// --- Printable PDF Report Generator ---
function generatePDFReport() {
  const metrics = calculateMetrics();
  if (metrics.total === 0) return;

  const currentDemoName = DOM.demoBtns[0].classList.contains('active') ? 'Minor Damage Sample' :
                         DOM.demoBtns[1].classList.contains('active') ? 'Medium Damage Sample' :
                         DOM.demoBtns[2].classList.contains('active') ? 'Severe Damage Sample' : 'Custom Upload';

  let potholeRows = '';
  state.potholes.forEach((p, idx) => {
    potholeRows += `
      <tr>
        <td>Pothole #${idx + 1}</td>
        <td>${p.severity}</td>
        <td>${p.box_2d.join(', ')}</td>
        <td>${p.confidence}%</td>
      </tr>
    `;
  });

  let costRows = '';
  let grandTotal = 0;
  let costItems = {};
  
  ['Small', 'Medium', 'Large'].forEach(severity => {
    const qty = metrics.counts[severity];
    if (qty > 0) {
      const template = CONFIG.DEFAULT_COSTS[severity];
      template.materials.forEach(mat => {
        if (!costItems[mat.name]) {
          costItems[mat.name] = { qty: 0, price: mat.unitPrice, total: 0 };
        }
        costItems[mat.name].qty += mat.qty * qty;
        costItems[mat.name].total += mat.total * qty;
      });
    }
  });

  Object.keys(costItems).forEach(name => {
    const item = costItems[name];
    grandTotal += item.total;
    costRows += `
      <tr>
        <td>${name}</td>
        <td>${item.qty}</td>
        <td>₹${item.total.toLocaleString('en-IN')}</td>
      </tr>
    `;
  });

  let dominantSeverity = 'Small';
  if (metrics.counts.Large > 0) dominantSeverity = 'Large';
  else if (metrics.counts.Medium > 0) dominantSeverity = 'Medium';
  
  let stepsHtml = '';
  CONFIG.DEFAULT_COSTS[dominantSeverity].steps.forEach((step, idx) => {
    stepsHtml += `<li><strong>Step ${idx + 1}:</strong> ${step}</li>`;
  });

  const printHtml = `
    <html>
    <head>
      <title>PotholeGuard AI Report - ${currentDemoName}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 2rem; color: #111; line-height: 1.5; }
        h1 { border-bottom: 2px solid #00f2fe; padding-bottom: 0.5rem; color: #0284c7; }
        h3 { margin-top: 1.5rem; color: #222; }
        table { width: 100%; border-collapse: collapse; margin-top: 0.5rem; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 0.9rem; }
        th { background-color: #f2f2f2; font-weight: bold; }
        ol { padding-left: 20px; font-size: 0.9rem; }
        .footer { font-size: 0.75rem; color: #666; margin-top: 2rem; border-top: 1px solid #ccc; padding-top: 1rem; text-align: center; }
      </style>
    </head>
    <body>
      <h1>PotholeGuard AI Inspection Report</h1>
      <p><strong>Source Road Profile:</strong> ${currentDemoName}</p>
      <p><strong>Date of Inspection:</strong> ${new Date().toLocaleDateString()}</p>
      
      <h3>1. Damage Metrics</h3>
      <table>
        <tr>
          <th>Metric Description</th>
          <th>Analysis Reading</th>
        </tr>
        <tr>
          <td>Total Road Anomalies / Potholes</td>
          <td><strong>${metrics.total} defects</strong></td>
        </tr>
        <tr>
          <td>Road Damage Severity Index (0-100)</td>
          <td><strong>${metrics.damageScore} / 100</strong></td>
        </tr>
        <tr>
          <td>Small Pothole Count</td>
          <td>${metrics.counts.Small}</td>
        </tr>
        <tr>
          <td>Medium Pothole Count</td>
          <td>${metrics.counts.Medium}</td>
        </tr>
        <tr>
          <td>Large/Severe Pothole Count</td>
          <td>${metrics.counts.Large}</td>
        </tr>
      </table>

      <h3>2. Defect Inventory Locations</h3>
      <table>
        <thead>
          <tr>
            <th>Defect Ref</th>
            <th>Severity</th>
            <th>Normalized Coords [ymin, xmin, ymax, xmax]</th>
            <th>AI Model Confidence</th>
          </tr>
        </thead>
        <tbody>
          ${potholeRows}
        </tbody>
      </table>

      <h3>3. Engineering Repair Guidelines</h3>
      <h4>${dominantSeverity}-Scale Patching Protocol:</h4>
      <ol>
        ${stepsHtml}
      </ol>

      <h3>4. Repair Bill of Materials &amp; Cost Analysis</h3>
      <table>
        <thead>
          <tr>
            <th>Required Item</th>
            <th>Quantity</th>
            <th>Subtotal Cost</th>
          </tr>
        </thead>
        <tbody>
          ${costRows}
          <tr style="font-weight:bold; background:#e6f3ff;">
            <td colspan="2" style="text-align:right;">Grand Total Estimated Cost:</td>
            <td style="color: #0284c7;">₹${grandTotal.toLocaleString('en-IN')}</td>
          </tr>
        </tbody>
      </table>
      
      <div class="footer">
        <p>Report dynamically compiled by PotholeGuard AI System. Costing is AI estimated.</p>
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
}

function shareTextReport() {
  const metrics = calculateMetrics();
  if (metrics.total === 0) return;

  const currentDemoName = DOM.demoBtns[0].classList.contains('active') ? 'Minor Damage Sample' :
                         DOM.demoBtns[1].classList.contains('active') ? 'Medium Damage Sample' :
                         DOM.demoBtns[2].classList.contains('active') ? 'Severe Damage Sample' : 'Custom Upload';

  let grandTotal = 0;
  let costItems = {};
  
  ['Small', 'Medium', 'Large'].forEach(severity => {
    const qty = metrics.counts[severity];
    if (qty > 0) {
      const template = CONFIG.DEFAULT_COSTS[severity];
      template.materials.forEach(mat => {
        if (!costItems[mat.name]) {
          costItems[mat.name] = { qty: 0, price: mat.unitPrice, total: 0 };
        }
        costItems[mat.name].qty += mat.qty * qty;
        costItems[mat.name].total += mat.total * qty;
      });
    }
  });

  Object.keys(costItems).forEach(name => {
    grandTotal += costItems[name].total;
  });

  let dominantSeverity = 'Small';
  if (metrics.counts.Large > 0) dominantSeverity = 'Large';
  else if (metrics.counts.Medium > 0) dominantSeverity = 'Medium';

  const summaryText = `🚧 POTHOLEGUARD AI ROAD INSPECTION REPORT 🚧\n` +
    `---------------------------------------------\n` +
    `Road Profile: ${currentDemoName}\n` +
    `Date: ${new Date().toLocaleDateString()}\n` +
    `Total Potholes Detected: ${metrics.total}\n` +
    `Overall Damage Index: ${metrics.damageScore}/100\n` +
    `Estimated Total Repair Cost: ₹${grandTotal.toLocaleString('en-IN')}\n` +
    `Recommended Repair Protocol: ${dominantSeverity}-Scale Patching\n` +
    `---------------------------------------------\n` +
    `Generated by PotholeGuard AI Systems. Costing is AI estimated.`;

  navigator.clipboard.writeText(summaryText)
    .then(() => {
      updateCanvasStatus("Report copied to clipboard!");
      alert("PotholeGuard detailed report summary copied to clipboard! You can now paste and share it anywhere (WhatsApp, Email, Slack, etc.).");
    })
    .catch(err => {
      console.error("Clipboard copy failed: ", err);
    });
}

// --- Loading indicator helper ---
function showLoading(show, message = "Processing...") {
  if (show) {
    DOM.loadingText.textContent = message;
    DOM.loadingOverlay.style.display = 'flex';
  } else {
    DOM.loadingOverlay.style.display = 'none';
  }
}

function updateCanvasStatus(msg) {
  DOM.canvasStatus.textContent = msg;
}

// Start Application
window.onload = init;
