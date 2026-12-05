/*
 * ====================================================================
 * MEGA 2 - TOREN LANTAI 5 (v18) - TANPA SD, FOKUS SENSOR + POMPA
 * ====================================================================
 * Changelog:
 *   v18: [RS485 HARDENING]
 *        - sendRS485() sekarang flush RX buffer sebelum & sesudah kirim
 *          (echo suppression untuk MAX485 half-duplex).
 *        - UART_INTERVAL diubah 5000ms -> 7000ms (relatif prima dengan
 *          GROUND_POLL_INTERVAL=11000ms di DevKit, kurangi bus contention).
 *        - Header comment + changelog dirapikan.
 *   v17: FIX stateStr(), serialCmdBuffer, handleManualAutoReturn posisi,
 *        loop() bersih, auto-return MANUAL->AUTO 10 menit, tombol toggle,
 *        OLED countdown, snprintf optimization.
 *
 * Yang TETAP:
 *   - 2x sensor ultrasonic BERGANTIAN tiap 30 detik + failover cepat
 *   - 1 jalur pompa Transfer Lab A/B (cooldown->test->retry->perm fail)
 *   - Flow switch, solenoid, LED indikator, buzzer
 *   - OLED 2 halaman + error fullscreen + snooze + reset 5 detik
 *   - RTC DS3231 + validasi + retry background
 *   - Kipas panel (via suhu RTC DS3231) + histeresis
 *   - Lampu Ground Tank (8 titik) + Lampu Toren Lt.5 (7 titik)
 *   - Threshold EEPROM: LT_LOW, LT_SAFE, LT_HIGH, FAN_TEMP
 *   - Command lokal: SET LOW/SAFE/HIGH/FAN, SHOW, TIME, SETTIME, HELP
 *   - Command dari DevKit: MODE_AUTO/MAN, PUMP_*_ON/OFF, RESET_ERROR,
 *     SETLOW:, SETSAFE:, SETHIGH:, SETFAN:, GLGND:
 *   - Semua output relay/LED AKTIF LOW (LOW = ON)
 * ====================================================================
 */

#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <RTClib.h>
#include <EEPROM.h>
#include <avr/wdt.h>

struct PumpChannel;

// ============================================================
//  KONFIGURASI NODE
// ============================================================
#define NODE_ID "MEGA_2"
#define NODE_LOCATION "TOREN_LANTAI_5"

// ============================================================
//  DEBUG FLAGS - matikan untuk hemat RAM di produksi
// ============================================================
#define SERIAL_DEBUG_JSON     0   // 1 = print JSON yang dikirim ke DevKit
#define SERIAL_DEBUG_PERIODIC 0   // 1 = print blok debug tiap 1 detik

// ============================================================
//  KONVENSI SINYAL OUTPUT (Aktif Low, lewat relay/resistor)
// ============================================================
#define RELAY_ON   LOW
#define RELAY_OFF  HIGH
#define LED_ON     HIGH
#define LED_OFF    LOW

// --- Lampu Level via ULN2003 (sinking driver) ---
// ULN2003: input HIGH -> output sink GND -> LED MENYALA
// Jadi logika lampu level = AKTIF HIGH (kebalikan relay)
#define LAMP_ON    HIGH
#define LAMP_OFF   LOW

// ============================================================
//  PIN DEFINITIONS
// ============================================================
// --- Sensor Ultrasonic ---
#define TRIG1 22
#define ECHO1 23
#define TRIG2 19
#define ECHO2 25

// --- Pompa Transfer Lab (jalur 1) ---
#define PUMP_TR_LAB_A 26
#define PUMP_TR_LAB_B 27

// --- Flow Switch (Pengaman) ---
#define FLOW_TR_LAB_A 2
#define FLOW_TR_LAB_B 3

// --- Pressure Switch (Trigger Utama) ---
#define PRESSURE_SWITCH_PIN 5  // <-- TAMBAHKAN INI

// --- LED Indikator ---
#define LED_PUMP_TR_LAB_A  A9
#define LED_PUMP_TR_LAB_B  A7
#define LED_ALL_ERROR      A5
#define LED_SYS_OK         A4

#define BUZZER 48

// --- Operator Buttons ---
#define BTN_TR_LAB_A A3
#define BTN_TR_LAB_B A2
#define BTN_MODE     A1
#define BTN_OLED     A0

// --- Solenoid ---
#define SOL_TR_LAB_A 28
#define SOL_TR_LAB_B 29

// --- Kipas panel ---
#define FAN_RELAY 31

// --- Relay Lampu Ground Tank ---
#define GND_LAMP_50   40
#define GND_LAMP_70   41
#define GND_LAMP_90   42
#define GND_LAMP_110  43
#define GND_LAMP_130  44
#define GND_LAMP_150  45
#define GND_LAMP_170  46
#define GND_LAMP_180  47

// --- Relay Lampu Toren Lantai 5 ---
#define TOREN_LAMP_60   32
#define TOREN_LAMP_70   33
#define TOREN_LAMP_80   35
#define TOREN_LAMP_90   36
#define TOREN_LAMP_100  37
#define TOREN_LAMP_110  38
#define TOREN_LAMP_120  39

// --- I2C: SDA=20, SCL=21 ---
// --- UART ke ESP32 DevKit: Serial2 TX=16, RX=17 ---
// --- RS485 MAX485: DE+RE disatukan ke pin 4 ---
#define RS485_DE_RE 4

// ============================================================
//  OBJECTS
// ============================================================
U8G2_SH1106_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);
RTC_DS3231 rtc;

// ============================================================
//  KONSTANTA SENSOR & TANDON
// ============================================================
#define TANK_HEIGHT_CM        200.0
#define SENSOR_OFFSET_CM      10.0
#define MIN_SENSOR_DISTANCE   5.0
#define MAX_SENSOR_DISTANCE   400.0
#define SENSOR_AVG_SAMPLES    3
#define SENSOR_READ_DELAY     20
#define SENSOR_ERROR_THRESHOLD  3
#define SENSOR_RECOVERY_COUNT   5
#define SENSOR_SWITCH_INTERVAL  30000UL

// ============================================================
//  KONSTANTA FLOW & PUMP
// ============================================================
#define NO_FLOW_TIMEOUT        20000UL
#define FLOW_ERROR_COOLDOWN    60000UL
#define PUMP_TEST_DURATION     20000UL
#define SOLENOID_OPEN_DURATION 10000UL
#define MAX_FLOW_RETRY_COUNT   3
#define BUTTON_DEBOUNCE_DELAY  50UL
#define BLINK_INTERVAL         500UL
#define MANUAL_PULSE_DURATION  10000UL

// ============================================================
//  THRESHOLD TOREN LANTAI 5 - SETTING VIA SERIAL + EEPROM
// ============================================================
float LT_LOW_THRESHOLD  = 70.0;
float LT_SAFE_THRESHOLD = 50.0;
float LT_HIGH_THRESHOLD = 175.0;

// ==== KONTROL KIPAS BERDASARKAN SUHU (sensor internal RTC DS3231) ====
float boxTemp = 0.0;
bool  fanOn = false;
float FAN_TEMP_THRESHOLD = 35.0;
#define FAN_HYSTERESIS 2.0

#define EEPROM_ADDR_SAFE   0
#define EEPROM_ADDR_MAGIC  4
#define EEPROM_ADDR_LOW    5
#define EEPROM_ADDR_FAN    9
#define EEPROM_ADDR_HIGH   13
#define EEPROM_MAGIC_VALUE 0xB3
#define EEPROM_ADDR_PRIMARY 17

// ============================================================
//  [V13_16] MASTER LIST ERROR UNTUK OLED - BAHASA RAMAH TEKNISI
// ============================================================
struct ErrorRef {
    const char* code;
    const char* judul;
    const char* saran;
};

const ErrorRef errorRef[] = {
    {"SENSOR1 ERR",              "SENSOR 1 RUSAK",  "Cek kabel sensor 1"},
    {"SENSOR2 ERR",              "SENSOR 2 RUSAK",  "Cek kabel sensor 2"},
    {"SENSOR1&2 ERR",            "SENSOR 1&2 RUSAK","Cek 2 sensor US"},
    {"BOTH SENSOR FAIL",         "SENSOR MATI",     "Cek 2 sensor US"},
    {"TR_LAB_A PERMANENT FAIL",  "POMPA A GAGAL",   "Cek pompa A & flow"},
    {"TR_LAB_B PERMANENT FAIL",  "POMPA B GAGAL",   "Cek pompa B & flow"},
    {"LEVEL KRITIS",             "AIR KRITIS",      "Cek Ground Tank"},
    {"OVERHEAT ESP32",           "PANEL PANAS",     "Cek kipas panel"},
    {"RTC ERROR",                "RTC RUSAK",       "Cek kabel I2C"},
    {"SD ERROR",                 "SD RUSAK",        "Cek SD card"},
    {"WIFI ERROR",               "WIFI PUTUS",      "Cek sinyal WiFi"},
    {"OVERFILL",                 "TANDON PENUH",    "Matikan pompa inlet"},
};

