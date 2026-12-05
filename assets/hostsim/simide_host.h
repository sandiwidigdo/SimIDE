// SimIDE host firmware twin: hooks between the library shims and simide_host_main.cpp (P132).
#pragma once
#include <string>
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
