@echo off
title Loyverse POS - Firewall Setup
color 0C

echo.
echo ================================================================================================
echo                     🔐 LOYVERSE POS - FIREWALL SETUP 🔐                          
echo ================================================================================================
echo.

echo 🛡️  Podešavanje Windows Firewall pravila za mrežni pristup...
echo.

REM Check if running as administrator
net session >nul 2>&1
if errorlevel 1 (
    echo ❌ POTREBNE SU ADMINISTRATORSKE DOZVOLE!
    echo.
    echo 🔑 Desni klik na ovu datoteku i odaberite "Run as administrator"
    echo.
    pause
    exit /b 1
)

echo ✅ Pokretanje s administratorskim dozvolama...
echo.

echo 🚀 Dodavanje firewall pravila za port 3001...

REM Remove existing rule if exists
netsh advfirewall firewall delete rule name="Loyverse POS Server" >nul 2>&1

REM Add new inbound rule for TCP port 3001
netsh advfirewall firewall add rule name="Loyverse POS Server" dir=in action=allow protocol=TCP localport=3001
if errorlevel 0 (
    echo ✅ Firewall pravilo uspješno dodano!
) else (
    echo ❌ Greška pri dodavanju firewall pravila!
    pause
    exit /b 1
)

echo.
echo 🔍 Dodavanje firewall pravila za Node.js...

REM Add rule for Node.js executable
netsh advfirewall firewall add rule name="Loyverse POS Node.js" dir=in action=allow program="%ProgramFiles%\nodejs\node.exe" enable=yes
netsh advfirewall firewall add rule name="Loyverse POS Node.js x86" dir=in action=allow program="%ProgramFiles(x86)%\nodejs\node.exe" enable=yes

echo ✅ Node.js firewall pravila dodana!
echo.

echo 📋 Pregled dodanih pravila:
netsh advfirewall firewall show rule name="Loyverse POS Server"
echo.

echo 🌐 MREŽNI PRISTUP JE SADA OMOGUĆEN!
echo.
echo 📱 Drugi uređaji u mreži sada mogu pristupiti POS sistemu
echo 🚀 Pokretajte server pomoću START-NETWORK-SERVER.bat
echo.

echo ================================================================================================
pause