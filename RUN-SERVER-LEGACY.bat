@echo off
REM ============================================================================
REM LOYVERSE PROXY SERVER - KOMPATIBILAN SA WINDOWS 7, 8, 10, 11
REM
REM Automatski detektuje Node.js verziju i pokrenų server
REM Kompatibilan sa starijom PowerShell verzijom
REM ============================================================================

setlocal enabledelayedexpansion

title Loyverse Proxy Server

REM Provjera OS verzije
for /f "tokens=2 delims==" %%A in ('wmic os get Version /value') do set OS_VERSION=%%A
echo OS Verzija: %OS_VERSION%

REM Provjeri da li je Node.js instaliran
node --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo.
    cls
    echo ============================================================================
    echo   *** GRESKA: Node.js nije instaliran ili nije u PATH-u ***
    echo ============================================================================
    echo.
    echo   MOGUCA RJESENJA:
    echo.
    echo   1. Instalira Node.js:
    echo      - Idi na: https://nodejs.org/
    echo      - Preuzmi LTS verziju (v18 ili v20)
    echo      - Pokreni instaleri
    echo      - OBAVEZNO: Provjeri "Add to PATH"
    echo      - Restartuj racunar
    echo.
    echo   2. Koristi portablu verziju:
    echo      - Preuzmi: node-v16.20.0-win-x64.zip
    echo      - Raspakuj u: C:\nodejs
    echo      - Dodaj C:\nodejs u PATH
    echo.
    echo   3. Koristi EXE verziju:
    echo      - Double-click: loyverse-proxy-windows.exe
    echo.
    echo ============================================================================
    pause
    exit /b 1
)

REM Prikaži verziju Node.js-a
echo.
for /f "tokens=*" %%A in ('node --version') do (
    echo Node.js Verzija: %%A
)

REM Kreiraj .env ako ne postoji
if not exist ".env" (
    echo.
    echo ============================================================================
    echo   *** UPOZORENJE: .env fajl nije pronađen ***
    echo ============================================================================
    echo.
    echo Trebas da kreirates .env fajl sa:
    echo.
    echo   LOYVERSE_ACCESS_TOKEN=tvoj_api_token_ovdje
    echo   LOYVERSE_ACCOUNT_ID=tvoj_account_id
    echo   PORT=3000
    echo.
    echo Gdje preuzeti tokene:
    echo   1. Idi na https://loyverse.com/
    echo   2. Settings menu
    echo   3. API section
    echo   4. Kreiraj novo "Access Token"
    echo   5. Kopiraj u .env fajl
    echo.
    echo ============================================================================
    timeout /t 5 /nobreak
    echo.
)

REM Provjeri dependency-e
echo.
echo Provjera modula...
npm list axios >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo Instaliranje zavisnosti...
    call npm install --no-save 2>nul
    if %ERRORLEVEL% NEQ 0 (
        echo Greska pri instaliranju zavisnosti. Pokusaj rucno:
        echo   npm install
        pause
        exit /b 1
    )
)

REM Startuj server
cls
echo.
echo ============================================================================
echo   *** POKREĆAM LOYVERSE PROXY SERVER ***
echo ============================================================================
echo.
echo   Verzija: 2.1.0
echo   Port: 3000 (ili iz .env)
echo.
echo   Dostupan na:
echo   - http://localhost:3000
echo   - http://127.0.0.1:3000
echo.
echo   Pristup sa mreže:
echo   - ipconfig (pronađi IPv4)
echo   - http://[tvoj_ip]:3000
echo.
echo   Za gašenje servera: CTRL+C
echo.
echo ============================================================================
echo.

REM Startuj Node.js server
node cors-proxy-server.js

REM Ako se server sruši, pokaži grešku
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ============================================================================
    echo   *** GRESKA: Server se sruši ***
    echo ============================================================================
    echo.
    echo Provjeri:
    echo   1. Port 3000 nije zauzet:
    echo      netstat -ano | findstr :3000
    echo.
    echo   2. .env fajl ima validne tokene:
    echo      - LOYVERSE_ACCESS_TOKEN nije prazan
    echo      - LOYVERSE_ACCOUNT_ID nije prazan
    echo.
    echo   3. Node.js je pravilno instaliran:
    echo      node --version
    echo.
    echo   4. Zavisnosti su instalirane:
    echo      npm install
    echo.
    echo ============================================================================
    pause
)
