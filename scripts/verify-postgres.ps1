# Verifies local PostgreSQL dev setup (Docker).
# Run: powershell -ExecutionPolicy Bypass -File scripts/verify-postgres.ps1

$ErrorActionPreference = "Continue"
$RepoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $RepoRoot

Write-Host "=== Gym Tracker PostgreSQL verification ===" -ForegroundColor Cyan
Write-Host ""

$dockerOk = $false
$hostOk = $false
$requiredTables = @(
  "daily_log", "training_day_meals", "ingredient_catalog", "supplements",
  "check_in_form", "cardio_targets", "app_theme", "coaching_roadmap",
  "exercise_catalog", "workout_programs", "workout_sessions", "workout_preferences",
  "users"
)

if (Get-Command docker -ErrorAction SilentlyContinue) {
  $container = docker ps --filter "name=gym-tracker-postgres" --format "{{.Names}} {{.Status}}" 2>$null
  if ($container) {
    Write-Host "OK  Docker container: $container" -ForegroundColor Green
    $tablesRaw = (docker compose exec -T postgres psql -U gym -d gym_tracker -t -c "\dt" 2>$null | Out-String)
    $missing = @()
    foreach ($t in $requiredTables) {
      if ($tablesRaw -notmatch [regex]::Escape($t)) { $missing += $t }
    }
    if ($missing.Count -eq 0) {
      Write-Host "OK  All required tables exist in Docker Postgres" -ForegroundColor Green
      $count = docker compose exec -T postgres psql -U gym -d gym_tracker -t -c "SELECT COUNT(*) FROM ingredient_catalog;" 2>$null
      Write-Host "OK  Seed ingredients: $($count.Trim()) rows" -ForegroundColor Green
      $dockerOk = $true
    } else {
      Write-Host "FAIL Missing tables in Docker: $($missing -join ', ')" -ForegroundColor Red
      Write-Host "     Run: cd server && npm run db:setup"
    }
  } else {
    Write-Host "WARN Docker container gym-tracker-postgres is not running" -ForegroundColor Yellow
    Write-Host "     Start with: docker compose up -d postgres"
  }
} else {
  Write-Host "WARN Docker not installed" -ForegroundColor Yellow
}

Write-Host ""

$pgPort = if ($env:PGPORT) { $env:PGPORT } else { "5433" }
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
if (-not (Test-Path $psql)) {
  $cmd = Get-Command psql -ErrorAction SilentlyContinue
  if ($cmd) { $psql = $cmd.Source }
}

if (Test-Path $psql) {
  $env:PGPASSWORD = "gym"
  $probe = & $psql -h 127.0.0.1 -p $pgPort -U gym -d gym_tracker -t -c "SELECT 1;" 2>&1
  if ($LASTEXITCODE -eq 0) {
    Write-Host "OK  Host connection: postgresql://gym:***@127.0.0.1:${pgPort}/gym_tracker" -ForegroundColor Green
    $hostOk = $true
  } else {
    Write-Host "FAIL Host cannot connect as gym@gym_tracker on 127.0.0.1:${pgPort}" -ForegroundColor Red
    Write-Host "     $($probe -join ' ')"
  }
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
} else {
  Write-Host "SKIP psql not found (optional if you only use docker compose exec)" -ForegroundColor Yellow
}

Write-Host ""
if ($dockerOk -and $hostOk) {
  Write-Host "RESULT: Setup looks good." -ForegroundColor Green
  Write-Host "Next: cd server; npm install; npm run dev"
  exit 0
}
if ($dockerOk -and -not $hostOk) {
  Write-Host "RESULT: Docker DB is ready but host connection failed." -ForegroundColor Yellow
  exit 1
}
Write-Host "RESULT: PostgreSQL is not fully ready. See postgres/README.md" -ForegroundColor Red
exit 1
