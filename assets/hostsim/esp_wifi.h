// SimIDE host shim (P135): ESP-IDF WiFi driver calls used by Arduino sketches (configuration kept in memory).
#pragma once
#include <cstdint>
#ifndef ESP_OK
typedef int esp_err_t;
#define ESP_OK 0
#define ESP_FAIL -1
#endif
typedef enum { WIFI_IF_STA = 0, WIFI_IF_AP = 1 } wifi_interface_t;
typedef enum { WIFI_PS_NONE = 0, WIFI_PS_MIN_MODEM = 1, WIFI_PS_MAX_MODEM = 2 } wifi_ps_type_t;
typedef struct { bool capable; bool required; } wifi_pmf_config_t;
typedef struct { uint8_t ssid[32]; uint8_t password[64]; uint8_t bssid_set; uint8_t bssid[6]; uint8_t channel; uint16_t listen_interval; wifi_pmf_config_t pmf_cfg; } wifi_sta_config_t;
typedef struct { uint8_t ssid[32]; uint8_t password[64]; uint8_t ssid_len; uint8_t channel; uint8_t max_connection; } wifi_ap_config_t;
typedef union { wifi_ap_config_t ap; wifi_sta_config_t sta; } wifi_config_t;
inline wifi_config_t& simide_wifi_cfg(int i) { static wifi_config_t c[2]; return c[i & 1]; }
inline esp_err_t esp_wifi_get_config(wifi_interface_t i, wifi_config_t* c) { if (c) *c = simide_wifi_cfg(i); return ESP_OK; }
inline esp_err_t esp_wifi_set_config(wifi_interface_t i, wifi_config_t* c) { if (c) simide_wifi_cfg(i) = *c; return ESP_OK; }
inline esp_err_t esp_wifi_set_ps(wifi_ps_type_t) { return ESP_OK; }
inline esp_err_t esp_wifi_set_max_tx_power(int8_t) { return ESP_OK; }
inline esp_err_t esp_wifi_get_max_tx_power(int8_t* p) { if (p) *p = 44; return ESP_OK; }
