@echo off
REM ============================================================================
REM LOYVERSE POS LAUNCHER - Direktni connector sa HTML interfejsom
REM Automatski se pokreće i povezuje sa server-om
REM ============================================================================

setlocal enabledelayedexpansion
cd /d "%~dp0"
title Loyverse POS - Server Connector

REM Provjeri port
netstat -ano | findstr ":3000" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo.
    echo   Server je vec pokrenut na portu 3000
    echo.
    echo   Otvaram POS interfejs u browser-u...
    echo.
    timeout /t 2 /nobreak
    
    REM Pokreni browser
    start http://localhost:3000/loyverse-interface.html
    
    exit /b 0
)

REM Server nije pokrenut, pokreni ga
echo.
echo   Pokrecem Loyverse POS server...
echo.

REM Provjeri Node.js
node --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo   GRESKA: Node.js nije instaliran!
    echo.
    echo   Rjesenja:
    echo   1. Instalira Node.js: https://nodejs.org/
    echo   2. Ili koristi: loyverse-proxy-windows.exe
    echo.
    pause
    exit /b 1
)

REM Provjeri .env
if not exist ".env" (
    echo   UPOZORENJE: .env fajl nije pronaden!
    echo.
    echo   Kreiraj .env sa:
    echo   LOYVERSE_ACCESS_TOKEN=tvoj_token
    echo   LOYVERSE_ACCOUNT_ID=tvoj_id
    echo   PORT=3000
    echo.
    timeout /t 3 /nobreak
)

REM Instalacija dependencies ako trebam
npm list axios >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo   Instaliranje zavisnosti...
    call npm install --no-save
)

REM Pokreni server
echo.
echo   === LOYVERSE POS v2.1.1 ===
echo.
echo   Server pokrenut na: http://localhost:3000
echo   Otvaram interfejs u browser-u...
echo.

REM Pokreni server u pozadini
start node cors-proxy-server.js

REM Čekaj da se server pokrene
timeout /t 3 /nobreak

REM Otvori browser
start http://localhost:3000/loyverse-interface.html

REM Čekaj da korisnik zatvori
echo.
echo   Server radi u pozadini...
echo.
pause
