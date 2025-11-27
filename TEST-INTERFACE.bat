@echo off
echo Testing direct file access...
echo.

echo Current directory: %CD%
echo.

if exist "loyverse-interface.html" (
    echo ✅ loyverse-interface.html POSTOJI
    echo Otvaram direktno iz file sistema...
    start "" "loyverse-interface.html"
    
    echo.
    echo Takođe otvaram preko servera...
    start "" "http://localhost:3000/loyverse-interface.html"
    
    echo.
    echo I otvaram root server...
    start "" "http://localhost:3000/"
) else (
    echo ❌ loyverse-interface.html NE POSTOJI
    dir *.html
)

echo.
pause