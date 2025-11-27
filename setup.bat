@echo off
REM Loyverse Proxy Setup - Step by Step Guide
REM This script helps you set up your environment

title Loyverse Proxy - Setup Guide
color 0A

echo.
echo ======================================
echo  Loyverse CORS Proxy v2.0 - Setup
echo ======================================
echo.

REM Check Node.js
echo [STEP 1] Checking Node.js installation...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo   ❌ Node.js not found!
    echo.
    echo   Please install Node.js LTS from:
    echo   https://nodejs.org
    echo.
    pause
    exit /b 1
)

echo   ✅ Node.js detected
node --version
npm --version
echo.

REM Install dependencies
echo [STEP 2] Installing dependencies (npm install)...
call npm install

if %errorlevel% neq 0 (
    echo   ❌ Installation failed!
    pause
    exit /b 1
)

echo   ✅ Dependencies installed
echo.

REM Create .env file
echo [STEP 3] Setting up configuration...
if not exist .env (
    if exist .env.example (
        copy .env.example .env
        echo   ✅ .env created from template
    ) else (
        echo.
        echo   ⚠️  .env.example not found!
        echo.
    )
) else (
    echo   ✅ .env already exists
)
echo.

REM Summary
echo ======================================
echo  ✅ Setup Complete!
echo ======================================
echo.
echo NEXT STEPS:
echo.
echo 1. Edit your configuration:
echo    - Open .env in text editor
echo    - Add your Loyverse token
echo    - Add your BIS credentials
echo.
echo 2. Start the server:
echo    npm start
echo.
echo 3. Open in browser:
echo    http://localhost:3001
echo.
echo 📚 For more help, see SETUP.md or README.md
echo.
pause
