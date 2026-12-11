@echo off
echo ============================================
echo   MediPredict AI - Starting Frontend Server
echo ============================================
cd /d "%~dp0"
if exist "C:\Program Files\nodejs\npm.cmd" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
)
if not exist "node_modules" (
    echo Installing npm dependencies...
    call npm install
)
echo.
echo Starting Vite dev server at http://localhost:3000
echo.
call npm run dev
pause
