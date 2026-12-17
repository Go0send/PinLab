[CmdletBinding()]
param([switch]$Tests,[switch]$ReusePackages)
$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $expected='79C03536EB2CD191F44D33E91391A7BE5AAD7479341FA985D7C0CD22970A26E9'
    $runtime=Join-Path $PSScriptRoot 'runtime.zip'
    if ((Get-FileHash -LiteralPath $runtime -Algorithm SHA256).Hash -ne $expected) {
        throw 'runtime.zip checksum mismatch. Check the original archive or update the hash for your own runtime.'
    }
    if (-not $ReusePackages) {
        npm.cmd ci --no-fund --no-audit
        if ($LASTEXITCODE -ne 0) {throw 'npm ci failed'}
    }
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) {throw 'TypeScript or esbuild failed'}
    if ($Tests) {
        $tools=Join-Path (Split-Path -Parent $PSScriptRoot) 'runtime'
        if (-not (Test-Path -LiteralPath $tools)) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            [System.IO.Compression.ZipFile]::ExtractToDirectory($runtime,$tools)
        }
        if (-not (Test-Path -LiteralPath (Join-Path $tools 'wasi\bin\clang++.exe'))) {throw 'Missing Clang in the sibling runtime directory.'}
        npm.cmd test
        if ($LASTEXITCODE -ne 0) {throw 'Simulator tests failed'}
    }
    npm.cmd run build:win
    if ($LASTEXITCODE -ne 0) {throw 'dotnet publish failed'}
    Get-FileHash -LiteralPath (Join-Path (Split-Path -Parent $PSScriptRoot) 'publish\PinLab.exe') -Algorithm SHA256
}
finally { Pop-Location }
