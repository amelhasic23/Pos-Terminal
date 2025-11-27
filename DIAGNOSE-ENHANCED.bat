@echo off
title Enhanced POS Diagnostics
cd /d "%~dp0"
color 0F

echo.
echo ===================================================================
echo 🔍 ENHANCED POS TERMINAL DIAGNOSTICS v2.0
echo ===================================================================
echo.

REM Create log file with timestamp
set "logfile=pos-diagnostics-%date:~-4,4%-%date:~-10,2%-%date:~-7,2%-%time:~0,2%-%time:~3,2%-%time:~6,2%.log"
set "logfile=%logfile: =0%"

echo 📋 Generating diagnostic report: %logfile%
echo. > %logfile%
echo POS Terminal Diagnostic Report >> %logfile%
echo Generated: %date% %time% >> %logfile%
echo =============================================== >> %logfile%
echo. >> %logfile%

REM 1. System Information
echo [1/12] System Information...
echo [1/12] System Information... >> %logfile%
echo OS: %OS% >> %logfile%
echo Computer: %COMPUTERNAME% >> %logfile%
echo User: %USERNAME% >> %logfile%
echo Path: %CD% >> %logfile%
echo. >> %logfile%

REM 2. Node.js Check
echo [2/12] Node.js version...
node --version > temp_node.txt 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js NOT INSTALLED
    echo ❌ Node.js NOT INSTALLED >> %logfile%
    echo    Download: https://nodejs.org/
    echo    Download: https://nodejs.org/ >> %logfile%
    set "critical_error=1"
) else (
    set /p node_version=<temp_node.txt
    echo ✅ Node.js installed: !node_version!
    echo ✅ Node.js installed: !node_version! >> %logfile%
)
del temp_node.txt 2>nul
echo. >> %logfile%

REM 3. Required Files Check
echo [3/12] Required files...
echo [3/12] Required files... >> %logfile%
set "missing_files=0"

for %%f in ("server.js" "cors-proxy-server.js" "package.json" "config.js" "logger.js" "validator.js" "security-integration.js" "port-manager.js") do (
    if exist %%f (
        echo ✅ %%f found
        echo ✅ %%f found >> %logfile%
    ) else (
        echo ❌ %%f MISSING
        echo ❌ %%f MISSING >> %logfile%
        set /a "missing_files+=1"
    )
)

if exist ".env" (
    echo ✅ .env configuration file found
    echo ✅ .env configuration file found >> %logfile%
) else (
    echo ⚠️  .env configuration file missing (optional)
    echo ⚠️  .env configuration file missing (optional) >> %logfile%
)
echo. >> %logfile%

REM 4. Port Status Check
echo [4/12] Port availability...
echo [4/12] Port availability... >> %logfile%

netstat -an | findstr ":3000 " > temp_port3000.txt 2>nul
if %errorlevel% equ 0 (
    echo ⚠️  Port 3000 is occupied
    echo ⚠️  Port 3000 is occupied >> %logfile%
    type temp_port3000.txt >> %logfile%
) else (
    echo ✅ Port 3000 is available
    echo ✅ Port 3000 is available >> %logfile%
)

netstat -an | findstr ":3001 " > temp_port3001.txt 2>nul
if %errorlevel% equ 0 (
    echo ⚠️  Port 3001 is occupied
    echo ⚠️  Port 3001 is occupied >> %logfile%
    type temp_port3001.txt >> %logfile%
) else (
    echo ✅ Port 3001 is available
    echo ✅ Port 3001 is available >> %logfile%
)

del temp_port*.txt 2>nul
echo. >> %logfile%

REM 5. Dependencies Check
echo [5/12] Dependencies...
echo [5/12] Dependencies... >> %logfile%
if exist "node_modules" (
    echo ✅ node_modules directory exists
    echo ✅ node_modules directory exists >> %logfile%
    
    if exist "node_modules\express" (
        echo ✅ express installed
        echo ✅ express installed >> %logfile%
    ) else (
        echo ❌ express missing
        echo ❌ express missing >> %logfile%
    )
    
    if exist "node_modules\socket.io" (
        echo ✅ socket.io installed
        echo ✅ socket.io installed >> %logfile%
    ) else (
        echo ❌ socket.io missing
        echo ❌ socket.io missing >> %logfile%
    )
    
) else (
    echo ❌ node_modules directory missing
    echo ❌ node_modules directory missing >> %logfile%
    echo    Run: npm install
    echo    Run: npm install >> %logfile%
)
echo. >> %logfile%

