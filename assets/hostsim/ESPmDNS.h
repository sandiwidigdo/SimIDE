// SimIDE host shim (P135): mDNS responder (name reported to SimIDE; the twin's web server is reached through SimIDE).
#pragma once
#include "WiFi.h"
class MDNSResponder {
 public:
  bool begin(const char* name) { if (name) simide_emit(std::string("{\"ev\":\"mdns\",\"name\":") + simide_json_str(name) + "}"); return true; }
  bool begin(const String& n) { return begin(n.c_str()); }
  void end() {}
  bool addService(const char*, const char*, uint16_t) { return true; }
  bool addService(const String&, const String&, uint16_t) { return true; }
  void addServiceTxt(const char*, const char*, const char*, const char*) {}
  void setInstanceName(const String&) {}
};
inline MDNSResponder MDNS;