const ErrorRef* findErrorRef(const char* code) {
    for (unsigned int i = 0; i < sizeof(errorRef) / sizeof(errorRef[0]); i++) {
        if (strcmp(errorRef[i].code, code) == 0) return &errorRef[i];
    }
    return nullptr;
}

// ============================================================
//  GLOBAL VARIABLES - SENSOR
// ============================================================
float rawSensor1 = 0, rawSensor2 = 0;
float gl_cm = 0.0;
float groundLevel = -1.0;
int sensor_active = 0;
int sensor1ErrorCount = 0, sensor2ErrorCount = 0;
int sensor1RecoveryCounter = 0, sensor2RecoveryCounter = 0;
bool error_sensor1 = false, error_sensor2 = false;
bool sensor1Available = true, sensor2Available = true;
bool both_fail = false;
bool pressureSwitchActive = false; // <-- TAMBAHKAN INI (di dekat variabel global)
unsigned long lastSensorSwitch = 0;

// ============================================================
//  MODE & OPERATOR
// ============================================================
enum Mode { AUTO, MANUAL };
Mode current_mode = AUTO;
int primaryTransferPump = 1;  // 1 = Pompa A, 2 = Pompa B

// ============================================================
//  PUMP CHANNEL
// ============================================================
enum FlowState { NORM, COOL, TEST };

struct PumpChannel {
    const char* name;
    uint8_t pumpPin, flowPin, ledPin, solPin, btnPin;

    bool flowOK;
    bool pumpOn;
    bool errorFlow;
    int  retry;
    bool perm;
    FlowState state;

    unsigned long noFlowTimerStart; bool noFlowTimerRunning;
    unsigned long errorTime;
    unsigned long testStart;
    bool solOpen; unsigned long solCloseTime;

    bool manualPulseActive; unsigned long manualPulseEnd;
    bool lastBtnState; unsigned long lastDebounce;
};

PumpChannel ch[2] = {
    {"TR_LAB_A", PUMP_TR_LAB_A, FLOW_TR_LAB_A, LED_PUMP_TR_LAB_A, SOL_TR_LAB_A, BTN_TR_LAB_A,
     true, false, false, 0, false, NORM, 0, false, 0, 0, false, 0, false, 0, HIGH, 0},
    {"TR_LAB_B", PUMP_TR_LAB_B, FLOW_TR_LAB_B, LED_PUMP_TR_LAB_B, SOL_TR_LAB_B, BTN_TR_LAB_B,
     true, false, false, 0, false, NORM, 0, false, 0, 0, false, 0, false, 0, HIGH, 0}
};

// ============================================================
//  ERROR / ALARM
// ============================================================
bool error_active = false;
bool alarm_acknowledged = false;
bool error_blink_state = false;
unsigned long error_blink_timer = 0;
unsigned long error_start_time = 0;
unsigned long alarm_snooze_timer = 0;
const unsigned long ALARM_SNOOZE_DURATION = 120000;
String error_messages = "";

// ============================================================
//  OLED
// ============================================================
bool oled_on = false;
unsigned long oled_timer = 0;
const unsigned long OLED_TIMEOUT = 600000;
bool last_btn_oled_state = HIGH;
unsigned long last_debounce_oled = 0;
int oledPage = 1;
char heartbeatChars[4] = {'|', '/', '-', '\\'};
uint8_t heartbeatIdx = 0;
const unsigned long OLED_SPLASH_DURATION = 7000;
const unsigned long OLED_RESET_HOLD_TIME = 5000;
unsigned long btn_oled_hold_start = 0;
bool last_btn_mode = HIGH;
unsigned long last_debounce_mode = 0;

// ============================================================
//  ROTASI PESAN ERROR FULLSCREEN
// ============================================================
#define MAX_ERROR_ITEMS 8
String errorList[MAX_ERROR_ITEMS];
int errorCount = 0;
int errorRotateIndex = 0;
unsigned long errorRotateTimer = 0;
const unsigned long ERROR_ROTATE_INTERVAL = 2000UL;

// ============================================================
//  RTC - status & retry background
// ============================================================
bool rtcOK = false;
unsigned long lastRTCRetry = 0;
const unsigned long RTC_RETRY_INTERVAL = 5000UL;

// ============================================================
//  TIMING
//  [v18] UART_INTERVAL 5000 -> 7000ms (relatif prima dengan 11000ms
//        DevKit) untuk kurangi kemungkinan bus contention half-duplex.
// ============================================================
unsigned long loop_counter = 0;
unsigned long last_read = 0;
const unsigned long READ_INTERVAL = 1000;
unsigned long last_uart = 0;
const unsigned long UART_INTERVAL = 7000;

String serialCmdBuffer = "";

// ============================================================
//  AUTO-RETURN MANUAL -> AUTO
// ============================================================
unsigned long lastManualActivity = 0;
const unsigned long MANUAL_AUTO_RETURN_MS = 10UL * 60UL * 1000UL;

// ============================================================
//  FUNCTION PROTOTYPES
// ============================================================
void sendRS485(const char* data);
void sendRS485(const String& data);
float readUltrasonicSensor(int trig, int echo);
float readUltrasonicSensorAvg(int trig, int echo);
float getWaterLevelFromSensor(int sensorNum, bool &err);
bool hasValidSensor();
void readSensors();
void readInputs();
void handleFanControl();
void handleFlowError(PumpChannel &c);
void handleSolenoid(PumpChannel &c);
void setPumpCh(PumpChannel &c, bool state, bool fromManual = false);
void controlPumpPair(PumpChannel &ch_a, PumpChannel &ch_b, bool destFull) {
    bool validSensor = hasValidSensor();
    
    // 1. Fail-safe: Jika sensor level rusak, matikan semua pompa
    if (both_fail) {
        if (ch_a.pumpOn && !ch_a.manualPulseActive) setPumpCh(ch_a, false);
        if (ch_b.pumpOn && !ch_b.manualPulseActive) setPumpCh(ch_b, false);
        return;
    }

    // Tentukan Pompa Primary dan Backup
    PumpChannel &primary = (primaryTransferPump == 1) ? ch_a : ch_b;
    PumpChannel &backup  = (primaryTransferPump == 1) ? ch_b : ch_a;

    // ============================================================
    // 2. LOGIKA POMPA PRIMARY (Trigger: Pressure Switch)
    // ============================================================
    if (primary.state != TEST) {
        if (!primary.manualPulseActive) {
            // Safety Interlock: Jangan nyalakan jika level air di bawah ambang kritis (SAFE)
            bool isLevelSafe = (gl_cm > LT_SAFE_THRESHOLD);
            
            // Jika pressure switch meminta air, dan level aman, dan pompa tidak error
            if (pressureSwitchActive && isLevelSafe && !primary.errorFlow && !primary.perm) {
                if (!primary.pumpOn) {
                    setPumpCh(primary, true); // Nyalakan pompa
                }
            } 
            // Jika pressure switch sudah terpenuhi (tekanan naik) ATAU level air kritis
            else {
                if (primary.pumpOn) {
                    setPumpCh(primary, false); // Matikan pompa
                }
            }
        }
    }

    // ============================================================
    // 3. LOGIKA POMPA BACKUP (Hanya jalan jika Primary rusak permanen)
    // ============================================================
    if (backup.state != TEST) {
        if (!backup.manualPulseActive) {
            // Backup hanya jalan jika Primary rusak permanen (perm)
            if (primary.perm) {
                bool isLevelSafe = (gl_cm > LT_SAFE_THRESHOLD);
                
                // Trigger backup juga dari pressure switch yang sama
                if (pressureSwitchActive && isLevelSafe && !backup.errorFlow && !backup.perm) {
                    if (!backup.pumpOn) {
                        setPumpCh(backup, true);
                    }
                } else {
                    if (backup.pumpOn) {
                        setPumpCh(backup, false);
                    }
                }
            } else {
                // Jika Primary masih sehat, pastikan Backup selalu mati
                if (backup.pumpOn) setPumpCh(backup, false);
            }
        }
    }
}


void handleManualButton(PumpChannel &c);
void handleOledButton();
void handleModeButton();
void handleManualAutoReturn();
void updateLamps();
void checkErrors();
void updateLEDs();
void updateOLED();
void drawOLEDStatus();
void drawOLEDPage2();
void drawOLEDErrorFullscreen();
String getTimestamp();
void sendToESP32();
void processCommand(String cmd);
void performSoftReset();   // [v24] soft reset tanpa restart MCU
void printDebug();
void loadThresholds();
void saveThresholds();
void savePrimaryPump();   // [v24] simpan primary pump ke EEPROM
void processSerialCommand(String cmd);
void printThresholdHelp();
const char* stateStr(FlowState s);
bool isValidDateTime(const DateTime &t);
void handleRTCBackgroundRetry();
int availableMemory();

