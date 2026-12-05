/*
 * ====================================================================
 * GROUND TANK (MEGA 1) - WATER PUMP MONITORING
 * v23.0 - SINGLE RELAY A/B + SERVER-SIDE ALARM REMINDER
 * ====================================================================
 * Perubahan dari v22.10:
 *   - [CHG] Relay Paralel A (41) & B (42) DIHAPUS.
 *           Pompa A hanya pin 26, pompa B hanya pin 27.
 *           State machine failover menulis ke pin yang sama.
 *   - [CHG] controlPumps() TIDAK menyentuh A/B saat override aktif
 *           (mencegah race dengan state machine).
 *   - [CHG] Kontrol normal A/B pakai toren_lt5_level (Mega 2),
 *           bukan gl_cm. gl_cm hanya proteksi dry run.
 *   - [CHG] Pin 5 (TOREN float) DIHAPUS. Tidak dipakai lagi.
 *   - [CHG] Saat data Mega 2 timeout (OS_FAIL_PASSIVE), A/B
 *           TAHAN kondisi terakhir (tidak dipaksa mati/nyala).
 *   - [NEW] JSON kirim radar_stuck_on_active / radar_stuck_off_active.
 *           Pengingat 6 jam ditangani SERVER, bukan Mega 1.
 *   - [TETAP] Relay Seri TR (31): putus radar saat radar macet ON.
 *   - [TETAP] Relay active LOW.
 * ====================================================================
 * OPTIMASI RAM (tanpa mengubah fungsi / perilaku):
 *   - Tabel error, format JSON, teks OLED & teks perintah dipindah ke
 *     flash (PROGMEM / F() / PSTR).
 *   - Seluruh String (heap) diganti buffer char -> tidak ada fragmentasi.
 *   - JSON ke ESP32-C3 dikirim bertahap (tanpa buffer 1500 byte).
 * ====================================================================
 */

#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <RTClib.h>
#include <EEPROM.h>
#include <avr/wdt.h>
#include <avr/pgmspace.h>
#include <stdarg.h>
#include <ctype.h>

// ============================================================
//  KONFIGURASI NODE
// ============================================================
#define NODE_ID "MEGA_1"
#define NODE_LOCATION "GROUND_TANK"
#define FW_VERSION "v23.0"

// ============================================================
//  DEBUG FLAGS
// ============================================================
#define SERIAL_DEBUG_JSON     0
#define SERIAL_DEBUG_PERIODIC 0

// ============================================================
//  KONVENSI SINYAL OUTPUT
// ============================================================
#define RELAY_ON   LOW
#define RELAY_OFF  HIGH
#define LED_ON     HIGH
#define LED_OFF    LOW

// ============================================================
//  PIN DEFINITIONS
// ============================================================
#define TRIG1 22
#define ECHO1 23
#define TRIG2 24
#define ECHO2 25

#define PUMP_SUB 28
#define PUMP_TRA 26
#define PUMP_TRB 27

#define FLOW_A 2
#define FLOW_B 3
#define FLOW_C 4

#define LED_PUMP_SUB 32
#define LED_PUMP_TRA 33
#define LED_PUMP_TRB 34
#define LED_FLOW_A  35
#define LED_FLOW_B  36
#define LED_FLOW_C  37
#define LED_ERROR   38
#define LED_ALARM   39
#define LED_POWER   40

#define BTN_SUB A4
#define BTN_TRA A2
#define BTN_TRB A3

#define SOL_A 29
#define SOL_B 30

#define BTN_OLED A0
#define BTN_MODE A1
#define BUZZER 47
#define FAN_PIN 46

#define RELAY_SERI_TR   31

#define LED_OVERRIDE 48
#define LED_RADAR    49

// v23.0: RELAY_PARALEL_A (41) & RELAY_PARALEL_B (42) DIHAPUS.
// v23.0: TOREN (pin 5) DIHAPUS.

// --- UART ke ESP32-C3: Serial2 TX=16, RX=17 ---

// ============================================================
//  OBJECTS
// ============================================================
U8G2_SH1106_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);
RTC_DS3231 rtc;

// [OPT-RAM] Teks konstan OLED disimpan di flash, disalin ke buffer kecil
// di stack hanya saat menggambar.
static void oledDrawStr_P(int x, int y, const char* p) {
    char b[24];
    strncpy_P(b, p, sizeof(b) - 1);
    b[sizeof(b) - 1] = 0;
    oled.drawStr(x, y, b);
}
#define OLED_STR(x, y, s) oledDrawStr_P((x), (y), PSTR(s))

// [OPT-RAM] Pembanding perintah dengan teks di flash
#define CMD_EQ(s, lit)     (strcmp_P((s), PSTR(lit)) == 0)
#define CMD_STARTS(s, lit) (strncmp_P((s), PSTR(lit), sizeof(lit) - 1) == 0)

// ============================================================
//  KONSTANTA SENSOR & TANDON
// ============================================================
#define TANK_HEIGHT_CM        260.0
#define SENSOR_OFFSET_CM      10.0
#define MIN_SENSOR_DISTANCE   5.0
#define MAX_SENSOR_DISTANCE   400.0
#define SENSOR_AVG_SAMPLES    3
#define SENSOR_READ_DELAY     20
#define SENSOR_ERROR_THRESHOLD  3
#define SENSOR_RECOVERY_COUNT   5
const unsigned long SENSOR_ROTATE_INTERVAL = 60000UL;

// ============================================================
//  KONSTANTA FLOW & PUMP
// ============================================================
#define NO_FLOW_TIMEOUT        20000UL
#define PUMP_TEST_DURATION_DEF 20000UL
#define MAX_FLOW_RETRY_DEF     2
#define FLOW_ERROR_COOLDOWN_DEF 30000UL
#define SOLENOID_OPEN_DURATION 10000UL
#define BUTTON_DEBOUNCE_DELAY  50UL
#define BLINK_INTERVAL         500UL

// ============================================================
//  KONSTANTA FAILOVER
// ============================================================
#define PUMP_INTERLOCK_DELAY_DEF   5000UL
#define TOREN_LT5_TIMEOUT_DEF      30000UL
#define RADAR_STUCK_OFF_TRIGGER_DEF 100000UL
#define RADAR_OK_CONFIRM_MS          10000UL
#define FAIL_ALARM_RETURN_MS        60000UL
#define EMERGENCY_CLEAR_MS           30000UL
#define RADAR_STUCK_ON_DELAY_MS     60000UL
#define FLOW_SWITCH_SUSPECT_DEF    60000UL
#define VERIFY_DELAY_MS            3000UL
#define EMERGENCY_HOLD_MS          2000UL
#define VERIFY_FLOW_DELAY_MS       10000UL
#define RETRY_COOLDOWN_MS          20000UL
#define PUMP_RUNNING_LOST_MS       20000UL

// ============================================================
//  I2C & OLED
// ============================================================
#define I2C_TIMEOUT_MS      3000
#define OLED_BUS_CLOCK_HZ   100000
#define OLED_WAKE_DELAY_MS  50

// ============================================================
//  THRESHOLD GROUND LEVEL
// ============================================================
float GL_LOW_THRESHOLD  = 70.0;
float GL_HIGH_THRESHOLD = 200.0;
float GL_SAFE_THRESHOLD = 50.0;   // proteksi dry run A/B
float FAN_THRESHOLD = 35.0;
const float FAN_HYSTERESIS_C = 2.0;
float box_temp = 0.0;
bool fan_on = false;
int primaryTransferPump = 1;

// ============================================================
//  THRESHOLD TOREN LT.5 (v22.0)
// ============================================================
float TOREN_LT5_LOW_THRESHOLD  = 145.0;
float TOREN_LT5_HIGH_THRESHOLD = 160.0;

// ============================================================
//  PARAMETER CONFIGURABLE
// ============================================================
uint8_t  PUMP_MAX_RETRY_COUNT    = MAX_FLOW_RETRY_DEF;
uint32_t PUMP_RETRY_COOLDOWN_MS  = FLOW_ERROR_COOLDOWN_DEF;
uint32_t PUMP_TEST_DURATION_MS   = PUMP_TEST_DURATION_DEF;
uint32_t PUMP_INTERLOCK_DELAY_MS = PUMP_INTERLOCK_DELAY_DEF;
uint32_t TOREN_LT5_TIMEOUT_MS    = TOREN_LT5_TIMEOUT_DEF;
uint32_t RADAR_STUCK_OFF_TRIGGER_MS = RADAR_STUCK_OFF_TRIGGER_DEF;
uint32_t FLOW_SWITCH_SUSPECT_MS  = FLOW_SWITCH_SUSPECT_DEF;

// ============================================================
//  EEPROM LAYOUT
// ============================================================
#define EEPROM_ADDR_LOW    0
#define EEPROM_ADDR_HIGH   4
#define EEPROM_ADDR_SAFE   8
#define EEPROM_ADDR_MAGIC  12
#define EEPROM_MAGIC_VALUE 0xA6
#define EEPROM_ADDR_BUZZER 14
#define EEPROM_ADDR_FAN_THRESHOLD 15
#define EEPROM_ADDR_PRIMARY_PUMP  19
#define EEPROM_ADDR_RETRY_MAX     20
#define EEPROM_ADDR_RETRY_COOLDOWN 21
#define EEPROM_ADDR_TEST_DURATION 25
#define EEPROM_ADDR_INTERLOCK_DELAY 29
#define EEPROM_ADDR_TOREN_TIMEOUT 33
#define EEPROM_ADDR_RADAR_STUCK   37
#define EEPROM_ADDR_FLOW_SUSPECT  41
#define EEPROM_ADDR_TOREN_LOW     45
#define EEPROM_ADDR_TOREN_HIGH    49

// ============================================================
//  ERROR REFERENCE
// ============================================================
// [OPT-RAM] Tabel error di PROGMEM (flash). Urutan enum HARUS sama
// dengan urutan baris tabel.
enum ErrorIdx : uint8_t {
    ER_SENSOR1 = 0, ER_SENSOR2, ER_SENSOR12, ER_BOTH_SENSOR,
    ER_FLOW_A, ER_FLOW_B, ER_FLOW_C,
    ER_TRANSFER_A, ER_TRANSFER_B,
    ER_RADAR_OFF, ER_RADAR_ON,
    ER_PUMP_A_PERM, ER_PUMP_B_PERM, ER_BOTH_PUMPS,
    ER_FSW_A, ER_FSW_B,
    ER_COLLISION, ER_TOREN_TIMEOUT
};

#define ERR_CODE_LEN  26
#define ERR_TEXT_LEN  19

struct ErrorRef {
    char code[ERR_CODE_LEN];
    char judul[ERR_TEXT_LEN];
    char saran[ERR_TEXT_LEN];
};

const ErrorRef errorRef[] PROGMEM = {
    {"SENSOR1 ERR",              "SENSOR 1 RUSAK",   "Cek kabel sensor 1"},
    {"SENSOR2 ERR",              "SENSOR 2 RUSAK",   "Cek kabel sensor 2"},
    {"SENSOR1&2 ERR",            "SENSOR 1&2 RUSAK", "Cek 2 sensor US"},
    {"BOTH SENSOR FAIL",         "SENSOR MATI",      "Cek 2 sensor US"},
    {"FLOW_A ERR",               "FLOW A GAGAL",     "Cek flow switch A"},
    {"FLOW_B ERR",               "FLOW B GAGAL",     "Cek flow switch B"},
    {"FLOW_C ERR",               "FLOW C GAGAL",     "Cek flow switch C"},
    {"TRANSFER_A PERMANENT FAIL","POMPA A GAGAL",    "Cek pompa A & flow"},
    {"TRANSFER_B PERMANENT FAIL","POMPA B GAGAL",    "Cek pompa B & flow"},
    {"RADAR_STUCK_OFF",          "RADAR MACET OFF",  "Cek sensor radar"},
    {"RADAR_STUCK_ON",           "RADAR MACET ON",   "Cek sensor radar"},
    {"PUMP_A_PERMANENT_FAIL",    "POMPA A GAGAL PRM","Cek fisik pompa A"},
    {"PUMP_B_PERMANENT_FAIL",    "POMPA B GAGAL PRM","Cek fisik pompa B"},
    {"BOTH_PUMPS_FAIL",          "KEDUA POMPA GAGAL","Cek suplai & pompa"},
    {"FLOW_SWITCH_A_SUSPECT",    "FLOW SW A CURIGA", "Cek flow switch A"},
    {"FLOW_SWITCH_B_SUSPECT",    "FLOW SW B CURIGA", "Cek flow switch B"},
    {"PUMP_COLLISION",           "TABRAKAN POMPA",   "EMERGENCY STOP!"},
    {"TOREN_LT5_TIMEOUT",        "DATA TOREN TIMEOUT","Tahan kondisi"},
};

