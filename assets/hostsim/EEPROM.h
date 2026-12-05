// SimIDE host shim (P134): EEPROM kept in memory for the life of the twin process (4 KiB, erased = 0xFF).
#pragma once
#include "Arduino.h"
class EEPROMClass {
 public:
  EEPROMClass() { memset(mem, 0xFF, sizeof mem); }
  bool begin(size_t = 0) { return true; }
  bool commit() { return true; }
  void end() {}
  uint8_t read(int a) const { return (a >= 0 && a < (int)sizeof mem) ? mem[a] : 0xFF; }
  void write(int a, uint8_t v) { if (a >= 0 && a < (int)sizeof mem) mem[a] = v; }
  void update(int a, uint8_t v) { write(a, v); }
  template <typename T> T& get(int a, T& t) const { if (a >= 0 && a + (int)sizeof(T) <= (int)sizeof mem) memcpy(&t, mem + a, sizeof(T)); return t; }
  template <typename T> const T& put(int a, const T& t) { if (a >= 0 && a + (int)sizeof(T) <= (int)sizeof mem) memcpy(mem + a, &t, sizeof(T)); return t; }
  uint16_t length() const { return (uint16_t)sizeof mem; }
  uint8_t operator[](int a) const { return read(a); }
 private:
  uint8_t mem[4096];
};
inline EEPROMClass EEPROM;
