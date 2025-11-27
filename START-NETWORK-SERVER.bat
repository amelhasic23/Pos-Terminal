@echo off
title Loyverse POS - Network Server
color 0A

echo.
echo ================================================================================================
echo                     🌐 LOYVERSE POS - NETWORK SERVER STARTER 🌐                          
echo ================================================================================================
echo.

echo 📡 Pokretanje servera za mrežni pristup...
echo.

echo 🔍 Pronalaženje lokalne IP adrese...
for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /R /C:"IPv4.*192\.168\." /C:"IPv4.*10\.0\." /C:"IPv4.*172\."') do (
    for /f "tokens=1" %%j in ("%%i") do (
        set LOCAL_IP=%%j
        goto :found_ip
    )
)

:found_ip
if defined LOCAL_IP (
    echo ✅ Lokalna IP adresa: %LOCAL_IP%
) else (
    echo ⚠️  Nije pronađena lokalna IP adresa, koristim localhost
    set LOCAL_IP=localhost
)

echo.
echo 🚀 Server će biti dostupan na:
echo    • Lokalno:     http://localhost:3001/loyverse-interface.html
if defined LOCAL_IP (
    echo    • Mrežno:      http://%LOCAL_IP%:3001/loyverse-interface.html
)
echo.

echo 📱 Za pristup s tablets/telefona koristite:
if defined LOCAL_IP (
    echo    http://%LOCAL_IP%:3001/loyverse-interface.html
) else (
    echo    Pronađite IP adresu ovog računala i koristite http://IP_ADRESA:3001/loyverse-interface.html
)
echo.

echo 🔐 Firewall napomena:
echo    Windows može zatražiti dozvolu za mrežni pristup - kliknite "Allow"
echo.

echo ================================================================================================
echo 🚀 Pokretanje servera...
echo ================================================================================================

cd /d "%~dp0"

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js nije instaliran!
    echo 📥 Instalirajte Node.js s https://nodejs.org
    pause
    exit /b 1
)

REM Check if server file exists
if not exist "cors-proxy-server.js" (
    echo ❌ Datoteka cors-proxy-server.js nije pronađena!
    echo 📁 Provjerite da li ste u ispravnoj mapi
    pause
    exit /b 1
)

echo.
echo ⚡ Pokretanje Node.js servera...
node cors-proxy-server.js

echo.
echo ⚠️  Server je zaustavljen!
pause