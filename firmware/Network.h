#pragma once
#include <functional>
#include <map>
constexpr int WL_IDLE_STATUS=0,WL_NO_SSID_AVAIL=1,WL_SCAN_COMPLETED=2,WL_CONNECTED=3,WL_CONNECT_FAILED=4,WL_CONNECTION_LOST=5,WL_DISCONNECTED=6;
constexpr int WIFI_OFF=0,WIFI_STA=1,WIFI_AP=2,WIFI_AP_STA=3,HTTP_ANY=0,HTTP_GET=1,HTTP_POST=2,HTTP_PUT=3,HTTP_DELETE=4;
class IPAddress:public String{
public:
 IPAddress(byte a=0,byte b=0,byte c=0,byte d=0):String(String(a)+"."+String(b)+"."+String(c)+"."+String(d)){}
 String toString()const{return *this;}
};
class PLWiFi{
 bool active=false,ap=false;unsigned long since=0;
 String ssid;
public:
 bool mode(int m){if(m==WIFI_OFF)disconnect();return true;}
 int begin(const char* network="",const char* pass=nullptr){ssid=network;active=true;ap=false;since=millis();pl_send(12,0,1,0);return WL_IDLE_STATUS;}
 int begin(const String& network,const String& pass){return begin(network.c_str(),pass.c_str());}
 bool softAP(const char* network,const char* pass=nullptr){active=ap=true;ssid=network;pl_send(12,0,2,0);return true;}
 int status(){if(!active)return WL_DISCONNECTED;if(ap||millis()-since>=650){pl_send(12,0,2,0);return WL_CONNECTED;}return WL_IDLE_STATUS;}
 bool isConnected(){return status()==WL_CONNECTED;}
 bool disconnect(bool off=false,bool erase=false){active=ap=false;pl_send(12,0,0,0);return true;}
 IPAddress localIP(){return active?IPAddress(192,168,4,2):IPAddress();}
 IPAddress softAPIP(){return IPAddress(192,168,4,1);}
 int RSSI(){return active?-54:0;}
 String SSID(){return ssid;}
 String macAddress(){return "02:00:00:50:4C:01";}
 void setAutoReconnect(bool){}
};
inline PLWiFi WiFi;
class WebServer{
 using Fn=std::function<void()>;
 struct Route{String name;int method;Fn handler;};
 std::vector<Route> routes;
 Fn fallback;
 String path="/";int reqMethod=HTTP_GET,port;
 bool running=false;
 std::vector<std::pair<String,String>> argsList;
public:
 WebServer(int p=80):port(p){}
 void begin(int p=0){if(p)port=p;running=true;pl_send(12,port,3,0);}
 void stop(){running=false;}
 void on(const String& uri,Fn handler){on(uri,HTTP_ANY,handler);}
 void on(const String& uri,int mode,Fn handler){routes.push_back({uri,mode,handler});}
 void onNotFound(Fn handler){fallback=handler;}
 String uri(){return path;}
 int method(){return reqMethod;}
 int args(){return argsList.size();}
 String arg(int n){return n>=0&&n<args()?argsList[n].second:String();}
 String argName(int n){return n>=0&&n<args()?argsList[n].first:String();}
 String arg(String name){for(auto& it:argsList)if(it.first==name)return it.second;return String();}
 bool hasArg(String name){for(auto& it:argsList)if(it.first==name)return true;return false;}
 void send(int code,const char* type="text/plain",const String& msg=String()){
  String result=String(code)+" "+type+"\n"+msg;
  pl_text(8192,result.c_str(),result.size());
 }
 void send_P(int code,const char* type,const char* data){send(code,type,String(data));}
 void send_P(int code,const char* type,const char* data,size_t len){send(code,type,String(std::string(data,len).c_str()));}
 void sendHeader(const String&,const String&,bool=false){}
 void handleClient(){
  __pl_checkpoint();if(!running||!pl_serial(8192,0))return;
  String req;
  while(pl_serial(8192,0)&&req.length()<4096){int x=pl_serial(8192,1);if(x<=0||x=='\n')break;req+=(char)x;}
  reqMethod=req.startsWith("POST ")?HTTP_POST:HTTP_GET;
  int sep=req.indexOf(' ');if(sep>=0)req.remove(0,sep+1);
  int q=req.indexOf('?');path=q<0?req:req.substring(0,q);argsList.clear();
  if(q>=0){
   String tail=req.substring(q+1);
   while(tail.size()){int e=tail.indexOf('&');String pair=e<0?tail:tail.substring(0,e);int k=pair.indexOf('=');if(k>=0)argsList.push_back({pair.substring(0,k),pair.substring(k+1)});if(e<0)break;tail.remove(0,e+1);}
  }
  for(auto& r:routes)if(r.name==path&&(r.method==HTTP_ANY||r.method==reqMethod)){r.handler();return;}
  if(fallback)fallback();else send(404,"text/plain","Not found");
 }
};
using ESP8266WebServer=WebServer;
class Preferences{
 std::map<std::string,std::string> mem;
 String prefix;
public:
 bool begin(const char* name,bool ro=false){prefix=String(name)+"/";return true;}
 void end(){}
 size_t putString(const char* key,const String& value){mem[prefix+key]=value;return value.size();}
 String getString(const char* key,const String& def=String()){auto it=mem.find(prefix+key);return it==mem.end()?def:String(it->second);}
 size_t putInt(const char* key,int value){putString(key,String(value));return 4;}
 int getInt(const char* key,int def=0){return getString(key,String(def)).toInt();}
 size_t putBool(const char* key,bool value){return putInt(key,value);}
 bool getBool(const char* key,bool def=false){return getInt(key,def)!=0;}
 size_t putFloat(const char* key,float value){putString(key,String(value,6));return 4;}
 float getFloat(const char* key,float def=0){return getString(key,String(def,6)).toFloat();}
 void clear(){mem.clear();}
};
