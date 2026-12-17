param([string]$chip='esp32c2',[string]$task='configure')
$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$env:IDF_PATH=Join-Path $root 'idf'
$env:IDF_TOOLS_PATH=Join-Path $root 'idftools'
$env:IDF_PYTHON_ENV_PATH=Join-Path $root 'idfenv'
$env:IDF_COMPONENT_CACHE_PATH=Join-Path $root 'idftools\cache'
$env:IDF_TARGET=$chip
$env:CHIP_VARIANT=$chip
$env:PYTHONUTF8='1'
$env:IDF_SKIP_CHECK_SUBMODULES='1'
$rv=Join-Path $env:LOCALAPPDATA 'PinLab\data\packages\esp32\tools\esp-rv32\2512\bin'
$env:PATH="$root\idfenv\Scripts;$rv;$env:PATH"
$dir=Join-Path $root $chip
if(-not (Test-Path -LiteralPath $dir)){
 New-Item -ItemType Directory -Force -Path $dir | Out-Null
 foreach($file in @('main','CMakeLists.txt','partitions.csv','configs','components')){Copy-Item -LiteralPath (Join-Path $root "builder\$file") -Destination $dir -Recurse}
 $core=Join-Path $env:LOCALAPPDATA 'PinLab\data\packages\esp32\hardware\esp32\4.0.0'
 $dest=Join-Path $dir 'components\arduino'
 New-Item -ItemType Directory -Force -Path $dest,"$dest\variants" | Out-Null
 foreach($file in @('cores','libraries','CMakeLists.txt','Kconfig.projbuild','idf_component.yml')){Copy-Item -LiteralPath (Join-Path $core $file) -Destination $dest -Recurse}
 Copy-Item -LiteralPath (Join-Path $core "variants\$chip") -Destination "$dest\variants" -Recurse
}
Set-Location $dir
$freq=if($chip -eq 'esp32c2'){'60m'}else{'80m'}
$ram=if($chip -eq 'esp32c61'){'configs/defconfig.qio_ram;'}else{''}
$low=if($chip -eq 'esp32c2'){'30m'}else{'40m'}
foreach($pair in @("dio_$freq","dio_$low","qio_$low")){
 $mode,$f=$pair.Split('_')
 $out="b_$pair"
 $config=Join-Path $dir "$out\sdkconfig"
 New-Item -ItemType Directory -Force -Path $out | Out-Null
 cmake.exe -S . -B $out -G Ninja "-DIDF_TARGET=$chip" "-DPYTHON=$root\idfenv\Scripts\python.exe" "-DSDKCONFIG_DEFAULTS=configs/defconfig.common;configs/defconfig.$chip;configs/defconfig.debug_none;${ram}configs/defconfig.$mode;configs/defconfig.$f" "-DSDKCONFIG=$config" '-DPYTHON_DEPS_CHECKED=1' '-DESP_PLATFORM=1' '-DCMAKE_EXPORT_COMPILE_COMMANDS=1' *> "$root\logs\$chip-$pair-config.log"
 if($LASTEXITCODE -ne 0){throw "cmake $pair"}
 $targets=@('bootloader')
 if($pair -eq "dio_$freq"){$targets+='esp-idf/spi_flash/libspi_flash.a'}
 ninja.exe -C $out -j 2 @targets *> "$root\logs\$chip-$pair-boot.log"
 if($LASTEXITCODE -ne 0){throw "boot $pair"}
 Write-Host "Built $chip $pair"
}
