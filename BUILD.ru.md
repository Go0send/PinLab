# Сборка PinLab 1.0 для Windows x64

[English](BUILD.en.md) · [Обзор программы](README.md) · [Скачать PinLab.exe](https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe)

Эта страница для разработчиков. В готовую программу уже входят .NET и инструменты для быстрой симуляции.

## Подготовка

Для сборки нужны Windows x64, актуальная среда WebView2 с поддержкой JSPI, Node.js с npm и .NET SDK 10. Для версии 1.0.0 использовались Node.js 26.13.1 и .NET SDK 10.0.403. При первой сборке понадобится интернет для загрузки зависимостей из npm и NuGet.

Выберите подходящий способ получить исходники.

- **Полный архив.** Распакуйте [PinLab-Source.zip](https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Source.zip). В папке проекта уже лежат `runtime.zip` и каталог `Upstream` с исходниками Arduino CLI.
- **Git или стандартный ZIP от GitHub.** Положите [runtime.zip](https://github.com/Go0send/PinLab/releases/download/v1.0.0/runtime.zip) рядом с `Build.ps1`. Оставьте архив запакованным. Сценарий сборки проверит его контрольную сумму.

Выберите отдельный каталог с коротким путём, например `D:\Projects\PinLab`. На уровень выше будут создаваться рабочие папки `publish`, `runtime`, `tests`, `logs` и `uitests`. Выберите место, где эти имена свободны.

## Сборка и тесты

В PowerShell откройте каталог с `package.json` и запустите

```powershell
.\Build.ps1 -Tests
```

Сценарий проверит SHA-256 архива среды, установит зависимости, проверит типы TypeScript, соберёт интерфейс и значок, запустит тесты и подготовит `..\publish\PinLab.exe`. Чтобы повторно использовать установленные пакеты, добавьте `-ReusePackages`. Если тесты уже прошли, при следующей сборке можно убрать `-Tests`.

Для ручной сборки после проверки архива среды выполните

```powershell
npm.cmd ci --no-fund --no-audit
npm.cmd run build
npm.cmd run build:win
```

При первом запуске PinLab распакует встроенные инструменты. Платформы и библиотеки для реальных плат устанавливаются отдельно в меню **«Прошить»**. Если изменили `runtime.zip`, обновите ожидаемый хеш в `Build.ps1` и номер каталога среды в `native/Workbench.cs`.

## Как повторить сборку релиза

Чтобы проверить готовый файл, выполните `Get-FileHash .\PinLab.exe -Algorithm SHA256` и сравните результат с [SHA256SUMS.txt](https://github.com/Go0send/PinLab/releases/download/v1.0.0/SHA256SUMS.txt).

<details>
<summary><strong>Как собрать тот же EXE из тега v1.0.0 и сравнить SHA-256</strong></summary>

Откройте PowerShell в корне клонированного репозитория с тегом `v1.0.0` и файлом `runtime.zip`. Сценарий создаст рядом новую папку `PinLab-v1.0.0-check` и соберёт программу из чистого снимка тега. Локальные правки в сборку не попадут.

Git сохранит исходные переводы строк. Параметр `PathMap` заменит локальный путь в отладочных данных на `/_/PinLab`. При обычной сборке переводы строк, сведения Git и пути могут повлиять на хеш.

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

Последняя строка `True` означает, что SHA-256 совпал с опубликованным. Проверка прошла в Windows x64 с Node.js 26.13.1, npm 11.20.0 и .NET SDK 10.0.403. Другие версии инструментов могут дать другой результат.

</details>

## Устройство программы

- `app/data` хранит профили плат, модули и проекты-примеры.
- `app/models` содержит проект, проверку сети соединений, кодогенерацию, локальную веб-панель, CSV и виртуальные сигналы.
- `app/editor` содержит CodeMirror и управление вкладками. `app/ui`, `app/art`, `app/style.css` отвечают за интерфейс и векторные платы и датчики.
- `app/sim` содержит слой совместимости, исполнение WebAssembly и ATmega328P, физические приближения и протокол Worker. `firmware` содержит C++-заголовки быстрой модели. Это имитация части Arduino API. Реальный C++ собирает Arduino CLI со своими заголовками.
- `native` содержит оболочку для WebView2, работу с файлами, сборку, последовательный порт и подтверждение прошивки. Исходники проекта сохраняются в .pinlab, редактор поддерживает один плоский каталог скетча.
- `tests` содержит стенды. `scripts` содержит сборщик и процедуры подготовки сторонних компонентов. Файлы `extras` описывают необязательную экспериментальную сборку SDK двух чипов.
- `runtime.zip` содержит Arduino CLI, выбранные файлы WASI SDK и лицензии. `Upstream` содержит исходный архив отдельного Arduino CLI 1.6.0. Остальные программы и библиотеки сохраняют свои лицензии. Тексты и ссылки находятся внутри среды в `Notices`, лицензия Arduino CLI находится в `cli\LICENSE.txt`.

## Проверки

Для локальных тестов нужен распакованный `..\runtime`. Его готовит `.\Build.ps1 -Tests`. Применяется Node.js с WebAssembly.Suspending. Запускайте команды из каталога проекта.

- `npm.cmd test` проверяет пары плат и модулей, схему, генерацию, сериализацию, симуляцию, примеры и регистры I²C.
- `npm.cmd run test:mobile` проверяет пользовательские страницы ESP через локально перехваченные запросы в изолированном headless Edge.
- После установки платформ и библиотек в PinLab команды `node tests/hardware.cjs avr`, `node tests/hardware.cjs x32` и `node tests/hardware.cjs x66` компилируют отдельные стенды модулей. `node tests/hardware.cjs demos` компилирует примеры. `node tests/hardware.cjs all` компилирует скетч с индикатором по каждому профилю. `node tests/check-results.cjs` сверяет исходники и целевые платы со сводками. Первичная сборка может занять несколько часов. Для повторных проверок совпадающие успешные задания пропускаются. После смены версий платформ используйте новый каталог журналов. Путь к конфигурации можно передать в `PINLAB_CONFIG`.
- `node tests/extra-esp.cjs` проверяет дополнительные варианты C2 и C61 при наличии локальных SDK. Никакой из этих тестов не записывает данные в устройство.
- Для интерфейсных тестов закройте другие экземпляры PinLab и соберите Debug. В тестовом сеансе задайте `PINLAB_TEST_FILES` в абсолютный путь к пустой тестовой папке `..\uitests\files`. Запустите `node tests/window.cjs go`, затем `node tests/desktop-examples.cjs`, `node tests/desktop-flow.cjs`, `node tests/desktop-files.cjs`, `node tests/desktop-signals.cjs` и `node tests/desktop-compile.cjs`. Остановите тестовый экземпляр командой `node tests/window.cjs close`. Используйте отдельную рабочую папку. Тесты перезаписывают тестовые файлы, взаимодействуют только с локальной тестовой программой и не подтверждают прошивку. Для части проверок требуется установленный на этом ПК набор плат и библиотек. Отладочные переменные PINLAB_TEST_FILES, PINLAB_EDITOR, PINLAB_ROOT, PINLAB_RUNTIME, PINLAB_DEBUG_PORT не включены в рабочую сборку.

## Дополнительные SDK

Основное приложение собирается без этих процедур. Установленные на ПК локальные SDK для ESP32-C2 и ESP32-C61 относятся к Arduino-ESP32 4.0.0. Поддержка экспериментальная. Приложение ищет их в `%LOCALAPPDATA%\PinLab\SDK\4.0.0`. При переносе на другую машину потребуются совместимые пакеты. Для повторения подготовки использовались ESP-IDF 6.1.1 с подмодулями и [esp32-arduino-lib-builder](https://github.com/espressif/esp32-arduino-lib-builder/tree/1088015c61d6a2e24c1e32e1d88640ec95e4507e).

В отдельной рабочей папке разместите рядом с корнем исходников директории `idf`, `idftools`, `idfenv`, `builder`, `logs` и PowerShell-сценарии из `extras`. Для сборки подготавливался Python 3.12 с зависимостями ESP-IDF core по constraints v6.1, CMake и Ninja. Требуется компилятор esp-rv32 2512 из пакета Arduino-ESP32. В новой папке сборки для каждого из `esp32c2` и `esp32c61` запускались `idf-project.ps1 <chip> configure`, `node scripts/esp-include-rsp.cjs` из каталога исходников, `idf-project.ps1 <chip> build` и `idf-variants.ps1 <chip>`. После проверки журналов `node scripts/esp-prepare.cjs <chip>` переносит результат в локальный SDK. Это вспомогательные сценарии для данной версии окружения. Их запуск меняет каталог локального SDK. Испытания на физических чипах не проводились.
