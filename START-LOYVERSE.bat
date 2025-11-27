@echo off
REM ============================================================================
REM LOYVERSE POS - QUICK LAUNCHER
REM Automatski se povezuje i pokreće RUN-SERVER.bat
REM ============================================================================

setlocal enabledelayedexpansion
cd /d "%~dp0"

REM Provjeri da li RUN-SERVER.bat postoji
if not exist "RUN-SERVER.bat" (
    echo.
    echo GRESKA: RUN-SERVER.bat nije pronaden!
    echo.
    echo Fajl bi trebao biti u istoj fascikli.
    echo Molimo preuzmite sve datoteke zajedno.
    echo.
    pause
    exit /b 1
)

REM Pokreni RUN-SERVER.bat u istom prozoru
call RUN-SERVER.bat

REM Ako se završi, zatvori
exit /b 0
