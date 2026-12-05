// SimIDE host shim (P135): ESP-IDF system calls (reset reason = power-on, heap numbers nominal).
#pragma once
#include <cstdint>
#include "esp_mac.h"
typedef enum { ESP_RST_UNKNOWN = 0, ESP_RST_POWERON, ESP_RST_EXT, ESP_RST_SW, ESP_RST_PANIC, ESP_RST_INT_WDT, ESP_RST_TASK_WDT,
               ESP_RST_WDT, ESP_RST_DEEPSLEEP, ESP_RST_BROWNOUT, ESP_RST_SDIO } esp_reset_reason_t;
inline esp_reset_reason_t esp_reset_reason() { return ESP_RST_POWERON; }
inline uint32_t esp_get_free_heap_size() { return 180000; }
inline uint32_t esp_get_minimum_free_heap_size() { return 150000; }
void esp_restart();
