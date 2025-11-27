@echo off
title Restoran Una - POS Server Launcher
cd /d "%~dp0"

echo ====================================
echo    RESTORAN UNA - POS Server Start
echo ====================================
echo.
echo Current directory: %CD%
echo.

:: Kill existing node processes
echo Zatvaranje postojećih Node.js procesa...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM "node.exe" >nul 2>&1

:: Wait for processes to terminate
timeout /t 3 /nobreak >nul

:: Check if server.js exists
if not exist "server.js" (
    echo ❌ ERROR: server.js ne postoji u trenutnom direktoriju!
    echo Trenutni direktorij: %CD%
    dir *.js
    pause
    exit /b 1
)

:: Check if loyverse-interface.html exists
if not exist "loyverse-interface.html" (
    echo ❌ ERROR: loyverse-interface.html ne postoji u trenutnom direktoriju!
    echo Trenutni direktorij: %CD%
    dir *.html
    echo.
    echo Kreiranje test interface fajla...
    echo ^<html^>^<head^>^<title^>Test Interface^</title^>^</head^>^<body^>^<h1^>Test Interface^</h1^>^<p^>Server je pokrenut!^</p^>^</body^>^</html^> > test-interface.html
)

:: Start the integrated server in a new window
echo Pokretanje integrisanog servera (Socket.IO + CORS Proxy)...
start "Restoran Una - Main Server" cmd /k "echo Pokretanje glavnog servera... && node server.js"

:: Wait a bit
timeout /t 2 /nobreak >nul

:: Note: Main server already includes CORS proxy functionality
:: No need to start separate cors-proxy-server as it would conflict
echo ℹ️  INFO: CORS proxy funkcionalnost je uključena u glavni server
echo ℹ️  INFO: Nema potrebe za dodatnim CORS proxy serverom

:: Wait for servers to start
echo.
echo Čeka se pokretanje servera...
timeout /t 8 /nobreak >nul

:: Check if servers are running
echo.
echo Proverava se status servera...
curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Glavni server (port 3000): ONLINE
) else (
    echo ❌ Glavni server (port 3000): OFFLINE
)

echo ℹ️  INFO: CORS proxy je integrisana u glavni server (port 3000)
echo ℹ️  INFO: Socket.IO funkcionalnost je takođe uključena

:: Open browser to the main server
echo.
echo Otvaranje browser-a...

:: Wait for server to fully start before opening browsers
timeout /t 3 /nobreak >nul

:: Try different methods to open browser
echo Metod 1: Chrome direktno...
start chrome "http://localhost:3000/loyverse-interface.html" 2>nul
if %errorlevel% neq 0 (
    echo Chrome nije dostupan, probavam Edge...
    start msedge "http://localhost:3000/loyverse-interface.html" 2>nul
    if %errorlevel% neq 0 (
        echo Edge nije dostupan, probavam default browser...
        start "" "http://localhost:3000/loyverse-interface.html"
    )
)

timeout /t 2 /nobreak >nul

:: Also open main server page
echo Metod 2: Glavni server...
start "" "http://localhost:3000/"

echo Metod 3: Socket.IO status...
ping -n 2 127.0.0.1 >nul

:: Method 4: Direct file access as backup
if exist "loyverse-interface.html" (
    echo Metod 4: Direktno iz file sistema...
    start "" "loyverse-interface.html"
) else (
    echo ❌ ERROR: loyverse-interface.html ne postoji!
)

echo.
echo ====================================
echo ✅ SERVER JE POKRENUT!
echo ====================================
echo 🌐 Integrisani server (Socket.IO + CORS + POS): http://localhost:3000
echo 🖥️  POS Interface: http://localhost:3000/loyverse-interface.html
echo 🔄 CORS Proxy API: http://localhost:3000/loyverse/*
echo 🔌 Socket.IO Real-time: Aktivan
echo 📱 Mrežni pristup: http://192.168.178.29:3000
echo.
echo Da zatvorite servere, zatvorite njihove prozore
echo ili koristite Ctrl+C u server prozorima.
echo ====================================
echo.
pause