// ============================================================
//  GLOBAL VARIABLES - SENSOR
// ============================================================
float rawSensor1 = 0, rawSensor2 = 0;
float gl_cm = 0.0;
int sensor_active = 0;
int preferredSensor = 1;
unsigned long sensorRotateTimer = 0;
int sensor1ErrorCount = 0, sensor2ErrorCount = 0;
int sensor1RecoveryCounter = 0, sensor2RecoveryCounter = 0;
bool error_sensor1 = false, error_sensor2 = false;
bool sensor1Available = true, sensor2Available = true;
bool both_fail = false;

// ============================================================
//  GLOBAL VARIABLES - FLOW & PUMP
// ============================================================
bool flow_a = true, flow_b = true, flow_c = true;
char heartbeatChars[4] = {'|', '/', '-', '\\'};
uint8_t heartbeatIdx = 0;
bool pump_sub = false, pump_tra = false, pump_trb = false;
// v23.0: toren_full dihapus -- pin 5 tidak dipakai

enum FlowState { NORM, COOL, TEST };
FlowState state_a = NORM;
FlowState state_b = NORM;

bool error_flow_a = false, error_flow_b = false, error_flow_c = false;
int retry_a = 0, retry_b = 0;
bool perm_a = false, perm_b = false;
bool buzzer_enabled = true;

unsigned long flowATimerStart = 0;
bool flowATimerRunning = false;
unsigned long noFlowBTimerStart = 0;
bool noFlowBTimerRunning = false;
unsigned long flowErrorTimeA = 0, flowErrorTimeB = 0;
unsigned long flowTestStartA = 0, flowTestStartB = 0;

bool solenoidAOpen = false, solenoidBOpen = false;
unsigned long solenoidACloseTime = 0, solenoidBCloseTime = 0;

// ============================================================
//  GLOBAL VARIABLES - FAILOVER STATE MACHINE
// ============================================================
enum OverrideState {
    OS_NORMAL,
    OS_TRY_A,
    OS_A_RUNNING,
    OS_TRY_B,
    OS_B_RUNNING,
    OS_FORCE_OFF,
    OS_FAIL_PASSIVE,
    OS_EMERGENCY,
    OS_FAIL_ALARM
};

OverrideState override_state = OS_NORMAL;
unsigned long override_state_entered_at = 0;
unsigned long toren_lt5_last_update = 0;
float toren_lt5_level = -1.0;
bool toren_lt5_valid = false;

bool relay_seri_open = false;
// v23.0: relay_paralel_a_closed / relay_paralel_b_closed dihapus.
// Gunakan pump_tra / pump_trb sebagai status pompa A/B.

unsigned long pump_a_last_off = 0;
unsigned long pump_b_last_off = 0;
unsigned long pump_a_verify_start = 0;
unsigned long pump_b_verify_start = 0;
unsigned long emergency_entered_at = 0;
unsigned long radar_stuck_off_since = 0;
unsigned long flow_a_off_since = 0;
unsigned long flow_b_off_since = 0;
unsigned long flow_switch_a_off_since = 0;
unsigned long flow_switch_b_off_since = 0;

char override_reason[48] = "";          // [OPT-RAM] sebelumnya String
const char* active_pump = "NONE";       // [OPT-RAM] sebelumnya String
bool flow_switch_a_suspect = false;
bool flow_switch_b_suspect = false;

bool flag_radar_stuck_off = false;
bool flag_radar_stuck_on = false;
bool flag_pump_a_perm_fail = false;
bool flag_pump_b_perm_fail = false;
bool flag_both_pumps_fail = false;
bool flag_pump_collision = false;

unsigned long pump_retry_cooldown_at = 0;
bool pump_retry_in_cooldown = false;
unsigned long radar_run_since = 0;
unsigned long radar_idle_since = 0;
unsigned long emergency_clear_since = 0;
bool radar_cycle_started = false;

int fo_retry_a = 0, fo_retry_b = 0;
bool force_off_cut_radar = false;
unsigned long radar_stuck_on_since = 0;

// ============================================================
//  MODE & OPERATOR
// ============================================================
enum Mode { AUTO, MANUAL };
Mode current_mode = AUTO;

unsigned long lastManualActivity = 0;
const unsigned long MANUAL_AUTO_RETURN_MS = 10UL * 60UL * 1000UL;

bool last_btn_sub = HIGH, last_btn_tra = HIGH, last_btn_trb = HIGH, last_btn_oled_state = HIGH;
unsigned long btn_oled_hold_start = 0;
unsigned long last_debounce_sub = 0, last_debounce_tra = 0, last_debounce_trb = 0, last_debounce_oled = 0;

bool last_btn_mode = HIGH;
unsigned long last_debounce_mode = 0;

// ============================================================
//  ERROR / ALARM
// ============================================================
bool error_active = false;
bool alarm_acknowledged = false;
bool error_blink_state = false;
unsigned long error_blink_timer = 0;
unsigned long error_start_time = 0;
const unsigned long ALARM_RETRIGGER = 3600000;
// [OPT-RAM] errorList menyimpan INDEKS ke errorRef[] (PROGMEM), bukan String.
// error_messages (String) dihapus; teksnya dibentuk langsung dari errorList.
#define MAX_ERROR_ITEMS 16
uint8_t errorList[MAX_ERROR_ITEMS];
int errorCount = 0;
int errorRotateIndex = 0;
unsigned long errorRotateTimer = 0;
const unsigned long ERROR_ROTATE_INTERVAL = 2000UL;

// ============================================================
//  OLED
// ============================================================
bool oled_on = false;
unsigned long oled_timer = 0;
uint8_t oled_page = 0;
const unsigned long OLED_TIMEOUT = 600000;
const unsigned long OLED_SPLASH_DURATION = 5000;
const unsigned long OLED_RESET_HOLD_TIME = 5000;

// ============================================================
//  TIMING
// ============================================================
unsigned long loop_counter = 0;
unsigned long last_read = 0;
const unsigned long READ_INTERVAL = 1000;
unsigned long last_uart = 0;
const unsigned long UART_INTERVAL = 5000;

// [OPT-RAM] Buffer perintah: char array (sebelumnya String)
#define ESP32_CMD_MAX   100
#define SERIAL_CMD_MAX  63
char esp32CmdBuf[ESP32_CMD_MAX + 2];
uint8_t esp32CmdLen = 0;
char serialCmdBuf[SERIAL_CMD_MAX + 1];
uint8_t serialCmdLen = 0;

// ============================================================
//  FUNCTION PROTOTYPES
// ============================================================
float readUltrasonicSensor(int trig, int echo);
float readUltrasonicSensorAvg(int trig, int echo);
float getWaterLevelFromSensor(int sensorNum, bool &err);
bool hasValidSensor();
void readSensors();
void readTemperatureAndControlFan();
void readFlowsAndToren();
void handleFlowErrorTransferA();
void handleFlowErrorTransferB();
void handleFlowErrorSubmersible();
void handleSolenoidValves();
void controlPumps();
void setPump(int pin, bool state);
void cancelAutoFlowLogic();
bool anyButtonHeld();
void checkErrors();
void updateLEDs();
void updateOLED();
void drawOLEDStatus();
void drawOLEDStatus2();
void drawOLEDOverride();
void drawErrorFullscreen(const char* label);
const char* flowStateName(FlowState s);
const char* overrideStateName(OverrideState s);
void getTimestamp(char* out);   // out minimal 20 byte
void sendToESP32();
void processCommand(char* cmd);
void printDebug();
void loadThresholds();
void saveThresholds();
void loadBuzzerSetting();
void saveBuzzerSetting();
void loadPrimaryPump();
void savePrimaryPump();
void loadV22Params();
void saveV22Params();
void processSerialCommand(char* cmd);
void printThresholdHelp();
void handleButtons();
void handleManualAutoReturn();
void performSystemReset();
void wakeOLED();

void setRelaySeri(bool open);
void updateOverrideStateMachine();
bool isPumpInterlockSafe(bool targetA);
void enterState(OverrideState newState, const char* reason);
void emergencyStop(const char* reason);
void resetFailover();
void checkFlowSwitchSuspect();
void clearFailoverFlags();
void clearRadarLatches();

// ============================================================
//  SETUP
// ============================================================
void setup() {
    MCUSR = 0;
    wdt_disable();

    Serial.begin(115200);
    Serial.println(F("\n\n========================================"));
    Serial.println(F("WATER PUMP MONITORING - MEGA #1 v23.0"));
    Serial.println(F("GROUND TANK + RADAR FAILOVER"));
    Serial.println(F("========================================"));

    loadThresholds();
    loadBuzzerSetting();
    loadPrimaryPump();
    loadV22Params();
    current_mode = AUTO;
    lastManualActivity = millis();
    printThresholdHelp();

    Serial2.begin(19200);
    Serial.println(F("OK UART Serial2 initialized (16=TX, 17=RX)"));

    Wire.begin();
    Wire.setWireTimeout(I2C_TIMEOUT_MS, true);
    Serial.print(F("OK I2C init: timeout "));
    Serial.print(I2C_TIMEOUT_MS);
    Serial.println(F("ms"));

    oled.begin();
    oled.setBusClock(OLED_BUS_CLOCK_HZ);
    Serial.println(F("OK OLED initialized"));

    oled.clearBuffer();
    oled.setFont(u8g2_font_logisoso16_tr);
    OLED_STR(20, 22, "SMART");
    OLED_STR(8, 42, "FACTORY");
    OLED_STR(2, 62, "DASHBOARD");
    oled.sendBuffer();
    oled_on = false;

    if (!rtc.begin()) {
        Serial.println(F("X RTC not found!"));
    } else {
        Serial.println(F("OK RTC initialized"));
    }

    pinMode(SS, OUTPUT);
    digitalWrite(SS, HIGH);

    pinMode(TRIG1, OUTPUT); pinMode(ECHO1, INPUT);
    pinMode(TRIG2, OUTPUT); pinMode(ECHO2, INPUT);
    pinMode(FLOW_A, INPUT_PULLUP);
    pinMode(FLOW_B, INPUT_PULLUP);
    pinMode(FLOW_C, INPUT_PULLUP);
    pinMode(BTN_SUB, INPUT_PULLUP);
    pinMode(BTN_TRA, INPUT_PULLUP);
    pinMode(BTN_TRB, INPUT_PULLUP);
    pinMode(BTN_OLED, INPUT_PULLUP);
    pinMode(BTN_MODE, INPUT_PULLUP);

    pinMode(PUMP_SUB, OUTPUT);
    pinMode(PUMP_TRA, OUTPUT);
    pinMode(PUMP_TRB, OUTPUT);
    pinMode(SOL_A, OUTPUT);
    pinMode(SOL_B, OUTPUT);
    pinMode(BUZZER, OUTPUT);
    pinMode(FAN_PIN, OUTPUT);
    digitalWrite(FAN_PIN, RELAY_OFF);

    pinMode(RELAY_SERI_TR, OUTPUT);
    pinMode(LED_OVERRIDE, OUTPUT);
    pinMode(LED_RADAR, OUTPUT);

    pinMode(LED_PUMP_SUB, OUTPUT);
    pinMode(LED_PUMP_TRA, OUTPUT);
    pinMode(LED_PUMP_TRB, OUTPUT);
    pinMode(LED_FLOW_A, OUTPUT);
    pinMode(LED_FLOW_B, OUTPUT);
    pinMode(LED_FLOW_C, OUTPUT);
    pinMode(LED_ERROR, OUTPUT);
    pinMode(LED_ALARM, OUTPUT);
    pinMode(LED_POWER, OUTPUT);

    digitalWrite(PUMP_SUB, RELAY_OFF);
    digitalWrite(PUMP_TRA, RELAY_OFF);
    digitalWrite(PUMP_TRB, RELAY_OFF);
    digitalWrite(SOL_A, RELAY_OFF);
    digitalWrite(SOL_B, RELAY_OFF);
    digitalWrite(BUZZER, LOW);
    digitalWrite(RELAY_SERI_TR, RELAY_OFF);
    digitalWrite(LED_OVERRIDE, LED_OFF);
    digitalWrite(LED_RADAR, LED_OFF);

    digitalWrite(LED_POWER, LED_ON);
    digitalWrite(LED_ERROR, LED_OFF);
    digitalWrite(LED_ALARM, LED_OFF);

    pump_sub = false; pump_tra = false; pump_trb = false;
    relay_seri_open = false;
    updateLEDs();

    Serial.println(F("OK All pins initialized"));
    Serial.println(F("OK Fail-safe: Seri=NC(closed)"));
    Serial.print(F("Mode: "));
    Serial.println(current_mode == AUTO ? F("AUTO") : F("MANUAL"));
    Serial.println(F("SYSTEM READY!\n"));

    delay(OLED_SPLASH_DURATION);
    oled.clearBuffer();
    oled.sendBuffer();
    oled.setPowerSave(1);
}

