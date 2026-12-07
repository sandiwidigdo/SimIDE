// SimIDE host firmware twin (P132, BLE-FW-1): a small Arduino-core shim so an .ino sketch can be compiled for the
// host computer and run its real logic (PIN checks, state machine, BLE command handler) next to the BLE dashboard.
// It is NOT an ESP32 emulator: timing is wall-clock, peripherals are modelled through the line protocol in
// simide_host_main.cpp (stdin commands / stdout JSON events).
#pragma once
#include <cstdint>
#include <cstddef>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <cstdarg>
#include <string>
#include <algorithm>

typedef uint8_t byte;
typedef bool boolean;
typedef unsigned int word;
#define HIGH 0x1
#define LOW 0x0
#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define INPUT_PULLDOWN 0x09
#define LED_BUILTIN 2
#define PI 3.1415926535897932384626433832795
#define DEG_TO_RAD 0.017453292519943295769236907684886
#define RAD_TO_DEG 57.295779513082320876798154814105
#define DEC 10
#define HEX 16
#define OCT 8
#define BIN 2
#define IRAM_ATTR
#define PROGMEM
#define PSTR(s) (s)
#define pgm_read_byte(p) (*(const uint8_t*)(p))
#define CHANGE 1
#define FALLING 2
#define RISING 3
#define digitalPinToInterrupt(p) (p)
#define bitRead(v, b) (((v) >> (b)) & 0x01)
#define bitSet(v, b) ((v) |= (1UL << (b)))
#define bitClear(v, b) ((v) &= ~(1UL << (b)))
#define bitWrite(v, b, x) ((x) ? bitSet(v, b) : bitClear(v, b))
#define bit(b) (1UL << (b))
#define lowByte(w) ((uint8_t)((w) & 0xff))
#define highByte(w) ((uint8_t)((w) >> 8))
#define constrain(a, lo, hi) ((a) < (lo) ? (lo) : ((a) > (hi) ? (hi) : (a)))
#define sq(x) ((x) * (x))
#define radians(d) ((d) * DEG_TO_RAD)
#define degrees(r) ((r) * RAD_TO_DEG)
using std::min;
using std::max;
using std::abs;
using std::round;

class __FlashStringHelper;
#define F(s) (reinterpret_cast<const __FlashStringHelper*>(s))

