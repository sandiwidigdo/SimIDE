// SimIDE host shim: OneWire bus placeholder (P132). The temperature comes from the Canvas DS18B20 part.
#pragma once
#include "Arduino.h"
class OneWire {
 public:
  OneWire() {}
  explicit OneWire(uint8_t p) : pin(p) {}
  void begin(uint8_t p) { pin = p; }
  uint8_t reset() { return 1; }
  void write(uint8_t, uint8_t = 0) {}
  uint8_t read() { return 0; }
  void reset_search() {}
  bool search(uint8_t*) { return false; }
  uint8_t pin = 0;
};
