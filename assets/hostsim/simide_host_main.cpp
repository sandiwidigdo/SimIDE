// SimIDE host firmware twin runtime (P132, BLE-FW-1). Runs setup() once and loop() forever on the host computer.
// stdin (one command per line, plain text so the bridge needs no JSON on this side):
//   W <uuid> <hex-bytes>   dashboard wrote <bytes> to characteristic <uuid> -> onWrite callback
//   C 1 | C 0              central connected / disconnected -> BLEServerCallbacks
//   P <gpio> <0|1>         level of a digital input pin (from the Canvas)
//   A <gpio> <0..4095>     analog input value
//   T <celsius> | T none   DS18B20 / RTC temperature (from the Canvas) / sensor absent
//   U <gpio> <µs>          echo pulse width returned by pulseIn() on that pin (ultrasonic distance × 58)
//   S <hex-bytes>          bytes into Serial (Serial Monitor)
//   R <port> <hex-bytes>   bytes into Serial<port> (UART link from another twin)
//   N 0|1                  virtual network link down / up (WiFi)
//   Q                      quit
// stdout: one JSON object per line: {"ev":"notify"|"gpio"|"mode"|"pwm"|"serial"|"ble_init"|"advertising"|"ready"|"exit", ...}
#include "Arduino.h"
#include "BLEDevice.h"
#include "simide_host.h"
#include <chrono>
#include <thread>
#include <mutex>
#include <deque>
#include <iostream>
#include <sstream>
#include <map>
#include <atomic>

static std::mutex g_out, g_in;
static std::deque<std::string> g_cmds;
static std::atomic<bool> g_quit(false);
static std::map<int, int> g_pinMode, g_out_level, g_in_level, g_analog;
static std::deque<uint8_t> g_serialIn;
static std::deque<uint8_t> g_uartIn[4];
static std::string g_uartOut[4];
static std::map<int, unsigned long> g_pulse;  // echo pulse width per pin (µs), fed from the Canvas distance sensors
static std::string g_serialOut;
static float g_temp = NAN;
static const auto g_t0 = std::chrono::steady_clock::now();

std::string simide_json_str(const std::string& s) {
  std::string o = "\"";
  for (unsigned char c : s) {
    if (c == '"' || c == '\\') { o += '\\'; o += (char)c; }
    else if (c == '\n') o += "\\n";
    else if (c == '\r') o += "\\r";
    else if (c == '\t') o += "\\t";
    else if (c < 0x20 || c >= 0x7f) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; }
    else o += (char)c;
  }
  return o + "\"";
}
void simide_emit(const std::string& json) { std::lock_guard<std::mutex> l(g_out); fputs(json.c_str(), stdout); fputc('\n', stdout); fflush(stdout); }
float simide_temperature_c() { return g_temp; }
bool simide_has_temperature() { return !std::isnan(g_temp); }

static std::string g_uartOut_hex(const std::string& b) { static const char* H = "0123456789abcdef"; std::string o; for (unsigned char c : b) { o += H[c >> 4]; o += H[c & 15]; } return o; }
void flushUart(int p);
static void flushSerial(bool force) {
  if (g_serialOut.empty()) return;
  size_t nl = g_serialOut.rfind('\n');
  if (!force && nl == std::string::npos && g_serialOut.size() < 200) return;
  size_t cut = (nl == std::string::npos || force) ? g_serialOut.size() : nl + 1;
  simide_emit("{\"ev\":\"serial\",\"text\":" + simide_json_str(g_serialOut.substr(0, cut)) + "}");
  g_serialOut.erase(0, cut);
}
static std::string unhex(const std::string& h) {
  std::string o;
  for (size_t i = 0; i + 1 < h.size(); i += 2) o += (char)strtol(h.substr(i, 2).c_str(), nullptr, 16);
  return o;
}
static void applyCommand(const std::string& line) {
  std::istringstream in(line);
  std::string op; in >> op;
  if (op == "Q") { g_quit = true; return; }
  if (op == "N") { int v = 1; in >> v; simide_net_up = v != 0; return; }
  if (op == "P") { int p, v; if (in >> p >> v) g_in_level[p] = v ? 1 : 0; return; }
  if (op == "A") { int p, v; if (in >> p >> v) g_analog[p] = v; return; }
  if (op == "U") { int p; long us; if (in >> p >> us) g_pulse[p] = us < 0 ? 0 : (unsigned long)us; return; }
  if (op == "T") { std::string v; in >> v; g_temp = (v == "none" || v.empty()) ? NAN : (float)atof(v.c_str()); return; }
  if (op == "S") { std::string h; in >> h; for (char c : unhex(h)) g_serialIn.push_back((uint8_t)c); return; }
  if (op == "R") { int p = 0; std::string h; in >> p >> h; for (char c : unhex(h)) (p == 0 ? g_serialIn : g_uartIn[p & 3]).push_back((uint8_t)c); return; }
  if (op == "C") {
    int v = 0; in >> v;
    BLEServer* s = BLEServer::instance();
    if (!s) return;
    s->connected = v != 0;
    if (s->cb) { if (v) s->cb->onConnect(s); else s->cb->onDisconnect(s); }
    return;
  }
  if (op == "W") {
    std::string uuid, h; in >> uuid >> h;
    for (auto& c : uuid) c = (char)tolower((unsigned char)c);
    for (auto* c : BLECharacteristic::registry()) {
      if (c->uuid.s != uuid) continue;
      c->value = String(unhex(h));
      if (c->cb) c->cb->onWrite(c);
      return;
    }
    simide_emit("{\"ev\":\"warn\",\"text\":" + simide_json_str("write to unknown characteristic " + uuid) + "}");
  }
}
bool simide_net_up = true;
int simide_twin_index = 0;
static void pump() {
  for (auto fn : simide_tickers()) fn();
  std::deque<std::string> cmds;
  { std::lock_guard<std::mutex> l(g_in); cmds.swap(g_cmds); }
  for (auto& c : cmds) applyCommand(c);
  flushSerial(false);
  for (int p = 1; p < 4; p++) flushUart(p);
}

