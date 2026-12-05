// SimIDE host shim (P132, BLE-FW-1): ESP32 BLE (Bluedroid) server API. Characteristics live in a registry; SimIDE
// delivers dashboard writes ("ble_write" on stdin) to the characteristic's onWrite callback and forwards every
// notify()/indicate() as a {"ev":"notify"} event to the virtual BLE peripheral in the dashboard.
#pragma once
#include "Arduino.h"
#include "simide_host.h"
#include <vector>
#include <map>

class BLEServer;
class BLECharacteristic;
class BLEUUID {
 public:
  BLEUUID() {}
  BLEUUID(const char* u) : s(u ? u : "") { norm(); }
  BLEUUID(const std::string& u) : s(u) { norm(); }
  BLEUUID(const String& u) : s(u.s) { norm(); }
  BLEUUID(uint16_t u16) { char b[40]; snprintf(b, sizeof b, "0000%04x-0000-1000-8000-00805f9b34fb", u16); s = b; }
  std::string toString() const { return s; }
  bool equals(const BLEUUID& o) const { return s == o.s; }
  std::string s;
 private:
  void norm() { for (auto& c : s) c = (char)tolower((unsigned char)c); }
};
struct esp_ble_gatts_cb_param_t;
class BLEServerCallbacks {
 public:
  virtual ~BLEServerCallbacks() {}
  virtual void onConnect(BLEServer*) {}
  virtual void onConnect(BLEServer* s, esp_ble_gatts_cb_param_t*) { onConnect(s); }
  virtual void onDisconnect(BLEServer*) {}
  virtual void onDisconnect(BLEServer* s, esp_ble_gatts_cb_param_t*) { onDisconnect(s); }
  virtual void onMtuChanged(BLEServer*, esp_ble_gatts_cb_param_t*) {}
};
class BLECharacteristicCallbacks {
 public:
  virtual ~BLECharacteristicCallbacks() {}
  virtual void onWrite(BLECharacteristic*) {}
  virtual void onWrite(BLECharacteristic* c, esp_ble_gatts_cb_param_t*) { onWrite(c); }
  virtual void onRead(BLECharacteristic*) {}
  virtual void onRead(BLECharacteristic* c, esp_ble_gatts_cb_param_t*) { onRead(c); }
  virtual void onNotify(BLECharacteristic*) {}
  virtual void onSubscribe(BLECharacteristic*, uint16_t) {}
};
class BLEDescriptor {
 public:
  BLEDescriptor() {}
  explicit BLEDescriptor(const char*) {}
  explicit BLEDescriptor(BLEUUID) {}
  virtual ~BLEDescriptor() {}
  void setValue(const char*) {}
  void setValue(const uint8_t*, size_t) {}
};
class BLE2902 : public BLEDescriptor {
 public:
  void setNotifications(bool) {}
  void setIndications(bool) {}
  bool getNotifications() { return true; }
};

