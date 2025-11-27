# Loyverse CORS Proxy Server Starter
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "   LOYVERSE CORS PROXY SERVER STARTER" -ForegroundColor Yellow
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# Set the correct directory
$targetDir = "C:\Users\ABC\Desktop\JS(CODE)"
Set-Location $targetDir

# Check if we're in the right directory
if (-not (Test-Path "cors-proxy-server.js")) {
    Write-Host "ERROR: Cannot find cors-proxy-server.js in current directory" -ForegroundColor Red
    Write-Host "Current directory: $(Get-Location)" -ForegroundColor Red
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Starting Loyverse CORS Proxy Server..." -ForegroundColor Green
Write-Host "Directory: $(Get-Location)" -ForegroundColor Cyan
Write-Host ""

# Start the server
try {
    node cors-proxy-server.js
} catch {
    Write-Host "Error starting server: $_" -ForegroundColor Red
}

Write-Host ""
Write-Host "Server has stopped." -ForegroundColor Yellow
Read-Host "Press Enter to exit"