// ============================================================
//  MAIN LOOP
// ============================================================
void loop() {
    unsigned long currentMillis = millis();

    handleButtons();
    handleManualAutoReturn();

    if (currentMillis - last_read >= READ_INTERVAL) {
        last_read = currentMillis;
        loop_counter++;

        readSensors();
        readTemperatureAndControlFan();
        readFlowsAndToren();
        handleFlowErrorTransferA();
        handleFlowErrorTransferB();
        handleFlowErrorSubmersible();
        handleSolenoidValves();
        controlPumps();

        updateOverrideStateMachine();
        checkFlowSwitchSuspect();

        checkErrors();

        if (!anyButtonHeld()) {
            if (oled_on) updateOLED();
            printDebug();
        }
        updateLEDs();
    }

    if (currentMillis - last_uart >= UART_INTERVAL && !anyButtonHeld()) {
        last_uart = currentMillis;
        sendToESP32();
    }

    while (Serial2.available()) {
        char c = (char)Serial2.read();
        if (c == '\n') {
            if (esp32CmdLen > 0) processCommand(esp32CmdBuf);
            esp32CmdLen = 0; esp32CmdBuf[0] = 0;
        } else if (c != '\r') {
            esp32CmdBuf[esp32CmdLen++] = c;
            esp32CmdBuf[esp32CmdLen] = 0;
            if (esp32CmdLen > ESP32_CMD_MAX) { esp32CmdLen = 0; esp32CmdBuf[0] = 0; }
        }
    }

    while (Serial.available()) {
        char c = (char)Serial.read();
        if (c == '\n') {
            if (serialCmdLen > 0) processSerialCommand(serialCmdBuf);
            serialCmdLen = 0; serialCmdBuf[0] = 0;
        } else if (c != '\r') {
            serialCmdBuf[serialCmdLen++] = c;
            serialCmdBuf[serialCmdLen] = 0;
            if (serialCmdLen >= SERIAL_CMD_MAX) { serialCmdLen = 0; serialCmdBuf[0] = 0; }
        }
    }

    if (oled_on && (currentMillis - oled_timer >= OLED_TIMEOUT) && !error_active) {
        oled_on = false;
        oled.clearBuffer();
        oled.sendBuffer();
        oled.setPowerSave(1);
    }

    if (error_active && !oled_on) {
        wakeOLED();
        oled_on = true;
        oled_page = 0;
        oled_timer = currentMillis;
    }

    if (error_active) {
        if (currentMillis - error_blink_timer >= BLINK_INTERVAL) {
            error_blink_timer = currentMillis;
            error_blink_state = !error_blink_state;
            digitalWrite(LED_ALARM, error_blink_state ? LED_ON : LED_OFF);
            digitalWrite(BUZZER, (buzzer_enabled && !alarm_acknowledged) ? error_blink_state : LOW);
            if (oled_on && !anyButtonHeld()) updateOLED();
        }
    } else {
        digitalWrite(BUZZER, LOW);
        digitalWrite(LED_ALARM, LED_OFF);
    }

    if (alarm_acknowledged && error_active) {
        if (currentMillis - error_start_time >= ALARM_RETRIGGER) {
            alarm_acknowledged = false;
            error_blink_timer = currentMillis;
            error_blink_state = false;
            oled_on = true;
            oled_page = 0;
            oled_timer = currentMillis;
            updateOLED();
        }
    }

    delay(10);
}

// ============================================================
//  RELAY CONTROL
// ============================================================
void setRelaySeri(bool open) {
    digitalWrite(RELAY_SERI_TR, open ? RELAY_ON : RELAY_OFF);
    relay_seri_open = open;
}

// ============================================================
//  INTERLOCK CHECK
// ============================================================
bool isPumpInterlockSafe(bool targetA) {
    if (targetA && flow_b) return false;
    if (!targetA && flow_a) return false;
    if (targetA && pump_trb) return false;
    if (!targetA && pump_tra) return false;

    if (targetA) {
        if (pump_b_last_off > 0 &&
            (millis() - pump_b_last_off) < PUMP_INTERLOCK_DELAY_MS) {
            return false;
        }
    } else {
        if (pump_a_last_off > 0 &&
            (millis() - pump_a_last_off) < PUMP_INTERLOCK_DELAY_MS) {
            return false;
        }
    }
    return true;
}

// ============================================================
//  STATE HELPER
// ============================================================
void enterState(OverrideState newState, const char* reason) {
    if (override_state == newState) return;
    Serial.print(F("[STATE] "));
    Serial.print(overrideStateName(override_state));
    Serial.print(F(" -> "));
    Serial.print(overrideStateName(newState));
    Serial.print(F(" | "));
    Serial.println(reason);
    override_state = newState;
    override_state_entered_at = millis();
    strncpy(override_reason, reason, sizeof(override_reason) - 1);
    override_reason[sizeof(override_reason) - 1] = 0;
    if (newState == OS_NORMAL) {
        clearFailoverFlags();
        radar_stuck_off_since = 0;
        pump_retry_in_cooldown = false;
        pump_retry_cooldown_at = 0;
    }
    radar_run_since = 0; radar_idle_since = 0; radar_cycle_started = false;
}

void clearFailoverFlags() {
    radar_stuck_on_since = 0;
}

void clearRadarLatches() {
    flag_radar_stuck_off = false;
    flag_radar_stuck_on = false;
    flag_pump_a_perm_fail = false;
    flag_pump_b_perm_fail = false;
    flag_both_pumps_fail = false;
}

// ============================================================
//  EMERGENCY STOP
// ============================================================
void emergencyStop(const char* reason) {
    Serial.print(F("[EMERGENCY] "));
    Serial.println(reason);
    setRelaySeri(false);
    setPump(PUMP_TRA, false);
    setPump(PUMP_TRB, false);
    enterState(OS_EMERGENCY, reason);
    emergency_entered_at = millis();
    emergency_clear_since = 0;
    flag_pump_collision = true;
}

// ============================================================
//  RESET FAILOVER
// ============================================================
void resetFailover() {
    setRelaySeri(false);
    setPump(PUMP_TRA, false);
    setPump(PUMP_TRB, false);
    flow_switch_a_suspect = false;
    flow_switch_b_suspect = false;
    clearFailoverFlags();
    clearRadarLatches();
    emergency_clear_since = 0;
    fo_retry_a = 0; fo_retry_b = 0;
    pump_retry_in_cooldown = false;
    pump_retry_cooldown_at = 0;
    force_off_cut_radar = false;
    flag_pump_a_perm_fail = false;
    flag_pump_b_perm_fail = false;
    flag_both_pumps_fail = false;
    flag_pump_collision = false;
    active_pump = "NONE";
    enterState(OS_NORMAL, "reset");
}

// ============================================================
//  FLOW SWITCH SUSPECT DETECTION
// ============================================================
void checkFlowSwitchSuspect() {
    unsigned long now = millis();

    if (pump_tra && !flow_a) {
        if (flow_switch_a_off_since == 0) flow_switch_a_off_since = now;
        if (now - flow_switch_a_off_since >= FLOW_SWITCH_SUSPECT_MS) {
            if (!flow_switch_a_suspect) {
                flow_switch_a_suspect = true;
                Serial.println(F("[SUSPECT] Flow switch A suspect"));
            }
        }
    } else {
        flow_switch_a_off_since = 0;
        if (flow_a) flow_switch_a_suspect = false;
    }

    if (pump_trb && !flow_b) {
        if (flow_switch_b_off_since == 0) flow_switch_b_off_since = now;
        if (now - flow_switch_b_off_since >= FLOW_SWITCH_SUSPECT_MS) {
            if (!flow_switch_b_suspect) {
                flow_switch_b_suspect = true;
                Serial.println(F("[SUSPECT] Flow switch B suspect"));
            }
        }
    } else {
        flow_switch_b_off_since = 0;
        if (flow_b) flow_switch_b_suspect = false;
    }
}

