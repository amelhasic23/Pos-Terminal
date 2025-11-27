@echo off
title Loyverse CORS Proxy - Smart Launcher
color 0A
cls

echo.
echo ████████████████████████████████████████████████████
echo █                                                  █
echo █        LOYVERSE CORS PROXY - SMART LAUNCHER      █
echo █                                                  █
echo █  🔍 Auto-detects Node.js                        █
echo █  📦 Auto-installs if needed                     █
echo █  🚀 Launches server automatically               █
echo █                                                  █
echo ████████████████████████████████████████████████████
echo.

set "SCRIPT_DIR=%~dp0"
set "NODEJS_DIR=%SCRIPT_DIR%nodejs"
set "SERVER_FILE=%SCRIPT_DIR%cors-proxy-server.js"

echo [STEP 1] Checking system requirements...
echo.

:: Check if server file exists
if not exist "%SERVER_FILE%" (
    echo ❌ ERROR: cors-proxy-server.js not found!
    echo    Please ensure the server file is in the same directory.
    echo    Expected location: %SERVER_FILE%
    echo.
    pause
    exit /b 1
)

:: Check if Node.js is installed system-wide
echo 🔍 Checking for Node.js installation...
node --version >nul 2>&1
if %errorlevel% equ 0 (
    for /f "tokens=*" %%i in ('node --version 2^>nul') do set NODE_VERSION=%%i
    echo ✅ Found system Node.js: %NODE_VERSION%
    echo 🚀 Using system Node.js to launch server...
    echo.
    goto :launch_with_system_node
) else (
    echo ⚠️  System Node.js not found
)

:: Check for portable Node.js
echo 🔍 Checking for portable Node.js...
if exist "%NODEJS_DIR%\node.exe" (
    echo ✅ Found portable Node.js: %NODEJS_DIR%
    echo 🚀 Using portable Node.js to launch server...
    echo.
    goto :launch_with_portable_node
) else (
    echo ⚠️  Portable Node.js not found
)

:: Need to install portable Node.js
echo.
echo [STEP 2] Installing portable Node.js...
echo 📦 Downloading and installing Node.js (this may take a moment)...
echo.

:: Create temp directory
if not exist "temp" mkdir temp

:: Download Node.js
echo Downloading Node.js v18.17.0...
powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; try { Write-Host 'Starting download...'; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v18.17.0/node-v18.17.0-win-x64.zip' -OutFile 'temp\nodejs.zip' -TimeoutSec 60; Write-Host 'Download completed'; } catch { Write-Host 'Download failed:' $_.Exception.Message; exit 1 } }"

if not exist "temp\nodejs.zip" (
    echo ❌ Failed to download Node.js
    echo    Please check your internet connection and try again.
    echo    Or manually install Node.js from: https://nodejs.org
    echo.
    rmdir /s /q temp 2>nul
    pause
    exit /b 1
)

:: Extract Node.js
echo 📦 Extracting Node.js...
powershell -Command "try { Expand-Archive -Path 'temp\nodejs.zip' -DestinationPath 'temp\' -Force; Write-Host 'Extraction completed' } catch { Write-Host 'Extraction failed:' $_.Exception.Message; exit 1 }"

if not exist "temp\node-v18.17.0-win-x64" (
    echo ❌ Failed to extract Node.js
    rmdir /s /q temp 2>nul
    pause
    exit /b 1
)

:: Move to nodejs directory
echo 📁 Installing to %NODEJS_DIR%...
if not exist "%NODEJS_DIR%" mkdir "%NODEJS_DIR%"
xcopy "temp\node-v18.17.0-win-x64\*" "%NODEJS_DIR%\" /E /Y /Q >nul

:: Cleanup
rmdir /s /q temp 2>nul

:: Verify installation
if exist "%NODEJS_DIR%\node.exe" (
    echo ✅ Portable Node.js installed successfully!
    echo 📍 Location: %NODEJS_DIR%
    echo.
    goto :launch_with_portable_node
) else (
    echo ❌ Failed to install portable Node.js
    pause
    exit /b 1
)

:launch_with_system_node
echo [STEP 3] Starting server with system Node.js...
echo 🌐 Server will be available at: http://localhost:3001
echo 🔄 Starting in 3 seconds...
timeout /t 3 >nul

:: Launch server
echo 🚀 Launching Loyverse CORS Proxy Server...
start "Loyverse CORS Proxy Server" cmd /c "node "%SERVER_FILE%" & pause"

:: Wait a moment then open browser
timeout /t 4 >nul
echo 🌐 Opening web interface...
start http://localhost:3001

echo.
echo ✅ Server launched successfully!
echo 💡 The server is running in a separate window
echo 🌐 Web interface: http://localhost:3001
echo.
echo Press any key to exit launcher...
pause >nul
exit /b 0

:launch_with_portable_node
echo [STEP 3] Starting server with portable Node.js...
echo 🌐 Server will be available at: http://localhost:3001
echo 🔄 Starting in 3 seconds...
timeout /t 3 >nul

:: Launch server with portable Node.js
echo 🚀 Launching Loyverse CORS Proxy Server...
start "Loyverse CORS Proxy Server" cmd /c ""%NODEJS_DIR%\node.exe" "%SERVER_FILE%" & pause"

:: Wait a moment then open browser
timeout /t 4 >nul
echo 🌐 Opening web interface...
start http://localhost:3001

echo.
echo ✅ Server launched successfully!
echo 💡 The server is running in a separate window  
echo 🌐 Web interface: http://localhost:3001
echo.
echo Press any key to exit launcher...
pause >nul
exit /b 0