// ============================================================
//  STATE STRING
// ============================================================
const char* stateStr(FlowState s) {
    return s == NORM ? "NORM" : (s == COOL ? "COOL" : "TEST");
}

// ============================================================
//  RS485 HELPER (half-duplex MAX485) - v18 ECHO SUPPRESSION
//  DE+RE disatukan ke RS485_DE_RE.
//  HIGH = mode kirim, LOW = mode terima.
//
//  Echo suppression:
//    1. Buang byte sisa RX sebelum kirim (kalau ada sisa command/echo)
//    2. Set DE/RE HIGH, kirim, flush (tunggu byte keluar)
//    3. Set DE/RE LOW, beri delay kecil, lalu buang echo yang masuk
//       ke RX sendiri (karena half-duplex, TX kita "terdengar" di RX)
// ============================================================
void sendRS485(const char* data) {
    // [1] Buang byte sisa di RX buffer sebelum kirim
    while (Serial2.available()) Serial2.read();

    // [2] Kirim
    digitalWrite(RS485_DE_RE, HIGH);
    delayMicroseconds(80);
    Serial2.print(data);
    Serial2.flush();                     // tunggu byte selesai keluar
    delayMicroseconds(80);
    digitalWrite(RS485_DE_RE, LOW);

    // [3] Buang echo (byte yang kita kirim tadi "terdengar" di RX sendiri)
    delay(2);
    while (Serial2.available()) Serial2.read();
}

void sendRS485(const String& data) {
    sendRS485(data.c_str());
}

// ============================================================
//  SETUP
// ============================================================
void setup() {
    Serial.begin(115200);
    Serial.println(F("\n\n========================================"));
    Serial.println(F("WATER PUMP MONITORING - MEGA #2 v18"));
    Serial.println(F("TOREN LANTAI 5 - TANPA SD"));
    Serial.println(F("========================================"));

    loadThresholds();
    
    // --- TAMBAHKAN DI SINI ---
    byte savedPrimary = EEPROM.read(EEPROM_ADDR_PRIMARY);
    primaryTransferPump = (savedPrimary == 2) ? 2 : 1;
    Serial.print(F("Primary Pump dimuat dari EEPROM: ")); 
    Serial.println(primaryTransferPump == 1 ? "A" : "B");
    // -------------------------

    printThresholdHelp();
    pinMode(RS485_DE_RE, OUTPUT);
    digitalWrite(RS485_DE_RE, LOW);          // default: mode terima
    Serial2.begin(115200);
    Serial.println(F("OK Serial2 initialized (pin 16=TX, 17=RX) -> ESP32 DevKit"));
    Serial.println(F("OK RS485 DE/RE pin 4 initialized (echo suppression aktif)"));

    Wire.begin();
    Wire.setWireTimeout(3000, true);

    oled.begin();

    rtcOK = rtc.begin();
    if (!rtcOK) Serial.println(F("X RTC not found! (akan retry otomatis di background)"));
    else if (!isValidDateTime(rtc.now())) {
        Serial.println(F("X RTC terbaca tapi datanya TIDAK VALID - waktu TIDAK dipakai sampai valid"));
        rtcOK = false;
    } else Serial.println(F("OK RTC initialized"));

    pinMode(53, OUTPUT);
    digitalWrite(53, HIGH);
    pinMode(PRESSURE_SWITCH_PIN, INPUT_PULLUP); 
    pinMode(TRIG1, OUTPUT); pinMode(ECHO1, INPUT);
    pinMode(TRIG2, OUTPUT); pinMode(ECHO2, INPUT);
    pinMode(BTN_OLED, INPUT_PULLUP);
    pinMode(BTN_MODE, INPUT_PULLUP);

    for (int i = 0; i < 2; i++) {
        pinMode(ch[i].pumpPin, OUTPUT);
        pinMode(ch[i].flowPin, INPUT_PULLUP);
        pinMode(ch[i].ledPin, OUTPUT);
        pinMode(ch[i].solPin, OUTPUT);
        pinMode(ch[i].btnPin, INPUT_PULLUP);
        digitalWrite(ch[i].pumpPin, RELAY_OFF);
        digitalWrite(ch[i].solPin, RELAY_OFF);
        digitalWrite(ch[i].ledPin, LED_OFF);
    }

    int gndLamps[8] = {GND_LAMP_50, GND_LAMP_70, GND_LAMP_90, GND_LAMP_110,
                       GND_LAMP_130, GND_LAMP_150, GND_LAMP_170, GND_LAMP_180};
    int torenLamps[7] = {TOREN_LAMP_60, TOREN_LAMP_70, TOREN_LAMP_80, TOREN_LAMP_90,
                         TOREN_LAMP_100, TOREN_LAMP_110, TOREN_LAMP_120};
    for (int i = 0; i < 8; i++) { pinMode(gndLamps[i], OUTPUT); digitalWrite(gndLamps[i], LAMP_OFF); }
    for (int i = 0; i < 7; i++) { pinMode(torenLamps[i], OUTPUT); digitalWrite(torenLamps[i], LAMP_OFF); }

    pinMode(FAN_RELAY, OUTPUT);
    digitalWrite(FAN_RELAY, RELAY_OFF);

    pinMode(BUZZER, OUTPUT); digitalWrite(BUZZER, LOW);
    pinMode(LED_ALL_ERROR, OUTPUT); digitalWrite(LED_ALL_ERROR, LED_OFF);
    pinMode(LED_SYS_OK, OUTPUT); digitalWrite(LED_SYS_OK, LED_ON);

    Serial.println(F("OK All pins initialized (TANPA SD)"));
    Serial.println(F("SYSTEM READY!\n"));

    oled.setPowerSave(0);
    oled.clearBuffer();
    oled.setFont(u8g2_font_ncenB08_tr);
    oled.drawStr(6, 25, "SMART FACTORY");
    oled.drawStr(20, 41, "DASHBOARD");
    oled.setFont(u8g2_font_6x10_tr);
    oled.drawStr(18, 58, "TOREN LANTAI 5 v18");
    oled.sendBuffer();
    delay(OLED_SPLASH_DURATION);
    oled_on = false;
    oled.clearBuffer();
    oled.sendBuffer();
}

// ============================================================
//  MAIN LOOP
// ============================================================
void loop() {
    unsigned long now = millis();

    handleOledButton();
    handleModeButton();
    handleManualAutoReturn();
    for (int i = 0; i < 2; i++) handleManualButton(ch[i]);

    if (now - last_read >= READ_INTERVAL) {
        last_read = now;
        loop_counter++;

        readSensors();
        readInputs();
        handleFanControl();

        for (int i = 0; i < 2; i++) handleFlowError(ch[i]);
        for (int i = 0; i < 2; i++) handleSolenoid(ch[i]);

        if (current_mode == AUTO) {
            controlPumpPair(ch[0], ch[1], false);
        }

        updateLamps();
        checkErrors();
        if (oled_on) updateOLED();
        updateLEDs();
        printDebug();
    }

    handleRTCBackgroundRetry();

    if (now - last_uart >= UART_INTERVAL) { last_uart = now; sendToESP32(); }

    if (Serial2.available()) {
        String cmd = Serial2.readStringUntil('\n');
        processCommand(cmd);
    }

    while (Serial.available()) {
        char c = (char)Serial.read();
        if (c == '\n') {
            if (serialCmdBuffer.length() > 0) processSerialCommand(serialCmdBuffer);
            serialCmdBuffer = "";
        } else if (c != '\r') {
            serialCmdBuffer += c;
        }
    }

    if (oled_on && (now - oled_timer >= OLED_TIMEOUT) && !error_active) {
        oled_on = false;
        oled.clearBuffer();
        oled.sendBuffer();
    }
    if (error_active && !oled_on) { oled_on = true; oled_timer = now; }

    if (error_active && !alarm_acknowledged) {
        if (now - error_blink_timer >= BLINK_INTERVAL) {
            error_blink_timer = now;
            error_blink_state = !error_blink_state;
            if (oled_on) updateOLED();
            digitalWrite(BUZZER, error_blink_state ? HIGH : LOW);
        }
    } else {
        digitalWrite(BUZZER, LOW);
    }

    if (alarm_acknowledged && error_active && (now - alarm_snooze_timer >= ALARM_SNOOZE_DURATION)) {
        alarm_acknowledged = false;
        error_blink_timer = now;
        error_blink_state = false;
        oled_on = true;
        oled_timer = now;
        updateOLED();
    }

    delay(10);
}

