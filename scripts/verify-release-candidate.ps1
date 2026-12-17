$ErrorActionPreference = 'Stop'

Write-Host "Running lint, typecheck, unit tests, and production build..."
pnpm lint
pnpm typecheck
pnpm test
pnpm run build

if ($env:MONGODB_TEST_URI) {
  Write-Host "Running isolated integration tests..."
  pnpm test:integration
} else {
  Write-Warning "MONGODB_TEST_URI is not set; skipping pnpm test:integration."
}
