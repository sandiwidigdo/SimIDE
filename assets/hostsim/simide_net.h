// SimIDE host shim (FND-13): one small socket layer for the twin shims (WiFi.h, WebServer.h). POSIX sockets on
// macOS / Linux, Winsock on Windows — the shims call only these helpers, never the OS socket API directly.
#pragma once
#include <cstddef>
#include <cstdint>
#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef NOUSER
#define NOUSER  // winuser.h types (INPUT, …) clash with Arduino macros
#endif
#ifndef NOGDI
#define NOGDI
#endif
#pragma push_macro("INPUT")
#pragma push_macro("OUTPUT")
#pragma push_macro("DEFAULT")
#undef INPUT
#undef OUTPUT
#undef DEFAULT
#include <winsock2.h>
#include <ws2tcpip.h>
#pragma pop_macro("DEFAULT")
#pragma pop_macro("OUTPUT")
#pragma pop_macro("INPUT")
inline bool simide_net_init() {
  static bool ok = [] { WSADATA w; return WSAStartup(MAKEWORD(2, 2), &w) == 0; }();
  return ok;
}
inline void simide_sock_close(int fd) { closesocket((SOCKET)fd); }
inline void simide_sock_nonblock(int fd, bool on) { u_long v = on ? 1 : 0; ioctlsocket((SOCKET)fd, FIONBIO, &v); }
inline void simide_sock_timeout(int fd, int ms) {
  DWORD t = (DWORD)ms;
  setsockopt((SOCKET)fd, SOL_SOCKET, SO_RCVTIMEO, (const char*)&t, sizeof t);
  setsockopt((SOCKET)fd, SOL_SOCKET, SO_SNDTIMEO, (const char*)&t, sizeof t);
}
inline void simide_sock_reuse(int fd) { int one = 1; setsockopt((SOCKET)fd, SOL_SOCKET, SO_REUSEADDR, (const char*)&one, sizeof one); }
inline long simide_send(int fd, const void* b, size_t n) { return send((SOCKET)fd, (const char*)b, (int)n, 0); }
inline long simide_recv(int fd, void* b, size_t n) { return recv((SOCKET)fd, (char*)b, (int)n, 0); }
inline long simide_recv_nowait(int fd, void* b, size_t n) {
  simide_sock_nonblock(fd, true);
  long k = recv((SOCKET)fd, (char*)b, (int)n, 0);
  simide_sock_nonblock(fd, false);
  return k;
}
inline int simide_socket() { simide_net_init(); SOCKET s = socket(AF_INET, SOCK_STREAM, 0); return s == INVALID_SOCKET ? -1 : (int)s; }
inline int simide_accept(int lfd) { SOCKET s = accept((SOCKET)lfd, nullptr, nullptr); return s == INVALID_SOCKET ? -1 : (int)s; }
#else
#include <sys/socket.h>
#include <sys/time.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <fcntl.h>
#include <cerrno>
inline bool simide_net_init() { return true; }
inline void simide_sock_close(int fd) { ::close(fd); }
inline void simide_sock_nonblock(int fd, bool on) {
  int fl = fcntl(fd, F_GETFL);
  fcntl(fd, F_SETFL, on ? (fl | O_NONBLOCK) : (fl & ~O_NONBLOCK));
}
inline void simide_sock_timeout(int fd, int ms) {
  struct timeval tv{ms / 1000, (ms % 1000) * 1000};
  setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
  setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
}
inline void simide_sock_reuse(int fd) { int one = 1; setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one); }
inline long simide_send(int fd, const void* b, size_t n) { return (long)::send(fd, b, n, 0); }
inline long simide_recv(int fd, void* b, size_t n) { return (long)::recv(fd, b, n, 0); }
inline long simide_recv_nowait(int fd, void* b, size_t n) { return (long)::recv(fd, b, n, MSG_DONTWAIT); }
inline int simide_socket() { return ::socket(AF_INET, SOCK_STREAM, 0); }
inline int simide_accept(int lfd) { return ::accept(lfd, nullptr, nullptr); }
#endif
