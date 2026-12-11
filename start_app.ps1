# MediPredict AI - Root Full-Stack Startup Script (Windows PowerShell)
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

if (-not (Get-Command npm -ErrorAction SilentlyContinue) -and (Test-Path "C:\Program Files\nodejs")) {
    $env:PATH = "C:\Program Files\nodejs;$env:PATH"
}

$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"

Write-Host "Starting MediPredict AI Backend on http://localhost:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendDir'; .\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000"

Write-Host "Starting MediPredict AI Frontend on http://localhost:3000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:PATH='C:\Program Files\nodejs;' + `$env:PATH; Set-Location '$frontendDir'; npm run dev"

Write-Host "Both servers launched. Open http://localhost:3000 in your browser." -ForegroundColor White
