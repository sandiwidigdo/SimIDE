/*
 * ====================================================================
 * ESP32-C3 WiFi BRIDGE - V13 (toleran: POST tiap 30 dtk + saat ada perubahan)
 * Perubahan V13 (Mega TIDAK berubah):
 *  - POST ke dashboard tiap 30 dtk (bukan tiap paket Mega 5 dtk), kecuali ada
 *    perubahan penting (pompa/flow/error/mode/override/alarm suhu) atau event WiFi.
 *  - Timeout HTTP 4 dtk connect / 5 dtk read.
 *  - Soft reset WiFi baru setelah 30x gagal kirim beruntun (dulu 8x).
 *  - /diag menampilkan send_throttled.
 *
 * (riwayat V11) ESP32-C3 WiFi BRIDGE - V11 (Anti-macet + NVS + Diagnosa + Log lengkap)
 * ====================================================================
 * Perubahan V11 (log untuk analisa; Mega TIDAK berubah):
 *  - Event GOT_IP membawa "down_s" = lama WiFi putus (detik, diukur ESP)
 *  - Tiap paket membawa "data_src": MEGA | HEARTBEAT (data basi) | DEFAULT (gl=0 palsu)
 *  - Tiap paket membawa "boot_count" dan "restart_why" (alasan restart terakhir)
 *  - safeRestart() menyimpan statistik WiFi ke NVS dulu (downtime tidak hilang)
 *  - Dokumen JSON 4096 -> 6144, reserve string 2048 (muat penuh + 10 event)
 *
 * Perubahan V10 (kompatibel dengan Mega 1 v22.1):
 *  - Buffer JSON 3072 -> 4096 (paket Mega v22 lebih besar), LINE_BUF 1600
 *  - wifi_events maks 10 per paket; sisanya tetap antre (tidak dibuang)
 *  - wifi_events lama dibuang sebelum diisi ulang (tidak dobel saat heartbeat)
 *
 * Akses ESP32 ini via: http://esp32ground.local
 * Diagnosa cepat     : http://esp32ground.local/diag
 *
 * Perubahan V7 dibanding V6 (struktur & command dashboard TIDAK berubah):
 *
 *  1. AMBANG DISIMPAN PERMANEN (NVS / Preferences)
 *     - Ambang kipas, ambang alarm overheat, dan mode kipas tidak lagi
 *       kembali ke default (55 / 60 / AUTO) setelah ESP restart.
 *
 *  2. LOOP TIDAK BOLEH MACET
 *     - Reconnect WiFi non-blocking (tanpa delay/while panjang).
 *     - Timeout HTTP diperpendek (connect 2 s, read 2.5 s) + backoff
 *       kalau server tidak terjangkau.
 *     - UART dari Mega dibaca ke buffer char[] tetap; kalau menumpuk,
 *       HANYA paket TERBARU yang dikirim (backlog tidak di-POST satu-satu).
 *
 *  3. MEMORI JSON
 *     - Dokumen JSON 1024 -> 2048 byte, cek overflowed().
 *     - Field ESP32 (suhu/kipas/alarm) di-refresh juga pada heartbeat.
 *
 *  4. DIAGNOSA
 *     - Payload ke dashboard: wifi_rssi, esp_heap, esp_uptime,
 *       reset_reason, mega_data_age_s.
 *     - Endpoint GET /diag + log serial berkala (alasan putus WiFi,
 *       jumlah kirim gagal, paket digabung, reset reason, dll).
 *     - Alasan restart yang dilakukan firmware sendiri disimpan di NVS.
 * ====================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <esp_wifi.h>
#include <esp_mac.h>
#include <esp_system.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <time.h>        // untuk NTP & localtime
#include <sys/time.h>    // untuk gettimeofday

WebServer server(80);
Preferences prefs;

// ============================================================
//  KONFIGURASI WIFI
// ============================================================
const char* ssid = "scn@mlw-wh";
const char* password = "SCNkst89";

// TX power WiFi. Sengaja rendah (8.5 dBm) sejak V6 supaya chip tidak
// terlalu panas / koneksi stabil di board ini. Kalau RSSI di /diag
// lemah (< -75 dBm), coba naikkan: WIFI_POWER_11dBm / WIFI_POWER_13dBm.
#define WIFI_TX_POWER  WIFI_POWER_11dBm

// ============================================================
//  KONFIGURASI NTP (untuk reset counter harian/mingguan)
// ============================================================
const char* ntpServer1   = "pool.ntp.org";
const char* ntpServer2   = "time.google.com";
const long  gmtOffset_sec = 7 * 3600;   // WIB = UTC+7
const int   daylightOffset_sec = 0;
bool ntpSynced = false;
unsigned long lastNtpSync = 0;
const unsigned long NTP_SYNC_INTERVAL = 3600000UL;  // 1 jam

// ============================================================
//  KONFIGURASI WEB SERVER (dashboard)
// ============================================================
const char* serverUrl = "http://172.29.40.118:5000/api/data";
const char* statusUrl = "http://172.29.40.118:5000/api/status";

// ============================================================
//  KONFIGURASI NODE
// ============================================================
const char* nodeId   = "ESP32_1";
const char* location = "GROUND_TANK";
const char* MDNS_HOSTNAME = "esp32ground";

// ============================================================
//  KONFIGURASI UART (ke Mega 1)
// ============================================================
#define RX_PIN 4
#define TX_PIN 3

// ============================================================
//  KONFIGURASI KIPAS PANEL
// ============================================================
#define FAN_RELAY_PIN   6

// Polaritas output kipas
//   FAN_ACTIVE_HIGH -> MOSFET LR7843 / modul MOSFET aktif-HIGH (recommended)
//   FAN_ACTIVE_LOW  -> Relay mekanik aktif-LOW
#define FAN_ACTIVE_HIGH

#ifdef FAN_ACTIVE_HIGH
    #define FAN_ON_LEVEL   HIGH
    #define FAN_OFF_LEVEL  LOW
#else
    #define FAN_ON_LEVEL   LOW
    #define FAN_OFF_LEVEL  HIGH
#endif

// Nilai DEFAULT (dipakai kalau NVS masih kosong). Nilai aktual dibaca dari NVS.
const float DEFAULT_FAN_THRESHOLD   = 55.0;
const float DEFAULT_ALARM_THRESHOLD = 60.0;

float ESP32_FAN_THRESHOLD = DEFAULT_FAN_THRESHOLD;   // °C - ambang mode AUTO kipas
const float FAN_HYSTERESIS = 3.0;                    // °C - cegah kipas flicker

String esp32_fan_mode = "AUTO";      // "AUTO" | "ON" | "OFF"
float  esp32_temp     = 0.0;
bool   esp32_temp_ok  = false;
bool   esp32_fan_on   = false;

// ============================================================
//  KONFIGURASI ALARM OVERHEAT
// ============================================================
float ESP32_TEMP_ALARM_THRESHOLD = DEFAULT_ALARM_THRESHOLD;  // °C
bool  esp32_temp_alarm = false;
bool  esp32_temp_alarm_ack = false;

const float ALARM_HYSTERESIS = 2.0;   // °C - alarm clear kalau suhu < threshold - histeresis

unsigned long lastTempRead = 0;
const unsigned long TEMP_READ_INTERVAL = 5000;
int tempFailCount = 0;
const int TEMP_FAIL_LIMIT = 3;

// ============================================================
//  PARAMETER KETAHANAN (anti-macet)
// ============================================================
const unsigned long SEND_INTERVAL           = 5000;     // heartbeat bila tak ada data Mega
const unsigned long WIFI_CHECK_INTERVAL     = 5000;
const unsigned long WIFI_DOWN_RESTART_MS    = 180000UL; // WiFi mati terus 3 menit -> restart
const unsigned long NO_SUCCESS_RESTART_MS   = 6000000UL; // 100 menit tak ada respon server -> restart
const uint32_t      LOW_HEAP_RESTART_BYTES  = 12000;    // heap bebas < ini -> restart
const int           SEND_FAIL_SOFT_RESET    = 30;       // gagal kirim beruntun -> reset WiFi stack
const unsigned long DIAG_PRINT_INTERVAL     = 30000;
const uint16_t      HTTP_CONNECT_TIMEOUT_MS = 4000;
const uint16_t      HTTP_READ_TIMEOUT_MS    = 5000;

// ============================================================
//  BUFFER UART (char[] tetap, anti fragmentasi heap)
// ============================================================
#define LINE_BUF_SIZE 1600
char lineBuf[LINE_BUF_SIZE];
int  lineLen = 0;
bool lineOverflow = false;
char tsBuf[12];                  // timestamp heartbeat (pointer tetap, tanpa alokasi baru)
char latestLine[LINE_BUF_SIZE];
bool hasLatestLine = false;

// ============================================================
//  VARIABLES
// ============================================================
unsigned long lastSend = 0;
unsigned long lastWiFiCheck = 0;
volatile bool wifiConnected = false;
String macAddress = "";

unsigned long lastRealDataTime = 0;
StaticJsonDocument<6144> lastKnownDoc;
StaticJsonDocument<6144> workDoc;
bool hasRealData = false;

volatile bool isConnecting = false;
volatile bool needMdnsRefresh = true;

unsigned long wifiDownSince = 0;
int  reconnectKicks = 0;

// ---- statistik / diagnosa ----
volatile uint8_t  lastDisconnectReason = 0;
volatile uint32_t wifiDrops = 0;
uint32_t wifiSoftResets = 0;
uint32_t sendOk = 0, sendRejected = 0, sendFail = 0, sendSkipped = 0;
int      sendFailStreak = 0;
unsigned long nextSendAllowed = 0;
unsigned long lastSuccessSend = 0;
unsigned long lastSoftReset = 0;
uint32_t droppedLines = 0, coalescedLines = 0, badFrames = 0;
uint32_t jsonErrors = 0, jsonOverflows = 0;
unsigned long lastDiagPrint = 0;
uint32_t bootCount = 0;

// ---- V13: throttle POST ke dashboard ----
const unsigned long MEGA_POST_INTERVAL_MS = 30000UL;   // POST rutin tiap 30 dtk
unsigned long lastMegaPost = 0;
uint32_t lastStateSig = 0;
bool havePostedOnce = false;
uint32_t sendThrottled = 0;
String lastRestartWhy = "-";
esp_reset_reason_t bootResetReason = ESP_RST_UNKNOWN;

// ============================================================
//  [WIFI STATS] Counter disconnect harian & downtime
// ============================================================
uint16_t wifiDiscCountToday  = 0;       // reset tiap tengah malam
uint16_t wifiDiscCountWeek   = 0;       // reset tiap Senin
uint32_t wifiDiscCountTotal  = 0;       // seumur hidup (NVS)
uint32_t wifiDownTotalS      = 0;       // total detik downtime hari ini
int16_t  wifiRssiMinToday    = 0;       // RSSI terburuk hari ini
int32_t  wifiRssiSumToday    = 0;       // untuk hitung rata-rata
uint16_t wifiRssiSampleCount = 0;
uint8_t  lastDayOfMonth      = 0;       // untuk deteksi ganti hari
uint8_t  lastDayOfWeek       = 0;       // untuk deteksi ganti minggu
uint16_t wifiDiscCountWeekPrev = 0;     // untuk rolling week (opsional)

// Untuk track downtime yang sedang berjalan
unsigned long wifiDownStartMs = 0;      // kapan mulai down (millis)
bool          wifiDownTracking = false; // sedang track downtime?

// Flag untuk simpan NVS (batasi write agar tidak cepat rusak)
bool wifiStatsDirty = false;
unsigned long lastWifiStatsSave = 0;
const unsigned long WIFI_STATS_SAVE_INTERVAL = 60000UL;  // 1 menit

// ============================================================
//  [WIFI STATS] Deteksi ganti hari/minggu -> reset counter
//  Butuh NTP sync. Kalau NTP belum sync, pakai fallback uptime 24 jam.
// ============================================================
unsigned long lastRolloverCheck = 0;
const unsigned long ROLLOVER_CHECK_INTERVAL = 60000UL;  // cek tiap 1 menit


// ============================================================
//  [WIFI EVENT LOG - Opsi C] Buffer event WiFi di RAM
//  Event disimpan lokal, dikirim ke server saat POST berikutnya
//  (termasuk setelah WiFi reconnect, jadi tidak ada yang hilang)
// ============================================================
#define WIFI_EVENT_BUF_MAX 50

struct WifiEventRec {
    uint32_t seq;              // nomor urut global
    uint32_t uptime_ms;        // millis() saat event
    uint8_t  type;             // 1=DISCONNECTED, 3=BOOT, 4=GOT_IP
    uint8_t  reason;           // kode disconnect (kalau type=1)
    uint32_t down_s;           // lama putus (detik) pada GOT_IP; WIFI_DOWN_NA bila tidak ada
};
#define WIFI_DOWN_NA 0xFFFFFFFFUL

WifiEventRec wifiEventBuf[WIFI_EVENT_BUF_MAX];
volatile uint8_t wifiEventHead = 0;
volatile uint8_t wifiEventCount = 0;
volatile uint32_t wifiEventSeq = 0;
portMUX_TYPE wifiEventMux = portMUX_INITIALIZER_UNLOCKED;

// Simpan event ke buffer (dipanggil dari WiFiEvent handler)
void pushWifiEvent(uint8_t type, uint8_t reason, uint32_t down_s = WIFI_DOWN_NA) {
    portENTER_CRITICAL(&wifiEventMux);
    WifiEventRec& r = wifiEventBuf[wifiEventHead];
    r.seq = ++wifiEventSeq;
    r.uptime_ms = millis();
    r.type = type;
    r.reason = reason;
    r.down_s = down_s;
    wifiEventHead = (wifiEventHead + 1) % WIFI_EVENT_BUF_MAX;
    if (wifiEventCount < WIFI_EVENT_BUF_MAX) wifiEventCount++;
    portEXIT_CRITICAL(&wifiEventMux);
}

// Maksimum event yang ditempel per paket (menjaga dokumen JSON tidak overflow)
#define MAX_WIFI_EVENTS_PER_POST 10

// Ambil sampai maxOut event TERLAMA. Event yang belum terambil TETAP di buffer
// dan ikut terkirim di paket berikutnya (V10: sebelumnya semua dikosongkan).
uint8_t drainWifiEvents(WifiEventRec* out, uint8_t maxOut) {
    uint8_t n = 0;
    portENTER_CRITICAL(&wifiEventMux);
    uint8_t cnt = wifiEventCount;
    uint8_t head = wifiEventHead;
    uint8_t start = (head - cnt + WIFI_EVENT_BUF_MAX) % WIFI_EVENT_BUF_MAX;
    for (uint8_t i = 0; i < cnt && n < maxOut; i++) {
        out[n++] = wifiEventBuf[(start + i) % WIFI_EVENT_BUF_MAX];
    }
    wifiEventCount = cnt - n;   // sisa tetap antre; head tidak diubah
    portEXIT_CRITICAL(&wifiEventMux);
    return n;
}

// Terjemahkan kode reason jadi teks
const char* wifiReasonStr(uint8_t r) {
    switch (r) {
        case 1:   return "UNSPECIFIED";
        case 2:   return "AUTH_EXPIRE";
        case 3:   return "AUTH_LEAVE";
        case 4:   return "ASSOC_EXPIRE";
        case 5:   return "ASSOC_TOOMANY";
        case 6:   return "NOT_AUTHED";
        case 7:   return "NOT_ASSOCED";
        case 8:   return "ASSOC_LEAVE";
        case 9:   return "ASSOC_NOT_AUTHED";
        case 15:  return "4WAY_TIMEOUT";
        case 16:  return "GROUPKEY_TIMEOUT";
        case 200: return "BEACON_TIMEOUT";
        case 201: return "NO_AP_FOUND";
        case 202: return "AUTH_FAIL";
        case 203: return "ASSOC_FAIL";
        case 204: return "HANDSHAKE_TIMEOUT";
        case 205: return "CONNECTION_FAIL";
        default:  return "UNKNOWN";
    }
}
// ============================================================
//  FORWARD DECLARATIONS
// ============================================================
void handleCommand();
void handleDownloadLog();
void handleDiag();
void processMEGAData(const char* raw);
bool sendToServer(JsonDocument& doc);
void sendDefaultData();
void fillEspFields(JsonDocument& doc);
String getTimestamp();
void setTsBuf();
// [WIFI STATS] forward declarations
void loadWifiStatsFromNVS();
void saveWifiStatsToNVS();
void maybeSaveWifiStats();
void checkWifiStatsRollover();
void updateRssiStats(int rssi);

// ============================================================
//  UTIL
// ============================================================
const char* resetReasonStr(esp_reset_reason_t r) {
    switch (r) {
        case ESP_RST_POWERON:  return "POWERON";
        case ESP_RST_EXT:      return "EXT";
        case ESP_RST_SW:       return "SW";
        case ESP_RST_PANIC:    return "PANIC";
        case ESP_RST_INT_WDT:  return "INT_WDT";
        case ESP_RST_TASK_WDT: return "TASK_WDT";
        case ESP_RST_WDT:      return "WDT";
        case ESP_RST_DEEPSLEEP:return "DEEPSLEEP";
        case ESP_RST_BROWNOUT: return "BROWNOUT";
        case ESP_RST_SDIO:     return "SDIO";
        default:               return "UNKNOWN";
    }
}

// Restart yang dipicu firmware sendiri: alasan disimpan ke NVS
void safeRestart(const char* why) {
    Serial.printf("🔄 Restart ESP32: %s\n", why);
    prefs.putString("rstWhy", why);
    // V11: bila WiFi sedang putus, masukkan durasi berjalan ke total lalu simpan,
    // supaya downtime sebelum restart tidak hilang.
    if (wifiDownTracking) {
        wifiDownTotalS += (millis() - wifiDownStartMs) / 1000;
        wifiDownTracking = false;
    }
    saveWifiStatsToNVS();
    delay(300);
    ESP.restart();
}

// ============================================================
//  WIFI EVENT HANDLER
// ============================================================
void WiFiEvent(WiFiEvent_t event, WiFiEventInfo_t info) {
    switch (event) {
        case ARDUINO_EVENT_WIFI_STA_START:
            Serial.println("🔵 WiFi STA started");
            break;

        case ARDUINO_EVENT_WIFI_STA_CONNECTED:
            Serial.println("🔵 Connected to AP");
            break;

        case ARDUINO_EVENT_WIFI_STA_GOT_IP:
    Serial.print("🔵 Got IP: ");
    Serial.println(WiFi.localIP());
    wifiConnected = true;
    isConnecting = false;
    needMdnsRefresh = true;
    // Selesai track downtime -> tambahkan ke total
    if (wifiDownTracking) {
        unsigned long downSec = (millis() - wifiDownStartMs) / 1000;
        pushWifiEvent(4, 0, (uint32_t)downSec);   // 4 = GOT_IP + lama putus
        wifiDownTotalS += downSec;
        wifiDownTracking = false;
        wifiStatsDirty = true;
        Serial.printf("⏱️ Downtime WiFi tercatat: %lu s (total hari ini: %lu s)\n",
                      downSec, (unsigned long)wifiDownTotalS);
    } else {
        pushWifiEvent(4, 0);   // GOT_IP tanpa putus sebelumnya (mis. setelah boot)
    }
    break;

       case ARDUINO_EVENT_WIFI_STA_DISCONNECTED:
    lastDisconnectReason = info.wifi_sta_disconnected.reason;
    if (wifiConnected) {
        wifiDrops++;
        wifiDiscCountToday++;
        wifiDiscCountWeek++;
        wifiDiscCountTotal++;
        wifiStatsDirty = true;
        Serial.printf("🔴 WiFi Disconnected! reason=%u (%s) | total hari ini: %u, total: %u\n",
                      (unsigned)lastDisconnectReason,
                      wifiReasonStr(lastDisconnectReason),
                      wifiDiscCountToday, wifiDiscCountTotal);

        // Mulai track downtime
        if (!wifiDownTracking) {
            wifiDownStartMs = millis();
            wifiDownTracking = true;
        }
    }
    wifiConnected = false;
    isConnecting = false;
    pushWifiEvent(1, lastDisconnectReason);
    break;

        default:
            break;
    }
}


// ============================================================
//  PMF FIX
// ============================================================
void applyPMFFix() {
    if (WiFi.status() == WL_CONNECTED || WiFi.status() == WL_IDLE_STATUS) {
        wifi_config_t conf;
        if (esp_wifi_get_config(WIFI_IF_STA, &conf) == ESP_OK) {
            conf.sta.pmf_cfg.capable = true;
            conf.sta.pmf_cfg.required = false;
            if (esp_wifi_set_config(WIFI_IF_STA, &conf) == ESP_OK) {
                Serial.println("✓ PMF fix applied");
            }
        }
    }
}

// ============================================================
//  CONNECT WIFI (BLOCKING - HANYA DIPAKAI SAAT BOOT di setup())
// ============================================================
bool connectWiFi() {
    if (isConnecting) {
        Serial.println("⏳ WiFi is already connecting...");
        return false;
    }

    Serial.println("\n📡 Menyambungkan ke WiFi: " + String(ssid));

    WiFi.disconnect(true);
    delay(200);
    WiFi.mode(WIFI_STA);
    delay(200);

    WiFi.persistent(false);
    WiFi.setAutoReconnect(true);
    WiFi.setTxPower(WIFI_TX_POWER);

    applyPMFFix();
    esp_wifi_set_ps(WIFI_PS_NONE);

    Serial.print("Connecting");
    WiFi.begin(ssid, password);
    isConnecting = true;

    int maxAttempts = 30;
    int attempts = 0;

    while (WiFi.status() != WL_CONNECTED && attempts < maxAttempts) {
        delay(500);
        Serial.print(".");
        attempts++;
        if (attempts % 10 == 0) {
            Serial.println();
            Serial.print("   Status: ");
            switch(WiFi.status()) {
                case WL_IDLE_STATUS: Serial.println("IDLE"); break;
                case WL_NO_SSID_AVAIL: Serial.println("SSID NOT FOUND"); break;
                case WL_CONNECT_FAILED: Serial.println("CONNECT FAILED"); break;
                case WL_DISCONNECTED: Serial.println("DISCONNECTED"); break;
                default: Serial.println(WiFi.status()); break;
            }
        }
    }

    Serial.println();
    isConnecting = false;

    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("✅ WiFi Terhubung!");
        Serial.print("📡 IP: ");
        Serial.println(WiFi.localIP());
        Serial.print("📡 RSSI: ");
        Serial.print(WiFi.RSSI());
        Serial.println(" dBm");
        wifiConnected = true;
        return true;
    } else {
        Serial.println("❌ WiFi gagal terhubung!");
        wifiConnected = false;
        return false;
    }
}

// ============================================================
//  BACA SUHU + KONTROL KIPAS + CEK ALARM OVERHEAT
// ============================================================
void readEsp32TempAndControlFan() {
    float t = temperatureRead();

    if (isnan(t) || t < -10.0 || t > 120.0) {
        tempFailCount++;
        if (tempFailCount >= TEMP_FAIL_LIMIT) {
            esp32_temp_ok = false;
        }
    } else {
        tempFailCount = 0;
        esp32_temp_ok = true;
        esp32_temp = t;
    }

    // ===== Kontrol kipas sesuai mode =====
    bool newFanState = esp32_fan_on;

    if (esp32_fan_mode == "ON") {
        newFanState = true;
    } else if (esp32_fan_mode == "OFF") {
        newFanState = false;
    } else {  // AUTO
        if (!esp32_temp_ok) {
            // Sensor gagal -> jangan ubah state
        } else if (!esp32_fan_on && esp32_temp >= ESP32_FAN_THRESHOLD) {
            newFanState = true;
        } else if (esp32_fan_on && esp32_temp < (ESP32_FAN_THRESHOLD - FAN_HYSTERESIS)) {
            newFanState = false;
        }
    }

    if (newFanState != esp32_fan_on) {
        esp32_fan_on = newFanState;
        digitalWrite(FAN_RELAY_PIN, esp32_fan_on ? FAN_ON_LEVEL : FAN_OFF_LEVEL);
        Serial.printf("🌀 Kipas panel %s (mode %s, suhu %.1f C, thr %.1f C)\n",
                      esp32_fan_on ? "ON" : "OFF",
                      esp32_fan_mode.c_str(),
                      esp32_temp, ESP32_FAN_THRESHOLD);
    }

    // ===== Alarm overheat =====
    if (esp32_temp_ok) {
        if (!esp32_temp_alarm && esp32_temp >= ESP32_TEMP_ALARM_THRESHOLD) {
            esp32_temp_alarm = true;
            esp32_temp_alarm_ack = false;   // alarm baru -> reset ACK
            Serial.printf("🚨 ALARM OVERHEAT! Suhu chip %.1f C >= %.1f C\n",
                          esp32_temp, ESP32_TEMP_ALARM_THRESHOLD);
        }
        else if (esp32_temp_alarm && esp32_temp < (ESP32_TEMP_ALARM_THRESHOLD - ALARM_HYSTERESIS)) {
            esp32_temp_alarm = false;
            esp32_temp_alarm_ack = false;
            Serial.printf("✓ Alarm overheat CLEARED otomatis, suhu chip %.1f C\n", esp32_temp);
        }
    }
}

// ============================================================
//  SETUP
// ============================================================
void setup() {
    Serial.begin(115200);
    delay(1000);

    uint8_t mac[6];
    esp_read_mac(mac, ESP_MAC_WIFI_STA);
    char macStr[18];
    snprintf(macStr, sizeof(macStr), "%02X:%02X:%02X:%02X:%02X:%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
    macAddress = String(macStr);

    bootResetReason = esp_reset_reason();
    pushWifiEvent(3, 0);   // 3 = BOOT (event pertama tiap reboot)

    Serial.println("\n\n========================================");
    Serial.println("ESP32-C3 WiFi BRIDGE - V13");
    Serial.println("========================================");
    Serial.println("MAC Address: " + macAddress);
    Serial.println("Server URL: " + String(serverUrl));
    Serial.printf("Reset reason: %s\n", resetReasonStr(bootResetReason));

    // ---- NVS: muat ambang & mode kipas ----
    prefs.begin("cfg", false);
    ESP32_FAN_THRESHOLD        = prefs.getFloat("fanThr", DEFAULT_FAN_THRESHOLD);
    ESP32_TEMP_ALARM_THRESHOLD = prefs.getFloat("alarmThr", DEFAULT_ALARM_THRESHOLD);
    esp32_fan_mode             = prefs.getString("fanMode", "AUTO");
    if (esp32_fan_mode != "AUTO" && esp32_fan_mode != "ON" && esp32_fan_mode != "OFF") {
        esp32_fan_mode = "AUTO";
    }
    if (ESP32_FAN_THRESHOLD < 20 || ESP32_FAN_THRESHOLD > 90) ESP32_FAN_THRESHOLD = DEFAULT_FAN_THRESHOLD;
    if (ESP32_TEMP_ALARM_THRESHOLD < 40 || ESP32_TEMP_ALARM_THRESHOLD > 100) ESP32_TEMP_ALARM_THRESHOLD = DEFAULT_ALARM_THRESHOLD;

    bootCount = prefs.getUInt("boots", 0) + 1;
    prefs.putUInt("boots", bootCount);
    lastRestartWhy = prefs.getString("rstWhy", "-");
        // ---- [WIFI STATS] Muat counter dari NVS ----
    loadWifiStatsFromNVS();
    Serial.printf("✓ WiFi stats NVS: today=%u week=%u total=%u down=%lu s rssi_min=%d\n",
                  wifiDiscCountToday, wifiDiscCountWeek, wifiDiscCountTotal,
                  (unsigned long)wifiDownTotalS, wifiRssiMinToday);
    if (lastRestartWhy != "-") prefs.putString("rstWhy", "-");   // tampilkan sekali saja
    Serial.printf("✓ NVS: fan thr %.1f C, alarm thr %.1f C, mode %s (boot #%u, restart sebelumnya: %s)\n",
                  ESP32_FAN_THRESHOLD, ESP32_TEMP_ALARM_THRESHOLD, esp32_fan_mode.c_str(),
                  (unsigned)bootCount, lastRestartWhy.c_str());

    // Kipas panel
    pinMode(FAN_RELAY_PIN, OUTPUT);
    digitalWrite(FAN_RELAY_PIN, FAN_OFF_LEVEL);
    esp32_fan_on = false;
    #ifdef FAN_ACTIVE_HIGH
        Serial.println("✓ Kipas panel init - default OFF (aktif-HIGH)");
    #else
        Serial.println("✓ Kipas panel init - default OFF (aktif-LOW)");
    #endif
    Serial.printf("✓ Alarm overheat threshold: %.1f C (histeresis %.1f C)\n",
                  ESP32_TEMP_ALARM_THRESHOLD, ALARM_HYSTERESIS);
    readEsp32TempAndControlFan();   // baca suhu pertama kali, terapkan mode kipas tersimpan

    // UART ke Mega 1 (RX buffer diperbesar; harus sebelum begin)
    Serial1.setRxBufferSize(4096);
    Serial1.begin(19200, SERIAL_8N1, RX_PIN, TX_PIN);
    Serial.println("✓ UART Serial1 initialized");

    // WiFi
    WiFi.onEvent(WiFiEvent);   // didaftarkan SEKALI saja

    bool connected = false;
    int wifiRetry = 0;
    const int MAX_WIFI_RETRY = 3;

    while (!connected && wifiRetry < MAX_WIFI_RETRY) {
        connected = connectWiFi();
        wifiRetry++;
        if (!connected && wifiRetry < MAX_WIFI_RETRY) {
            Serial.println("⏳ Retry koneksi WiFi dalam 3 detik...");
            delay(3000);
        }
    }

    // ---- Setup NTP (di luar while, setelah WiFi connect) ----
    if (connected) {
        configTime(gmtOffset_sec, daylightOffset_sec, ntpServer1, ntpServer2);
        Serial.println("⏳ Sync NTP...");
        struct tm timeinfo;
        if (getLocalTime(&timeinfo, 10000)) {
            ntpSynced = true;
            lastNtpSync = millis();
            // Inisialisasi tanggal untuk rollover detection
            if (lastDayOfMonth == 0) lastDayOfMonth = timeinfo.tm_mday;
            if (lastDayOfWeek == 0)  lastDayOfWeek  = timeinfo.tm_wday;
            saveWifiStatsToNVS();
            Serial.printf("✓ NTP synced: %04d-%02d-%02d %02d:%02d:%02d (lastDay=%u, lastWeek=%u)\n",
                          timeinfo.tm_year + 1900, timeinfo.tm_mon + 1, timeinfo.tm_mday,
                          timeinfo.tm_hour, timeinfo.tm_min, timeinfo.tm_sec,
                          lastDayOfMonth, lastDayOfWeek);
        } else {
            Serial.println("⚠️ NTP sync gagal (akan retry di loop)");
        }
    }

    if (connected) {
        Serial.println("\n📡 Testing server connection...");
        WiFiClient testClient;
        HTTPClient http;
        http.begin(testClient, statusUrl);
        http.setConnectTimeout(HTTP_CONNECT_TIMEOUT_MS);
        http.setTimeout(3000);
        int code = http.GET();
        if (code > 0) {
            Serial.println("   ✅ Server RESPONDED! HTTP " + String(code));
        } else {
            Serial.println("   ❌ Server NOT RESPONDING! Error: " + http.errorToString(code));
        }
        http.end();
    } else {
        Serial.println("⚠️ WiFi GAGAL setelah " + String(MAX_WIFI_RETRY) + " percobaan!");
        Serial.println("   ESP akan tetap jalan, tapi akan mencoba reconnect di loop");
    }

    // mDNS dimulai dari loop() (handleMdns) begitu WiFi dapat IP

    server.on("/command", HTTP_POST, handleCommand);
    server.on("/download-log", HTTP_GET, handleDownloadLog);
    server.on("/diag", HTTP_GET, handleDiag);
    server.begin();
    Serial.println("✓ Web server aktif di port 80 (endpoint: /command, /download-log, /diag)");
    Serial.println("========================================\n");
}

// ============================================================
//  HANDLE COMMAND
// ============================================================
void handleCommand() {
    if (!server.hasArg("plain")) {
        server.send(400, "application/json",
            "{\"status\":\"error\",\"message\":\"no body\"}");
        return;
    }

    String body = server.arg("plain");
    StaticJsonDocument<256> cmdDoc;
    DeserializationError err = deserializeJson(cmdDoc, body);

    if (err || !cmdDoc.containsKey("command")) {
        server.send(400, "application/json",
            "{\"status\":\"error\",\"message\":\"invalid json\"}");
        return;
    }

    String command = cmdDoc["command"].as<String>();
    Serial.println("📥 Command dari dashboard: " + command);

    // ============================================================
    //  COMMAND LOKAL ESP32-C3 (TIDAK diteruskan ke Mega)
    // ============================================================

    // --- Mode kipas: AUTO / ON / OFF ---
    if (command == "ESP32_FAN:AUTO" || command == "ESP32_FAN:ON" || command == "ESP32_FAN:OFF") {
        String mode = command.substring(10);
        esp32_fan_mode = mode;
        prefs.putString("fanMode", mode);
        Serial.println("🌀 Mode kipas diset (disimpan): " + mode);
        readEsp32TempAndControlFan();
        server.send(200, "application/json",
            "{\"status\":\"success\",\"mode\":\"" + mode + "\"}");
        return;
    }

    // --- Set threshold kipas (mode AUTO) ---
    const char* FAN_THR_PREFIX = "ESP32_SET_TEMP:";
    if (command.startsWith(FAN_THR_PREFIX)) {
        float val = command.substring(strlen(FAN_THR_PREFIX)).toFloat();
        if (val < 20 || val > 90) {
            server.send(400, "application/json",
                "{\"status\":\"error\",\"message\":\"threshold 20-90 C\"}");
            return;
        }
        ESP32_FAN_THRESHOLD = val;
        prefs.putFloat("fanThr", val);
        Serial.printf("✅ Threshold kipas ESP32-C3 diset & disimpan: %.1f C\n", val);
        readEsp32TempAndControlFan();
        server.send(200, "application/json", "{\"status\":\"success\"}");
        return;
    }

    // --- Set threshold alarm overheat ---
    const char* ALARM_THR_PREFIX = "ESP32_SET_ALARM_TEMP:";
    if (command.startsWith(ALARM_THR_PREFIX)) {
        float val = command.substring(strlen(ALARM_THR_PREFIX)).toFloat();
        if (val < 40 || val > 100) {
            server.send(400, "application/json",
                "{\"status\":\"error\",\"message\":\"alarm threshold 40-100 C\"}");
            return;
        }
        ESP32_TEMP_ALARM_THRESHOLD = val;
        prefs.putFloat("alarmThr", val);
        Serial.printf("✅ Alarm overheat threshold diset & disimpan: %.1f C\n", val);
        readEsp32TempAndControlFan();
        server.send(200, "application/json", "{\"status\":\"success\"}");
        return;
    }

    // --- ACK alarm overheat (operator sudah tahu, sedang perbaiki) ---
    if (command == "ESP32_ACK_OVERHEAT") {
        if (!esp32_temp_alarm) {
            server.send(200, "application/json",
                "{\"status\":\"success\",\"message\":\"no active alarm\"}");
            return;
        }
        esp32_temp_alarm_ack = true;
        Serial.println("✅ Alarm overheat di-ACK oleh operator");
        server.send(200, "application/json", "{\"status\":\"success\"}");
        return;
    }

    // --- Query status cepat ---
    if (command == "GET_ESP32_STATUS") {
        String resp = "{\"status\":\"success\",\"temp\":" + String(esp32_temp, 1) +
                      ",\"temp_ok\":" + String(esp32_temp_ok ? 1 : 0) +
                      ",\"fan\":" + String(esp32_fan_on ? 1 : 0) +
                      ",\"mode\":\"" + esp32_fan_mode + "\"" +
                      ",\"threshold\":" + String(ESP32_FAN_THRESHOLD, 1) +
                      ",\"alarm\":" + String(esp32_temp_alarm ? 1 : 0) +
                      ",\"alarm_ack\":" + String(esp32_temp_alarm_ack ? 1 : 0) +
                      ",\"alarm_th\":" + String(ESP32_TEMP_ALARM_THRESHOLD, 1) + "}";
        server.send(200, "application/json", resp);
        return;
    }

    // ============================================================
    //  COMMAND LAIN -> TERUSKAN KE MEGA 1
    // ============================================================
    Serial1.println(command);
    server.send(200, "application/json", "{\"status\":\"success\"}");
}

// ============================================================
//  HANDLE DIAG  (GET /diag)
// ============================================================
void handleDiag() {
    StaticJsonDocument<1536> d;
    d["uptime_s"]            = millis() / 1000;
    d["boot_count"]          = bootCount;
    d["reset_reason"]        = resetReasonStr(bootResetReason);
    d["last_restart_why"]    = lastRestartWhy;
    d["heap_free"]           = ESP.getFreeHeap();
    d["heap_min"]            = ESP.getMinFreeHeap();
    d["wifi_connected"]      = (WiFi.status() == WL_CONNECTED) ? 1 : 0;
    d["rssi"]                = (WiFi.status() == WL_CONNECTED) ? WiFi.RSSI() : 0;
    d["wifi_drops"]          = (uint32_t)wifiDrops;
    d["last_disc_reason"]    = (uint32_t)lastDisconnectReason;
    d["wifi_soft_resets"]    = wifiSoftResets;
    d["send_ok"]             = sendOk;
    d["send_rejected"]       = sendRejected;
    d["send_fail"]           = sendFail;
    d["send_skipped"]        = sendSkipped;
    d["send_throttled"]      = sendThrottled;
    d["send_fail_streak"]    = sendFailStreak;
    d["last_success_s_ago"]  = (millis() - lastSuccessSend) / 1000;
    d["mega_data_age_s"]     = hasRealData ? (long)((millis() - lastRealDataTime) / 1000) : -1L;
    d["lines_coalesced"]     = coalescedLines;
    d["lines_dropped"]       = droppedLines;
    d["bad_frames"]          = badFrames;
    d["json_errors"]         = jsonErrors;
    d["json_overflows"]      = jsonOverflows;
    d["esp32_temp"]          = round(esp32_temp * 10) / 10.0;
    d["fan_on"]              = esp32_fan_on ? 1 : 0;
    d["fan_mode"]            = esp32_fan_mode;
    d["fan_thr"]             = ESP32_FAN_THRESHOLD;
    d["alarm_thr"]           = ESP32_TEMP_ALARM_THRESHOLD;
    d["wifi_disc_count_today"] = wifiDiscCountToday;
    d["wifi_disc_count_week"]  = wifiDiscCountWeek;
    d["wifi_disc_count_total"] = wifiDiscCountTotal;
    d["wifi_down_total_s"]     = wifiDownTotalS;
    d["wifi_rssi_min"]         = wifiRssiMinToday;
    d["wifi_rssi_avg"]         = (wifiRssiSampleCount > 0)
                                  ? (int)(wifiRssiSumToday / wifiRssiSampleCount) : 0;
    d["ntp_synced"]            = ntpSynced ? 1 : 0;
    time_t now = time(nullptr);
    struct tm* t = localtime(&now);
    char timebuf[32];
    strftime(timebuf, sizeof(timebuf), "%Y-%m-%d %H:%M:%S", t);
    d["rtc_time"]              = timebuf;
    String out;
    serializeJsonPretty(d, out);
    server.send(200, "application/json", out);
}

// ============================================================
//  HANDLE DOWNLOAD LOG
// ============================================================
void handleDownloadLog() {
    while (Serial1.available()) Serial1.read();
    lineLen = 0; lineOverflow = false; hasLatestLine = false;
    Serial1.println("DOWNLOAD_LOG");
    Serial.println("📤 Minta LOG.CSV dari Mega...");

    unsigned long startWait = millis();
    String line = "";
    long fileSize = -1;
    bool gotError = false;
    String errMsg = "";

    while (millis() - startWait < 5000) {
        if (Serial1.available()) {
            char c = (char)Serial1.read();
            if (c == '\n') {
                line.trim();
                if (line.startsWith("LOGSTART:")) {
                    fileSize = line.substring(9).toInt();
                    break;
                } else if (line.startsWith("LOGERROR:")) {
                    gotError = true;
                    errMsg = line.substring(9);
                    break;
                }
                line = "";
            } else if (c != '\r') {
                line += c;
            }
        }
    }

    if (gotError) {
        Serial.println("❌ Mega: " + errMsg);
        server.send(404, "application/json", "{\"status\":\"error\",\"message\":\"" + errMsg + "\"}");
        return;
    }
    if (fileSize < 0) {
        Serial.println("❌ Timeout menunggu Mega");
        server.send(504, "application/json", "{\"status\":\"error\",\"message\":\"Mega tidak merespon (timeout)\"}");
        return;
    }

    Serial.println("📥 Menerima LOG.CSV (" + String(fileSize) + " bytes)...");

    WiFiClient client = server.client();
    server.setContentLength(fileSize);
    server.send(200, "text/csv", "");

    long received = 0;
    unsigned long lastByteTime = millis();
    uint8_t buf[256];
    String tailWatch = "";
    while (received < fileSize && (millis() - lastByteTime < 5000)) {
        int avail = Serial1.available();
        if (avail > 0) {
            int toRead = min(avail, (int)sizeof(buf));
            toRead = min(toRead, (int)(fileSize - received));
            int n = Serial1.readBytes(buf, toRead);

            for (int i = 0; i < n; i++) tailWatch += (char)buf[i];
            if (tailWatch.length() > 20) tailWatch = tailWatch.substring(tailWatch.length() - 20);
            int logEndPos = tailWatch.indexOf("LOGEND");

            if (logEndPos >= 0) {
                int cutoff = n - (tailWatch.length() - logEndPos);
                if (cutoff > 0) client.write(buf, cutoff);
                received = fileSize;
                Serial.println(F("⚠️ [FIX] LOGEND terdeteksi lebih awal -- transfer dipotong"));
                break;
            }

            client.write(buf, n);
            received += n;
            lastByteTime = millis();
        }
    }

    unsigned long endWait = millis();
    String tail = "";
    while (millis() - endWait < 1000) {
        if (Serial1.available()) {
            char c = (char)Serial1.read();
            tail += c;
            if (tail.indexOf("LOGEND") >= 0) break;
        }
    }

    // buang sisa & reset buffer baris supaya paket JSON berikutnya bersih
    while (Serial1.available()) Serial1.read();
    lineLen = 0; lineOverflow = false; hasLatestLine = false;

    Serial.println("✓ Log file diteruskan (" + String(received) + "/" + String(fileSize) + " bytes)");
}

// ============================================================
//  BACA UART DARI MEGA -> simpan baris TERBARU saja
// ============================================================
void readMegaSerial() {
    while (Serial1.available()) {
        char c = (char)Serial1.read();
        if (c == '\n') {
            if (lineOverflow) {
                droppedLines++;
            } else if (lineLen >= 10) {
                lineBuf[lineLen] = '\0';
                if (hasLatestLine) coalescedLines++;   // paket lama ditimpa (loop sempat telat)
                memcpy(latestLine, lineBuf, lineLen + 1);
                hasLatestLine = true;
            }
            lineLen = 0;
            lineOverflow = false;
        } else if (c != '\r') {
            if (lineLen < LINE_BUF_SIZE - 1) {
                lineBuf[lineLen++] = c;
            } else {
                lineOverflow = true;
            }
        }
    }
}

// ============================================================
//  mDNS (dijalankan dari loop, bukan dari event handler)
// ============================================================
void handleMdns() {
    if (!needMdnsRefresh) return;
    if (WiFi.status() != WL_CONNECTED) return;
    needMdnsRefresh = false;

    MDNS.end();
    if (MDNS.begin(MDNS_HOSTNAME)) {
        MDNS.addService("http", "tcp", 80);
        Serial.print("✓ mDNS aktif! Akses via: http://");
        Serial.print(MDNS_HOSTNAME);
        Serial.println(".local");
    } else {
        Serial.println("✗ mDNS gagal start");
    }
}

// ============================================================
//  AUTO-RECONNECT WIFI (NON-BLOCKING)
// ============================================================
void handleWiFiReconnect() {
    if (millis() - lastWiFiCheck < WIFI_CHECK_INTERVAL) return;
    lastWiFiCheck = millis();

    if (WiFi.status() == WL_CONNECTED) {
        if (!wifiConnected) {
            wifiConnected = true;
            Serial.println("✅ WiFi connected!");
        }
        wifiDownSince = 0;
        reconnectKicks = 0;
        return;
    }

    // ---- WiFi sedang putus ----
    wifiConnected = false;
    if (wifiDownSince == 0) wifiDownSince = millis();
    reconnectKicks++;

    unsigned long downMs = millis() - wifiDownSince;
    Serial.printf("⚠️ WiFi putus %lu s (kick #%d, reason terakhir=%u)\n",
                  downMs / 1000, reconnectKicks, (unsigned)lastDisconnectReason);

    // Beri waktu auto-reconnect bekerja; jangan menendang tiap 5 detik
    if (reconnectKicks == 1 || reconnectKicks == 3) {
        WiFi.reconnect();                 // soft, langsung kembali
    } else if (reconnectKicks % 6 == 0) {
        WiFi.disconnect(false);           // tanpa mematikan radio
        WiFi.setTxPower(WIFI_TX_POWER);
        esp_wifi_set_ps(WIFI_PS_NONE);
        WiFi.begin(ssid, password);       // non-blocking, tiap ±30 detik
    }

    if (downMs > WIFI_DOWN_RESTART_MS) {
        safeRestart("WiFi putus > 3 menit");
    }
}

// ============================================================
//  HEALTH: log diagnosa, heap guard, watchdog "tak ada respon server"
// ============================================================
void handleHealth() {
    // Heap guard
    uint32_t freeHeap = ESP.getFreeHeap();
    if (freeHeap < LOW_HEAP_RESTART_BYTES) {
        safeRestart("heap rendah");
    }

        maybeSaveWifiStats();
    checkWifiStatsRollover();

    // Re-sync NTP tiap 1 jam (kalau WiFi UP)
    if (WiFi.status() == WL_CONNECTED &&
        (millis() - lastNtpSync > NTP_SYNC_INTERVAL)) {
        configTime(gmtOffset_sec, daylightOffset_sec, ntpServer1, ntpServer2);
        lastNtpSync = millis();
        // NTP sync otomatis di background oleh ESP-IDF
    }

    // Server tidak terjangkau berkali-kali padahal WiFi "connected" -> reset WiFi stack
    if (sendFailStreak >= SEND_FAIL_SOFT_RESET &&
        WiFi.status() == WL_CONNECTED &&
        millis() - lastSoftReset > 60000UL) {
        lastSoftReset = millis();
        wifiSoftResets++;
        sendFailStreak = 0;
        Serial.println("🔧 Server tidak terjangkau berulang -> reset WiFi stack");
        WiFi.disconnect(false);
        WiFi.begin(ssid, password);
    }

    // Lama sekali tidak ada respon dari server -> restart penuh
    if (millis() > NO_SUCCESS_RESTART_MS && millis() - lastSuccessSend > NO_SUCCESS_RESTART_MS) {
        safeRestart("tak ada respon server > 10 menit");
    }

    // Log diagnosa berkala
    if (millis() - lastDiagPrint >= DIAG_PRINT_INTERVAL) {
        lastDiagPrint = millis();
        Serial.printf("📊 DIAG up=%lus heap=%u/min%u rssi=%d wifi=%s drops=%u reason=%u "
              "ok=%u rej=%u fail=%u skip=%u streak=%d coalesced=%u dropped=%u bad=%u jerr=%u temp=%.1f\n",
                      millis() / 1000, (unsigned)freeHeap, (unsigned)ESP.getMinFreeHeap(),
                      (WiFi.status() == WL_CONNECTED) ? WiFi.RSSI() : 0,
                      (WiFi.status() == WL_CONNECTED) ? "UP" : "DOWN",
                      (unsigned)wifiDrops, (unsigned)lastDisconnectReason,
                      (unsigned)sendOk, (unsigned)sendRejected, (unsigned)sendFail, (unsigned)sendSkipped,
                      sendFailStreak, (unsigned)coalescedLines, (unsigned)droppedLines,
                      (unsigned)badFrames, (unsigned)jsonErrors, esp32_temp);

        // [WIFI STATS] Baris tambahan
        Serial.printf("📶 WIFI-STATS today=%u× week=%u× total=%u× down=%lus rssi_min=%d rssi_avg=%d ntp=%s\n",
                      wifiDiscCountToday, wifiDiscCountWeek, wifiDiscCountTotal,
                      (unsigned long)wifiDownTotalS,
                      wifiRssiMinToday,
                      (wifiRssiSampleCount > 0) ? (int)(wifiRssiSumToday / wifiRssiSampleCount) : 0,
                      ntpSynced ? "OK" : "NO");
    }
}

// ============================================================
//  [WIFI STATS] Simpan/muat counter ke NVS
// ============================================================
void saveWifiStatsToNVS() {
    prefs.putUShort("wDiscDay",    wifiDiscCountToday);
    prefs.putUShort("wDiscWeek",   wifiDiscCountWeek);
    prefs.putUInt  ("wDiscTotal",  wifiDiscCountTotal);
    prefs.putUInt  ("wDownTotal",  wifiDownTotalS);
    prefs.putShort ("wRssiMin",    wifiRssiMinToday);
    prefs.putUInt  ("wRssiSum",    (uint32_t)wifiRssiSumToday);
    prefs.putUShort("wRssiCnt",    wifiRssiSampleCount);
    prefs.putUChar ("wLastDay",    lastDayOfMonth);
    prefs.putUChar ("wLastWeek",   lastDayOfWeek);
    wifiStatsDirty = false;
    lastWifiStatsSave = millis();
}

void loadWifiStatsFromNVS() {
    wifiDiscCountToday  = prefs.getUShort("wDiscDay", 0);
    wifiDiscCountWeek   = prefs.getUShort("wDiscWeek", 0);
    wifiDiscCountTotal  = prefs.getUInt  ("wDiscTotal", 0);
    wifiDownTotalS      = prefs.getUInt  ("wDownTotal", 0);
    wifiRssiMinToday    = prefs.getShort ("wRssiMin", 0);
    wifiRssiSumToday    = (int32_t)prefs.getUInt("wRssiSum", 0);
    wifiRssiSampleCount = prefs.getUShort("wRssiCnt", 0);
    lastDayOfMonth      = prefs.getUChar ("wLastDay", 0);
    lastDayOfWeek       = prefs.getUChar ("wLastWeek", 0);
}

// Panggil dari loop, hemat NVS write
void maybeSaveWifiStats() {
    if (!wifiStatsDirty) return;
    if (millis() - lastWifiStatsSave < WIFI_STATS_SAVE_INTERVAL) return;
    saveWifiStatsToNVS();
}



void checkWifiStatsRollover() {
    if (millis() - lastRolloverCheck < ROLLOVER_CHECK_INTERVAL) return;
    lastRolloverCheck = millis();

    time_t now = time(nullptr);
    struct tm* t = localtime(&now);

    // Kalau NTP belum sync (tahun < 2024), pakai fallback: reset tiap 24 jam uptime
    if (t->tm_year + 1900 < 2024) {
        // Fallback: reset counter kalau uptime > 24 jam dan belum reset
        static unsigned long lastFallbackReset = 0;
        unsigned long uptime_s = millis() / 1000;
        if (uptime_s > 86400 && (uptime_s - lastFallbackReset) > 86400) {
            Serial.println("📅 [FALLBACK] Reset counter WiFi harian (24 jam uptime)");
            wifiDiscCountToday = 0;
            wifiDownTotalS     = 0;
            wifiRssiMinToday   = 0;
            wifiRssiSumToday   = 0;
            wifiRssiSampleCount = 0;
            lastFallbackReset = uptime_s;
            wifiStatsDirty = true;
            saveWifiStatsToNVS();
        }
        return;
    }

    uint8_t today = t->tm_mday;      // 1-31
    uint8_t dow   = t->tm_wday;      // 0=Minggu, 1=Senin, ...

    // ---- Ganti hari ----
    if (lastDayOfMonth != 0 && today != lastDayOfMonth) {
        Serial.printf("📅 Ganti hari: reset counter WiFi harian (kemarin: %u putus, %lu s down)\n",
                      wifiDiscCountToday, (unsigned long)wifiDownTotalS);
        wifiDiscCountToday  = 0;
        wifiDownTotalS      = 0;
        wifiRssiMinToday    = 0;
        wifiRssiSumToday    = 0;
        wifiRssiSampleCount = 0;
        wifiStatsDirty = true;
        saveWifiStatsToNVS();
    }
    lastDayOfMonth = today;

    // ---- Ganti minggu (Senin) ----
    if (lastDayOfWeek != 0 && dow == 1 && lastDayOfWeek != 1) {
        Serial.printf("📅 Ganti minggu: reset counter WiFi mingguan (minggu lalu: %u putus)\n",
                      wifiDiscCountWeek);
        wifiDiscCountWeek = 0;
        wifiStatsDirty = true;
        saveWifiStatsToNVS();
    }
    lastDayOfWeek = dow;
}

// ============================================================
//  [WIFI STATS] Update RSSI min/avg (dipanggil tiap heartbeat)
// ============================================================
void updateRssiStats(int rssi) {
    if (rssi == 0 || rssi > 0) return;   // RSSI harus negatif
    if (wifiRssiMinToday == 0 || rssi < wifiRssiMinToday) {
        wifiRssiMinToday = rssi;
    }
    wifiRssiSumToday += rssi;
    wifiRssiSampleCount++;
    wifiStatsDirty = true;
}

// ============================================================
//  LOOP
// ============================================================
void loop() {
    server.handleClient();

    if (millis() - lastTempRead >= TEMP_READ_INTERVAL) {
        lastTempRead = millis();
        readEsp32TempAndControlFan();
    }

    // Baca UART; hanya paket TERBARU yang diproses/dikirim
    readMegaSerial();
    if (hasLatestLine) {
        hasLatestLine = false;
        processMEGAData(latestLine);
    }

    // Heartbeat bila tidak ada data Mega
    if (millis() - lastSend >= SEND_INTERVAL) {
        lastSend = millis();
        if (millis() - lastRealDataTime >= SEND_INTERVAL) {
            if (hasRealData) {
                setTsBuf();
                lastKnownDoc["timestamp"] = (const char*)tsBuf;
                fillEspFields(lastKnownDoc);   // suhu/kipas/alarm ESP tetap segar
                lastKnownDoc["data_src"] = "HEARTBEAT";   // V11: data Mega basi
                Serial.println("\n💓 Heartbeat:");
                sendToServer(lastKnownDoc);
            } else {
                sendDefaultData();
            }
        }
    }

    handleWiFiReconnect();
    handleMdns();
    handleHealth();
    delay(1);
}

// ============================================================
//  ISI FIELD ESP32 (suhu, kipas, alarm, diagnosa) KE DOKUMEN JSON
// ============================================================
void fillEspFields(JsonDocument& doc) {
    doc["esp32_temp"]          = round(esp32_temp * 10) / 10.0;
    doc["esp32_temp_ok"]       = esp32_temp_ok ? 1 : 0;
    doc["esp32_fan_on"]        = esp32_fan_on ? 1 : 0;
    doc["esp32_fan_mode"]      = (esp32_fan_mode == "ON") ? "ON" : ((esp32_fan_mode == "OFF") ? "OFF" : "AUTO");
    doc["esp32_fan_threshold"] = round(ESP32_FAN_THRESHOLD * 10) / 10.0;
    doc["esp32_temp_alarm"]    = esp32_temp_alarm ? 1 : 0;
    doc["esp32_temp_alarm_ack"]= esp32_temp_alarm_ack ? 1 : 0;
    doc["esp32_temp_alarm_th"] = round(ESP32_TEMP_ALARM_THRESHOLD * 10) / 10.0;

    // Diagnosa
    int rssiNow = (WiFi.status() == WL_CONNECTED) ? WiFi.RSSI() : 0;
    doc["wifi_rssi"]       = rssiNow;
    doc["esp_heap"]        = ESP.getFreeHeap();
    doc["esp_uptime"]      = millis() / 1000;
    doc["reset_reason"]    = resetReasonStr(bootResetReason);
    doc["mega_data_age_s"] = hasRealData ? (long)((millis() - lastRealDataTime) / 1000) : -1;
    doc["boot_count"]      = bootCount;          // V11
    doc["restart_why"]     = lastRestartWhy;     // V11

    // ============================================================
    //  [WIFI STATS] Counter disconnect & kualitas sinyal
    // ============================================================
    doc["wifi_disc_count_today"] = wifiDiscCountToday;
    doc["wifi_disc_count_week"]  = wifiDiscCountWeek;
    doc["wifi_disc_count_total"] = wifiDiscCountTotal;
    doc["wifi_down_total_s"]     = wifiDownTotalS;

    // RSSI min/avg harian
    doc["wifi_rssi_min"] = wifiRssiMinToday;
    doc["wifi_rssi_avg"] = (wifiRssiSampleCount > 0)
                           ? (int)(wifiRssiSumToday / wifiRssiSampleCount)
                           : 0;

    // Update RSSI sample (tiap kali kirim)
    if (rssiNow != 0) updateRssiStats(rssiNow);

    // [WIFI EVENT LOG - Opsi C] Status WiFi saat ini
    bool wifiUp = (WiFi.status() == WL_CONNECTED);
    doc["wifi_status"]            = wifiUp ? "UP" : "DOWN";
    doc["wifi_disc_reason"]       = (unsigned)lastDisconnectReason;
    doc["wifi_disc_reason_str"]   = wifiReasonStr(lastDisconnectReason);
    doc["wifi_down_duration_s"]   = wifiUp ? 0 : (wifiDownSince ? (millis() - wifiDownSince) / 1000 : 0);

    // [WIFI EVENT LOG - Opsi C] Tempel event yang menumpuk di RAM
    // V10: buang array lama (hasil salinan lastKnownDoc) agar event tidak terkirim ulang saat heartbeat
    doc.remove("wifi_events");
    WifiEventRec evts[MAX_WIFI_EVENTS_PER_POST];
    uint8_t n = drainWifiEvents(evts, MAX_WIFI_EVENTS_PER_POST);
    if (n > 0) {
        JsonArray arr = doc.createNestedArray("wifi_events");
        for (uint8_t i = 0; i < n; i++) {
            JsonObject o = arr.createNestedObject();
            o["seq"]          = evts[i].seq;
            o["uptime_ms"]    = evts[i].uptime_ms;
            o["type"]         = evts[i].type;
            o["type_str"]     = (evts[i].type == 1) ? "DISCONNECTED"
                              : (evts[i].type == 3) ? "BOOT"
                              : (evts[i].type == 4) ? "GOT_IP" : "UNKNOWN";
            o["reason"]       = evts[i].reason;
            o["reason_str"]   = wifiReasonStr(evts[i].reason);
            if (evts[i].down_s != WIFI_DOWN_NA) o["down_s"] = evts[i].down_s;   // V11
        }
        Serial.printf("📨 Menempel %u WiFi event ke payload\n", n);
    }
}

// ============================================================
//  V13: tanda tangan (hash) kondisi penting dari Mega.
//  Kalau berubah -> paket langsung di-POST, tidak menunggu 30 dtk.
// ============================================================
static void sigMixInt(uint32_t& h, uint32_t v) { h ^= v; h *= 16777619UL; }
static void sigMixStr(uint32_t& h, const char* s) {
    while (*s) { h ^= (uint8_t)*s++; h *= 16777619UL; }
    h *= 16777619UL;
}

uint32_t computeStateSig(JsonDocument& d) {
    uint32_t h = 2166136261UL;
    sigMixInt(h, d["pump_sub"] | 0);
    sigMixInt(h, d["pump_tr_a"] | 0);
    sigMixInt(h, d["pump_tr_b"] | 0);
    sigMixInt(h, d["flow_a"] | 0);
    sigMixInt(h, d["flow_b"] | 0);
    sigMixInt(h, d["flow_c"] | 0);
    sigMixInt(h, d["error_active"] | 0);
    sigMixInt(h, d["both_fail"] | 0);
    sigMixInt(h, d["perm_a"] | 0);
    sigMixInt(h, d["perm_b"] | 0);
    sigMixInt(h, d["error_flow_a"] | 0);
    sigMixInt(h, d["error_flow_b"] | 0);
    sigMixInt(h, d["error_flow_c"] | 0);
    sigMixStr(h, d["mode"] | "");
    sigMixStr(h, d["state_a"] | "");
    sigMixStr(h, d["state_b"] | "");
    sigMixStr(h, d["override_state"] | "");
    sigMixStr(h, d["error_messages"] | "");
    sigMixInt(h, esp32_temp_alarm ? 1 : 0);
    return h;
}

// ============================================================
//  PROCESS DATA FROM MEGA
// ============================================================
void processMEGAData(const char* raw) {
    size_t n = strlen(raw);
    if (n < 10) return;

    Serial.println("\n📥 Received from MEGA:");
    Serial.println(raw);

    // Bersihkan karakter non-printable
    static char clean[LINE_BUF_SIZE];
    size_t j = 0;
    for (size_t i = 0; i < n && j < sizeof(clean) - 1; i++) {
        char c = raw[i];
        if (c >= 32 && c <= 126) clean[j++] = c;
    }
    clean[j] = '\0';

    // Ambil dari '{' pertama sampai '}' terakhir (buang sampah di depan/belakang)
    char* s = strchr(clean, '{');
    char* e = strrchr(clean, '}');
    if (!s || !e || e < s) {
        badFrames++;
        Serial.println("⚠️ Frame bukan JSON utuh -- dibuang");
        return;
    }
    *(e + 1) = '\0';

    String cleanData(s);
    cleanData.replace(":-nan", ":null");
cleanData.replace(":nan", ":null");
cleanData.replace(":NAN", ":null");
cleanData.replace(":inf", ":null");
cleanData.replace(":INF", ":null");
    if (cleanData.indexOf("both_fai\"perm_a") > 0) {
        cleanData.replace("both_fai\"perm_a", "both_fail");
    }

    DeserializationError error = deserializeJson(workDoc, cleanData);
    if (error) {
        jsonErrors++;
        Serial.print("⚠️ Failed to parse JSON: ");
        Serial.println(error.c_str());
        return;
    }

    workDoc["node_id"] = nodeId;
    workDoc["location"] = location;
    workDoc["mac_address"] = macAddress.c_str();   // macAddress global, tidak berubah
    // V13: tentukan apakah paket ini perlu di-POST sekarang.
    // Dicek SEBELUM fillEspFields() supaya event WiFi tidak terbuang saat dilewati.
    uint32_t sig = computeStateSig(workDoc);
    bool due = !havePostedOnce || sig != lastStateSig || wifiEventCount > 0 ||
               (millis() - lastMegaPost >= MEGA_POST_INTERVAL_MS);
    if (!due) {
        lastRealDataTime = millis();
        lastKnownDoc = workDoc;     // heartbeat tetap punya data terbaru
        hasRealData = true;
        sendThrottled++;
        return;
    }
    fillEspFields(workDoc);
    workDoc["data_src"] = "MEGA";   // V11

    if (workDoc.overflowed()) {
        jsonOverflows++;
        Serial.println("⚠️ JSON overflow! Ada field yang tidak muat (naikkan ukuran dokumen)");
    }

    lastRealDataTime = millis();
    lastKnownDoc = workDoc;
    hasRealData = true;

    if (sendToServer(workDoc)) {
        lastMegaPost = millis();
        lastStateSig = sig;
        havePostedOnce = true;
    }
}

// ============================================================
//  SEND DEFAULT DATA
// ============================================================
void sendDefaultData() {
    StaticJsonDocument<3072> doc;
    doc["node_id"] = nodeId;
    doc["location"] = location;
    doc["mac_address"] = macAddress.c_str();
    doc["timestamp"] = getTimestamp();
    doc["gl"] = 0;
    doc["sensor_active"] = 0;
    doc["error_sensor1"] = 0;
    doc["error_sensor2"] = 0;
    doc["flow_a"] = 0;
    doc["flow_b"] = 0;
    doc["flow_c"] = 0;
    doc["toren_kosong"] = 0;
    doc["pump_sub"] = 0;
    doc["pump_tr_a"] = 0;
    doc["pump_tr_b"] = 0;
    doc["error_flow_a"] = 0;
    doc["error_flow_b"] = 0;
    doc["error_flow_c"] = 0;
    doc["mode"] = "AUTO";
    doc["error_active"] = 0;
    doc["error_messages"] = "";
    doc["cnt"] = 0;

    fillEspFields(doc);
    doc["data_src"] = "DEFAULT";   // V11: nilai default, BUKAN pembacaan Mega
    sendToServer(doc);
}

// ============================================================
//  SEND TO SERVER (timeout pendek + backoff)
// ============================================================
bool sendToServer(JsonDocument& doc) {
    if (WiFi.status() != WL_CONNECTED) {
        sendSkipped++;
        Serial.println("⚠️ WiFi not connected - kirim dilewati");
        return false;
    }

    // Backoff: server sedang tidak terjangkau -> jangan blok loop tiap siklus
    if ((long)(millis() - nextSendAllowed) < 0) {
        sendSkipped++;
        return false;
    }

    String jsonData;
    jsonData.reserve(2048);
    serializeJson(doc, jsonData);

    Serial.println("\n📤 Sending to Server:");
    Serial.println(jsonData);

    WiFiClient client;
    HTTPClient http;
    http.begin(client, serverUrl);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Connection", "close");
    http.setConnectTimeout(HTTP_CONNECT_TIMEOUT_MS);
    http.setTimeout(HTTP_READ_TIMEOUT_MS);

    int httpCode = http.POST(jsonData);
    bool ok = false;

    if (httpCode > 0) {
        // Server terjangkau (apa pun kode HTTP-nya)
        sendFailStreak = 0;
        nextSendAllowed = 0;
        lastSuccessSend = millis();

        if (httpCode == 200 || httpCode == 201) {
            sendOk++;
            ok = true;
            Serial.println("✅ Data sent successfully!");
        } else if (httpCode == 403) {
            sendRejected++;
            Serial.println("❌ MAC not registered!");
        } else {
            sendRejected++;
            Serial.println("⚠️ HTTP: " + String(httpCode));
        }
    } else {
        sendFail++;
        sendFailStreak++;
        Serial.println("❌ HTTP POST failed! Error: " + http.errorToString(httpCode));
        if (sendFailStreak >= 3) {
            unsigned long backoff = (unsigned long)sendFailStreak * 2000UL;
            if (backoff > 15000UL) backoff = 15000UL;
            nextSendAllowed = millis() + backoff;
        }
    }

    http.end();
    return ok;
}

// ============================================================
//  GET TIMESTAMP
// ============================================================
void setTsBuf() {
    unsigned long seconds = millis() / 1000;
    snprintf(tsBuf, sizeof(tsBuf), "%02lu:%02lu:%02lu",
             (seconds / 3600) % 24, (seconds % 3600) / 60, seconds % 60);
}

String getTimestamp() {
    unsigned long seconds = millis() / 1000;
    unsigned long hours = (seconds / 3600) % 24;
    unsigned long minutes = (seconds % 3600) / 60;
    unsigned long secs = seconds % 60;
    char buffer[20];
    sprintf(buffer, "%02lu:%02lu:%02lu", hours, minutes, secs);
    return String(buffer);
}
