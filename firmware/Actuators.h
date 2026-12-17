#pragma once
class Servo{
 int p=-1,lo=544,hi=2400,angle=90;
public:
 byte attach(int pin,int low=544,int high=2400){p=pin;lo=low;hi=high;pinMode(p,OUTPUT);write(angle);return 1;}
 void setPeriodHertz(int f){}
 void detach(){p=-1;}
 bool attached(){return p>=0;}
 void write(int a){if(a>=500)a=map(a,lo,hi,0,180);angle=constrain(a,0,180);if(p>=0)pl_send(4,p,angle,0);}
 void writeMicroseconds(int us){write(map(us,lo,hi,0,180));}
 int read(){return angle;}
 int readMicroseconds(){return map(angle,0,180,lo,hi);}
};
class Stepper{
 int steps,pin,rpm=15;
public:
 Stepper(int stepsPerRev,int p,int b,int c=-1,int d=-1,int e=-1):steps(stepsPerRev),pin(p){}
 void setSpeed(long r){rpm=constrain(r,1,10000);}
 void step(int n){if(steps){pl_send(6,pin,n*360.0/steps,0);pl_sleep(fabs(n*60000.0/(rpm*steps)));}}
 int version(){return 5;}
};
constexpr int NEO_RGB=0,NEO_GRB=1,NEO_BRG=2,NEO_RGBW=3,NEO_GRBW=4,NEO_KHZ800=256,NEO_KHZ400=512;
static uint32_t pl_hue(int h,int s,int v){
 int n=(h&65535)*6,k=n>>16,f=(n&65535)>>8;
 int u=v*(255-s)/255,a=v*(255-s*f/255)/255,b=v*(255-s*(255-f)/255)/255;
 int rgb[6][3]={{v,b,u},{a,v,u},{u,v,b},{u,a,v},{b,u,v},{v,u,a}};
 return (rgb[k][0]<<16)|(rgb[k][1]<<8)|rgb[k][2];
}
class Adafruit_NeoPixel{
 std::vector<uint32_t> pixels;
 int pin,bright=255;
public:
 Adafruit_NeoPixel(int n=0,int p=-1,int type=0):pixels(constrain(n,0,4096)),pin(p){}
 bool begin(){return true;}
 void setPin(int p){pin=p;}
 void updateLength(int size){pixels.resize(constrain(size,0,4096));}
 void setBrightness(byte n){bright=n;}
 byte getBrightness(){return bright;}
 uint16_t numPixels()const{return pixels.size();}
 static uint32_t Color(byte r,byte g,byte b,byte w=0){return (uint32_t(w)<<24)|(r<<16)|(g<<8)|b;}
 static uint32_t ColorHSV(uint16_t hue,byte s=255,byte v=255){return pl_hue(hue,s,v);}
 static uint32_t gamma32(uint32_t color){return color;}
 static byte gamma8(byte v){return (v*v)/255;}
 void setPixelColor(uint16_t i,uint32_t c){if(i<pixels.size())pixels[i]=c;}
 void setPixelColor(uint16_t i,byte r,byte g,byte b,byte w=0){setPixelColor(i,Color(r,g,b,w));}
 uint32_t getPixelColor(uint16_t i)const{return i<pixels.size()?pixels[i]:0;}
 void fill(uint32_t c,uint16_t first=0,uint16_t count=0){for(size_t i=first;i<pixels.size()&&(!count||i<first+count);i++)pixels[i]=c;}
 void clear(){fill(0);}
 void rainbow(uint16_t start=0,int reps=1,byte s=255,byte v=255,bool gamma=true){for(unsigned i=0;i<pixels.size();i++)pixels[i]=ColorHSV(start+i*65536*reps/pixels.size(),s,v);}
 void show(){pl_display(0,pin,pixels.data(),pixels.size(),bright,0);__pl_checkpoint();}
};
struct CHSV{byte h,s,v;CHSV(byte a=0,byte b=255,byte c=255):h(a),s(b),v(c){}};
struct CRGB{
 byte r,g,b;
 enum HTMLColorCode{Black=0,White=0xffffff,Red=0xff0000,Green=0x008000,Lime=0x00ff00,Blue=0x0000ff,Yellow=0xffff00,Cyan=0x00ffff,Orange=0xffa500,Magenta=0xff00ff,Purple=0x800080,Pink=0xffc0cb};
 CRGB():r(0),g(0),b(0){}
 CRGB(uint32_t c):r(c>>16),g(c>>8),b(c){}
 CRGB(byte r,byte g,byte b):r(r),g(g),b(b){}
 CRGB(CHSV hsv):CRGB(pl_hue(hsv.h<<8,hsv.s,hsv.v)){}
 void setRGB(byte red,byte green,byte blue){r=red;g=green;b=blue;}
};
enum{WS2812B,WS2812,NEOPIXEL,WS2811,SK6812,GRB,RGB,BRG,TypicalLEDStrip};
inline void fill_solid(CRGB* leds,int n,CRGB c){for(int i=0;i<n;i++)leds[i]=c;}
inline void fill_rainbow(CRGB* leds,int n,byte h,byte delta=5){for(int i=0;i<n;i++)leds[i]=CHSV(h+i*delta,255,255);}
class PLFastLED{
 CRGB* data=nullptr;int count=0,pin=-1;byte bright=255;
public:
 template<int chip,int p,int order=GRB>PLFastLED& addLeds(CRGB* ptr,int n){pin=p;data=ptr;count=n;return *this;}
 PLFastLED& setCorrection(int){return *this;}
 void setBrightness(byte n){bright=n;}
 void clear(bool showNow=false){fill_solid(data,count,CRGB::Black);if(showNow)show();}
 void show(){Adafruit_NeoPixel strip(count,pin);strip.setBrightness(bright);for(int i=0;i<count;i++)strip.setPixelColor(i,data[i].r,data[i].g,data[i].b);strip.show();}
 void delay(int ms){show();::delay(ms);}
};
inline PLFastLED FastLED;
constexpr byte SEG_A=1,SEG_B=2,SEG_C=4,SEG_D=8,SEG_E=16,SEG_F=32,SEG_G=64;
class TM1637Display{
 int pin,bright=7;byte data[4]={};
public:
 TM1637Display(int clk,int dio,int delay=100):pin(clk){}
 void setBrightness(byte b,bool on=true){bright=on?b&7:-1;show();}
 byte encodeDigit(byte n){static const byte mask[]={63,6,91,79,102,109,125,7,127,111,119,124,57,94,121,113};return mask[n&15];}
 void show(){pl_display(1,pin,data,4,bright,0);}
 void setSegments(const byte* buf,byte len=4,byte pos=0){for(int i=0;i<len&&i+pos<4;i++)data[i+pos]=buf[i];show();}
 void showNumberDecEx(int n,byte dots=0,bool zeros=false,byte len=4,byte pos=0){bool neg=n<0;unsigned v=abs(n);for(int i=(int)len-1;i>=0;i--){if(i+pos>=4)continue;byte x;if(v||i==len-1||zeros){x=encodeDigit(v%10);v/=10;}else if(neg){x=64;neg=false;}else x=0;data[i+pos]=x|((dots&(0x80>>i))?128:0);}show();}
 void showNumberDec(int n,bool zeros=false,byte len=4,byte pos=0){showNumberDecEx(n,0,zeros,len,pos);}
 void clear(){memset(data,0,4);show();}
};
class LedControl{
 int pin,bright=8;byte data[8]={};bool off=false;
 void show(){pl_display(2,pin,data,8,off?-1:bright,0);}
public:
 LedControl(int din,int clk,int cs,int n=1):pin(din){}
 void shutdown(int a,bool state){off=state;show();}
 void setIntensity(int a,int v){bright=constrain(v,0,15);show();}
 void clearDisplay(int a){memset(data,0,8);show();}
 void setRow(int a,int y,byte v){if(y>=0&&y<8)data[y]=v;show();}
 void setColumn(int a,int x,byte v){if(x>=0&&x<8)for(int y=0;y<8;y++)bitWrite(data[y],7-x,bitRead(v,7-y));show();}
 void setLed(int a,int y,int x,bool on){if(y>=0&&y<8&&x>=0&&x<8)bitWrite(data[y],7-x,on);show();}
 int getDeviceCount(){return 1;}
};
