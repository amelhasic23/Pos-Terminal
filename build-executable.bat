@echo off
REM ============================================================================
REM Build Loyverse Proxy Server as Standalone Executable
REM Requires: pkg (npm install -g pkg)
REM ============================================================================

echo.
echo Building Loyverse Proxy Server EXE (Standalone - No Node.js Required)...
echo.

REM Check if pkg is installed
where pkg >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo Installing pkg globally (required for building EXE)...
    npm install -g pkg
)

echo.
echo Generating executable for Windows (Node.js 18 x64)...
pkg . --targets node18-win-x64 --output loyverse-proxy-windows.exe

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ============================================================
    echo SUCCESS! Executable created: loyverse-proxy-windows.exe
    echo ============================================================
    echo.
    echo Size: 
    dir /b/s loyverse-proxy-windows.exe | find "loyverse-proxy"
    echo.
    echo Usage: Double-click loyverse-proxy-windows.exe to start server
    echo No Node.js installation required!
    echo.
) else (
    echo.
    echo FAILED! Error building executable.
    echo Make sure you have pkg installed: npm install -g pkg
    pause
)
