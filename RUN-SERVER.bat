@echo off
REM ============================================================================
REM LOYVERSE PROXY SERVER - LAUNCHER
REM Kompatibilan sa Windows 7, 8, 10, 11+
REM ============================================================================

setlocal enabledelayedexpansion
title Loyverse Proxy Server v2.1.0

REM Detektuj OS
for /f "tokens=2 delims==" %%A in ('wmic os get Version /value 2^>nul') do set OS_VERSION=%%A

REM Provjeri Node.js
node --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    cls
    echo.
    echo   GRESKA: Node.js nije instaliran!
    echo.
    echo   Rjesenja:
    echo   1. Instalira Node.js: https://nodejs.org/
    echo   2. Ili koristi: loyverse-proxy-windows.exe
    echo.
    pause
    exit /b 1
)

REM Kreiraj .env ako ne postoji
if not exist ".env" (
    echo.
    echo   UPOZORENJE: .env fajl nije pronaden!
    echo.
    echo   Kreiraj .env sa:
    echo   LOYVERSE_ACCESS_TOKEN=tvoj_token
    echo   LOYVERSE_ACCOUNT_ID=tvoj_id
    echo   PORT=3000
    echo.
    echo   Gdje: https://loyverse.com/ ^> Settings ^> API
    echo.
    timeout /t 3 /nobreak
)

REM Provjeri dependencies
npm list axios >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo Instaliranje zavisnosti...
    call npm install --no-save
)

REM Startuj server
cls
echo.
echo   === LOYVERSE PROXY SERVER v2.1.0 ===
echo.
echo   Dostupan na: http://localhost:3000
echo   Za gashenje: CTRL+C
echo.

node cors-proxy-server.js

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo   GRESKA: Server se srusio!
    echo   Provjeri: netstat -ano ^| findstr :3000
    echo   ili provjeri .env konfiguraciju
    echo.
    pause
)
