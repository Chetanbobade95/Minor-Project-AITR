# MediPredict AI - Quick Start Script (PowerShell)
foreach ($candidate in @("D:\tools\node", "C:\Users\VICTUS\Downloads\node-portable")) {
    if (Test-Path "$candidate\npm.cmd") {
        $env:PATH = "$candidate;$env:PATH"
        break
    }
}
Set-Location $PSScriptRoot
if (-not (Test-Path "node_modules")) {
    npm install --legacy-peer-deps
}
Write-Host "Starting MediPredict AI at http://localhost:3000" -ForegroundColor Cyan
npm run dev
