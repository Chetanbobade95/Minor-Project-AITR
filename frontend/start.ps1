# MediPredict AI - Quick Start Script (PowerShell)
$portableNode = "C:\Users\VICTUS\Downloads\node-portable"
if (Test-Path "$portableNode\npm.cmd") {
    $env:PATH = "$portableNode;$env:PATH"
}
Set-Location $PSScriptRoot
if (-not (Test-Path "node_modules")) {
    npm install --legacy-peer-deps
}
Write-Host "Starting MediPredict AI at http://localhost:3000" -ForegroundColor Cyan
npm run dev