// ============================================================
//  OVERRIDE STATE MACHINE
// ============================================================
void updateOverrideStateMachine() {
    unsigned long now = millis();

    toren_lt5_valid = (toren_lt5_last_update > 0) &&
                      (now - toren_lt5_last_update < TOREN_LT5_TIMEOUT_MS);

    // EMERGENCY: flow A & B bareng
    if (flow_a && flow_b) {
        if (override_state != OS_EMERGENCY) {
            emergencyStop("Flow A & B aktif bareng");
        }
        emergency_clear_since = 0;
        return;
    }

    // FORCE_OFF: Toren penuh saat override
    if (override_state != OS_NORMAL &&
        override_state != OS_FORCE_OFF &&
        override_state != OS_FAIL_PASSIVE &&
        override_state != OS_EMERGENCY &&
        override_state != OS_FAIL_ALARM) {
        if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
            setPump(PUMP_TRA, false);
            setPump(PUMP_TRB, false);
            setRelaySeri(false);
            force_off_cut_radar = false;
            enterState(OS_FORCE_OFF, "Toren penuh saat override");
            return;
        }
    }

    // FAIL_PASSIVE: data timeout.
    // A/B TAHAN kondisi terakhir; jangan matikan paksa.
    if (!toren_lt5_valid &&
        override_state != OS_FAIL_PASSIVE &&
        override_state != OS_EMERGENCY &&
        override_state != OS_FAIL_ALARM) {
        enterState(OS_FAIL_PASSIVE, "Data Toren Lt.5 timeout - tahan kondisi");
        return;
    }

    if (override_state == OS_EMERGENCY) {
        if (relay_seri_open) setRelaySeri(false);
        if (pump_tra) setPump(PUMP_TRA, false);
        if (pump_trb) setPump(PUMP_TRB, false);
        if (emergency_clear_since == 0) emergency_clear_since = now;
        if (now - emergency_clear_since >= EMERGENCY_CLEAR_MS) {
            emergency_clear_since = 0;
            enterState(OS_NORMAL, "Emergency selesai - kembali ke radar");
        }
        return;
    }
    if (override_state == OS_FAIL_ALARM) {
        if (relay_seri_open) setRelaySeri(false);
        if (pump_tra) setPump(PUMP_TRA, false);
        if (pump_trb) setPump(PUMP_TRB, false);
        if (now - override_state_entered_at >= FAIL_ALARM_RETURN_MS) {
            enterState(OS_NORMAL, "Backup gagal - kembali ke radar");
        }
        return;
    }

    if (override_state == OS_FAIL_PASSIVE) {
        if (toren_lt5_valid) {
            enterState(OS_NORMAL, "Data kembali valid");
        }
        return;
    }

    // RADAR MACET OFF detection
    bool radar_needed = toren_lt5_valid &&
                        (toren_lt5_level < TOREN_LT5_LOW_THRESHOLD) &&
                        (toren_lt5_level < (TOREN_LT5_HIGH_THRESHOLD - 5));
    bool radar_off = (!flow_a && !flow_b);

    if (radar_needed && radar_off) {
        if (radar_stuck_off_since == 0) {
            radar_stuck_off_since = now;
        } else if (now - radar_stuck_off_since >= RADAR_STUCK_OFF_TRIGGER_MS) {
            if (override_state == OS_NORMAL) {
                fo_retry_a = 0; retry_a = 0;
                enterState(OS_TRY_A, "Radar macet OFF -> coba A");
                flag_radar_stuck_off = true;
                radar_stuck_off_since = 0;
            }
        }
    } else {
        radar_stuck_off_since = 0;
    }

    switch (override_state) {
        case OS_NORMAL:
            if (relay_seri_open) setRelaySeri(false);
            // JANGAN matikan pin 26/27 di sini -- controlPumps() yang pegang.
            active_pump = "NONE";

            {
                bool running = (flow_a || flow_b);
                if (running) {
                    radar_idle_since = 0;
                    if (toren_lt5_valid && toren_lt5_level < TOREN_LT5_HIGH_THRESHOLD) {
                        if (radar_run_since == 0) radar_run_since = now;
                        else if (now - radar_run_since >= RADAR_OK_CONFIRM_MS) radar_cycle_started = true;
                    }
                } else {
                    radar_run_since = 0;
                    if (radar_cycle_started) {
                        if (radar_idle_since == 0) radar_idle_since = now;
                        else if (now - radar_idle_since >= RADAR_OK_CONFIRM_MS) {
                            radar_cycle_started = false;
                            radar_idle_since = 0;
                            if (flag_radar_stuck_off || flag_radar_stuck_on ||
                                flag_pump_a_perm_fail || flag_pump_b_perm_fail || flag_both_pumps_fail) {
                                Serial.println(F("[RADAR] Siklus radar normal terbukti - alarm dipadamkan"));
                            }
                            clearRadarLatches();
                        }
                    }
                }
            }

            // Radar macet ON: toren penuh + flow masih ada, harus bertahan 60 dtk
            if (toren_lt5_valid &&
                toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD &&
                (flow_a || flow_b)) {
                if (radar_stuck_on_since == 0) {
                    radar_stuck_on_since = now;
                } else if (now - radar_stuck_on_since >= RADAR_STUCK_ON_DELAY_MS) {
                    radar_stuck_on_since = 0;
                    force_off_cut_radar = true;
                    flag_radar_stuck_on = true;
                    enterState(OS_FORCE_OFF, "Radar macet ON - radar diputus");
                }
            } else {
                radar_stuck_on_since = 0;
            }
            break;

        case OS_TRY_A: {
            if (!relay_seri_open) {
                setRelaySeri(true);
                break;
            }

            if (pump_retry_in_cooldown) {
                if (now - pump_retry_cooldown_at >= RETRY_COOLDOWN_MS) {
                    pump_retry_in_cooldown = false;
                    pump_retry_cooldown_at = 0;
                } else {
                    break;
                }
            }

            if (!isPumpInterlockSafe(true)) break;

            if (!pump_tra) {
                setPump(PUMP_TRA, true);
                pump_a_verify_start = now;
                flow_a_off_since = 0;
                break;
            }

            if (now - pump_a_verify_start >= VERIFY_FLOW_DELAY_MS) {
                if (flow_a) {
                    enterState(OS_A_RUNNING, "Pompa A sukses");
                    active_pump = "A";
                    perm_a = false;
                    error_flow_a = false;
                    fo_retry_a = 0; retry_a = 0;
                } else {
                    setPump(PUMP_TRA, false);
                    fo_retry_a++;
                    retry_a = fo_retry_a;
                    if (fo_retry_a >= PUMP_MAX_RETRY_COUNT) {
                        flag_pump_a_perm_fail = true;
                        perm_a = true;
                        fo_retry_b = 0; retry_b = 0;
                        pump_retry_in_cooldown = false;
                        pump_retry_cooldown_at = 0;
                        enterState(OS_TRY_B, "A gagal setelah max retry");
                    } else {
                        flowTestStartA = now;
                        pump_retry_in_cooldown = true;
                        pump_retry_cooldown_at = now;
                        enterState(OS_TRY_A, "Retry pompa A (cooldown)");
                    }
                }
            }
            break;
        }

        case OS_A_RUNNING:
            if (!flow_a) {
                if (flow_a_off_since == 0) flow_a_off_since = now;
                if (now - flow_a_off_since >= PUMP_RUNNING_LOST_MS) {
                    flag_pump_a_perm_fail = true;
                    perm_a = true;
                    setPump(PUMP_TRA, false);
                    fo_retry_b = 0; retry_b = 0;
                    pump_retry_in_cooldown = false;
                    pump_retry_cooldown_at = 0;
                    enterState(OS_TRY_B, "A mati saat running");
                }
            } else {
                flow_a_off_since = 0;
            }
            if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
                setPump(PUMP_TRA, false);
                setRelaySeri(false);
                enterState(OS_NORMAL, "Toren penuh - A mati");
                active_pump = "NONE";
            }
            break;

        case OS_TRY_B: {
            if (pump_tra) {
                setPump(PUMP_TRA, false);
                break;
            }

            if (pump_retry_in_cooldown) {
                if (now - pump_retry_cooldown_at >= RETRY_COOLDOWN_MS) {
                    pump_retry_in_cooldown = false;
                    pump_retry_cooldown_at = 0;
                } else {
                    break;
                }
            }

            if (!isPumpInterlockSafe(false)) break;

            if (!pump_trb) {
                setPump(PUMP_TRB, true);
                pump_b_verify_start = now;
                flow_b_off_since = 0;
                break;
            }

            if (now - pump_b_verify_start >= VERIFY_FLOW_DELAY_MS) {
                if (flow_b) {
                    enterState(OS_B_RUNNING, "Pompa B sukses");
                    active_pump = "B";
                    perm_b = false;
                    error_flow_b = false;
                    fo_retry_b = 0; retry_b = 0;
                } else {
                    setPump(PUMP_TRB, false);
                    fo_retry_b++;
                    retry_b = fo_retry_b;
                    if (fo_retry_b >= PUMP_MAX_RETRY_COUNT) {
                        flag_pump_b_perm_fail = true;
                        flag_both_pumps_fail = true;
                        perm_b = true;
                        pump_retry_in_cooldown = false;
                        pump_retry_cooldown_at = 0;
                        enterState(OS_FAIL_ALARM, "Kedua pompa gagal");
                    } else {
                        flowTestStartB = now;
                        pump_retry_in_cooldown = true;
                        pump_retry_cooldown_at = now;
                        enterState(OS_TRY_B, "Retry pompa B (cooldown)");
                    }
                }
            }
            break;
        }

        case OS_B_RUNNING:
            if (!flow_b) {
                if (flow_b_off_since == 0) flow_b_off_since = now;
                if (now - flow_b_off_since >= PUMP_RUNNING_LOST_MS) {
                    flag_pump_b_perm_fail = true;
                    flag_both_pumps_fail = true;
                    perm_b = true;
                    setPump(PUMP_TRB, false);
                    enterState(OS_FAIL_ALARM, "B mati saat running");
                }
            } else {
                flow_b_off_since = 0;
            }
            if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
                setPump(PUMP_TRB, false);
                setRelaySeri(false);
                enterState(OS_NORMAL, "Toren penuh - B mati");
                active_pump = "NONE";
            }
            break;

        case OS_FORCE_OFF:
            if (relay_seri_open != force_off_cut_radar) setRelaySeri(force_off_cut_radar);
            if (pump_tra) setPump(PUMP_TRA, false);
            if (pump_trb) setPump(PUMP_TRB, false);
            if (toren_lt5_valid && toren_lt5_level < TOREN_LT5_LOW_THRESHOLD) {
                enterState(OS_NORMAL, "Toren turun - normal");
            }
            break;

        case OS_FAIL_PASSIVE:
        case OS_EMERGENCY:
        case OS_FAIL_ALARM:
            break;
    }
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
        if (d > 0 && d < MAX_SENSOR_DISTANCE) {
            samples[validSamples] = d; sum += d; validSamples++;
        }
        delay(SENSOR_READ_DELAY);
    }
    if (validSamples == 0) return -1;
    float avg = sum / validSamples;
    if (validSamples >= 3) {
        for (int i = 0; i < validSamples - 1; i++)
            for (int j = 0; j < validSamples - i - 1; j++)
                if (samples[j] > samples[j + 1]) {
                    float t = samples[j]; samples[j] = samples[j + 1]; samples[j + 1] = t;
                }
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
        if (sensor1ErrorCount >= SENSOR_ERROR_THRESHOLD && !error_sensor1) {
            error_sensor1 = true; sensor1Available = false; sensor1RecoveryCounter = 0;
        }
        sensor1RecoveryCounter = 0;
    } else {
        if (error_sensor1) {
            sensor1RecoveryCounter++;
            if (sensor1RecoveryCounter >= SENSOR_RECOVERY_COUNT) {
                error_sensor1 = false; sensor1Available = true;
                sensor1ErrorCount = 0; sensor1RecoveryCounter = 0;
            }
        } else if (sensor1ErrorCount > 0) sensor1ErrorCount--;
    }

    if (err2) {
        sensor2ErrorCount++;
        if (sensor2ErrorCount >= SENSOR_ERROR_THRESHOLD && !error_sensor2) {
            error_sensor2 = true; sensor2Available = false; sensor2RecoveryCounter = 0;
        }
        sensor2RecoveryCounter = 0;
    } else {
        if (error_sensor2) {
            sensor2RecoveryCounter++;
            if (sensor2RecoveryCounter >= SENSOR_RECOVERY_COUNT) {
                error_sensor2 = false; sensor2Available = true;
                sensor2ErrorCount = 0; sensor2RecoveryCounter = 0;
            }
        } else if (sensor2ErrorCount > 0) sensor2ErrorCount--;
    }

    both_fail = (!sensor1Available || error_sensor1) && (!sensor2Available || error_sensor2);

    if (millis() - sensorRotateTimer >= SENSOR_ROTATE_INTERVAL) {
        sensorRotateTimer = millis();
        preferredSensor = (preferredSensor == 1) ? 2 : 1;
    }

    if (preferredSensor == 1) {
        if (sensor1Available && !error_sensor1) { sensor_active = 1; gl_cm = level1; }
        else if (sensor2Available && !error_sensor2) { sensor_active = 2; gl_cm = level2; }
        else { sensor_active = 0; gl_cm = 0; }
    } else {
        if (sensor2Available && !error_sensor2) { sensor_active = 2; gl_cm = level2; }
        else if (sensor1Available && !error_sensor1) { sensor_active = 1; gl_cm = level1; }
        else { sensor_active = 0; gl_cm = 0; }
    }

    if (gl_cm > TANK_HEIGHT_CM) gl_cm = TANK_HEIGHT_CM;
    if (gl_cm < 0) gl_cm = 0;
}

// ============================================================
//  SUHU PANEL + KIPAS
// ============================================================
void readTemperatureAndControlFan() {
    box_temp = rtc.getTemperature();
    if (!fan_on && box_temp >= FAN_THRESHOLD) {
        fan_on = true;
        digitalWrite(FAN_PIN, RELAY_ON);
    } else if (fan_on && box_temp < (FAN_THRESHOLD - FAN_HYSTERESIS_C)) {
        fan_on = false;
        digitalWrite(FAN_PIN, RELAY_OFF);
    }
}

// ============================================================
//  FLOW
// ============================================================
void readFlowsAndToren() {
    // v23.0: toren_full dihapus -- kontrol A/B pakai toren_lt5_level (Mega 2)
    flow_a = (digitalRead(FLOW_A) == LOW);
    flow_b = (digitalRead(FLOW_B) == LOW);
    flow_c = (digitalRead(FLOW_C) == LOW);
}

// ============================================================
//  FLOW ERROR HANDLERS
// ============================================================
void handleFlowErrorTransferA() {
    unsigned long now = millis();
    if (!error_flow_a && pump_tra && !flow_a) {
        if (!flowATimerRunning) { flowATimerRunning = true; flowATimerStart = now; }
        else if (now - flowATimerStart >= NO_FLOW_TIMEOUT) {
            error_flow_a = true;
            setPump(PUMP_TRA, false);
            flowATimerRunning = false;
            flowErrorTimeA = now;
            state_a = COOL;
            if (retry_a == 0) retry_a++;
        }
    } else if (flow_a && !error_flow_a) {
        flowATimerRunning = false;
    }

    if (current_mode != AUTO) return;
    if (perm_a) { if (pump_tra) setPump(PUMP_TRA, false); return; }

    switch (state_a) {
        case COOL:
            if (now - flowErrorTimeA >= PUMP_RETRY_COOLDOWN_MS) {
                state_a = TEST; flowTestStartA = now; setPump(PUMP_TRA, true);
            }
            break;
        case TEST:
            if (now - flowTestStartA >= PUMP_TEST_DURATION_MS) {
                setPump(PUMP_TRA, false);
                if (flow_a) { error_flow_a = false; state_a = NORM; retry_a = 0; perm_a = false; }
                else {
                    retry_a++; flowErrorTimeA = now; state_a = COOL;
                    if (retry_a >= PUMP_MAX_RETRY_COUNT) { perm_a = true; state_a = NORM; }
                }
            }
            break;
        case NORM:
            if (error_flow_a && flow_a) { error_flow_a = false; retry_a = 0; }
            break;
    }
}

