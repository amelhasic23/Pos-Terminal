@echo off
echo =================================
echo    SIMPLE POS LAUNCHER
echo =================================
echo.

cd /d "%~dp0"
echo Current directory: %CD%

echo Killing existing node processes...
taskkill /F /IM node.exe >nul 2>&1

echo Starting server...
start "POS Server" cmd /c "node server.js & pause"

echo Waiting for server to start...
timeout /t 5 /nobreak

echo Testing server...
curl -s http://localhost:3000/health
if %errorlevel%==0 (
    echo Server is running!
    echo Opening interface...
    start "" "http://localhost:3000/loyverse-interface.html"
) else (
    echo Server not responding, trying direct file...
    start "" "loyverse-interface.html"
)

pause