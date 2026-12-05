// SimIDE host shim (P135): MAC address of the twin (24:0A:C4:00:00:<10 + twin index>).
#pragma once
#include <cstdint>
#include "simide_host.h"
#ifndef ESP_OK
typedef int esp_err_t;
#define ESP_OK 0
#define ESP_FAIL -1
#endif
typedef enum { ESP_MAC_WIFI_STA = 0, ESP_MAC_WIFI_SOFTAP, ESP_MAC_BT, ESP_MAC_ETH } esp_mac_type_t;
inline esp_err_t esp_read_mac(uint8_t* m, esp_mac_type_t t) { uint8_t v[6] = {0x24, 0x0A, 0xC4, 0, 0, (uint8_t)(0x10 + simide_twin_index + (int)t)}; for (int i = 0; i < 6; i++) m[i] = v[i]; return ESP_OK; }
inline esp_err_t esp_efuse_mac_get_default(uint8_t* m) { return esp_read_mac(m, ESP_MAC_WIFI_STA); }
