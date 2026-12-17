# Building PinLab 1.0 on Windows x64

[Русский](BUILD.ru.md) · [English overview](README.en.md) · [Download the packaged app](https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe)

This page is for developers. The packaged executable already contains .NET and the tools for fast simulation.

## Set up the project

Use Windows x64, a recent WebView2 Runtime with JSPI, Node.js with npm and .NET SDK 10. The release was built with Node.js 26.13.1 and .NET SDK 10.0.403. The first dependency restore uses the npm and NuGet registries.

Choose one of these two starting points.

- Extract [PinLab-Source.zip](https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Source.zip). It includes `runtime.zip` and the original source archive for the bundled Arduino CLI in `Upstream`.
- Clone this repository and download [runtime.zip](https://github.com/Go0send/PinLab/releases/download/v1.0.0/runtime.zip) into the same directory as `Build.ps1`. The build script checks the archive against the expected SHA-256. Keep it zipped.

Choose a short path, for example `D:\Projects\PinLab`. Use a dedicated parent directory with free space for sibling directories named `publish`, `runtime`, `logs`, `tests` and `uitests`. These directories hold build output, extracted tools and test data.

## Build and test

In PowerShell, from the directory containing `package.json`, run

```powershell
.\Build.ps1 -Tests
```

This checks the tool archive, runs `npm.cmd ci`, type-checks TypeScript, bundles the UI, generates the icon, runs simulator tests, and publishes the WinForms host. The result is `..\publish\PinLab.exe`. Use `-ReusePackages` for a subsequent build with dependencies already installed. Leave off `-Tests` to skip the simulator suite.

If you prefer individual commands after verifying the runtime archive, the build steps are

```powershell
npm.cmd ci --no-fund --no-audit
npm.cmd run build
npm.cmd run build:win
```

The main application embeds the zipped compiler tools and extracts them on first launch. Board platforms and Arduino libraries for physical devices are separate downloads in **Прошить**. If you change `runtime.zip`, also update the expected hash in `Build.ps1` and the runtime directory version in `native/Workbench.cs`.

## Reproducing the release

To check a downloaded executable, run `Get-FileHash .\PinLab.exe -Algorithm SHA256` and compare the result with [SHA256SUMS.txt](https://github.com/Go0send/PinLab/releases/download/v1.0.0/SHA256SUMS.txt).

<details>
<summary><strong>Build the same executable from the v1.0.0 tag and compare SHA-256</strong></summary>

Start PowerShell at the root of a Git clone with the `v1.0.0` tag and `runtime.zip` in place. The script creates a fresh sibling directory named `PinLab-v1.0.0-check` and builds from the tag. Local edits stay in your working copy.

Git preserves the original line endings. `PathMap` maps the local path in the debug information to `/_/PinLab`. Line endings, Git metadata and local paths can affect the hash of a regular development build.

```powershell
$out = Join-Path (Split-Path -Parent $PWD.Path) 'PinLab-v1.0.0-check'
$src = Join-Path $out 'PinLab'
if (Test-Path -LiteralPath $out) { throw 'Choose a new output directory' }
$runtimeHash = '79C03536EB2CD191F44D33E91391A7BE5AAD7479341FA985D7C0CD22970A26E9'
if ((Get-FileHash .\runtime.zip -Algorithm SHA256).Hash -ne $runtimeHash) {
    throw 'Check runtime.zip'
}

New-Item -ItemType Directory -Path $out -ErrorAction Stop | Out-Null
git -c core.autocrlf=false archive -o "$out\source.zip" v1.0.0
if ($LASTEXITCODE) { throw 'Check the v1.0.0 tag' }
Expand-Archive -LiteralPath "$out\source.zip" -DestinationPath $src -ErrorAction Stop
Copy-Item -LiteralPath .\runtime.zip -Destination $src -ErrorAction Stop
Push-Location -LiteralPath $src
try {
    npm.cmd ci --no-fund --no-audit
    if ($LASTEXITCODE) { throw 'npm ci failed' }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Web build failed' }
    dotnet publish native/PinLab.csproj -c Release -r win-x64 --self-contained true `
        -p:PublishSingleFile=true "-p:PathMap=$src=/_/PinLab" -o ../publish
    if ($LASTEXITCODE) { throw 'Publish failed' }
    $hash = (Get-FileHash ..\publish\PinLab.exe -Algorithm SHA256).Hash
    $hash
    $hash -eq '9C2B176BC8B7C57FE0951F761386D7BB416880D78008B758F18A39F0DB9FD771'
}
finally {
    Pop-Location
}
```

A final `True` means the SHA-256 matches the published executable. The check passed on Windows x64 with Node.js 26.13.1, npm 11.20.0 and .NET SDK 10.0.403. Other toolchain versions may produce different results.

</details>

## Source layout

| Directory | Responsibility |
| --- | --- |
| [app/data](app/data) | Board definitions, the component catalog and built-in projects |
| [app/models](app/models) | Project persistence, wire validation, code generation, web controls, CSV and signals |
| [app/editor](app/editor), [app/ui](app/ui), [app/art](app/art) | CodeMirror tabs, panels, controls, board and module graphics |
| [app/sim](app/sim), [firmware](firmware) | WebAssembly and AVR execution, device approximations, worker protocol and C++ compatibility headers |
| [native](native) | WebView2 host, local storage, serial I/O, compilation and upload confirmation |
| [scripts](scripts), [tests](tests), [extras](extras) | Build tasks, verification fixtures and optional ESP SDK preparation |

## Additional checks

Run tests from the project root. The simulator tests require a Node.js release with `WebAssembly.Suspending` and the extracted sibling directory `..\runtime` created by `Build.ps1 -Tests`.

- `npm.cmd test` exercises board and part matching, circuit validation, code generation, serialization, virtual inputs, built-in projects and I²C registers.
- `npm.cmd run test:mobile` tests the generated ESP pages in headless Microsoft Edge. Local request interception connects the pages to the simulated sketch.
- After installing the required platforms and libraries, run `node tests/hardware.cjs avr`, `node tests/hardware.cjs x32` or `node tests/hardware.cjs x66` to compile model fixtures. Use `demos` for the examples and `all` for a small indicator sketch for every board profile. `node tests/check-results.cjs` compares source and target information with the reports. First runs may take hours. Matching successes are reused, so start with fresh logs after changing the toolchain. `PINLAB_CONFIG` can select the CLI configuration file.
- `node tests/extra-esp.cjs` checks additional C2 and C61 variants when the SDKs are present. These compilation tests do not flash a connected board.

For desktop UI tests, use a separate working copy. Close other instances of PinLab, build Debug and point `PINLAB_TEST_FILES` to an empty absolute `..\uitests\files` directory. The test scripts overwrite their own test files. Run `node tests/window.cjs go`, followed by the scripts in `tests` named `desktop-examples.cjs`, `desktop-flow.cjs`, `desktop-files.cjs`, `desktop-signals.cjs` and `desktop-compile.cjs`. Finish with `node tests/window.cjs close`. Some checks require installed board and library packages. The release build leaves out the debug path, profile and port overrides.

## Optional ESP32-C2 and C61 SDKs

These experimental builds use Arduino-ESP32 4.0.0, ESP-IDF 6.1.1 with submodules and [esp32-arduino-lib-builder](https://github.com/espressif/esp32-arduino-lib-builder/tree/1088015c61d6a2e24c1e32e1d88640ec95e4507e). PinLab looks for matching SDKs under `%LOCALAPPDATA%\PinLab\SDK\4.0.0`. They are optional and separate from the standard app build.

The preparation environment used Python 3.12 with ESP-IDF core dependencies and v6.1 constraints, CMake, Ninja and the esp-rv32 2512 toolchain. The scripts in `extras` are version-specific. In a separate build directory per target, the preparation sequence was `idf-project.ps1 <chip> configure`, `node scripts/esp-include-rsp.cjs` from the project root, `idf-project.ps1 <chip> build` and `idf-variants.ps1 <chip>`. Inspect the logs before running `node scripts/esp-prepare.cjs <chip>`. That last step changes the local SDK directory. Physical C2 and C61 boards were not tested.

## Third-party tools

The runtime contains an unmodified Arduino CLI 1.6.0 executable and selected WASI SDK 35.0 tools. See `Notices/COMPONENTS.txt` and `cli/LICENSE.txt` inside `runtime.zip` for provenance, licenses and notices. The [full source bundle](https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Source.zip) includes the upstream Arduino CLI source and its build instructions.