class BLECharacteristic {
 public:
  static const uint32_t PROPERTY_READ = 1 << 0, PROPERTY_WRITE = 1 << 1, PROPERTY_NOTIFY = 1 << 2, PROPERTY_BROADCAST = 1 << 3,
                        PROPERTY_INDICATE = 1 << 4, PROPERTY_WRITE_NR = 1 << 5;
  BLECharacteristic(const char* u, uint32_t p = 0) : uuid(u), props(p) { registry().push_back(this); }
  BLECharacteristic(BLEUUID u, uint32_t p = 0) : uuid(u), props(p) { registry().push_back(this); }
  void setCallbacks(BLECharacteristicCallbacks* c) { cb = c; }
  void addDescriptor(BLEDescriptor*) {}
  BLEUUID getUUID() { return uuid; }
  void setValue(const uint8_t* d, size_t n) { value.s.assign((const char*)d, n); }
  void setValue(const char* s) { value = String(s); }
  void setValue(const std::string& s) { value = String(s); }
  void setValue(const String& s) { value = s; }
  void setValue(uint16_t v) { setValue((const uint8_t*)&v, 2); }
  void setValue(uint32_t v) { setValue((const uint8_t*)&v, 4); }
  void setValue(int v) { setValue((const uint8_t*)&v, 4); }
  void setValue(float v) { setValue((const uint8_t*)&v, 4); }
  void setValue(double v) { setValue((const uint8_t*)&v, 8); }
  String getValue() { return value; }
  uint8_t* getData() { return (uint8_t*)value.s.data(); }
  size_t getLength() { return value.s.size(); }
  void notify(bool = true) { simide_emit(std::string("{\"ev\":\"notify\",\"uuid\":") + simide_json_str(uuid.s) + ",\"data\":" + simide_json_str(value.s) + "}"); if (cb) cb->onNotify(this); }
  void indicate() { notify(); }
  BLEUUID uuid;
  uint32_t props;
  String value;
  BLECharacteristicCallbacks* cb = nullptr;
  static std::vector<BLECharacteristic*>& registry() { static std::vector<BLECharacteristic*> r; return r; }
};
class BLEService {
 public:
  explicit BLEService(BLEUUID u) : uuid(u) {}
  BLECharacteristic* createCharacteristic(const char* u, uint32_t p) { return new BLECharacteristic(u, p); }
  BLECharacteristic* createCharacteristic(BLEUUID u, uint32_t p) { return new BLECharacteristic(u, p); }
  BLECharacteristic* getCharacteristic(const char* u) { BLEUUID x(u); for (auto* c : BLECharacteristic::registry()) if (c->uuid.equals(x)) return c; return nullptr; }
  void addCharacteristic(BLECharacteristic*) {}
  void start() {}
  void stop() {}
  BLEUUID getUUID() { return uuid; }
  BLEUUID uuid;
};
class BLEAdvertising {
 public:
  void addServiceUUID(const char*) {}
  void addServiceUUID(BLEUUID) {}
  void setScanResponse(bool) {}
  void setMinPreferred(uint16_t) {}
  void setMaxPreferred(uint16_t) {}
  void setMinInterval(uint16_t) {}
  void setMaxInterval(uint16_t) {}
  void setAppearance(uint16_t) {}
  void start() { simide_emit("{\"ev\":\"advertising\"}"); }
  void stop() {}
};
class BLEServer {
 public:
  void setCallbacks(BLEServerCallbacks* c) { cb = c; }
  BLEService* createService(const char* u) { return new BLEService(BLEUUID(u)); }
  BLEService* createService(BLEUUID u, uint32_t = 15, uint8_t = 0) { return new BLEService(u); }
  BLEAdvertising* getAdvertising();
  void startAdvertising() { getAdvertising()->start(); }
  uint32_t getConnectedCount() { return connected ? 1 : 0; }
  void disconnect(uint16_t) {}
  uint16_t getConnId() { return 0; }
  BLEServerCallbacks* cb = nullptr;
  bool connected = false;
  static BLEServer*& instance() { static BLEServer* s = nullptr; return s; }
};
class BLEDevice {
 public:
  static void init(const char* name) { simide_emit(std::string("{\"ev\":\"ble_init\",\"name\":") + simide_json_str(name ? name : "") + "}"); }
  static void init(const String& name) { init(name.c_str()); }
  static void setMTU(uint16_t) {}
  static void setPower(int, int = 0) {}
  static BLEServer* createServer() { if (!BLEServer::instance()) BLEServer::instance() = new BLEServer(); return BLEServer::instance(); }
  static BLEAdvertising* getAdvertising() { static BLEAdvertising a; return &a; }
  static void startAdvertising() { getAdvertising()->start(); }
  static void deinit(bool = false) {}
};
inline BLEAdvertising* BLEServer::getAdvertising() { return BLEDevice::getAdvertising(); }
#ifndef ESP_PWR_LVL_P9
#define ESP_PWR_LVL_P9 9
#endif
