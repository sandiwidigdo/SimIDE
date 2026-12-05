// SimIDE host shim: DS18B20 driver (P132). Reads the temperature set on the Canvas DS18B20 part (via SimIDE);
// with no sensor on the Canvas it behaves like a disconnected probe (DEVICE_DISCONNECTED_C).
#pragma once
#include "Arduino.h"
#include "OneWire.h"
#include "simide_host.h"
#define DEVICE_DISCONNECTED_C -127
#define DEVICE_DISCONNECTED_F -196.6
#define DEVICE_DISCONNECTED_RAW -7040
typedef uint8_t DeviceAddress[8];
class DallasTemperature {
 public:
  DallasTemperature() {}
  explicit DallasTemperature(OneWire*) {}
  void setOneWire(OneWire*) {}
  void begin() {}
  uint8_t getDeviceCount() { return simide_has_temperature() ? 1 : 0; }
  uint8_t getDS18Count() { return getDeviceCount(); }
  void setResolution(uint8_t) {}
  void setResolution(const uint8_t*, uint8_t) {}
  void setWaitForConversion(bool) {}
  bool isConversionComplete() { return true; }
  void requestTemperatures() {}
  bool requestTemperaturesByIndex(uint8_t) { return true; }
  bool getAddress(uint8_t* a, uint8_t i) { if (!simide_has_temperature() || i) return false; memset(a, 0x28, 8); return true; }
  float getTempCByIndex(uint8_t i) { return (simide_has_temperature() && i == 0) ? simide_temperature_c() : DEVICE_DISCONNECTED_C; }
  float getTempFByIndex(uint8_t i) { float c = getTempCByIndex(i); return c <= DEVICE_DISCONNECTED_C ? DEVICE_DISCONNECTED_F : c * 1.8f + 32.0f; }
  float getTempC(const uint8_t*) { return getTempCByIndex(0); }
  float getTempF(const uint8_t*) { return getTempFByIndex(0); }
};
