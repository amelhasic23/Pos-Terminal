@echo off
echo Removing Loyverse Proxy from Windows Startup...
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Loyverse-Proxy-Startup.bat" >nul 2>&1
echo ✅ Removed from Windows Startup
pause
