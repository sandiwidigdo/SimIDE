// SimIDE host shim: ESP32 Preferences (NVS) kept in memory for the life of the twin process (P132).
#pragma once
#include "Arduino.h"
#include <map>
class Preferences {
 public:
  bool begin(const char* ns, bool readOnly = false, const char* = nullptr) { (void)readOnly; space = ns ? ns : ""; return true; }
  void end() {}
  bool clear() { auto& m = store()[space]; m.clear(); return true; }
  bool remove(const char* k) { return store()[space].erase(k) > 0; }
  bool isKey(const char* k) { return store()[space].count(k) > 0; }
#define SIMIDE_PREF(T, Name) \
  size_t put##Name(const char* k, T v) { store()[space][k] = String((double)v, 6).s; return sizeof(T); } \
  T get##Name(const char* k, T d = 0) { auto& m = store()[space]; auto it = m.find(k); return it == m.end() ? d : (T)strtod(it->second.c_str(), nullptr); }
  SIMIDE_PREF(int8_t, Char) SIMIDE_PREF(uint8_t, UChar) SIMIDE_PREF(int16_t, Short) SIMIDE_PREF(uint16_t, UShort)
  SIMIDE_PREF(int32_t, Int) SIMIDE_PREF(uint32_t, UInt) SIMIDE_PREF(int32_t, Long) SIMIDE_PREF(uint32_t, ULong)
  SIMIDE_PREF(int64_t, Long64) SIMIDE_PREF(uint64_t, ULong64) SIMIDE_PREF(float, Float) SIMIDE_PREF(double, Double)
  SIMIDE_PREF(bool, Bool)
#undef SIMIDE_PREF
  size_t putString(const char* k, const String& v) { store()[space][k] = v.s; return v.length(); }
  String getString(const char* k, const String& d = String()) { auto& m = store()[space]; auto it = m.find(k); return it == m.end() ? d : String(it->second); }
 private:
  std::string space;
  static std::map<std::string, std::map<std::string, std::string>>& store() { static std::map<std::string, std::map<std::string, std::string>> s; return s; }
};