void handleFlowErrorTransferB() {
    unsigned long now = millis();
    if (!error_flow_b && pump_trb && !flow_b) {
        if (!noFlowBTimerRunning) { noFlowBTimerRunning = true; noFlowBTimerStart = now; }
        else if (now - noFlowBTimerStart >= NO_FLOW_TIMEOUT) {
            error_flow_b = true;
            setPump(PUMP_TRB, false);
            noFlowBTimerRunning = false;
            flowErrorTimeB = now;
            state_b = COOL;
            if (retry_b == 0) retry_b++;
        }
    } else if (flow_b && !error_flow_b) {
        noFlowBTimerRunning = false;
    }

    if (current_mode != AUTO) return;
    if (perm_b) { if (pump_trb) setPump(PUMP_TRB, false); return; }

    switch (state_b) {
        case COOL:
            if (now - flowErrorTimeB >= PUMP_RETRY_COOLDOWN_MS) {
                state_b = TEST; flowTestStartB = now; setPump(PUMP_TRB, true);
            }
            break;
        case TEST:
            if (now - flowTestStartB >= PUMP_TEST_DURATION_MS) {
                setPump(PUMP_TRB, false);
                if (flow_b) { error_flow_b = false; state_b = NORM; retry_b = 0; perm_b = false; }
                else {
                    retry_b++; flowErrorTimeB = now; state_b = COOL;
                    if (retry_b >= PUMP_MAX_RETRY_COUNT) { perm_b = true; state_b = NORM; }
                }
            }
            break;
        case NORM:
            if (error_flow_b && flow_b) { error_flow_b = false; retry_b = 0; }
            break;
    }
}

unsigned long noFlowCTimerStartSub = 0;
bool noFlowCTimerRunningSub = false;

void handleFlowErrorSubmersible() {
    unsigned long now = millis();
    if (pump_sub && !flow_c) {
        if (!noFlowCTimerRunningSub) { noFlowCTimerRunningSub = true; noFlowCTimerStartSub = now; }
        else if (now - noFlowCTimerStartSub >= NO_FLOW_TIMEOUT) {
            if (!error_flow_c) { error_flow_c = true; setPump(PUMP_SUB, false); }
        }
    } else {
        noFlowCTimerRunningSub = false;
        if (flow_c) error_flow_c = false;
    }
}

// ============================================================
//  SOLENOID
// ============================================================
void handleSolenoidValves() {
    unsigned long now = millis();
    if (current_mode != AUTO) {
        if (solenoidAOpen) { solenoidAOpen = false; digitalWrite(SOL_A, RELAY_OFF); }
        if (solenoidBOpen) { solenoidBOpen = false; digitalWrite(SOL_B, RELAY_OFF); }
        return;
    }
    if (state_a == TEST && !perm_a && !solenoidAOpen) {
        solenoidAOpen = true; digitalWrite(SOL_A, RELAY_ON);
        solenoidACloseTime = now + SOLENOID_OPEN_DURATION;
    }
    if (solenoidAOpen && now >= solenoidACloseTime) {
        solenoidAOpen = false; digitalWrite(SOL_A, RELAY_OFF);
    }
    if (state_b == TEST && !perm_b && !solenoidBOpen) {
        solenoidBOpen = true; digitalWrite(SOL_B, RELAY_ON);
        solenoidBCloseTime = now + SOLENOID_OPEN_DURATION;
    }
    if (solenoidBOpen && now >= solenoidBCloseTime) {
        solenoidBOpen = false; digitalWrite(SOL_B, RELAY_OFF);
    }
}

// ============================================================
//  PUMP CONTROL
// ============================================================
void controlPumps() {
    if (current_mode != AUTO) return;

    bool validSensor = hasValidSensor();
    if (both_fail) {
        if (pump_sub) setPump(PUMP_SUB, false);
        if (pump_tra) setPump(PUMP_TRA, false);
        if (pump_trb) setPump(PUMP_TRB, false);
        return;
    }

    // Pompa SUB (C): dikontrol gl_cm + GL_LOW/HIGH
    if (!error_flow_c) {
        if (validSensor) {
            if (gl_cm <= GL_LOW_THRESHOLD && !pump_sub) setPump(PUMP_SUB, true);
            else if (gl_cm >= GL_HIGH_THRESHOLD && pump_sub) setPump(PUMP_SUB, false);
        }
    } else if (pump_sub) setPump(PUMP_SUB, false);

    // [v23.0] Saat state machine aktif mengontrol A/B (selain NORMAL),
    // controlPumps TIDAK boleh menyentuh pin 26/27 agar tidak race.
    // Saat OS_FAIL_PASSIVE (timeout), A/B tahan kondisi terakhir -- return
    // di bawah sudah menangani sebelum menyentuh A/B.
    if (override_state != OS_NORMAL) return;

    // [v23.0] Kontrol A/B: pemicu = level toren Lt.5 (Mega 2).
    // gl_cm hanya proteksi dry run (ground tank kosong -> jangan nyalakan).
    // Data Mega 2 timeout -> TAHAN kondisi terakhir (jangan ubah A/B).
    if (!toren_lt5_valid) {
        return;
    }

    bool torenButuhAir = (toren_lt5_level < TOREN_LT5_LOW_THRESHOLD);
    bool torenPenuh    = (toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD);
    bool groundAdaAir  = (gl_cm > GL_SAFE_THRESHOLD);

    bool primaryIsA = (primaryTransferPump == 1);

    int   PRIMARY_PIN     = primaryIsA ? PUMP_TRA : PUMP_TRB;
    bool  primaryError    = primaryIsA ? (error_flow_a || perm_a) : (error_flow_b || perm_b);
    bool  primaryPermFail = primaryIsA ? perm_a : perm_b;
    int   primaryState    = primaryIsA ? state_a : state_b;
    bool  primaryPumpOn   = primaryIsA ? pump_tra : pump_trb;

    int   SECONDARY_PIN   = primaryIsA ? PUMP_TRB : PUMP_TRA;
    bool  secondaryError  = primaryIsA ? (error_flow_b || perm_b) : (error_flow_a || perm_a);
    int   secondaryState  = primaryIsA ? state_b : state_a;
    bool  secondaryPumpOn = primaryIsA ? pump_trb : pump_tra;

    if (primaryState != TEST) {
        if (primaryError) {
            if (primaryPumpOn) setPump(PRIMARY_PIN, false);
        } else if (validSensor) {
            if (torenButuhAir && groundAdaAir && !primaryPumpOn) setPump(PRIMARY_PIN, true);
            else if ((torenPenuh || !groundAdaAir) && primaryPumpOn) setPump(PRIMARY_PIN, false);
        }
    }

    if (secondaryState != TEST) {
        if (secondaryError) {
            if (secondaryPumpOn) setPump(SECONDARY_PIN, false);
        } else if (validSensor) {
            if (primaryPermFail && torenButuhAir && groundAdaAir && !secondaryPumpOn) {
                setPump(SECONDARY_PIN, true);
            } else if ((torenPenuh || !groundAdaAir || !primaryPermFail) && secondaryPumpOn) {
                setPump(SECONDARY_PIN, false);
            }
        }
    }
}

void setPump(int pin, bool state) {
    digitalWrite(pin, state ? RELAY_ON : RELAY_OFF);
    if (pin == PUMP_SUB) {
        pump_sub = state;
    } else if (pin == PUMP_TRA) {
        pump_tra = state;
        if (!state) pump_a_last_off = millis();
    } else if (pin == PUMP_TRB) {
        pump_trb = state;
        if (!state) pump_b_last_off = millis();
    }
}

void cancelAutoFlowLogic() {
    state_a = NORM;
    state_b = NORM;
    flowATimerRunning = false;
    noFlowBTimerRunning = false;
    if (solenoidAOpen) { solenoidAOpen = false; digitalWrite(SOL_A, RELAY_OFF); }
    if (solenoidBOpen) { solenoidBOpen = false; digitalWrite(SOL_B, RELAY_OFF); }
}

// ============================================================
//  BUTTONS
// ============================================================
bool anyButtonHeld() {
    return (digitalRead(BTN_SUB) == LOW) || (digitalRead(BTN_TRA) == LOW) ||
           (digitalRead(BTN_TRB) == LOW) || (digitalRead(BTN_OLED) == LOW) ||
           (digitalRead(BTN_MODE) == LOW);
}

void performSystemReset() {
    digitalWrite(BUZZER, LOW);
    digitalWrite(LED_ALARM, LED_OFF);
    oled.clearBuffer();
    oled.setFont(u8g2_font_ncenB08_tr);
    OLED_STR(15, 30, "RESETTING...");
    oled.sendBuffer();
    delay(200);
    wdt_enable(WDTO_15MS);
    while (1) {}
}

void handleButtons() {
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
        lastManualActivity = now;
        if (error_active && !alarm_acknowledged) {
            alarm_acknowledged = true;
            digitalWrite(BUZZER, LOW);
        } else if (oled_on) {
            oled_page = (oled_page + 1) % 3;
            oled_timer = now;
            updateOLED();
        } else {
            wakeOLED();
            oled_on = true;
            oled_page = 0;
            oled_timer = now;
            updateOLED();
        }
    }
    last_btn_oled_state = btn_oled;

    bool btn_mode = digitalRead(BTN_MODE);
    if (btn_mode == LOW && last_btn_mode == HIGH && (now - last_debounce_mode > BUTTON_DEBOUNCE_DELAY)) {
        last_debounce_mode = now;
        current_mode = (current_mode == AUTO) ? MANUAL : AUTO;

        if (current_mode == MANUAL) {
            lastManualActivity = now;
            cancelAutoFlowLogic();
        }
        Serial2.println(current_mode == AUTO ? F("MODE_AUTO") : F("MODE_MAN"));

        if (!oled_on) { wakeOLED(); }
        oled_on = true;
        oled_timer = now;
        updateOLED();
    }
    last_btn_mode = btn_mode;

    bool btn_sub = digitalRead(BTN_SUB);
    bool btn_tra = digitalRead(BTN_TRA);
    bool btn_trb = digitalRead(BTN_TRB);

    bool pressed_sub = (btn_sub == LOW && last_btn_sub == HIGH && (now - last_debounce_sub > BUTTON_DEBOUNCE_DELAY));
    bool pressed_tra = (btn_tra == LOW && last_btn_tra == HIGH && (now - last_debounce_tra > BUTTON_DEBOUNCE_DELAY));
    bool pressed_trb = (btn_trb == LOW && last_btn_trb == HIGH && (now - last_debounce_trb > BUTTON_DEBOUNCE_DELAY));

    if (current_mode == MANUAL) {
        if (pressed_sub) {
            last_debounce_sub = now; lastManualActivity = now;
            setPump(PUMP_SUB, !pump_sub);
        }
        if (pressed_tra) {
            last_debounce_tra = now; lastManualActivity = now;
            bool newState = !pump_tra;
            if (newState && !isPumpInterlockSafe(true)) {
                Serial.println(F("[BTN] A tidak boleh nyala (interlock)"));
            } else {
                setPump(PUMP_TRA, newState);
            }
        }
        if (pressed_trb) {
            last_debounce_trb = now; lastManualActivity = now;
            bool newState = !pump_trb;
            if (newState && !isPumpInterlockSafe(false)) {
                Serial.println(F("[BTN] B tidak boleh nyala (interlock)"));
            } else {
                setPump(PUMP_TRB, newState);
            }
        }
    } else if (pressed_sub || pressed_tra || pressed_trb) {
        if (pressed_sub) last_debounce_sub = now;
        if (pressed_tra) last_debounce_tra = now;
        if (pressed_trb) last_debounce_trb = now;
        if (!oled_on) { wakeOLED(); }
        oled_on = true; oled_page = 0; oled_timer = now;
    }

    last_btn_sub = btn_sub;
    last_btn_tra = btn_tra;
    last_btn_trb = btn_trb;
}

// ============================================================
//  CHECK ERRORS
// ============================================================
static void addError(uint8_t idx) {
    error_active = true;
    if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = idx;
}

void checkErrors() {
    bool previous_error = error_active;
    error_active = false;
    errorCount = 0;

    if (error_sensor1 && error_sensor2) addError(ER_SENSOR12);
    else if (error_sensor1)             addError(ER_SENSOR1);
    else if (error_sensor2)             addError(ER_SENSOR2);

    if (error_flow_a) addError(ER_FLOW_A);
    if (error_flow_b) addError(ER_FLOW_B);
    if (error_flow_c) addError(ER_FLOW_C);
    if (perm_a)       addError(ER_TRANSFER_A);
    if (perm_b)       addError(ER_TRANSFER_B);
    if (both_fail)    addError(ER_BOTH_SENSOR);

    if (flag_pump_collision)   addError(ER_COLLISION);
    if (flag_radar_stuck_off)  addError(ER_RADAR_OFF);
    if (flag_radar_stuck_on)   addError(ER_RADAR_ON);
    if (flag_pump_a_perm_fail) addError(ER_PUMP_A_PERM);
    if (flag_pump_b_perm_fail) addError(ER_PUMP_B_PERM);
    if (flag_both_pumps_fail)  addError(ER_BOTH_PUMPS);
    if (flow_switch_a_suspect) addError(ER_FSW_A);
    if (flow_switch_b_suspect) addError(ER_FSW_B);

    if (errorRotateIndex >= errorCount) errorRotateIndex = 0;

    if (error_active && !previous_error) {
        error_start_time = millis();
        alarm_acknowledged = false;
        error_blink_timer = millis();
        error_blink_state = false;
        errorRotateIndex = 0;
        errorRotateTimer = millis();
        if (!oled_on) { wakeOLED(); }
        oled_on = true;
        oled_page = 0;
        oled_timer = millis();
        digitalWrite(LED_ERROR, LED_ON);
    }
    if (!error_active && previous_error) {
        alarm_acknowledged = false;
        digitalWrite(BUZZER, LOW);
        digitalWrite(LED_ERROR, LED_OFF);
        digitalWrite(LED_ALARM, LED_OFF);
    }
}

