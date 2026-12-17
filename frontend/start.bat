@echo off
echo ============================================
echo   MediPredict AI - Starting Frontend Server
echo ============================================
cd /d "%~dp0"
if exist "D:\tools\node\npm.cmd" (
    set "PATH=D:\tools\node;%PATH%"
) else if exist "C:\Users\VICTUS\Downloads\node-portable\npm.cmd" (
    set "PATH=C:\Users\VICTUS\Downloads\node-portable;%PATH%"
)
if not exist "node_modules" (
    echo Installing frontend dependencies...
    call npm install --legacy-peer-deps
)
echo.
echo Starting Vite Frontend at http://localhost:3000
echo.
call npm run dev
pause
