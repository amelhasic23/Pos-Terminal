@echo off
title Enhanced POS Terminal Startup
cd /d "%~dp0"
color 0A

echo.
echo ===================================================
echo 🚀 RESTORAN UNA - ENHANCED POS TERMINAL STARTUP
echo ===================================================
echo.

REM Check if Node.js is installed
echo [1/6] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js not found! Please install Node.js first.
    echo    Download from: https://nodejs.org/
    pause
    exit /b 1
)
echo ✅ Node.js is installed

REM Check if required files exist
echo.
echo [2/6] Checking required files...
if not exist "server.js" (
    echo ❌ server.js not found!
    pause
    exit /b 1
)
echo ✅ server.js found

if not exist "package.json" (
    echo ❌ package.json not found!
    pause
    exit /b 1
)
echo ✅ package.json found

if not exist "port-manager.js" (
    echo ❌ port-manager.js not found!
    pause
    exit /b 1
)
echo ✅ port-manager.js found

REM Kill existing Node processes on common ports
echo.
echo [3/6] Cleaning up existing processes...
taskkill /F /IM node.exe >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Existing Node processes terminated
) else (
    echo ℹ️  No existing Node processes found
)

REM Wait for ports to be released
echo.
echo [4/6] Waiting for ports to be released...
timeout /t 3 /nobreak >nul

REM Check if dependencies are installed
echo.
echo [5/6] Checking dependencies...
if not exist "node_modules" (
    echo ⚠️  node_modules not found, installing dependencies...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Failed to install dependencies!
        pause
        exit /b 1
    )
    echo ✅ Dependencies installed
) else (
    echo ✅ Dependencies already installed
)

REM Start the servers
echo.
echo [6/6] Starting POS Terminal servers...
echo.
echo 🌟 Starting Main Server on port 3000...

REM Start main server
start "POS Main Server" cmd /c "node server.js & pause"

REM Wait a bit before starting CORS proxy
timeout /t 5 /nobreak >nul

echo 🌟 Starting CORS Proxy on port 3001...

REM Start CORS proxy server
start "CORS Proxy Server" cmd /c "node cors-proxy-server.js & pause"

REM Wait for servers to start
timeout /t 8 /nobreak >nul

echo.
echo ===================================================
echo ✅ POS TERMINAL STARTUP COMPLETE!
echo ===================================================
echo.
echo 🌐 Main Interface:     http://localhost:3000
echo 🔄 CORS Proxy:        http://localhost:3001
echo 📱 Mobile Access:      http://YOUR-IP:3000
echo.
echo 💡 Both servers are now running in separate windows
echo    Close this window when you want to stop both servers
echo.

REM Try to open main interface in browser
echo 🌐 Opening main interface...
start "" "http://localhost:3000"

echo.
echo Press any key to stop all servers and exit...
pause >nul

REM Kill all Node processes when user presses a key
echo.
echo 🛑 Stopping servers...
taskkill /F /IM node.exe >nul 2>&1
echo ✅ All servers stopped

echo.
echo Goodbye! 👋
timeout /t 2 >nul