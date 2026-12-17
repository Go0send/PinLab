import type {Register,GPIO,Field,Part,Driver,Mode,Pin,Model,Group} from '../models/schema'
import {uid} from '../models/schema'
const f=(name:string,min:number,max:number,initial:number,unit='',step=1,key?:string):Field=>({name,min,max,initial,unit,step,key})
const pct=(name:string,initial=35)=>f(name,0,100,initial,'%')
const binary=(name:string)=>f(name,0,1,0)
const temp=f('Температура',-40,85,23.5,'°C',0.1,'temp'),hum=f('Влажность',0,100,54,'%',1,'hum'),pressure=f('Давление',300,1100,1013,'гПа',1,'pressure')
const data:Model[]=[]
const power=' VCC:power GND:ground',iic='SDA:sda SCL:scl'+power,analog='OUT:analog'+power,logic='OUT:in'+power,output='IN:out'+power
const driveWarning='Для настоящего двигателя нужен драйвер и подходящее внешнее питание с общей землёй. Вывод платы даёт только управляющий сигнал.'
const fiveWarning='Сверьте уровни сигналов модуля с платой. Для входа 3,3 В может потребоваться согласование уровней.'
const adcWarning='В модели задаётся уровень АЦП. Для физических величин понадобится калибровка конкретного датчика.'
function add(id:string,short:string,name:string,group:Group,driver:Driver,art:string,pins:string,fields:Field[],hint:string,extras:Partial<Model>={}){
 const p:Pin[]=pins.trim().split(/\s+/).filter(Boolean).map(s=>{const [id,mode]=s.split(':');return {id,mode:mode as Mode}})
 data.push({id,short,name,group,driver,art,pins:p,fields,hint,keywords:'',w:118,h:Math.max(92,20+p.length*17),...extras})
}
add('led','Светодиод','Светодиод с резистором','Свет','led','led','A:out K:ground',[],'Модуль LED с последовательным резистором 330 Ом. HIGH зажигает светодиод. Цвет можно менять.',{color:'#ff514d',w:92,h:106,keywords:'диод красный красная лампочка LED 5mm свет'})
add('button','Кнопка','Тактовая кнопка','Ввод','button','button','SW:button GND:ground',[binary('Нажата')],'Нажмите и удерживайте кнопку на схеме. Вход INPUT_PULLUP замыкается на землю.',{w:94,h:90,activeLow:true,color:'#f35351',keywords:'push tactile KEY нажать switch'})
add('pot','Потенциометр','Потенциометр 10 кОм','Ввод','analog','pot','VCC:power SIG:analog GND:ground',[pct('Положение',48)],'Переменный резистор. Поверните ручку на схеме или измените положение ползунка.',{w:114,h:112,keywords:'резистор крутилка ручка rotary variable'})
add('dht22','DHT22','DHT22 · климат','Датчики','dht','dht','VCC:power DATA:bus GND:ground',[temp,hum],'Цифровой датчик температуры и влажности. Версия модуля с подтяжкой DATA, опрос раз в 2 секунды.',{w:103,h:146,library:'DHT sensor library',header:'DHT.h',keywords:'am2302 влага температура'})
add('oled','OLED 0,96″','OLED SSD1306 · 128×64','Экраны','oled','oled',iic,[],'Монохромный I²C-дисплей с буфером. Отрисовка текста, точек, линий, прямоугольников, окружностей и растров.',{address:0x3c,chip:'SSD1306',library:'Adafruit SSD1306',header:'Adafruit_SSD1306.h',w:186,h:128,keywords:'экран дисплей display i2c 0.96'})
add('servo','Сервопривод','Сервопривод SG90','Движение','servo','servo','SIG:servo VCC:power GND:ground',[],'Поворот вала от 0° до 180° с ограниченной скоростью. Модель не рассчитывает усилие и нагрузку.',{w:126,h:138,library:'Servo',header:'Servo.h',voltage:5,warning:'Сервоприводу нужен подходящий источник питания с общей землёй. Сигнал управления идёт от GPIO.',keywords:'servo мотор угол sg90'})
add('sonar','HC-SR04','HC-SR04 · дальномер','Датчики','sonar','sonar','VCC:power TRIG:out ECHO:in GND:ground',[f('Расстояние',2,400,34,'см',0.5,'distance')],'Меняйте расстояние до препятствия. Импульс на TRIG запускает измерение, pulseIn читает длительность ECHO.',{w:172,h:106,voltage:5,warning:'На ESP подавайте ECHO от 5-вольтовой версии через согласование уровней. В модели оно подразумевается.',keywords:'ультразвук ultrasonic расстояние парковка'})
add('rgb','RGB-диод','RGB-светодиод · модуль','Свет','rgb','rgb','R:pwm G:pwm B:pwm K:ground',[],'Модуль с тремя резисторами и общим катодом. Три канала ШИМ управляют цветом.',{w:100,h:112,color:'#44dbec',keywords:'led диод RGB разноцветный'})
add('ldr','Фоторезистор','Модуль освещённости LDR','Датчики','analog','ldr',analog,[pct('Освещённость',28)],'Фоторезистор в делителе напряжения. В модели при ярком свете значение analogRead растёт.',{w:122,h:102,keywords:'свет светочувствительный датчик GL5528 photoresistor'})
add('buzzer','Пьезодинамик','Пассивный зуммер','Звук','tone','buzzer','SIG:out GND:ground',[],'Используйте tone и noTone. Кнопка динамика включает звук на компьютере.',{w:98,h:99,keywords:'пищалка звук buzzer пьезо piezo динамик'})
add('relay','Реле','Одноканальное реле','Электроника','digital','relay',output,[],'Индикация состояния входа и переключения виртуального контакта. Полярность переключается в свойствах.',{w:139,h:96,voltage:5,activeLow:true,warning:'Симуляция только логического входа релейного модуля. Используйте совместимый драйвер. Силовая часть и изоляция не моделируются.',keywords:'relay релюшка нагрузка'})
add('lcd','LCD 1602','LCD 1602 · I²C','Экраны','lcd','lcd',iic,[],'Две строки по 16 символов. Поддерживаются печать, курсор, очистка и подсветка.',{w:226,h:112,address:0x27,voltage:5,warning:fiveWarning,library:'LiquidCrystal I2C',header:'LiquidCrystal_I2C.h',keywords:'экран дисплей 16x2 1602'})
add('pir','Движение','PIR HC-SR501','Датчики','logic','pir',logic,[binary('Есть движение')],'Включите или выключите движение на схеме. На выходе датчика появится логическая единица.',{w:128,h:107,voltage:5,keywords:'movement pir motion человек'})
add('strip','Лента WS2812B','Адресная лента WS2812B','Свет','pixel','strip','DIN:out VCC:power GND:ground',[],'Независимые RGB-пиксели, настройка длины и яркости. Поддерживается Adafruit_NeoPixel.',{w:224,h:80,voltage:5,count:8,library:'Adafruit NeoPixel',header:'Adafruit_NeoPixel.h',warning:'Для ленты нужны отдельное питание 5 В с общей землёй и совместимый уровень DIN. Ток и нагрев не моделируются.',keywords:'гирлянда led пиксели neopixel'})
add('joystick','Джойстик','Джойстик PS2','Ввод','joy','joy','X:analog Y:analog SW:button'+power,[pct('Ось X',50),pct('Ось Y',50),binary('Нажатие')],'Две аналоговые оси и кнопка. Перетаскивайте рычаг на схеме. Нажатие доступно в свойствах.',{w:140,h:140,activeLow:true,keywords:'xy аналоговый joystick'})
add('switch','Переключатель','Ползунковый переключатель','Ввод','switch','switch','SW:button GND:ground',[binary('Включён')],'Фиксируемый переключатель с внутренней подтяжкой к питанию. Щёлкните для смены положения.',{w:115,h:72,activeLow:true,keywords:'тумблер toggle switch'})
add('dht11','DHT11','DHT11 · климат','Датчики','dht','dht','VCC:power DATA:bus GND:ground',[f('Температура',0,50,23,'°C',1,'temp'),f('Влажность',20,90,54,'%',1,'hum')],'Модуль с подтяжкой. В этой модели температура и влажность округлены до целых.',{w:105,h:139,library:'DHT sensor library',header:'DHT.h',color:'#219fee',keywords:'температура влажность климат'})
add('ds18','DS18B20','Термометр DS18B20','Датчики','ds18','probe','DQ:bus'+power,[f('Температура',-55,125,24.5,'°C',0.1,'temp')],'Один цифровой термометр на 1-Wire. В схеме подразумевается подтяжка DATA к питанию.',{library:'DallasTemperature',header:'DallasTemperature.h',w:136,h:88,keywords:'температура зонд waterproof'})
add('encoder','Энкодер','Энкодер KY-040','Ввод','encoder','encoder','CLK:in DT:in SW:button'+power,[f('Позиция',-100,100,0,'шаг'),binary('Кнопка')],'Квадратурные импульсы при изменении позиции и отдельная кнопка с подтяжкой. Начните со скетча из конструктора.',{w:128,h:125,activeLow:true,keywords:'поворот rotary'})
add('keypad','Клавиатура','Матричная клавиатура 4×4','Ввод','keypad','keypad','R1:in R2:in R3:in R4:in C1:out C2:out C3:out C4:out',[f('Код клавиши',0,16,0)],'Нажимайте цифры и клавиши на схеме. Конструктор читает клавишу через Keypad.',{w:168,h:193,library:'Keypad',header:'Keypad.h',keywords:'матрица keypad клавиши'})
add('tm','TM1637','Индикатор TM1637','Экраны','tm','tm','CLK:out DIO:bus'+power,[],'Четыре семисегментные цифры. Поддерживаются числа, точки и произвольная маска сегментов.',{w:181,h:90,library:'TM1637',header:'TM1637Display.h',keywords:'цифры 4 разряда часы'})
add('matrix','Матрица 8×8','MAX7219 · матрица 8×8','Экраны','matrix','matrix','DIN:out CLK:out CS:out'+power,[],'64 светодиода. Используйте LedControl, setRow, setColumn и setLed для рисунка.',{w:144,h:144,voltage:5,library:'LedControl',header:'LedControl.h',warning:fiveWarning,keywords:'пиксели matrix 8x8'})
add('lcd20','LCD 2004','LCD 2004 · I²C','Экраны','lcd','lcd',iic,[],'Четыре строки по 20 символов с адресом I²C, который можно изменить.',{w:249,h:146,address:0x27,voltage:5,library:'LiquidCrystal I2C',header:'LiquidCrystal_I2C.h',warning:fiveWarning,keywords:'экран дисплей 20x4'})
add('ring','Кольцо RGB','Кольцо NeoPixel','Свет','pixel','ring','DIN:out VCC:power GND:ground',[],'Кольцо независимых светодиодов WS2812. Укажите число пикселей в свойствах.',{w:146,h:146,voltage:5,count:16,library:'Adafruit NeoPixel',header:'Adafruit_NeoPixel.h',warning:data.find(m=>m.id==='strip')!.warning,keywords:'ws2812b лента адресный RGB'})
add('bar','Шкала LED','Светодиодная шкала · 8','Свет','ledbar','bar','L1:out L2:out L3:out L4:out L5:out L6:out L7:out L8:out K:ground',[],'Каждому сегменту соответствует отдельный выход с ограничением тока. Используйте восемь digitalWrite.',{w:133,h:182,keywords:'шкала bargraph'})
add('seg','Семь сегментов','Семисегментный индикатор','Экраны','segment','seg','a:out b:out c:out d:out e:out f:out g:out DP:out K:ground',[],'Одна цифра с общим катодом и резисторами. HIGH зажигает соответствующий сегмент.',{w:116,h:179,keywords:'цифра led 7segment'})
add('rgbmod','RGB-лента','Аналоговая RGB-лента','Свет','rgb','rgbstrip','R:pwm G:pwm B:pwm GND:ground',[],'Три канала драйвера регулируют все светодиоды одновременно. В модели драйвер включён в модуль.',{w:201,h:87,color:'#ba77fa',warning:'Используйте отдельный драйвер для RGB-ленты и питание по спецификации ленты.',keywords:'лента диод pwm'})
add('lamp','Лампа ШИМ','Лампа с драйвером','Свет','pwm','lamp','SIG:pwm GND:ground',[],'Изменение яркости с помощью analogWrite от 0 до 255. Внешний драйвер включён в модель.',{w:102,h:117,color:'#ffca62',warning:'Лампу подключайте через подходящий драйвер. Симулируется низковольтный вход.',keywords:'лампочка свет PWM шим'})
add('active','Активный зуммер','Активный зуммер 5 В','Звук','digital','buzzer',output,[],'Внутренний генератор. При HIGH включается постоянный тон.',{voltage:5,keywords:'пищалка сигнал buzzer'})
add('motor','Мотор DC','Мотор с драйвером','Движение','motor','motor','PWM:pwm IN1:out IN2:out GND:ground',[],'Задайте направление через IN1 и IN2, скорость через PWM. Есть инерция разгона и остановки.',{w:155,h:106,warning:driveWarning,keywords:'L298N двигатель H bridge dc'})
add('fan','Вентилятор','Вентилятор с драйвером','Движение','pwm','fan','PWM:pwm GND:ground',[],'Изменение скорости и постепенный разгон крыльчатки. Вход управления нормирован от 0 до 255.',{w:125,h:125,warning:driveWarning,keywords:'fan кулер охлаждение'})
add('pump','Помпа','Помпа с драйвером','Движение','pump','pump',output,[],'Управляйте насосом по цифровому входу. Подсветка показывает работу насоса, гидравлика не рассчитывается.',{w:140,h:100,warning:driveWarning,keywords:'насос вода полив pump'})
add('stepper','28BYJ-48','Шаговый мотор и ULN2003','Движение','stepper','stepper','IN1:out IN2:out IN3:out IN4:out'+power,[],'Привод с четырьмя управляющими входами. Модель Stepper считает шаги и показывает угол вала.',{w:144,h:143,voltage:5,library:'Stepper',header:'Stepper.h',warning:driveWarning,keywords:'шаговый двигатель мотор'})
add('res','Резистор','Резистор','Электроника','resistor','res','1:passive 2:passive',[],'Сопротивление меняется в свойствах. Учитывается последовательно с обычным LED и в простом делителе на входе АЦП.',{w:137,h:60,keywords:'сопротивление Ом пассивный resistor'})
add('supply','Блок питания','Внешнее питание · 5 и 3,3 В','Электроника','supply','supply','5V:power 3V3:power GND:ground',[],'Модель двух стабилизированных линий с общей землёй. Подключайте питание модуля к нужному выходу. Проверьте согласование уровней сигналов отдельно.',{w:158,h:111,keywords:'power supply 5v 3v3 mb102 источник питания 3.3v'})
add('bare','LED без платы','Отдельный светодиод','Свет','led','bare','A:out K:ground',[],'Установите последовательный резистор между A и выводом платы или в разрыв катода. В автосоединении он добавляется отдельно.',{w:79,h:109,color:'#48ee86',keywords:'диод анод катод'})
add('meter','Вольтметр','Логический пробник','Электроника','probe','meter','IN:in GND:ground',[],'Показывает уровень GPIO или среднее напряжение ШИМ. Подключите IN к тому же выводу, что и нагрузка.',{w:141,h:91,keywords:'щуп прибор напряжение мультиметр тестер'})
add('shift','74HC595','Сдвиговый регистр 74HC595','Электроника','shift','shift','DS:out SHCP:out STCP:out'+power,[],'Восемь светодиодов отражают выходы регистра. Поддерживается shiftOut с тактированием и фиксацией.',{w:156,h:110,keywords:'регистр расширитель сдвиг shiftOut'})