// ---- core (implemented in simide_host_main.cpp) ----
void pinMode(uint8_t pin, uint8_t mode);
void digitalWrite(uint8_t pin, uint8_t val);
int digitalRead(uint8_t pin);
int analogRead(uint8_t pin);
void analogWrite(uint8_t pin, int val);
void analogReadResolution(uint8_t bits);
uint32_t analogReadMilliVolts(uint8_t pin);
unsigned long millis();
unsigned long micros();
void delay(unsigned long ms);
void delayMicroseconds(unsigned int us);
void yield();
long random(long max);
long random(long min, long max);
void randomSeed(unsigned long seed);
long map(long x, long in_min, long in_max, long out_min, long out_max);
void attachInterrupt(uint8_t pin, void (*fn)(void), int mode);
void detachInterrupt(uint8_t pin);
void noInterrupts();
void interrupts();
unsigned long pulseIn(uint8_t pin, uint8_t state, unsigned long timeout = 1000000UL);
void tone(uint8_t pin, unsigned int freq, unsigned long duration = 0);
void noTone(uint8_t pin);
// ESP32 LEDC (core 2.x and 3.x names)
double ledcSetup(uint8_t ch, double freq, uint8_t bits);
void ledcAttachPin(uint8_t pin, uint8_t ch);
bool ledcAttach(uint8_t pin, uint32_t freq, uint8_t bits);
void ledcWrite(uint8_t chOrPin, uint32_t duty);
void esp_restart();
void analogReference(uint8_t mode);
char* dtostrf(double v, signed char width, unsigned char prec, char* buf);
char* itoa(int v, char* buf, int base);
char* ltoa(long v, char* buf, int base);
char* utoa(unsigned v, char* buf, int base);
char* ultoa(unsigned long v, char* buf, int base);
#define DEFAULT 1
#define EXTERNAL 0
#define INTERNAL 3
#define INTERNAL1V1 2
#define INTERNAL2V56 3
#ifndef F_CPU
#define F_CPU 16000000UL
#endif
// analog pin numbers per board family (bridge passes -DSIMIDE_BOARD_AVR_MEGA / _AVR_UNO / _ESP32 / _ESP32C3)
#if defined(SIMIDE_BOARD_AVR_MEGA)
static const uint8_t A0 = 54, A1 = 55, A2 = 56, A3 = 57, A4 = 58, A5 = 59, A6 = 60, A7 = 61, A8 = 62, A9 = 63, A10 = 64, A11 = 65, A12 = 66, A13 = 67, A14 = 68, A15 = 69;
static const uint8_t SDA = 20, SCL = 21, SS = 53, MOSI = 51, MISO = 50, SCK = 52;
#elif defined(SIMIDE_BOARD_AVR_UNO)
static const uint8_t A0 = 14, A1 = 15, A2 = 16, A3 = 17, A4 = 18, A5 = 19, A6 = 20, A7 = 21;
static const uint8_t SDA = 18, SCL = 19, SS = 10, MOSI = 11, MISO = 12, SCK = 13;
#elif defined(SIMIDE_BOARD_ESP32C3)
static const uint8_t A0 = 0, A1 = 1, A2 = 2, A3 = 3, A4 = 4, A5 = 5;
static const uint8_t SDA = 8, SCL = 9, TX = 21, RX = 20, SS = 7, MOSI = 6, MISO = 5, SCK = 4;
#else
static const uint8_t A0 = 36, A3 = 39, A4 = 32, A5 = 33, A6 = 34, A7 = 35, A10 = 4, A11 = 0, A12 = 2, A13 = 15, A14 = 13, A15 = 12, A16 = 14, A17 = 27, A18 = 25, A19 = 26;
static const uint8_t SDA = 21, SCL = 22, TX = 1, RX = 3, SS = 5, MOSI = 23, MISO = 19, SCK = 18;
#endif
#if defined(SIMIDE_BOARD_AVR_MEGA) || defined(SIMIDE_BOARD_AVR_UNO)
inline volatile uint8_t MCUSR = 0;   // AVR reset-cause register: reads "power-on" (0) on the host
#define PORF 0
#define EXTRF 1
#define BORF 2
#define WDRF 3
#endif
uint32_t getCpuFrequencyMhz();
float temperatureRead();

