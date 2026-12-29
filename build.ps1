$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $blood = (Get-Command blood -ErrorAction SilentlyContinue).Source
    if (-not $blood) { $blood = "$HOME\AppData\Local\Programs\Blood\bin\blood.exe" }
    $llvm = Join-Path (Split-Path $PSScriptRoot) 'blood-fun\.tools\llvm\bin'
    if (Test-Path -LiteralPath $llvm) {
        if (-not $env:BLOOD_CC) { $env:BLOOD_CC = Join-Path $llvm 'clang.exe' }
        if (-not $env:BLOOD_WASM_LD) { $env:BLOOD_WASM_LD = Join-Path $llvm 'wasm-ld.exe' }
    }
    if (-not $env:BLOOD_DB) { $env:BLOOD_DB = Join-Path $env:TEMP 'Blood_Starpost_DB' }
    Set-Location engine
    & $blood test --engine vm
    if ($LASTEXITCODE) { throw 'Blood tests failed.' }
    & $blood build starpost --target wasm32-unknown-unknown --emit cdylib --release -o starpost.wasm
    if ($LASTEXITCODE) { throw 'Blood build failed.' }
    Set-Location $PSScriptRoot
    node --test tests/flight.mjs tests/galaxy.mjs tests/ride.mjs tests/dispatch.mjs tests/forecast.mjs tests/story.mjs tests/post.mjs tests/puffs.mjs tests/chase.mjs tests/glimpses.mjs
    if ($LASTEXITCODE) { throw 'Flight tests failed.' }
    node pack.mjs
    if ($LASTEXITCODE) { throw 'Packaging failed.' }
} finally {
    Pop-Location
}

