# Sets up local PostgreSQL for Gym Tracker development.
# Run from repo root:  powershell -ExecutionPolicy Bypass -File scripts/setup-postgres-dev.ps1

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $RepoRoot

Write-Host "Gym Tracker - PostgreSQL dev setup" -ForegroundColor Cyan
Write-Host "Repo: $RepoRoot"
Write-Host ""

function Test-Command($name) {
  return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

function Wait-PostgresDocker {
  param([int]$MaxSeconds = 60)
  $elapsed = 0
  while ($elapsed -lt $MaxSeconds) {
    docker compose exec -T postgres pg_isready -U gym -d gym_tracker 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
      return $true
    }
    Start-Sleep -Seconds 2
    $elapsed += 2
  }
  return $false
}

if (-not (Test-Command docker)) {
  Write-Host "Docker not found. Install Docker Desktop, then re-run this script." -ForegroundColor Yellow
  Write-Host "See postgres/README.md for manual setup."
  exit 1
}

Write-Host "Starting PostgreSQL container..." -ForegroundColor Green
docker compose up -d postgres
if (-not (Wait-PostgresDocker)) {
  throw "PostgreSQL container did not become ready in time."
}

Write-Host ""
Write-Host "PostgreSQL is running." -ForegroundColor Green
Write-Host "  Host:     localhost"
Write-Host "  Port:     5433"
Write-Host "  Database: gym_tracker"
Write-Host "  User:     gym"
Write-Host "  Password: gym"
Write-Host ""
Write-Host "Connection string:"
Write-Host "  postgresql://gym:gym@127.0.0.1:5433/gym_tracker"
Write-Host ""
Write-Host "Schema: applied automatically from postgres/init/ on first start."
Write-Host "Reset DB: docker compose down -v && docker compose up -d postgres"
Write-Host ""
Write-Host "Optional dev users:"
Write-Host "  cd server && npm install && npm run db:seed-dev"
Write-Host ""
Write-Host "Verify:"
Write-Host "  powershell -ExecutionPolicy Bypass -File scripts\verify-postgres.ps1"