// ---- String ----
class String {
 public:
  std::string s;
  String() {}
  String(const char* c) : s(c ? c : "") {}
  String(const std::string& x) : s(x) {}
  String(const __FlashStringHelper* f) : s(reinterpret_cast<const char*>(f)) {}
  String(char c) : s(1, c) {}
  String(int v, int base = 10) { fromLong(v, base); }
  String(unsigned int v, int base = 10) { fromULong(v, base); }
  String(long v, int base = 10) { fromLong(v, base); }
  String(unsigned long v, int base = 10) { fromULong(v, base); }
  String(float v, int dec = 2) { fromDouble(v, dec); }
  String(double v, int dec = 2) { fromDouble(v, dec); }
  unsigned int length() const { return (unsigned int)s.size(); }
  const char* c_str() const { return s.c_str(); }
  char operator[](unsigned int i) const { return i < s.size() ? s[i] : 0; }
  char& operator[](unsigned int i) { return s[i]; }
  char charAt(unsigned int i) const { return (*this)[i]; }
  void setCharAt(unsigned int i, char c) { if (i < s.size()) s[i] = c; }
  bool isEmpty() const { return s.empty(); }
  String& operator+=(const String& o) { s += o.s; return *this; }
  String& operator+=(const char* o) { s += (o ? o : ""); return *this; }
  String& operator+=(char c) { s += c; return *this; }
  String& operator+=(int v) { s += String(v).s; return *this; }
  String& operator+=(unsigned int v) { s += String(v).s; return *this; }
  String& operator+=(long v) { s += String(v).s; return *this; }
  String& operator+=(unsigned long v) { s += String(v).s; return *this; }
  String& operator+=(double v) { s += String(v).s; return *this; }
  bool concat(const String& o) { s += o.s; return true; }
  bool operator==(const String& o) const { return s == o.s; }
  bool operator==(const char* o) const { return s == (o ? o : ""); }
  bool operator!=(const String& o) const { return s != o.s; }
  bool operator!=(const char* o) const { return !(*this == o); }
  bool operator<(const String& o) const { return s < o.s; }
  bool equals(const String& o) const { return s == o.s; }
  bool equalsIgnoreCase(const String& o) const { String a(*this), b(o); a.toLowerCase(); b.toLowerCase(); return a.s == b.s; }
  bool startsWith(const String& p) const { return s.compare(0, p.s.size(), p.s) == 0; }
  bool endsWith(const String& p) const { return s.size() >= p.s.size() && s.compare(s.size() - p.s.size(), p.s.size(), p.s) == 0; }
  int indexOf(char c, unsigned int from = 0) const { size_t r = s.find(c, from); return r == std::string::npos ? -1 : (int)r; }
  int indexOf(const String& x, unsigned int from = 0) const { size_t r = s.find(x.s, from); return r == std::string::npos ? -1 : (int)r; }
  int lastIndexOf(char c) const { size_t r = s.rfind(c); return r == std::string::npos ? -1 : (int)r; }
  String substring(unsigned int a) const { return a >= s.size() ? String() : String(s.substr(a)); }
  String substring(unsigned int a, unsigned int b) const { if (a > b) std::swap(a, b); if (a >= s.size()) return String(); return String(s.substr(a, b - a)); }
  void trim() { size_t a = s.find_first_not_of(" \t\r\n"); size_t b = s.find_last_not_of(" \t\r\n"); s = a == std::string::npos ? "" : s.substr(a, b - a + 1); }
  void toUpperCase() { for (auto& c : s) c = (char)toupper((unsigned char)c); }
  void toLowerCase() { for (auto& c : s) c = (char)tolower((unsigned char)c); }
  void replace(const String& a, const String& b) { if (a.s.empty()) return; size_t p = 0; while ((p = s.find(a.s, p)) != std::string::npos) { s.replace(p, a.s.size(), b.s); p += b.s.size(); } }
  void remove(unsigned int i, unsigned int n = (unsigned int)-1) { if (i < s.size()) s.erase(i, n); }
  long toInt() const { return strtol(s.c_str(), nullptr, 10); }
  float toFloat() const { return (float)strtod(s.c_str(), nullptr); }
  double toDouble() const { return strtod(s.c_str(), nullptr); }
  void reserve(unsigned int n) { s.reserve(n); }
  void toCharArray(char* buf, unsigned int n) const { if (!n) return; size_t k = std::min((size_t)n - 1, s.size()); memcpy(buf, s.data(), k); buf[k] = 0; }
  void getBytes(unsigned char* buf, unsigned int n) const { toCharArray((char*)buf, n); }
  operator std::string() const { return s; }
 private:
  void fromLong(long v, int base) { if (base == 10) { s = std::to_string(v); } else fromULong((unsigned long)v, base); }
  void fromULong(unsigned long v, int base) { if (base == 10) { s = std::to_string(v); return; } char b[66]; int i = 65; b[i] = 0; if (!v) b[--i] = '0'; while (v) { int d = (int)(v % base); b[--i] = (char)(d < 10 ? '0' + d : 'a' + d - 10); v /= base; } s = b + i; }
  void fromDouble(double v, int dec) { char b[64]; snprintf(b, sizeof b, "%.*f", dec, v); s = b; }
};
inline String operator+(const String& a, const String& b) { String r(a); r += b; return r; }
inline String operator+(const String& a, const char* b) { String r(a); r += b; return r; }
inline String operator+(const char* a, const String& b) { String r(a); r += b; return r; }
inline String operator+(const String& a, char b) { String r(a); r += b; return r; }
inline String operator+(const String& a, int b) { String r(a); r += b; return r; }
inline String operator+(const String& a, unsigned int b) { String r(a); r += b; return r; }
inline String operator+(const String& a, long b) { String r(a); r += b; return r; }
inline String operator+(const String& a, unsigned long b) { String r(a); r += b; return r; }
inline String operator+(const String& a, double b) { String r(a); r += b; return r; }

