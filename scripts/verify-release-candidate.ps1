$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

function Invoke-Check {
  param([string[]]$Arguments)
  Write-Host "Running pnpm $($Arguments -join ' ')"
  & pnpm @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "Release gate failed: pnpm $($Arguments -join ' ') (exit $LASTEXITCODE)"
  }
}

Invoke-Check -Arguments @('install', '--frozen-lockfile')
Invoke-Check -Arguments @('lint')
Invoke-Check -Arguments @('typecheck')
Invoke-Check -Arguments @('test')
# The test runner validates the isolated URI, including values loaded from apps/api/.env.
# Never skip database or browser checks in a release verification run.
Invoke-Check -Arguments @('test:integration')
Invoke-Check -Arguments @('build')
Invoke-Check -Arguments @('--filter', '@issueflow/web', 'exec', 'playwright', 'install', 'chromium')
Invoke-Check -Arguments @('test:e2e')
Write-Host 'Automated release gates passed. Manual and deployed checks remain separate.'
