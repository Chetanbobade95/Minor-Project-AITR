@echo off
echo ============================================
echo   MediPredict AI - Starting FastAPI Backend
echo ============================================
cd /d "%~dp0"
set "VENV_PY=D:\venvs\medipredict-backend\Scripts\python.exe"
if not exist "%VENV_PY%" (
    set "VENV_PY=python"
)
echo.
echo Starting FastAPI at http://localhost:8000
echo Docs at http://localhost:8000/docs
echo.
"%VENV_PY%" -m uvicorn main:app --host 0.0.0.0 --port 8000
pause
