// SimIDE host firmware twin: hooks between the library shims and simide_host_main.cpp (P132).
#pragma once
#include <string>
#include <ctime>
// FND-13: portable time helpers — localtime_r/gmtime_r/tm_gmtoff are POSIX only (the Windows CRT has *_s and no
// tm_gmtoff), so every shim converts time through these and the twin builds on macOS, Linux and Windows.
inline void simide_localtime(time_t t, struct tm* out) {
#ifdef _WIN32
  localtime_s(out, &t);
#else
  localtime_r(&t, out);
#endif
}
inline void simide_gmtime(time_t t, struct tm* out) {
#ifdef _WIN32
  gmtime_s(out, &t);
#else
  gmtime_r(&t, out);
#endif
}
// UTC broken-down time -> time_t (timegm is not in the Windows CRT)
inline time_t simide_timegm(struct tm* t) {
#ifdef _WIN32
  return _mkgmtime(t);
#else
  return timegm(t);
#endif
}
// seconds east of UTC for the host's local time at t (what tm_gmtoff gives on POSIX)
inline long simide_utc_offset(time_t t) {
  struct tm l, g;
  simide_localtime(t, &l);
  simide_gmtime(t, &g);
  long d = (l.tm_hour - g.tm_hour) * 3600L + (l.tm_min - g.tm_min) * 60L + (l.tm_sec - g.tm_sec);
  int day = (l.tm_year - g.tm_year) ? (l.tm_year > g.tm_year ? 1 : -1) : (l.tm_yday - g.tm_yday);
  return d + day * 86400L;
}
void simide_emit(const std::string& json);          // one JSON event line on stdout
std::string simide_json_str(const std::string& s);  // quoted + escaped JSON string
float simide_temperature_c();                       // last temperature fed by SimIDE (NAN = no sensor)
bool simide_has_temperature();
// P135 (TWIN-ALL): shims register a function called on every loop pass / delay() (WiFi state machine, web server)
#include <vector>
inline std::vector<void (*)()>& simide_tickers() { static std::vector<void (*)()> t; return t; }
inline bool simide_add_ticker(void (*fn)()) { simide_tickers().push_back(fn); return true; }
extern bool simide_net_up;      // virtual network link (SimIDE stdin "N 0|1")
extern int simide_twin_index;   // index of this twin in the project (env SIMIDE_TWIN_INDEX), used for IP / ports