// ============================================================
//  UPDATE LEDS
// ============================================================
void updateLEDs() {
    digitalWrite(LED_PUMP_SUB, pump_sub ? LED_ON : LED_OFF);
    digitalWrite(LED_PUMP_TRA, pump_tra ? LED_ON : LED_OFF);
    digitalWrite(LED_PUMP_TRB, pump_trb ? LED_ON : LED_OFF);
    digitalWrite(LED_FLOW_A, flow_a ? LED_ON : LED_OFF);
    digitalWrite(LED_FLOW_B, flow_b ? LED_ON : LED_OFF);
    digitalWrite(LED_FLOW_C, flow_c ? LED_ON : LED_OFF);
    digitalWrite(LED_POWER, LED_ON);
    digitalWrite(LED_ERROR, error_active ? LED_ON : LED_OFF);
    digitalWrite(LED_OVERRIDE, (override_state != OS_NORMAL) ? LED_ON : LED_OFF);
    digitalWrite(LED_RADAR, (!relay_seri_open) ? LED_ON : LED_OFF);
}

// ============================================================
//  OLED
// ============================================================
void updateOLED() {
    if (Wire.getWireTimeoutFlag()) {
        Wire.clearWireTimeoutFlag();
        oled.begin();
        oled.setBusClock(OLED_BUS_CLOCK_HZ);
        oled.setPowerSave(0);
    }
    oled.setPowerSave(0);
    oled.clearBuffer();
    if (error_active && !alarm_acknowledged) {
        drawErrorFullscreen("");   // parameter tidak dipakai di dalam fungsi
    } else {
        if (oled_page == 0) drawOLEDStatus();
        else if (oled_page == 1) drawOLEDStatus2();
        else drawOLEDOverride();
    }
    oled.sendBuffer();
}

void drawErrorFullscreen(const char* code) {
    unsigned long now = millis();
    if (errorCount > 1 && now - errorRotateTimer >= ERROR_ROTATE_INTERVAL) {
        errorRotateTimer = now;
        errorRotateIndex = (errorRotateIndex + 1) % errorCount;
    }

    oled.setFont(u8g2_font_ncenB14_tr);
    OLED_STR(18, 20, "ERROR");

    if (errorCount > 0) {
        if (errorRotateIndex >= errorCount) errorRotateIndex = 0;
        const ErrorRef* ref = &errorRef[errorList[errorRotateIndex]];
        char judul[ERR_TEXT_LEN];
        char saran[ERR_TEXT_LEN];
        strcpy_P(judul, ref->judul);
        strcpy_P(saran, ref->saran);

        oled.setFont(u8g2_font_ncenB08_tr);
        int w = oled.getStrWidth(judul);
        int x = (128 - w) / 2;
        if (x < 0) x = 0;
        oled.drawStr(x, 38, judul);
        oled.setFont(u8g2_font_6x10_tr);
        int w2 = oled.getStrWidth(saran);
        int x2 = (128 - w2) / 2;
        if (x2 < 0) x2 = 0;
        oled.drawStr(x2, 52, saran);
    }

    if (errorCount > 1) {
        oled.setFont(u8g2_font_5x7_tr);
        char idxBuf[8];
        sprintf_P(idxBuf, PSTR("%d/%d"), errorRotateIndex + 1, errorCount);
        oled.drawStr(105, 63, idxBuf);
    }
    oled.drawFrame(0, 0, 128, 64);
}

const char* flowStateName(FlowState s) {
    switch (s) {
        case NORM: return "NORM";
        case COOL: return "COOL";
        case TEST: return "TEST";
        default:   return "?";
    }
}

const char* overrideStateName(OverrideState s) {
    switch (s) {
        case OS_NORMAL:        return "NORMAL";
        case OS_TRY_A:         return "TRY_A";
        case OS_A_RUNNING:     return "A_RUN";
        case OS_TRY_B:         return "TRY_B";
        case OS_B_RUNNING:     return "B_RUN";
        case OS_FORCE_OFF:     return "FORCE_OFF";
        case OS_FAIL_PASSIVE:  return "FAIL_PASS";
        case OS_EMERGENCY:     return "EMERGENCY";
        case OS_FAIL_ALARM:    return "FAIL_ALARM";
        default:               return "?";
    }
}

void drawOLEDStatus() {
    oled.setFont(u8g2_font_6x10_tr);
    OLED_STR(0, 10, "GROUNDTANK (page-1)");
    char hb = heartbeatChars[heartbeatIdx % 4]; heartbeatIdx++;
    { char hbs[2] = { hb, 0 }; oled.drawStr(118, 10, hbs); }

    OLED_STR(0, 22, "GL:");
    oled.setCursor(20, 22);
    oled.print(gl_cm, 1); oled.print(F("cm."));

    if (current_mode == AUTO) OLED_STR(74, 22, "AUTOMATIC");
    else {
        unsigned long elapsed = millis() - lastManualActivity;
        unsigned long remaining_ms = (MANUAL_AUTO_RETURN_MS > elapsed) ? (MANUAL_AUTO_RETURN_MS - elapsed) : 0;
        unsigned long sisa_detik = remaining_ms / 1000;
        unsigned int mm = sisa_detik / 60, ss = sisa_detik % 60;
        char bufMode[16]; sprintf_P(bufMode, PSTR("MAN %02u:%02u"), mm, ss);
        oled.drawStr(74, 22, bufMode);
    }

    OLED_STR(0, 34, "POMPA:");
    OLED_STR(40, 34, "A");
    if (perm_a) { oled.drawFrame(50, 27, 8, 8); oled.drawLine(50, 27, 57, 34); oled.drawLine(57, 27, 50, 34); }
    else if (pump_tra) oled.drawBox(50, 27, 8, 8);
    else oled.drawFrame(50, 27, 8, 8);

    OLED_STR(64, 34, "B");
    if (perm_b) { oled.drawFrame(74, 27, 8, 8); oled.drawLine(74, 27, 81, 34); oled.drawLine(81, 27, 74, 34); }
    else if (pump_trb) oled.drawBox(74, 27, 8, 8);
    else oled.drawFrame(74, 27, 8, 8);

    OLED_STR(88, 34, "C");
    if (pump_sub) oled.drawBox(98, 27, 8, 8); else oled.drawFrame(98, 27, 8, 8);

    OLED_STR(0, 46, "FLOW:");
    OLED_STR(40, 46, "A");
    if (flow_a) oled.drawBox(50, 39, 8, 8); else oled.drawFrame(50, 39, 8, 8);
    OLED_STR(64, 46, "B");
    if (flow_b) oled.drawBox(74, 39, 8, 8); else oled.drawFrame(74, 39, 8, 8);
    OLED_STR(88, 46, "C");
    if (flow_c) oled.drawBox(98, 39, 8, 8); else oled.drawFrame(98, 39, 8, 8);

    // v23.0: toren_full dihapus -- tampilkan level Lt.5 dari Mega 2
    OLED_STR(0, 58, "TOREN LT5:");
    oled.setCursor(64, 58);
    if (toren_lt5_valid) { oled.print(toren_lt5_level, 1); oled.print(F("cm")); }
    else oled.print(F("TIMEOUT"));
}

void drawOLEDStatus2() {
    oled.setFont(u8g2_font_6x10_tr);
    OLED_STR(0, 10, "GROUNDTANK (page-2)");
    char hb = heartbeatChars[heartbeatIdx % 4]; heartbeatIdx++;
    { char hbs[2] = { hb, 0 }; oled.drawStr(118, 10, hbs); }

    OLED_STR(0, 22, "A:");
    oled.setCursor(14, 22);
    if (perm_a) oled.print(F("ERROR"));
    else { oled.print(flowStateName(state_a)); if (error_flow_a) oled.print(F("!")); }

    OLED_STR(76, 22, "B:");
    oled.setCursor(90, 22);
    if (perm_b) oled.print(F("ERROR"));
    else { oled.print(flowStateName(state_b)); if (error_flow_b) oled.print(F("!")); }

    OLED_STR(0, 34, "C:");
    oled.setCursor(14, 34);
    oled.print(error_flow_c ? F("ERROR") : (flow_c ? F("NORM") : F("OFF")));

    OLED_STR(0, 46, "SA:");
    oledDrawStr_P(20, 46, solenoidAOpen ? PSTR("OPEN") : PSTR("CLOSE"));
    OLED_STR(64, 46, "SB:");
    oledDrawStr_P(84, 46, solenoidBOpen ? PSTR("OPEN") : PSTR("CLOSE"));

    oledDrawStr_P(0, 58, error_sensor1 ? PSTR("S1:ERROR") : PSTR("S1:NORMAL"));
    oledDrawStr_P(70, 58, error_sensor2 ? PSTR("S2:ERROR") : PSTR("S2:NORMAL"));
}

void drawOLEDOverride() {
    oled.setFont(u8g2_font_6x10_tr);
    OLED_STR(0, 10, "OVERRIDE (page-3)");
    OLED_STR(0, 24, "State:");
    oled.setFont(u8g2_font_ncenB08_tr);
    oled.drawStr(50, 24, overrideStateName(override_state));

    oled.setFont(u8g2_font_6x10_tr);
    OLED_STR(0, 36, "TorenLt5:");
    oled.setCursor(64, 36);
    if (toren_lt5_valid) { oled.print(toren_lt5_level, 1); oled.print(F("cm")); }
    else oled.print(F("TIMEOUT"));

    OLED_STR(0, 48, "Relay:");
    oledDrawStr_P(42, 48, relay_seri_open ? PSTR("S:OPEN") : PSTR("S:CLSD"));
    oledDrawStr_P(42, 58, pump_tra ? PSTR("A:ON") : PSTR("A:OFF"));
    oledDrawStr_P(88, 58, pump_trb ? PSTR("B:ON") : PSTR("B:OFF"));
}

// ============================================================
//  RTC
// ============================================================
void getTimestamp(char* out) {
    DateTime now = rtc.now();
    snprintf_P(out, 20, PSTR("%04d-%02d-%02d %02d:%02d:%02d"),
               now.year(), now.month(), now.day(), now.hour(), now.minute(), now.second());
}

// ============================================================
//  SEND JSON KE ESP32-C3
// ============================================================
// [OPT-RAM] Format JSON di flash; dikirim bertahap (bagian per bagian)
// sehingga tidak perlu buffer 1500 byte. Isi JSON identik dengan versi lama.
static void jsonPart(const char* fmt_P, ...) {
    char jb[200];
    va_list ap;
    va_start(ap, fmt_P);
    int n = vsnprintf_P(jb, sizeof(jb), fmt_P, ap);
    va_end(ap);
    if (n < 0 || n >= (int)sizeof(jb)) {
        Serial.println(F("[UART] bagian JSON terpotong"));
    }
    Serial2.print(jb);
}

