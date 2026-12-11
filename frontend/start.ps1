# MediPredict AI - Quick Start Script (PowerShell)
$ErrorActionPreference = "Stop"
if (-not (Get-Command npm -ErrorAction SilentlyContinue) -and (Test-Path "C:\Program Files\nodejs")) {
    $env:PATH = "C:\Program Files\nodejs;$env:PATH"
}
Set-Location $PSScriptRoot
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    npm install
}
Write-Host "Starting MediPredict AI Frontend at http://localhost:3000" -ForegroundColor Cyan
npm run dev
