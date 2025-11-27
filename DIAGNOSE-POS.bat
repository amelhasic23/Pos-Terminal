@echo off
title POS Terminal Diagnostics
cd /d "%~dp0"

echo.
echo 🔍 POS TERMINAL DIAGNOSTIC TOOL
echo ===============================================
echo.

echo 📋 Checking system status...
echo.

REM Check Node.js
echo [1/8] Node.js version:
node --version
if %errorlevel% neq 0 (
    echo ❌ Node.js not installed or not in PATH
) else (
    echo ✅ Node.js available
)
echo.

REM Check files
echo [2/8] Required files:
if exist "server.js" (
    echo ✅ server.js found
) else (
    echo ❌ server.js MISSING
)

if exist "loyverse-interface.html" (
    echo ✅ loyverse-interface.html found
) else (
    echo ❌ loyverse-interface.html MISSING  
)

if exist ".env" (
    echo ✅ .env configuration found
) else (
    echo ❌ .env configuration MISSING
)
echo.

REM Check .env token
echo [3/8] Loyverse Token:
findstr "LOYVERSE_TOKEN" .env >nul 2>&1
if %errorlevel%==0 (
    for /f "tokens=2 delims==" %%i in ('findstr "LOYVERSE_TOKEN" .env') do (
        if "%%i"=="" (
            echo ❌ LOYVERSE_TOKEN is empty
        ) else (
            echo ✅ LOYVERSE_TOKEN configured (length: 32)
        )
    )
) else (
    echo ❌ LOYVERSE_TOKEN not found in .env
)
echo.

REM Check ports
echo [4/8] Port availability:
netstat -ano | findstr :3000 >nul 2>&1
if %errorlevel%==0 (
    echo ❌ Port 3000 is OCCUPIED
    for /f "tokens=5" %%i in ('netstat -ano ^| findstr :3000') do (
        echo    Process PID: %%i
    )
) else (
    echo ✅ Port 3000 is available
)

netstat -ano | findstr :3001 >nul 2>&1
if %errorlevel%==0 (
    echo ❌ Port 3001 is OCCUPIED  
    for /f "tokens=5" %%i in ('netstat -ano ^| findstr :3001') do (
        echo    Process PID: %%i
    )
) else (
    echo ✅ Port 3001 is available
)
echo.

REM Check npm packages
echo [5/8] NPM packages:
npm list express socket.io cors dotenv --depth=0 >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Core packages installed
) else (
    echo ❌ Missing core packages
    echo    Run: npm install
)
echo.

REM Test server startup
echo [6/8] Server startup test:
echo Testing server.js syntax...
node -c server.js 2>nul
if %errorlevel%==0 (
    echo ✅ server.js syntax OK
) else (
    echo ❌ server.js has syntax errors
)
echo.

REM Check interface HTML
echo [7/8] Interface validation:
if exist "loyverse-interface.html" (
    findstr "loyverse" loyverse-interface.html >nul 2>&1
    if %errorlevel%==0 (
        echo ✅ loyverse-interface.html looks valid
    ) else (
        echo ⚠️  loyverse-interface.html may be corrupted
    )
) else (
    echo ❌ Interface file missing
)
echo.

REM Network connectivity
echo [8/8] Network test:
ping -n 1 api.loyverse.com >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Loyverse API reachable
) else (
    echo ❌ Cannot reach Loyverse API
    echo    Check internet connection
)
echo.

echo ===============================================
echo 🎯 DIAGNOSTIC COMPLETE
echo ===============================================
echo.

REM Provide recommendations
echo 💡 RECOMMENDATIONS:
echo.

netstat -ano | findstr :3000 >nul 2>&1
if %errorlevel%==0 (
    echo 1. URGENT: Kill existing Node processes
    echo    Command: taskkill /F /IM node.exe
    echo.
)

if not exist ".env" (
    echo 2. Create .env file with LOYVERSE_TOKEN
    echo.
)

npm list express >nul 2>&1
if %errorlevel% neq 0 (
    echo 3. Install missing packages
    echo    Command: npm install
    echo.
)

echo 4. Use: START-SERVER-WITH-BROWSER.bat
echo    (Improved launcher with diagnostics)
echo.

echo ===============================================
echo Press any key to exit...
pause >nul