// ---- Arduino core ----
HardwareSerial Serial(0), Serial1(1), Serial2(2), Serial3(3);
// Serial (port 0) = Serial Monitor; Serial1..3 = real UARTs: bytes out are batched into {"ev":"uart"} events (hex),
// bytes in arrive with "R <port> <hex>" — SimIDE routes them between twins whose UARTs are linked.
static std::deque<uint8_t>& rx(int n) { return n == 0 ? g_serialIn : g_uartIn[n & 3]; }
int HardwareSerial::available() { return (int)rx(num).size(); }
int HardwareSerial::read() { auto& q = rx(num); if (q.empty()) return -1; int c = q.front(); q.pop_front(); return c; }
int HardwareSerial::peek() { auto& q = rx(num); return q.empty() ? -1 : q.front(); }
size_t HardwareSerial::write(uint8_t c) {
  if (num == 0) g_serialOut += (char)c;
  else { g_uartOut[num & 3] += (char)c; if (g_uartOut[num & 3].size() >= 128) flushUart(num & 3); }
  return 1;
}
void flushUart(int p) {
  if (g_uartOut[p].empty()) return;
  simide_emit("{\"ev\":\"uart\",\"port\":" + std::to_string(p) + ",\"hex\":\"" + g_uartOut_hex(g_uartOut[p]) + "\"}");
  g_uartOut[p].clear();
}
void HardwareSerial::announce() { simide_emit("{\"ev\":\"uart_begin\",\"port\":" + std::to_string(num) + ",\"baud\":" + std::to_string(baud) + "}"); }

