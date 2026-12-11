@echo off
setlocal enabledelayedexpansion
title Pharmacy Bills - Windows Installer

echo ============================================================
echo   Pharmacy Bills - Direct Windows Installer
echo ============================================================
echo.

set "MSI_PATH=%TEMP%\Pharmacy.Bills_Setup.msi"
set "FALLBACK_URL=https://github.com/xom669/pharmacy-bills/releases/download/v1.0.4/Pharmacy.Bills_1.0.4_x64_en-US.msi"

echo [1/3] Finding latest Pharmacy Bills release...
for /f "usebackq delims=" %%U in (`powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'https://api.github.com/repos/xom669/pharmacy-bills/releases/latest' -Headers @{ 'User-Agent' = 'PharmacyBillsInstaller' }; $a = $r.assets | Where-Object { $_.name -like '*.msi' } | Select-Object -First 1; if ($a) { $a.browser_download_url } else { '%FALLBACK_URL%' } } catch { '%FALLBACK_URL%' }"`) do set "DOWNLOAD_URL=%%U"

if "%DOWNLOAD_URL%"=="" set "DOWNLOAD_URL=%FALLBACK_URL%"

echo [2/3] Downloading installer...
echo       %DOWNLOAD_URL%
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri '%DOWNLOAD_URL%' -OutFile '%MSI_PATH%' -UseBasicParsing"
if errorlevel 1 (
  echo.
  echo [ERROR] Download failed. Please check your internet connection and try again.
  pause
  exit /b 1
)

echo [3/3] Launching Windows Installer...
msiexec /i "%MSI_PATH%"
set "MSI_EXIT=%ERRORLEVEL%"

if exist "%MSI_PATH%" del /f /q "%MSI_PATH%" >nul 2>&1

echo.
if "%MSI_EXIT%"=="0" (
  echo Pharmacy Bills installation completed successfully!
) else (
  echo Installer exited with code %MSI_EXIT%.
)
pause
exit /b %MSI_EXIT%
