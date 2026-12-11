@echo off
echo ============================================
echo   MediPredict AI - Starting FastAPI Backend
echo ============================================
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo Creating Python virtual environment...
    python -m venv .venv
    .venv\Scripts\python.exe -m pip install -r requirements.txt
)
echo.
echo Starting FastAPI at http://localhost:8000
echo Docs at http://localhost:8000/docs
echo.
.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
pause
