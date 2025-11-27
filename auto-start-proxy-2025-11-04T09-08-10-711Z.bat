@echo off
title CORS Proxy Server - Auto Start
cd /d "C:\Users\ABC\Desktop\JS(CODE)"
echo 🚀 Auto-starting CORS Proxy Server...
echo Executable: node "C:\Users\ABC\Desktop\JS(CODE)\cors-proxy-server.js"
echo.
start "CORS Proxy" /min node "C:\Users\ABC\Desktop\JS(CODE)\cors-proxy-server.js"
echo ✅ Server started in background
timeout /t 2 >nul
echo Opening browser...
start http://localhost:3001
exit