// ============================================================
//  AUTO-RETURN MANUAL -> AUTO
// ============================================================
void handleManualAutoReturn() {
    if (current_mode != MANUAL) return;

    unsigned long now = millis();
    if (now - lastManualActivity >= MANUAL_AUTO_RETURN_MS) {
        current_mode = AUTO;
        Serial.println(F("[MODE] Auto-return ke AUTO setelah 10 menit idle"));
        sendRS485("MODE_AUTO\r\n");

        if (!oled_on) { oled.setPowerSave(0); oled_on = true; oledPage = 1; }
        oled_timer = now;
        updateOLED();
    }
}

// ============================================================
//  THRESHOLD SETTINGS (EEPROM)
// ============================================================
void loadThresholds() {
    byte magic = EEPROM.read(EEPROM_ADDR_MAGIC);
    if (magic == EEPROM_MAGIC_VALUE) {
        EEPROM.get(EEPROM_ADDR_SAFE, LT_SAFE_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_LOW, LT_LOW_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_FAN, FAN_TEMP_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_HIGH, LT_HIGH_THRESHOLD);
        bool valid = !isnan(LT_SAFE_THRESHOLD) && !isnan(LT_LOW_THRESHOLD) &&
                     !isnan(FAN_TEMP_THRESHOLD) && !isnan(LT_HIGH_THRESHOLD) &&
                     LT_SAFE_THRESHOLD >= 0 && LT_SAFE_THRESHOLD < LT_LOW_THRESHOLD &&
                     LT_LOW_THRESHOLD < LT_HIGH_THRESHOLD &&
                     LT_HIGH_THRESHOLD <= (TANK_HEIGHT_CM - SENSOR_OFFSET_CM - MIN_SENSOR_DISTANCE) &&
                     FAN_TEMP_THRESHOLD >= 20 && FAN_TEMP_THRESHOLD <= 70;
        if (!valid) {
            Serial.println(F("Nilai EEPROM tidak valid, pakai default"));
            LT_LOW_THRESHOLD = 70.0;
            LT_SAFE_THRESHOLD = 50.0;
            LT_HIGH_THRESHOLD = 175.0;
            FAN_TEMP_THRESHOLD = 35.0;
            saveThresholds();
        } else {
            Serial.println(F("OK Threshold dimuat dari EEPROM"));
        }
    } else {
        Serial.println(F("EEPROM belum pernah di-set, menyimpan default"));
        saveThresholds();
    }
    Serial.print(F("   LT LOW (operasional distribusi): ")); Serial.print(LT_LOW_THRESHOLD); Serial.println(F(" cm"));
    Serial.print(F("   LT SAFE (Ambang Kritis - alarm): ")); Serial.print(LT_SAFE_THRESHOLD); Serial.println(F(" cm"));
    Serial.print(F("   LT HIGH (batas atas - overfill): ")); Serial.print(LT_HIGH_THRESHOLD); Serial.println(F(" cm"));
    Serial.print(F("   FAN threshold (suhu panel): ")); Serial.print(FAN_TEMP_THRESHOLD); Serial.println(F(" C"));
}

void saveThresholds() {
    EEPROM.put(EEPROM_ADDR_LOW, LT_LOW_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_SAFE, LT_SAFE_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_FAN, FAN_TEMP_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_HIGH, LT_HIGH_THRESHOLD);
    EEPROM.write(EEPROM_ADDR_MAGIC, EEPROM_MAGIC_VALUE);
}
// ============================================================
//  [v24] Simpan Primary Pump ke EEPROM
//  (meniru savePrimaryPump() Mega 1 v22.8)
// ============================================================
void savePrimaryPump() {
    EEPROM.write(EEPROM_ADDR_PRIMARY, (byte)primaryTransferPump);
    Serial.print(F("[EEPROM] Primary Pump disimpan: "));
    Serial.println(primaryTransferPump == 1 ? "A" : "B");
}

void printThresholdHelp() {
    Serial.println(F("========================================"));
    Serial.println(F("MEGA #2 v18 - TOREN LANTAI 5 - COMMAND LIST"));
    Serial.println(F("========================================"));
    Serial.println(F("  SET LOW <cm>           -> batas operasional distribusi"));
    Serial.println(F("  SET SAFE <cm>          -> Ambang Kritis (alarm, HARUS < SET LOW)"));
    Serial.println(F("  SET HIGH <cm>          -> batas atas overfill (HARUS > SET LOW)"));
    Serial.println(F("  SET FAN <celsius>      -> threshold suhu panel kipas"));
    Serial.println(F("  SHOW                   -> tampilkan nilai & level saat ini"));
    Serial.println(F("  TIME                   -> lihat waktu RTC saat ini"));
    Serial.println(F("  SETTIME YYYY-MM-DD HH:MM:SS -> set waktu RTC manual"));
    Serial.println(F("  SETTIME NOW            -> set RTC = waktu compile sketch"));
    Serial.println(F("  HELP                   -> bantuan ini"));
    Serial.println(F("Contoh: SET LOW 30 / SET SAFE 20 / SET HIGH 175 / SET FAN 35"));
    Serial.println(F("========================================\n"));
}

void processSerialCommand(String cmd) {
    cmd.trim();
    String up = cmd; up.toUpperCase();

    if (up == "SHOW") {
        Serial.println(F("========================================"));
        Serial.print(F("LT LOW  : ")); Serial.print(LT_LOW_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("LT SAFE : ")); Serial.print(LT_SAFE_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("LT HIGH : ")); Serial.print(LT_HIGH_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("FAN thr : ")); Serial.print(FAN_TEMP_THRESHOLD); Serial.println(F(" C"));
        Serial.print(F("Level Toren Lt.5 saat ini: ")); Serial.print(gl_cm); Serial.println(F(" cm"));
        Serial.print(F("Level Ground Tank (dari Mega1): ")); Serial.print(groundLevel); Serial.println(F(" cm"));
        Serial.print(F("Suhu panel: ")); Serial.print(boxTemp); Serial.print(F(" C | Kipas: "));
        Serial.println(fanOn ? F("ON") : F("OFF"));
        Serial.print(F("Free RAM: ")); Serial.print(availableMemory()); Serial.println(F(" bytes"));
        Serial.println(F("========================================"));
        return;
    }
    if (up == "HELP") { printThresholdHelp(); return; }
    if (up.startsWith("SET LOW ")) {
        float val = cmd.substring(8).toFloat();
        if (val < 0 || val > TANK_HEIGHT_CM || val <= LT_SAFE_THRESHOLD || val >= LT_HIGH_THRESHOLD) {
            Serial.println(F("Nilai tidak valid! Harus > LT SAFE dan < LT HIGH"));
            return;
        }
        LT_LOW_THRESHOLD = val;
        saveThresholds();
        Serial.print(F("OK LT LOW diset: ")); Serial.print(val); Serial.println(F(" cm (tersimpan)"));
        return;
    }
    if (up.startsWith("SET SAFE ")) {
        float val = cmd.substring(9).toFloat();
        if (val < 0 || val >= LT_LOW_THRESHOLD) {
            Serial.println(F("Nilai tidak valid! Harus 0..TANK_HEIGHT_CM dan < LT LOW"));
            return;
        }
        LT_SAFE_THRESHOLD = val;
        saveThresholds();
        Serial.print(F("OK LT SAFE diset: ")); Serial.print(val); Serial.println(F(" cm (tersimpan)"));
        return;
    }
    if (up.startsWith("SET HIGH ")) {
        float val = cmd.substring(9).toFloat();
        if (val <= LT_LOW_THRESHOLD || val > (TANK_HEIGHT_CM - SENSOR_OFFSET_CM - MIN_SENSOR_DISTANCE)) {
            Serial.println(F("Nilai tidak valid! Harus > LT LOW dan <= TANK_HEIGHT_CM"));
            return;
        }
        LT_HIGH_THRESHOLD = val;
        saveThresholds();
        Serial.print(F("OK LT HIGH diset: ")); Serial.print(val); Serial.println(F(" cm (tersimpan)"));
        return;
    }
    if (up.startsWith("SET FAN ")) {
        float val = cmd.substring(8).toFloat();
        if (val < 20 || val > 70) {
            Serial.println(F("Nilai tidak valid! Harus 20-70 C"));
            return;
        }
        FAN_TEMP_THRESHOLD = val;
        saveThresholds();
        Serial.print(F("OK FAN threshold diset: ")); Serial.print(val); Serial.println(F(" C (tersimpan)"));
        return;
    }
    if (up == "TIME") {
        Serial.println(F("========================================"));
        Serial.print(F("Status RTC: ")); Serial.println(rtcOK ? F("OK") : F("ERROR"));
        Serial.print(F("Waktu RTC saat ini: ")); Serial.println(getTimestamp());
        Serial.println(F("========================================"));
        return;
    }
    if (up.startsWith("SETTIME")) {
        String arg = cmd.substring(7);
        arg.trim();
        if (arg.equalsIgnoreCase("NOW")) {
            rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
            Serial.println(F("OK RTC diset = waktu compile sketch"));
        } else {
            int y, mo, d, h, mi, s;
            if (sscanf(arg.c_str(), "%d-%d-%d %d:%d:%d", &y, &mo, &d, &h, &mi, &s) == 6) {
                rtc.adjust(DateTime(y, mo, d, h, mi, s));
                Serial.println(F("OK RTC diset manual"));
            } else {
                Serial.println(F("Format salah! Pakai: SETTIME YYYY-MM-DD HH:MM:SS atau SETTIME NOW"));
                return;
            }
        }
        rtcOK = isValidDateTime(rtc.now());
        Serial.print(F("Waktu sekarang: ")); Serial.println(getTimestamp());
        return;
    }

    Serial.println(F("Command tidak dikenal. Ketik HELP untuk bantuan."));
}

