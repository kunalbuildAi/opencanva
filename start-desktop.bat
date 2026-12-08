@echo off
setlocal
cd /d "%~dp0"

echo ===================================================
echo   Pixza Suite Desktop Launcher
echo ===================================================

echo [1/3] Verifying API Server on port 8787...
netstat -ano | findstr :8787 | findstr LISTENING >nul
if %errorlevel% neq 0 (
    echo Starting Pixza API backend in background...
    start /min "Pixza API Backend" cmd /c "pnpm --filter @z-image/api dev"
    timeout /t 3 /nobreak >nul
) else (
    echo Pixza API backend is active on port 8787.
)

echo [2/3] Cleaning up any stale desktop instances...
taskkill /f /im Pixza-Suite.exe >nul 2>&1
timeout /t 1 /nobreak >nul

echo [3/3] Launching Pixza Desktop App...
start "" "%~dp0Pixza-Suite.exe"

echo Pixza Suite is running!
exit /b 0
