// Optional offline handbook. Use the screenshots created by the desktop and mobile tests.
const fs=require('node:fs'),path=require('node:path')
const {pkg}=require('../tests/compile.cjs')
const out=path.resolve(process.argv[2]||'../../outputs')
const img=name=>{
 const file=path.resolve('../uitests',name+'.png')
 return fs.existsSync(file)?'data:image/png;base64,'+fs.readFileSync(file).toString('base64'):''
}
const hero=img('release-main'),wave=img('plot-pins'),logic=img('release-logic'),phone=img('phone-dualweb')
const logo='data:image/svg+xml;base64,'+fs.readFileSync('app/assets/icon.svg').toString('base64')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const sample=p=>p&&p.length?`<a class="capture" data-image href="${p}"><img alt="Окно PinLab" src="${p}"></a>`:''
const options=values=>[...new Set(values)].map(v=>`<option>${esc(v)}</option>`).join('')
const docs=[
 ['Arduino CLI','https://docs.arduino.cc/arduino-cli/getting-started/'],
 ['Arduino Nano','https://docs.arduino.cc/hardware/nano/'],
 ['Arduino Nano ESP32','https://docs.arduino.cc/hardware/nano-esp32/'],
 ['Ядро ESP32','https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html'],
 ['Поддерживаемые чипы Espressif','https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/index.html'],
 ['ESP8266 и его вход A0','https://arduino-esp8266.readthedocs.io/en/latest/reference.html'],
 ['АЦП ESP32','https://docs.espressif.com/projects/esp-faq/en/latest/software-framework/peripherals/adc.html'],
 ['Внешний ADS1115','https://learn.adafruit.com/adafruit-4-channel-adc-breakouts/arduino-code'],
 ['Графика Adafruit GFX','https://learn.adafruit.com/adafruit-gfx-graphics-library/graphics-primitives'],
 ['TMP117','https://www.ti.com/lit/ds/symlink/tmp117.pdf'],
 ['INA226','https://www.ti.com/lit/ds/symlink/ina226.pdf'],
 ['LM75B','https://www.nxp.com/docs/en/data-sheet/LM75B.pdf'],
 ['AS5600','https://look.ams-osram.com/m/dea9085545cea895/original/AS5600_AB-POT_UG000378_1-00.pdf'],
 ['Microsoft WebView2 Runtime','https://developer.microsoft.com/microsoft-edge/webview2/']
]
const navigation=[['start','Первый запуск'],['build','Своя схема'],['code','Редактор C++'],['signals','Датчики и график'],['wifi','Панель ESP'],['flash','Прошивка и COM'],['boards','Платы'],['parts','Модули'],['examples','Примеры'],['keys','Клавиши'],['limits','Ограничения'],['help','Решение проблем']]
const examples=pkg.examples.map(e=>[e,e.make()])
const html=`<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light">
<title>PinLab · Руководство</title><link rel="icon" href="${logo}">
<style>
*{box-sizing:border-box}html{scroll-padding-top:22px}body{margin:0;color:#e5edf9;background:#10151d;font:16px/1.62 'Segoe UI',Arial,sans-serif}
body>div{max-width:1280px;margin:auto;display:grid;grid-template-columns:244px minmax(0,1fr);gap:54px;padding:0 40px}
nav{position:sticky;top:0;height:100dvh;padding:32px 22px 18px 0;border-right:1px solid #283442;display:flex;flex-direction:column;overflow:auto;gap:3px}
nav a,.brand{display:flex;align-items:center;text-decoration:none;padding:7px 13px;color:#b1bfd0;border-radius:7px;font-size:15px}
nav a:hover,nav a.active{background:#1d2b36;color:#5ee8c1}nav .brand{gap:9px;color:#eff8ff;font-size:24px;padding-top:0;margin-bottom:12px}
.brand img{width:32px}.brand i{font-style:normal;color:#5ee8c1}small{color:#8e9eb3;font-size:13px;font-weight:450}
.brand small{margin-left:auto;font:13px Consolas,monospace}
main{padding:42px 0 80px;min-width:0}section{border-bottom:1px solid #2d3746;padding:14px 0 38px;margin-bottom:22px}
section:first-child{padding-top:0}.tag{font-size:13px;letter-spacing:1.6px;color:#5ce7c1;font-weight:650}
h1,h2,h3{line-height:1.23;letter-spacing:-.02em;color:#f4f8ff}h1{font-size:clamp(35px,4vw,47px);margin:8px 0 14px}h2{font-size:31px;margin:0 0 15px}h3{font-size:20px;margin:28px 0 7px}
p,li{color:#c3cede}p{margin:10px 0 14px}ol,ul{padding-left:22px}li{margin:9px 0;padding-left:4px}li::marker{font-weight:700;color:#5ee8c1}
strong,b{color:#f4f8ff}a{color:#67dcca}code,kbd{font:0.91em Consolas,monospace;background:#202d3f;border:1px solid #334056;color:#a7d6ff;border-radius:5px;padding:1px 5px}kbd{white-space:nowrap}code{overflow-wrap:anywhere}
.lead{font-size:19px;line-height:1.54;color:#c9d6e8;max-width:840px}
.capture{display:block;cursor:zoom-in;margin:21px 0}.capture img{display:block;width:100%;border:1px solid #344256;border-radius:12px}
aside{padding:12px 18px;margin:18px 0 0;border-left:3px solid #5ae6bb;background:#162c30;border-radius:0 9px 9px 0;font-size:15px;color:#c6e8e1}
.warn{border-color:#e4b46a;background:#29251f;color:#f2d9ad}
table{width:100%;border-collapse:collapse;font-size:15px;line-height:1.48}th,td{text-align:left;padding:12px 14px;border-bottom:1px solid #2b3646;vertical-align:top;overflow-wrap:anywhere}th{color:#a7b6cc;font-weight:550;font-size:14px;background:#1a222f}td:first-child{width:31%;color:#eaf1fa}td{color:#bbcadc}td small{display:block;margin-top:3px;overflow-wrap:anywhere}td p{margin:5px 0}
input,select,button{background:#1b2533;font:15px 'Segoe UI',sans-serif;color:#eef6ff;padding:9px 12px;border:1px solid #32425a;border-radius:7px;min-width:0}button{cursor:pointer;color:#79e6c6}button:hover{border-color:#58d4af}input:focus-visible,select:focus-visible,button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #56ddbb;outline-offset:3px}
.filters{display:flex;align-items:center;gap:12px;margin:18px 0}.filters input{flex:1}.filters output{color:#7ceacf}select{max-width:45%}
.scroll{overflow:auto;max-height:min(65vh,700px);border:1px solid #2c394d;border-radius:10px;scrollbar-color:#405472 transparent}
.scroll thead{position:sticky;top:0}.scroll tr:last-child td{border-bottom:none}tbody tr:hover{background:#182230}
#examples td:last-child{width:105px}#examples button{font-size:14px;padding:7px 11px}.phone{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:25px;align-items:start}.phone img{width:100%;border-radius:16px;border:1px solid #334056}
summary{cursor:pointer;color:#e7edf7;font-weight:550;padding:11px 0}details{border-bottom:1px solid #293445}details:last-child{border-bottom:none}details p{padding:0 15px 9px;margin:0}.links{display:flex;flex-wrap:wrap;gap:9px 20px;font-size:14px}.links a{text-underline-offset:3px}
dialog{max-width:98vw;max-height:98vh;background:#10151d;border:1px solid #44546b;border-radius:12px;padding:3px}dialog img{max-width:94vw;max-height:93vh;display:block}dialog::backdrop{background:#070b12e8}dialog button{position:absolute;right:15px;top:15px}
[hidden]{display:none!important}
@media(max-width:980px){body>div{gap:24px;padding:0 20px;grid-template-columns:195px minmax(0,1fr)}nav a{font-size:14px}nav{padding-right:10px}}
@media(max-width:760px){body>div{display:block;padding:0 16px}nav{position:static;height:auto;flex-direction:row;flex-wrap:wrap;gap:2px;border-right:none;border-bottom:1px solid #2b3646;padding:20px 0 14px}nav a{padding:4px 8px}nav .brand{width:100%;margin-bottom:4px;padding-left:5px}main{padding:24px 0}.phone{display:block}.phone img{max-width:220px}th,td{font-size:13px;padding:8px}.filters{gap:6px;flex-wrap:wrap}.filters input{flex-basis:100%}.filters select{max-width:82%}h2{font-size:26px}#examples button{padding:6px;font-size:12px}#examples td:last-child{width:70px}}
@media print{body>div{display:block;padding:0}nav,button,dialog,.filters{display:none!important}body,*{background:white!important;color:#111!important}h2,h3{break-after:avoid}.scroll{max-height:none;overflow:visible}.scroll thead{position:static}tr{break-inside:avoid}details:not([open])>*{display:block!important}}
</style></head>
<body><div><nav><a class="brand" href="#start"><img alt="" src="${logo}"><b>Pin<i>Lab</i></b><small>1.0</small></a>
${navigation.map(([key,title])=>`<a href="#${key}">${title}</a>`).join('')}</nav>
<main><section id="start"><div class="tag">PINLAB 1.0 · WINDOWS X64</div>
<h1>Первый запуск</h1>
<p class="lead">Откройте <strong>PinLab.exe</strong>. При первом запуске распакуются инструменты и начнёт работать схема «Умный свет» с ESP32. Для неё не нужна плата или подключение к интернету.</p>
${sample(hero)}
<ol><li>Потяните регулятор под фоторезистором вправо, выше 40%. Светодиод погаснет, число на OLED изменится.</li>
<li>Зажмите кнопку на схеме. Пока вы её держите, светодиод горит независимо от уровня освещения.</li>
<li>Справа найдите условие <code>light &lt; 40</code>. Замените 40 на 75, нажмите <kbd>Ctrl F5</kbd> и проверьте новый порог.</li>
<li>Сохраните проект через <kbd>Ctrl S</kbd>. Если при следующем запуске откроется черновик, нажмите <kbd>F5</kbd>, чтобы снова запустить программу.</li></ol>
<aside>Первый проект всегда можно открыть в меню «Примеры». Внутри самой программы справка открывается по <kbd>F1</kbd>. На этой странице нажмите на снимок окна, чтобы его увеличить.</aside>
</section>
<section id="build"><h2>Соберите свою схему</h2>
<p>Для первого опыта удобно взять Arduino Nano, кнопку и светодиод со встроенным резистором.</p>
<ol><li>Нажмите <kbd>Ctrl N</kbd>, задайте имя и выберите Arduino Nano. Начните с конструктора.</li>
<li>Слева в каталоге нажмите «Кнопка» и «Светодиод». Их также можно перетащить в рабочую область. При включённом автоподключении программа подберёт свободные выводы.</li>
<li>Справа откройте «Логика». Назначьте кнопку источником для светодиода. Условия можно объединять через И и ИЛИ. Полоса возврата задаёт разницу порогов включения и выключения.</li>
<li>Запустите проект и нажмите на кнопку. Встроенный пример «Кнопка с памятью» покажет, как переключать состояние одним нажатием.</li></ol>
${sample(logic)}
<h3>Провода и детали</h3>
<p>Щёлкните по двум контактам или протяните провод между ними. Щелчок по проводу открывает выбор цвета, двойной щелчок ставит точку изгиба. Выберите модуль и откройте «Свойства», чтобы задать цвет, номер вывода, адрес или показания. Перемещайте схему инструментом «Рука». Колесо меняет масштаб, <kbd>F</kbd> помещает схему целиком в окно.</p>
<p>Откройте меню с названием проекта и выберите «План подключения». В нём есть таблица соединений и перечень деталей. Их можно сохранить в CSV, а изображение схемы в PNG. Щелчок по строке помогает найти элемент на схеме.</p>
<h3>Если нужной модели нет</h3>
<p>Нажмите «Свой модуль». Для простого устройства укажите тип входа или выхода. В расширенном конструкторе можно описать до восьми сигналов GPIO, включая АЦП, ШИМ и активный низкий уровень. Для датчиков I²C доступны до восьми читаемых регистров, размеры 8 и 16 бит, знаковые значения, порядок байтов, множитель и смещение. Модуль можно сохранить в личный каталог и в файл <code>.pinpart</code>.</p>
<p>Сверьте регистры с документацией устройства. В симуляторе показания задаются вручную или автоматически, а генератор читает регистры через Wire. Инициализацию, запись настроек и нестандартные протоколы добавьте в C++.</p></section>
<section id="code"><h2>Редактор Arduino C++</h2>
<p>Во вкладке «Код» виден результат конструктора. Первая правка включает ручной режим. При возвращении к правилам можно сохранить предыдущий текст как резервную копию внутри проекта. Программа не переводит произвольный C++ обратно в правила.</p>
<p>Кнопка «+» у имени <code>sketch.ino</code> открывает управление файлами. Добавьте вкладку <code>Fade.h</code> с объявлением функции и подключите её через <code>#include "Fade.h"</code>. В файле <code>Fade.cpp</code> разместите реализацию. Откройте готовый «Скетч из трёх файлов», если хотите увидеть этот приём на практике.</p>
<ul><li><kbd>Ctrl Enter</kbd> проверяет код для быстрой симуляции. Щёлкните по ошибке, чтобы перейти к строке. Для внешних библиотек используйте «Прошить → Собрать».</li>
<li>Основной .ino и до 24 дополнительных .ino, .h, .hpp, .cpp могут находиться в одной папке. Дополнительные .ino идут после основного в алфавитном порядке. Используйте короткие имена из латинских букв и цифр. Общий предел составляет 800 000 символов.</li>
<li>Через <kbd>Ctrl O</kbd> откройте .pinlab, одиночный .ino, несколько выбранных вместе файлов скетча или ZIP с исходниками в одной папке. Если .ino несколько, назовите основной файл по имени папки.</li></ul>
<table><thead><tr><th>Файл</th><th>Что сохраняется</th></tr></thead><tbody>
<tr><td>.pinlab</td><td>Схема, плата, правила, программные файлы, пользовательские модели и записанные входные сигналы. Лучший вариант для продолжения работы в PinLab.</td></tr>
<tr><td>.ino или ZIP исходников</td><td>Одиночный скетч или папка PinLabSketch с несколькими исходниками. Для открытия в Arduino IDE распакуйте ZIP.</td></tr>
<tr><td>Прошивка ZIP</td><td>Скомпилированные файлы для выбранной платы, в том числе HEX или BIN, точный идентификатор платы и SHA-256 в board.txt. Исходники сохраняйте отдельно.</td></tr>
<tr><td>.pinpart</td><td>Шаблон модуля для расширенного конструктора.</td></tr>
<tr><td>.png, .csv, .txt</td><td>Изображение схемы, план подключения, список деталей, записи графика и журналы.</td></tr></tbody></table>
<aside>Последний черновик и недавние проекты хранятся на этом ПК. Регулярно сохраняйте проекты в .pinlab, особенно перед очисткой данных приложения.</aside>
</section>
<section id="signals"><h2>Датчики и график</h2>
<p>В примере «День и ночь» фоторезистор меняет освещённость автоматически. Выберите его и откройте «Свойства». Можно задать плавную волну, рост и спад, импульсы, случайные значения или воспроизвести запись. Ручная правка значения выключает автоматический сигнал на этом канале.</p>
${sample(wave)}
<table><thead><tr><th>Источник графика</th><th>Что на нём видно</th></tr></thead><tbody>
<tr><td>Симулятор</td><td>Числа из Serial. Для имён линий выводите, например, <code>temp:23.5 hum:54</code> одной строкой.</td></tr>
<tr><td>Пины · В</td><td>Примерные уровни входов и выходов. Для ШИМ отображается усреднённое напряжение. Короткие импульсы между кадрами могут быть пропущены.</td></tr>
<tr><td>COM</td><td>Числа с подключённой платы. Сначала выберите порт и скорость на вкладке COM, затем откройте порт.</td></tr></tbody></table>
<p>Щелчок по названию линии прячет её. Наведите мышь на график, чтобы прочитать значения в этот момент. Пауза рядом с источником фиксирует график, оставляя симуляцию включённой. Значок загрузки сохраняет данные выбранного источника в CSV.</p>
<h3>Как повторить показания</h3>
<p>Откройте свойства датчика и выберите «Загрузить из CSV…», «Повторить с графика» или «Повторить с COM». При нескольких столбцах выберите нужный. Поддерживаются файлы до 2 МБ с разделителем в виде запятой, точки с запятой или табуляции. Длинные серии сокращаются до 600 точек. Время в первом столбце можно указать в миллисекундах или подписать «Время (с)». Значения ограничиваются диапазоном поля.</p>
</section>
<section id="wifi"><h2>Панель ESP</h2><div class="phone"><div>
<p>Откройте «Управление с телефона» или «Два канала по Wi-Fi» и нажмите <kbd>F5</kbd>. Во вкладке HTTP появятся показания и кнопки. Попробуйте изменить показания датчика и переключить один выход. Для просмотра ответов сервера выберите «Запросы».</p>
<p>В симуляторе обмен запросами происходит внутри приложения. Для настоящего телефона запишите прошивку на совместимую ESP. Откройте монитор COM на 115200 бод. Подключите телефон к сети с именем и паролем из «Логики», затем откройте в браузере адрес, который вывела плата. Это локальная сеть без облака. Если телефон предлагает сменить сеть из-за отсутствия интернета, оставьте подключение к ESP.</p>
<aside class="warn">Участники этой сети могут управлять выходами. Используйте отдельный пароль. Он попадает в проект, скетч и прошивку. Перед передачей файлов замените его. Публичный доступ из интернета в PinLab не настроен.</aside></div>
${phone?`<img src="${phone}" alt="Мобильная панель с двумя каналами">`:''}</div></section>
<section id="flash"><h2>Прошивка и COM</h2>
<p>Нажмите «Прошить». Открытие окна само по себе ничего не записывает. На исходном ПК уже подготовлены Arduino AVR Boards, ESP32, ESP8266 и библиотеки для примеров. На другом ПК откройте «Пакеты плат» и «Библиотеки». Первая установка через интернет может занять несколько гигабайт.</p>
<ol><li>Сопоставьте надпись на плате и её документацию с выбранным профилем. Для Nano с прежним загрузчиком есть отдельный профиль. Для конкретной версии выберите модель из списка установленных плат, затем параметры процессора, памяти и загрузки.</li>
<li>Нажмите «Собрать». Вкладка «Сборка» покажет результат Arduino CLI. Для сохранения бинарных файлов без подключения платы выберите «Прошивка ZIP».</li>
<li>Подключите плату по USB кабелем с передачей данных. Обновите список портов и выберите порт своей платы. Освободите его в других программах. Закройте монитор COM перед записью.</li>
<li>Убедитесь, что хотите заменить текущую прошивку. Выберите «Загрузить на плату» и подтвердите запись. После успешного окончания откройте COM со скоростью из <code>Serial.begin()</code>.</li></ol>
<aside class="warn">Номера выводов в ручном C++ при смене платы остаются прежними. До переноса схемы на стол сверьте распиновку, допустимые уровни сигналов, питание и ток по документации своих плат и модулей. Для нагрузок, которые требуют драйвера или отдельного питания, проверьте реальную схему подключения. Автоподбор и моделирование не дают гарантии электрической совместимости.</aside></section>
<section id="boards"><h2>Платы</h2>
<p>В симуляторе есть ${pkg.boards.length} быстрых профилей. Для настоящей компиляции этот ПК показал 490 целей из установленных пакетов, включая разные изделия на одних и тех же чипах. У дополнительных плат используется ближайшая логическая схема. Назначение контактов у конкретной ревизии проверьте отдельно.</p>
<div class="scroll"><table><thead><tr><th>Быстрый профиль</th><th>Особенности и цель сборки</th></tr></thead><tbody>${pkg.boards.map(b=>`<tr><td>${esc(b.name)}</td><td>${esc(b.note)}<small>${esc(b.fqbn)}</small></td></tr>`).join('')}</tbody></table></div>
<p>ESP32-C2 и C61 используют экспериментальные локальные библиотеки ESP-IDF 6.1.1 для Arduino-ESP32 4.0.0. На этом ПК они подготовлены отдельно. Перенос одного EXE на другой компьютер не перенесёт эти SDK, установленные пакеты и библиотеки.</p></section>
<section id="parts"><h2>Модули</h2><p>Введите обозначение или название. В таблице приведены назначение и особенности моделей. В приложении эти модели находятся слева, поиск открывается по <kbd>Ctrl K</kbd>.</p>
<div class="filters"><input type="search" aria-label="Поиск модулей" placeholder="Например, DHT22 или энкодер"><select aria-label="Группа модулей"><option value="">Все группы</option>${options(pkg.catalog.map(m=>m.group))}</select><output>${pkg.catalog.length}</output></div>
<div class="scroll"><table><thead><tr><th>Модель</th><th>Как работает</th></tr></thead><tbody>${pkg.catalog.map(m=>`<tr data-group="${esc(m.group)}" data-key="${esc(m.keywords)}"><td><b>${esc(m.short)}</b><small>${esc(m.group)}${m.address!==undefined?' · 0x'+m.address.toString(16).toUpperCase():''}</small></td><td>${esc(m.name)}<small>${esc(m.hint)} ${esc(m.warning)}</small><small>${m.pins.map(i=>esc(i.id)).join(' · ')}</small></td></tr>`).join('')}</tbody></table></div></section>
<section id="examples"><h2>Примеры</h2><p>Названия совпадают с меню «Примеры». Вы можете скачать отдельный проект прямо отсюда и открыть его в PinLab через <kbd>Ctrl O</kbd>. Для проектов с точкой доступа при сохранении формируется новый пароль.</p>
<div class="filters"><input type="search" aria-label="Поиск примеров" placeholder="Поиск по названию, плате или модулю"><select aria-label="Категория"><option value="">Все категории</option>${options(pkg.examples.map(e=>e.category))}</select><output>${examples.length}</output></div>
<div class="scroll"><table><thead><tr><th>Проект</th><th>Что попробовать</th><th>Файл</th></tr></thead><tbody>${examples.map(([e,p],i)=>`<tr data-group="${esc(e.category)}" data-key="${esc(p.parts.map(v=>v.name).join(' '))}"><td><b>${esc(e.name)}</b><small>${esc(pkg.boardFor(p.board).name)}</small></td><td>${esc(e.description)}</td><td><button data-show="${i}" aria-label="Скачать проект ${esc(e.name)}">.pinlab ↓</button></td></tr>`).join('')}</tbody></table></div></section>

<section id="keys"><h2>Клавиши</h2>
<table><tbody>${[
 ['Ctrl N','Новый проект'],['Ctrl O','Открыть файл или набор исходников'],['Ctrl S','Сохранить проект'],['Ctrl Shift S','Сохранить копию'],['Ctrl Z / Ctrl Y','Отменить или вернуть действие'],
 ['Ctrl K','Найти модуль'],['Ctrl F','Найти текст в редакторе'],['Ctrl Enter','Проверить для симулятора'],['F5','Запустить, поставить на паузу или продолжить'],['Ctrl F5','Начать заново'],['Shift F5','Остановить'],['F10','Шаг 100 мс на паузе'],['V / H / W','Выбор, рука, провод'],['Пробел + мышь','Передвинуть схему'],['F','Вписать схему в окно'],['R / Ctrl D','Повернуть или дублировать модуль'],['Delete','Удалить выделенный элемент'],['Esc','Отменить провод или закрыть окно'],['F1','Открыть встроенную справку']
].map(([key,v])=>`<tr><td><kbd>${key}</kbd></td><td>${v}</td></tr>`).join('')}</tbody></table>
</section>
<section id="limits"><h2>Что моделируется</h2>
<p><strong>Быстрый режим.</strong> Clang компилирует C++ локально в WebAssembly. Выполняются функции скетча и модели устройств. Реализована часть Arduino API, методов дисплеев, датчиков, Serial, I²C, Wi-Fi и HTTP. Произвольные библиотеки с регистрами микроконтроллера, сетевые протоколы и радиосвязь могут требовать реальной платы.</p>
<p><strong>Режим HEX.</strong> Для Nano и Uno с ATmega328P и совместимыми деталями выберите режим микроконтроллера рядом с запуском. Arduino CLI соберёт настоящий файл HEX, который исполнит AVR8js. Для сложных внешних устройств доступен быстрый режим.</p>
<p>Симуляция приближённая. Она показывает изменения показаний, яркость, положение механизма, изображения и состояния выходов. Нагрев, точный ток, повреждения, все особенности аналоговых цепей и точные временные диаграммы не вычисляются. Часть датчиков моделирует уровень на выходе, для физических единиц нужна калибровка. Встроенный каталог можно расширять через GPIO и I²C.</p>
<p>У ESP-01 мало выводов. Если автоподключение оставило разрыв, проверьте свободные пины. Для некоторых сочетаний ESP8266 с аналоговыми датчиками программа добавляет ADS1115. Для деталей с отдельным питанием может добавиться блок питания. План подключения покажет добавленные детали.</p>
</section>
<section id="help"><h2>Решение проблем</h2>
<details><summary>На другом ПК не появляется окно</summary><p>Проверьте Windows x64, актуальный WebView2 Runtime с поддержкой JSPI и доступ к локальному каталогу приложения. При первом запуске дождитесь распаковки среды. На исходном ПК проверены первое открытие и повторный запуск.</p></details>
<details><summary>Скетч собирается для платы, но симулятор не знает библиотеку</summary><p>Пользовательские библиотеки из «Прошить» предназначены для реальной сборки. Быстрый режим использует встроенные модели. Проверьте функцию через совместимый модуль, режим HEX на Nano или настоящую плату.</p></details>
<details><summary>Проверка сообщает о конфликте I²C или отсутствии провода</summary><p>Щёлкните по сообщению во вкладке «Проверка». Уточните адреса устройств и назначение линий SDA/SCL. Если два чипа имеют одинаковый адрес, в физической схеме нужен поддерживаемый способ его изменить. Ручная смена адреса в проекте действует только внутри проекта и в создаваемом коде.</p></details>
<details><summary>Не виден последовательный порт</summary><p>Обновите список в «Прошить» или COM. Проверьте кабель передачи данных, определение устройства в Windows и подходящий драйвер USB-UART от производителя. Порт может быть занят другой программой.</p></details>
<details><summary>Как перенести проект или сделать копию данных</summary><p>Сохраните .pinlab, для шаблона модуля используйте .pinpart. Пользовательские данные лежат в <code>%LOCALAPPDATA%\PinLab</code>. Внутри находятся каталог редактора Editor, установленные пакеты data, библиотеки user, дополнительные SDK, среда Runtime и кэш сборок. Не удаляйте каталог с единственной копией проектов.</p></details>
<details><summary>Какую проверку прошла программа</summary><p>Рядом с приложением находится текстовый отчёт. Реальные устройства по USB не прошивались. Работа COM с физической платой, показания настоящих датчиков, радиосвязь и схема на столе требуют отдельной проверки.</p></details>
<h3>Официальная документация и справочные материалы</h3>
<p>Инструкция работает автономно. Для перехода по ссылкам нужен интернет.</p><div class="links">${docs.map(([n,v])=>`<a href="${v}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`).join('')}</div>
</section>
<small>PinLab 1.0 · Windows x64 · 120 моделей · 37 примеров</small>
</main></div>
<dialog id="zoom"><button aria-label="Закрыть изображение">Закрыть</button><img alt="Окно приложения"></dialog>
<script type="application/json" id="samples">${JSON.stringify(examples.map(([e,p])=>p)).replaceAll('<','\\u003c')}</script>
<script>
for(const wrap of document.querySelectorAll('.filters')){
 const input=wrap.querySelector('input'),filter=wrap.querySelector('select'),list=wrap.nextElementSibling;
 const rows=Array.from(list.querySelectorAll('tbody tr'));
 const select=()=>{
  const text=input.value.trim().toLowerCase().replaceAll('ё','е');
  let n=0;
  for(const row of rows){
   const content=(row.textContent+' '+row.dataset.key).toLowerCase().replaceAll('ё','е');
   row.hidden=(filter.value!==''&&filter.value!==row.dataset.group)||!text.split(' ').every(s=>content.includes(s));
   if(!row.hidden)n++;
  }
  wrap.querySelector('output').textContent=n+' из '+rows.length;
  list.scrollTop=0;
 };
 input.oninput=filter.onchange=select;
 select();
}
const projects=JSON.parse(document.getElementById('samples').textContent);
for(const button of document.querySelectorAll('[data-show]')){
 button.onclick=()=>{
  const item=JSON.parse(JSON.stringify(projects[Number(button.dataset.show)]));
  const nonce=n=>Array.from(crypto.getRandomValues(new Uint8Array(n))).map(i=>i.toString(16).padStart(2,'0')).join('');
  if(item.web)item.web={name:'PinLab-'+nonce(2),password:nonce(8)};
  const file=new Blob([JSON.stringify(item,null,2)],{type:'application/octet-stream'});
  const url=URL.createObjectURL(file),a=document.createElement('a');
  a.href=url;a.download=item.title+'.pinlab';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
}
const zoom=document.getElementById('zoom');
zoom.onclick=()=>zoom.close();
for(const a of document.querySelectorAll('a[data-image]'))a.onclick=ev=>{ev.preventDefault();zoom.querySelector('img').src=a.href;zoom.showModal()};
const areas=Array.from(document.querySelectorAll('main section'));
const nav=Array.from(document.querySelectorAll('nav a:not(.brand)'));
function mark(){let area=areas[0];for(const k of areas)if(k.getBoundingClientRect().top<=128)area=k;for(const a of nav)a.classList.toggle('active',a.hash==='#'+area.id)}
addEventListener('scroll',mark,{passive:true});mark();
</script></body></html>`
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(path.join(out,'Руководство.html'),html)
console.log('Guide',Buffer.byteLength(html),'bytes')

