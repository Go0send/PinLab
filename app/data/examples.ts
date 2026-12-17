import {setup,empty,arrange,assignPin,patchPart} from '../models/project'
import {analyze,rewireAll,wire} from '../models/net'
import {boardFor,codePin} from './boards'
import {makePart,model} from './catalog'
import type {Example,Project,Rule} from '../models/schema'
import {generate} from '../models/generate'
type Build=(p:Project)=>Project
export const examples:Example[]=[]
function add(id:string,name:string,board:string,types:string[],category:string,description:string,build:Build=q=>q){
 examples.push({id,name,board,types,category,description,make:()=>build(setup(board,name,types))})
}
function rule(p:Project,target:number,props:Partial<Rule>){
 return {...p,rules:p.rules.map(r=>r.target===p.parts[target].id?{...r,...props}:r)}
}
function manual(p:Project,code:string){return {...p,mode:'code' as const,code:code.trim()+'\n'}}
function pin(p:Project,index:number,key:string){
 return codePin(boardFor(p.board),analyze(p).links[index].pin[key])
}
add('night','Умный свет','esp32',['ldr','button','oled','led'],'Для начала','Затемните фоторезистор или зажмите кнопку. Светодиод загорится, а OLED покажет уровень света.',p=>{
 p=assignPin(assignPin(p,'m2','SW','27'),'m4','A','17')
 p=patchPart(p,'m4',{color:'#ffbb42'})
 p=patchPart(p,'m2',{color:'#62a5ff'})
 return manual(p,`// Автоматическая подсветка
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int SENSOR = ${pin(p,0,'OUT')};
const int BUTTON = ${pin(p,1,'SW')};
const int LED_PIN = ${pin(p,3,'A')};

Adafruit_SSD1306 oled(128, 64, &Wire, -1);

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  oled.setTextColor(SSD1306_WHITE);
}

void loop() {
  int raw = analogRead(SENSOR);
  int light = map(raw, 0, 4095, 0, 100);
  bool pressed = digitalRead(BUTTON) == LOW;

  // Включаем свет в темноте или по кнопке
  bool on = light < 40 || pressed;
  digitalWrite(LED_PIN, on ? HIGH : LOW);

  oled.clearDisplay();
  oled.setTextSize(1);
  oled.setCursor(5, 4);
  oled.print("LIGHT");
  oled.setCursor(85, 4);
  oled.print(on ? "LED ON" : "OFF");
  oled.setTextSize(3);
  oled.setCursor(5, 20);
  oled.print(light);
  oled.print("%");
  oled.drawRect(5, 51, 118, 8, 1);
  oled.fillRect(7, 53, light * 114 / 100, 4, 1);
  oled.display();

  Serial.print("light:");
  Serial.print(light);
  Serial.print("  led:");
  Serial.println(on ? 100 : 0);
  delay(120);
}`)
})
add('button','Кнопка и свет','nano',['button','led'],'Для начала','Удерживайте кнопку мышью. В конструкторе можно инвертировать условие.',p=>({...p,interval:25,log:false}))
add('blink','Первое мигание','nano',['led'],'Для начала','Простой скетч для Nano. Поменяйте значения delay и посмотрите, как изменился ритм.',p=>manual(p,`// Один полный цикл длится секунду
const byte LED_PIN = ${pin(p,0,'A')};

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}`))
add('dial','Поворот серво','nodemcu',['pot','servo','tm'],'Для начала','Поверните потенциометр. Серво повторит движение, на индикаторе появится положение в процентах.',p=>({...p,interval:40}))
add('garden','Автополив','esp32',['soil','pump','led'],'Автоматика','Когда влажность опускается ниже 40 %, включается помпа. Настройте порог в конструкторе.',p=>{
 p=rule(rule(p,1,{when:'compare',op:'<',value:40}),2,{when:'compare',op:'<',value:40})
 return patchPart(p,'m3',{color:'#53caff'})
})
add('weather','Метеостанция','nodemcu',['dht22','lcd'],'Датчики','Установите температуру и влажность. Показания на LCD обновляются каждые две секунды.',p=>manual(p,`#include <Wire.h>
#include <DHT.h>
#include <LiquidCrystal_I2C.h>

DHT climate(${pin(p,0,'DATA')}, DHT22);
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  Serial.begin(115200);
  climate.begin();
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float t = climate.readTemperature();
  float h = climate.readHumidity();

  lcd.setCursor(0, 0);
  lcd.print("Temp:  ");
  lcd.print(t, 1);
  lcd.print(" C   ");
  lcd.setCursor(0, 1);
  lcd.print("Humid: ");
  lcd.print(h, 1);
  lcd.print(" %   ");

  Serial.print("temp:");
  Serial.print(t);
  Serial.print("  humidity:");
  Serial.println(h);
  delay(2000);
}`))
add('parking','Парктроник','nano',['sonar','buzzer','led','tm'],'Датчики','Измените расстояние. Ближе 30 см светодиод и зуммер предупреждают о препятствии.',p=>{
 p=rule(rule(p,1,{when:'compare',op:'<',value:30,on:820}),2,{when:'compare',op:'<',value:30,on:255})
 return {...p,interval:120}
})
add('fan','Климат-контроль','esp32',['ds18','fan','led'],'Автоматика','Поднимите температуру выше 26 °C. Вентилятор разгонится, и включится индикатор.',p=>rule(rule(p,1,{when:'compare',op:'>',value:26,on:215}),2,{when:'compare',op:'>',value:26} ))
add('rainbow','Радужное кольцо','c3',['ring'],'Свет и звук','Переливы цвета на шестнадцати адресных светодиодах. Остановите кадр кнопкой паузы.',p=>manual(p,`#include <Adafruit_NeoPixel.h>

const byte PIN = ${pin(p,0,'DIN')};
Adafruit_NeoPixel ring(16, PIN, NEO_GRB + NEO_KHZ800);

void setup() {
  ring.begin();
  ring.setBrightness(160);
}

void loop() {
  for (int i = 0; i < ring.numPixels(); i++) {
    uint16_t hue = millis() * 12 + i * 4096;
    ring.setPixelColor(i, ring.ColorHSV(hue));
  }
  ring.show();
  delay(25);
}`))
add('traffic','Светофор','nano',['led','led','led'],'Для начала','Изучите функцию setLights и последовательность переключения трёх сигналов через delay.',p=>{
 p=patchPart(p,'m1',{color:'#ff3947',name:'Красный'})
 p=patchPart(p,'m2',{color:'#ffca32',name:'Жёлтый'})
 p=patchPart(p,'m3',{color:'#2af7a0',name:'Зелёный'})
 p.parts=p.parts.map((a,i)=>({...a,x:262,y:i*158-24}))
 return manual(p,`const byte RED = ${pin(p,0,'A')};
const byte YELLOW = ${pin(p,1,'A')};
const byte GREEN = ${pin(p,2,'A')};

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void setLights(bool r, bool y, bool g) {
  digitalWrite(RED, r);
  digitalWrite(YELLOW, y);
  digitalWrite(GREEN, g);
}

void loop() {
  setLights(1, 0, 0);
  delay(3000);
  setLights(1, 1, 0);
  delay(800);
  setLights(0, 0, 1);
  delay(3000);
  setLights(0, 1, 0);
  delay(1000);
}`)
})
add('serial','Команды в Serial','d1',['led'],'Связь','Отправьте 1 или 0 в монитор порта, чтобы включить или погасить светодиод.',p=>manual(p,`const byte LED_PIN = ${pin(p,0,'A')};

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("Введите 1 или 0");
}

void loop() {
  if (Serial.available()) {
    char cmd = Serial.read();
    if (cmd == '1' || cmd == '0') {
      digitalWrite(LED_PIN, cmd == '1');
      Serial.println(cmd == '1' ? "Свет включён" : "Свет выключен");
    }
  }
  delay(10);
}`))
add('web','Датчик по Wi-Fi','esp32',['pot','led'],'Связь','Вкладка HTTP имитирует GET-запросы к плате. Проверьте /, /on и /off. Сеть симулятора изолирована.',p=>manual(p,`#include <WiFi.h>
#include <WebServer.h>

// Тестовая сеть. Перед прошивкой впишите свои данные.
const char* SSID = "PinLab";
const char* PASS = "";
const int LED_PIN = ${pin(p,1,'A')};
const int SENSOR = ${pin(p,0,'SIG')};
WebServer server(80);

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  WiFi.begin(SSID, PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
  }
  Serial.println(WiFi.localIP());

  server.on("/", []() {
    int value = analogRead(SENSOR);
    server.send(200, "text/plain", String(value));
  });
  server.on("/on", []() {
    digitalWrite(LED_PIN, HIGH);
    server.send(200, "text/plain", "LED ON");
  });
  server.on("/off", []() {
    digitalWrite(LED_PIN, LOW);
    server.send(200, "text/plain", "LED OFF");
  });
  server.begin();
}

void loop() {
  server.handleClient();
  delay(10);
}`))
add('keys','Синтезатор','nano',['keypad','buzzer'],'Свет и звук','Нажимайте цифры 1–8 на клавиатуре. Чтобы услышать ноты, включите звук в симуляторе.',p=>{
 const code=generate(p)
 return manual(p,code.substring(0,code.indexOf('void loop()'))+`void loop() {
  char key = keypadMod1.getKey();
  int notes[] = {262, 294, 330, 349, 392, 440, 494, 523};
  if (key >= '1' && key <= '8') {
    tone(${pin(p,1,'SIG')}, notes[key - '1'], 220);
    Serial.println(key);
  }
  delay(15);
}`)
})
add('clock','Цифровые часы','nano',['rtc','tm'],'Датчики','Часы DS3231 передают время на индикатор TM1637. Двоеточие мигает каждую секунду.',p=>manual(p,`#include <Wire.h>
#include <RTClib.h>
#include <TM1637Display.h>

RTC_DS3231 rtc;
TM1637Display digits(${pin(p,1,'CLK')}, ${pin(p,1,'DIO')});

void setup() {
  Wire.begin();
  rtc.begin();
  digits.setBrightness(5);
}

void loop() {
  DateTime t = rtc.now();
  int number = t.hour() * 100 + t.minute();
  digits.showNumberDecEx(number, t.second() % 2 ? 0x40 : 0, true);
  delay(200);
}`))
add('matrix','Уровень на матрице','esp32',['pot','matrix'],'Свет и звук','Потенциометр регулирует количество горящих рядов MAX7219.')
add('tilt','Наклон и цвет','esp32',['mpu','rgb'],'Датчики','Изменяйте ускорение по X в свойствах MPU6050. Яркость RGB-индикатора следует за показанием.')
add('strip','Ночной коридор','nodemcu',['pir','strip'],'Автоматика','Щёлкните по PIR, чтобы включить движение. Полосу можно перекрасить в конструкторе.',p=>rule(p,1,{when:'compare',value:1,op:'==',color:'#ffbe68',on:165}))
add('divider','Делитель напряжения','nano',['res','res','meter'],'Датчики','Два резистора формируют напряжение на A0. Измените номинал в свойствах и сравните с расчётом.',p=>{
 p=patchPart(p,'m1',{x:-252,y:65,name:'R1',resistance:10000})
 p=patchPart(p,'m2',{x:-252,y:255,name:'R2',resistance:10000})
 p=patchPart(p,'m3',{x:250,y:140})
 p.wires=[wire('m1:1','b:5V'),wire('m1:2','b:A0'),wire('m2:1','b:A0'),wire('m2:2','b:GND'),wire('m3:IN','b:A0'),wire('m3:GND','b:GND2')]
 return manual(p,`void setup() {
  Serial.begin(115200);
}

void loop() {
  int raw = analogRead(A0);
  float voltage = raw * 5.0 / 1023;
  Serial.print("V:");
  Serial.println(voltage, 3);
  delay(200);
}`)
})
add('drive','Скорость мотора','esp32',['pot','motor'],'Автоматика','Ручка регулирует скорость через драйвер, включая реверс по другую сторону середины.',p=>rule(p,1,{when:'follow',off:-255,on:255}))
add('light','Свет по порогу','d1',['ldr','led'],'Для начала','Меняйте яркость света на датчике и порог в правой панели. Скетч обновляется автоматически.',p=>rule(p,1,{when:'compare',op:'<',value:40}))
add('lcd2','Давление воздуха','esp32',['bme','oled'],'Датчики','Считайте показания BME280 по I²C. Конструктор позволяет выбрать поле для экрана.',p=>rule(p,1,{field:2,text:'PRESSURE   hPa'}))
add('alarm','Счётчик импульсов','nano',['encoder','tm'],'Для начала','Изменяйте позицию ручки. Счётчик реагирует на направление вращения.',p=>({...p,interval:12,log:false}))
add('axes','Джойстик и внешний АЦП','nodemcu',['joystick','ads','servo'],'Датчики','Обе оси подключены через ADS1115. Двигайте рычаг по горизонтали и следите за поворотом сервопривода.',p=>({...p,interval:35}))
add('logic-light','Два условия','esp32',['ldr','pir','led'],'Автоматика','В темноте свет включается при движении. Полоса возврата в 5% защищает от мигания вблизи порога.',p=>rule(p,2,{when:'compare',source:'m1',op:'<',value:40,on:255,off:0,hysteresis:5,join:'and',criteria:[{source:'m2',field:0,op:'==',value:1}]}))
add('toggle','Кнопка с памятью','nano',['button','led'],'Для начала','Нажмите один раз для включения и ещё раз для выключения. Удержание не меняет состояние повторно.',p=>rule({...p,interval:25,log:false},1,{when:'toggle'}))
add('pulse','Таймер освещения','d1',['button','led'],'Автоматика','Нажмите кнопку. Свет включится на три секунды. Повторное нажатие запустит отсчёт заново.',p=>rule({...p,interval:25,log:false},1,{when:'pulse',period:3000}))
add('four','Пульт на четыре кнопки','nano',['keys4','relay4'],'Автоматика','Нажмите K1–K4 на схеме. Каждая кнопка переключает соответствующий канал реле независимо от остальных.',p=>({...p,interval:25,log:false,rules:p.rules.map((r,i)=>({...r,field:i,when:'toggle',on:1,off:0}))}))
add('dualweb','Два канала по Wi-Fi','esp32',['bme','relay2'],'Связь','Меняйте показания BME280 и управляйте двумя независимыми каналами реле на панели HTTP.',p=>({...p,web:{name:'PinLab-Demo',password:'Change-Example'},rules:p.rules.map(r=>({...r,when:'remote',on:1,off:0}))}))
add('tft','Цветной индикатор','esp32',['pot','st7735'],'Свет и звук','Поверните ручку. Индикатор на TFT меняет длину и цвет шкалы, число показывает процент.',p=>manual(p,`#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>

Adafruit_ST7735 screen(${pin(p,1,'CS')}, ${pin(p,1,'DC')}, ${pin(p,1,'RST')});
const int POT = ${pin(p,0,'SIG')};
const uint16_t BG = 0x08A5;

void setup() {
  Serial.begin(115200);
  screen.initR(INITR_BLACKTAB);
  screen.setRotation(1);
  screen.fillScreen(BG);
  screen.setTextColor(0x865F);
  screen.setCursor(12, 12);
  screen.setTextSize(1);
  screen.print("PINLAB    /    LEVEL");
  screen.drawFastHLine(12, 26, 136, 0x322B);
  screen.drawRoundRect(12, 85, 136, 23, 4, 0x424B);
}

void loop() {
  int value = (analogRead(POT) * 100L + 2047) / 4095;
  uint16_t ink = value > 80 ? 0xFAB2 : 0x4F17;
  screen.fillRect(12, 42, 136, 28, BG);
  screen.setTextColor(ST77XX_WHITE);
  screen.setTextSize(3);
  screen.setCursor(12, 42);
  screen.print(value);
  screen.print("%");
  screen.fillCircle(132, 52, 9, ink);
  screen.fillRect(16, 89, 128, 15, BG);
  screen.fillRect(16, 89, value * 128 / 100, 15, ink);
  Serial.print("knob:");
  Serial.println(value);
  delay(80);
}`))
add('tiny-oled','Температура на OLED','nodemcu',['ds18','oled32'],'Датчики','Узкий дисплей 128×32 показывает температуру DS18B20. Показания меняются в свойствах датчика.',p=>rule(p,1,{text:'TEMPERATURE  C',when:'follow'}))
add('sun','День и ночь','esp32',['ldr','led'],'Для начала','Датчик сам меняет освещённость. Откройте график и проследите за порогом включения. Свойства датчика позволяют изменить форму сигнала.',p=>{
 p=patchPart(p,'m1',{signals:{0:{shape:'sine',low:4,high:98,duty:50,period:9000}}})
 return rule(p,1,{when:'compare',op:'<',value:36,hysteresis:8,on:255,off:0})
})
add('test-servo','Проверка диапазона','nano',['pot','servo'],'Автоматика','Потенциометр автоматически меняет положение от 10 до 90%. Выберите его и измените период в свойствах.',p=>{
 p=patchPart(p,'m1',{signals:{0:{shape:'triangle',low:10,high:90,duty:50,period:5000}}})
 return rule({...p,interval:35},1,{when:'follow',on:180,off:0})
})
add('esp-bare','Сервопривод с внешним АЦП','esp12',['pot','servo'],'Автоматика','Поверните ручку и посмотрите, как меняется угол. Для ESP-12 на схему добавлены ADS1115 и отдельное питание привода. Земля общая.',p=>rule({...p,interval:65},1,{when:'follow',on:180,off:0}))
add('files','Скетч из трёх файлов','nano',['button','led'],'Для начала','Удерживайте кнопку для плавного включения. Скорость изменения яркости задаётся в отдельной вкладке Fade.cpp.',p=>{
 const q=manual(p,`// Объявления из соседней вкладки
#include "Fade.h"

const int BUTTON = ${pin(p,0,'SW')};
const int LAMP = ${pin(p,1,'A')};
int level = 0;

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LAMP, OUTPUT);
}

void loop() {
  bool pressed = digitalRead(BUTTON) == LOW;
  level = nextLevel(level, pressed);
  analogWrite(LAMP, level);
  Serial.print("light:");
  Serial.println(level);
  delay(25);
}`)
 q.files=[
  {name:'Fade.h',text:'#pragma once\n\nint nextLevel(int level, bool pressed);\n'},
  {name:'Fade.cpp',text:`#include "Fade.h"

// Чем больше шаг, тем быстрее меняется свет.
const int STEP = 6;

int nextLevel(int level, bool pressed) {
  level += pressed ? STEP : -STEP;
  if (level > 255) return 255;
  if (level < 0) return 0;
  return level;
}
`}
 ]
 return q
})
add('scan','Сканер шины I²C','nodemcu',['tmp117','ina226','oled'],'Связь','В мониторе появятся адреса подключённых чипов. Остановите симуляцию, поменяйте адрес OLED в свойствах и запустите снова.',p=>manual(p,`#include <Wire.h>

void setup() {
  Serial.begin(115200);
  Wire.begin();
}

void loop() {
  int count = 0;
  for (int addr = 8; addr <= 119; addr++) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.print("I2C   0x");
      if (addr < 16) Serial.print("0");
      Serial.println(addr, HEX);
      count++;
    }
  }
  Serial.print("Devices: ");
  Serial.println(count);
  delay(1500);
}`))
const panelNetwork={name:'PinLab-Demo',password:'Change-Example'}
add('panel','Управление с телефона','esp32',['pot','ldr','led'],'Связь','Нажмите «Запустить». Во вкладке HTTP появятся два показания и кнопка включения светодиода. Имя сети и пароль находятся в «Логике».',p=>rule({...p,web:{...panelNetwork}},2,{when:'remote',on:255,off:0}))
add('climate-web','Климат по Wi-Fi','nodemcu',['dht22','oled','led'],'Связь','DHT22 обновляет показания раз в две секунды. На вкладке HTTP можно включить индикатор и проверить веб-панель.',p=>rule(rule({...p,web:{...panelNetwork}},1,{when:'follow',source:'m1',field:0,text:'TEMP C'}),2,{when:'remote',on:255,off:0}))
export const example=(id:string)=>examples.find(e=>e.id===id)!.make()
