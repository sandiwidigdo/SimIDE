// SimIDE host shim (P135, TWIN-ALL): ESP32 WiFi station on a virtual network. begin() connects after ~1 s to the
// virtual access point (events STA_START / STA_CONNECTED / STA_GOT_IP fire like on the chip), localIP = 10.42.0.<n>.
// SimIDE can drop / restore the link (stdin "N 0|1") to exercise reconnect logic. WiFiClient wraps a TCP socket and
// only talks to this computer (127.0.0.1 / localhost) — external hosts are refused and never contacted.
#pragma once
#include "Arduino.h"
#include "simide_host.h"
#include <functional>
#include <vector>
#include <sys/socket.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <fcntl.h>
#include <cerrno>

typedef enum { WL_NO_SHIELD = 255, WL_IDLE_STATUS = 0, WL_NO_SSID_AVAIL = 1, WL_SCAN_COMPLETED = 2, WL_CONNECTED = 3,
               WL_CONNECT_FAILED = 4, WL_CONNECTION_LOST = 5, WL_DISCONNECTED = 6 } wl_status_t;
typedef enum { WIFI_OFF = 0, WIFI_STA = 1, WIFI_AP = 2, WIFI_AP_STA = 3 } wifi_mode_t;
#define WIFI_MODE_NULL WIFI_OFF
#define WIFI_MODE_STA WIFI_STA
#define WIFI_MODE_AP WIFI_AP
#define WIFI_MODE_APSTA WIFI_AP_STA
typedef wifi_mode_t WiFiMode_t;
typedef enum { WIFI_POWER_19_5dBm = 78, WIFI_POWER_19dBm = 76, WIFI_POWER_18_5dBm = 74, WIFI_POWER_17dBm = 68, WIFI_POWER_15dBm = 60,
               WIFI_POWER_13dBm = 52, WIFI_POWER_11dBm = 44, WIFI_POWER_8_5dBm = 34, WIFI_POWER_7dBm = 28, WIFI_POWER_5dBm = 20,
               WIFI_POWER_2dBm = 8, WIFI_POWER_MINUS_1dBm = -4 } wifi_power_t;
typedef enum {
  ARDUINO_EVENT_WIFI_READY = 0, ARDUINO_EVENT_WIFI_SCAN_DONE, ARDUINO_EVENT_WIFI_STA_START, ARDUINO_EVENT_WIFI_STA_STOP,
  ARDUINO_EVENT_WIFI_STA_CONNECTED, ARDUINO_EVENT_WIFI_STA_DISCONNECTED, ARDUINO_EVENT_WIFI_STA_AUTHMODE_CHANGE,
  ARDUINO_EVENT_WIFI_STA_GOT_IP, ARDUINO_EVENT_WIFI_STA_GOT_IP6, ARDUINO_EVENT_WIFI_STA_LOST_IP,
  ARDUINO_EVENT_WIFI_AP_START, ARDUINO_EVENT_WIFI_AP_STOP, ARDUINO_EVENT_WIFI_AP_STACONNECTED, ARDUINO_EVENT_WIFI_AP_STADISCONNECTED,
  ARDUINO_EVENT_MAX
} arduino_event_id_t;
typedef arduino_event_id_t WiFiEvent_t;
struct wifi_event_sta_disconnected_t { uint8_t ssid[33]; uint8_t ssid_len; uint8_t bssid[6]; uint8_t reason; int8_t rssi; };
struct wifi_event_sta_connected_t { uint8_t ssid[33]; uint8_t ssid_len; uint8_t bssid[6]; uint8_t channel; uint8_t authmode; };
union arduino_event_info_t { wifi_event_sta_disconnected_t wifi_sta_disconnected; wifi_event_sta_connected_t wifi_sta_connected; uint8_t raw[64]; };
typedef arduino_event_info_t WiFiEventInfo_t;
typedef void (*WiFiEventCb)(arduino_event_id_t);
typedef void (*WiFiEventSysCb)(arduino_event_id_t, arduino_event_info_t);
typedef std::function<void(arduino_event_id_t, arduino_event_info_t)> WiFiEventFuncCb;
#define WIFI_REASON_ASSOC_LEAVE 8
#define WIFI_REASON_BEACON_TIMEOUT 200
#define WIFI_REASON_NO_AP_FOUND 201
#define WIFI_REASON_AUTH_FAIL 202

class IPAddress : public Printable {
 public:
  IPAddress() {}
  IPAddress(uint8_t a, uint8_t b, uint8_t c, uint8_t d) { o[0] = a; o[1] = b; o[2] = c; o[3] = d; }
  IPAddress(uint32_t v) { memcpy(o, &v, 4); }
  uint8_t operator[](int i) const { return o[i & 3]; }
  uint8_t& operator[](int i) { return o[i & 3]; }
  operator uint32_t() const { uint32_t v; memcpy(&v, o, 4); return v; }
  bool operator==(const IPAddress& x) const { return memcmp(o, x.o, 4) == 0; }
  bool fromString(const char* s) { unsigned a, b, c, d; if (sscanf(s, "%u.%u.%u.%u", &a, &b, &c, &d) != 4) return false; o[0] = a; o[1] = b; o[2] = c; o[3] = d; return true; }
  String toString() const { char b[16]; snprintf(b, sizeof b, "%u.%u.%u.%u", o[0], o[1], o[2], o[3]); return String(b); }
  size_t printTo(Print& p) const override { return p.print(toString()); }
  uint8_t o[4] = {0, 0, 0, 0};
};
#define INADDR_NONE_IP IPAddress(0, 0, 0, 0)

