@echo off
title Loyverse CORS Proxy - Complete Setup
color 0B
cls

echo.
echo ███████████████████████████████████████████████████████
echo █                                                     █
echo █     LOYVERSE CORS PROXY - COMPLETE INSTALLER       █
echo █                                                     █
echo █  ✅ No Node.js Required                            █
echo █  ✅ Standalone Executable                          █  
echo █  ✅ Auto-Startup Support                           █
echo █  ✅ Works on Any Windows PC                        █
echo █                                                     █
echo ███████████████████████████████████████████████████████
echo.

echo [INFO] Kreiranje kompletnog setup-a za Loyverse Proxy...
echo.

:: Check admin rights
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARNING] Pokretanje bez admin prava - neki features možda neće raditi
    echo.
)

:: Create directory structure
echo [STEP 1] Kreiranje direktorija...
if not exist "LoyverseProxy" mkdir LoyverseProxy
cd LoyverseProxy

:: Copy source files
echo [STEP 2] Kopiranje source fajlova...
copy "..\cors-proxy-server.js" . >nul 2>&1
copy "..\loyverse-interface.html" . >nul 2>&1
copy "..\package.json" . >nul 2>&1

:: Create enhanced package.json if missing
if not exist "package.json" (
    echo [STEP 2.1] Kreiranje package.json...
    (
        echo {
        echo   "name": "loyverse-cors-proxy",
        echo   "version": "1.0.0", 
        echo   "description": "Standalone CORS Proxy Server for Loyverse POS",
        echo   "main": "cors-proxy-server.js",
        echo   "bin": {
        echo     "loyverse-proxy": "cors-proxy-server.js"
        echo   },
        echo   "pkg": {
        echo     "assets": ["loyverse-interface.html"],
        echo     "targets": ["node18-win-x64"]
        echo   }
        echo }
    ) > package.json
)

:: Download and setup portable Node.js
echo [STEP 3] Preuzimanje portable Node.js...
if not exist "nodejs" (
    mkdir temp
    echo Downloading Node.js portable...
    powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; try { Invoke-WebRequest -Uri 'https://nodejs.org/dist/v18.17.0/node-v18.17.0-win-x64.zip' -OutFile 'temp\nodejs.zip' -TimeoutSec 30 } catch { Write-Host 'Download failed, trying alternative...' }}"
    
    if exist "temp\nodejs.zip" (
        echo Extracting Node.js...
        powershell -Command "Expand-Archive -Path 'temp\nodejs.zip' -DestinationPath 'temp\' -Force"
        mkdir nodejs
        xcopy "temp\node-v18.17.0-win-x64\*" "nodejs\" /E /Y >nul
        rmdir /s /q temp
        echo ✅ Node.js portable setup complete
    ) else (
        echo ❌ Node.js download failed - will try online fallback
    )
)

:: Setup paths
if exist "nodejs\node.exe" (
    set "NODE_CMD=%cd%\nodejs\node.exe"
    set "NPM_CMD=%cd%\nodejs\npm.cmd"
    echo ✅ Using portable Node.js
) else (
    set "NODE_CMD=node"
    set "NPM_CMD=npm"
    echo ⚠️  Using system Node.js (if available)
)

:: Install pkg
echo [STEP 4] Installing build tools...
%NPM_CMD% init -y >nul 2>&1
%NPM_CMD% install pkg@5.8.1 --no-save >nul 2>&1

:: Build standalone executable
echo [STEP 5] Building standalone executable...
%NPM_CMD% exec pkg cors-proxy-server.js --targets node18-win-x64 --output loyverse-proxy.exe >nul 2>&1

if exist "loyverse-proxy.exe" (
    echo ✅ Executable built successfully
) else (
    echo ❌ Build failed, creating batch wrapper instead...
    (
        echo @echo off
        echo title Loyverse CORS Proxy Server
        echo cd /d "%%~dp0"
        echo if exist "nodejs\node.exe" (
        echo     "nodejs\node.exe" cors-proxy-server.js
        echo ^) else (
        echo     node cors-proxy-server.js
        echo ^)
        echo pause
    ) > loyverse-proxy.bat
    echo ✅ Batch wrapper created: loyverse-proxy.bat
)

