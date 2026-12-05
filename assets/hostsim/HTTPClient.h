// SimIDE host shim (P135, TWIN-ALL): HTTP client for the firmware twin. Requests to this computer (127.0.0.1 /
// localhost, e.g. a dashboard running in SimIDE) are really sent; any other host is refused without contacting it
// (only the host name is reported, never the path or query — tokens stay private).
#pragma once
#include "WiFi.h"
#define HTTPC_ERROR_CONNECTION_REFUSED (-1)
#define HTTPC_ERROR_SEND_HEADER_FAILED (-2)
#define HTTPC_ERROR_NOT_CONNECTED (-4)
#define HTTPC_ERROR_CONNECTION_LOST (-5)
#define HTTPC_ERROR_READ_TIMEOUT (-11)
#define HTTP_CODE_OK 200
#define HTTP_CODE_NOT_FOUND 404
class HTTPClient {
 public:
  bool begin(WiFiClient&, const String& url) { return parse(url.s); }
  bool begin(const String& url) { return parse(url.s); }
  bool begin(WiFiClient&, const char* host, uint16_t port, const String& uri = "/") { return parse(std::string("http://") + host + ":" + std::to_string(port) + uri.s); }
  void end() { hdrs.clear(); resp.clear(); }
  void setTimeout(uint16_t ms) { timeout = ms; }
  void setConnectTimeout(int32_t ms) { timeout = ms; }
  void setReuse(bool) {}
  void setUserAgent(const String&) {}
  void setFollowRedirects(int) {}
  void addHeader(const String& k, const String& v, bool = false, bool = true) { hdrs += k.s + ": " + v.s + "\r\n"; }
  int GET() { return request("GET", ""); }
  int POST(const String& body) { return request("POST", body.s); }
  int POST(const uint8_t* b, size_t n) { return request("POST", std::string((const char*)b, n)); }
  int PUT(const String& body) { return request("PUT", body.s); }
  int sendRequest(const char* m, const String& body = String()) { return request(m, body.s); }
  String getString() { return String(resp); }
  int getSize() { return (int)resp.size(); }
  static String errorToString(int e) {
    switch (e) {
      case HTTPC_ERROR_CONNECTION_REFUSED: return String("connection refused");
      case HTTPC_ERROR_NOT_CONNECTED: return String("not connected");
      case HTTPC_ERROR_READ_TIMEOUT: return String("read Timeout");
      default: return String("error");
    }
  }
 private:
  std::string host, path = "/", hdrs, resp;
  uint16_t port = 80;
  int32_t timeout = 5000;
  bool parse(const std::string& url) {
    std::string u = url;
    size_t p = u.find("://");
    if (p != std::string::npos) u = u.substr(p + 3);
    size_t sl = u.find('/');
    std::string hp = u.substr(0, sl);
    path = sl == std::string::npos ? "/" : u.substr(sl);
    size_t c = hp.rfind(':');
    host = hp.substr(0, c);
    port = c == std::string::npos ? (url.rfind("https", 0) == 0 ? 443 : 80) : (uint16_t)atoi(hp.c_str() + c + 1);
    return !host.empty();
  }
  int request(const char* m, const std::string& body) {
    resp.clear();
    if (WiFi.status() != WL_CONNECTED) return HTTPC_ERROR_NOT_CONNECTED;
    WiFiClient c;
    if (!c.connect(host.c_str(), port, timeout)) return HTTPC_ERROR_CONNECTION_REFUSED;
    std::string r = std::string(m) + " " + path + " HTTP/1.1\r\nHost: " + host + "\r\nConnection: close\r\n" + hdrs +
                    "Content-Length: " + std::to_string(body.size()) + "\r\n\r\n" + body;
    c.write((const uint8_t*)r.data(), r.size());
    std::string all;
    unsigned long t0 = millis();
    while (millis() - t0 < (unsigned long)timeout) {
      int ch = c.read();
      if (ch >= 0) { all += (char)ch; continue; }
      if (!c.connected()) break;
      delay(1);
    }
    c.stop();
    if (all.rfind("HTTP/", 0) != 0) return HTTPC_ERROR_READ_TIMEOUT;
    int code = atoi(all.c_str() + all.find(' ') + 1);
    size_t he = all.find("\r\n\r\n");
    resp = he == std::string::npos ? "" : all.substr(he + 4);
    return code;
  }
};
