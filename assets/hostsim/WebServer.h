// SimIDE host shim (P135, TWIN-ALL): ESP32 WebServer served for real on 127.0.0.1 (ephemeral port, reported to
// SimIDE as {"ev":"http_server","port":…,"requested":80}). One request per handleClient() call, like on the chip.
#pragma once
#include "WiFi.h"
#include <map>
#include <functional>
typedef enum { HTTP_ANY = 0, HTTP_GET = 1, HTTP_HEAD = 2, HTTP_POST = 3, HTTP_PUT = 4, HTTP_PATCH = 5, HTTP_DELETE = 6, HTTP_OPTIONS = 7 } HTTPMethod;
#define CONTENT_LENGTH_UNKNOWN ((size_t)-1)
class WebServer {
 public:
  typedef std::function<void(void)> THandlerFunction;
  explicit WebServer(int port = 80) : reqPort(port) {}
  void begin(uint16_t = 0) {
    lfd = socket(AF_INET, SOCK_STREAM, 0);
    int one = 1;
    setsockopt(lfd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
    sockaddr_in a{};
    a.sin_family = AF_INET; a.sin_addr.s_addr = htonl(INADDR_LOOPBACK); a.sin_port = 0;
    if (bind(lfd, (sockaddr*)&a, sizeof a) != 0 || listen(lfd, 8) != 0) { ::close(lfd); lfd = -1; return; }
    socklen_t l = sizeof a;
    getsockname(lfd, (sockaddr*)&a, &l);
    fcntl(lfd, F_SETFL, fcntl(lfd, F_GETFL) | O_NONBLOCK);
    simide_emit("{\"ev\":\"http_server\",\"port\":" + std::to_string(ntohs(a.sin_port)) + ",\"requested\":" + std::to_string(reqPort) + "}");
  }
  void close() { if (lfd >= 0) ::close(lfd); lfd = -1; }
  void stop() { close(); }
  void on(const String& uri, THandlerFunction fn) { routes.push_back({uri.s, HTTP_ANY, fn}); }
  void on(const String& uri, HTTPMethod m, THandlerFunction fn) { routes.push_back({uri.s, m, fn}); }
  void on(const String& uri, HTTPMethod m, THandlerFunction fn, THandlerFunction) { routes.push_back({uri.s, m, fn}); }
  void onNotFound(THandlerFunction fn) { notFound = fn; }
  void enableCORS(bool v = true) { cors = v; }
  void handleClient() {
    if (lfd < 0) return;
    int fd = ::accept(lfd, nullptr, nullptr);
    if (fd < 0) return;
    int fl = fcntl(fd, F_GETFL); fcntl(fd, F_SETFL, fl & ~O_NONBLOCK);
    struct timeval tv{2, 0};
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
    std::string req; char t[2048];
    while (req.find("\r\n\r\n") == std::string::npos && req.size() < 65536) { ssize_t k = recv(fd, t, sizeof t, 0); if (k <= 0) break; req.append(t, (size_t)k); }
    size_t he = req.find("\r\n\r\n");
    std::string head = he == std::string::npos ? req : req.substr(0, he), body = he == std::string::npos ? "" : req.substr(he + 4);
    size_t cl = 0;
    { size_t p = lower(head).find("content-length:"); if (p != std::string::npos) cl = strtoul(head.c_str() + p + 15, nullptr, 10); }
    while (body.size() < cl && body.size() < 1048576) { ssize_t k = recv(fd, t, sizeof t, 0); if (k <= 0) break; body.append(t, (size_t)k); }
    std::string line = head.substr(0, head.find("\r\n")), m = line.substr(0, line.find(' '));
    std::string target = line.size() > m.size() + 1 ? line.substr(m.size() + 1) : "/";
    target = target.substr(0, target.find(' '));
    method_ = m == "POST" ? HTTP_POST : m == "PUT" ? HTTP_PUT : m == "DELETE" ? HTTP_DELETE : m == "HEAD" ? HTTP_HEAD : m == "OPTIONS" ? HTTP_OPTIONS : m == "PATCH" ? HTTP_PATCH : HTTP_GET;
    path = target.substr(0, target.find('?'));
    argMap.clear(); argOrder.clear();
    if (target.find('?') != std::string::npos) parseArgs(target.substr(target.find('?') + 1));
    if (method_ == HTTP_POST && lower(head).find("application/x-www-form-urlencoded") != std::string::npos) parseArgs(body);
    plainBody = body;
    cfd = fd; sent = false; extraHeaders.clear(); contentLen = (size_t)-2;
    client_ = WiFiClient(fd);
    bool hit = false;
    for (auto& r : routes) if (r.uri == path && (r.m == HTTP_ANY || r.m == method_)) { r.fn(); hit = true; break; }
    if (!hit) { if (notFound) notFound(); else send(404, "text/plain", "Not found"); }
    if (!sent) send(200, "text/plain", "");
    ::close(fd); client_.fd = -1; cfd = -1;
  }
  void send(int code, const char* type = "text/plain", const String& content = String()) { send(code, String(type), content); }
  void send(int code, const String& type, const String& content) {
    if (cfd < 0 || sent) return;
    std::string h = "HTTP/1.1 " + std::to_string(code) + " " + reason(code) + "\r\nContent-Type: " + type.s + "\r\nConnection: close\r\n";
    if (cors) h += "Access-Control-Allow-Origin: *\r\n";
    for (auto& kv : extraHeaders) h += kv.first + ": " + kv.second + "\r\n";
    if (contentLen == (size_t)-2) h += "Content-Length: " + std::to_string(content.s.size()) + "\r\n";
    else if (contentLen != CONTENT_LENGTH_UNKNOWN) h += "Content-Length: " + std::to_string(contentLen) + "\r\n";
    h += "\r\n" + content.s;
    ::send(cfd, h.data(), h.size(), 0);
    sent = true;
  }
  void send_P(int code, const char* type, const char* content) { send(code, type, String(content)); }
  void sendContent(const String& c) { if (cfd >= 0) ::send(cfd, c.s.data(), c.s.size(), 0); }
  void sendContent(const char* c, size_t n) { if (cfd >= 0) ::send(cfd, c, n, 0); }
  void sendHeader(const String& k, const String& v, bool = false) { extraHeaders.push_back({k.s, v.s}); }
  void setContentLength(size_t n) { contentLen = n; }
  String arg(const String& n) { if (n.s == "plain") return String(plainBody); auto it = argMap.find(n.s); return it == argMap.end() ? String() : String(it->second); }
  String arg(int i) { return i >= 0 && i < (int)argOrder.size() ? String(argMap[argOrder[i]]) : String(); }
  String argName(int i) { return i >= 0 && i < (int)argOrder.size() ? String(argOrder[i]) : String(); }
  int args() { return (int)argOrder.size(); }
  bool hasArg(const String& n) { return n.s == "plain" ? !plainBody.empty() : argMap.count(n.s) > 0; }
  String uri() { return String(path); }
  HTTPMethod method() { return method_; }
  WiFiClient& client() { return client_; }
  String header(const String&) { return String(); }
  bool authenticate(const char*, const char*) { return true; }
  void requestAuthentication() {}
 private:
  struct Route { std::string uri; HTTPMethod m; THandlerFunction fn; };
  std::vector<Route> routes;
  THandlerFunction notFound;
  std::map<std::string, std::string> argMap;
  std::vector<std::string> argOrder;
  std::vector<std::pair<std::string, std::string>> extraHeaders;
  std::string path, plainBody;
  HTTPMethod method_ = HTTP_GET;
  int reqPort, lfd = -1, cfd = -1;
  bool sent = false, cors = false;
  size_t contentLen = (size_t)-2;
  WiFiClient client_;
  static std::string lower(std::string s) { for (auto& c : s) c = (char)tolower((unsigned char)c); return s; }
  static std::string dec(const std::string& s) {
    std::string o;
    for (size_t i = 0; i < s.size(); i++) {
      if (s[i] == '+') o += ' ';
      else if (s[i] == '%' && i + 2 < s.size()) { o += (char)strtol(s.substr(i + 1, 2).c_str(), nullptr, 16); i += 2; }
      else o += s[i];
    }
    return o;
  }
  void parseArgs(const std::string& q) {
    size_t p = 0;
    while (p <= q.size()) {
      size_t e = q.find('&', p);
      if (e == std::string::npos) e = q.size();
      std::string kv = q.substr(p, e - p);
      if (!kv.empty()) {
        size_t eq = kv.find('=');
        std::string k = dec(kv.substr(0, eq)), v = eq == std::string::npos ? "" : dec(kv.substr(eq + 1));
        if (!argMap.count(k)) argOrder.push_back(k);
        argMap[k] = v;
      }
      p = e + 1;
    }
  }
  static const char* reason(int c) {
    switch (c) { case 200: return "OK"; case 204: return "No Content"; case 302: return "Found"; case 400: return "Bad Request";
      case 404: return "Not Found"; case 500: return "Internal Server Error"; case 504: return "Gateway Timeout"; default: return "Status"; }
  }
};
