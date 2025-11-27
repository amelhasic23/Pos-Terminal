@echo off
title Restoran Una - POS Server (Fixed)
cd /d "%~dp0"

echo ====================================
echo    RESTORAN UNA - POS Server Start
echo    (Fixed Version - No Port Conflicts)
echo ====================================
echo.

:: Kill existing node processes to avoid conflicts
echo Zatvaranje postojećih Node.js procesa...
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

:: Check if main server file exists
if not exist "server.js" (
    echo ❌ ERROR: server.js ne postoji!
    pause
    exit /b 1
)

:: Start the main integrated server (includes CORS proxy + Socket.IO)
echo Pokretanje integrisanog servera sa Socket.IO i CORS proxy...
echo Info: Sve funkcionalnosti su integrisane u jedan server na portu 3000
start "Restoran Una - Main Server" cmd /k "echo 🚀 Pokretanje glavnog servera... && node server.js"

:: Wait for server to start
echo.
echo Čekanje pokretanja servera...
timeout /t 8 /nobreak >nul

:: Check if server is running
echo.
echo Proverava se status servera...
curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Glavni server (port 3000): ONLINE
) else (
    echo ❌ Glavni server (port 3000): OFFLINE ili se još uvek učitava...
    echo ⏳ Čekanje dodatnih 5 sekundi...
    timeout /t 5 /nobreak >nul
    curl -s http://localhost:3000/health >nul 2>&1
    if %errorlevel%==0 (
        echo ✅ Glavni server (port 3000): ONLINE
    ) else (
        echo ❌ Problem sa pokretanjem servera
    )
)

:: Open browser
echo.
echo Otvaranje browser-a...
timeout /t 2 /nobreak >nul

:: Try to open browser
start "" "http://localhost:3000/loyverse-interface.html"
timeout /t 1 /nobreak >nul
start "" "http://localhost:3000/"

echo.
echo ====================================
echo ✅ SERVER JE POKRENUT!
echo ====================================
echo 🌐 Glavni server: http://localhost:3000
echo 🖥️  POS Interface: http://localhost:3000/loyverse-interface.html  
echo 🔄 CORS API: http://localhost:3000/loyverse/*
echo 🔌 Socket.IO: Aktivan (real-time sync)
echo 📱 Mrežni pristup: http://192.168.178.29:3000
echo.
echo ⚠️  NAPOMENA: Sada se koristi JEDAN integrisani server
echo    umesto dva odvojena servera. Ovo eliminiše konflikte.
echo.
echo Za zatvaranje: zatvorite server prozor ili koristite Ctrl+C
echo ====================================
echo.
pause