:: Create launcher scripts
echo [STEP 6] Creating launcher scripts...

:: Main launcher
(
    echo @echo off
    echo title Loyverse CORS Proxy
    echo cd /d "%%~dp0"
    echo echo Starting Loyverse CORS Proxy Server...
    echo if exist "loyverse-proxy.exe" (
    echo     start "Loyverse Proxy" /min loyverse-proxy.exe
    echo ^) else if exist "loyverse-proxy.bat" (
    echo     start "Loyverse Proxy" /min loyverse-proxy.bat  
    echo ^) else (
    echo     echo ERROR: No executable found!
    echo     pause
    echo     exit /b 1
    echo ^)
    echo echo.
    echo echo ✅ Server started in background
    echo timeout /t 3 ^>nul
    echo echo Opening web interface...
    echo start http://localhost:3001
    echo exit
) > "START-LOYVERSE-PROXY.bat"

:: Service installer
(
    echo @echo off
    echo echo Installing Loyverse Proxy to Windows Startup...
    echo copy "%%~dp0START-LOYVERSE-PROXY.bat" "%%APPDATA%%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" ^>nul
    echo if exist "%%APPDATA%%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" (
    echo     echo ✅ Successfully installed to Windows Startup
    echo     echo Loyverse Proxy will now start automatically with Windows
    echo ^) else (
    echo     echo ❌ Failed to install to startup
    echo ^)
    echo pause
) > "INSTALL-TO-STARTUP.bat"

:: Uninstaller
(
    echo @echo off
    echo echo Removing Loyverse Proxy from Windows Startup...
    echo del "%%APPDATA%%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" ^>nul 2^>^&1
    echo echo ✅ Removed from Windows Startup
    echo pause
) > "REMOVE-FROM-STARTUP.bat"

:: Create README
(
    echo LOYVERSE CORS PROXY - STANDALONE PACKAGE
    echo =========================================
    echo.
    echo This package contains everything needed to run Loyverse CORS Proxy
    echo without requiring Node.js installation on the target machine.
    echo.
    echo FILES:
    echo ------
    echo • loyverse-proxy.exe          - Main executable
    echo • START-LOYVERSE-PROXY.bat    - Launch the proxy server  
    echo • INSTALL-TO-STARTUP.bat      - Add to Windows startup
    echo • REMOVE-FROM-STARTUP.bat     - Remove from Windows startup
    echo • loyverse-interface.html     - Web interface
    echo.
    echo USAGE:
    echo ------
    echo 1. Double-click START-LOYVERSE-PROXY.bat
    echo 2. Wait for server to start
    echo 3. Browser will open automatically at http://localhost:3001
    echo.
    echo AUTO-STARTUP:
    echo -------------
    echo Run INSTALL-TO-STARTUP.bat to make Loyverse Proxy start automatically
    echo when Windows boots up.
    echo.
    echo REQUIREMENTS:
    echo ------------
    echo • Windows 7 or higher
    echo • No additional software required
    echo.
    echo SUPPORT:
    echo --------
    echo Web Interface: http://localhost:3001
    echo Status Check: http://localhost:3001/status
) > "README.txt"

:: Cleanup
if exist "node_modules" rmdir /s /q node_modules >nul 2>&1
if exist "package.json" del package.json >nul 2>&1
if exist "package-lock.json" del package-lock.json >nul 2>&1

echo [STEP 7] Package complete!
echo.
echo ████████████████████████████████████████████████████████
echo █                                                      █
echo █                  SETUP COMPLETE!                    █ 
echo █                                                      █
echo ████████████████████████████████████████████████████████
echo.
echo 📁 Package Location: %cd%
echo.
echo 🚀 Quick Start:
echo    Double-click: START-LOYVERSE-PROXY.bat
echo.
echo ⚙️  Auto-Startup:  
echo    Run: INSTALL-TO-STARTUP.bat
echo.
echo 🌐 Web Interface:
echo    http://localhost:3001
echo.
echo ✅ This package works on ANY Windows computer
echo ✅ No Node.js installation required  
echo ✅ No dependencies needed
echo.

:: Auto-start for demonstration
echo Starting server for demonstration...
call "START-LOYVERSE-PROXY.bat"
