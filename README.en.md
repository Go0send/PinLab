<p align="center">
  <a href="README.md">Русский</a> &nbsp; · &nbsp; <strong>English</strong> &nbsp; &nbsp; | &nbsp; &nbsp; <a href="https://github.com/Go0send/PinLab/releases/tag/v1.0.0">Release 1.0.0</a> &nbsp; · &nbsp; <a href="https://github.com/Go0send/PinLab/issues">Report an issue</a>
</p>

<p align="center">
  <img src="media/pinlab-en.svg" width="100%" alt="PinLab — from circuit to firmware. Windows x64, Arduino, ESP32 and ESP8266. 120 components, 37 examples and 27 board profiles.">
</p>

<p align="center">
  <a href="https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe"><img src="media/get-en.svg" height="44" alt="Download PinLab.exe for Windows x64"></a> &nbsp;
  <a href="https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Examples.zip"><img src="media/demos-en.svg" height="44" alt="Download 37 projects"></a> &nbsp;
  <a href="https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Guide-RU.html"><img src="media/guide-en.svg" height="44" alt="Download the Russian manual"></a> &nbsp;
  <a href="https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Source.zip"><img src="media/source-en.svg" height="44" alt="Download complete source with build tools"></a>
</p>

**PinLab** is a Windows workbench for building Arduino, ESP32 and ESP8266 circuits. Connect a sensor, change its input and watch the sketch respond on a virtual display. The first example runs locally, without a board, an account or a network connection.

> [**Download PinLab.exe**](https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe) · Windows x64 · 122.5 MiB · Russian app interface · English documentation
>
> Already running a sketch? **F5** pauses or resumes it. **F10** advances the simulation by 100 ms while paused.

