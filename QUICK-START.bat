@echo off
echo ========================================
echo   RESTORAN UNA - QUICK TEST
echo ========================================

:: Test if server is running
curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel%==0 (
    echo ✅ Server je ONLINE!
    echo.
    echo Otvaram POS interface...
    start "" "http://localhost:3000/loyverse-interface.html"
    
    echo Otvaram glavni server...
    start "" "http://localhost:3000/"
    
    echo.
    echo ✅ Interface je otvoren u browser-u!
    echo 📱 Za mobilne uređaje koristite: http://192.168.178.29:3000
    
) else (
    echo ❌ Server nije pokrenut!
    echo Pokretanje servera...
    
    start "POS Server" cmd /k "node server.js"
    timeout /t 5
    
    echo Otvaram interface...
    start "" "http://localhost:3000/loyverse-interface.html"
)

echo.
echo ========================================
pause