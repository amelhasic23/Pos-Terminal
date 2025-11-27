@echo off
REM ============================================================================
REM AUTO-INSTALL NODE.JS - Za Windows 7, 8, 10, 11
REM Ako Node.js nije instaliran, ova skripta ga preuzima i instalira
REM ============================================================================

setlocal enabledelayedexpansion
title Instalacija Node.js

REM Provjeri da li je Node.js već instaliran
node --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo.
    echo Node.js je vec instaliran!
    for /f "tokens=*" %%A in ('node --version') do echo Verzija: %%A
    echo.
    pause
    exit /b 0
)

echo.
echo ============================================================================
echo   INSTALACIJA NODE.JS - VERZIJA 18 LTS
echo ============================================================================
echo.
echo Preuzimam Node.js instalaciju...
echo.

REM Kreiraj temp folder
if not exist "%TEMP%\nodejs-install" mkdir "%TEMP%\nodejs-install"
cd /d "%TEMP%\nodejs-install"

REM Preuzmi Node.js (v18 - kompatibilna sa Windows 7+)
REM Koristi PowerShell za preuzimanje
powershell -Command "try { Invoke-WebRequest -Uri 'https://nodejs.org/dist/v18.20.0/node-v18.20.0-x64.msi' -OutFile 'node-setup.msi' } catch { Write-Host 'Greska pri preuzimanju'; exit 1 }" 2>nul

if not exist "node-setup.msi" (
    echo.
    echo GRESKA: Nije moguce preuzeti Node.js!
    echo.
    echo Molimo preuzmi rucno sa: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo.
echo Pokrecem instalaciju...
msiexec /i node-setup.msi /quiet

echo.
echo Cekam instalaciju da se zavrsí... (30 sekundi)
timeout /t 30 /nobreak

REM Provjeri da li je instalacija uspjesna
node --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo.
    echo ============================================================================
    echo   *** INSTALACIJA USPJESNA ***
    echo ============================================================================
    echo.
    for /f "tokens=*" %%A in ('node --version') do echo Instalirana verzija: %%A
    echo.
    echo Node.js je sada dostupan!
    echo.
    echo Molimo pokreni: RUN-SERVER.bat
    echo.
) else (
    echo.
    echo GRESKA: Node.js instalacija nije uspjela!
    echo.
    echo Molimo instalira rucno sa: https://nodejs.org/
    echo.
)

REM Ocisti temp
cd /d "%USERPROFILE%"
rmdir /s /q "%TEMP%\nodejs-install" 2>nul

pause
