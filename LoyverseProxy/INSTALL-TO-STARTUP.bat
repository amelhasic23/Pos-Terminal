@echo off
echo Installing Loyverse Proxy to Windows Startup...
copy "%~dp0START-LOYVERSE-PROXY.bat" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" >nul
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" (
    echo ✅ Successfully installed to Windows Startup
    echo Loyverse Proxy will now start automatically with Windows
) else (
    echo ❌ Failed to install to startup
)
pause
