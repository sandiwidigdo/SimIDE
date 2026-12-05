// SimIDE host shim (P134): RTClib (DS3231 / DS1307 / PCF8523) — time = the host clock plus any rtc.adjust() offset;
// DS3231 temperature comes from SimIDE (Canvas), 25 °C by default.
#pragma once
#include "Arduino.h"
#include <ctime>
#include "simide_host.h"
class TimeSpan {
 public:
  TimeSpan(int32_t s = 0) : sec(s) {}
  TimeSpan(int16_t d, int8_t h, int8_t m, int8_t s) : sec(((int32_t)d * 24 + h) * 3600 + m * 60 + s) {}
  int16_t days() const { return sec / 86400; }
  int8_t hours() const { return sec / 3600 % 24; }
  int8_t minutes() const { return sec / 60 % 60; }
  int8_t seconds() const { return sec % 60; }
  int32_t totalseconds() const { return sec; }
  int32_t sec;
};
class DateTime {
 public:
  DateTime(uint32_t t = 946684800UL) : unix_s(t) { split(); }   // 2000-01-01
  DateTime(uint16_t y, uint8_t mo, uint8_t d, uint8_t h = 0, uint8_t mi = 0, uint8_t s = 0) {
    struct tm tmv = {}; tmv.tm_year = y - 1900; tmv.tm_mon = mo - 1; tmv.tm_mday = d; tmv.tm_hour = h; tmv.tm_min = mi; tmv.tm_sec = s;
    unix_s = (uint32_t)timegm(&tmv); split();
  }
  DateTime(const char* date, const char* time) {  // __DATE__ "Mmm dd yyyy", __TIME__ "hh:mm:ss"
    static const char* M = "JanFebMarAprMayJunJulAugSepOctNovDec";
    char mon[4] = {0}; int d = 1, y = 2000, h = 0, mi = 0, s = 0;
    sscanf(date, "%3s %d %d", mon, &d, &y); sscanf(time, "%d:%d:%d", &h, &mi, &s);
    const char* p = strstr(M, mon); *this = DateTime(y, p ? (uint8_t)((p - M) / 3 + 1) : 1, d, h, mi, s);
  }
  DateTime(const __FlashStringHelper* date, const __FlashStringHelper* time) : DateTime((const char*)date, (const char*)time) {}
  uint16_t year() const { return yy; }
  uint8_t month() const { return mo; }
  uint8_t day() const { return dd; }
  uint8_t hour() const { return hh; }
  uint8_t minute() const { return mi; }
  uint8_t second() const { return ss; }
  uint8_t dayOfTheWeek() const { return dow; }
  uint32_t unixtime() const { return unix_s; }
  uint32_t secondstime() const { return unix_s - 946684800UL; }
  bool isValid() const { return true; }
  DateTime operator+(const TimeSpan& t) const { return DateTime(unix_s + t.totalseconds()); }
  DateTime operator-(const TimeSpan& t) const { return DateTime(unix_s - t.totalseconds()); }
  TimeSpan operator-(const DateTime& o) const { return TimeSpan((int32_t)(unix_s - o.unix_s)); }
  bool operator<(const DateTime& o) const { return unix_s < o.unix_s; }
  bool operator>(const DateTime& o) const { return unix_s > o.unix_s; }
  bool operator==(const DateTime& o) const { return unix_s == o.unix_s; }
  bool operator!=(const DateTime& o) const { return unix_s != o.unix_s; }
  char* toString(char* buf) const { snprintf(buf, 20, "%04u-%02u-%02u %02u:%02u:%02u", yy, mo, dd, hh, mi, ss); return buf; }
  String timestamp() const { char b[24]; toString(b); b[10] = 'T'; return String(b); }
 private:
  uint32_t unix_s; uint16_t yy; uint8_t mo, dd, hh, mi, ss, dow;
  void split() { time_t t = (time_t)unix_s; struct tm g; gmtime_r(&t, &g); yy = g.tm_year + 1900; mo = g.tm_mon + 1; dd = g.tm_mday; hh = g.tm_hour; mi = g.tm_min; ss = g.tm_sec; dow = g.tm_wday; }
};
class RTC_Base {
 public:
  bool begin(void* = nullptr) { return true; }
  void adjust(const DateTime& dt) { offset = (int64_t)dt.unixtime() - (int64_t)hostLocal(); }
  DateTime now() { return DateTime((uint32_t)(hostLocal() + offset)); }
  bool lostPower() { return false; }
  bool isrunning() { return true; }
  float getTemperature() { return simide_has_temperature() ? simide_temperature_c() : 25.0f; }
  void disable32K() {}
  void clearAlarm(int) {}
  void writeSqwPinMode(int) {}
 private:
  int64_t offset = 0;
  static int64_t hostLocal() { time_t t = time(nullptr); struct tm l; localtime_r(&t, &l); return (int64_t)t + l.tm_gmtoff; }
};
class RTC_DS3231 : public RTC_Base {};
class RTC_DS1307 : public RTC_Base {};
class RTC_PCF8523 : public RTC_Base { public: bool initialized() { return true; } void start() {} };
class RTC_PCF8563 : public RTC_Base { public: void start() {} };
class RTC_Millis : public RTC_Base {};
