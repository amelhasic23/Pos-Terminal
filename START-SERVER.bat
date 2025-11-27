@echo off
echo ================================================
echo    LOYVERSE CORS PROXY SERVER STARTER
echo ================================================
echo.

REM Set the correct directory
cd /d "C:\Users\ABC\Desktop\JS(CODE)"

REM Check if we're in the right directory
if not exist "cors-proxy-server.js" (
    echo ERROR: Cannot find cors-proxy-server.js in current directory
    echo Current directory: %CD%
    echo.
    pause
    exit /b 1
)

echo Starting Loyverse CORS Proxy Server...
echo Directory: %CD%
echo.

REM Start the server
node cors-proxy-server.js

echo.
echo Server has stopped.
pause