@echo off
title Loyverse CORS Proxy Server
cd /d "%~dp0"
if exist "nodejs\node.exe" (
    "nodejs\node.exe" cors-proxy-server.js
) else (
    node cors-proxy-server.js
)
pause