// ---- TCP client: localhost only ----
inline bool simide_is_local_host(const char* h) { return h && (!strcmp(h, "127.0.0.1") || !strcmp(h, "localhost") || !strcmp(h, "::1")); }
// A private-LAN address (10/8, 172.16/12, 192.168/16) or an mDNS name (*.local) means "a computer on the plant
// network" — in SimIDE that computer is this one, so the twin connects to 127.0.0.1 on the same port. Public hosts are
// refused. Nothing ever leaves this computer.
inline bool simide_is_lan_host(const char* h) {
  if (!h) return false;
  unsigned a, b, c, d;
  if (sscanf(h, "%u.%u.%u.%u", &a, &b, &c, &d) == 4) return a == 10 || (a == 172 && b >= 16 && b <= 31) || (a == 192 && b == 168);
  size_t n = strlen(h);
  return n > 6 && !strcmp(h + n - 6, ".local");
}
class WiFiClient : public Stream {
 public:
  WiFiClient() {}
  explicit WiFiClient(int fd) : fd(fd) {}
  int connect(const char* host, uint16_t port, int32_t timeout_ms = 3000) {
    stop();
    if (simide_is_lan_host(host)) {
      simide_emit(std::string("{\"ev\":\"net_redirect\",\"host\":") + simide_json_str(host) + ",\"port\":" + std::to_string(port) + "}");
      host = "127.0.0.1";
    }
    if (!simide_is_local_host(host)) {
      simide_emit(std::string("{\"ev\":\"net_blocked\",\"host\":") + simide_json_str(host ? host : "") + "}");
      return 0;  // the twin never reaches the internet (credentials / tokens stay local)
    }
    fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) return 0;
    struct timeval tv{timeout_ms / 1000, (timeout_ms % 1000) * 1000};
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
    sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(port); a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (::connect(fd, (sockaddr*)&a, sizeof a) != 0) { stop(); return 0; }
    return 1;
  }
  int connect(IPAddress ip, uint16_t port, int32_t t = 3000) { return connect(ip.toString().c_str(), port, t); }
  size_t write(uint8_t c) override { return write(&c, 1); }
  size_t write(const uint8_t* b, size_t n) override {
    if (fd < 0) return 0;
    size_t done = 0;
    while (done < n) { ssize_t k = ::send(fd, b + done, n - done, 0); if (k <= 0) break; done += (size_t)k; }
    return done;
  }
  using Print::write;
  int available() override { fill(); return (int)(buf.size() - pos); }
  int read() override { fill(); return pos < buf.size() ? (uint8_t)buf[pos++] : -1; }
  int read(uint8_t* b, size_t n) { size_t k = 0; int c; while (k < n && (c = read()) >= 0) b[k++] = (uint8_t)c; return (int)k; }
  int peek() override { fill(); return pos < buf.size() ? (uint8_t)buf[pos] : -1; }
  void flush() {}
  void stop() { if (fd >= 0) ::close(fd); fd = -1; buf.clear(); pos = 0; }
  uint8_t connected() { if (fd < 0) return 0; fill(); return closed && pos >= buf.size() ? 0 : 1; }
  operator bool() { return fd >= 0; }
  void setTimeout(uint32_t) {}
  void setNoDelay(bool) {}
  int fd = -1;
 private:
  std::string buf; size_t pos = 0; bool closed = false;
  void fill() {
    if (fd < 0 || closed) return;
    char t[1024];
    ssize_t k = ::recv(fd, t, sizeof t, MSG_DONTWAIT);
    if (k > 0) { if (pos > 4096) { buf.erase(0, pos); pos = 0; } buf.append(t, (size_t)k); }
    else if (k == 0) closed = true;
  }
};
typedef WiFiClient NetworkClient;
class WiFiClientSecure : public WiFiClient { public: void setInsecure() {} void setCACert(const char*) {} };