REM 6. Configuration Check
echo [6/12] Configuration...
echo [6/12] Configuration... >> %logfile%
if exist ".env" (
    findstr "LOYVERSE_TOKEN" .env >nul 2>&1
    if %errorlevel% equ 0 (
        echo ✅ LOYVERSE_TOKEN configured
        echo ✅ LOYVERSE_TOKEN configured >> %logfile%
    ) else (
        echo ❌ LOYVERSE_TOKEN missing from .env
        echo ❌ LOYVERSE_TOKEN missing from .env >> %logfile%
    )
) else (
    echo ⚠️  .env file not found
    echo ⚠️  .env file not found >> %logfile%
)
echo. >> %logfile%

REM 7. Network Interfaces
echo [7/12] Network interfaces...
echo [7/12] Network interfaces... >> %logfile%
ipconfig | findstr "IPv4" >> %logfile%
ipconfig | findstr "IPv4"
echo. >> %logfile%

REM 8. Firewall Status
echo [8/12] Firewall rules...
echo [8/12] Firewall rules... >> %logfile%
netsh advfirewall firewall show rule name="LoyversePOS-3000" >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Firewall rule for port 3000 exists
    echo ✅ Firewall rule for port 3000 exists >> %logfile%
) else (
    echo ⚠️  Firewall rule for port 3000 missing
    echo ⚠️  Firewall rule for port 3000 missing >> %logfile%
    echo    To add: netsh advfirewall firewall add rule name="LoyversePOS-3000" dir=in action=allow protocol=TCP localport=3000
    echo    To add: netsh advfirewall firewall add rule name="LoyversePOS-3000" dir=in action=allow protocol=TCP localport=3000 >> %logfile%
)
echo. >> %logfile%

REM 9. Running Processes
echo [9/12] Running Node.js processes...
echo [9/12] Running Node.js processes... >> %logfile%
tasklist | findstr "node.exe" > temp_processes.txt 2>nul
if %errorlevel% equ 0 (
    echo ⚠️  Node.js processes found:
    echo ⚠️  Node.js processes found: >> %logfile%
    type temp_processes.txt
    type temp_processes.txt >> %logfile%
) else (
    echo ✅ No Node.js processes running
    echo ✅ No Node.js processes running >> %logfile%
)
del temp_processes.txt 2>nul
echo. >> %logfile%

REM 10. Disk Space
echo [10/12] Disk space...
echo [10/12] Disk space... >> %logfile%
dir /-c | findstr "bytes free"
dir /-c | findstr "bytes free" >> %logfile%
echo. >> %logfile%

REM 11. Recent Errors (if any log files exist)
echo [11/12] Recent errors...
echo [11/12] Recent errors... >> %logfile%
if exist "logs\*.log" (
    echo ℹ️  Log files found in logs directory
    echo ℹ️  Log files found in logs directory >> %logfile%
    dir logs\*.log /o-d | head -5 >> %logfile%
) else (
    echo ✅ No error logs found
    echo ✅ No error logs found >> %logfile%
)
echo. >> %logfile%

REM 12. Recommendations
echo [12/12] Generating recommendations...
echo [12/12] Generating recommendations... >> %logfile%
echo. >> %logfile%
echo RECOMMENDATIONS: >> %logfile%
echo ================= >> %logfile%

if defined critical_error (
    echo 🔴 CRITICAL: Install Node.js before proceeding
    echo 🔴 CRITICAL: Install Node.js before proceeding >> %logfile%
)

if %missing_files% gtr 0 (
    echo 🔴 CRITICAL: %missing_files% required files missing
    echo 🔴 CRITICAL: %missing_files% required files missing >> %logfile%
)

if not exist "node_modules" (
    echo 🟡 RUN: npm install
    echo 🟡 RUN: npm install >> %logfile%
)

echo 🟢 To start POS Terminal: START-ENHANCED-POS.bat >> %logfile%
echo 🟢 View this report: %logfile% >> %logfile%
echo. >> %logfile%

echo.
echo ===================================================================
echo ✅ DIAGNOSTIC COMPLETE
echo ===================================================================
echo.
echo 📄 Full report saved to: %logfile%
echo.

if defined critical_error (
    echo 🔴 CRITICAL ISSUES FOUND - POS Terminal cannot start
    echo    Please resolve the issues above before attempting to start
) else if %missing_files% gtr 0 (
    echo 🔴 MISSING FILES - POS Terminal may not work properly
) else (
    echo 🟢 SYSTEM READY - POS Terminal should start normally
    echo    Run START-ENHANCED-POS.bat to launch
)

echo.
echo Would you like to open the full diagnostic report? (Y/N)
choice /C YN /N
if errorlevel 2 goto end
if errorlevel 1 start notepad %logfile%

:end
echo.
echo Press any key to exit...
pause >nul