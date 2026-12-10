# Builds the signed Pharmacy Bills Windows MSI installer & Tauri updater signature.
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
Push-Location $repoRoot
try {
  $winlibsMatch = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.MSVCRT*" -Recurse -Filter "x86_64-w64-mingw32-gcc.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($winlibsMatch) {
    $env:PATH = "$($winlibsMatch.DirectoryName);" + (($env:PATH -split ';' | Where-Object { $_ -notmatch 'MinGW' }) -join ';')
  }

  $keyFile = Join-Path $repoRoot 'apps\web\src-tauri\.tauri-updater.key'
  if (Test-Path $keyFile) {
    $env:TAURI_SIGNING_PRIVATE_KEY = (Get-Content -Raw $keyFile).Trim()
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ''
  }

  npm run tauri:build
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}