add('slider','Ползунок','Линейный потенциометр','Ввод','analog','slider','VCC:power SIG:analog GND:ground',[pct('Положение',63)],'Линейная регулировка напряжения на входе АЦП от минимума до максимума.',{w:172,h:72,keywords:'слайдер потенциометр fader'})
add('hc05','HC-05','Bluetooth HC-05 · UART','Связь','uart','radio','TX:in RX:out'+power,[],'Виртуальный текстовый UART. Вводите строки через терминал модуля. Радиоканал и сопряжение не моделируются.',{w:145,h:94,voltage:5,warning:'Проверьте уровень RX модуля. Используется только передача текста через UART.',keywords:'hc-06 bluetooth блютуз uart serial'})
add('gps','GPS NEO-6M','GPS NEO-6M · UART','Связь','uart','gps','TX:in RX:out'+power,[f('Широта',-90,90,55.75,'°',0.001),f('Долгота',-180,180,37.62,'°',0.001)],'Виртуальный приёмник отправляет одну строку GPRMC с координатами в секунду. Радиосигнал не рассчитывается.',{w:145,h:112,keywords:'координаты gps глонасс uart nmea'})
add('ir','ИК-приёмник','ИК-приёмник VS1838B','Связь','ir','ir',logic,[f('Команда NEC',0,255,16),binary('Передача')],'Выберите число и нажмите «Передача». В симуляторе IrReceiver получит команду NEC.',{w:112,h:110,library:'IRremote',header:'IRremote.hpp',keywords:'пульт infrared ик irremote'})
add('rfid','RFID RC522','Считыватель MFRC522','Связь','rfid','rfid','SS:out SCK:sck MOSI:mosi MISO:miso RST:out'+power,[f('Метка',1,255,42),binary('Карта рядом')],'Модель возвращает тестовый UID из четырёх байтов, пока карта рядом. Память карты не моделируется.',{w:160,h:157,voltage:3.3,library:'MFRC522',header:'MFRC522.h',warning:'У модуля уровни 3,3 В. Для 5-вольтовой платы нужны согласованные уровни SPI.',keywords:'метка карта nfc rfid'})
add('load','Весы HX711','Тензодатчик с HX711','Датчики','hx','hx','DT:in SCK:out'+power,[f('Масса',0,5000,350,'г',1,'grams')],'Модель HX711 с коэффициентом 420 отсчётов на грамм. Вес изменяется в свойствах.',{w:148,h:118,library:'HX711 Arduino Library',header:'HX711.h',warning:'На реальных весах подберите калибровочный коэффициент и нулевую точку.',keywords:'вес весы масса'})
add('thermo','MAX6675','Термопара MAX6675','Датчики','spi','probe','SCK:out CS:out SO:in'+power,[f('Температура',0,1023,145,'°C',0.25,'temp')],'Модель термопары K-типа с интерфейсом для чтения температуры.',{w:150,h:115,library:'MAX6675 library',header:'max6675.h',keywords:'нагрев температура зонд'})
add('rtc','Часы DS3231','Часы DS3231 · RTC','Датчики','rtc','rtc',iic,[f('Часы',0,23,12,'ч'),f('Минуты',0,59,30,'мин'),f('Секунды',0,59,0,'с')],'Часы идут по времени симуляции. Задайте начальное время в свойствах модуля.',{address:0x68,library:'RTClib',header:'RTClib.h',w:137,h:105,keywords:'время дата rtc'})
add('rtc7','Часы DS1307','Часы DS1307 · RTC','Датчики','rtc','rtc',iic,[f('Часы',0,23,8,'ч'),f('Минуты',0,59,0,'мин'),f('Секунды',0,59,0,'с')],'Виртуальные часы с батарейкой. При перезапуске симуляции показания возвращаются к начальным.',{address:0x68,voltage:5,warning:fiveWarning,library:'RTClib',header:'RTClib.h',w:137,h:105,keywords:'время дата rtc'})
const acc=[f('Ускорение X',-19.6,19.6,0,'м/с²',0.1,'ax'),f('Ускорение Y',-19.6,19.6,0,'м/с²',0.1,'ay'),f('Ускорение Z',-19.6,19.6,9.8,'м/с²',0.1,'az')]
type Device=[string,string,string,number,Field[],string,string,string,string?]
const devices:Device[]=[
 ['bme','BME280','Климат и давление',0x76,[temp,hum,pressure],'Adafruit BME280 Library','Adafruit_BME280.h','Показания температуры, влажности и давления. В readPressure возвращаются паскали.'],
 ['bmp','BMP280','Барометр',0x76,[temp,pressure],'Adafruit BMP280 Library','Adafruit_BMP280.h','Измерение температуры и атмосферного давления.'],
 ['bmp180','BMP180','Барометр',0x77,[temp,pressure],'Adafruit BMP085 Library','Adafruit_BMP085.h','Температура, давление и расчёт высоты.'],
 ['bmp3','BMP390','Барометр',0x77,[temp,pressure],'Adafruit BMP3XX Library','Adafruit_BMP3XX.h','Температура и давление по I²C. Доступны поля temperature и pressure.'],
 ['bme680','BME680','Датчик воздуха',0x77,[temp,hum,pressure,f('Сопротивление',1,500,40,'кОм',1,'gas')],'Adafruit BME680 Library','Adafruit_BME680.h','Показания температуры, влажности, давления и сопротивления газа.'],
 ['bh','BH1750','Люксметр',0x23,[f('Освещённость',0,65000,420,'лк',1,'lux')],'BH1750','BH1750.h','Цифровой датчик света. Значение задаётся в люксах.'],
 ['veml','VEML7700','Люксметр',0x10,[f('Освещённость',0,120000,620,'лк',1,'lux')],'Adafruit VEML7700 Library','Adafruit_VEML7700.h','Считывание уровня освещения в люксах.'],
 ['aht','AHT20','Термогигрометр',0x38,[temp,hum],'Adafruit AHTX0','Adafruit_AHTX0.h','Изменяемые показания температуры и влажности через getEvent.'],
 ['sht','SHT31','Термогигрометр',0x44,[temp,hum],'Adafruit SHT31 Library','Adafruit_SHT31.h','Цифровые показания температуры и влажности.'],
 ['sht4','SHT40','Термогигрометр',0x44,[temp,hum],'Adafruit SHT4x Library','Adafruit_SHT4x.h','Температура и влажность. В симуляторе поддерживается getEvent.'],
 ['si','Si7021','Термогигрометр',0x40,[temp,hum],'Adafruit Si7021 Library','Adafruit_Si7021.h','Цифровой датчик температуры и относительной влажности.'],
 ['mcp','MCP9808','Термометр',0x18,[temp],'Adafruit MCP9808 Library','Adafruit_MCP9808.h','Температура в градусах Цельсия.'],
 ['mpu','MPU6050','Акселерометр и гироскоп',0x68,[...acc,...['X','Y','Z'].map((a,i)=>f('Гироскоп '+a,-4,4,0,'рад/с',0.01,['gx','gy','gz'][i])),temp],'Adafruit MPU6050','Adafruit_MPU6050.h','Три оси ускорения, три оси вращения и температура. Ускорение задаётся в м/с².'],
 ['adxl','ADXL345','Акселерометр',0x53,acc,'Adafruit ADXL345','Adafruit_ADXL345_U.h','Три оси ускорения в метрах в секунду за секунду.'],
 ['compass','HMC5883L','Магнитометр',0x1e,['X','Y','Z'].map((a,i)=>f('Поле '+a,-100,100,[23,8,2][i],'мкТл',0.1,['mx','my','mz'][i])),'Adafruit HMC5883 Unified','Adafruit_HMC5883_U.h','Три компоненты магнитного поля для электронного компаса.'],
 ['vl','VL53L0X','Дальномер ToF',0x29,[f('Дистанция',30,2000,195,'мм',1,'distance')],'VL53L0X','VL53L0X.h','Измерение расстояния световым дальномером в миллиметрах.'],
 ['ina','INA219','Датчик тока',0x40,[f('Напряжение',0,26,4.95,'В',0.01,'volts'),f('Ток',-3200,3200,115,'мА',1,'current')],'Adafruit INA219','Adafruit_INA219.h','Виртуальный датчик тока и напряжения. Мощность вычисляется из заданных показаний.'],
 ['ads','ADS1115','Внешний АЦП',0x48,[0,1,2,3].map(i=>f('Канал A'+i,0,32767,5000+i*900,'',1,'ch'+i)),'Adafruit ADS1X15','Adafruit_ADS1X15.h','К A0–A3 можно подключить аналоговые датчики. Свободные каналы задаются вручную в отсчётах АЦП. Усиление по умолчанию.'],
 ['tcs','TCS34725','Датчик цвета',0x29,['Красный','Зелёный','Синий','Свет'].map((a,i)=>f(a,0,65535,[245,140,75,460][i],'',1,['red','green','blue','clear'][i])),'Adafruit TCS34725','Adafruit_TCS34725.h','Сырые значения каналов RGBC фотодатчика.'],
 ['sgp','SGP30','Качество воздуха',0x58,[f('Эквивалент CO₂',400,60000,580,'ppm',1,'co2'),f('Летучие вещества',0,60000,75,'ppb',1,'tvoc')],'Adafruit SGP30 Sensor','Adafruit_SGP30.h','Виртуальные показания eCO₂ и TVOC. Модель не выполняет химических расчётов.']
]
for(const [id,title,sub,addr,fields,library,header,hint] of devices){
 add(id,title,title+' · '+sub,'Датчики','i2c','chip',id==='ads'?iic+' A0:channel A1:channel A2:channel A3:channel':iic,fields,hint,{address:addr,library,header,chip:title,keywords:sub+' i2c '+fields.map(v=>v.name).join(' '),w:125,h:id==='ads'?164:95})
}
type Analog=[string,string,string,string,number,string,string?,string?]
const analogs:Analog[]=[
 ['soil','Влажность почвы','Ёмкостный датчик влажности','Влажность',38,'soil','земля растение грунт полив v1.2'],
 ['yl69','YL-69','Резистивный датчик почвы','Влажность',28,'soil','земля растение грунт полив fc-28'],
 ['water','Уровень воды','Датчик уровня воды','Погружение',42,'water','вода water level глубина'],
 ['rain','Дождь','Пластина осадков FC-37','Капли',15,'rain','осадки дождь капли'],
 ['sound','Микрофон','Уровень звука KY-038','Амплитуда',32,'mic','шум аналоговый звук микрофон'],
 ['mic','MAX4466','Микрофон с усилителем','Амплитуда',50,'mic','звук шум'],
 ['ntc','Термистор NTC','Термистор NTC 10K','Напряжение',52,'bead','температура терморезистор'],
 ['lm35','LM35','Линейный термодатчик LM35','Температура',24,'transistor','термометр температура','lm35'],
 ['tmp36','TMP36','Линейный термодатчик TMP36','Температура',21,'transistor','термометр температура','tmp36'],
 ['fsr','Давление FSR','Датчик силы FSR402','Нагрузка',12,'fsr','нажатие сила давление'],
 ['flex','Изгиб','Гибкий датчик изгиба','Изгиб',31,'flex','сгиб flex'],
 ['hall','SS49E','Линейный датчик Холла','Сигнал',50,'transistor','магнит поле холла'],
 ['mq2','MQ-2','Датчик газа MQ-2','Сигнал',21,'gas','дым газ'],
 ['mq3','MQ-3','Датчик газа MQ-3','Сигнал',12,'gas','пары газ'],
 ['mq7','MQ-7','Датчик газа MQ-7','Сигнал',17,'gas','газ CO'],
 ['mq135','MQ-135','Датчик качества воздуха','Сигнал',29,'gas','газ качество воздуха'],
 ['uv','GUVA-S12SD','Датчик ультрафиолета','Излучение',25,'chip','uv свет'],
 ['vib','Пьезодатчик','Пьезодатчик вибрации','Амплитуда',10,'piezo','удар вибрация'],
 ['line','TCRT5000','Отражательный ИК-датчик','Отражение',22,'ir','линия инфракрасный'],
 ['sharp','Sharp GP2Y','Аналоговый дальномер','Сигнал',40,'ir','расстояние ик'],
 ['volt','Датчик 0–25 В','Модуль делителя 1:5','Напряжение',8,'chip','вольт напряжение вольтметр','divider'],
 ['curr','ACS712 5A','Датчик тока ACS712','Ток',1,'chip','ампер ток current','acs']
]
for(const [id,short,name,field,n,art,keys,conv] of analogs){
 const v=conv==='lm35'?f(field,0,150,n,'°C',0.1):conv==='tmp36'?f(field,-40,125,n,'°C',0.1):conv==='divider'?f(field,0,25,n,'В',0.1):conv==='acs'?f(field,-5,5,n,'А',0.01):pct(field,n)
 const hint=conv==='lm35'?'Линейная модель 10 мВ на градус.':conv==='tmp36'?'Модель 10 мВ на градус со смещением 0,5 В.':conv==='divider'?'Вход делится на пять. Сигнал ограничивается диапазоном АЦП.':conv==='acs'?'Модель 185 мВ/А со смещением 2,5 В.':adcWarning
 const voltage=art==='gas'||conv==='lm35'||conv==='acs'?5:undefined
 add(id,short,name,art==='mic'?'Звук':'Датчики','analog',art,analog,[v],hint,{keywords:keys||'',w:['soil','flex','fsr','water'].includes(art)?158:118,h:98,chip:short,voltage,warning:voltage||conv==='divider'?fiveWarning:undefined})
}
add('oled32','OLED 0,91″','OLED SSD1306 · 128×32','Экраны','oled','oled',iic,[],'Узкий OLED с I²C. Конструктор размещает подпись и значение в двух строках.',{address:0x3c,chip:'SSD1306',library:'Adafruit SSD1306',header:'Adafruit_SSD1306.h',w:186,h:93,keywords:'экран 128x32 display i2c 0.91'})
add('sh1106','OLED 1,3″','OLED SH1106G · 128×64','Экраны','oled','oled',iic,[],'Монохромный экран с контроллером SH1106G. Для обновления используйте display().',{address:0x3c,chip:'SH1106',library:'Adafruit SH110X',header:'Adafruit_SH110X.h',w:186,h:128,keywords:'экран дисплей 128x64 display i2c 1.3'})
for(const [id,title,chip,w,h] of [
 ['st7735','TFT 1,8″','ST7735',208,161],['st7789','TFT 1,3″','ST7789',208,192],['ili9341','TFT 2,8″','ILI9341',246,184]
] as const){
 const pixels=id==='st7735'?'128×160':id==='st7789'?'240×240':'240×320'
 add(id,title+' '+chip,chip+' · '+pixels,'Экраны','tft','tft','SCK:sck MOSI:mosi CS:out DC:out RST:out'+power,[],'Цветной модуль SPI с отдельным CS. Текст и фигуры рисуются с помощью Adafruit GFX. В модели подсветка включается вместе с питанием.',{chip,w,h,voltage:3.3,library:id==='ili9341'?'Adafruit ILI9341':'Adafruit ST7735 and ST7789 Library',header:'Adafruit_'+chip+'.h',warning:'Сверьте питание подсветки и уровни SPI. Для 5-вольтовой платы может требоваться согласование уровней.',keywords:'цветной экран TFT SPI дисплей '+pixels.replace('×','x')})
}
const switches=[
 ['touch','Сенсор TTP223','Сенсорная кнопка','Касание','touch','касание ёмкостная сенсорная'],
 ['reed','Геркон','Магнитный контакт','Магнит рядом','reed','геркон магнит'],
 ['tilt','Наклон','Датчик наклона SW-520D','Наклон','tilt','наклон шарик'],
 ['shock','SW-420','Датчик вибрации','Вибрация','tilt','удар встряска'],
 ['obstacle','FC-51','Датчик препятствия','Преграда','ir','ик расстояние препятствие'],
 ['hall2','A3144','Цифровой датчик Холла','Магнит рядом','transistor','магнит'],
 ['noise','KY-037','Пороговый датчик звука','Хлопок','mic','шум звук'],
 ['float','Поплавок','Поплавковый выключатель','Полный бак','float','уровень жидкости'],
 ['limit','Концевик','Концевой выключатель','Нажат','limit','концевик контакт'],
 ['beam','Оптопара','Щелевой датчик скорости','Перекрыт','slot','щелевой оптика скорость'],
 ['radar','RCWL-0516','Микроволновый датчик','Движение','chip','движение микроволновый'],
 ['vessel','XKC-Y25','Бесконтактный датчик уровня','Есть жидкость','touch','уровень жидкости вода'],
 ['flip','Фиксатор','Кнопка с фиксацией','Включена','button','toggle защёлка'],
 ['pedal','Педаль','Ножной выключатель','Нажата','limit','контакт педаль']
]
for(const [id,short,name,field,art,keys] of switches){
 const contact=['limit','pedal','float','flip','reed'].includes(id)
 add(id,short,name,contact||id==='touch'?'Ввод':art==='mic'?'Звук':'Датчики',contact?'switch':'logic',art,contact?'SW:button GND:ground':logic,[binary(field)],contact?'При включении замыкается на землю. В коде используется INPUT_PULLUP.':'Нажмите на модуль, чтобы изменить цифровое состояние на выходе. Полярность задаётся в свойствах.',{keywords:keys,activeLow:contact||['obstacle','hall2','beam'].includes(id),w:115,h:92,chip:short})
}
export function gpioModule(name:string,ports:GPIO[],voltage?:number):Model{
 if(!ports||!Array.isArray(ports)||ports.length<1||ports.length>8)throw Error('Для модуля нужно от 1 до 8 сигналов.')
 const used=new Set(['VCC','GND'])
 const fields:Field[]=[]
 const gpio=ports.map(g=>{
  if(!g||!['analog','in','out','pwm','button'].includes(g.mode))throw Error('Задайте тип каждого сигнала.')
  const id=String(g.id||'').trim().toUpperCase()
  if(!/^[A-Z][A-Z0-9_]{0,5}$/.test(id))throw Error('Для контактов используйте до 6 символов. Начните с латинской буквы.')
  if(used.has(id))throw Error('Имя контакта '+id+' уже занято.')
  used.add(id)
  const q:GPIO={id,name:String(g.name||id).trim().slice(0,22)||id,mode:g.mode,low:g.mode==='button'||g.mode!=='analog'&&!!g.low}
  if(g.mode==='analog'){
   const lo=g.min??0,hi=g.max??100
   if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<.001||lo< -1e6||hi>1e6)throw Error('Проверьте диапазон аналогового сигнала '+id+'.')
   q.min=lo;q.max=hi;q.unit=String(g.unit??'%').slice(0,10)
   q.index=fields.length
   fields.push(f(q.name,lo,hi,(lo+hi)/2,q.unit,(hi-lo)/100,'input_'+id+'_'))
  }else if(g.mode==='in'||g.mode==='button'){
   q.index=fields.length
   fields.push({...binary(q.name),key:'input_'+id+'_'})
  }
  return q
 })
 const pins:Pin[]=gpio.map(({id,mode})=>({id,mode}))
 pins.push({id:'VCC',mode:'power'},{id:'GND',mode:'ground'})
 const label=String(name||'Модуль').trim().slice(0,32)||'Модуль'
 return {id:'custom',name:label,short:label,group:'Электроника',driver:'multi',art:'gpio',chip:label,hint:'Независимые сигналы GPIO. Настройте показания входов здесь, а действия для каждого выхода на вкладке «Логика».',keywords:'свой GPIO',w:178,h:Math.max(108,43+gpio.length*21),gpio,pins,fields,voltage:voltage===3.3||voltage===5?voltage:undefined}
}
function grouped(id:string,title:string,name:string,group:Group,art:string,ports:GPIO[],props:Partial<Model>={}){
 const m=gpioModule(title,ports)
 data.push({...m,id,name,short:title,group,art,keywords:'GPIO '+ports.map(g=>g.id).join(' '),...props})
}
const multiple=(n:number,prefix:string,mode:GPIO['mode'],low=false):GPIO[]=>Array.from({length:n},(_,i)=>({id:prefix+(i+1),name:prefix+' '+(i+1),mode,low}))
for(const n of [2,4])grouped('relay'+n,'Реле ×'+n,'Блок реле · '+n+' канала','Электроника','relays',multiple(n,'IN','out',true),{h:34+45*n,w:166,voltage:5,warning:fiveWarning,hint:'Каждый канал управляется отдельно, включение низким уровнем LOW. В модели видны индикаторы состояния. Силовые цепи не моделируются.',keywords:'2 4 канал relay module low'})
grouped('lights','Светофор','Светофор из трёх светодиодов','Свет','lights',[{id:'R',name:'Красный',mode:'out'},{id:'Y',name:'Жёлтый',mode:'out'},{id:'G',name:'Зелёный',mode:'out'}],{w:104,h:170,hint:'Три канала с токоограничивающими резисторами. Каждым цветом можно управлять отдельно.',pins:[{id:'R',mode:'out'},{id:'Y',mode:'out'},{id:'G',mode:'out'},{id:'GND',mode:'ground'}],keywords:'светофор красный жёлтый зелёный traffic light'})
grouped('keys4','Кнопки ×4','Четыре независимые кнопки','Ввод','keys4',multiple(4,'K','button'),{w:148,h:129,hint:'Нажмите нужную кнопку на схеме и удерживайте. У каждого входа есть внутренняя подтяжка.',pins:[...multiple(4,'K','button'),{id:'GND',mode:'ground'}],keywords:'key button клавиши'})
grouped('dip8','DIP ×8','Блок переключателей DIP-8','Ввод','dip',multiple(8,'S','button'),{w:153,h:176,pins:[...multiple(8,'S','button'),{id:'GND',mode:'ground'}],hint:'Щёлкните по движку для фиксации. Замкнутый контакт соединяет вход с землёй.',keywords:'тумблеры dip switch движки'})
grouped('line3','Линия ×3','Трёхканальный датчик линии','Датчики','gpio',[{id:'L',name:'Левый',mode:'in'},{id:'C',name:'Центр',mode:'in'},{id:'R',name:'Правый',mode:'in'}],{keywords:'трекер линии tracking TCRT5000',hint:'Три независимых цифровых выхода для проверки логики движения по линии.'})
grouped('ky038','KY-038','Микрофон с компаратором','Звук','gpio',[{id:'AO',name:'Уровень',mode:'analog'},{id:'DO',name:'Срабатывание',mode:'in'}],{hint:'Аналоговый уровень и выход компаратора задаются независимо. Порог на реальном модуле регулируется подстроечным резистором.',keywords:'звук шум микрофон компаратор'})
grouped('ir5','ИК-массив ×5','Пять цифровых датчиков отражения','Датчики','gpio',multiple(5,'D','in',true),{hint:'Пять независимых ИК-каналов с активным уровнем LOW. Нажмите на канал, чтобы изменить состояние.',keywords:'ИК массив датчик линии tracker 5'})
export function registerModule(name:string,address:number,items:Register[],voltage?:number):Model{
 if(!Number.isInteger(address)||address<8||address>119)throw Error('Для адреса I²C выберите число от 0x08 до 0x77.')
 if(!Array.isArray(items)||items.length<1||items.length>8)throw Error('Задайте от 1 до 8 регистров.')
 const seen=new Set<number>(),fields:Field[]=[]
 const registers=items.map((r,i)=>{
  if(!r||!['u8','i8','u16be','i16be','u16le','i16le'].includes(r.format))throw Error('Проверьте формат регистра № '+(i+1)+'.')
  if(!Number.isInteger(r.reg)||r.reg<0||r.reg>255||seen.has(r.reg))throw Error('Укажите уникальные номера регистров от 0x00 до 0xFF.')
  seen.add(r.reg)
  if(!Number.isFinite(r.scale)||r.scale<0.000001||r.scale>1000||!Number.isFinite(r.offset)||Math.abs(r.offset)>1e6)throw Error('Для множителя допустим диапазон 0,000001…1000. Укажите числовое смещение.')
  const signed=r.format.startsWith('i'),count=r.format.endsWith('8')?256:65536
  const offset=+r.offset.toFixed(8),scale=+r.scale.toFixed(9)
  const min=+((signed?-count/2:0)*scale+offset).toFixed(8),max=+(((signed?count/2:count)-1)*scale+offset).toFixed(8)
  const title=String(r.name||'').trim().slice(0,24)||'Канал '+(i+1),unit=String(r.unit??'').slice(0,9)
  fields.push(f(title,min,max,+(offset+Math.round(count/8)*scale).toFixed(7),unit,scale,'reg'+r.reg+'_'))
  return {reg:r.reg,format:r.format,scale,offset,name:title,unit}
 })
 const label=String(name||'Модуль I²C').trim().slice(0,32)||'Модуль I²C'
 return {id:'custom',name:label,short:label,group:'Датчики',driver:'i2c',art:'chip',chip:label,hint:'Чтение регистров по I²C. Симулятор возвращает заданные показания. Если микросхеме нужна настройка после включения, добавьте её в setup().',keywords:'свой Wire i2c',w:122,h:103,fields,registers,address,voltage:voltage===3.3||voltage===5?voltage:undefined,
  pins:[{id:'SDA',mode:'sda'},{id:'SCL',mode:'scl'},{id:'VCC',mode:'power'},{id:'GND',mode:'ground'}]}
}
data.push({...registerModule('TMP117',0x48,[{reg:0,name:'Температура',format:'i16be',scale:0.0078125,offset:0,unit:'°C'}]),
 id:'tmp117',name:'TMP117 · цифровой термометр',hint:'Температура из регистра 0x00. Для получения первого показания после включения дождитесь завершения измерения.',keywords:'термометр температура I2C',fields:[f('Температура',-55,150,22.5,'°C',0.125,'temp')]})
