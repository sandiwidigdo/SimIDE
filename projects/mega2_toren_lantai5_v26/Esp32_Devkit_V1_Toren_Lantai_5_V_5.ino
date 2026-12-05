/*
 * ====================================================================
 * ESP32 DevKit V1 WiFi BRIDGE + LOG - MEGA 2 (TOREN LANTAI 5) - v5
 * ====================================================================
 * Changelog:
 *   v4: [RS485 HARDENING]
 *       - sendRS485() sekarang flush RX buffer sebelum & sesudah kirim
 *         (echo suppression untuk MAX485 half-duplex).
 *       - GROUND_POLL_INTERVAL diubah 10000ms -> 11000ms (relatif prima
 *         dgn UART_INTERVAL=7000ms Mega 2, kurangi bus contention).
 *       - Header comment + changelog dirapikan.
 *   v3: Ganti Serial2.println() -> sendRS485() di handleCommand &
 *       pollGroundLevel. DE/RE pin 4 sekarang aktif.
 *   v2: Tambah #define RS485_DE_RE + sendRS485() + setup pinMode.
 *   v1: Initial DevKit V1 port (dari C3 v4).
 *
 * Board target: ESP32 DevKit V1 (WROOM-32), bukan C3
 * Pin UART ke Mega: RX=16, TX=17
 * SD Card SPI: CS=5, SCK=18, MISO=19, MOSI=23
 * RS485 MAX485: DE+RE pin 4
 *
 * Akses via: http://esp32torenlt5.local
 * ====================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <esp_wifi.h>
#include <esp_mac.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <SPI.h>
#include <SD.h>
#include <Preferences.h>   // [PATCH WIFI-STATS] NVS untuk persist counter

WebServer server(80);
Preferences prefs;         // [PATCH WIFI-STATS]

// ============================================================
//  [PATCH WIFI-STATS] KONFIGURASI NTP & COUNTER WIFI
// ============================================================
const char* ntpServer1   = "pool.ntp.org";
const char* ntpServer2   = "time.google.com";
const long  gmtOffset_sec = 7 * 3600;    // WIB = UTC+7
const int   daylightOffset_sec = 0;
bool ntpSynced = false;
unsigned long lastNtpSync = 0;
const unsigned long NTP_SYNC_INTERVAL = 3600000UL;  // 1 jam

// Buffer event WiFi (ring buffer, dikirim ke server + CSV)
#define WIFI_EVENT_BUF_MAX   50
#define WIFI_DOWN_NA         0xFFFFFFFFUL
#define MAX_WIFI_EVENTS_PER_POST 8    // lebih kecil dari C3 supaya JSON tidak bengkak

struct WifiEventRec {
    uint32_t seq;
    uint32_t uptime_ms;
    uint8_t  type;         // 1=DISCONNECTED, 3=BOOT, 4=GOT_IP
    uint8_t  reason;
    uint32_t down_s;
};

WifiEventRec wifiEventBuf[WIFI_EVENT_BUF_MAX];
volatile uint8_t wifiEventHead = 0;
volatile uint8_t wifiEventCount = 0;
volatile uint32_t wifiEventSeq = 0;
portMUX_TYPE wifiEventMux = portMUX_INITIALIZER_UNLOCKED;

// Counter & tracking
uint16_t wifiDiscCountToday  = 0;
uint16_t wifiDiscCountWeek   = 0;
uint32_t wifiDiscCountTotal  = 0;
uint32_t wifiDownTotalS      = 0;
int16_t  wifiRssiMinToday    = 0;
int32_t  wifiRssiSumToday    = 0;
uint16_t wifiRssiSampleCount = 0;
uint8_t  lastDayOfMonth      = 0;
uint8_t  lastDayOfWeek       = 0;

unsigned long wifiDownStartMs = 0;
bool          wifiDownTracking = false;
volatile uint8_t  lastDisconnectReason = 0;

bool wifiStatsDirty = false;
unsigned long lastWifiStatsSave = 0;
const unsigned long WIFI_STATS_SAVE_INTERVAL = 60000UL;  // 1 menit
unsigned long lastRolloverCheck = 0;
const unsigned long ROLLOVER_CHECK_INTERVAL = 60000UL;

// ============================================================
//  KONFIGURASI WIFI
// ============================================================
const char* ssid     = "scn@mlw-wh";
const char* password = "SCNkst89";

// ============================================================
//  KONFIGURASI WEB SERVER (IP MacBook / Flask)
// ============================================================
const char* serverUrl      = "http://172.29.40.118:5000/api/data";
const char* statusUrl      = "http://172.29.40.118:5000/api/status";
const char* groundLevelUrl = "http://172.29.40.118:5000/api/ground_level";

// ============================================================
//  KONFIGURASI NODE
//  [PENTING] nodeId TETAP "ESP32_2" supaya Flask merge ke node 'mega2'
//  (Flask match by location 'TOREN_LANTAI_5', bukan by node_id).
// ============================================================
String nodeId   = "ESP32_2";
String location = "TOREN_LANTAI_5";
const char* MDNS_HOSTNAME = "esp32torenlt5";

// ============================================================
//  KONFIGURASI UART (ke Mega 2)
//  DevKit V1: RX=16, TX=17 (Serial2 default)
// ============================================================
#define RX_PIN 16
#define TX_PIN 17
// ============================================================
//  RS485 CONTROL PIN (MAX485 DE+RE disatukan)
// ============================================================
#define RS485_DE_RE 4

// ============================================================
//  KONFIGURASI SD CARD (SPI)
// ============================================================
#define SD_CS    5
#define SD_SCK   18
#define SD_MISO  19
#define SD_MOSI  23

// ============================================================
//  KONFIGURASI BUFFER RAM
// ============================================================
#define RAM_BUFFER_SIZE   60          // ~40 KB untuk JSON ~650 byte/entri
#define PENDING_FILE      "/PENDING.CSV"

// ============================================================
//  VARIABLES
// ============================================================
String dataBuffer = "";
unsigned long lastSend = 0;
const unsigned long SEND_INTERVAL = 5000;
unsigned long lastWiFiCheck = 0;
const unsigned long WIFI_CHECK_INTERVAL = 10000;
bool wifiConnected = false;
String macAddress = "";

unsigned long lastRealDataTime = 0;
StaticJsonDocument<3027> lastKnownDoc;
bool hasRealData = false;

// Polling ground level Mega 1
// [v4] 11000ms (relatif prima dgn 7000ms Mega 2) - cegah bus contention
unsigned long lastGroundPoll = 0;
const unsigned long GROUND_POLL_INTERVAL = 11000;

// SD Card
bool sdCardOK = false;
unsigned long lastSDRetry = 0;
const unsigned long SD_RETRY_INTERVAL = 10000;

// Log harian SD - filter heartbeat
long lastLoggedCnt = -1;

// Ring buffer RAM untuk JSON yang gagal kirim
struct BufferedEntry {
    String json;
    unsigned long ts;
};
BufferedEntry ramBuffer[RAM_BUFFER_SIZE];
int ramBufferHead = 0;
int ramBufferCount = 0;

unsigned long lastBufferFlush = 0;
const unsigned long BUFFER_FLUSH_INTERVAL = 30000;

int  consecutiveReconnectFailures = 0;
const int MAX_RECONNECT_FAILURES = 5;
bool isConnecting = false;

// ============================================================
//  WIFI EVENT HANDLER
// ============================================================
void WiFiEvent(WiFiEvent_t event, WiFiEventInfo_t info) {
    switch (event) {
        case ARDUINO_EVENT_WIFI_STA_CONNECTED:
            Serial.println("[EVENT] STA Connected ke AP");
            break;

        case ARDUINO_EVENT_WIFI_STA_GOT_IP: {
            Serial.print("[EVENT] Dapat IP Address: ");
            Serial.println(WiFi.localIP());
            wifiConnected = true;
            isConnecting = false;
            consecutiveReconnectFailures = 0;

            // Selesaikan tracking downtime
            if (wifiDownTracking) {
                unsigned long downSec = (millis() - wifiDownStartMs) / 1000;
                pushWifiEvent(4, 0, (uint32_t)downSec);   // 4=GOT_IP + down_s
                wifiDownTotalS += downSec;
                wifiDownTracking = false;
                wifiStatsDirty = true;
                Serial.printf("[WIFI-STATS] Downtime tercatat: %lu s (total hari ini: %lu s)\n",
                              downSec, (unsigned long)wifiDownTotalS);
            } else {
                pushWifiEvent(4, 0);   // GOT_IP tanpa putus sebelumnya
            }
            break;
        }

        case ARDUINO_EVENT_WIFI_STA_DISCONNECTED: {
            uint8_t reason = info.wifi_sta_disconnected.reason;
            lastDisconnectReason = reason;
            Serial.printf("[EVENT] Disconnected! reason=%u (%s)\n",
                          (unsigned)reason, wifiReasonStr(reason));

            if (wifiConnected) {
                wifiDiscCountToday++;
                wifiDiscCountWeek++;
                wifiDiscCountTotal++;
                wifiStatsDirty = true;
            }
            wifiConnected = false;
            isConnecting = false;

            if (!wifiDownTracking) {
                wifiDownStartMs = millis();
                wifiDownTracking = true;
            }
            pushWifiEvent(1, reason);
            break;
        }

        default: break;
    }
}

// ============================================================
//  PMF FIX (hanya dari setup()!)
// ============================================================
void applyPMFFix() {
    if (WiFi.status() == WL_CONNECTED || WiFi.status() == WL_IDLE_STATUS) {
        wifi_config_t conf;
        if (esp_wifi_get_config(WIFI_IF_STA, &conf) == ESP_OK) {
            conf.sta.pmf_cfg.capable  = true;
            conf.sta.pmf_cfg.required = false;
            if (esp_wifi_set_config(WIFI_IF_STA, &conf) == ESP_OK) {
                Serial.println("PMF fix applied");
            }
        }
    }
}

// ============================================================
//  FORWARD DECLARATIONS
// ============================================================
void handleCommand();
void handleDownloadLog();
void handleStatus();
void pollGroundLevel();
void handleWiFiReconnect();
void processMEGAData(String data);
void sendToServer(JsonDocument& doc);
void sendDefaultData();
void appendToRamBuffer(const String& json);
void flushRamBuffer();
void writePendingToSD(const String& json);
void writeLogHeaderIfNeeded(const String& fname);
void writeLogLine(const String& jsonLine);
String getTimestamp();
void sendRS485(const String& cmd);

// [PATCH WIFI-STATS] forward declarations helper WiFi
void    pushWifiEvent(uint8_t type, uint8_t reason, uint32_t down_s);
uint8_t drainWifiEvents(WifiEventRec* out, uint8_t maxOut);
const char* wifiReasonStr(uint8_t r);
void    loadWifiStatsFromNVS();
void    saveWifiStatsToNVS();
void    maybeSaveWifiStats();
void    updateRssiStats(int rssi);
void    checkWifiStatsRollover();

// ============================================================
//  [PATCH WIFI-STATS] HELPER WIFI EVENT & COUNTER
// ============================================================

// Simpan 1 event ke ring buffer (dipanggil dari WiFiEvent handler — IRAM-safe)
void pushWifiEvent(uint8_t type, uint8_t reason, uint32_t down_s = WIFI_DOWN_NA) {
    portENTER_CRITICAL(&wifiEventMux);
    WifiEventRec& r = wifiEventBuf[wifiEventHead];
    r.seq       = ++wifiEventSeq;
    r.uptime_ms = millis();
    r.type      = type;
    r.reason    = reason;
    r.down_s    = down_s;
    wifiEventHead = (wifiEventHead + 1) % WIFI_EVENT_BUF_MAX;
    if (wifiEventCount < WIFI_EVENT_BUF_MAX) wifiEventCount++;
    portEXIT_CRITICAL(&wifiEventMux);
}

// Ambil sampai maxOut event TERLAMA; sisa tetap antre
uint8_t drainWifiEvents(WifiEventRec* out, uint8_t maxOut) {
    uint8_t n = 0;
    portENTER_CRITICAL(&wifiEventMux);
    uint8_t cnt  = wifiEventCount;
    uint8_t head = wifiEventHead;
    uint8_t start = (head - cnt + WIFI_EVENT_BUF_MAX) % WIFI_EVENT_BUF_MAX;
    for (uint8_t i = 0; i < cnt && n < maxOut; i++) {
        out[n++] = wifiEventBuf[(start + i) % WIFI_EVENT_BUF_MAX];
    }
    wifiEventCount = cnt - n;
    portEXIT_CRITICAL(&wifiEventMux);
    return n;
}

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

// NVS
void loadWifiStatsFromNVS() {
    wifiDiscCountToday  = prefs.getUShort("wDiscDay",   0);
    wifiDiscCountWeek   = prefs.getUShort("wDiscWeek",  0);
    wifiDiscCountTotal  = prefs.getUInt  ("wDiscTotal", 0);
    wifiDownTotalS      = prefs.getUInt  ("wDownTotal", 0);
    wifiRssiMinToday    = prefs.getShort ("wRssiMin",   0);
    wifiRssiSumToday    = (int32_t)prefs.getUInt("wRssiSum", 0);
    wifiRssiSampleCount = prefs.getUShort("wRssiCnt",   0);
    lastDayOfMonth      = prefs.getUChar ("wLastDay",   0);
    lastDayOfWeek       = prefs.getUChar ("wLastWeek",  0);
}

void saveWifiStatsToNVS() {
    prefs.putUShort("wDiscDay",   wifiDiscCountToday);
    prefs.putUShort("wDiscWeek",  wifiDiscCountWeek);
    prefs.putUInt  ("wDiscTotal", wifiDiscCountTotal);
    prefs.putUInt  ("wDownTotal", wifiDownTotalS);
    prefs.putShort ("wRssiMin",   wifiRssiMinToday);
    prefs.putUInt  ("wRssiSum",   (uint32_t)wifiRssiSumToday);
    prefs.putUShort("wRssiCnt",   wifiRssiSampleCount);
    prefs.putUChar ("wLastDay",   lastDayOfMonth);
    prefs.putUChar ("wLastWeek",  lastDayOfWeek);
    wifiStatsDirty = false;
    lastWifiStatsSave = millis();
}

void maybeSaveWifiStats() {
    if (!wifiStatsDirty) return;
    if (millis() - lastWifiStatsSave < WIFI_STATS_SAVE_INTERVAL) return;
    saveWifiStatsToNVS();
}

void updateRssiStats(int rssi) {
    if (rssi == 0 || rssi > 0) return;
    if (wifiRssiMinToday == 0 || rssi < wifiRssiMinToday) {
        wifiRssiMinToday = rssi;
    }
    wifiRssiSumToday += rssi;
    wifiRssiSampleCount++;
    wifiStatsDirty = true;
}

// Rollover harian/mingguan via NTP; fallback: reset tiap 24 jam uptime
void checkWifiStatsRollover() {
    if (millis() - lastRolloverCheck < ROLLOVER_CHECK_INTERVAL) return;
    lastRolloverCheck = millis();

    // Re-sync NTP tiap 1 jam kalau WiFi up
    if (WiFi.status() == WL_CONNECTED &&
        (millis() - lastNtpSync > NTP_SYNC_INTERVAL)) {
        configTime(gmtOffset_sec, daylightOffset_sec, ntpServer1, ntpServer2);
        lastNtpSync = millis();
    }

    time_t now = time(nullptr);
    struct tm* t = localtime(&now);

    if (t->tm_year + 1900 < 2024) {
        // NTP belum sync -> fallback
        static unsigned long lastFallbackReset = 0;
        unsigned long uptime_s = millis() / 1000;
        if (uptime_s > 86400 && (uptime_s - lastFallbackReset) > 86400) {
            Serial.println("[WIFI-STATS] FALLBACK reset harian (24h uptime)");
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

    uint8_t today = t->tm_mday;
    uint8_t dow   = t->tm_wday;   // 0=Min, 1=Sen

    if (lastDayOfMonth != 0 && today != lastDayOfMonth) {
        Serial.printf("[WIFI-STATS] Rollover harian: %u disconnect, %lu s down\n",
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

    if (lastDayOfWeek != 0 && dow == 1 && lastDayOfWeek != 1) {
        Serial.printf("[WIFI-STATS] Rollover mingguan: %u disconnect\n", wifiDiscCountWeek);
        wifiDiscCountWeek = 0;
        wifiStatsDirty = true;
        saveWifiStatsToNVS();
    }
    lastDayOfWeek = dow;
}
// ============================================================
//  RS485 HELPER (half-duplex MAX485) - v4 ECHO SUPPRESSION
//  DE+RE disatukan ke RS485_DE_RE.
//  HIGH = mode kirim, LOW = mode terima.
// ============================================================
void sendRS485(const String& cmd) {
    // [1] Buang byte sisa di RX buffer sebelum kirim
    while (Serial2.available()) Serial2.read();

    // [2] Kirim
    digitalWrite(RS485_DE_RE, HIGH);
    delayMicroseconds(80);
    Serial2.println(cmd);
    Serial2.flush();
    delayMicroseconds(80);
    digitalWrite(RS485_DE_RE, LOW);

    // [3] Buang echo
    delay(2);
    while (Serial2.available()) Serial2.read();
}

// ============================================================
//  SD CARD - init & retry background
// ============================================================
bool initSD() {
    SPI.begin(SD_SCK, SD_MISO, SD_MOSI, SD_CS);
    if (!SD.begin(SD_CS)) return false;
    uint8_t cardType = SD.cardType();
    if (cardType == CARD_NONE) return false;
    return true;
}

void handleSDBackgroundRetry() {
    if (sdCardOK) return;
    unsigned long now = millis();
    if (now - lastSDRetry >= SD_RETRY_INTERVAL) {
        lastSDRetry = now;
        sdCardOK = initSD();
        if (sdCardOK) {
            Serial.println("SD Card terdeteksi (retry background berhasil)");
        }
    }
}

// ============================================================
//  LOG HARIAN SD - /LOG_YYYY-MM-DD.CSV
// ============================================================
String getLogFileName(int year, int month, int day) {
    char buf[24];
    snprintf(buf, sizeof(buf), "/LOG_%04d-%02d-%02d.CSV", year, month, day);
    return String(buf);
}
void writeLogHeaderIfNeeded(const String& fname) {
    if (!sdCardOK) return;
    if (SD.exists(fname)) return;
    File f = SD.open(fname, FILE_WRITE);
    if (f) {
        // [PATCH WIFI-STATS] header lama + 11 kolom WiFi di akhir
        f.println("Timestamp,GL_cm,GroundLevel,SensorActive,"
                  "FlowTrLabA,FlowTrLabB,"
                  "PumpTrLabA,PumpTrLabB,"
                  "Mode,ErrSensor1,ErrSensor2,"
                  "RetryTrLabA,RetryTrLabB,"
                  "PermTrLabA,PermTrLabB,"
                  "BothFail,StateTrLabA,StateTrLabB,"
                  "ErrorActive,ErrorMsg,"
                  "BoxTemp,FanOn,"
                  "WifiStatus,WifiDiscReason,WifiDiscReasonStr,"
                  "WifiDownDurationS,WifiDiscCountToday,"
                  "WifiDiscCountWeek,WifiDiscCountTotal,"
                  "WifiDownTotalS,WifiRssiMin,WifiRssiAvg,"
                  "WifiEventSeq");
        f.close();
    }
}


void writeLogLine(const String& jsonLine) {
    if (!sdCardOK) return;

    StaticJsonDocument<3027> doc;
    DeserializationError err = deserializeJson(doc, jsonLine);
    if (err) return;

    String ts = doc["timestamp"] | "RTC-ERROR";
    if (ts.length() < 10 || ts.startsWith("RTC")) return;

    long cnt = doc["cnt"] | -1L;
    if (cnt == lastLoggedCnt) return;
    lastLoggedCnt = cnt;

    int y = ts.substring(0, 4).toInt();
    int mo = ts.substring(5, 7).toInt();
    int d = ts.substring(8, 10).toInt();
    if (y < 2024 || y > 2099 || mo < 1 || mo > 12 || d < 1 || d > 31) return;

    String fname = getLogFileName(y, mo, d);
    writeLogHeaderIfNeeded(fname);

    File f = SD.open(fname, FILE_APPEND);
    if (!f) return;

    f.print(ts); f.print(",");
    f.print(doc["gl"] | 0); f.print(",");
    f.print(doc["ground_level"] | -1); f.print(",");
    f.print(doc["sensor_active"] | 0); f.print(",");
    f.print(doc["flow_tr_lab_a"] | 0); f.print(",");
    f.print(doc["flow_tr_lab_b"] | 0); f.print(",");
    f.print(doc["pump_tr_lab_a"] | 0); f.print(",");
    f.print(doc["pump_tr_lab_b"] | 0); f.print(",");
    f.print(doc["mode"] | "AUTO"); f.print(",");
    f.print(doc["error_sensor1"] | 0); f.print(",");
    f.print(doc["error_sensor2"] | 0); f.print(",");
    f.print(doc["retry_tr_lab_a"] | 0); f.print(",");
    f.print(doc["retry_tr_lab_b"] | 0); f.print(",");
    f.print(doc["perm_tr_lab_a"] | 0); f.print(",");
    f.print(doc["perm_tr_lab_b"] | 0); f.print(",");
    f.print(doc["both_fail"] | 0); f.print(",");
    f.print(doc["state_tr_lab_a"] | "NORM"); f.print(",");
    f.print(doc["state_tr_lab_b"] | "NORM"); f.print(",");
    f.print(doc["error_active"] | 0); f.print(",");
    f.print(String((const char*)(doc["error_messages"] | ""))); f.print(",");
    f.print(doc["box_temp"] | 0.0); f.print(",");
    f.print(doc["fan_on"] | 0); f.print(",");

    // [PATCH WIFI-STATS] 11 kolom WiFi
    bool wifiUp = (WiFi.status() == WL_CONNECTED);
    f.print(wifiUp ? "UP" : "DOWN"); f.print(",");
    f.print((unsigned)lastDisconnectReason); f.print(",");
    f.print(wifiReasonStr(lastDisconnectReason)); f.print(",");
    f.print(wifiUp ? 0 : (wifiDownTracking ? (millis() - wifiDownStartMs) / 1000 : 0)); f.print(",");
    f.print(wifiDiscCountToday);  f.print(",");
    f.print(wifiDiscCountWeek);   f.print(",");
    f.print(wifiDiscCountTotal);  f.print(",");
    f.print(wifiDownTotalS);      f.print(",");
    f.print(wifiRssiMinToday);    f.print(",");
    f.print((wifiRssiSampleCount > 0)
            ? (int)(wifiRssiSumToday / wifiRssiSampleCount) : 0); f.print(",");
    f.println(wifiEventSeq);

    f.close();
}

// ============================================================
//  BUFFER RAM
// ============================================================
void appendToRamBuffer(const String& json) {
    if (ramBufferCount >= RAM_BUFFER_SIZE) {
        Serial.println("RAM buffer penuh -> fallback ke SD PENDING.CSV");
        writePendingToSD(json);
        return;
    }
    ramBuffer[ramBufferHead].json = json;
    ramBuffer[ramBufferHead].ts   = millis();
    ramBufferHead = (ramBufferHead + 1) % RAM_BUFFER_SIZE;
    ramBufferCount++;
    Serial.printf("Buffered di RAM: %d/%d entri\n", ramBufferCount, RAM_BUFFER_SIZE);
}

void writePendingToSD(const String& json) {
    if (!sdCardOK) {
        Serial.println("SD tidak OK, data hilang (buffer penuh + SD mati)");
        return;
    }
    File f = SD.open(PENDING_FILE, FILE_APPEND);
    if (!f) {
        Serial.println("Gagal buka PENDING.CSV");
        return;
    }
    f.println(json);
    f.close();
}

bool popFromRamBuffer(String& outJson) {
    if (ramBufferCount == 0) return false;
    int tail = (ramBufferHead - ramBufferCount + RAM_BUFFER_SIZE) % RAM_BUFFER_SIZE;
    outJson = ramBuffer[tail].json;
    ramBuffer[tail].json = "";
    ramBufferCount--;
    return true;
}

void flushRamBuffer() {
    if (ramBufferCount == 0) return;
    if (WiFi.status() != WL_CONNECTED) return;

    Serial.printf("Flushing RAM buffer: %d entri...\n", ramBufferCount);

    int attempts = 0;
    String json;
    while (popFromRamBuffer(json) && attempts < 10) {
        attempts++;
        HTTPClient http;
        http.begin(serverUrl);
        http.addHeader("Content-Type", "application/json");
        http.setTimeout(8000);
        int code = http.POST(json);
        if (code == 200 || code == 201) {
            writeLogLine(json);
        } else {
            appendToRamBuffer(json);
            break;
        }
        http.end();
    }
    Serial.printf("Sisa buffer: %d entri\n", ramBufferCount);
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

    Serial.println("\n\n========================================");
    Serial.println("ESP32 DevKit V1 BRIDGE - TOREN LANTAI 5 (v5)");
    Serial.println("========================================");
    Serial.println("MAC Address: " + macAddress);
    Serial.println("Server URL : " + String(serverUrl));
    Serial.println("UART Mega  : RX=16, TX=17");
    Serial.println("RS485 DE/RE: pin 4 (echo suppression aktif)");
    Serial.println("SD Card SPI: CS=5, SCK=18, MISO=19, MOSI=23");
// [PATCH WIFI-STATS] Push event BOOT & load counter dari NVS
    pushWifiEvent(3, 0);   // 3 = BOOT
    prefs.begin("cfg", false);
    loadWifiStatsFromNVS();
    Serial.printf("[WIFI-STATS] NVS load: today=%u week=%u total=%u down=%lu s rssi_min=%d\n",
                  wifiDiscCountToday, wifiDiscCountWeek, wifiDiscCountTotal,
                  (unsigned long)wifiDownTotalS, wifiRssiMinToday);

    // UART ke Mega 2 + kontrol RS485
    pinMode(RS485_DE_RE, OUTPUT);
    digitalWrite(RS485_DE_RE, LOW);          // default: mode terima
    Serial2.setRxBufferSize(2048);
    Serial2.begin(115200, SERIAL_8N1, RX_PIN, TX_PIN);
    Serial.println("UART Serial2 initialized (RX buffer 2048 byte)");
    Serial.println("RS485 DE/RE pin 4 initialized");

    // SD Card (retry background kalau gagal)
    delay(300);
    sdCardOK = initSD();
    if (sdCardOK) Serial.println("SD Card terdeteksi");
    else Serial.println("SD Card tidak terdeteksi, akan retry otomatis di background");

    // WiFi
    WiFi.onEvent(WiFiEvent);
    WiFi.disconnect(true);
    delay(200);
    WiFi.mode(WIFI_STA);
    delay(200);
    WiFi.persistent(false);
    WiFi.setTxPower(WIFI_POWER_8_5dBm);
    applyPMFFix();
    WiFi.begin(ssid, password);
    WiFi.setAutoReconnect(true);
    esp_wifi_set_ps(WIFI_PS_NONE);

    Serial.println("\nMenyambungkan ke WiFi: " + String(ssid));
    int tries = 0;
    while (WiFi.status() != WL_CONNECTED && tries < 40) {
        delay(500);
        Serial.print(".");
        tries++;
    }
    Serial.println();

    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("WiFi Terhubung!");
        Serial.print("IP   : "); Serial.println(WiFi.localIP());
        Serial.print("RSSI : "); Serial.print(WiFi.RSSI()); Serial.println(" dBm");
        wifiConnected = true;

        // [PATCH WIFI-STATS] Setup NTP untuk rollover harian/mingguan
        configTime(gmtOffset_sec, daylightOffset_sec, ntpServer1, ntpServer2);
        Serial.print("[WIFI-STATS] Sync NTP...");
        struct tm timeinfo;
        if (getLocalTime(&timeinfo, 10000)) {
            ntpSynced = true;
            lastNtpSync = millis();
            if (lastDayOfMonth == 0) lastDayOfMonth = timeinfo.tm_mday;
            if (lastDayOfWeek  == 0) lastDayOfWeek  = timeinfo.tm_wday;
            saveWifiStatsToNVS();
            Serial.printf("OK (%04d-%02d-%02d %02d:%02d:%02d)\n",
                          timeinfo.tm_year + 1900, timeinfo.tm_mon + 1, timeinfo.tm_mday,
                          timeinfo.tm_hour, timeinfo.tm_min, timeinfo.tm_sec);
        } else {
            Serial.println("GAGAL (akan retry di loop)");
        }

        if (MDNS.begin(MDNS_HOSTNAME)) {
            MDNS.addService("http", "tcp", 80);
            Serial.print("mDNS aktif: http://");
            Serial.print(MDNS_HOSTNAME);
            Serial.println(".local");
        } else {
            Serial.println("mDNS gagal start");
        }

        Serial.println("\nTesting server connection...");
        HTTPClient http;
        http.begin(statusUrl);
        http.setTimeout(3000);
        int code = http.GET();
        if (code > 0) {
            Serial.println("   Server RESPONDED! HTTP " + String(code));
        } else {
            Serial.println("   Server NOT RESPONDING! " + http.errorToString(code));
        }
        http.end();
    } else {
        Serial.println("WiFi timeout! ESP tetap jalan, reconnect di loop.");
        wifiConnected = false;
    }

    server.on("/command",      HTTP_POST, handleCommand);
    server.on("/download-log", HTTP_GET,  handleDownloadLog);
    server.on("/status",       HTTP_GET,  handleStatus);
    server.begin();
    Serial.println("Web server aktif: /command, /download-log, /status");
    Serial.println("========================================\n");
}

// ============================================================
//  HANDLE COMMAND DARI DASHBOARD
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
    Serial.println("Command dari dashboard: " + command);

    // COMMAND LOKAL DEVKIT (TIDAK diteruskan ke Mega)
    // DevKit V1 TIDAK punya temperatureRead() -> tidak ada handler ESP32_FAN
    if (command.startsWith("ESP32_FAN:") ||
        command.startsWith("ESP32_SET_TEMP:") ||
        command.startsWith("ESP32_SET_ALARM_TEMP:") ||
        command == "ESP32_ACK_OVERHEAT") {
        server.send(400, "application/json",
            "{\"status\":\"error\",\"message\":\"DevKit V1 tidak punya sensor suhu chip - fitur ESP32_FAN tidak tersedia\"}");
        return;
    }

    if (command == "GET_ESP32_STATUS") {
        String resp = "{\"status\":\"success\",\"board\":\"ESP32_DevKit_V1\","
                      "\"sd_ok\":" + String(sdCardOK ? 1 : 0) +
                      ",\"ram_buffer_count\":" + String(ramBufferCount) +
                      ",\"free_heap\":" + String(ESP.getFreeHeap()) +
                      ",\"uptime_s\":" + String(millis() / 1000) + "}";
        server.send(200, "application/json", resp);
        return;
    }

    // COMMAND LAIN -> TERUSKAN KE MEGA 2 VIA RS485
    sendRS485(command);
    server.send(200, "application/json", "{\"status\":\"success\"}");
}

// ============================================================
//  HANDLE DOWNLOAD LOG - BACA SD DEVKIT SENDIRI
// ============================================================
void handleDownloadLog() {
    if (!sdCardOK) {
        server.send(503, "application/json",
            "{\"status\":\"error\",\"message\":\"SD Card DevKit tidak terdeteksi\"}");
        return;
    }

    String date = server.hasArg("date") ? server.arg("date") : "";
    date.trim();

    if (date.length() != 10) {
        if (hasRealData) {
            String ts = lastKnownDoc["timestamp"] | "";
            if (ts.length() >= 10) date = ts.substring(0, 10);
        }
        if (date.length() != 10) {
            server.send(400, "application/json",
                "{\"status\":\"error\",\"message\":\"Parameter date=YYYY-MM-DD wajib atau tunggu data Mega masuk\"}");
            return;
        }
    }

    String fname = "/LOG_" + date + ".CSV";
    if (!SD.exists(fname)) {
        server.send(404, "application/json",
            "{\"status\":\"error\",\"message\":\"File " + fname + " tidak ada di SD\"}");
        return;
    }

    File f = SD.open(fname, FILE_READ);
    if (!f) {
        server.send(500, "application/json",
            "{\"status\":\"error\",\"message\":\"Gagal buka " + fname + "\"}");
        return;
    }

    size_t fileSize = f.size();
    Serial.printf("Download log: %s (%u bytes)\n", fname.c_str(), (unsigned)fileSize);

    const size_t MAX_SIZE = 2 * 1024 * 1024;
    if (fileSize > MAX_SIZE) {
        f.close();
        server.send(413, "application/json",
            "{\"status\":\"error\",\"message\":\"File > 2 MB, tolak transfer. Pakai filter tanggal.\"}");
        return;
    }

    WiFiClient client = server.client();
    server.setContentLength(fileSize);
    server.send(200, "text/csv", "");

    uint8_t buf[512];
    size_t sent = 0;
    unsigned long lastPump = millis();
    bool aborted = false;

    while (f.available() && sent < fileSize) {
        size_t n = f.read(buf, sizeof(buf));
        if (n == 0) break;

        // [PATCH #9] Kirim ulang sisa byte kalau partial write
        size_t offset = 0;
        while (offset < n) {
            if (!client.connected()) {
                Serial.println("[DOWNLOAD] Client disconnect di tengah download");
                aborted = true;
                break;
            }
            size_t written = client.write(buf + offset, n - offset);
            if (written == 0) {
                // buffer TCP penuh — kasih napas sebentar, retry
                delay(10);
                if (millis() - lastPump > 60000) {
                    Serial.println("[DOWNLOAD] Timeout > 60s saat retry write");
                    aborted = true;
                    break;
                }
                continue;
            }
            offset += written;
            lastPump = millis();   // reset timeout setiap ada progress
            delay(1);
        }

        if (aborted) break;
        sent += n;   // semua n byte sudah terkirim
    }

    f.close();
    Serial.printf("Download %s: %u/%u bytes\n",
                  aborted ? "ABORTED" : "selesai",
                  (unsigned)sent, (unsigned)fileSize);
}

// ============================================================
//  HANDLE STATUS - INFO RINGAN
// ============================================================
void handleStatus() {
 
    String todayLog = "";
    size_t todaySize = 0;

    if (sdCardOK && hasRealData) {
        String ts = lastKnownDoc["timestamp"] | "";
        if (ts.length() >= 10) {
            String date = ts.substring(0, 10);
            String fname = "/LOG_" + date + ".CSV";
            if (SD.exists(fname)) {
                File f = SD.open(fname, FILE_READ);
                if (f) {
                    todaySize = f.size();
                    f.close();
                }
                todayLog = fname;
            }
        }
    }

    bool pendingExists = false;
    size_t pendingSize = 0;
    if (sdCardOK && SD.exists(PENDING_FILE)) {
        File f = SD.open(PENDING_FILE, FILE_READ);
        if (f) {
            pendingSize = f.size();
            pendingExists = true;
            f.close();
        }
    }

    String resp = "{";
    resp += "\"status\":\"success\",";
    resp += "\"board\":\"ESP32_DevKit_V1\",";
    resp += "\"mac\":\"" + macAddress + "\",";
    resp += "\"uptime_s\":" + String(millis() / 1000) + ",";
    resp += "\"wifi_rssi\":" + String(WiFi.RSSI()) + ",";
    resp += "\"free_heap\":" + String(ESP.getFreeHeap()) + ",";
    resp += "\"sd_ok\":" + String(sdCardOK ? 1 : 0) + ",";
    resp += "\"today_log\":\"" + todayLog + "\",";
    resp += "\"today_log_bytes\":" + String(todaySize) + ",";
    resp += "\"pending_exists\":" + String(pendingExists ? 1 : 0) + ",";
    resp += "\"pending_bytes\":" + String(pendingSize) + ",";
    resp += "\"ram_buffer_count\":" + String(ramBufferCount) + ",";
    resp += "\"ram_buffer_max\":" + String(RAM_BUFFER_SIZE);
    resp += ",\"wifi_disc_today\":" + String(wifiDiscCountToday);
    resp += ",\"wifi_down_total_s\":" + String(wifiDownTotalS);
    resp += "}";
    server.send(200, "application/json", resp);
}

// ============================================================
//  POLL GROUND LEVEL MEGA 1 -> FORWARD KE MEGA 2 (via RS485)
// ============================================================
void pollGroundLevel() {
    if (WiFi.status() != WL_CONNECTED) return;

    HTTPClient http;
    http.begin(groundLevelUrl);
    http.setTimeout(6000);
    int code = http.GET();

    if (code == 200) {
        String payload = http.getString();
        StaticJsonDocument<128> doc;
        DeserializationError err = deserializeJson(doc, payload);
        if (!err && doc.containsKey("gl")) {
            float gl = doc["gl"].as<float>();
            sendRS485("GLGND:" + String(gl, 2));
            Serial.println("Ground level ke Mega 2: " + String(gl) + " cm");
        }
    } else {
        Serial.println("Gagal ambil ground level, HTTP: " + String(code));
    }
    http.end();
}

// ============================================================
//  PROCESS DATA FROM MEGA 2
// ============================================================
void processMEGAData(String data) {
    data.trim();
    if (data.length() < 10) return;

    Serial.println("\nReceived from MEGA:");
    Serial.println(data);

    String cleanData = "";
    for (int i = 0; i < data.length(); i++) {
        char c = data.charAt(i);
        if ((c >= 32 && c <= 126) || c == '{' || c == '}' || c == '[' || c == ']') {
            cleanData += c;
        }
    }

    StaticJsonDocument<2048> doc;
    DeserializationError error = deserializeJson(doc, cleanData);

    if (error) {
        Serial.println("Failed to parse JSON: " + String(error.c_str()));
        return;
    }
    doc["node_id"]     = nodeId;
    doc["location"]    = location;
    doc["mac_address"] = macAddress;
    doc["wifi_rssi"]   = WiFi.RSSI();

    // [PATCH WIFI-STATS] Isi field WiFi ke JSON ke server
    int rssiNow = WiFi.RSSI();
    doc["wifi_rssi"]             = rssiNow;
    doc["wifi_status"]           = (WiFi.status() == WL_CONNECTED) ? "UP" : "DOWN";
    doc["wifi_disc_reason"]      = (unsigned)lastDisconnectReason;
    doc["wifi_disc_reason_str"]  = wifiReasonStr(lastDisconnectReason);
    doc["wifi_down_duration_s"]  = (WiFi.status() == WL_CONNECTED)
                                   ? 0
                                   : (wifiDownTracking ? (millis() - wifiDownStartMs) / 1000 : 0);
    doc["wifi_disc_count_today"] = wifiDiscCountToday;
    doc["wifi_disc_count_week"]  = wifiDiscCountWeek;
    doc["wifi_disc_count_total"] = wifiDiscCountTotal;
    doc["wifi_down_total_s"]     = wifiDownTotalS;
    doc["wifi_rssi_min"]         = wifiRssiMinToday;
    doc["wifi_rssi_avg"]         = (wifiRssiSampleCount > 0)
                                   ? (int)(wifiRssiSumToday / wifiRssiSampleCount) : 0;
    if (rssiNow != 0) updateRssiStats(rssiNow);

    // Tempel array event yang menumpuk (max 8 per paket)
    doc.remove("wifi_events");   // buang event lama dari heartbeat
    WifiEventRec evts[MAX_WIFI_EVENTS_PER_POST];
    uint8_t n = drainWifiEvents(evts, MAX_WIFI_EVENTS_PER_POST);
    if (n > 0) {
        JsonArray arr = doc.createNestedArray("wifi_events");
        for (uint8_t i = 0; i < n; i++) {
            JsonObject o = arr.createNestedObject();
            o["seq"]        = evts[i].seq;
            o["uptime_ms"]  = evts[i].uptime_ms;
            o["type"]       = evts[i].type;
            o["type_str"]   = (evts[i].type == 1) ? "DISCONNECTED"
                            : (evts[i].type == 3) ? "BOOT"
                            : (evts[i].type == 4) ? "GOT_IP" : "UNKNOWN";
            o["reason"]     = evts[i].reason;
            o["reason_str"] = wifiReasonStr(evts[i].reason);
            if (evts[i].down_s != WIFI_DOWN_NA) o["down_s"] = evts[i].down_s;
        }
        Serial.printf("[WIFI-STATS] Tempel %u event ke payload\n", n);
    }

    lastRealDataTime = millis();
    lastKnownDoc = doc;
    hasRealData = true;

    sendToServer(doc);
}

// ============================================================
//  SEND DEFAULT DATA
// ============================================================
void sendDefaultData() {
    StaticJsonDocument<1024> doc;
    doc["node_id"]     = nodeId;
    doc["location"]    = location;
    doc["mac_address"] = macAddress;
    doc["timestamp"]   = getTimestamp();
    doc["gl"] = 0;
    doc["ground_level"] = -1;
    doc["sensor_active"] = 0;
    doc["error_sensor1"] = 0;
    doc["error_sensor2"] = 0;
    doc["flow_tr_lab_a"] = 0;
    doc["flow_tr_lab_b"] = 0;
    doc["pump_tr_lab_a"] = 0;
    doc["pump_tr_lab_b"] = 0;
    doc["error_flow_tr_lab_a"] = 0;
    doc["error_flow_tr_lab_b"] = 0;
    doc["state_tr_lab_a"] = "NORM";
    doc["state_tr_lab_b"] = "NORM";
    doc["retry_tr_lab_a"] = 0;
    doc["retry_tr_lab_b"] = 0;
    doc["perm_tr_lab_a"] = 0;
    doc["perm_tr_lab_b"] = 0;
    doc["both_fail"]   = 0;
    doc["safe_level"]  = 20;
    doc["low_level"]   = 30;
    doc["box_temp"]    = 0.0;
    doc["fan_on"]      = 0;
    doc["fan_threshold"] = 35.0;
    doc["mode"] = "AUTO";
    doc["error_active"] = 0;
    doc["error_messages"] = "";
    doc["cnt"] = 0;
    doc["mega_uptime"] = 0;
    doc["mega_free_ram"] = 0;

    // [PATCH WIFI-STATS] field WiFi untuk default data (Mega belum kirim)
    int rssiNow = WiFi.RSSI();
    doc["wifi_rssi"]             = rssiNow;
    doc["wifi_status"]           = (WiFi.status() == WL_CONNECTED) ? "UP" : "DOWN";
    doc["wifi_disc_reason"]      = (unsigned)lastDisconnectReason;
    doc["wifi_disc_reason_str"]  = wifiReasonStr(lastDisconnectReason);
    doc["wifi_down_duration_s"]  = (WiFi.status() == WL_CONNECTED)
                                   ? 0
                                   : (wifiDownTracking ? (millis() - wifiDownStartMs) / 1000 : 0);
    doc["wifi_disc_count_today"] = wifiDiscCountToday;
    doc["wifi_disc_count_week"]  = wifiDiscCountWeek;
    doc["wifi_disc_count_total"] = wifiDiscCountTotal;
    doc["wifi_down_total_s"]     = wifiDownTotalS;
    doc["wifi_rssi_min"]         = wifiRssiMinToday;
    doc["wifi_rssi_avg"]         = (wifiRssiSampleCount > 0)
                                   ? (int)(wifiRssiSumToday / wifiRssiSampleCount) : 0;
    if (rssiNow != 0) updateRssiStats(rssiNow);

    sendToServer(doc);
}

// ============================================================
//  SEND TO SERVER
// ============================================================
void sendToServer(JsonDocument& doc) {
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("WiFi not connected! Buffering...");
        String json;
        serializeJson(doc, json);
        appendToRamBuffer(json);
        return;
    }

    String jsonData;
    serializeJson(doc, jsonData);

    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    http.setTimeout(8000);

    int httpCode = http.POST(jsonData);

    if (httpCode == 200 || httpCode == 201) {
        Serial.println("Data sent successfully!");
        writeLogLine(jsonData);
    } else if (httpCode == 403) {
        Serial.println("MAC not registered!");
        appendToRamBuffer(jsonData);
    } else {
        Serial.println("HTTP POST failed: " + String(httpCode));
        appendToRamBuffer(jsonData);
    }
    http.end();
}

// ============================================================
//  LOOP
// ============================================================
void loop() {
    unsigned long currentMillis = millis();

    server.handleClient();

    // Baca UART dari Mega 2
    while (Serial2.available()) {
        char c = (char)Serial2.read();
        dataBuffer += c;
        if (c == '\n') {
            dataBuffer.trim();
            if (dataBuffer.length() > 0) {
                processMEGAData(dataBuffer);
            }
            dataBuffer = "";
        }
    }

    // Heartbeat / default data
    if (currentMillis - lastSend >= SEND_INTERVAL) {
        lastSend = currentMillis;
        if (currentMillis - lastRealDataTime >= SEND_INTERVAL) {
            if (hasRealData) {
                lastKnownDoc["timestamp"] = getTimestamp();
                lastKnownDoc["wifi_rssi"] = WiFi.RSSI();
                Serial.println("\nHeartbeat (data terakhir):");
                sendToServer(lastKnownDoc);
            } else {
                sendDefaultData();
            }
        }
    }

    // Flush RAM buffer periodik
    if (currentMillis - lastBufferFlush >= BUFFER_FLUSH_INTERVAL) {
        lastBufferFlush = currentMillis;
        flushRamBuffer();
    }

    // Polling ground level Mega 1
    if (currentMillis - lastGroundPoll >= GROUND_POLL_INTERVAL) {
        lastGroundPoll = currentMillis;
        pollGroundLevel();
    }
    handleSDBackgroundRetry();
    handleWiFiReconnect();

    // [PATCH WIFI-STATS] Simpan counter & cek rollover harian/mingguan
    maybeSaveWifiStats();
    checkWifiStatsRollover();

    delay(1);
}

// ============================================================
//  AUTO-RECONNECT WIFI
// ============================================================
void handleWiFiReconnect() {
    if (millis() - lastWiFiCheck < WIFI_CHECK_INTERVAL) return;
    lastWiFiCheck = millis();

    if (WiFi.status() != WL_CONNECTED && !isConnecting) {
        Serial.println("WiFi disconnected!");

        WiFi.disconnect(true);
        delay(200);
        WiFi.mode(WIFI_STA);
        delay(200);

        WiFi.setTxPower(WIFI_POWER_8_5dBm);
        esp_wifi_set_ps(WIFI_PS_NONE);

        Serial.print("Reconnecting");
        WiFi.begin(ssid, password);
        isConnecting = true;

        int attempts = 0;
        while (WiFi.status() != WL_CONNECTED && attempts < 20) {
            delay(500);
            Serial.print(".");
            attempts++;
        }
        Serial.println();
        isConnecting = false;

        if (WiFi.status() == WL_CONNECTED) {
            Serial.println("WiFi reconnected!");
            Serial.print("IP: "); Serial.println(WiFi.localIP());
            wifiConnected = true;
            consecutiveReconnectFailures = 0;

            MDNS.end();
            if (MDNS.begin(MDNS_HOSTNAME)) {
                MDNS.addService("http", "tcp", 80);
                Serial.println("mDNS di-refresh");
            }
        } else {
            Serial.println("Reconnect failed!");
            wifiConnected = false;
            consecutiveReconnectFailures++;
            Serial.printf("   Kegagalan: %d/%d\n",
                          consecutiveReconnectFailures, MAX_RECONNECT_FAILURES);

            if (consecutiveReconnectFailures >= MAX_RECONNECT_FAILURES) {
                Serial.println("Restart ESP32...");
                delay(500);
                ESP.restart();
            }
        }
    } else {
        if (!wifiConnected && WiFi.status() == WL_CONNECTED) {
            wifiConnected = true;
            Serial.println("WiFi connected!");
        }
        consecutiveReconnectFailures = 0;
    }
}

// ============================================================
//  GET TIMESTAMP (fallback lokal ESP, kalau Mega belum kirim)
// ============================================================
String getTimestamp() {
    unsigned long seconds = millis() / 1000;
    unsigned long hours   = (seconds / 3600) % 24;
    unsigned long minutes = (seconds % 3600) / 60;
    unsigned long secs    = seconds % 60;
    char buffer[20];
    sprintf(buffer, "%02d:%02d:%02d", hours, minutes, secs);
    return String(buffer);
}

// ============================================================
//  END OF PROGRAM
// ============================================================