$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Test-Path 'node_modules')) {
  Write-Host '未检测到依赖，正在运行 npm ci。'
  npm ci
}

if (-not (Test-Path 'frontend/dist/index.html')) {
  Write-Host '未检测到生产构建，正在运行 npm run build。'
  npm run build
}

npm start
