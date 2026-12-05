$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$frontendDir = Join-Path $root 'frontend'
$backendDir = Join-Path $root 'backend'
$stagingDir = Join-Path $root '_release_staging'
$zipPath = Join-Path $root 'drjanipour-host-ready.zip'

Write-Host '1. Building frontend (TypeScript + Vite)...'
Push-Location $frontendDir
npm run build
Pop-Location

Write-Host '2. Preparing clean release staging folder...'
if (Test-Path $stagingDir) { Remove-Item -Recurse -Force $stagingDir }
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }

New-Item -ItemType Directory -Path $stagingDir | Out-Null

# Copy backend excluding only root dev/test folders & logs (never exclude vendor/*/tests)
robocopy $backendDir $stagingDir /E /XD (Join-Path $backendDir '.git') (Join-Path $backendDir 'node_modules') (Join-Path $backendDir 'tests') (Join-Path $backendDir 'storage\framework\cache\data') (Join-Path $backendDir 'storage\framework\sessions') (Join-Path $backendDir 'storage\framework\views') /XF .env *.log installed.lock | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Robocopy failed with exit code $LASTEXITCODE" }

# Ensure writable framework directories exist
@(
  'storage\app\public',
  'storage\framework\cache\data',
  'storage\framework\sessions',
  'storage\framework\views',
  'storage\logs',
  'bootstrap\cache'
) | ForEach-Object {
  $dir = Join-Path $stagingDir $_
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
}

# Remove dev public/storage symlink if copied
$pubStorage = Join-Path $stagingDir 'public\storage'
if (Test-Path $pubStorage) { Remove-Item -Force -Recurse $pubStorage }

Write-Host '3. Embedding frontend dist into public/ and resources/views/spa.html...'
$distDir = Join-Path $frontendDir 'dist'
$pubDir = Join-Path $stagingDir 'public'
$viewsDir = Join-Path $stagingDir 'resources\views'
Copy-Item -Path (Join-Path $distDir 'index.html') -Destination (Join-Path $pubDir 'app.html') -Force
Copy-Item -Path (Join-Path $distDir 'index.html') -Destination (Join-Path $viewsDir 'spa.html') -Force
Copy-Item -Path (Join-Path $distDir 'assets') -Destination (Join-Path $pubDir 'assets') -Recurse -Force
Copy-Item -Path (Join-Path $distDir 'manifest.webmanifest') -Destination (Join-Path $pubDir 'manifest.webmanifest') -Force
Copy-Item -Path (Join-Path $distDir 'sw.js') -Destination (Join-Path $pubDir 'sw.js') -Force
Copy-Item -Path (Join-Path $distDir 'icons') -Destination (Join-Path $pubDir 'icons') -Recurse -Force

Write-Host '4. Creating Linux-compatible drjanipour-host-ready.zip (POSIX forward slashes)...'
Push-Location $stagingDir
tar.exe -a -c -f $zipPath *
Pop-Location
if ($LASTEXITCODE -ne 0) { throw "tar.exe failed with exit code $LASTEXITCODE" }

Remove-Item -Recurse -Force $stagingDir

Write-Host "Done! Ready to upload: $zipPath"