// ---- Print / Serial ----
class Print;
class Printable { public: virtual ~Printable() {} virtual size_t printTo(Print& p) const = 0; };
class Print {
 public:
  virtual ~Print() {}
  virtual size_t write(uint8_t c) = 0;
  virtual size_t write(const uint8_t* b, size_t n) { size_t k = 0; while (n--) k += write(*b++); return k; }
  size_t write(const char* s) { return s ? write((const uint8_t*)s, strlen(s)) : 0; }
  size_t print(const char* s) { return write(s); }
  size_t print(const String& s) { return write(s.c_str()); }
  size_t print(const __FlashStringHelper* f) { return write(reinterpret_cast<const char*>(f)); }
  size_t print(char c) { return write((uint8_t)c); }
  size_t print(int v, int base = DEC) { return print(String((long)v, base)); }
  size_t print(unsigned int v, int base = DEC) { return print(String((unsigned long)v, base)); }
  size_t print(long v, int base = DEC) { return print(String(v, base)); }
  size_t print(unsigned long v, int base = DEC) { return print(String(v, base)); }
  size_t print(long long v, int base = DEC) { return print(String((long)v, base)); }
  size_t print(unsigned long long v, int base = DEC) { return print(String((unsigned long)v, base)); }
  size_t print(unsigned char v, int base = DEC) { return print(String((unsigned long)v, base)); }
  size_t print(double v, int dec = 2) { return print(String(v, dec)); }
  size_t print(const Printable& x) { return x.printTo(*this); }
  size_t println() { return write("\r\n"); }
  template <typename T> size_t println(const T& v) { size_t n = print(v); return n + println(); }
  template <typename T> size_t println(const T& v, int f) { size_t n = print(v, f); return n + println(); }
  size_t printf(const char* fmt, ...) __attribute__((format(printf, 2, 3))) { char b[512]; va_list a; va_start(a, fmt); int n = vsnprintf(b, sizeof b, fmt, a); va_end(a); write(b); return n < 0 ? 0 : (size_t)n; }
};
class Stream : public Print {
 public:
  virtual int available() = 0;
  virtual int read() = 0;
  virtual int peek() = 0;
  void setTimeout(unsigned long) {}
  String readStringUntil(char t) { String r; int c; while ((c = read()) >= 0 && c != t) r += (char)c; return r; }
  String readString() { String r; int c; while ((c = read()) >= 0) r += (char)c; return r; }
  size_t readBytes(char* b, size_t n) { size_t k = 0; int c; while (k < n && (c = read()) >= 0) b[k++] = (char)c; return k; }
  size_t readBytes(uint8_t* b, size_t n) { return readBytes((char*)b, n); }
  size_t readBytesUntil(char t, char* b, size_t n) { size_t k = 0; int c; while (k < n && (c = read()) >= 0 && c != t) b[k++] = (char)c; return k; }
  bool find(const char* t) { size_t m = 0, n = strlen(t); int c; while (m < n && (c = read()) >= 0) m = (c == t[m]) ? m + 1 : (c == t[0] ? 1 : 0); return m == n; }
  long parseInt() { return readString().toInt(); }
};
class HardwareSerial : public Stream {
 public:
  explicit HardwareSerial(int n) : num(n) {}
  void begin(unsigned long b, ...) { baud = b; announce(); }
  void updateBaudRate(unsigned long b) { baud = b; announce(); }
  unsigned long baudRate() { return baud; }
  void setRxBufferSize(size_t) {}
  void setTxBufferSize(size_t) {}
  void setPins(int, int, int = -1, int = -1) {}
  int availableForWrite() { return 256; }
  void end() {}
  int available() override;
  int read() override;
  int peek() override;
  void flush() {}
  size_t write(uint8_t c) override;
  using Print::write;
  operator bool() const { return true; }
  int num;
  unsigned long baud = 0;
 private:
  void announce();  // reports {"ev":"uart_begin","port":n,"baud":b} so SimIDE can link twins by port + baud
};
#define SERIAL_8N1 0x800001c
#define SERIAL_8N2 0x800003c
#define SERIAL_8E1 0x800001e
#define SERIAL_8O1 0x800001f
#define SERIAL_7E1 0x8000016
// ESP32 core extras (esp32-hal): ESP object, SNTP time
#include <ctime>
#include "simide_host.h"
class EspClass {
 public:
  uint32_t getFreeHeap() { return 180000; }
  uint32_t getMinFreeHeap() { return 150000; }
  uint32_t getHeapSize() { return 320000; }
  uint32_t getMaxAllocHeap() { return 110000; }
  uint32_t getFreePsram() { return 0; }
  uint32_t getCpuFreqMHz() { return 160; }
  uint32_t getFlashChipSize() { return 4194304; }
  uint32_t getSketchSize() { return 1048576; }
  uint32_t getFreeSketchSpace() { return 1966080; }
  uint64_t getEfuseMac() { return 0x0000C40A2400ULL; }
  const char* getChipModel() { return "SimIDE twin"; }
  uint8_t getChipRevision() { return 0; }
  uint8_t getChipCores() { return 1; }
  const char* getSdkVersion() { return "simide-host"; }
  void restart();
};
inline EspClass ESP;
// FreeRTOS pieces Arduino sketches use directly (one task on the host: critical sections are no-ops)
typedef struct { int owner; int count; } portMUX_TYPE;
#define portMUX_INITIALIZER_UNLOCKED {0, 0}
#define portENTER_CRITICAL(m) ((void)(m))
#define portEXIT_CRITICAL(m) ((void)(m))
#define portENTER_CRITICAL_ISR(m) ((void)(m))
#define portEXIT_CRITICAL_ISR(m) ((void)(m))
#define taskENTER_CRITICAL(m) ((void)(m))
#define taskEXIT_CRITICAL(m) ((void)(m))
typedef uint32_t TickType_t;
typedef void* TaskHandle_t;
typedef void* SemaphoreHandle_t;
typedef int BaseType_t;
#define portTICK_PERIOD_MS 1
#define pdMS_TO_TICKS(ms) ((TickType_t)(ms))
#define pdTRUE 1
#define pdFALSE 0
#define pdPASS 1
#define portMAX_DELAY 0xFFFFFFFFUL
inline void vTaskDelay(TickType_t t) { delay(t); }
inline TickType_t xTaskGetTickCount() { return (TickType_t)millis(); }
inline SemaphoreHandle_t xSemaphoreCreateMutex() { return (void*)1; }
inline BaseType_t xSemaphoreTake(SemaphoreHandle_t, TickType_t) { return pdTRUE; }
inline BaseType_t xSemaphoreGive(SemaphoreHandle_t) { return pdTRUE; }
inline void EspClass::restart() { esp_restart(); }
inline void configTime(long, int, const char* = nullptr, const char* = nullptr, const char* = nullptr) {}
inline void configTzTime(const char*, const char* = nullptr, const char* = nullptr, const char* = nullptr) {}
inline bool getLocalTime(struct tm* info, uint32_t = 5000) { simide_localtime(time(nullptr), info); return true; }
extern HardwareSerial Serial;
extern HardwareSerial Serial1;
extern HardwareSerial Serial2;
extern HardwareSerial Serial3;

// sketch entry points
void setup();
void loop();
