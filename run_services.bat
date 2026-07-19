@echo off
title RoadGuard AI Launcher
echo ===================================================
echo             RoadGuard AI Launcher Script
echo ===================================================
echo.

:: Check for Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python was not found on your system PATH.
    echo Please install Python 3.8+ and check "Add Python to PATH" during setup.
    pause
    exit /b 1
)

:: Check for Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js / npm was not found on your system PATH.
    echo Please install Node.js from https://nodejs.org/ before continuing.
    pause
    exit /b 1
)

echo [STEP 1/3] Installing Python Backend dependencies...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [WARNING] Some Python dependencies failed to install. 
    echo We will attempt to proceed, but please verify requirements.txt manually.
)
echo.

echo [STEP 2/3] Installing React Frontend npm packages...
cd frontend
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Frontend npm installation failed.
    cd ..
    pause
    exit /b 1
)
cd ..
echo.

echo [STEP 3/3] Launching backend (FastAPI) and frontend (React/Vite) servers...
echo.
echo - Starting FastAPI backend (Uvicorn)...
start "RoadGuard Backend (FastAPI)" cmd /k "uvicorn backend.main:app --reload"

echo - Starting Vite React frontend...
cd frontend
start "RoadGuard Frontend (React)" cmd /k "npm run dev"
cd ..

echo.
echo ===================================================
echo             SUCCESSFULLY LAUNCHED!
echo ===================================================
echo Backend API running on: http://127.0.0.1:8000
echo React Dashboard running on: http://localhost:5173
echo.
echo Check the newly opened terminal windows for logs.
echo ===================================================
pause