void sendToESP32() {
    char ts[20];
    char tlBuf[12];
    char tllowBuf[12];
    char tlhighBuf[12];
    getTimestamp(ts);
    dtostrf(toren_lt5_level, 1, 1, tlBuf);
    dtostrf(TOREN_LT5_LOW_THRESHOLD, 1, 1, tllowBuf);
    dtostrf(TOREN_LT5_HIGH_THRESHOLD, 1, 1, tlhighBuf);

    jsonPart(PSTR("{\"node_id\":\"MEGA_1\",\"location\":\"GROUND_TANK\","
                  "\"timestamp\":\"%s\",\"gl\":%ld,"),
        ts, (long)(gl_cm));

    jsonPart(PSTR("\"sensor_active\":%d,\"error_sensor1\":%d,\"error_sensor2\":%d,"
                  "\"flow_a\":%d,\"flow_b\":%d,\"flow_c\":%d,"),
        sensor_active, error_sensor1 ? 1 : 0, error_sensor2 ? 1 : 0,
        flow_a ? 1 : 0, flow_b ? 1 : 0, flow_c ? 1 : 0);

    jsonPart(PSTR("\"pump_sub\":%d,\"pump_tr_a\":%d,\"pump_tr_b\":%d,"
                  "\"error_flow_a\":%d,\"error_flow_b\":%d,\"error_flow_c\":%d,"),
        pump_sub ? 1 : 0, pump_tra ? 1 : 0, pump_trb ? 1 : 0,
        error_flow_a ? 1 : 0, error_flow_b ? 1 : 0, error_flow_c ? 1 : 0);

    jsonPart(PSTR("\"state_a\":\"%s\",\"state_b\":\"%s\","
                  "\"retry_a\":%d,\"retry_b\":%d,"
                  "\"perm_a\":%d,\"perm_b\":%d,\"both_fail\":%d,"),
        flowStateName(state_a), flowStateName(state_b),
        retry_a, retry_b,
        perm_a ? 1 : 0, perm_b ? 1 : 0, both_fail ? 1 : 0);

    jsonPart(PSTR("\"high_level\":%d,\"low_level\":%d,\"safe_level\":%d,"
                  "\"mode\":\"%s\",\"cnt\":%lu,"),
        (int)GL_HIGH_THRESHOLD, (int)GL_LOW_THRESHOLD, (int)GL_SAFE_THRESHOLD,
        current_mode == AUTO ? "AUTO" : "MANUAL",
        loop_counter);

    jsonPart(PSTR("\"error_active\":%d,\"buzzer_enabled\":%d,"
                  "\"box_temp\":%d,\"fan_on\":%d,\"fan_threshold\":%d,"
                  "\"primary_pump\":\"%s\",\"error_messages\":\""),
        error_active ? 1 : 0, buzzer_enabled ? 1 : 0,
        (int)box_temp, fan_on ? 1 : 0, (int)FAN_THRESHOLD,
        primaryTransferPump == 1 ? "A" : "B");

    // error_messages: kode dipisah spasi (spasi juga di akhir tiap kode),
    // dibaca langsung dari flash -- sama persis dengan versi String lama.
    for (uint8_t i = 0; i < errorCount; i++) {
        Serial2.print((const __FlashStringHelper*)errorRef[errorList[i]].code);
        Serial2.print(' ');
    }

    jsonPart(PSTR("\",\"toren_lt5_level\":%s,\"toren_lt5_valid\":%d,"
                  "\"toren_lt5_low\":%s,\"toren_lt5_high\":%s,"
                  "\"override_state\":\"%s\",\"override_reason\":\""),
        tlBuf, toren_lt5_valid ? 1 : 0, tllowBuf, tlhighBuf,
        overrideStateName(override_state));

    Serial2.print(override_reason);

    jsonPart(PSTR("\",\"radar_stuck_on_active\":%d,"
                  "\"radar_stuck_off_active\":%d,"
                  "\"active_pump\":\"%s\","),
        flag_radar_stuck_on ? 1 : 0,
        flag_radar_stuck_off ? 1 : 0,
        active_pump);

    jsonPart(PSTR("\"relay_seri_open\":%d,"
                  "\"flow_switch_a_suspect\":%d,"
                  "\"flow_switch_b_suspect\":%d,"
                  "\"retry_max\":%d,"
                  "\"fw_version\":\"" FW_VERSION "\"}\n"),
        relay_seri_open ? 1 : 0,
        flow_switch_a_suspect ? 1 : 0,
        flow_switch_b_suspect ? 1 : 0,
        PUMP_MAX_RETRY_COUNT);
}

// ============================================================
//  PROCESS COMMAND DARI ESP32-C3
// ============================================================
// [OPT-RAM] Trim in-place (setara String::trim)
static void trimInPlace(char* s) {
    size_t len = strlen(s);
    while (len > 0 && isspace((unsigned char)s[len - 1])) s[--len] = 0;
    char* p = s;
    while (*p && isspace((unsigned char)*p)) p++;
    if (p != s) memmove(s, p, strlen(p) + 1);
}

