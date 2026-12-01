$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Resolve-Path (Join-Path $ScriptDir "..")
Set-Location $RootDir

Write-Host "===========================================" -ForegroundColor Cyan
Write-Host " Sri-Care Microservices Launcher (Windows)" -ForegroundColor Cyan
Write-Host "===========================================" -ForegroundColor Cyan

# 1. Check Docker CLI
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Docker is not installed. Install Docker Desktop for Windows first." -ForegroundColor Red
    exit 1
}

# 2. Check Docker Compose v2
try {
    docker compose version | Out-Null
} catch {
    Write-Host "[ERROR] Docker Compose v2 is not available. Ensure Docker Desktop is up to date." -ForegroundColor Red
    exit 1
}

# 3. Check Docker Daemon
try {
    docker info | Out-Null
} catch {
    Write-Host "[ERROR] Docker Desktop is not running. Please start Docker Desktop and retry." -ForegroundColor Red
    exit 1
}

# 4. Prepare .env if missing
if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[INFO] Created .env from .env.example" -ForegroundColor Yellow
}

# 5. Start all services
Write-Host "[INFO] Building and starting all Sri-Care containers..." -ForegroundColor Green
docker compose up --build -d

Write-Host ""
Write-Host "[OK] Services started. Current container status:" -ForegroundColor Green
docker compose ps
Write-Host ""
Write-Host "Endpoints:"
Write-Host "  - Web Portal:          http://localhost:5173"
Write-Host "  - API Gateway:         http://localhost:8080/health"
Write-Host "  - RabbitMQ Management: http://localhost:15672 (guest/guest)"
