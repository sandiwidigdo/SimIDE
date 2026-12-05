// SimIDE host shim (P134): I2C bus placeholder — devices on the bus (RTC, OLED) are modelled by their own shims.
#pragma once
#include "Arduino.h"
class TwoWire : public Stream {
 public:
  void begin() {}
  void begin(uint8_t) {}
  void begin(int sda, int scl, uint32_t f = 0) { (void)sda; (void)scl; (void)f; }
  void end() {}
  void setClock(uint32_t) {}
  void setWireTimeout(uint32_t = 25000, bool = false) {}
  bool getWireTimeoutFlag() { return false; }
  void clearWireTimeoutFlag() {}
  void beginTransmission(uint8_t) {}
  uint8_t endTransmission(bool = true) { return 0; }
  uint8_t requestFrom(uint8_t, uint8_t, uint8_t = 1) { return 0; }
  int available() override { return 0; }
  int read() override { return -1; }
  int peek() override { return -1; }
  size_t write(uint8_t) override { return 1; }
  using Print::write;
};
inline TwoWire Wire;
inline TwoWire Wire1;