[First circuit](#start) · [Workspace](#features) · [Examples](#examples) · [Hardware](#hardware) · [Shortcuts](#keys) · [Build from source](#build)

[![Smart Light running in PinLab. An ESP32, light sensor, button, OLED, LED, C++ and serial output share one workspace.](media/workbench.png)](media/workbench.png)

<a name="start"></a>
## Your first circuit

1. Open **PinLab.exe**. PinLab unpacks its tools under `%LOCALAPPDATA%\PinLab` on first launch. It needs a recent Microsoft Edge WebView2 Runtime with JSPI support. The packaged app includes .NET.
2. On first launch **Умный свет** (Smart Light) starts automatically. To reopen it, choose **Примеры → Умный свет** and press **F5** if stopped.
3. Move the light sensor slider to **70%**. The LED goes dark. Hold the blue push button, then release it. Lower the slider to **20%** and the light stays on. Compare the OLED reading with **Монитор** (Monitor).
4. Stop with **Shift + F5**. In **Код** (Code), change the threshold from `40` to `60` on the line below. Press **F5** and try **50%**. The same sensor value now turns the LED on.

```cpp
bool on = light < 40 || pressed;
```

Use **Ctrl + Shift + S** to save your own `.pinlab` project. It keeps the wiring, component settings, logic and sketch together.

<a name="features"></a>
## Inside the workbench

| Area | What you can do |
| --- | --- |
| **Схема · Circuit** | Place modules on the canvas. Let PinLab pick pins or draw the connections yourself. Inspect power, short-circuit, pin assignment and I²C address warnings. Open **План подключения** for a wiring list and parts list. |
| **Логика · Logic** | Build threshold, toggle, timer and two-condition rules. Add hysteresis to avoid flicker. Review generated C++ in **Код**. Editing it by hand switches the project to code mode. |
| **Код · Code** | Edit a single `.ino` or a sketch split across headers and `.cpp` files. Check the code for the simulator, run it and inspect output in the serial monitor. |
| **График · Plot** | Drive inputs with a sine wave, triangle, pulse, noise or a CSV recording. Compare analog values with digital pins over time. Pause and export data to CSV. |
| **HTTP** | Test local GET and POST requests, read virtual sensor values and switch outputs from a simulated dashboard. A real phone needs hardware running a network sketch. |
| **Custom parts** | Define a GPIO module or an I²C device, choose register formats, byte order, scale and offset. Save a reusable `.pinpart` template. |
| **Files** | Save a diagram as PNG, export a single sketch as `.ino` or a multi-file sketch as ZIP. Keep editable projects in `.pinlab` files and recover local drafts. |

<table>
  <tr>
    <td width="50%" valign="top"><a href="media/logic.png"><img width="100%" src="media/logic.png" alt="Two conditions"></a><br><strong>Two conditions</strong><br>Turn on a light only when motion is detected in the dark.</td>
    <td width="50%" valign="top"><a href="media/signals.png"><img width="100%" src="media/signals.png" alt="Day and night"></a><br><strong>Day and night</strong><br>Compare a changing light level with the instant the output switches.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="media/tft.png"><img width="100%" src="media/tft.png" alt="Color gauge"></a><br><strong>Color gauge</strong><br>Turn the knob and watch the ST7735 bar change color.</td>
    <td width="50%" valign="top"><a href="media/panel.png"><img width="100%" src="media/panel.png" alt="Phone control"></a><br><strong>Phone control</strong><br>Read two inputs and control an LED from the simulated dashboard.</td>
  </tr>
</table>

[Light theme](media/daylight.png) · [Board and upload dialog](media/upload.png) · Select any image to view it at full size.

<a name="examples"></a>
## Pick your next experiment

There are 37 projects under **Примеры** (Examples). You can also [download all 37 projects](https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Examples.zip), extract the ZIP and open `English.html`. Search by component or filter by board family. In PinLab press **Ctrl + O** and select a file from the `projects` folder.

| Example in the app | Board | Try this |
| --- | --- | --- |
| Первое мигание · Blink | Nano | Halve the `delay` values and compare the blink rate. |
| Метеостанция · Weather station | NodeMCU | Change the DHT22 temperature and humidity. The LCD refreshes after two seconds. |
| Парктроник · Parking sensor | Nano | Reduce the distance to 25 cm to trigger the LED and buzzer. |
| Два канала по Wi-Fi · Two Wi-Fi channels | ESP32 | Edit the BME280 readings and switch the two relays separately in HTTP. |
| Скетч из трёх файлов · Three-file sketch | Nano | Change the fade speed on the `Fade.cpp` tab and hold the button. |
| Сканер шины I²C · I²C scanner | NodeMCU | Read the detected addresses in the monitor. Stop, change the OLED address and run again. |

<details>
<summary><strong>Board profiles and components</strong></summary>

The editor includes 27 profiles. Each defines a board layout and available pins. Installed Arduino CLI packages determine which hardware targets you can compile for.

- **Arduino** — Nano with two bootloader options, Uno R3 and Mega 2560.
- **ESP8266 and ESP8285** — NodeMCU, D1 mini, D1 mini Pro, ESP-12E/F, ESP-01 and ESP8285.
- **ESP32** — DevKit V1, DevKitC, S3, two C3 variants, S2, C6 and C6 SuperMini, H2, Arduino Nano ESP32, D1 mini, ESP32-CAM and GPIO profiles for C5, P4, S31, C2 and C61.

The [120-model catalog](app/data/catalog.ts) includes photoresistors, DHT22, BME280, DS18B20, HC-SR04, MPU6050, ADS1115, OLED, LCD, ST7735/ST7789/ILI9341 TFTs, matrices, relays, buttons, servos and motors. The ESP-01 has very few free pins. If automatic wiring leaves pins unconnected, check the diagnostics and choose a suitable board.

</details>

<a name="hardware"></a>
## From simulation to USB

| Mode | How it works |
| --- | --- |
| **Fast simulation · F5** | Local Clang compiles your sketch to WebAssembly. Models implement a subset of Arduino APIs and device drivers. Use it to test control logic, displays and data flows. |
| **HEX · ATmega328P** | For compatible Nano and Uno circuits, select HEX beside the Run button. Arduino CLI builds the firmware and AVR8js executes its instructions. Requires the Arduino AVR platform. |
| **Прошить · Hardware** | Arduino CLI compiles for a specific board. Build the sketch, export the firmware or write it to the device over USB. |

1. Open **Прошить → Пакеты плат** (Upload → Board packages). Install the matching platform and check dependencies in **Библиотеки** (Libraries). Installation requires internet access.
2. In **Плата и порт** (Board and port), choose the actual model and settings. Click **Собрать** (Compile) to check the code or **Прошивка ZIP** to save firmware to disk.
3. To flash the board, connect it via USB, select its COM port and click **Загрузить на плату** (Upload to board). Confirm that you want to replace the existing firmware.

> **Before connecting hardware**, check the pinout and supply voltage against your board documentation. Simulated voltages, timing and mechanics are approximate. The simulated network is isolated. ESP32-C2 and C61 support is experimental and needs additional SDKs.
>
> Remove private Wi-Fi names and passwords from your project and sketch before sharing them.

<a name="keys"></a>
## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>N</kbd> / <kbd>Ctrl</kbd> + <kbd>O</kbd> | New / open project |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Save / save as |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> / <kbd>Ctrl</kbd> + <kbd>F</kbd> | Find a component / search the editor |
| <kbd>V</kbd> / <kbd>H</kbd> / <kbd>W</kbd> | Select, pan, wire |
| <kbd>F</kbd> / <kbd>R</kbd> / <kbd>Ctrl</kbd> + <kbd>D</kbd> | Fit circuit, rotate, duplicate |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Undo / redo |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Check code for the simulator |
| <kbd>F5</kbd> / <kbd>F10</kbd> | Run, pause, resume / step 100 ms while paused |
| <kbd>Ctrl</kbd> + <kbd>F5</kbd> / <kbd>Shift</kbd> + <kbd>F5</kbd> | Restart / stop |
| <kbd>F1</kbd> | Open in-app help in Russian |

<a name="build"></a>
## Building from source

To run the app, download [PinLab.exe](https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe). For development, the [complete source bundle](https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Source.zip) includes `runtime.zip` and the upstream Arduino CLI source. For a Git clone or GitHub’s automatic source archive, place [runtime.zip](https://github.com/Go0send/PinLab/releases/download/v1.0.0/runtime.zip) next to `Build.ps1` and **leave it zipped**.

1. Extract the project to a dedicated short path such as `D:\Projects\PinLab`. Reserve the sibling directories `publish`, `runtime`, `logs`, `tests` and `uitests` for build and test output.
2. Install Node.js with npm, .NET SDK 10 and a recent WebView2 Runtime on Windows x64. The tested toolchain uses Node.js 26.13.1 and .NET SDK 10.0.403. The initial npm and NuGet restore requires internet access.
3. From the directory containing `package.json`, run the following command in PowerShell.

```powershell
.\Build.ps1 -Tests
```

The build script verifies the runtime SHA-256, installs dependencies, type-checks TypeScript, builds the interface, runs the test suite and publishes `..\publish\PinLab.exe`.

[Detailed build notes](BUILD.en.md) · [Models and wiring](app/models) · [Simulator](app/sim) · [Windows host](native) · [Tests](tests)

<details>
<summary><strong>How version 1.0.0 was tested</strong></summary>

- The fast simulator suite covered 120 models and 37 included projects. Automatic wiring was checked across 3,240 board and component combinations. Nine models need more pins or a bus than the ESP-01 can provide. The measurement probe requires a test point.
- The Arduino CLI checks covered 424 compilation jobs. These comprised 120 fixtures on each of three targets (Nano, ESP32 DevKit V1 and NodeMCU), 37 examples and 27 small profile sketches. No physical hardware was involved in that run.
- Other checks included Windows 11 x64 startup, multi-file sketches, pausing and stepping, firmware export, CSV playback and local HTTP dashboards. Verify your download with `Get-FileHash .\PinLab.exe -Algorithm SHA256` and the [published checksums](https://github.com/Go0send/PinLab/releases/download/v1.0.0/SHA256SUMS.txt).

</details>

## Help

- **The window does not open** — check your [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) version and allow time for first-run extraction.
- **Simulation works but the hardware build fails** — check the platform, target board and libraries in **Прошить**. The target needs its own installed packages.
- **Found a bug?** [Open an issue](https://github.com/Go0send/PinLab/issues/new) with your Windows version, board, reproduction steps and expected result. Remove credentials from any attachments.

<p align="center"><a href="https://github.com/Go0send/PinLab/releases/latest/download/PinLab.exe"><b>Download PinLab</b></a> &nbsp; · &nbsp; <a href="https://github.com/Go0send/PinLab/releases/download/v1.0.0/PinLab-Guide-RU.html">Offline manual (RU)</a> &nbsp; · &nbsp; <a href="README.md">Русский</a></p>
