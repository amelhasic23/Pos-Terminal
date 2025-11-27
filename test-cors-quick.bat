@echo off
REM Brz test za HTTP 405 & CORS ispravke
REM Koristite ovaj batch fajl da testirate bez dodatnih alata

color 0a
echo.
echo ========================================
echo   CORS & 405 Error Test
echo ========================================
echo.

REM Provjerite da li je server pokrenut
echo [1/5] Provjera konekcije na localhost:3001...
curl -s http://localhost:3001/health > nul
if errorlevel 1 (
    echo.
    echo ❌ ERROR: Server nije pokrenut!
    echo.
    echo Pokrenite server sa:
    echo   node cors-proxy-server.js
    echo.
    pause
    exit /b 1
)
echo ✅ Server je dostupan

REM Test 1: Validan POST
echo.
echo [2/5] Test 1: POST /start-server (trebalo bi 200)...
curl -s -X POST http://localhost:3001/start-server -H "Content-Type: application/json" -w "\nStatus: %%{http_code}\n" | findstr /R "status|Status"

REM Test 2: Bad JSON
echo.
echo [3/5] Test 2: POST /complete-order sa lošim JSON (trebalo bi 400)...
curl -s -X POST http://localhost:3001/complete-order -H "Content-Type: application/json" -d "{}" -w "\nStatus: %%{http_code}\n" | findstr /R "error|Status"

REM Test 3: Wrong method
echo.
echo [4/5] Test 3: GET /complete-order (trebalo bi 404)...
curl -s -X GET http://localhost:3001/complete-order -w "\nStatus: %%{http_code}\n" | findstr /R "error|Status"

REM Test 4: Check CORS headers
echo.
echo [5/5] Provjera CORS Headers...
curl -s -v http://localhost:3001/health 2>&1 | findstr /R "Access-Control"

echo.
echo ========================================
echo   Testovi su gotovi!
echo ========================================
echo.
echo Za detaljnije testove otvorite:
echo   http://localhost:3001/test-405-cors.html
echo.
pause
