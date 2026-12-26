$ErrorActionPreference = 'Stop'

function Assert-Command($name, $hint) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "$name was not found. $hint"
  }
}

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Assert-Command git 'Install Git for Windows from https://git-scm.com/download/win and run this again.'
Assert-Command node 'Install Node.js 24.15 or later from https://nodejs.org and run this again.'
Assert-Command npm 'Install Node.js 24.15 or later from https://nodejs.org and run this again.'

$nodeVersion = [version]((node -v) -replace '^v', '')
if ($nodeVersion -lt [version]'22.22.3') {
  throw "Node $nodeVersion is too old. Install Node.js 24.15 or later and run this again."
}

Write-Host "Using Node $(node -v) and npm $(npm -v)"
Write-Host 'Installing planner packages...'
npm install --prefix (Join-Path $repoRoot 'app')
Write-Host 'Installing server packages...'
npm install --prefix (Join-Path $repoRoot 'server')

Write-Host ''
Write-Host 'Setup finished.'
Write-Host 'Open this folder in Cursor, then run:'
Write-Host '  cd app'
Write-Host '  npm start'
Write-Host 'Planner: http://localhost:4200/planner'
