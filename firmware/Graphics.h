#pragma once
constexpr int INITR_GREENTAB=0,INITR_REDTAB=1,INITR_BLACKTAB=2,INITR_144GREENTAB=3,INITR_MINI160x80=4,INITR_MINI160x80_PLUGIN=5;
constexpr uint16_t ST77XX_BLACK=0x0000,ST77XX_WHITE=0xffff,ST77XX_RED=0xf800,ST77XX_GREEN=0x07e0,ST77XX_BLUE=0x001f,ST77XX_CYAN=0x07ff,ST77XX_MAGENTA=0xf81f,ST77XX_YELLOW=0xffe0,ST77XX_ORANGE=0xfc00;
constexpr uint16_t ST7735_BLACK=0,ST7735_WHITE=0xffff,ST7735_RED=0xf800,ST7735_GREEN=0x07e0,ST7735_BLUE=0x001f,ST7735_CYAN=0x07ff,ST7735_MAGENTA=0xf81f,ST7735_YELLOW=0xffe0;
constexpr uint16_t ILI9341_BLACK=0,ILI9341_WHITE=0xffff,ILI9341_RED=0xf800,ILI9341_GREEN=0x07e0,ILI9341_BLUE=0x001f,ILI9341_CYAN=0x07ff,ILI9341_MAGENTA=0xf81f,ILI9341_YELLOW=0xffe0,ILI9341_ORANGE=0xfd20,ILI9341_NAVY=0x000f,ILI9341_DARKGREEN=0x03e0,ILI9341_DARKCYAN=0x03ef,ILI9341_MAROON=0x7800,ILI9341_PURPLE=0x780f,ILI9341_OLIVE=0x7be0,ILI9341_LIGHTGREY=0xc618,ILI9341_DARKGREY=0x7bef,ILI9341_GREENYELLOW=0xafe5,ILI9341_PINK=0xfc18;
constexpr int ILI9341_TFTWIDTH=240,ILI9341_TFTHEIGHT=320;
class PLTft:public Adafruit_SSD1306{
 inline static PLTft* slots[12]={};
 static void publish(){
  for(auto p:slots)if(p&&p->dirty&&p->frame.size()){
   pl_display(5,p->cs,p->frame.data(),p->frame.size()*2,p->w,p->h);
   p->dirty=false;
  }
 }
 int initialW=128,initialH=160,cs,rot=0;
 bool dirty=false;
 std::vector<uint16_t> frame;
protected:
 void dimensions(int width,int height){
  initialW=constrain(width,1,320);initialH=constrain(height,1,320);
  frame.assign(initialW*initialH,0);setRotation(0);dirty=true;
 }
public:
 PLTft(int select,int dc,int reset=-1):Adafruit_SSD1306(128,64),cs(select){
  for(auto &p:slots)if(!p){p=this;break;}
  __pl_render=publish;fg=0xffff;
 }
 PLTft(int select,int dc,int mosi,int sck,int rst,int miso=-1):PLTft(select,dc,rst){}
 PLTft(SPIClass*,int select,int dc,int reset=-1):PLTft(select,dc,reset){}
 ~PLTft(){publish();for(auto& p:slots)if(p==this)p=nullptr;}
 void setRotation(int r){rot=r&3;w=(rot&1)?initialH:initialW;h=(rot&1)?initialW:initialH;dirty=true;}
 uint8_t getRotation(){return rot;}
 void setSPISpeed(uint32_t){}
 static uint16_t color565(uint8_t r,uint8_t g,uint8_t b){return ((r&248)<<8)|((g&252)<<3)|(b>>3);}
 void drawPixel(int x,int y,int color)override{
  if(x<0||x>=w||y<0||y>=h||frame.empty())return;
  frame[y*w+x]=color;dirty=true;
 }
 bool getPixel(int x,int y)override{return readPixel(x,y)!=0;}
 uint16_t readPixel(int x,int y){return x>=0&&x<w&&y>=0&&y<h&&frame.size()?frame[y*w+x]:0;}
 void startWrite(){}
 void endWrite(){publish();}
 void writePixel(int x,int y,uint16_t c){drawPixel(x,y,c);}
 void writeFillRect(int x,int y,int a,int b,uint16_t c){fillRect(x,y,a,b,c);}
 void writeFastHLine(int x,int y,int n,uint16_t c){drawFastHLine(x,y,n,c);}
 void writeFastVLine(int x,int y,int n,uint16_t c){drawFastVLine(x,y,n,c);}
 void invertDisplay(bool yes){if(invert!=yes){invert=yes;for(auto& c:frame)c=~c;dirty=true;}}
 void drawRGBBitmap(int x,int y,const uint16_t* data,int a,int b){
  for(int j=0;j<min(320,b);j++)for(int i=0;i<min(320,a);i++)drawPixel(x+i,y+j,data[j*a+i]);
 }
};
class Adafruit_ST7735: public PLTft{
public:
 using PLTft::PLTft;
 void initR(int tab=INITR_GREENTAB){dimensions(tab==INITR_MINI160x80||tab==INITR_MINI160x80_PLUGIN?80:128,tab==INITR_144GREENTAB?128:160);}
 void initB(){dimensions(128,160);}
};
class Adafruit_ST7789: public PLTft{
public:
 using PLTft::PLTft;
 void init(int width,int height,int mode=0){dimensions(width,height);}
};
class Adafruit_ILI9341: public PLTft{
public:
 using PLTft::PLTft;
 void begin(uint32_t hz=0){dimensions(240,320);}
};
