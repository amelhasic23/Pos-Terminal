@echo off
title Loyverse CORS Proxy
cd /d "%~dp0"
echo Starting Loyverse CORS Proxy Server...
if exist "loyverse-proxy.exe" (
    start "Loyverse Proxy" /min loyverse-proxy.exe
) else if exist "loyverse-proxy.bat" (
    start "Loyverse Proxy" /min loyverse-proxy.bat  
) else (
    echo ERROR: No executable found!
    pause
    exit /b 1
)
echo.
echo ✅ Server started in background
timeout /t 3 >nul
echo Opening web interface...
start http://localhost:3001
exit
