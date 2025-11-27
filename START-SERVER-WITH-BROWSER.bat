@echo off
title Restoran Una - POS Server with Socket.IO + CORS Proxy
setlocal EnableDelayedExpansion
cd /d "%~dp0"

REM Prevent batch file from closing on errors
set "ErrorActionPreference=Continue"

echo.
echo ====================================
echo  RESTORAN UNA - POS SERVER LAUNCHER
echo  Socket.IO + CORS Proxy + Interface
echo ====================================
echo.
echo Current directory: %CD%
echo Starting integrated server with multi-device support...
echo Including CORS Proxy and Socket.IO for Loyverse API...

REM Kill any existing Node processes
echo.
echo Zatvaranje postojećih Node.js procesa...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM "node.exe" >nul 2>&1

REM Also try to kill by port if taskkill didn't work
echo Proverava se da li je port 3000 još uvek zauzet...
for /f "tokens=5" %%i in ('netstat -ano ^| findstr :3000') do (
    echo Ubijanje procesa na portu 3000: PID %%i
    taskkill /F /PID %%i >nul 2>&1
)

REM Wait for processes to terminate
timeout /t 5 /nobreak >nul

REM Double check ports are free
echo Finalna provera portova...
netstat -ano | findstr :3000 >nul 2>&1
if %errorlevel%==0 (
    echo ⚠️  Port 3000 je još uvek zauzet, pokušavam dodatno čišćenje...
    for /f "tokens=5" %%i in ('netstat -ano ^| findstr :3000') do (
        taskkill /F /PID %%i >nul 2>&1
    )
    timeout /t 3 /nobreak >nul
) else (
    echo ✅ Port 3000 je oslobođen
)

REM Check if required files exist
echo.
echo Proverava se postojanje potrebnih fajlova...
if not exist "server.js" (
    echo ❌ ERROR: server.js ne postoji u trenutnom direktoriju!
    echo Trenutni direktorij: %CD%
    dir *.js
    pause
    exit /b 1
) else (
    echo ✅ server.js found
)

if not exist "loyverse-interface.html" (
    echo ❌ ERROR: loyverse-interface.html ne postoji u trenutnom direktoriju!
    echo Trenutni direktorij: %CD%
    dir *.html
    echo.
    echo Kreiranje test interface fajla...
    echo ^<html^>^<head^>^<title^>Test Interface^</title^>^</head^>^<body^>^<h1^>Test Interface^</h1^>^<p^>Server je pokrenut!^</p^>^</body^>^</html^> > test-interface.html
    echo ✅ Test interface created
) else (
    echo ✅ loyverse-interface.html found
)

REM Start the integrated server with Socket.IO and CORS support
echo.
echo Pokretanje integrisanog servera (Socket.IO + CORS Proxy)...
echo ℹ️  INFO: Sve funkcionalnosti su integrisane u jedan server
start "Restoran Una - Main Server" cmd /k "echo 🚀 Pokretanje glavnog servera sa Socket.IO... && node server.js || echo ❌ GREŠKA: Server se nije pokrenuo && pause"

REM Wait a bit before starting optional CORS proxy
timeout /t 3 /nobreak >nul

REM Start the standalone CORS Proxy server for additional API access
echo.
echo Pokretanje dodatnog CORS proxy servera...
echo ℹ️  INFO: Dodatni CORS proxy za proširene API funkcionalnosti
start "Restoran Una - CORS Proxy" cmd /k "echo 🔄 CORS Proxy Server starting on port 3001... && node cors-proxy-server.js || echo ❌ GREŠKA: CORS server se nije pokrenuo && pause"

REM Wait for servers to start
echo Čeka se pokretanje servera...
echo (Ovo može potrajati 10-20 sekundi prvi put...)
timeout /t 15 /nobreak >nul

REM Additional wait for full initialization  
echo Serveri se inicijalizuju...
echo (Molimo sačekajte, serveri se još uvek pokreću...)
timeout /t 8 /nobreak >nul

REM Give extra time for complex initialization
echo Finalizacija server startup...
timeout /t 3 /nobreak >nul

REM Check server status
echo.
echo ===============================================
echo 📊 PROVERA STATUSA SERVERA
echo ===============================================
echo Molimo sačekajte, testiram konekcije servera...
set MAIN_SERVER_OK=0
set RETRY_COUNT=0
set MAX_RETRIES=5

echo.
echo 🔄 Pokušavam konektovati sa glavnim serverom...

:CHECK_MAIN_SERVER
set /a RETRY_COUNT+=1
echo Pokušaj %RETRY_COUNT%/%MAX_RETRIES%: Testiram http://localhost:3000/health...

curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Glavni server (port 3000): ONLINE
    set MAIN_SERVER_OK=1
    goto CHECK_CORS_SERVER
) else (
    if %RETRY_COUNT% LEQ %MAX_RETRIES% (
        echo ⏳ Glavni server se još učitava... (pokušaj %RETRY_COUNT%/%MAX_RETRIES%)
        echo Čekam 4 sekunde pre sledećeg pokušaja...
        timeout /t 4 /nobreak >nul
        goto CHECK_MAIN_SERVER
    ) else (
        echo.
        echo ❌ UPOZORENJE: Glavni server se ne odaziva posle %MAX_RETRIES% pokušaja
        echo ❌ Port 3000 možda nije dostupan ili server ima greške
        echo.
        echo 🔧 Preporučujem da proverite:
        echo    1. Da li server prozor pokazuje greške
        echo    2. Da li port 3000 je blokiran
        echo    3. Da li postoje problemi sa npm packages
        echo.
        set MAIN_SERVER_OK=0
        echo ⚡ Nastavljam sa otvaranjem browser-a (možda radi na drugom portu)...
    )
)

:CHECK_CORS_SERVER
echo.
echo 🔄 Testiram CORS proxy server...
curl -s http://localhost:3001/health >nul 2>&1
if %errorlevel%==0 (
    echo ✅ CORS Proxy (port 3001): ONLINE
) else (
    echo ⚠️ CORS Proxy (port 3001): OFFLINE (ne obavezno za osnovnu funkcionalnost)
)

echo.
echo ===============================================
echo 🎯 TESTIRANJE ZAVRŠENO
echo ===============================================

REM Open browsers for both servers
if "%MAIN_SERVER_OK%"=="1" (
    echo.
    echo ✅ Server je spreman! Otvaranje loyverse-interface.html...
    timeout /t 2 /nobreak >nul

    REM Check if file exists before opening
    if exist "loyverse-interface.html" (
        echo ✅ loyverse-interface.html found locally
    ) else (
        echo ⚠️ loyverse-interface.html not found locally, will try server
    )

    REM Method 1: Try Chrome first
    echo Pokušava Chrome browser...
    start chrome "http://localhost:3000/loyverse-interface.html" 2>nul
    if %errorlevel% neq 0 (
        echo Chrome nije dostupan, pokušava Edge...
        REM Method 2: Try Edge
        start msedge "http://localhost:3000/loyverse-interface.html" 2>nul
        if %errorlevel% neq 0 (
            echo Edge nije dostupan, koristi default browser...
            REM Method 3: Default browser
            start "" "http://localhost:3000/loyverse-interface.html"
        )
    )

    timeout /t 2 /nobreak >nul

    REM Backup: Also open main server
    echo Otvaranje glavnog server-a kao backup...
    start "" "http://localhost:3000"

    timeout /t 1 /nobreak >nul

    REM Optional: CORS proxy interface
    echo Otvaranje CORS proxy...
    start "" "http://localhost:3001"

    timeout /t 1 /nobreak >nul

    REM Fallback: Open local file if server fails
    if exist "loyverse-interface.html" (
        echo Otvaranje local file kao fallback...
        start "" "loyverse-interface.html"
    )
    
    echo.
    echo ✅ Browser-i su otvoreni!
) else (
    echo.
    echo ❌ GREŠKA: Glavni server nije spreman!
    echo Ne mogu da otvorim interface - server se ne odaziva.
    echo.
    echo 🔧 Moguća rešenja:
    echo 1. Proverite da li server prozor pokazuje greške
    echo 2. Pokušajte ručno: http://localhost:3000/loyverse-interface.html
    echo 3. Pokušajte direktno: loyverse-interface.html (local file)
    echo 4. Restartujte batch file
    echo.
    echo 🌐 Manual URL-ovi za testiranje:
    echo   http://localhost:3000/loyverse-interface.html
    echo   http://localhost:3000/
    echo   http://localhost:3001/
    if exist "loyverse-interface.html" (
        echo   file:///%cd:\=/%/loyverse-interface.html
    )
    echo.
)

echo.
echo ====================================
echo ✅ RESTORAN UNA SERVERI POKRENUTI!
echo ====================================
echo  
echo 🚀 Glavni server (Socket.IO + CORS): http://localhost:3000
echo 🔄 Dodatni CORS Proxy: http://localhost:3001
echo 🌐 POS Interface: http://localhost:3000/loyverse-interface.html
echo 🔌 Socket.IO: Multi-device sync AKTIVAN
echo 📡 Mrežni pristup: http://192.168.178.29:3000
echo 📡 CORS Network: http://192.168.178.29:3001
echo  
echo 💡 Integrisane funkcionalnosti:
echo    • Real-time sinhronizacija između uređaja
echo    • Loyverse API proxy (/loyverse/*)
echo    • Automatsko smanjenje inventara
echo    • CORS podrška za sve domene
echo    • Multi-browser support
echo    • Socket.IO real-time komunikacija
echo  
echo 🔧 Za zatvaranje:
echo    • Zatvorite oba server prozora
echo    • Ili koristite Ctrl+C u svakom prozoru
echo ====================================
echo.
echo 📝 NAPOMENE:
if "%MAIN_SERVER_OK%"=="1" (
    echo   ✅ Glavna server je uspešno pokrenuta
) else (
    echo   ⚠️ Glavna server možda nije potpuno spremna
)
echo   📱 Za pristup sa telefona ili tablet-a koristi:
echo      http://192.168.178.29:3000/loyverse-interface.html
echo.
echo ⌨️ Pritisnite bilo koji taster da zatvorite ovaj prozor...
pause >nul