// ============================================================
//  SENSOR FUNCTIONS
// ============================================================
float readUltrasonicSensor(int trig, int echo) {
    digitalWrite(trig, LOW); delayMicroseconds(2);
    digitalWrite(trig, HIGH); delayMicroseconds(10);
    digitalWrite(trig, LOW);
    long duration = pulseIn(echo, HIGH, 30000);
    if (duration == 0) return -1;
    float distance = duration * 0.0343 / 2;
    if (distance < MIN_SENSOR_DISTANCE || distance > MAX_SENSOR_DISTANCE) return -2;
    return distance;
}

float readUltrasonicSensorAvg(int trig, int echo) {
    float samples[SENSOR_AVG_SAMPLES];
    int validSamples = 0;
    float sum = 0;
    for (int i = 0; i < SENSOR_AVG_SAMPLES; i++) {
        float d = readUltrasonicSensor(trig, echo);
        if (d > 0 && d < MAX_SENSOR_DISTANCE) { samples[validSamples] = d; sum += d; validSamples++; }
        delay(SENSOR_READ_DELAY);
    }
    if (validSamples == 0) return -1;
    float avg = sum / validSamples;
    if (validSamples >= 3) {
        for (int i = 0; i < validSamples - 1; i++)
            for (int j = 0; j < validSamples - i - 1; j++)
                if (samples[j] > samples[j + 1]) { float t = samples[j]; samples[j] = samples[j + 1]; samples[j + 1] = t; }
        float median = samples[validSamples / 2];
        if (abs(avg - median) > 10) avg = median;
    }
    return avg;
}

float getWaterLevelFromSensor(int sensorNum, bool &err) {
    float distance;
    err = false;
    if (sensorNum == 1) distance = readUltrasonicSensorAvg(TRIG1, ECHO1);
    else distance = readUltrasonicSensorAvg(TRIG2, ECHO2);
    if (distance < 0) { err = true; return 0; }
    float level = TANK_HEIGHT_CM - (distance + SENSOR_OFFSET_CM);
    if (level < 0) level = 0;
    if (level > TANK_HEIGHT_CM) level = TANK_HEIGHT_CM;
    return level;
}

bool hasValidSensor() {
    return (sensor1Available && !error_sensor1) || (sensor2Available && !error_sensor2);
}

void readSensors() {
    float level1, level2;
    bool err1, err2;
    level1 = getWaterLevelFromSensor(1, err1);
    level2 = getWaterLevelFromSensor(2, err2);
    rawSensor1 = level1; rawSensor2 = level2;

    if (err1) {
        sensor1ErrorCount++;
        if (sensor1ErrorCount >= SENSOR_ERROR_THRESHOLD && !error_sensor1) { error_sensor1 = true; sensor1Available = false; sensor1RecoveryCounter = 0; }
        sensor1RecoveryCounter = 0;
    } else {
        if (error_sensor1) {
            sensor1RecoveryCounter++;
            if (sensor1RecoveryCounter >= SENSOR_RECOVERY_COUNT) { error_sensor1 = false; sensor1Available = true; sensor1ErrorCount = 0; sensor1RecoveryCounter = 0; }
        } else if (sensor1ErrorCount > 0) sensor1ErrorCount--;
    }

    if (err2) {
        sensor2ErrorCount++;
        if (sensor2ErrorCount >= SENSOR_ERROR_THRESHOLD && !error_sensor2) { error_sensor2 = true; sensor2Available = false; sensor2RecoveryCounter = 0; }
        sensor2RecoveryCounter = 0;
    } else {
        if (error_sensor2) {
            sensor2RecoveryCounter++;
            if (sensor2RecoveryCounter >= SENSOR_RECOVERY_COUNT) { error_sensor2 = false; sensor2Available = true; sensor2ErrorCount = 0; sensor2RecoveryCounter = 0; }
        } else if (sensor2ErrorCount > 0) sensor2ErrorCount--;
    }

    both_fail = (!sensor1Available || error_sensor1) && (!sensor2Available || error_sensor2);

    if (sensor_active == 0) sensor_active = 1;

    unsigned long now = millis();

    bool activeIsBad = (sensor_active == 1) ? (!sensor1Available || error_sensor1) : (!sensor2Available || error_sensor2);
    if (activeIsBad && !both_fail) {
        sensor_active = (sensor_active == 1) ? 2 : 1;
        lastSensorSwitch = now;
    }
    else if (now - lastSensorSwitch >= SENSOR_SWITCH_INTERVAL) {
        int target = (sensor_active == 1) ? 2 : 1;
        bool targetBad = (target == 1) ? (!sensor1Available || error_sensor1) : (!sensor2Available || error_sensor2);
        if (!targetBad) {
            sensor_active = target;
        }
        lastSensorSwitch = now;
    }

    if (both_fail) { sensor_active = 0; gl_cm = 0; }
    else gl_cm = (sensor_active == 1) ? level1 : level2;

    if (gl_cm > TANK_HEIGHT_CM) gl_cm = TANK_HEIGHT_CM;
    if (gl_cm < 0) gl_cm = 0;
}

// ============================================================
//  INPUTS LAIN
// ============================================================
void readInputs() {
    // Baca Flow Switch (pengaman)
    for (int i = 0; i < 2; i++) ch[i].flowOK = (digitalRead(ch[i].flowPin) == LOW);
    
    // Baca Pressure Switch (Trigger Utama)
    // Asumsi: Pressure switch tipe Normally Open (NO), saat tekanan turun -> terhubung ke GND -> LOW
    pressureSwitchActive = (digitalRead(PRESSURE_SWITCH_PIN) == LOW); // <-- TAMBAHKAN INI
}

// ============================================================
//  KONTROL KIPAS
// ============================================================
void handleFanControl() {
    if (!rtcOK) return;

    boxTemp = rtc.getTemperature();

    if (!fanOn && boxTemp >= FAN_TEMP_THRESHOLD) {
        fanOn = true;
        digitalWrite(FAN_RELAY, RELAY_ON);
        Serial.print(F("Suhu panel ")); Serial.print(boxTemp); Serial.println(F("C -> KIPAS ON"));
    } else if (fanOn && boxTemp <= (FAN_TEMP_THRESHOLD - FAN_HYSTERESIS)) {
        fanOn = false;
        digitalWrite(FAN_RELAY, RELAY_OFF);
        Serial.print(F("Suhu panel ")); Serial.print(boxTemp); Serial.println(F("C -> KIPAS OFF"));
    }
}

// ============================================================
//  FLOW ERROR HANDLING
// ============================================================
void handleFlowError(PumpChannel &c) {
    unsigned long now = millis();

    if (c.perm) {
        if (c.pumpOn && !c.manualPulseActive) setPumpCh(c, false);
        return;
    }

    if (!c.errorFlow && c.pumpOn && !c.flowOK) {
        if (!c.noFlowTimerRunning) { c.noFlowTimerRunning = true; c.noFlowTimerStart = now; }
        else if (now - c.noFlowTimerStart >= NO_FLOW_TIMEOUT) {
            c.errorFlow = true;
            setPumpCh(c, false);
            c.noFlowTimerRunning = false;
            c.errorTime = now;
            c.state = COOL;
            if (c.retry == 0) c.retry++;
        }
    } else if (c.flowOK && !c.errorFlow) {
        c.noFlowTimerRunning = false;
    }

    switch (c.state) {
        case COOL:
            if (now - c.errorTime >= FLOW_ERROR_COOLDOWN) {
                c.state = TEST;
                c.testStart = now;
                setPumpCh(c, true);
            }
            break;
        case TEST:
            if (now - c.testStart >= PUMP_TEST_DURATION) {
                setPumpCh(c, false);
                if (c.flowOK) {
                    c.errorFlow = false; c.state = NORM; c.retry = 0; c.perm = false;
                } else {
                    c.retry++;
                    c.errorTime = now;
                    c.state = COOL;
                    if (c.retry >= MAX_FLOW_RETRY_COUNT) { c.perm = true; c.state = NORM; }
                }
            }
            break;
        case NORM:
            if (c.errorFlow && c.flowOK) { c.errorFlow = false; c.retry = 0; }
            break;
    }
}