void pinMode(uint8_t pin, uint8_t mode) {
  auto prev = g_pinMode.find(pin);
  if (prev == g_pinMode.end() || prev->second != mode)
    simide_emit("{\"ev\":\"mode\",\"pin\":" + std::to_string(pin) + ",\"mode\":\"" +
                (mode == OUTPUT ? "OUTPUT" : mode == INPUT_PULLUP ? "INPUT_PULLUP" : mode == INPUT_PULLDOWN ? "INPUT_PULLDOWN" : "INPUT") + "\"}");
  g_pinMode[pin] = mode;
  if (mode == OUTPUT && !g_out_level.count(pin)) {  // an output starts LOW: report it so SimIDE knows the level
    g_out_level[pin] = LOW;
    simide_emit("{\"ev\":\"gpio\",\"pin\":" + std::to_string(pin) + ",\"v\":0,\"ms\":" + std::to_string(millis()) + "}");
  }
}
void digitalWrite(uint8_t pin, uint8_t val) {
  int v = val ? 1 : 0;
  auto it = g_out_level.find(pin);
  bool changed = it == g_out_level.end() || it->second != v;
  g_out_level[pin] = v;
  if (changed) simide_emit("{\"ev\":\"gpio\",\"pin\":" + std::to_string(pin) + ",\"v\":" + std::to_string(v) + ",\"ms\":" + std::to_string(millis()) + "}");
}
int digitalRead(uint8_t pin) {
  auto in = g_in_level.find(pin);
  if (in != g_in_level.end()) return in->second;
  auto m = g_pinMode.find(pin);
  if (m != g_pinMode.end() && m->second == OUTPUT) return g_out_level[pin];
  return (m != g_pinMode.end() && m->second == INPUT_PULLUP) ? HIGH : LOW; // nothing wired: pull-up reads HIGH
}
int analogRead(uint8_t pin) { auto a = g_analog.find(pin); return a == g_analog.end() ? 0 : a->second; }
uint32_t analogReadMilliVolts(uint8_t pin) { return (uint32_t)(analogRead(pin) * 3300L / 4095); }
void analogReadResolution(uint8_t) {}
void analogWrite(uint8_t pin, int val) { simide_emit("{\"ev\":\"pwm\",\"pin\":" + std::to_string(pin) + ",\"duty\":" + std::to_string(val) + "}"); }
double ledcSetup(uint8_t, double f, uint8_t) { return f; }
static std::map<int, int> g_ledcPin;
void ledcAttachPin(uint8_t pin, uint8_t ch) { g_ledcPin[ch] = pin; }
bool ledcAttach(uint8_t pin, uint32_t, uint8_t) { g_ledcPin[1000 + pin] = pin; return true; }
void ledcWrite(uint8_t chOrPin, uint32_t duty) { int pin = g_ledcPin.count(chOrPin) ? g_ledcPin[chOrPin] : chOrPin; analogWrite((uint8_t)pin, (int)duty); }
unsigned long millis() { return (unsigned long)std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - g_t0).count(); }
unsigned long micros() { return (unsigned long)std::chrono::duration_cast<std::chrono::microseconds>(std::chrono::steady_clock::now() - g_t0).count(); }
void delay(unsigned long ms) {
  auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms);
  while (!g_quit && std::chrono::steady_clock::now() < end) { pump(); std::this_thread::sleep_for(std::chrono::milliseconds(std::min<unsigned long>(ms, 5))); }
}
void delayMicroseconds(unsigned int us) { std::this_thread::sleep_for(std::chrono::microseconds(us)); }
void yield() { pump(); }
long random(long mx) { return mx > 0 ? rand() % mx : 0; }
long random(long mn, long mx) { return mx > mn ? mn + rand() % (mx - mn) : mn; }
void randomSeed(unsigned long s) { srand((unsigned)s); }
long map(long x, long a, long b, long c, long d) { return b == a ? c : (x - a) * (d - c) / (b - a) + c; }
void attachInterrupt(uint8_t, void (*)(void), int) {}
void detachInterrupt(uint8_t) {}
void noInterrupts() {}
void interrupts() {}
unsigned long pulseIn(uint8_t pin, uint8_t, unsigned long timeout) {
  auto it = g_pulse.find(pin);
  unsigned long us = it == g_pulse.end() ? 0 : it->second;
  if (us > timeout) us = 0;
  delayMicroseconds((unsigned)std::min<unsigned long>(us, 30000));
  return us;
}
void analogReference(uint8_t) {}
char* dtostrf(double v, signed char w, unsigned char p, char* b) { sprintf(b, "%*.*f", w, p, v); return b; }
static char* toBase(unsigned long v, char* b, int base, bool neg) {
  char t[34]; int i = 0; if (base < 2 || base > 36) base = 10;
  do { int d = (int)(v % base); t[i++] = (char)(d < 10 ? '0' + d : 'a' + d - 10); v /= base; } while (v);
  int k = 0; if (neg) b[k++] = '-'; while (i) b[k++] = t[--i]; b[k] = 0; return b;
}
char* itoa(int v, char* b, int base) { return base == 10 && v < 0 ? toBase((unsigned long)(-(long)v), b, 10, true) : toBase((unsigned)v, b, base, false); }
char* ltoa(long v, char* b, int base) { return base == 10 && v < 0 ? toBase((unsigned long)(-v), b, 10, true) : toBase((unsigned long)v, b, base, false); }
char* utoa(unsigned v, char* b, int base) { return toBase(v, b, base, false); }
char* ultoa(unsigned long v, char* b, int base) { return toBase(v, b, base, false); }
void tone(uint8_t pin, unsigned int f, unsigned long) { analogWrite(pin, (int)f); }
void noTone(uint8_t pin) { analogWrite(pin, 0); }
void esp_restart() { simide_emit("{\"ev\":\"exit\",\"reason\":\"esp_restart\"}"); exit(0); }
uint32_t getCpuFrequencyMhz() { return 240; }
float temperatureRead() { return 45.0f; }

int main() {
  setvbuf(stdout, nullptr, _IOLBF, 0);
  if (const char* ix = getenv("SIMIDE_TWIN_INDEX")) simide_twin_index = atoi(ix);
  std::thread reader([] {
    std::string line;
    while (std::getline(std::cin, line)) {
      if (!line.empty() && line.back() == '\r') line.pop_back();
      { std::lock_guard<std::mutex> l(g_in); g_cmds.push_back(line); }
      if (line == "Q") break;
    }
    g_quit = true; // stdin closed: SimIDE stopped the twin
  });
  reader.detach();
  // give SimIDE a moment to feed the Canvas input levels before setup() reads them
  auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds(150);
  while (std::chrono::steady_clock::now() < until) { pump(); std::this_thread::sleep_for(std::chrono::milliseconds(5)); }
  setup();
  flushSerial(true);
  simide_emit("{\"ev\":\"ready\"}");
  while (!g_quit) {
    pump();
    loop();
    std::this_thread::sleep_for(std::chrono::milliseconds(1)); // ~1 kHz loop rate keeps the host CPU idle
  }
  flushSerial(true);
  simide_emit("{\"ev\":\"exit\",\"reason\":\"stopped\"}");
  return 0;
}
