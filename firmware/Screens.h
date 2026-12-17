#pragma once
class LiquidCrystal_I2C: public Print{
 int addr,cols,rows,px=0,py=0;
 bool light=true,visible=true;
 char buf[80]={};
 void show(){pl_display(3,addr,buf,cols*rows,light?cols:-cols,visible?rows:0);__pl_checkpoint();}
public:
 using Print::write;
 LiquidCrystal_I2C(int a,int c=16,int r=2):addr(a),cols(constrain(c,1,20)),rows(constrain(r,1,4)){memset(buf,' ',80);}
 void init(){clear();}
 void begin(int c=0,int r=0,int mode=0){if(c>0)cols=constrain(c,1,20);if(r>0)rows=constrain(r,1,4);clear();}
 void setCursor(int x,int y){px=constrain(x,0,cols-1);py=constrain(y,0,rows-1);}
 void home(){px=py=0;}
 void clear(){memset(buf,' ',80);home();show();}
 void backlight(){light=true;show();}
 void noBacklight(){light=false;show();}
 void setBacklight(int n){light=n;show();}
 void display(){visible=true;show();}
 void noDisplay(){visible=false;show();}
 size_t write(uint8_t c)override{if(c=='\r')px=0;else if(c=='\n'){px=0;py=(py+1)%rows;}else if(px<cols){buf[py*cols+px++]=c;}show();return 1;}
 void scrollDisplayLeft(){for(int r=0;r<rows;r++){memmove(buf+cols*r,buf+cols*r+1,cols-1);buf[cols*r+cols-1]=' ';}show();}
 void scrollDisplayRight(){for(int r=0;r<rows;r++){memmove(buf+cols*r+1,buf+cols*r,cols-1);buf[cols*r]=' ';}show();}
};
constexpr int SSD1306_WHITE=1,SSD1306_BLACK=0,SSD1306_INVERSE=2,WHITE=1,BLACK=0,INVERSE=2,SSD1306_SWITCHCAPVCC=2,SSD1306_EXTERNALVCC=1;
static const byte pl_font[][7]={
 {14,17,19,21,25,17,14},{4,12,4,4,4,4,14},{14,17,1,2,4,8,31},{30,1,1,14,1,1,30},{2,6,10,18,31,2,2},
 {31,16,16,30,1,1,30},{14,16,16,30,17,17,14},{31,1,2,4,8,8,8},{14,17,17,14,17,17,14},{14,17,17,15,1,1,14},
 {14,17,17,31,17,17,17},{30,17,17,30,17,17,30},{15,16,16,16,16,16,15},{30,17,17,17,17,17,30},{31,16,16,30,16,16,31},
 {31,16,16,30,16,16,16},{15,16,16,23,17,17,14},{17,17,17,31,17,17,17},{14,4,4,4,4,4,14},{7,2,2,2,2,18,12},
 {17,18,20,24,20,18,17},{16,16,16,16,16,16,31},{17,27,21,21,17,17,17},{17,25,25,21,19,19,17},{14,17,17,17,17,17,14},
 {30,17,17,30,16,16,16},{14,17,17,17,21,18,13},{30,17,17,30,20,18,17},{15,16,16,14,1,1,30},{31,4,4,4,4,4,4},
 {17,17,17,17,17,17,14},{17,17,17,17,17,10,4},{17,17,17,21,21,21,10},{17,17,10,4,10,17,17},{17,17,10,4,4,4,4},{31,1,2,4,8,16,31},
 {0,0,14,1,15,17,15},{16,16,30,17,17,17,30},{0,0,15,16,16,16,15},{1,1,15,17,17,17,15},{0,0,14,17,31,16,14},
 {6,9,8,28,8,8,8},{0,0,15,17,15,1,14},{16,16,30,17,17,17,17},{4,0,12,4,4,4,14},{2,0,6,2,2,18,12},{16,16,18,20,24,20,18},
 {12,4,4,4,4,4,14},{0,0,26,21,21,21,21},{0,0,30,17,17,17,17},{0,0,14,17,17,17,14},{0,0,30,17,30,16,16},{0,0,15,17,15,1,1},
 {0,0,22,25,16,16,16},{0,0,15,16,14,1,30},{8,8,28,8,8,9,6},{0,0,17,17,17,19,13},{0,0,17,17,17,10,4},{0,0,17,17,21,21,10},
 {0,0,17,10,4,10,17},{0,0,17,17,15,1,14},{0,0,31,2,4,8,31},
 {0,0,0,0,0,0,0},{0,0,0,0,0,6,6},{0,6,6,0,6,6,0},{0,0,0,31,0,0,0},{0,4,4,31,4,4,0},{25,25,2,4,8,19,19},
 {1,1,2,4,8,16,16},{4,4,4,4,4,0,4},{14,17,1,2,4,0,4},{0,0,31,0,31,0,0},{0,0,0,0,0,0,31},{0,0,0,0,6,6,4},
 {14,17,17,14,0,0,0},{2,4,8,8,8,4,2},{8,4,2,2,2,4,8},{0,4,21,14,21,4,0},{2,4,8,16,8,4,2},{8,4,2,1,2,4,8},
 {10,10,31,10,31,10,10},{14,17,21,21,17,17,14}
};
static const char* pl_chars="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .:-+%/!?=_,~()*<>#@";
class Adafruit_SSD1306: public Print{
protected:
 int w,h,addr=0x3c,px=0,py=0,sz=1,fg=1,bg=-1;
 bool wrap=true,invert=false;
 byte buffer[1024]={};
public:
 using Print::write;
 Adafruit_SSD1306(int width=128,int height=64,TwoWire* wire=&Wire,int reset=-1,uint32_t clk=400000,uint32_t endclk=100000):w(constrain(width,1,128)),h(constrain(height,1,64)){}
 Adafruit_SSD1306(int reset):Adafruit_SSD1306(128,64,&Wire,reset){}
 bool begin(int power=2,int address=0x3c,bool reset=true,bool init=true){addr=address?address:0x3c;clearDisplay();return pl_read(3,addr,-1);}
 void clearDisplay(){memset(buffer,0,sizeof buffer);}
 void display(){pl_display(4,addr,buffer,1024,w,invert?-h:h);__pl_checkpoint();}
 void invertDisplay(bool yes){invert=yes;display();}
 int width()const{return w;}
 int height()const{return h;}
 void setCursor(int x,int y){px=x;py=y;}
 int getCursorX()const{return px;}
 int getCursorY()const{return py;}
 void setTextSize(int n){sz=constrain(n,1,12);}
 void setTextWrap(bool enable){wrap=enable;}
 void setTextColor(int color,int back=-1){fg=color;bg=back;}
 byte* getBuffer(){return buffer;}
 virtual void drawPixel(int x,int y,int c){
  if(x<0||x>=w||y<0||y>=h)return;
  byte& v=buffer[(y/8)*w+x];byte mask=1<<(y&7);
  if(c==2)v^=mask;else if(c)v|=mask;else v&=~mask;
 }
 virtual bool getPixel(int x,int y){return x>=0&&x<w&&y>=0&&y<h&&(buffer[(y/8)*w+x]&(1<<(y&7)));}
 void drawFastHLine(int x,int y,int n,int c){for(int i=0;i<min(n,2048);i++)drawPixel(x+i,y,c);}
 void drawFastVLine(int x,int y,int n,int c){for(int i=0;i<min(n,2048);i++)drawPixel(x,y+i,c);}
 void fillRect(int x,int y,int width,int height,int c){for(int i=max(y,0);i<min(y+height,h);i++)drawFastHLine(x,i,width,c);}
 void fillScreen(int c){fillRect(0,0,w,h,c);}
 void drawRect(int x,int y,int width,int height,int c){
  drawFastHLine(x,y,width,c);drawFastHLine(x,y+height-1,width,c);
  drawFastVLine(x,y,height,c);drawFastVLine(x+width-1,y,height,c);
 }
 void drawLine(int x0,int y0,int x1,int y1,int c){
  int dx=abs(x1-x0),sx=x0<x1?1:-1,dy=-abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;
  for(int n=0;n<8192;n++){drawPixel(x0,y0,c);if(x0==x1&&y0==y1)break;int z=e*2;if(z>=dy){e+=dy;x0+=sx;}if(z<=dx){e+=dx;y0+=sy;}}
 }
 void drawCircle(int x,int y,int r,int c){
  if(r<0||r>1024)return;
  int i=r,j=0,e=1-r;
  while(i>=j){drawPixel(x+i,y+j,c);drawPixel(x+j,y+i,c);drawPixel(x-i,y+j,c);drawPixel(x-j,y+i,c);drawPixel(x-i,y-j,c);drawPixel(x-j,y-i,c);drawPixel(x+i,y-j,c);drawPixel(x+j,y-i,c);j++;if(e<0)e+=2*j+1;else{i--;e+=2*(j-i)+1;}}
 }
 void fillCircle(int x,int y,int r,int c){if(r<0||r>1024)return;for(int j=-r;j<=r;j++){int d=(int)sqrt(r*r-j*j);drawFastHLine(x-d,y+j,2*d+1,c);}}
 void drawTriangle(int x,int y,int a,int b,int i,int j,int c){drawLine(x,y,a,b,c);drawLine(a,b,i,j,c);drawLine(i,j,x,y,c);}
 void drawRoundRect(int x,int y,int width,int height,int r,int c){
  r=max(0,min(r,min(width,height)/2));
  if(!r){drawRect(x,y,width,height,c);return;}
  drawFastHLine(x+r,y,width-2*r,c);drawFastHLine(x+r,y+height-1,width-2*r,c);
  drawFastVLine(x,y+r,height-2*r,c);drawFastVLine(x+width-1,y+r,height-2*r,c);
  for(int j=0;j<=min(r,512);j++){
   int u=r-(int)round(sqrt((double)r*r-(double)j*j));
   for(int a:{0,1})for(int b:{0,1}){
    drawPixel(a?x+width-1-u:x+u,b?y+height-1-r+j:y+r-j,c);
    drawPixel(a?x+width-1-r+j:x+r-j,b?y+height-1-u:y+u,c);
   }
  }
 }
 void fillRoundRect(int x,int y,int width,int height,int r,int c){
  r=max(0,min(r,min(width,height)/2));
  for(int yy=max(0,y);yy<min(h,y+height);yy++){
   int d=max(0,max(y+r-yy,yy-(y+height-r-1)));
   int off=d?r-(int)round(sqrt(max(0.,(double)r*r-(double)d*d))):0;
   drawFastHLine(x+off,yy,width-2*off,c);
  }
 }
 void fillTriangle(int x,int y,int a,int b,int i,int j,int c){
  for(int v=max(0,min(y,min(b,j)));v<=min(h-1,max(y,max(b,j)));v++){
   int left=w,right=-1;
   auto edge=[&](int ax,int ay,int bx,int by){
    if(v<min(ay,by)||v>max(ay,by))return;
    if(ay==by){left=min(left,min(ax,bx));right=max(right,max(ax,bx));return;}
    int u=ax+(int)round((double)(v-ay)*(bx-ax)/(by-ay));left=min(u,left);right=max(u,right);
   };
   edge(x,y,a,b);edge(a,b,i,j);edge(i,j,x,y);
   if(right>=left)drawFastHLine(left,v,right-left+1,c);
  }
 }
 void getTextBounds(const char *text,int16_t x,int16_t y,int16_t *x1,int16_t *y1,uint16_t *width,uint16_t *height){
  *x1=x;*y1=y;*width=strlen(text)*6*sz;*height=8*sz;
 }
 void getTextBounds(const String& text,int16_t x,int16_t y,int16_t *x1,int16_t *y1,uint16_t *width,uint16_t *height){getTextBounds(text.c_str(),x,y,x1,y1,width,height);}
 void drawBitmap(int x,int y,const byte* data,int width,int height,int c){for(int j=0;j<min(1024,height);j++)for(int i=0;i<min(1024,width);i++)if(data[j*((width+7)/8)+i/8]&(128>>(i&7)))drawPixel(x+i,y+j,c);}
 void drawChar(int x,int y,byte ch,int color,int back,int size){
  if(ch==0xf8||ch==0xb0)ch='~';const char *q=ch?strchr(pl_chars,ch):nullptr;
  int idx=q?int(q-pl_chars):70;
  if(idx>=int(sizeof(pl_font)/7))idx=70;
  if(back>=0&&back!=color)fillRect(x,y,size*6,size*8,back);
  for(int j=0;j<7;j++)for(int i=0;i<5;i++)if(pl_font[idx][j]&(16>>i))fillRect(x+i*size,y+j*size,size,size,color);
 }
 size_t write(uint8_t c)override{if(c=='\r')return 1;if(c=='\n'){px=0;py+=8*sz;return 1;}if(wrap&&px+6*sz>w){px=0;py+=8*sz;}drawChar(px,py,c,fg,bg,sz);px+=6*sz;return 1;}
};

constexpr int SH110X_BLACK=0,SH110X_WHITE=1,SH110X_INVERSE=2;
class Adafruit_SH1106G: public Adafruit_SSD1306 {
public:
 using Adafruit_SSD1306::Adafruit_SSD1306;
 bool begin(int address=0x3c,bool reset=true){return Adafruit_SSD1306::begin(2,address,reset);}
};