// ============================================================
//  SOLENOID
// ============================================================
void handleSolenoid(PumpChannel &c) {
    unsigned long now = millis();
    if (c.state == TEST && !c.perm && !c.solOpen) {
        c.solOpen = true;
        digitalWrite(c.solPin, RELAY_ON);
        c.solCloseTime = now + SOLENOID_OPEN_DURATION;
    }
    if (c.solOpen && now >= c.solCloseTime) {
        c.solOpen = false;
        digitalWrite(c.solPin, RELAY_OFF);
    }
}

void setPumpCh(PumpChannel &c, bool state, bool fromManual) {
    digitalWrite(c.pumpPin, state ? RELAY_ON : RELAY_OFF);
    c.pumpOn = state;
    if (!state) c.manualPulseActive = false;
    else if (fromManual) { c.manualPulseActive = true; c.manualPulseEnd = millis() + MANUAL_PULSE_DURATION; }
}

// ============================================================
//  KONTROL PASANGAN POMPA (AUTO)
// ============================================================


// ============================================================
//  TOMBOL OPERATOR - MODE TOGGLE
// ============================================================
void handleManualButton(PumpChannel &c) {
    unsigned long now = millis();
    bool btn = digitalRead(c.btnPin);

    if (btn == LOW && c.lastBtnState == HIGH && (now - c.lastDebounce > BUTTON_DEBOUNCE_DELAY)) {
        c.lastDebounce = now;
        lastManualActivity = now;

        if (current_mode != MANUAL) {
            Serial.print("[BTN] ");
            Serial.print(c.name);
            Serial.println(" DITOLAK: harus mode MANUAL dulu (tekan tombol MODE)");
        } else if (c.perm) {
            Serial.print("[BTN] ");
            Serial.print(c.name);
            Serial.println(" DITOLAK: pompa PERMANENT FAIL, reset error dulu");
        } else if (c.pumpOn) {
            setPumpCh(c, false);
            Serial.print("[BTN] ");
            Serial.print(c.name);
            Serial.println(" -> PUMP OFF (toggle)");
        } else {
            setPumpCh(c, true);
            Serial.print("[BTN] ");
            Serial.print(c.name);
            Serial.println(" -> PUMP ON (toggle)");
        }
    }
    c.lastBtnState = btn;
}
// ============================================================
//  [v24] SOFT RESET - reset flag error tanpa restart MCU
//  (meniru RESET_ERROR Mega 1 v22.8)
// ============================================================
void performSoftReset() {
    for (int i = 0; i < 2; i++) {
        ch[i].errorFlow = false;
        ch[i].state     = NORM;
        ch[i].retry     = 0;
        ch[i].perm      = false;
        ch[i].noFlowTimerRunning = false;
    }
    both_fail = false;
    error_active = false;
    alarm_acknowledged = false;
    error_messages = "";
    errorCount = 0;
    digitalWrite(BUZZER, LOW);
    Serial.println(F("[RESET] Soft reset - semua flag error dihapus"));
}
// ============================================================
//  RESET SISTEM
// ============================================================
void performSystemReset() {
    Serial.println(F("\n[RESET] Tombol OLED ditahan 5 detik saat error - mereset Mega...\n"));
    digitalWrite(BUZZER, LOW);
    oled.clearBuffer();
    oled.setFont(u8g2_font_ncenB08_tr);
    oled.drawStr(15, 30, "RESETTING...");
    oled.sendBuffer();
    delay(200);
    wdt_enable(WDTO_15MS);
    while (1) {}
}

void handleOledButton() {
    unsigned long now = millis();
    bool btn_oled = digitalRead(BTN_OLED);

    if (btn_oled == LOW) {
        if (btn_oled_hold_start == 0) btn_oled_hold_start = now;
        if (error_active && (now - btn_oled_hold_start >= OLED_RESET_HOLD_TIME)) {
            performSystemReset();
        }
    } else {
        btn_oled_hold_start = 0;
    }

    if (btn_oled == LOW && last_btn_oled_state == HIGH && (now - last_debounce_oled > BUTTON_DEBOUNCE_DELAY)) {
        last_debounce_oled = now;
        if (error_active && !alarm_acknowledged) {
            alarm_acknowledged = true;
            alarm_snooze_timer = now;
            error_blink_state = false;
            digitalWrite(BUZZER, LOW);
        } else if (!oled_on) {
            oled.setPowerSave(0);
            oled_on = true;
            oledPage = 1;
            oled_timer = now;
            if (error_active && alarm_acknowledged) alarm_snooze_timer = now;
            updateOLED();
        } else {
            oledPage = (oledPage == 1) ? 2 : 1;
            oled_timer = now;
            if (error_active && alarm_acknowledged) alarm_snooze_timer = now;
            updateOLED();
        }
    }
    last_btn_oled_state = btn_oled;
}

void handleModeButton() {
    unsigned long now = millis();
    bool btn_mode = digitalRead(BTN_MODE);
    if (btn_mode == LOW && last_btn_mode == HIGH && (now - last_debounce_mode > BUTTON_DEBOUNCE_DELAY)) {
        last_debounce_mode = now;

        current_mode = (current_mode == AUTO) ? MANUAL : AUTO;

        if (current_mode == MANUAL) {
            lastManualActivity = now;
        }

        Serial.print(F("Mode diubah ke: "));
        Serial.println(current_mode == AUTO ? "AUTO" : "MANUAL");
        if (current_mode == MANUAL) {
            Serial.println(F("[MODE] Auto-return ke AUTO setelah 10 menit idle"));
        }
        sendRS485(current_mode == AUTO ? "MODE_AUTO\r\n" : "MODE_MAN\r\n");

        if (!oled_on) { oled.setPowerSave(0); oled_on = true; oledPage = 1; }
        oled_timer = now;
        updateOLED();
    }
    last_btn_mode = btn_mode;
}

// ============================================================
//  LAMPU INDIKATOR LEVEL
// ============================================================
void updateLamps() {
    const float gndThr[8]   = {50, 70, 90, 110, 130, 150, 170, 180};
    const int   gndPins[8]  = {GND_LAMP_50, GND_LAMP_70, GND_LAMP_90, GND_LAMP_110,
                               GND_LAMP_130, GND_LAMP_150, GND_LAMP_170, GND_LAMP_180};
    const float torenThr[7] = {60, 70, 80, 90, 100, 110, 120};
    const int   torenPins[7]= {TOREN_LAMP_60, TOREN_LAMP_70, TOREN_LAMP_80, TOREN_LAMP_90,
                               TOREN_LAMP_100, TOREN_LAMP_110, TOREN_LAMP_120};

    bool haveGround = (groundLevel >= 0);
    for (int i = 0; i < 8; i++)
        digitalWrite(gndPins[i], (haveGround && groundLevel >= gndThr[i]) ? LAMP_ON : LAMP_OFF);

    for (int i = 0; i < 7; i++)
        digitalWrite(torenPins[i], (gl_cm >= torenThr[i]) ? LAMP_ON : LAMP_OFF);
}

