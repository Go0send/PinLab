#pragma once
constexpr int DHT11=11,DHT21=21,DHT22=22,AM2302=22;
class DHT {
 int p;
public:
 DHT(int pin,int type,int count=6):p(pin){}
 void begin(int us=55){}
 float readTemperature(bool fahrenheit=false,bool force=false){float c=pl_read(4,p,0);return fahrenheit?c*1.8f+32:c;}
 float readHumidity(bool force=false){return pl_read(4,p,1);}
 float convertCtoF(float c){return c*1.8f+32;}
 float convertFtoC(float f){return (f-32)/1.8f;}
 float computeHeatIndex(float t,float h,bool isF=true){
  float x=isF?t:convertCtoF(t),v=0.5f*(x+61+(x-68)*1.2f+h*0.094f);
  if((x+v)/2>=80)v=-42.379f+2.04901523f*x+10.14333127f*h-0.22475541f*x*h-0.00683783f*x*x-0.05481717f*h*h+0.00122874f*x*x*h+0.00085282f*x*h*h-0.00000199f*x*x*h*h;
  return isF?v:convertFtoC(v);
 }
 float computeHeatIndex(bool isF=true){return computeHeatIndex(readTemperature(isF),readHumidity(),isF);}
};
struct TempAndHumidity{float temperature,humidity;};
class DHTesp{
 int pin=-1;
public:
 enum DHT_MODEL_t {AUTO_DETECT,DHT11,DHT22,AM2302};
 void setup(int p,int type=AUTO_DETECT){pin=p;}
 float getTemperature(){return pl_read(4,pin,0);}
 float getHumidity(){return pl_read(4,pin,1);}
 TempAndHumidity getTempAndHumidity(){return {getTemperature(),getHumidity()};}
 int getMinimumSamplingPeriod(){return 2000;}
};
class OneWire{
public:
 int p;
 OneWire(int pin=-1):p(pin){}
 void begin(int pin){p=pin;}
 bool reset(){return !isnan(pl_read(5,p,0));}
};
class DallasTemperature{
 OneWire *bus;
public:
 DallasTemperature(OneWire* bus=nullptr):bus(bus){}
 void setOneWire(OneWire* v){bus=v;}
 void begin(){}
 void setResolution(int res){}
 void setWaitForConversion(bool v){}
 void requestTemperatures(){}
 float getTempCByIndex(int i){if(!bus||i)return -127;float v=pl_read(5,bus->p,0);return isnan(v)?-127:v;}
 float getTempFByIndex(int i){return getTempCByIndex(i)*1.8f+32;}
 int getDeviceCount(){return getTempCByIndex(0)==-127?0:1;}
};
class NewPing{
 int trig,echo;unsigned limit;
public:
 NewPing(int t,int e,unsigned max_cm_distance=500):trig(t),echo(e),limit(max_cm_distance){}
 unsigned ping(unsigned max_cm_distance=0){digitalWrite(trig,HIGH);delayMicroseconds(10);digitalWrite(trig,LOW);return pulseIn(echo,HIGH,58*(max_cm_distance?max_cm_distance:limit));}
 unsigned ping_cm(unsigned maxD=0){return round(ping(maxD)/58.0);}
 unsigned ping_in(unsigned maxD=0){return round(ping(maxD)/147.32);}
 unsigned ping_median(byte n=5){return ping();}
 static unsigned convert_cm(unsigned t){return round(t/58.0);}
};
struct sensors_vec_t{float x=0,y=0,z=0;};
struct sensors_event_t{float temperature=0,relative_humidity=0,pressure=0,light=0; sensors_vec_t acceleration,magnetic,gyro;};
class PLDevice{
protected:
 int a;
 float get(int field=0)const{return pl_read(3,a,field);}
public:
 explicit PLDevice(int address):a(address){}
 bool begin(int address=-1,TwoWire *wire=&Wire){if(address>=0)a=address;return pl_read(3,a,-1);}
 bool begin(TwoWire *wire){return begin(-1,wire);}
 bool begin_I2C(int address=-1,TwoWire* wire=&Wire){return begin(address,wire);}
 float readTemperature(){return get();}
 float readHumidity(){return get(1);}
 float readPressure(){return get(1)*100.0f;}
 float readTempC(){return get();}
 float readTempF(){return get()*1.8f+32;}
 float readAltitude(float seaLevel=1013.25f){return 44330.f*(1-powf(get(1)/seaLevel,0.19029495f));}
 bool getEvent(sensors_event_t*h,sensors_event_t*t){h->relative_humidity=get(1);t->temperature=get();return true;}
};
class Adafruit_BME280:public PLDevice{public:Adafruit_BME280():PLDevice(0x77){}float readPressure(){return get(2)*100;} float readAltitude(float base){return 44330.f*(1-powf(get(2)/base,0.19029495f));}};
class Adafruit_BMP280:public PLDevice{public:Adafruit_BMP280():PLDevice(0x77){}};
class Adafruit_BMP085:public PLDevice{public:Adafruit_BMP085():PLDevice(0x77){} bool begin(int mode=0){return PLDevice::begin();}};
class Adafruit_BMP3XX:public PLDevice{public:Adafruit_BMP3XX():PLDevice(0x77){}float temperature=0,pressure=0;bool performReading(){temperature=get();pressure=get(1)*100;return !isnan(temperature);}};
class Adafruit_BME680:public PLDevice{
public:
 Adafruit_BME680():PLDevice(0x77){}
 float temperature=0,pressure=0,humidity=0,gas_resistance=0;
 bool performReading(){temperature=get();humidity=get(1);pressure=get(2)*100;gas_resistance=get(3)*1000;return !isnan(temperature);}
 float readPressure(){return get(2)*100;}
 float readGas(){return get(3)*1000;}
};
class BH1750:public PLDevice{
public:
 enum Mode{CONTINUOUS_HIGH_RES_MODE=16,CONTINUOUS_HIGH_RES_MODE_2=17,CONTINUOUS_LOW_RES_MODE=19,ONE_TIME_HIGH_RES_MODE=32,ONE_TIME_HIGH_RES_MODE_2=33,ONE_TIME_LOW_RES_MODE=35};
 BH1750(int addr=0x23):PLDevice(addr){}
 bool begin(int mode=16,int addr=-1,TwoWire* p=&Wire){return PLDevice::begin(addr,p);}
 float readLightLevel(){return get();}
};
class Adafruit_VEML7700:public PLDevice{public:Adafruit_VEML7700():PLDevice(0x10){}float readLux(){return get();}};
class Adafruit_AHTX0:public PLDevice{public:Adafruit_AHTX0():PLDevice(0x38){}};
class Adafruit_SHT31:public PLDevice{public:Adafruit_SHT31():PLDevice(0x44){}};
class Adafruit_SHT4x:public PLDevice{public:Adafruit_SHT4x():PLDevice(0x44){}};
class Adafruit_Si7021:public PLDevice{public:Adafruit_Si7021():PLDevice(0x40){}};
class Adafruit_MCP9808:public PLDevice{public:Adafruit_MCP9808():PLDevice(0x18){}};
class Adafruit_MPU6050:public PLDevice{
public:
 Adafruit_MPU6050():PLDevice(0x68){}
 bool getEvent(sensors_event_t*acc,sensors_event_t*gyro,sensors_event_t*temp){acc->acceleration={get(),get(1),get(2)};gyro->gyro={get(3),get(4),get(5)};temp->temperature=get(6);return !isnan(get());}
 void setAccelerometerRange(int){}
 void setGyroRange(int){}
 void setFilterBandwidth(int){}
};
enum {MPU6050_RANGE_2_G,MPU6050_RANGE_4_G,MPU6050_RANGE_8_G,MPU6050_RANGE_16_G,MPU6050_RANGE_250_DEG,MPU6050_RANGE_500_DEG,MPU6050_RANGE_1000_DEG,MPU6050_RANGE_2000_DEG,MPU6050_BAND_21_HZ};
class Adafruit_ADXL345_Unified:public PLDevice{public:Adafruit_ADXL345_Unified(int id=0):PLDevice(0x53){}bool getEvent(sensors_event_t* e){e->acceleration={get(),get(1),get(2)};return !isnan(get());}};
class Adafruit_HMC5883_Unified:public PLDevice{public:Adafruit_HMC5883_Unified(int id=0):PLDevice(0x1e){}bool getEvent(sensors_event_t* e){e->magnetic={get(),get(1),get(2)};return !isnan(get());}};
class VL53L0X:public PLDevice{public:VL53L0X():PLDevice(0x29){}bool init(bool io_2v8=true){return begin();}void setAddress(int addr){a=addr;}void setTimeout(int){}void startContinuous(int period=0){}uint16_t readRangeSingleMillimeters(){return get();}uint16_t readRangeContinuousMillimeters(){return get();}bool timeoutOccurred(){return isnan(get());}};
class Adafruit_INA219:public PLDevice{public:Adafruit_INA219(int address=0x40):PLDevice(address){}float getBusVoltage_V(){return get();}float getCurrent_mA(){return get(1);}float getPower_mW(){return get()*get(1);}};
class Adafruit_ADS1115:public PLDevice{public:Adafruit_ADS1115():PLDevice(0x48){}int16_t readADC_SingleEnded(int n){return get(n);}float computeVolts(int16_t v){return v*6.144f/32768.f;}};
class Adafruit_TCS34725:public PLDevice{public:Adafruit_TCS34725(int t=0,int g=0):PLDevice(0x29){}void getRawData(uint16_t*r,uint16_t*g,uint16_t*b,uint16_t*c){*r=get();*g=get(1);*b=get(2);*c=get(3);}};
class Adafruit_SGP30:public PLDevice{public:Adafruit_SGP30():PLDevice(0x58){}uint16_t eCO2=0,TVOC=0;bool IAQmeasure(){eCO2=get();TVOC=get(1);return !isnan(get());}};
class HX711{
 int p=-1;float scale=1,offset=0;
public:
 void begin(int dt,int clk,int gain=128){p=dt;}
 void set_scale(float x=1){scale=x;}
 bool is_ready(){return !isnan(pl_read(6,p,0));}
 long read(){return (long)round(pl_read(6,p,0)*420);}
 long read_average(int n=10){return read();}
 void tare(int times=10){offset=read();}
 void set_offset(long n){offset=n;}
 float get_units(int times=1){return (read()-offset)/scale;}
};
class MAX6675{
 int so;
public:
 MAX6675(int sck,int cs,int pin):so(pin){}
 double readCelsius(){return pl_read(7,so,0);}
 double readFahrenheit(){return readCelsius()*1.8+32;}
};
class DateTime{
 uint32_t t;
public:
 DateTime(uint32_t seconds=0):t(seconds){}
 DateTime(int y,int m,int d,int h=0,int n=0,int s=0):t(1704067200u+h*3600+n*60+s){}
 DateTime(const char*,const char*):t(1704067200u){}
 int hour()const{return (t/3600)%24;}
 int minute()const{return t/60%60;}
 int second()const{return t%60;}
 int year()const{time_t z=t;return gmtime(&z)->tm_year+1900;}
 int month()const{time_t z=t;return gmtime(&z)->tm_mon+1;}
 int day()const{time_t z=t;return gmtime(&z)->tm_mday;}
 uint32_t unixtime()const{return t;}
};
class RTC_DS3231:public PLDevice{
 int adjustSec=0;
public:
 RTC_DS3231():PLDevice(0x68){}
 bool lostPower(){return false;}
 bool isrunning(){return true;}
 DateTime now(){return DateTime(1704067200u+(int)(get()*3600+get(1)*60+get(2))+millis()/1000+adjustSec);}
 void adjust(const DateTime& v){adjustSec+=(int)v.unixtime()-(int)now().unixtime();}
};
using RTC_DS1307=RTC_DS3231;
#define makeKeymap(a) ((char*)a)
constexpr char NO_KEY=0;
class Keypad{
 int p;char* keys;int count;
public:
 Keypad(char* k,byte* r,byte* c,int nr,int nc):p(r[0]),keys(k),count(nr*nc){}
 char getKey(){int i=(int)pl_read(8,p,0);return i>0&&i<=count?keys[i-1]:0;}
 char waitForKey(){char v;while(!(v=getKey()))delay(10);return v;}
};
class MFRC522{
 int p;
public:
 struct Uid{byte size=4;byte uidByte[10]={0x50,0x4c,0x01,0};}uid;
 MFRC522(int pin,int rst):p(pin){}
 void PCD_Init(){}
 bool PICC_IsNewCardPresent(){return pl_read(9,p,1)>0;}
 bool PICC_ReadCardSerial(){if(!PICC_IsNewCardPresent())return false;uid.uidByte[3]=pl_read(9,p,0);return true;}
 void PICC_HaltA(){}
 void PCD_StopCrypto1(){}
};
enum {NEC=1,ENABLE_LED_FEEDBACK=1,DISABLE_LED_FEEDBACK=0};
class PLIR{
 int pin=-1;
public:
 struct {uint16_t address=0,command=0;uint32_t decodedRawData=0;int protocol=NEC;}decodedIRData;
 void begin(int p,bool led=false){pin=p;}
 bool decode(){int n=pl_read(10,pin,0);if(n<0)return false;decodedIRData.command=n;decodedIRData.decodedRawData=n;return true;}
 void resume(){}
};
inline PLIR IrReceiver;