void processCommand(char* cmd) {
    trimInPlace(cmd);
    Serial.print(F("Received: "));
    Serial.println(cmd);

    if (CMD_EQ(cmd, "HARD_RESET") || CMD_EQ(cmd, "RESET_MCU")) {
        performSystemReset();
        return;
    }

    if (CMD_STARTS(cmd, "TOREN_LT5:")) {
        float val = atof(cmd + 10);
        if (val >= 0 && val <= 500) {
            toren_lt5_level = val;
            toren_lt5_last_update = millis();
        }
        return;
    }

    if (CMD_EQ(cmd, "RESET_FAILOVER")) { resetFailover(); return; }

    if (CMD_STARTS(cmd, "SET_RETRY:")) {
        uint8_t val = atol(cmd + 10);
        if (val >= 1 && val <= 10) { PUMP_MAX_RETRY_COUNT = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET_COOLDOWN:")) {
        uint32_t val = atol(cmd + 13) * 1000UL;
        if (val >= 10000 && val <= 300000) { PUMP_RETRY_COOLDOWN_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET_TEST_DUR:")) {
        uint32_t val = atol(cmd + 13) * 1000UL;
        if (val >= 5000 && val <= 60000) { PUMP_TEST_DURATION_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET_INTERLOCK:")) {
        uint32_t val = atol(cmd + 14) * 1000UL;
        if (val >= 1000 && val <= 30000) { PUMP_INTERLOCK_DELAY_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET_TOREN_TIMEOUT:")) {
        uint32_t val = atol(cmd + 18) * 1000UL;
        if (val >= 10000 && val <= 120000) { TOREN_LT5_TIMEOUT_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET_TOREN_LOW:")) {
        float val = atof(cmd + 14);
        if (val > 0 && val < TOREN_LT5_HIGH_THRESHOLD) {
            TOREN_LT5_LOW_THRESHOLD = val; saveV22Params();
            Serial.println(F("[CFG] TOREN_LOW OK"));
        } else {
            Serial.println(F("[CFG] TOREN_LOW DITOLAK (harus < HIGH)"));
        }
        return;
    }
    if (CMD_STARTS(cmd, "SET_TOREN_HIGH:")) {
        float val = atof(cmd + 15);
        if (val > TOREN_LT5_LOW_THRESHOLD && val < 500) {
            TOREN_LT5_HIGH_THRESHOLD = val; saveV22Params();
            Serial.println(F("[CFG] TOREN_HIGH OK"));
        } else {
            Serial.println(F("[CFG] TOREN_HIGH DITOLAK (harus > LOW)"));
        }
        return;
    }
    if (CMD_STARTS(cmd, "SET_RADAR_TRIGGER:")) {
        uint32_t val = atol(cmd + 18) * 60000UL;
        if (val >= 60000 && val <= 3600000) { RADAR_STUCK_OFF_TRIGGER_MS = val; saveV22Params(); }
        return;
    }

    if (CMD_EQ(cmd, "MODE_AUTO")) { current_mode = AUTO; Serial2.println(F("MODE_AUTO")); if (oled_on) updateOLED(); }
    else if (CMD_EQ(cmd, "MODE_MAN")) {
        current_mode = MANUAL;
        lastManualActivity = millis();
        cancelAutoFlowLogic();
        if (oled_on) updateOLED();
    }
    else if (CMD_EQ(cmd, "PUMP_SUB_ON") && current_mode == MANUAL) { setPump(PUMP_SUB, true); lastManualActivity = millis(); }
    else if (CMD_EQ(cmd, "PUMP_SUB_OFF") && current_mode == MANUAL) { setPump(PUMP_SUB, false); lastManualActivity = millis(); }
    else if (CMD_EQ(cmd, "PUMP_TRA_ON") && current_mode == MANUAL) {
        if (isPumpInterlockSafe(true)) { setPump(PUMP_TRA, true); lastManualActivity = millis(); }
        else Serial.println(F("PUMP_TRA_ON ditolak - interlock"));
    }
    else if (CMD_EQ(cmd, "PUMP_TRA_OFF") && current_mode == MANUAL) { setPump(PUMP_TRA, false); lastManualActivity = millis(); }
    else if (CMD_EQ(cmd, "PUMP_TRB_ON") && current_mode == MANUAL) {
        if (isPumpInterlockSafe(false)) { setPump(PUMP_TRB, true); lastManualActivity = millis(); }
        else Serial.println(F("PUMP_TRB_ON ditolak - interlock"));
    }
    else if (CMD_EQ(cmd, "PUMP_TRB_OFF") && current_mode == MANUAL) { setPump(PUMP_TRB, false); lastManualActivity = millis(); }
    else if (CMD_EQ(cmd, "RESET_ERROR")) {
        error_flow_a = false; error_flow_b = false; error_flow_c = false;
        state_a = NORM; state_b = NORM;
        retry_a = 0; retry_b = 0;
        perm_a = false; perm_b = false; both_fail = false;
        error_active = false; alarm_acknowledged = false;
        errorCount = 0;     // setara error_messages = "" pada versi lama
        digitalWrite(BUZZER, LOW);
        digitalWrite(LED_ERROR, LED_OFF);
        digitalWrite(LED_ALARM, LED_OFF);
    }
    else if (CMD_EQ(cmd, "BUZZER_ON")) { buzzer_enabled = true; saveBuzzerSetting(); }
    else if (CMD_EQ(cmd, "BUZZER_OFF")) { buzzer_enabled = false; digitalWrite(BUZZER, LOW); saveBuzzerSetting(); }
    else if (CMD_STARTS(cmd, "SETHIGH:")) {
        float val = atof(cmd + 8);
        if (val > GL_LOW_THRESHOLD && val <= TANK_HEIGHT_CM) { GL_HIGH_THRESHOLD = val; saveThresholds(); }
    }
    else if (CMD_STARTS(cmd, "SETLOW:")) {
        float val = atof(cmd + 7);
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_LOW_THRESHOLD = val; saveThresholds(); }
    }
    else if (CMD_STARTS(cmd, "SETSAFE:")) {
        float val = atof(cmd + 8);
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_SAFE_THRESHOLD = val; saveThresholds(); }
    }
    else if (CMD_STARTS(cmd, "SETFAN:")) {
        float val = atof(cmd + 7);
        if (val >= 0 && val <= 100) { FAN_THRESHOLD = val; saveThresholds(); }
    }
    else if (CMD_EQ(cmd, "PRIMARY_A")) { primaryTransferPump = 1; savePrimaryPump(); }
    else if (CMD_EQ(cmd, "PRIMARY_B")) { primaryTransferPump = 2; savePrimaryPump(); }
}

// ============================================================
//  LOAD/SAVE THRESHOLD
// ============================================================
void loadThresholds() {
    byte magic = EEPROM.read(EEPROM_ADDR_MAGIC);
    if (magic == EEPROM_MAGIC_VALUE) {
        EEPROM.get(EEPROM_ADDR_LOW, GL_LOW_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_HIGH, GL_HIGH_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_SAFE, GL_SAFE_THRESHOLD);
        EEPROM.get(EEPROM_ADDR_FAN_THRESHOLD, FAN_THRESHOLD);

        bool invalid = isnan(GL_LOW_THRESHOLD) || isnan(GL_HIGH_THRESHOLD) || isnan(GL_SAFE_THRESHOLD) ||
                       GL_HIGH_THRESHOLD <= GL_LOW_THRESHOLD ||
                       GL_HIGH_THRESHOLD > TANK_HEIGHT_CM || GL_LOW_THRESHOLD < 0 ||
                       GL_SAFE_THRESHOLD < 0 || GL_SAFE_THRESHOLD >= GL_HIGH_THRESHOLD ||
                       isnan(FAN_THRESHOLD) || FAN_THRESHOLD < 0 || FAN_THRESHOLD > 100;

        if (invalid) {
            GL_LOW_THRESHOLD = 70.0;
            GL_HIGH_THRESHOLD = 200.0;
            GL_SAFE_THRESHOLD = 50.0;
            FAN_THRESHOLD = 35.0;
            saveThresholds();
        }
    } else {
        saveThresholds();
    }
}

void saveThresholds() {
    EEPROM.put(EEPROM_ADDR_LOW, GL_LOW_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_HIGH, GL_HIGH_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_SAFE, GL_SAFE_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_FAN_THRESHOLD, FAN_THRESHOLD);
    EEPROM.write(EEPROM_ADDR_MAGIC, EEPROM_MAGIC_VALUE);
}

void loadV22Params() {
    byte magic = EEPROM.read(EEPROM_ADDR_MAGIC);
    if (magic != EEPROM_MAGIC_VALUE) return;

    PUMP_MAX_RETRY_COUNT     = EEPROM.read(EEPROM_ADDR_RETRY_MAX);
    EEPROM.get(EEPROM_ADDR_RETRY_COOLDOWN, PUMP_RETRY_COOLDOWN_MS);
    EEPROM.get(EEPROM_ADDR_TEST_DURATION, PUMP_TEST_DURATION_MS);
    EEPROM.get(EEPROM_ADDR_INTERLOCK_DELAY, PUMP_INTERLOCK_DELAY_MS);
    EEPROM.get(EEPROM_ADDR_TOREN_TIMEOUT, TOREN_LT5_TIMEOUT_MS);
    EEPROM.get(EEPROM_ADDR_RADAR_STUCK, RADAR_STUCK_OFF_TRIGGER_MS);
    EEPROM.get(EEPROM_ADDR_FLOW_SUSPECT, FLOW_SWITCH_SUSPECT_MS);
    EEPROM.get(EEPROM_ADDR_TOREN_LOW, TOREN_LT5_LOW_THRESHOLD);
    EEPROM.get(EEPROM_ADDR_TOREN_HIGH, TOREN_LT5_HIGH_THRESHOLD);

    if (isnan(TOREN_LT5_LOW_THRESHOLD) || isnan(TOREN_LT5_HIGH_THRESHOLD) ||
        TOREN_LT5_LOW_THRESHOLD <= 0 ||
        TOREN_LT5_HIGH_THRESHOLD <= TOREN_LT5_LOW_THRESHOLD ||
        TOREN_LT5_HIGH_THRESHOLD >= 500) {
        TOREN_LT5_LOW_THRESHOLD = 145.0;
        TOREN_LT5_HIGH_THRESHOLD = 160.0;
        saveV22Params();
    }

    if (PUMP_MAX_RETRY_COUNT < 1 || PUMP_MAX_RETRY_COUNT > 10) PUMP_MAX_RETRY_COUNT = MAX_FLOW_RETRY_DEF;
    if (PUMP_RETRY_COOLDOWN_MS < 10000 || PUMP_RETRY_COOLDOWN_MS > 300000) PUMP_RETRY_COOLDOWN_MS = FLOW_ERROR_COOLDOWN_DEF;
    if (PUMP_TEST_DURATION_MS < 5000 || PUMP_TEST_DURATION_MS > 60000) PUMP_TEST_DURATION_MS = PUMP_TEST_DURATION_DEF;
    if (PUMP_INTERLOCK_DELAY_MS < 1000 || PUMP_INTERLOCK_DELAY_MS > 30000) PUMP_INTERLOCK_DELAY_MS = PUMP_INTERLOCK_DELAY_DEF;
    if (TOREN_LT5_TIMEOUT_MS < 10000 || TOREN_LT5_TIMEOUT_MS > 120000) TOREN_LT5_TIMEOUT_MS = TOREN_LT5_TIMEOUT_DEF;
    if (RADAR_STUCK_OFF_TRIGGER_MS < 60000 || RADAR_STUCK_OFF_TRIGGER_MS > 3600000) RADAR_STUCK_OFF_TRIGGER_MS = RADAR_STUCK_OFF_TRIGGER_DEF;
    if (FLOW_SWITCH_SUSPECT_MS < 30000 || FLOW_SWITCH_SUSPECT_MS > 300000) FLOW_SWITCH_SUSPECT_MS = FLOW_SWITCH_SUSPECT_DEF;
}

void saveV22Params() {
    EEPROM.write(EEPROM_ADDR_RETRY_MAX, PUMP_MAX_RETRY_COUNT);
    EEPROM.put(EEPROM_ADDR_RETRY_COOLDOWN, PUMP_RETRY_COOLDOWN_MS);
    EEPROM.put(EEPROM_ADDR_TEST_DURATION, PUMP_TEST_DURATION_MS);
    EEPROM.put(EEPROM_ADDR_INTERLOCK_DELAY, PUMP_INTERLOCK_DELAY_MS);
    EEPROM.put(EEPROM_ADDR_TOREN_TIMEOUT, TOREN_LT5_TIMEOUT_MS);
    EEPROM.put(EEPROM_ADDR_RADAR_STUCK, RADAR_STUCK_OFF_TRIGGER_MS);
    EEPROM.put(EEPROM_ADDR_FLOW_SUSPECT, FLOW_SWITCH_SUSPECT_MS);
    EEPROM.put(EEPROM_ADDR_TOREN_LOW, TOREN_LT5_LOW_THRESHOLD);
    EEPROM.put(EEPROM_ADDR_TOREN_HIGH, TOREN_LT5_HIGH_THRESHOLD);
}

void loadBuzzerSetting() {
    byte b = EEPROM.read(EEPROM_ADDR_BUZZER);
    buzzer_enabled = (b == 0) ? false : true;
}

void saveBuzzerSetting() {
    EEPROM.write(EEPROM_ADDR_BUZZER, buzzer_enabled ? 1 : 0);
}

void loadPrimaryPump() {
    byte p = EEPROM.read(EEPROM_ADDR_PRIMARY_PUMP);
    primaryTransferPump = (p == 2) ? 2 : 1;
}

void savePrimaryPump() {
    EEPROM.write(EEPROM_ADDR_PRIMARY_PUMP, (byte)primaryTransferPump);
}

// ============================================================
//  HELP & SERIAL COMMAND
// ============================================================
void printThresholdHelp() {
    Serial.println(F("========================================"));
    Serial.println(F("MEGA #1 v23.0 - GROUND TANK + FAILOVER"));
    Serial.println(F("========================================"));
    Serial.println(F("  SET LOW <cm>           - Pump SUB ON"));
    Serial.println(F("  SET HIGH <cm>          - Pump SUB OFF"));
    Serial.println(F("  SET SAFE <cm>          - min. Transfer (dry run)"));
    Serial.println(F("  SET FAN <C>            - kipas panel"));
    Serial.println(F("  SET TORENLOW <cm>      - Toren Lt.5 low"));
    Serial.println(F("  SET TORENHIGH <cm>     - Toren Lt.5 high"));
    Serial.println(F("  SET RETRY <n>          - max retry (1-10)"));
    Serial.println(F("  SET COOLDOWN <s>       - retry cooldown"));
    Serial.println(F("  SET TESTDUR <s>        - test duration"));
    Serial.println(F("  SET INTERLOCK <s>      - jeda antar pompa"));
    Serial.println(F("  SHOW                   - tampilkan nilai"));
    Serial.println(F("  RESET_FAILOVER         - reset state machine"));
    Serial.println(F("  TIME / SETTIME ...     - RTC"));
    Serial.println(F("  HELP                   - bantuan ini"));
    Serial.println(F("========================================\n"));
}

static int fieldInt(const char* s, uint8_t from, uint8_t len) {
    char t[6];
    memcpy(t, s + from, len);
    t[len] = 0;
    return atoi(t);
}

void processSerialCommand(char* cmd) {
    trimInPlace(cmd);
    // Perintah tidak case-sensitive. Isi parameter hanya angka, jadi
    // huruf besar in-place tidak mengubah nilai yang diparse.
    for (char* p = cmd; *p; p++) *p = toupper((unsigned char)*p);

    if (CMD_EQ(cmd, "SHOW")) {
        Serial.println(F("========================================"));
        Serial.print(F("GL LOW: ")); Serial.print(GL_LOW_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL HIGH: ")); Serial.print(GL_HIGH_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL SAFE: ")); Serial.print(GL_SAFE_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL now: ")); Serial.print(gl_cm); Serial.println(F(" cm"));
        Serial.print(F("Toren Lt5: ")); Serial.print(toren_lt5_level); Serial.print(F(" cm, valid=")); Serial.println(toren_lt5_valid);
        Serial.print(F("Override: ")); Serial.println(overrideStateName(override_state));
        Serial.print(F("Active pump: ")); Serial.println(active_pump);
        Serial.print(F("Relay Seri: ")); Serial.println(relay_seri_open ? F("OPEN") : F("CLOSED"));
        Serial.print(F("Pompa A: ")); Serial.println(pump_tra ? F("ON") : F("OFF"));
        Serial.print(F("Pompa B: ")); Serial.println(pump_trb ? F("ON") : F("OFF"));
        Serial.println(F("========================================"));
        return;
    }
    if (CMD_EQ(cmd, "HELP")) { printThresholdHelp(); return; }
    if (CMD_EQ(cmd, "RESET_FAILOVER")) { resetFailover(); return; }

    if (CMD_STARTS(cmd, "SET LOW ")) {
        float val = atof(cmd + 8);
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_LOW_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET HIGH ")) {
        float val = atof(cmd + 9);
        if (val > GL_LOW_THRESHOLD && val <= TANK_HEIGHT_CM) { GL_HIGH_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET SAFE ")) {
        float val = atof(cmd + 9);
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_SAFE_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET FAN ")) {
        float val = atof(cmd + 8);
        if (val >= 0 && val <= 100) { FAN_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET TORENLOW ")) {
        float val = atof(cmd + 13);
        if (val > 0 && val < TOREN_LT5_HIGH_THRESHOLD) { TOREN_LT5_LOW_THRESHOLD = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET TORENHIGH ")) {
        float val = atof(cmd + 14);
        if (val > TOREN_LT5_LOW_THRESHOLD && val < 500) { TOREN_LT5_HIGH_THRESHOLD = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET RETRY ")) {
        uint8_t val = atol(cmd + 10);
        if (val >= 1 && val <= 10) { PUMP_MAX_RETRY_COUNT = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET COOLDOWN ")) {
        uint32_t val = atol(cmd + 13) * 1000UL;
        if (val >= 10000 && val <= 300000) { PUMP_RETRY_COOLDOWN_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET TESTDUR ")) {
        uint32_t val = atol(cmd + 12) * 1000UL;
        if (val >= 5000 && val <= 60000) { PUMP_TEST_DURATION_MS = val; saveV22Params(); }
        return;
    }
    if (CMD_STARTS(cmd, "SET INTERLOCK ")) {
        uint32_t val = atol(cmd + 14) * 1000UL;
        if (val >= 1000 && val <= 30000) { PUMP_INTERLOCK_DELAY_MS = val; saveV22Params(); }
        return;
    }

    if (CMD_EQ(cmd, "TIME")) { char t[20]; getTimestamp(t); Serial.println(t); return; }
    if (CMD_EQ(cmd, "SETTIME NOW")) { rtc.adjust(DateTime(F(__DATE__), F(__TIME__))); return; }
    if (CMD_STARTS(cmd, "SETTIME ")) {
        char* param = cmd + 8;
        trimInPlace(param);
        if (strlen(param) < 19) return;
        int yr  = fieldInt(param, 0, 4);
        int mon = fieldInt(param, 5, 2);
        int day = fieldInt(param, 8, 2);
        int hh  = fieldInt(param, 11, 2);
        int mm  = fieldInt(param, 14, 2);
        int ss  = fieldInt(param, 17, 2);
        rtc.adjust(DateTime(yr, mon, day, hh, mm, ss));
        return;
    }

    Serial.println(F("Command tidak dikenal. Ketik HELP."));
}

// ============================================================
//  MANUAL AUTO RETURN
// ============================================================
void handleManualAutoReturn() {
    if (current_mode != MANUAL) return;
    unsigned long now = millis();
    if (now - lastManualActivity >= MANUAL_AUTO_RETURN_MS) {
        current_mode = AUTO;
        Serial2.println(F("MODE_AUTO"));
        if (!oled_on) { wakeOLED(); oled_on = true; oled_page = 0; }
        oled_timer = now;
        updateOLED();
    }
}

// ============================================================
//  WAKE OLED
// ============================================================
void wakeOLED() {
    if (Wire.getWireTimeoutFlag()) {
        Wire.clearWireTimeoutFlag();
    }
    oled.begin();
    oled.setBusClock(OLED_BUS_CLOCK_HZ);
    oled.setPowerSave(0);
    delay(OLED_WAKE_DELAY_MS);
}

// ============================================================
//  DEBUG
// ============================================================
void printDebug() {
    #if SERIAL_DEBUG_PERIODIC
        Serial.println(F("========================================"));
        Serial.print(F("GL: ")); Serial.print(gl_cm); Serial.println(F(" cm"));
        Serial.print(F("Toren Lt5: ")); Serial.print(toren_lt5_level);
        Serial.print(F(" valid=")); Serial.println(toren_lt5_valid);
        Serial.print(F("Override: ")); Serial.println(overrideStateName(override_state));
        Serial.print(F("Flow: A=")); Serial.print(flow_a);
        Serial.print(F(" B=")); Serial.print(flow_b);
        Serial.print(F(" C=")); Serial.println(flow_c);
        Serial.print(F("Pump: A=")); Serial.print(pump_tra);
        Serial.print(F(" B=")); Serial.print(pump_trb);
        Serial.print(F(" Seri=")); Serial.println(relay_seri_open);
        Serial.println(F("========================================\n"));
    #endif
}

// ============================================================
//  END OF PROGRAM - v23.0
// ============================================================