data.push({...registerModule('INA226',0x40,[{reg:2,name:'Напряжение шины',format:'u16be',scale:0.00125,offset:0,unit:'В'},{reg:1,name:'На шунте',format:'i16be',scale:0.0025,offset:0,unit:'мВ'}]),
 id:'ina226',name:'INA226 · напряжение шины и шунта',hint:'Модель регистров 0x02 и 0x01. Входы шины и шунта задаются в свойствах. Расчёт тока требует данных конкретного шунта.',keywords:'вольтметр напряжение шина ток I2C',fields:[f('Напряжение шины',0,36,12,'В',0.01,'busVoltage'),f('На шунте',-81.92,81.91,20,'мВ',0.01,'shuntMv')]})
data.push({...registerModule('AS5600',0x36,[{reg:0x0C,name:'Поворот',format:'u16be',scale:360/4096,offset:0,unit:'°'}]),
 id:'as5600',name:'AS5600 · магнитный энкодер',hint:'Абсолютный угол по регистру RAW ANGLE. Укажите положение магнита в градусах. Выход OUT и программирование постоянной памяти не моделируются.',keywords:'датчик вращение магнитный угол энкодер i2c',fields:[f('Поворот',0,360-360/4096,90,'°',360/4096,'angle')]})
data.push({...registerModule('LM75B',0x48,[{reg:0,name:'Температура',format:'i16be',scale:1/256,offset:0,unit:'°C'}]),
 id:'lm75',name:'LM75B · датчик температуры',hint:'Чтение 11-битного значения температуры по I²C. Адрес задаётся выводами A0…A2. Выход термостата не имитируется.',keywords:'термостат термометр температура LM75 i2c',fields:[f('Температура',-55,125,23,'°C',0.125,'temp')]})
