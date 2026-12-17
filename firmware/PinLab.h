#pragma once
#include <stdint.h>
#include <stdlib.h>
#include <stdio.h>
#include <stdarg.h>
#include <ctype.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <string>
#include <vector>
#include <array>
#include <algorithm>
#include <type_traits>
#include <utility>
#include <limits>
#include "Board.h"

#define PL_IMPORT(api) __attribute__((import_module("pl"), import_name(#api)))
extern "C" {
 PL_IMPORT(now) double pl_now();
 PL_IMPORT(sleep) void pl_sleep(double ms);
 PL_IMPORT(read) double pl_read(int op,int pin,int arg);
 PL_IMPORT(send) void pl_send(int op,int pin,double x,double y);
 PL_IMPORT(text) void pl_text(int port,const char *ptr,int size);
 PL_IMPORT(display) void pl_display(int kind,int addr,const void *ptr,int count,int a,int b);
 PL_IMPORT(serial) int pl_serial(int port,int op);
}
using byte=uint8_t;
using word=uint16_t;
using boolean=bool;
using StringSumHelper=std::string;
using uint=unsigned int;
using ulong=unsigned long;
constexpr int LOW=0,HIGH=1,INPUT=0,OUTPUT=1,INPUT_PULLUP=2,INPUT_PULLDOWN=3,OUTPUT_OPEN_DRAIN=4,CHANGE=1,FALLING=2,RISING=3;
constexpr int DEFAULT=1,INTERNAL=3,EXTERNAL=0,LSBFIRST=0,MSBFIRST=1;
constexpr int DEC=10,OCT=8,HEX=16,BIN=2,SERIAL_8N1=0x800001c;
constexpr double PI=3.14159265358979323846,HALF_PI=PI/2,TWO_PI=PI*2,DEG_TO_RAD=PI/180,RAD_TO_DEG=180/PI;
#define PROGMEM
#define IRAM_ATTR
#define ICACHE_RAM_ATTR
#define F(s) (s)
#define FPSTR(s) (s)
#define PSTR(s) (s)
#define pgm_read_byte(p) (*(const byte*)(p))
#define pgm_read_word(p) (*(const uint16_t*)(p))
#define pgm_read_dword(p) (*(const uint32_t*)(p))
#define pgm_read_float(p) (*(const float*)(p))
#define memcpy_P memcpy
#define strcpy_P strcpy
#define strlen_P strlen
#define bit(b) (1UL << (b))
#define bitRead(v,b) (((v) >> (b)) & 1UL)
#define bitSet(v,b) ((v) |= bit(b))
#define bitClear(v,b) ((v) &= ~bit(b))
#define bitWrite(v,b,n) ((n)?bitSet(v,b):bitClear(v,b))
inline byte lowByte(uint32_t x){return x&255;}
inline byte highByte(uint32_t x){return (x>>8)&255;}
template<class A,class B> auto min(A a,B b){return a<b?a:b;}
template<class A,class B> auto max(A a,B b){return a>b?a:b;}
template<class A,class B,class C> auto constrain(A x,B lo,C hi){return x<lo?lo:x>hi?hi:x;}
template<class T> auto sq(T v){return v*v;}
inline double radians(double d){return d*DEG_TO_RAD;}
inline double degrees(double r){return r*RAD_TO_DEG;}
inline long map(long v,long a,long b,long c,long d){return (v-a)*(d-c)/(b-a)+c;}
inline long random(long n){return n>0?rand()%n:0;}
inline long random(long a,long b){return b<=a?a:a+random(b-a);}
inline void randomSeed(unsigned long n){if(n)srand(n);}
inline bool isDigit(int c){return isdigit(c);}
inline bool isAlpha(int c){return isalpha(c);}
inline bool isAlphaNumeric(int c){return isalnum(c);}
inline bool isSpace(int c){return isspace(c);}
inline bool isWhitespace(int c){return c==' '||c=='\t';}
inline bool isPrintable(int c){return isprint(c);}
inline char* dtostrf(double v,signed char width,byte prec,char* out){sprintf(out,"%*.*f",(int)width,(int)prec,v);return out;}
static std::string pl_int(int64_t v,int base=10,bool uns=false){
 if(base<2||base>36)base=10;
 bool neg=v<0&&base==10&&!uns;
 uint64_t n=neg?(uint64_t)(-(v+1))+1:(v<0&&base!=10?(uint32_t)v:(uint64_t)v);
 char buf[68];int i=67;buf[i]=0;do{buf[--i]="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"[n%base];n/=base;}while(n);
 if(neg)buf[--i]='-';return std::string(buf+i);
}
inline char* itoa(int v,char* p,int b){return strcpy(p,pl_int(v,b).c_str());}
inline char* ltoa(long v,char* p,int b){return strcpy(p,pl_int(v,b).c_str());}
inline char* ultoa(unsigned long v,char* p,int b){return strcpy(p,pl_int(v,b).c_str());}
static std::string pl_float(double v,int places=2){char buf[96];snprintf(buf,sizeof(buf),"%.*f",constrain(places,0,15),v);return buf;}
class String:public std::string{
public:
 using std::string::operator=;
 String():std::string(){}
 String(const char* x):std::string(x?x:""){}
 String(const char* x,size_t len):std::string(x,len){}
 String(const std::string& x):std::string(x){}
 String(char c):std::string(1,c){}
 template<typename T,typename = std::enable_if_t<std::is_integral_v<T>>> String(T v,int base=10):std::string(pl_int(v,base,std::is_unsigned_v<T>)){}
 String(double v,int places=2):std::string(pl_float(v,places)){}
 char charAt(unsigned i) const{return i<size()?(*this)[i]:0;}
 void setCharAt(unsigned i,char c){if(i<size())(*this)[i]=c;}
 long toInt()const{return strtol(c_str(),nullptr,10);}
 float toFloat()const{return strtof(c_str(),nullptr);}
 double toDouble()const{return strtod(c_str(),nullptr);}
 String substring(unsigned start,unsigned end=0xFFFFFFFFu)const{if(start>end)std::swap(start,end);return start<size()?String(substr(start,end-start)):String();}
 int indexOf(const String& s,unsigned start=0)const{return (int)find(s,start);}
 int indexOf(char c,unsigned start=0)const{return (int)find(c,start);}
 int lastIndexOf(const String& s)const{return (int)rfind(s);}
 bool startsWith(const String& s,unsigned start=0)const{return start<=size()&&!compare(start,s.size(),s);}
 bool endsWith(const String& s)const{return size()>=s.size()&&!compare(size()-s.size(),s.size(),s);}
 bool equals(const String& s)const{return compare(s)==0;}
 bool equalsIgnoreCase(String s)const{String x(*this);x.toLowerCase();s.toLowerCase();return x.equals(s);}
 void trim(){size_t x=find_first_not_of(" \n\t\r");if(x==npos){clear();return;}erase(0,x);erase(find_last_not_of(" \n\t\r")+1);}
 void toLowerCase(){for(char& c:*this)c=tolower((unsigned char)c);}
 void toUpperCase(){for(char& c:*this)c=toupper((unsigned char)c);}
 void remove(unsigned idx,unsigned len=0xffffffffu){if(idx<size())erase(idx,len);}
 void replace(const String& a,const String& b){if(a.empty())return;size_t i=0;while((i=find(a,i))!=npos){std::string::replace(i,a.size(),b);i+=b.size();}}
 void replace(char a,char b){std::replace(begin(),end(),a,b);}
 void toCharArray(char *buf,unsigned len,unsigned start=0)const{if(len){auto n=start<size()?copy(buf,len-1,start):0;buf[n]=0;}}
 template<class T> bool concat(T v){append(String(v));return true;}
 String& operator+=(const String& x){append(x);return *this;}
 String& operator+=(const char* x){append(x);return *this;}
 String& operator+=(char c){push_back(c);return *this;}
 template<class T,std::enable_if_t<std::is_arithmetic_v<T>,int> =0>String& operator+=(T x){append(String(x));return *this;}
 friend String operator+(const String&a,const String&b){String s(a);s+=b;return s;}
 friend String operator+(const String&a,const char*b){String s(a);s+=b;return s;}
 friend String operator+(const char*a,const String&b){String s(a);s+=b;return s;}
 template<class T,std::enable_if_t<std::is_arithmetic_v<T>,int> =0>friend String operator+(const String&a,T b){String s(a);s+=b;return s;}
};
class Print{
public:
 virtual size_t write(uint8_t)=0;
 virtual size_t write(const uint8_t* buf,size_t n){for(size_t i=0;i<n;i++)write(buf[i]);return n;}
 size_t write(const char* s){return s?write((const byte*)s,strlen(s)):0;}
 size_t print(const char* s){return write(s);}
 size_t print(const std::string& s){return write((const byte*)s.c_str(),s.size());}
 size_t print(char c){return write((byte)c);}
 template<typename T,std::enable_if_t<std::is_integral_v<T>,int> =0>size_t print(T v,int base=DEC){return base==0?write((byte)v):print(pl_int(v,base,std::is_unsigned_v<T>));}
 size_t print(double v,int places=2){return print(pl_float(v,places));}
 size_t println(){return print("\r\n");}
 template<typename T>size_t println(const T& v){return print(v)+println();}
 template<typename T>size_t println(const T& v,int fmt){return print(v,fmt)+println();}
 size_t printf(const char* fmt,...){char b[1536];va_list ap;va_start(ap,fmt);vsnprintf(b,sizeof b,fmt,ap);va_end(ap);return print(b);}
};
static bool __pl_irqOn=true;
static void (*__pl_irq[100])()={};
static uint8_t __pl_edges[100]={},__pl_prev[100]={};
static void (*__pl_render)()=nullptr;
inline void __pl_flush(){if(__pl_render)__pl_render();}
static void __pl_poll(){
 __pl_flush();
 if(!__pl_irqOn)return;
 __pl_irqOn=false;
 for(int i=0;i<100;i++)if(__pl_irq[i]){
 int v=pl_read(0,i,0);if(v!=__pl_prev[i]){__pl_prev[i]=v;if(__pl_edges[i]==CHANGE||__pl_edges[i]==(v?RISING:FALLING))__pl_irq[i]();}
 }
 __pl_irqOn=true;
}
static uint32_t __pl_count=0;
inline void __pl_checkpoint(){if((++__pl_count&4095)==0){pl_sleep(0);__pl_poll();}}
inline unsigned long millis(){__pl_checkpoint();return (uint32_t)(uint64_t)pl_now();}
inline unsigned long micros(){__pl_checkpoint();return (uint32_t)(uint64_t)(pl_now()*1000);}
inline void delay(unsigned long ms){__pl_flush();pl_sleep(ms);__pl_poll();}
inline void delayMicroseconds(unsigned long us){if(us>=1000)pl_sleep(us/1000.0);else{pl_send(10,0,us,0);__pl_checkpoint();}}
inline void yield(){delay(0);}
inline void interrupts(){__pl_irqOn=true;}
inline void noInterrupts(){__pl_irqOn=false;}
inline int digitalPinToInterrupt(int p){return p;}
inline void attachInterrupt(int p,void(*fn)(),int edge){if(p>=0&&p<100){__pl_prev[p]=pl_read(0,p,0);__pl_irq[p]=fn;__pl_edges[p]=edge;}}
inline void detachInterrupt(int p){if(p>=0&&p<100)__pl_irq[p]=nullptr;}
inline void pinMode(int p,int m){pl_send(0,p,m,0);}
inline void digitalWrite(int p,int v){pl_send(1,p,v!=0,0);__pl_checkpoint();}
inline int digitalRead(int p){__pl_checkpoint();return pl_read(0,p,0);}
static int __pl_adc=PL_ADC, __pl_pwm=255;
inline int analogRead(int p){__pl_checkpoint();return (int)round(pl_read(1,p,0)*__pl_adc);}
inline int analogReadMilliVolts(int p){return (int)round(pl_read(1,p,0)*PL_VCC*1000);}
inline void analogReadResolution(int bits){__pl_adc=(1<<constrain(bits,1,16))-1;}
inline void analogSetAttenuation(int){}
inline void analogReference(int){}
inline void analogWriteResolution(int bits){__pl_pwm=(1<<constrain(bits,1,16))-1;}
inline void analogWriteResolution(int pin,int bits){analogWriteResolution(bits);}
inline void analogWriteRange(int n){__pl_pwm=max(n,1);}
inline void analogWriteFreq(int){}
inline void analogWriteFrequency(int,int){}
inline void analogWrite(int p,int v){pl_send(2,p,constrain(v,0,__pl_pwm)/(double)__pl_pwm,0);__pl_checkpoint();}
inline void dacWrite(int p,int v){analogWrite(p,v);}
inline int touchRead(int p){return analogRead(p);}
inline void tone(int pin,unsigned int frequency,unsigned long duration=0){pl_send(3,pin,frequency,duration);}
inline void noTone(int pin){pl_send(3,pin,0,0);}
inline unsigned long pulseIn(int p,int state,unsigned long timeout=1000000){__pl_checkpoint();double val=pl_read(2,p,state);if(val<=0||val>timeout){delayMicroseconds(timeout);return 0;}delayMicroseconds((uint32_t)val);return round(val);}
inline unsigned long pulseInLong(int p,int state,unsigned long timeout=1000000){return pulseIn(p,state,timeout);}
inline void shiftOut(int data,int clk,int order,byte n){for(byte i=0;i<8;i++){digitalWrite(data,bitRead(n,order==LSBFIRST?i:7-i));digitalWrite(clk,HIGH);digitalWrite(clk,LOW);}}
inline byte shiftIn(int data,int clk,int order){byte v=0;for(byte i=0;i<8;i++){digitalWrite(clk,HIGH);bitWrite(v,order==LSBFIRST?i:7-i,digitalRead(data));digitalWrite(clk,LOW);}return v;}
static int __pl_ledPin[32]={},__pl_pwmBits[128]={};
inline bool ledcAttach(int pin,int freq,int bits){if(pin<0||pin>=128)return false;__pl_pwmBits[pin]=constrain(bits,1,16);return true;}
inline bool ledcAttachChannel(int pin,int freq,int bits,int ch){if(ch<0||ch>=32)return false;__pl_ledPin[ch]=pin;return ledcAttach(pin,freq,bits);}
inline double ledcSetup(int ch,double freq,int bits){ledcAttach(ch,freq,bits);return freq;}
inline void ledcAttachPin(int pin,int ch){if(ch>=0&&ch<32)__pl_ledPin[ch]=pin+256;}
inline bool ledcWrite(int p,int v){if(p<0||p>=128)return false;int actual=p<32&&__pl_ledPin[p]>=256?__pl_ledPin[p]-256:p;int range=(1<<(__pl_pwmBits[p]?__pl_pwmBits[p]:8))-1;pl_send(2,actual,constrain(v,0,range)/(double)range,0);return true;}
inline bool ledcWriteChannel(int ch,int v){return ch>=0&&ch<32&&ledcWrite(__pl_ledPin[ch]&255,v);}
inline int ledcWriteTone(int p,unsigned f){tone(p,f);return f;}
inline void ledcDetach(int pin){analogWrite(pin,0);}
inline void ledcDetachPin(int pin){ledcDetach(pin);}
inline void rgbLedWrite(int pin,byte r,byte g,byte b){pl_send(8,pin,(r<<16)|(g<<8)|b,0);}
inline void neopixelWrite(int pin,byte r,byte g,byte b){rgbLedWrite(pin,r,g,b);}
class HardwareSerial:public Print{
protected:
 int port,tx=-1;unsigned long timeout=1000;
public:
 using Print::write;
 HardwareSerial(int id=0):port(id?100+id:0){}
 void begin(unsigned long rate,int mode=SERIAL_8N1,int rx=-1,int t=-1){if(rx>=0){port=rx+1;tx=t;}pl_send(5,port,rate,tx);}
 void end(){}
 operator bool()const{return true;}
 void setTimeout(unsigned long ms){timeout=ms;}
 size_t write(uint8_t c)override{pl_text(port,(const char*)&c,1);__pl_checkpoint();return 1;}
 size_t write(const uint8_t* d,size_t l)override{pl_text(port,(const char*)d,l);__pl_checkpoint();return l;}
 int available(){__pl_checkpoint();return pl_serial(port,0);}
 int availableForWrite(){return 128;}
 int read(){__pl_checkpoint();return pl_serial(port,1);}
 int peek(){__pl_checkpoint();return pl_serial(port,2);}
 void flush(){}
 String readStringUntil(char stop){String s;unsigned long start=millis();while(millis()-start<timeout){if(available()){char c=read();if(c==stop)break;s+=c;start=millis();}else delay(2);}return s;}
 String readString(){return readStringUntil(0);}
 long parseInt(){while(available()&&peek()!='-'&&!isdigit(peek()))read();String s;while(available()&&(isdigit(peek())||peek()=='-'))s+=(char)read();return s.toInt();}
 float parseFloat(){while(available()&&peek()!='-'&&!isdigit(peek())&&peek()!='.')read();String s;while(available()&&(isdigit(peek())||peek()=='-'||peek()=='.'))s+=(char)read();return s.toFloat();}
 size_t readBytes(char *data,size_t len){size_t i=0;while(i<len&&available())data[i++]=read();return i;}
};
class SoftwareSerial:public HardwareSerial{
public:
 SoftwareSerial(int rx,int t){port=rx+1;tx=t;}
 bool listen(){return true;}
};
inline HardwareSerial Serial(0),Serial1(1),Serial2(2);
class TwoWire:public Print{
 int addr=0,reg=0,left=0,pos=0,offset=0;
public:
 using Print::write;
 bool begin(int sda=SDA,int scl=SCL,uint32_t frequency=100000){pl_send(11,sda,scl,frequency);return true;}
 bool end(){return true;}
 bool setClock(uint32_t hz){return true;}
 void beginTransmission(int a){addr=a;pos=0;}
 int endTransmission(bool stop=true){return pl_read(3,addr,-1)?0:2;}
 size_t write(uint8_t x)override{if(pos++==0)reg=x;return 1;}
 int requestFrom(int a,int count,bool stop=true){addr=a;offset=0;left=pl_read(3,addr,-1)?count:0;return left;}
 int available(){return left;}
 int read(){if(left<=0)return -1;left--;return (int)pl_read(14,addr,reg|((offset++&255)<<8));}
};
inline TwoWire Wire,Wire1;
class SPIClass{
public:
 SPIClass(int bus=0){}
 void begin(int sck=SCK,int miso=MISO,int mosi=MOSI,int ss=-1){}
 void end(){}
 byte transfer(byte x){return 0;}
};
inline SPIClass SPI;
class EEPROMClass{
 byte bytes[4096]={};
public:
 bool begin(int size){return size>0&&size<=4096;}
 int length(){return 4096;}
 void write(unsigned i,byte v){if(i<4096)bytes[i]=v;}
 void update(unsigned i,byte v){write(i,v);}
 byte read(unsigned i){return i<4096?bytes[i]:0;}
 template<class T>T& get(unsigned i,T& val){if(i<=4096-sizeof(T))memcpy(&val,bytes+i,sizeof(T));return val;}
 template<class T>const T& put(unsigned i,const T& val){if(i<=4096-sizeof(T))memcpy(bytes+i,&val,sizeof(T));return val;}
 bool commit(){return true;}
 void end(){}
};
inline EEPROMClass EEPROM;
#include "Sensors.h"
#include "Actuators.h"
#include "Screens.h"