// ============================================================
//  CHECK ERRORS
// ============================================================
void checkErrors() {
    bool previous_error = error_active;
    error_active = false;
    error_messages = "";
    errorCount = 0;

    if (error_sensor1 && error_sensor2) {
        error_active = true; error_messages += "SENSOR1&2 ERR ";
        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "SENSOR1&2 ERR";
    } else if (error_sensor1) {
        error_active = true; error_messages += "SENSOR1 ERR ";
        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "SENSOR1 ERR";
    } else if (error_sensor2) {
        error_active = true; error_messages += "SENSOR2 ERR ";
        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "SENSOR2 ERR";
    }

    if (ch[0].perm) { error_active = true; error_messages += "TR_LAB_A PERMANENT FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "TR_LAB_A PERMANENT FAIL"; }
    if (ch[1].perm) { error_active = true; error_messages += "TR_LAB_B PERMANENT FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "TR_LAB_B PERMANENT FAIL"; }
    if (both_fail) { error_active = true; error_messages += "BOTH SENSOR FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "BOTH SENSOR FAIL"; }

    if (hasValidSensor() && gl_cm >= LT_HIGH_THRESHOLD) {
        error_active = true; error_messages += "OVERFILL ";
        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "OVERFILL";
    }
    if (hasValidSensor() && gl_cm <= LT_SAFE_THRESHOLD) {
        error_active = true; error_messages += "LEVEL KRITIS ";
        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "LEVEL KRITIS";
    }

    if (errorRotateIndex >= errorCount) errorRotateIndex = 0;

    if (error_active && !previous_error) {
        error_start_time = millis();
        alarm_acknowledged = false;
        error_blink_timer = millis();
        error_blink_state = false;
        errorRotateIndex = 0;
        errorRotateTimer = millis();
        oled_on = true;
        oled_timer = millis();
    }
    if (!error_active && previous_error) {
        alarm_acknowledged = false;
        digitalWrite(BUZZER, LOW);
    }
}

// ============================================================
//  UPDATE LEDS
// ============================================================
void updateLEDs() {
    for (int i = 0; i < 2; i++) digitalWrite(ch[i].ledPin, ch[i].pumpOn ? LED_ON : LED_OFF);
    digitalWrite(LED_ALL_ERROR, error_active ? LED_ON : LED_OFF);
    digitalWrite(LED_SYS_OK, error_active ? LED_OFF : LED_ON);
}

// ============================================================
//  OLED
// ============================================================
void updateOLED() {
    if (Wire.getWireTimeoutFlag()) {
        Serial.println(F("[I2C TIMEOUT] Bus OLED sempat macet, sudah di-reset otomatis"));
        Wire.clearWireTimeoutFlag();
    }
    oled.setPowerSave(0);
    oled.clearBuffer();
    if (error_active && !alarm_acknowledged) {
        drawOLEDErrorFullscreen();
    } else {
        if (oledPage == 1) drawOLEDStatus();
        else drawOLEDPage2();
    }
    oled.sendBuffer();
}

void drawOLEDStatus() {
    oled.setFont(u8g2_font_6x10_tr);

    oled.drawStr(0, 10, "TOREN LT 5 (page-1)");
    char hb = heartbeatChars[heartbeatIdx % 4];
    heartbeatIdx++;
    oled.drawStr(120, 10, String(hb).c_str());

    oled.drawStr(0, 22, "LVL:");
    oled.setCursor(24, 22);
    oled.print(gl_cm, 1); oled.print("cm");

    if (current_mode == AUTO) {
        oled.drawStr(70, 22, "AUTOMATIC");
    } else {
        unsigned long elapsed = millis() - lastManualActivity;
        unsigned long remaining_ms = (MANUAL_AUTO_RETURN_MS > elapsed)
                                     ? (MANUAL_AUTO_RETURN_MS - elapsed)
                                     : 0;
        unsigned long sisa_detik = remaining_ms / 1000;
        unsigned int mm = sisa_detik / 60;
        unsigned int ss = sisa_detik % 60;
        char bufMode[16];
        sprintf(bufMode, "MAN %02u:%02u", mm, ss);
        oled.drawStr(70, 22, bufMode);
    }

    oled.drawStr(0, 34, "POMPA:");
    oled.drawFrame(44, 27, 8, 8);
    if (ch[0].perm) { oled.drawLine(44, 27, 51, 34); oled.drawLine(51, 27, 44, 34); }
    else if (ch[0].pumpOn) oled.drawBox(44, 27, 8, 8);
    oled.drawStr(55, 34, "A");
    oled.drawFrame(76, 27, 8, 8);
    if (ch[1].perm) { oled.drawLine(76, 27, 83, 34); oled.drawLine(83, 27, 76, 34); }
    else if (ch[1].pumpOn) oled.drawBox(76, 27, 8, 8);
    oled.drawStr(87, 34, "B");

    oled.drawStr(0, 46, "FLOW:");
    oled.drawFrame(44, 39, 8, 8);
    if (ch[0].flowOK) oled.drawBox(44, 39, 8, 8);
    oled.drawStr(55, 46, "A");
    oled.drawFrame(76, 39, 8, 8);
    if (ch[1].flowOK) oled.drawBox(76, 39, 8, 8);
    oled.drawStr(87, 46, "B");

    oled.drawStr(0, 58, "GROUND TANK:");
    oled.setCursor(84, 58);
    if (groundLevel >= 0) { oled.print(groundLevel, 0); oled.print("cm"); } else oled.print("--");
}

void drawOLEDPage2() {
    oled.setFont(u8g2_font_6x10_tr);

    oled.drawStr(0, 10, "TOREN LT 5 (page-2)");
    char hb = heartbeatChars[heartbeatIdx % 4];
    heartbeatIdx++;
    oled.drawStr(120, 10, String(hb).c_str());

    oled.drawStr(0, 22, "A:");
    oled.setCursor(14, 22);
    if (ch[0].perm) oled.print("ERROR");
    else { oled.print(stateStr(ch[0].state)); if (ch[0].errorFlow) oled.print("!"); }
    oled.drawStr(70, 22, "B:");
    oled.setCursor(84, 22);
    if (ch[1].perm) oled.print("ERROR");
    else { oled.print(stateStr(ch[1].state)); if (ch[1].errorFlow) oled.print("!"); }

    oled.drawStr(0, 34, "L:");
    oled.setCursor(12, 34);
    oled.print(LT_LOW_THRESHOLD, 0);
    oled.drawStr(42, 34, "C:");
    oled.setCursor(54, 34);
    oled.print(LT_SAFE_THRESHOLD, 0);
    oled.drawStr(84, 34, "H:");
    oled.setCursor(96, 34);
    oled.print(LT_HIGH_THRESHOLD, 0);

    oled.drawStr(0, 46, "SOL");
    oled.drawStr(26, 46, "A:");
    oled.drawStr(43, 46, ch[0].solOpen ? "OPEN" : "CLOSE");
    oled.drawStr(80, 46, "B:");
    oled.drawStr(98, 46, ch[1].solOpen ? "OPEN" : "CLOSE");

    oled.drawStr(0, 58, "S1:");
    oled.drawStr(23, 58, error_sensor1 ? "ERROR" : "NORMAL");
    oled.drawStr(70, 58, "S2:");
    oled.drawStr(93, 58, error_sensor2 ? "ERROR" : "NORMAL");
}

void drawOLEDErrorFullscreen() {
    unsigned long now = millis();
    if (errorCount > 1 && now - errorRotateTimer >= ERROR_ROTATE_INTERVAL) {
        errorRotateTimer = now;
        errorRotateIndex = (errorRotateIndex + 1) % errorCount;
    }

    oled.setFont(u8g2_font_ncenB14_tr);
    oled.drawStr(18, 20, "ERROR");

    if (errorCount > 0) {
        if (errorRotateIndex >= errorCount) errorRotateIndex = 0;

        const ErrorRef* ref = findErrorRef(errorList[errorRotateIndex].c_str());

        if (ref != nullptr) {
            oled.setFont(u8g2_font_ncenB08_tr);
            int w = oled.getStrWidth(ref->judul);
            int x = (128 - w) / 2;
            if (x < 0) x = 0;
            oled.drawStr(x, 38, ref->judul);

            oled.setFont(u8g2_font_6x10_tr);
            int w2 = oled.getStrWidth(ref->saran);
            int x2 = (128 - w2) / 2;
            if (x2 < 0) x2 = 0;
            oled.drawStr(x2, 52, ref->saran);
        } else {
            oled.setFont(u8g2_font_ncenB08_tr);
            oled.drawStr(2, 42, errorList[errorRotateIndex].c_str());
        }
    } else {
        oled.setFont(u8g2_font_ncenB08_tr);
        oled.drawStr(2, 42, error_messages.c_str());
    }

    if (errorCount > 1) {
        oled.setFont(u8g2_font_5x7_tr);
        char idxBuf[8];
        sprintf(idxBuf, "%d/%d", errorRotateIndex + 1, errorCount);
        oled.drawStr(105, 63, idxBuf);
    }

    oled.drawFrame(0, 0, 128, 64);
}

// ============================================================
//  RTC
// ============================================================
bool isValidDateTime(const DateTime &t) {
    return t.year() >= 2024 && t.year() <= 2099 &&
           t.month() >= 1 && t.month() <= 12 &&
           t.day() >= 1 && t.day() <= 31 &&
           t.hour() <= 23 && t.minute() <= 59 && t.second() <= 59;
}

void handleRTCBackgroundRetry() {
    if (rtcOK) return;
    unsigned long now = millis();
    if (now - lastRTCRetry >= RTC_RETRY_INTERVAL) {
        lastRTCRetry = now;
        if (rtc.begin() && isValidDateTime(rtc.now())) {
            rtcOK = true;
            Serial.println(F("OK RTC pulih (retry background berhasil)"));
        }
    }
}

String getTimestamp() {
    if (!rtcOK) return String("RTC-ERROR");
    DateTime now = rtc.now();
    if (!isValidDateTime(now)) {
        rtcOK = false;
        return String("RTC-ERROR");
    }
    char buf[20];
    sprintf(buf, "%04d-%02d-%02d %02d:%02d:%02d",
            now.year(), now.month(), now.day(), now.hour(), now.minute(), now.second());
    return String(buf);
}

// ============================================================
//  FREE RAM
// ============================================================
extern int __heap_start, *__brkval;
int availableMemory() {
    int v;
    return (int) &v - (__brkval == 0 ? (int) &__heap_start : (int) __brkval);
}

// ============================================================
//  SEND JSON KE ESP32 DevKit VIA RS485
// ============================================================
void sendToESP32() {
    static char buf[768];
    int water_level_cm  = (int)(gl_cm);
    int water_level_pct = (int)((gl_cm / TANK_HEIGHT_CM) * 100.0);
    if (water_level_pct < 0)   water_level_pct = 0;
    if (water_level_pct > 100) water_level_pct = 100;

    snprintf(buf, sizeof(buf),
        "{\"node_id\":\"MEGA_2\",\"location\":\"TOREN_LANTAI_5\","
        "\"timestamp\":\"%s\",\"gl\":%ld,\"ground_level\":%ld,"
        "\"water_level_cm\":%d,\"water_level_pct\":%d,\"high_level\":%d,"
        "\"sensor_active\":%d,\"error_sensor1\":%d,\"error_sensor2\":%d,"
        "\"flow_tr_lab_a\":%d,\"flow_tr_lab_b\":%d,"
        "\"pump_tr_lab_a\":%d,\"pump_tr_lab_b\":%d,"
        "\"error_flow_tr_lab_a\":%d,\"error_flow_tr_lab_b\":%d,"
        "\"state_tr_lab_a\":\"%s\",\"state_tr_lab_b\":\"%s\","
        "\"retry_tr_lab_a\":%d,\"retry_tr_lab_b\":%d,"
        "\"perm_tr_lab_a\":%d,\"perm_tr_lab_b\":%d,"
        "\"both_fail\":%d,\"safe_level\":%d,\"low_level\":%d,"
        "\"box_temp\":%d,\"fan_on\":%d,\"fan_threshold\":%d,"
        "\"mode\":\"%s\",\"cnt\":%lu,"
        "\"mega_uptime\":%lu,\"mega_free_ram\":%d,"
        "\"error_active\":%d,\"error_messages\":\"%s\"}\n",
        getTimestamp().c_str(),
        (long)(gl_cm), (long)(groundLevel),
        water_level_cm, water_level_pct, (int)(LT_HIGH_THRESHOLD),
        sensor_active, error_sensor1 ? 1 : 0, error_sensor2 ? 1 : 0,
        ch[0].flowOK ? 1 : 0, ch[1].flowOK ? 1 : 0,
        ch[0].pumpOn ? 1 : 0, ch[1].pumpOn ? 1 : 0,
        ch[0].errorFlow ? 1 : 0, ch[1].errorFlow ? 1 : 0,
        stateStr(ch[0].state), stateStr(ch[1].state),
        ch[0].retry, ch[1].retry,
        ch[0].perm ? 1 : 0, ch[1].perm ? 1 : 0,
        both_fail ? 1 : 0, (int)(LT_SAFE_THRESHOLD), (int)(LT_LOW_THRESHOLD),
        (int)(boxTemp), fanOn ? 1 : 0, (int)(FAN_TEMP_THRESHOLD),
        current_mode == AUTO ? "AUTO" : "MANUAL",
        loop_counter,
        millis() / 1000, availableMemory(),
        error_active ? 1 : 0, error_messages.c_str());
    sendRS485(buf);

    #if SERIAL_DEBUG_JSON
        Serial.print(F("Sent to DevKit: "));
        Serial.println(buf);
    #endif
}

// ============================================================
//  PROCESS COMMAND DARI ESP32 DevKit
// ============================================================
void processCommand(String cmd) {
    cmd.trim();
    Serial.println("Received: " + cmd);

        // === [v24] HARD RESET - restart MCU via watchdog (meniru Mega 1) ===
    if (cmd == "HARD_RESET" || cmd == "RESET_MCU") {
        performSystemReset();
        return;
    }

    // === [v24] SOFT RESET - reset flag error tanpa restart MCU ===
    if (cmd == "RESET_ERROR" || cmd == "RESET_FAILOVER") {
        performSoftReset();
        return;
    }
    if (cmd == "MODE_AUTO") current_mode = AUTO;
    else if (cmd == "MODE_MAN") current_mode = MANUAL;
    else if (cmd == "PUMP_TR_LAB_A_ON"  && current_mode == MANUAL) setPumpCh(ch[0], true);
    else if (cmd == "PUMP_TR_LAB_A_OFF" && current_mode == MANUAL) setPumpCh(ch[0], false);
    else if (cmd == "PUMP_TR_LAB_B_ON"  && current_mode == MANUAL) setPumpCh(ch[1], true);
    else if (cmd == "PUMP_TR_LAB_B_OFF" && current_mode == MANUAL) setPumpCh(ch[1], false);
    // --- TAMBAHKAN BLOK INI ---
    else if (cmd == "PRIMARY_A") { 
        primaryTransferPump = 1; 
        savePrimaryPump();
        Serial.println("Primary Pump diset ke A dari dashboard"); 
    }
    else if (cmd == "PRIMARY_B") { 
        primaryTransferPump = 2; 
        savePrimaryPump();
        Serial.println("Primary Pump diset ke B dari dashboard"); 
    }
 
    else if (cmd.startsWith("GLGND:")) {
        groundLevel = cmd.substring(6).toFloat();
    }
    else if (cmd.startsWith("SETLOW:")) {
        float val = cmd.substring(7).toFloat();
        if (val < 0 || val > TANK_HEIGHT_CM || val <= LT_SAFE_THRESHOLD || val >= LT_HIGH_THRESHOLD) {
            Serial.println("LT LOW dari dashboard DITOLAK: " + String(val));
        } else {
            LT_LOW_THRESHOLD = val;
            saveThresholds();
            Serial.println("LT LOW diset dari dashboard: " + String(val) + " cm");
        }
    }
    else if (cmd.startsWith("SETSAFE:")) {
        float val = cmd.substring(8).toFloat();
        if (val < 0 || val >= LT_LOW_THRESHOLD) {
            Serial.println("LT SAFE dari dashboard DITOLAK: " + String(val));
        } else {
            LT_SAFE_THRESHOLD = val;
            saveThresholds();
            Serial.println("LT SAFE diset dari dashboard: " + String(val) + " cm");
        }
    }
    else if (cmd.startsWith("SETHIGH:")) {
        float val = cmd.substring(8).toFloat();
        if (val <= LT_LOW_THRESHOLD || val > (TANK_HEIGHT_CM - SENSOR_OFFSET_CM - MIN_SENSOR_DISTANCE)) {
            Serial.println("LT HIGH dari dashboard DITOLAK: " + String(val));
        } else {
            LT_HIGH_THRESHOLD = val;
            saveThresholds();
            Serial.println("LT HIGH diset dari dashboard: " + String(val) + " cm");
        }
    }
    else if (cmd.startsWith("SETFAN:")) {
        float val = cmd.substring(7).toFloat();
        if (val < 20 || val > 70) {
            Serial.println("FAN threshold dari dashboard DITOLAK: " + String(val));
        } else {
            FAN_TEMP_THRESHOLD = val;
            saveThresholds();
            Serial.println("FAN threshold diset dari dashboard: " + String(val) + " C");
        }
    }
}

// ============================================================
//  DEBUG
// ============================================================
void printDebug() {
    #if SERIAL_DEBUG_PERIODIC
        Serial.println(F("========================================"));
        Serial.print(F("Level Toren Lt.5: ")); Serial.print(gl_cm);
        Serial.print(F(" cm | LOW=")); Serial.print(LT_LOW_THRESHOLD);
        Serial.print(F(" | SAFE=")); Serial.println(LT_SAFE_THRESHOLD);
        Serial.print(F("Ground Tank (dari Mega1): ")); Serial.println(groundLevel);
        Serial.print(F("TR_LAB  A=")); Serial.print(ch[0].pumpOn);
        Serial.print(F(" B=")); Serial.println(ch[1].pumpOn);
        Serial.print(F("Suhu panel: ")); Serial.print(boxTemp);
        Serial.print(F(" C | Threshold=")); Serial.print(FAN_TEMP_THRESHOLD);
        Serial.print(F(" C | KIPAS=")); Serial.println(fanOn ? F("ON") : F("OFF"));
        Serial.print(F("Mode: ")); Serial.println(current_mode == AUTO ? F("AUTO") : F("MANUAL"));
        Serial.print(F("Free RAM: ")); Serial.print(availableMemory());
        Serial.println(F(" bytes"));
        if (error_active) {
            Serial.print(F("! "));
            Serial.println(error_messages);
        }
        Serial.println(F("========================================\n"));
    #endif
}

// ============================================================
//  END OF PROGRAM
// ============================================================