export const catalog=data
export const byId:Record<string,Model>=Object.fromEntries(data.map(v=>[v.id,v]))
export const model=(p:Part)=>p.custom||byId[p.type]||byId.led
export const groups:Group[]=['Ввод','Датчики','Свет','Экраны','Движение','Звук','Электроника','Связь']
export const keypadKeys='123A456B789C*0#D'
export const actuators:Driver[]=['led','rgb','digital','tone','servo','pwm','stepper','motor','pixel','oled','lcd','tm','tft','matrix','shift','ledbar','segment','pump']
export const isInput=(m:Model)=>m.fields.length>0&&m.driver!=='uart'
export const isOutput=(m:Model)=>actuators.includes(m.driver)||!!m.gpio?.some(g=>g.mode==='out'||g.mode==='pwm')
export function makePart(type:string,x=0,y=0,custom?:Model):Part{
 const m=custom||byId[type]
 return {id:uid(),type,x,y,rotation:0,name:m.short,values:m.fields.map(v=>v.initial),address:m.address,color:m.color,count:m.count,activeLow:m.activeLow,resistance:type==='res'?330:undefined,custom}
}
export const getLibrary=(m:Model,family:string)=>m.driver==='matrix'&&family!=='avr'?undefined:m.driver==='servo'&&family==='esp32'?'ESP32Servo':m.driver==='servo'&&family==='esp8266'?undefined:m.library
export function customModule(name:string,kind:'analog'|'logic'|'digital'|'pwm',unit:string,min:number,max:number):Model{
 const isIn=kind==='analog'||kind==='logic'
 const pin=kind==='analog'?analog:kind==='logic'?logic:kind==='pwm'?'SIG:pwm GND:ground':output
 return {id:'custom',name,short:name,group:'Электроника',driver:kind,art:'chip',hint:'Пользовательская модель. Воспроизводится один сигнал GPIO. Сложные протоколы требуют драйвера.',keywords:'свой',w:127,h:96,pins:pin.split(' ').map(v=>({id:v.split(':')[0],mode:v.split(':')[1] as Mode})),fields:isIn?[kind==='analog'?f('Показание',min,max,(min+max)/2,unit,(max-min)/100):binary('Активен')]:[],chip:name}
}

