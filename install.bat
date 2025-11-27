@echo off
title Loyverse CORS Proxy - Installer v2.0
color 0A
echo.
echo ========================================
echo   Loyverse CORS Proxy - Installer v2.0
echo ========================================
echo.

:: Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [STEP 1] Node.js nije pronađen - preuzimam portable verziju...
    
    :: Create temp directory
    if not exist "temp" mkdir temp
    
    :: Download portable Node.js
    echo Preuzimam Node.js portable...
    powershell -Command "& {[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v18.17.0/node-v18.17.0-win-x64.zip' -OutFile 'temp\nodejs.zip'}"
    
    if exist "temp\nodejs.zip" (
        echo Raspakujem Node.js...
        powershell -Command "Expand-Archive -Path 'temp\nodejs.zip' -DestinationPath 'temp\' -Force"
        
        :: Copy Node.js to local directory
        if not exist "nodejs" mkdir nodejs
        xcopy "temp\node-v18.17.0-win-x64\*" "nodejs\" /E /Y >nul
        
        :: Clean up
        rmdir /s /q temp
        
        echo ✅ Node.js portable instaliran uspješno!
        set "NODE_PATH=%cd%\nodejs\node.exe"
        set "NPM_PATH=%cd%\nodejs\npm.cmd"
    ) else (
        echo ❌ Greška pri preuzimanju Node.js
        pause
        exit /b 1
    )
) else (
    echo ✅ Node.js je već instaliran
    set "NODE_PATH=node"
    set "NPM_PATH=npm"
)

echo.
echo [STEP 2] Instaliram dependencies...
%NPM_PATH% install pkg --save-dev

echo.
echo [STEP 3] Kreiram standalone executable...
%NPM_PATH% run build

if exist "loyverse-proxy.exe" (
    echo.
    echo [STEP 4] Kreiram auto-start skripte...
    
    :: Create auto-start batch file
    (
        echo @echo off
        echo title Loyverse CORS Proxy Server
        echo cd /d "%cd%"
        echo echo Pokretam Loyverse CORS Proxy Server...
        echo start "Loyverse Proxy" /min "%cd%\loyverse-proxy.exe"
        echo echo Server je pokrenut u pozadini
        echo timeout /t 3 ^>nul
        echo start http://localhost:3001
        echo exit
    ) > start-loyverse-proxy.bat
    
    :: Create system startup script
    (
        echo @echo off
        echo cd /d "%cd%"
        echo "%cd%\loyverse-proxy.exe" ^>nul 2^>^&1
    ) > loyverse-proxy-service.bat
    
    :: Create installer for startup
    (
        echo @echo off
        echo echo Instaliram Loyverse Proxy u Windows Startup...
        echo copy "%cd%\loyverse-proxy-service.bat" "%%APPDATA%%\Microsoft\Windows\Start Menu\Programs\Startup\" ^>nul
        echo echo ✅ Loyverse Proxy će se automatski pokretati sa Windows-om
        echo pause
    ) > install-startup.bat
    
    echo ✅ Standalone executable kreiran: loyverse-proxy.exe
    echo ✅ Auto-start skripte kreirane
    echo.
    echo ========================================
    echo           INSTALACIJA ZAVRŠENA
    echo ========================================
    echo.
    echo Opcije pokretanja:
    echo 1. Ručno: loyverse-proxy.exe
    echo 2. Auto-start: start-loyverse-proxy.bat  
    echo 3. Windows Startup: install-startup.bat
    echo.
    echo Web interface: http://localhost:3001
    echo ========================================
    echo.
    
    :: Auto-start the server
    echo Pokretam server automatski...
    start "Loyverse Proxy" /min loyverse-proxy.exe
    timeout /t 2 >nul
    start http://localhost:3001
    
) else (
    echo ❌ Greška pri kreiranju executable fajla
    pause
    exit /b 1
)

echo.
echo Pritisnite bilo koji taster za zatvaranje...
pause >nul
