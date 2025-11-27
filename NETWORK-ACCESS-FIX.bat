@echo off
title Network Access Fix for POS Terminal
cd /d "%~dp0"
color 0E

echo.
echo ===================================================
echo 🌐 NETWORK ACCESS FIX FOR POS TERMINAL
echo ===================================================
echo.

REM Get current IP address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr "IPv4"') do set IP=%%a
set IP=%IP: =%

echo 📡 Your computer IP address: %IP%
echo.

echo [1/6] Adding Windows Firewall rules...

REM Add firewall rules for both ports
netsh advfirewall firewall delete rule name="POS-Terminal-3000" >nul 2>&1
netsh advfirewall firewall add rule name="POS-Terminal-3000" dir=in action=allow protocol=TCP localport=3000 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Port 3000 firewall rule added
) else (
    echo ⚠️  Could not add firewall rule for port 3000 (may need admin rights)
)

netsh advfirewall firewall delete rule name="POS-Terminal-3001" >nul 2>&1
netsh advfirewall firewall add rule name="POS-Terminal-3001" dir=in action=allow protocol=TCP localport=3001 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Port 3001 firewall rule added
) else (
    echo ⚠️  Could not add firewall rule for port 3001 (may need admin rights)
)

echo.
echo [2/6] Checking current server status...
netstat -an | findstr ":3000" >nul
if %errorlevel% equ 0 (
    echo ✅ Server is running on port 3000
) else (
    echo ❌ Server is NOT running - start it first!
)

echo.
echo [3/6] Testing network connectivity...
ping -n 1 %IP% >nul
if %errorlevel% equ 0 (
    echo ✅ Network interface is accessible
) else (
    echo ❌ Network interface problem
)

echo.
echo [4/6] Creating network test page...
echo ^<html^>^<body^>^<h1^>POS Network Test^</h1^>^<p^>IP: %IP%^</p^>^<script^>document.write('Time: ' + new Date())^</script^>^</body^>^</html^> > network-test.html
echo ✅ Created network-test.html

echo.
echo [5/6] URLs for mobile access:
echo.
echo 📱 MOBILE ACCESS URLs:
echo ================================
echo Main POS:      http://%IP%:3000
echo CORS Proxy:    http://%IP%:3001
echo Network Test:  http://%IP%:3000/network-test.html
echo ================================
echo.

echo [6/6] QR Code information:
echo.
echo 📲 Create QR code for this URL: http://%IP%:3000
echo    Use any QR code generator website
echo.

echo ===================================================
echo 🎯 MOBILE ACCESS INSTRUCTIONS:
echo ===================================================
echo.
echo 1. Make sure POS Terminal is running
echo 2. On your phone/tablet, open browser
echo 3. Go to: http://%IP%:3000
echo 4. If it doesn't work, try: http://%IP%:3000/loyverse-interface.html
echo.
echo 🔧 TROUBLESHOOTING:
echo ===================================================
echo - Make sure phone is on same WiFi network
echo - Try disabling phone's mobile data
echo - Check if Windows Firewall is blocking
echo - Some routers block device-to-device communication
echo.

echo Would you like to open the main URL in your default browser? (Y/N)
choice /C YN /N
if errorlevel 2 goto end
if errorlevel 1 start "" "http://%IP%:3000"

:end
echo.
echo Press any key to exit...
pause >nul