// ---- WiFi station on the virtual network ----
class WiFiClass {
 public:
  wl_status_t status() { return st; }
  wl_status_t begin(const char* ssid = nullptr, const char* = nullptr, int32_t = 0, const uint8_t* = nullptr, bool = true) {
    if (ssid) ssidName = ssid;
    want = true; st = WL_DISCONNECTED; connectAt = millis() + 900; fire(ARDUINO_EVENT_WIFI_STA_START);
    return st;
  }
  bool disconnect(bool = false, bool = false) {
    bool was = st == WL_CONNECTED; want = false; st = WL_DISCONNECTED;
    if (was) { arduino_event_info_t i{}; i.wifi_sta_disconnected.reason = WIFI_REASON_ASSOC_LEAVE; fire(ARDUINO_EVENT_WIFI_STA_DISCONNECTED, i); }
    return true;
  }
  bool reconnect() { begin(); return true; }
  bool mode(wifi_mode_t m) { md = m; return true; }
  wifi_mode_t getMode() { return md; }
  bool setTxPower(wifi_power_t) { return true; }
  bool setSleep(bool) { return true; }
  bool setAutoReconnect(bool v) { autoRe = v; return true; }
  bool getAutoReconnect() { return autoRe; }
  bool setHostname(const char* h) { if (h) host = h; return true; }
  const char* getHostname() { return host.c_str(); }
  bool config(IPAddress, IPAddress, IPAddress, IPAddress = IPAddress(), IPAddress = IPAddress()) { return true; }
  void persistent(bool) {}
  bool isConnected() { return st == WL_CONNECTED; }
  IPAddress localIP() { return st == WL_CONNECTED ? IPAddress(10, 42, 0, (uint8_t)(10 + simide_twin_index)) : IPAddress(); }
  IPAddress gatewayIP() { return IPAddress(10, 42, 0, 1); }
  IPAddress subnetMask() { return IPAddress(255, 255, 255, 0); }
  IPAddress dnsIP(uint8_t = 0) { return IPAddress(10, 42, 0, 1); }
  String macAddress() { char b[18]; snprintf(b, sizeof b, "24:0A:C4:00:00:%02X", (unsigned)(0x10 + simide_twin_index)); return String(b); }
  uint8_t* macAddress(uint8_t* m) { uint8_t v[6] = {0x24, 0x0A, 0xC4, 0, 0, (uint8_t)(0x10 + simide_twin_index)}; memcpy(m, v, 6); return m; }
  String SSID() { return st == WL_CONNECTED ? String(ssidName.c_str()) : String(); }
  int8_t RSSI() { return st == WL_CONNECTED ? -58 : 0; }
  uint8_t channel() { return 6; }
  int16_t scanNetworks(bool = false, bool = false) { return 1; }
  String SSID(uint8_t) { return String("SimIDE-LAN"); }
  int32_t RSSI(uint8_t) { return -58; }
  bool softAP(const char* s, const char* = nullptr, int = 1, int = 0, int = 4) { if (s) apName = s; return true; }
  IPAddress softAPIP() { return IPAddress(192, 168, 4, 1); }
  bool softAPdisconnect(bool = false) { return true; }
  uint8_t softAPgetStationNum() { return 0; }
  int hostByName(const char* h, IPAddress& ip) { if (simide_is_local_host(h)) { ip = IPAddress(127, 0, 0, 1); return 1; } return 0; }
  int onEvent(WiFiEventCb cb, arduino_event_id_t e = ARDUINO_EVENT_MAX) { cbs.push_back({cb, nullptr, nullptr, e}); return (int)cbs.size(); }
  int onEvent(WiFiEventSysCb cb, arduino_event_id_t e = ARDUINO_EVENT_MAX) { cbs.push_back({nullptr, cb, nullptr, e}); return (int)cbs.size(); }
  int onEvent(WiFiEventFuncCb cb, arduino_event_id_t e = ARDUINO_EVENT_MAX) { cbs.push_back({nullptr, nullptr, cb, e}); return (int)cbs.size(); }
  void removeEvent(int) {}
  void tick() {
    unsigned long now = millis();
    if (st == WL_CONNECTED && !simide_net_up) {
      st = WL_CONNECTION_LOST;
      arduino_event_info_t i{}; i.wifi_sta_disconnected.reason = WIFI_REASON_BEACON_TIMEOUT;
      fire(ARDUINO_EVENT_WIFI_STA_DISCONNECTED, i);
      st = WL_DISCONNECTED;
      if (autoRe) connectAt = now + 2000;
    }
    if (want && st != WL_CONNECTED && simide_net_up && connectAt && (long)(now - connectAt) >= 0) {
      st = WL_CONNECTED; connectAt = 0;
      fire(ARDUINO_EVENT_WIFI_STA_CONNECTED);
      fire(ARDUINO_EVENT_WIFI_STA_GOT_IP);
      simide_emit("{\"ev\":\"wifi\",\"status\":\"connected\",\"ip\":" + simide_json_str(localIP().toString().s) + "}");
    }
  }
 private:
  struct Cb { WiFiEventCb a; WiFiEventSysCb b; WiFiEventFuncCb c; arduino_event_id_t only; };
  std::vector<Cb> cbs;
  wl_status_t st = WL_IDLE_STATUS;
  wifi_mode_t md = WIFI_STA;
  bool want = false, autoRe = true;
  unsigned long connectAt = 0;
  std::string ssidName = "SimIDE-LAN", host = "esp32", apName;
  void fire(arduino_event_id_t e, arduino_event_info_t i = arduino_event_info_t{}) {
    for (auto& c : cbs) {
      if (c.only != ARDUINO_EVENT_MAX && c.only != e) continue;
      if (c.a) c.a(e); else if (c.b) c.b(e, i); else if (c.c) c.c(e, i);
    }
  }
};
inline WiFiClass WiFi;
inline bool simide_wifi_ticker_registered = simide_add_ticker([] { WiFi.tick(); });
