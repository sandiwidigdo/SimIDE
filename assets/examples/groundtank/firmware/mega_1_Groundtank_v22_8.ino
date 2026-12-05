/*
 * ====================================================================
 * GROUND TANK (MEGA 1) - WATER PUMP MONITORING
 * v22.7 - RADAR FAILOVER + FLOW-BASED INTERLOCK
 * Perubahan v22.7 dari v22.5:
 *   - [FIX] Failover A->B: counter retry tidak lagi direset tiap percobaan (fo_retry_a/b)
 *   - [FIX] FORCE_OFF karena radar macet ON kini MEMBUKA relay seri (putus radar)
 *   - [NEW] Radar macet ON harus bertahan 60 dtk sebelum memutus radar (anti salah picu)
 * ====================================================================
 * Fitur baru dari v21.2:
 *   - [NEW] Relay Seri NC (Pin 31) -> putus radar saat override
 *   - [NEW] Relay Paralel A (Pin 41) -> nyalakan pompa A langsung
 *   - [NEW] Relay Paralel B (Pin 42) -> nyalakan pompa B langsung
 *   - [NEW] State machine failover: NORMAL -> TRY_A -> TRY_B
 *   - [NEW] Flow-based interlock (anti tabrakan A & B)
 *   - [NEW] Emergency stop saat 2 flow ON bareng
 *   - [NEW] Terima level Toren Lt.5 dari dashboard (Mega 2)
 *   - [NEW] Auto-override kalau radar macet OFF
 *   - [NEW] Auto-shutdown kalau radar macet ON
 *   - [NEW] Fail-passive saat data timeout
 *   - [NEW] Interlock delay 5 detik antar pompa
 *   - [NEW] Configurable retry via EEPROM
 *   - [TETAP] Relay active LOW (parity Mega 2 v16)
 * ====================================================================
 */

#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <RTClib.h>
#include <EEPROM.h>
#include <avr/wdt.h>

// ============================================================
//  KONFIGURASI NODE
// ============================================================
#define NODE_ID "MEGA_1"
#define NODE_LOCATION "GROUND_TANK"
#define FW_VERSION "v22.3"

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
//  PIN DEFINITIONS - EXISTING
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

#define TOREN 5

#define BTN_SUB A4
#define BTN_TRA A2
#define BTN_TRB A3

#define SOL_A 29
#define SOL_B 30

#define BTN_OLED A0
#define BTN_MODE A1
#define BUZZER 47
#define FAN_PIN 46

// ============================================================
//  PIN DEFINITIONS - BARU (v22.0)
// ============================================================
#define RELAY_SERI_TR   31
#define RELAY_PARALEL_A 41
#define RELAY_PARALEL_B 42

#define LED_OVERRIDE 48
#define LED_RADAR    49

// --- UART ke ESP32-C3: Serial2 TX=16, RX=17 ---

// ============================================================
//  OBJECTS
// ============================================================
U8G2_SH1106_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);
RTC_DS3231 rtc;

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
//  KONSTANTA BARU v22.0
// ============================================================
#define PUMP_INTERLOCK_DELAY_DEF   5000UL
#define TOREN_LT5_TIMEOUT_DEF      30000UL
#define RADAR_STUCK_OFF_TRIGGER_DEF 100000UL
#define RADAR_OK_CONFIRM_MS          10000UL   // [v22.3] radar jalan/berhenti sendiri selama ini = dianggap normal
#define FAIL_ALARM_RETURN_MS        60000UL   // [v22.3] 15 mnt setelah backup gagal -> kembali ke radar & coba lagi
#define EMERGENCY_CLEAR_MS           30000UL   // [v22.3] flow A&B tidak bareng selama ini -> kembali ke radar
#define RADAR_STUCK_ON_DELAY_MS     60000UL   // [v22.2] toren penuh + flow masih ada selama ini = radar macet ON
#define FLOW_SWITCH_SUSPECT_DEF    60000UL
#define VERIFY_DELAY_MS            3000UL
#define EMERGENCY_HOLD_MS          2000UL
// [v22.4] Timing verifikasi & cooldown retry pompa failover
#define VERIFY_FLOW_DELAY_MS       10000UL   // tunggu flow setelah relay ON (priming)
#define RETRY_COOLDOWN_MS          20000UL   // jeda antar retry pompa A/B
#define PUMP_RUNNING_LOST_MS       20000UL   // flow hilang saat running -> dianggap mati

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
float GL_SAFE_THRESHOLD = 50.0;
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
struct ErrorRef {
    const char* code;
    const char* judul;
    const char* saran;
};

const ErrorRef errorRef[] = {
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
    {"OVERRIDE_ACTIVE_A",        "OVERRIDE A AKTIF", "Mega 1 nyalakan A"},
    {"OVERRIDE_ACTIVE_B",        "OVERRIDE B AKTIF", "Mega 1 nyalakan B"},
    {"PUMP_A_PERMANENT_FAIL",    "POMPA A GAGAL PRM","Cek fisik pompa A"},
    {"PUMP_B_PERMANENT_FAIL",    "POMPA B GAGAL PRM","Cek fisik pompa B"},
    {"BOTH_PUMPS_FAIL",          "KEDUA POMPA GAGAL","Cek suplai & pompa"},
    {"FLOW_SWITCH_A_SUSPECT",    "FLOW SW A CURIGA", "Cek flow switch A"},
    {"FLOW_SWITCH_B_SUSPECT",    "FLOW SW B CURIGA", "Cek flow switch B"},
    {"PUMP_COLLISION",           "TABRAKAN POMPA",   "EMERGENCY STOP!"},
    {"TOREN_LT5_TIMEOUT",        "DATA TOREN TIMEOUT","Fail-passive aktif"},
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
bool toren_full = false;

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
//  GLOBAL VARIABLES - FAILOVER STATE MACHINE (v22.0)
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
bool relay_paralel_a_closed = false;
bool relay_paralel_b_closed = false;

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

String override_reason = "";
String active_pump = "NONE";
bool flow_switch_a_suspect = false;
bool flow_switch_b_suspect = false;

// [v22.1] Flag kondisi error failover. Di-set oleh state machine,
// dibaca oleh checkErrors() untuk menyusun errorList tiap siklus.
bool flag_radar_stuck_off = false;
bool flag_radar_stuck_on = false;
bool flag_pump_a_perm_fail = false;
bool flag_pump_b_perm_fail = false;
bool flag_both_pumps_fail = false;
bool flag_pump_collision = false;
// [v22.4] Cooldown retry pompa failover
unsigned long pump_retry_cooldown_at = 0;   // 0 = tidak sedang cooldown
bool pump_retry_in_cooldown = false;
// [v22.3] Pembuktian radar normal kembali (lihat updateOverrideStateMachine, OS_NORMAL)
unsigned long radar_run_since = 0;
unsigned long radar_idle_since = 0;
unsigned long emergency_clear_since = 0;
bool radar_cycle_started = false;

// [v22.2] Counter retry khusus state machine failover (terpisah dari retry_a/retry_b
// milik siklus COOL/TEST v21). retry_a/retry_b hanya disalin untuk tampilan/JSON.
int fo_retry_a = 0, fo_retry_b = 0;
bool force_off_cut_radar = false;          // true = FORCE_OFF karena radar macet ON (putus radar)
unsigned long radar_stuck_on_since = 0;    // debounce deteksi radar macet ON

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
String error_messages = "";

#define MAX_ERROR_ITEMS 12
String errorList[MAX_ERROR_ITEMS];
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

String serialCmdBuffer = "";
String esp32CmdBuffer = "";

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
String getTimestamp();
void sendToESP32();
void processCommand(String cmd);
void printDebug();
void loadThresholds();
void saveThresholds();
void loadBuzzerSetting();
void saveBuzzerSetting();
void loadPrimaryPump();
void savePrimaryPump();
void loadV22Params();
void saveV22Params();
void processSerialCommand(String cmd);
void printThresholdHelp();
void handleButtons();
void handleManualAutoReturn();
void performSystemReset();
void wakeOLED();

// v22.0 functions
void setRelaySeri(bool open);
void setRelayParalelA(bool closed);
void setRelayParalelB(bool closed);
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
    Serial.println(F("WATER PUMP MONITORING - MEGA #1 v22.3"));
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
    oled.drawStr(20, 22, "SMART");
    oled.drawStr(8, 42, "FACTORY");
    oled.drawStr(2, 62, "DASHBOARD");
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
    pinMode(TOREN, INPUT_PULLUP);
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
    pinMode(RELAY_PARALEL_A, OUTPUT);
    pinMode(RELAY_PARALEL_B, OUTPUT);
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
    digitalWrite(RELAY_PARALEL_A, RELAY_OFF);
    digitalWrite(RELAY_PARALEL_B, RELAY_OFF);
    digitalWrite(LED_OVERRIDE, LED_OFF);
    digitalWrite(LED_RADAR, LED_OFF);

    digitalWrite(LED_POWER, LED_ON);
    digitalWrite(LED_ERROR, LED_OFF);
    digitalWrite(LED_ALARM, LED_OFF);

    pump_sub = false; pump_tra = false; pump_trb = false;
    relay_seri_open = false;
    relay_paralel_a_closed = false;
    relay_paralel_b_closed = false;
    updateLEDs();

    Serial.println(F("OK All pins initialized"));
    Serial.println(F("OK Fail-safe: Seri=NC(closed), Paralel A/B=NO(open)"));
    Serial.print(F("Mode: "));
    Serial.println(current_mode == AUTO ? "AUTO" : "MANUAL");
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
            if (esp32CmdBuffer.length() > 0) processCommand(esp32CmdBuffer);
            esp32CmdBuffer = "";
        } else if (c != '\r') {
            esp32CmdBuffer += c;
            if (esp32CmdBuffer.length() > 100) esp32CmdBuffer = "";
        }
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
//  v22.0 - RELAY CONTROL
// ============================================================
void setRelaySeri(bool open) {
    digitalWrite(RELAY_SERI_TR, open ? RELAY_ON : RELAY_OFF);
    relay_seri_open = open;
}

void setRelayParalelA(bool closed) {
    digitalWrite(RELAY_PARALEL_A, closed ? RELAY_ON : RELAY_OFF);
    relay_paralel_a_closed = closed;
    if (!closed) pump_a_last_off = millis();
}

void setRelayParalelB(bool closed) {
    digitalWrite(RELAY_PARALEL_B, closed ? RELAY_ON : RELAY_OFF);
    relay_paralel_b_closed = closed;
    if (!closed) pump_b_last_off = millis();
}

// ============================================================
//  v22.0 - INTERLOCK CHECK
// ============================================================
bool isPumpInterlockSafe(bool targetA) {
    if (targetA && flow_b) return false;
    if (!targetA && flow_a) return false;
    if (targetA && relay_paralel_b_closed) return false;
    if (!targetA && relay_paralel_a_closed) return false;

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
//  v22.0 - STATE HELPER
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
    override_reason = String(reason);
    if (newState == OS_NORMAL) {
    clearFailoverFlags();
    radar_stuck_off_since = 0;
    pump_retry_in_cooldown = false;   // [v22.4]
    pump_retry_cooldown_at = 0;       // [v22.4]
}
    // [v22.3] Pembuktian radar hanya dihitung selama OS_NORMAL
    radar_run_since = 0; radar_idle_since = 0; radar_cycle_started = false;
}

void clearFailoverFlags() {
    // [v22.3] Alarm radar (flag_radar_stuck_*) SENGAJA tidak dihapus di sini.
    // Alarm baru padam setelah radar terbukti jalan normal (lihat OS_NORMAL),
    // atau lewat RESET_FAILOVER. Kalau tidak, alarm hilang sendiri begitu toren
    // terisi lewat backup padahal radar masih rusak.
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
//  v22.0 - EMERGENCY STOP
// ============================================================
void emergencyStop(const char* reason) {
    Serial.print(F("[EMERGENCY] "));
    Serial.println(reason);
    setRelaySeri(false);
    setRelayParalelA(false);
    setRelayParalelB(false);
    enterState(OS_EMERGENCY, reason);
    emergency_entered_at = millis();
    emergency_clear_since = 0;
    // [v22.1] Cukup set flag; checkErrors() yang menyusun errorList
    // (sebelumnya langsung append lalu terhapus oleh errorCount = 0, dan duplikat 2x)
    flag_pump_collision = true;
}

// ============================================================
//  v22.0 - RESET FAILOVER
// ============================================================
void resetFailover() {
    setRelaySeri(false);
    setRelayParalelA(false);
    setRelayParalelB(false);
    flow_switch_a_suspect = false;
    flow_switch_b_suspect = false;
    clearFailoverFlags();
    clearRadarLatches();
    emergency_clear_since = 0;
    fo_retry_a = 0; fo_retry_b = 0;
    pump_retry_in_cooldown = false;   // [v22.4]
    pump_retry_cooldown_at = 0;       // [v22.4]
    force_off_cut_radar = false;
    flag_pump_a_perm_fail = false;
    flag_pump_b_perm_fail = false;
    flag_both_pumps_fail = false;
    flag_pump_collision = false;
    active_pump = "NONE";
    enterState(OS_NORMAL, "reset");
}

// ============================================================
//  v22.0 - FLOW SWITCH SUSPECT DETECTION
// ============================================================
void checkFlowSwitchSuspect() {
    unsigned long now = millis();

    // Flow switch A suspect: relay A ON tapi flow A OFF > suspect time
    if (relay_paralel_a_closed && !flow_a) {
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

    if (relay_paralel_b_closed && !flow_b) {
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
//  v22.0 - OVERRIDE STATE MACHINE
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
        emergency_clear_since = 0;   // [v22.3] masih bareng -> hitung ulang
        return;
    }

    // FORCE_OFF: Toren penuh saat override
    if (override_state != OS_NORMAL &&
        override_state != OS_FORCE_OFF &&
        override_state != OS_FAIL_PASSIVE &&
        override_state != OS_EMERGENCY &&
        override_state != OS_FAIL_ALARM) {
        if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
            setRelayParalelA(false);
            setRelayParalelB(false);
            setRelaySeri(false);
            force_off_cut_radar = false;   // override selesai karena penuh: radar tetap tersambung
            enterState(OS_FORCE_OFF, "Toren penuh saat override");
            return;
        }
    }

    // FAIL_PASSIVE: data timeout
    if (!toren_lt5_valid &&
        override_state != OS_FAIL_PASSIVE &&
        override_state != OS_EMERGENCY &&
        override_state != OS_FAIL_ALARM) {
        setRelayParalelA(false);
        setRelayParalelB(false);
        setRelaySeri(false);
        enterState(OS_FAIL_PASSIVE, "Data Toren Lt.5 timeout");
        return;
    }

    // [v22.3] EMERGENCY / FAIL_ALARM: semua relay backup dilepas dan jalur radar
    // disambungkan kembali, lalu otomatis kembali ke radar setelah jeda.
    // Alarm (flag) tetap menyala sampai radar terbukti normal / RESET_FAILOVER.
    if (override_state == OS_EMERGENCY) {
        if (relay_seri_open) setRelaySeri(false);
        if (relay_paralel_a_closed) setRelayParalelA(false);
        if (relay_paralel_b_closed) setRelayParalelB(false);
        if (emergency_clear_since == 0) emergency_clear_since = now;
        if (now - emergency_clear_since >= EMERGENCY_CLEAR_MS) {
            emergency_clear_since = 0;
            enterState(OS_NORMAL, "Emergency selesai - kembali ke radar");
        }
        return;
    }
    if (override_state == OS_FAIL_ALARM) {
        if (relay_seri_open) setRelaySeri(false);
        if (relay_paralel_a_closed) setRelayParalelA(false);
        if (relay_paralel_b_closed) setRelayParalelB(false);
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
                    (toren_lt5_level < (TOREN_LT5_HIGH_THRESHOLD - 5)); // Pastikan tidak penuh

bool radar_off = (!flow_a && !flow_b);

    if (radar_needed && radar_off) {
        if (radar_stuck_off_since == 0) {
            radar_stuck_off_since = now;
        } else if (now - radar_stuck_off_since >= RADAR_STUCK_OFF_TRIGGER_MS) {
            if (override_state == OS_NORMAL) {
                fo_retry_a = 0; retry_a = 0;   // [v22.2] hitung ulang retry A tiap siklus failover baru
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
            if (relay_paralel_a_closed) setRelayParalelA(false);
            if (relay_paralel_b_closed) setRelayParalelB(false);
            active_pump = "NONE";

            // [v22.3] Pembuktian radar normal: pompa jalan sendiri (tanpa relay backup)
            // di level di bawah batas penuh, lalu berhenti sendiri = satu siklus radar sehat.
            // Setelah itu alarm radar dan kegagalan pompa di-latch dipadamkan -> sistem
            // otomatis kembali penuh ke radar.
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

            // Radar macet ON: toren sudah penuh tapi pompa masih jalan terus.
            // [v22.2] Harus bertahan RADAR_STUCK_ON_DELAY_MS agar tidak salah picu
            // saat radar normal baru saja mematikan pompa (aliran masih sisa sebentar).
            if (toren_lt5_valid &&
                toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD &&
                (flow_a || flow_b)) {
                if (radar_stuck_on_since == 0) {
                    radar_stuck_on_since = now;
                } else if (now - radar_stuck_on_since >= RADAR_STUCK_ON_DELAY_MS) {
                    radar_stuck_on_since = 0;
                    force_off_cut_radar = true;    // putus jalur radar lewat relay seri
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

    // [v22.4] Cooldown antar retry — jangan langsung ON lagi
    if (pump_retry_in_cooldown) {
        if (now - pump_retry_cooldown_at >= RETRY_COOLDOWN_MS) {
            pump_retry_in_cooldown = false;
            pump_retry_cooldown_at = 0;
        } else {
            break;   // masih menunggu
        }
    }

    if (!isPumpInterlockSafe(true)) break;

    if (!relay_paralel_a_closed) {
        setRelayParalelA(true);
        pump_a_verify_start = now;
        flow_a_off_since = 0;
        break;
    }

    // [v22.4] Tunggu VERIFY_FLOW_DELAY_MS (10 dtk), bukan 3 dtk
    if (now - pump_a_verify_start >= VERIFY_FLOW_DELAY_MS) {
        if (flow_a) {
            enterState(OS_A_RUNNING, "Pompa A sukses");
            active_pump = "A";
            perm_a = false;
            error_flow_a = false;
            fo_retry_a = 0; retry_a = 0;
        } else {
            setRelayParalelA(false);
            fo_retry_a++;
            retry_a = fo_retry_a;
            if (fo_retry_a >= PUMP_MAX_RETRY_COUNT) {
                flag_pump_a_perm_fail = true;
                perm_a = true;
                fo_retry_b = 0; retry_b = 0;
                pump_retry_in_cooldown = false;   // [v22.4] B mulai fresh
                pump_retry_cooldown_at = 0;
                enterState(OS_TRY_B, "A gagal setelah max retry");
            } else {
                // [v22.4] Mulai cooldown sebelum retry A berikutnya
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
        if (now - flow_a_off_since >= PUMP_RUNNING_LOST_MS) {   // [v22.4] 20 dtk
            flag_pump_a_perm_fail = true;
            perm_a = true;
            setRelayParalelA(false);
            fo_retry_b = 0; retry_b = 0;
            pump_retry_in_cooldown = false;   // [v22.4] B mulai fresh
            pump_retry_cooldown_at = 0;
            enterState(OS_TRY_B, "A mati saat running");
        }
    } else {
        flow_a_off_since = 0;
    }
    if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
        setRelayParalelA(false);
        setRelaySeri(false);
        enterState(OS_NORMAL, "Toren penuh - A mati");
        active_pump = "NONE";
    }
    break;

        case OS_TRY_B: {
    if (relay_paralel_a_closed) {
        setRelayParalelA(false);
        break;
    }

    // [v22.4] Cooldown antar retry
    if (pump_retry_in_cooldown) {
        if (now - pump_retry_cooldown_at >= RETRY_COOLDOWN_MS) {
            pump_retry_in_cooldown = false;
            pump_retry_cooldown_at = 0;
        } else {
            break;
        }
    }

    if (!isPumpInterlockSafe(false)) break;

    if (!relay_paralel_b_closed) {
        setRelayParalelB(true);
        pump_b_verify_start = now;
        flow_b_off_since = 0;
        break;
    }

    // [v22.4] Tunggu VERIFY_FLOW_DELAY_MS (10 dtk)
    if (now - pump_b_verify_start >= VERIFY_FLOW_DELAY_MS) {
        if (flow_b) {
            enterState(OS_B_RUNNING, "Pompa B sukses");
            active_pump = "B";
            perm_b = false;
            error_flow_b = false;
            fo_retry_b = 0; retry_b = 0;
        } else {
            setRelayParalelB(false);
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
                // [v22.4] Mulai cooldown sebelum retry B berikutnya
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
        if (now - flow_b_off_since >= PUMP_RUNNING_LOST_MS) {   // [v22.4] 20 dtk
            flag_pump_b_perm_fail = true;
            flag_both_pumps_fail = true;
            perm_b = true;
            setRelayParalelB(false);
            enterState(OS_FAIL_ALARM, "B mati saat running");
        }
    } else {
        flow_b_off_since = 0;
    }
    if (toren_lt5_valid && toren_lt5_level >= TOREN_LT5_HIGH_THRESHOLD) {
        setRelayParalelB(false);
        setRelaySeri(false);
        enterState(OS_NORMAL, "Toren penuh - B mati");
        active_pump = "NONE";
    }
    break;

        case OS_FORCE_OFF:
            // [v22.2] Radar macet ON: relay seri DIBUKA (jalur radar putus, pompa mati).
            // Penyebab lain (toren penuh saat override): relay seri tertutup, radar tersambung.
            if (relay_seri_open != force_off_cut_radar) setRelaySeri(force_off_cut_radar);
            if (relay_paralel_a_closed) setRelayParalelA(false);
            if (relay_paralel_b_closed) setRelayParalelB(false);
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
//  FLOW & TOREN
// ============================================================
void readFlowsAndToren() {
    toren_full = (digitalRead(TOREN) == LOW);
    flow_a = (digitalRead(FLOW_A) == LOW);
    flow_b = (digitalRead(FLOW_B) == LOW);
    flow_c = (digitalRead(FLOW_C) == LOW);
}

// ============================================================
//  FLOW ERROR HANDLERS (existing)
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
//  PUMP CONTROL (AUTO mode existing)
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

    if (!error_flow_c) {
        if (validSensor) {
            if (gl_cm <= GL_LOW_THRESHOLD && !pump_sub) setPump(PUMP_SUB, true);
            else if (gl_cm >= GL_HIGH_THRESHOLD && pump_sub) setPump(PUMP_SUB, false);
        }
    } else if (pump_sub) setPump(PUMP_SUB, false);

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
            if (!toren_full && gl_cm > GL_SAFE_THRESHOLD && !primaryPumpOn) setPump(PRIMARY_PIN, true);
            else if ((toren_full || gl_cm <= GL_SAFE_THRESHOLD) && primaryPumpOn) setPump(PRIMARY_PIN, false);
        }
    }

    if (secondaryState != TEST) {
        if (secondaryError) {
            if (secondaryPumpOn) setPump(SECONDARY_PIN, false);
        } else if (validSensor) {
            if (primaryPermFail && !toren_full && gl_cm > GL_SAFE_THRESHOLD && !secondaryPumpOn) {
                setPump(SECONDARY_PIN, true);
            } else if ((toren_full || gl_cm <= GL_SAFE_THRESHOLD || !primaryPermFail) && secondaryPumpOn) {
                setPump(SECONDARY_PIN, false);
            }
        }
    }
}

void setPump(int pin, bool state) {
    digitalWrite(pin, state ? RELAY_ON : RELAY_OFF);
    if (pin == PUMP_SUB) pump_sub = state;
    else if (pin == PUMP_TRA) pump_tra = state;
    else if (pin == PUMP_TRB) pump_trb = state;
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
    oled.drawStr(15, 30, "RESETTING...");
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
            oled_page = (oled_page + 1) % 3;   // v22.0: 3 halaman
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
        Serial2.println(current_mode == AUTO ? "MODE_AUTO" : "MODE_MAN");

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

    if (error_flow_a) { error_active = true; error_messages += "FLOW_A ERR "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "FLOW_A ERR"; }
    if (error_flow_b) { error_active = true; error_messages += "FLOW_B ERR "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "FLOW_B ERR"; }
    if (error_flow_c) { error_active = true; error_messages += "FLOW_C ERR "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "FLOW_C ERR"; }
    if (perm_a) { error_active = true; error_messages += "TRANSFER_A PERMANENT FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "TRANSFER_A PERMANENT FAIL"; }
    if (perm_b) { error_active = true; error_messages += "TRANSFER_B PERMANENT FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "TRANSFER_B PERMANENT FAIL"; }
    if (both_fail) { error_active = true; error_messages += "BOTH SENSOR FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "BOTH SENSOR FAIL"; }

    // [v22.1] Error dari state machine failover (disusun ulang tiap siklus)
    if (flag_pump_collision)    { error_active = true; error_messages += "PUMP_COLLISION ";        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "PUMP_COLLISION"; }
    if (flag_radar_stuck_off)   { error_active = true; error_messages += "RADAR_STUCK_OFF ";       if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "RADAR_STUCK_OFF"; }
    if (flag_radar_stuck_on)    { error_active = true; error_messages += "RADAR_STUCK_ON ";        if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "RADAR_STUCK_ON"; }
    if (flag_pump_a_perm_fail)  { error_active = true; error_messages += "PUMP_A_PERMANENT_FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "PUMP_A_PERMANENT_FAIL"; }
    if (flag_pump_b_perm_fail)  { error_active = true; error_messages += "PUMP_B_PERMANENT_FAIL "; if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "PUMP_B_PERMANENT_FAIL"; }
    if (flag_both_pumps_fail)   { error_active = true; error_messages += "BOTH_PUMPS_FAIL ";       if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "BOTH_PUMPS_FAIL"; }
    if (flow_switch_a_suspect)  { error_active = true; error_messages += "FLOW_SWITCH_A_SUSPECT ";  if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "FLOW_SWITCH_A_SUSPECT"; }
    if (flow_switch_b_suspect)  { error_active = true; error_messages += "FLOW_SWITCH_B_SUSPECT ";  if (errorCount < MAX_ERROR_ITEMS) errorList[errorCount++] = "FLOW_SWITCH_B_SUSPECT"; }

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
        drawErrorFullscreen(errorCount > 0 ? errorList[errorRotateIndex].c_str() : error_messages.c_str());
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
    oled.drawStr(0, 10, "GROUNDTANK (page-1)");
    char hb = heartbeatChars[heartbeatIdx % 4]; heartbeatIdx++;
    oled.drawStr(118, 10, String(hb).c_str());

    oled.drawStr(0, 22, "GL:");
    oled.setCursor(20, 22);
    oled.print(gl_cm, 1); oled.print("cm.");

    if (current_mode == AUTO) oled.drawStr(74, 22, "AUTOMATIC");
    else {
        unsigned long elapsed = millis() - lastManualActivity;
        unsigned long remaining_ms = (MANUAL_AUTO_RETURN_MS > elapsed) ? (MANUAL_AUTO_RETURN_MS - elapsed) : 0;
        unsigned long sisa_detik = remaining_ms / 1000;
        unsigned int mm = sisa_detik / 60, ss = sisa_detik % 60;
        char bufMode[16]; sprintf(bufMode, "MAN %02u:%02u", mm, ss);
        oled.drawStr(74, 22, bufMode);
    }

    oled.drawStr(0, 34, "POMPA:");
    oled.drawStr(40, 34, "A");
    if (perm_a) { oled.drawFrame(50, 27, 8, 8); oled.drawLine(50, 27, 57, 34); oled.drawLine(57, 27, 50, 34); }
    else if (pump_tra) oled.drawBox(50, 27, 8, 8);
    else oled.drawFrame(50, 27, 8, 8);

    oled.drawStr(64, 34, "B");
    if (perm_b) { oled.drawFrame(74, 27, 8, 8); oled.drawLine(74, 27, 81, 34); oled.drawLine(81, 27, 74, 34); }
    else if (pump_trb) oled.drawBox(74, 27, 8, 8);
    else oled.drawFrame(74, 27, 8, 8);

    oled.drawStr(88, 34, "C");
    if (pump_sub) oled.drawBox(98, 27, 8, 8); else oled.drawFrame(98, 27, 8, 8);

    oled.drawStr(0, 46, "FLOW:");
    oled.drawStr(40, 46, "A");
    if (flow_a) oled.drawBox(50, 39, 8, 8); else oled.drawFrame(50, 39, 8, 8);
    oled.drawStr(64, 46, "B");
    if (flow_b) oled.drawBox(74, 39, 8, 8); else oled.drawFrame(74, 39, 8, 8);
    oled.drawStr(88, 46, "C");
    if (flow_c) oled.drawBox(98, 39, 8, 8); else oled.drawFrame(98, 39, 8, 8);

    oled.drawStr(0, 58, "TOREN LT5:");
    oled.drawStr(64, 58, toren_full ? "PENUH" : "KOSONG");
}

void drawOLEDStatus2() {
    oled.setFont(u8g2_font_6x10_tr);
    oled.drawStr(0, 10, "GROUNDTANK (page-2)");
    char hb = heartbeatChars[heartbeatIdx % 4]; heartbeatIdx++;
    oled.drawStr(118, 10, String(hb).c_str());

    oled.drawStr(0, 22, "A:");
    oled.setCursor(14, 22);
    if (perm_a) oled.print("ERROR");
    else { oled.print(flowStateName(state_a)); if (error_flow_a) oled.print("!"); }

    oled.drawStr(76, 22, "B:");
    oled.setCursor(90, 22);
    if (perm_b) oled.print("ERROR");
    else { oled.print(flowStateName(state_b)); if (error_flow_b) oled.print("!"); }

    oled.drawStr(0, 34, "C:");
    oled.setCursor(14, 34);
    oled.print(error_flow_c ? "ERROR" : (flow_c ? "NORM" : "OFF"));

    oled.drawStr(0, 46, "SA:");
    oled.drawStr(20, 46, solenoidAOpen ? "OPEN" : "CLOSE");
    oled.drawStr(64, 46, "SB:");
    oled.drawStr(84, 46, solenoidBOpen ? "OPEN" : "CLOSE");

    oled.drawStr(0, 58, error_sensor1 ? "S1:ERROR" : "S1:NORMAL");
    oled.drawStr(70, 58, error_sensor2 ? "S2:ERROR" : "S2:NORMAL");
}

void drawOLEDOverride() {
    oled.setFont(u8g2_font_6x10_tr);
    oled.drawStr(0, 10, "OVERRIDE (page-3)");
    oled.drawStr(0, 24, "State:");
    oled.setFont(u8g2_font_ncenB08_tr);
    oled.drawStr(50, 24, overrideStateName(override_state));

    oled.setFont(u8g2_font_6x10_tr);
    oled.drawStr(0, 36, "TorenLt5:");
    oled.setCursor(64, 36);
    if (toren_lt5_valid) { oled.print(toren_lt5_level, 1); oled.print("cm"); }
    else oled.print("TIMEOUT");

    oled.drawStr(0, 48, "Relay:");
    oled.drawStr(42, 48, relay_seri_open ? "S:OPEN" : "S:CLSD");
    oled.drawStr(42, 58, relay_paralel_a_closed ? "A:ON" : "A:OFF");
    oled.drawStr(88, 58, relay_paralel_b_closed ? "B:ON" : "B:OFF");
}

// ============================================================
//  RTC
// ============================================================
String getTimestamp() {
    DateTime now = rtc.now();
    char buf[20];
    snprintf(buf, sizeof(buf), "%04d-%02d-%02d %02d:%02d:%02d",
             now.year(), now.month(), now.day(), now.hour(), now.minute(), now.second());
    return String(buf);
}

// ============================================================
//  SEND JSON KE ESP32-C3
// ============================================================
void sendToESP32() {
    static char buf[1400];
    // [v22.1] avr-libc snprintf TIDAK mendukung %f (tercetak '?', JSON rusak).
    // Float diubah ke string dulu lewat dtostrf, lalu dicetak dengan %s.
char tlBuf[12];
char tllowBuf[12];
char tlhighBuf[12];
dtostrf(toren_lt5_level, 1, 1, tlBuf);
dtostrf(TOREN_LT5_LOW_THRESHOLD, 1, 1, tllowBuf);
dtostrf(TOREN_LT5_HIGH_THRESHOLD, 1, 1, tlhighBuf);

    int len = snprintf(buf, sizeof(buf),
        "{\"node_id\":\"MEGA_1\",\"location\":\"GROUND_TANK\","
        "\"timestamp\":\"%s\",\"gl\":%ld,"
        "\"sensor_active\":%d,\"error_sensor1\":%d,\"error_sensor2\":%d,"
        "\"flow_a\":%d,\"flow_b\":%d,\"flow_c\":%d,"
        "\"toren_kosong\":%d,"
        "\"pump_sub\":%d,\"pump_tr_a\":%d,\"pump_tr_b\":%d,"
        "\"error_flow_a\":%d,\"error_flow_b\":%d,\"error_flow_c\":%d,"
        "\"state_a\":\"%s\",\"state_b\":\"%s\","
        "\"retry_a\":%d,\"retry_b\":%d,"
        "\"perm_a\":%d,\"perm_b\":%d,\"both_fail\":%d,"
        "\"high_level\":%d,\"low_level\":%d,\"safe_level\":%d,"
        "\"mode\":\"%s\",\"cnt\":%lu,"
        "\"error_active\":%d,\"buzzer_enabled\":%d,"
        "\"box_temp\":%d,\"fan_on\":%d,\"fan_threshold\":%d,"
        "\"primary_pump\":\"%s\","
        "\"error_messages\":\"%s\","
        "\"toren_lt5_level\":%s,"
        "\"toren_lt5_valid\":%d,"
        "\"toren_lt5_low\":%s,"
        "\"toren_lt5_high\":%s,"
        "\"override_state\":\"%s\","
        "\"override_reason\":\"%s\","
        "\"active_pump\":\"%s\","
        "\"relay_seri_open\":%d,"
        "\"relay_paralel_a_closed\":%d,"
        "\"relay_paralel_b_closed\":%d,"
        "\"flow_switch_a_suspect\":%d,"
        "\"flow_switch_b_suspect\":%d,"
        "\"retry_max\":%d,"
        "\"fw_version\":\"%s\"}\n",
        getTimestamp().c_str(),
        (long)(gl_cm),
        sensor_active, error_sensor1 ? 1 : 0, error_sensor2 ? 1 : 0,
        flow_a ? 1 : 0, flow_b ? 1 : 0, flow_c ? 1 : 0,
        toren_full ? 0 : 1,
        pump_sub ? 1 : 0, pump_tra ? 1 : 0, pump_trb ? 1 : 0,
        error_flow_a ? 1 : 0, error_flow_b ? 1 : 0, error_flow_c ? 1 : 0,
        state_a == NORM ? "NORM" : (state_a == COOL ? "COOL" : "TEST"),
        state_b == NORM ? "NORM" : (state_b == COOL ? "COOL" : "TEST"),
        retry_a, retry_b,
        perm_a ? 1 : 0, perm_b ? 1 : 0, both_fail ? 1 : 0,
        (int)GL_HIGH_THRESHOLD, (int)GL_LOW_THRESHOLD, (int)GL_SAFE_THRESHOLD,
        current_mode == AUTO ? "AUTO" : "MANUAL",
        loop_counter,
        error_active ? 1 : 0, buzzer_enabled ? 1 : 0,
        (int)box_temp, fan_on ? 1 : 0, (int)FAN_THRESHOLD,
        primaryTransferPump == 1 ? "A" : "B",
        error_messages.c_str(),
        tlBuf,
        toren_lt5_valid ? 1 : 0,
        tllowBuf,
        tlhighBuf,
        overrideStateName(override_state),
        override_reason.c_str(),
        active_pump.c_str(),
        relay_seri_open ? 1 : 0,
        relay_paralel_a_closed ? 1 : 0,
        relay_paralel_b_closed ? 1 : 0,
        flow_switch_a_suspect ? 1 : 0,
        flow_switch_b_suspect ? 1 : 0,
        PUMP_MAX_RETRY_COUNT,
        FW_VERSION);

    // Jangan kirim JSON terpotong (akan ditolak parser ESP32)
    if (len < 0 || len >= (int)sizeof(buf)) {
        Serial.println(F("[UART] JSON terpotong, paket dilewati"));
        return;
    }
    Serial2.print(buf);
}

// ============================================================
//  PROCESS COMMAND DARI ESP32-C3
// ============================================================
void processCommand(String cmd) {
    cmd.trim();
    Serial.println("Received: " + cmd);
    // --- TAMBAHKAN BLOK INI ---
    if (cmd == "HARD_RESET" || cmd == "RESET_MCU") { 
        performSystemReset(); // Fungsi yang memicu Watchdog Timer
        return; 
    }
  
    // v22.0 - Toren Lt.5 update
    if (cmd.startsWith("TOREN_LT5:")) {
        float val = cmd.substring(10).toFloat();
        if (val >= 0 && val <= 500) {
            toren_lt5_level = val;
            toren_lt5_last_update = millis();
        }
        return;
    }

    if (cmd == "RESET_FAILOVER") { resetFailover(); return; }

    // Parameter setter
    if (cmd.startsWith("SET_RETRY:")) {
        uint8_t val = cmd.substring(10).toInt();
        if (val >= 1 && val <= 10) { PUMP_MAX_RETRY_COUNT = val; saveV22Params(); }
        return;
    }
    if (cmd.startsWith("SET_COOLDOWN:")) {
        uint32_t val = cmd.substring(13).toInt() * 1000UL;
        if (val >= 10000 && val <= 300000) { PUMP_RETRY_COOLDOWN_MS = val; saveV22Params(); }
        return;
    }
    if (cmd.startsWith("SET_TEST_DUR:")) {
        uint32_t val = cmd.substring(13).toInt() * 1000UL;
        if (val >= 5000 && val <= 60000) { PUMP_TEST_DURATION_MS = val; saveV22Params(); }
        return;
    }
    if (cmd.startsWith("SET_INTERLOCK:")) {
        uint32_t val = cmd.substring(14).toInt() * 1000UL;
        if (val >= 1000 && val <= 30000) { PUMP_INTERLOCK_DELAY_MS = val; saveV22Params(); }
        return;
    }
    if (cmd.startsWith("SET_TOREN_TIMEOUT:")) {
        uint32_t val = cmd.substring(18).toInt() * 1000UL;
        if (val >= 10000 && val <= 120000) { TOREN_LT5_TIMEOUT_MS = val; saveV22Params(); }
        return;
    }
if (cmd.startsWith("SET_TOREN_LOW:")) {
    float val = cmd.substring(14).toFloat();
    if (val > 0 && val < TOREN_LT5_HIGH_THRESHOLD) {
        TOREN_LT5_LOW_THRESHOLD = val; saveV22Params();
        Serial.println(F("[CFG] TOREN_LOW OK"));
    } else {
        Serial.println(F("[CFG] TOREN_LOW DITOLAK (harus < HIGH)"));
    }
    return;
}

    if (cmd.startsWith("SET_TOREN_HIGH:")) {
        float val = cmd.substring(15).toFloat();
        if (val > TOREN_LT5_LOW_THRESHOLD && val < 500) { TOREN_LT5_HIGH_THRESHOLD = val; saveV22Params(); }
         Serial.println(F("[CFG] TOREN_HIGH OK"));
    } else {
        Serial.println(F("[CFG] TOREN_HIGH DITOLAK (harus > LOW)"));
        return;
    }
    if (cmd.startsWith("SET_RADAR_TRIGGER:")) {
        uint32_t val = cmd.substring(18).toInt() * 60000UL;
        if (val >= 60000 && val <= 3600000) { RADAR_STUCK_OFF_TRIGGER_MS = val; saveV22Params(); }
        return;
    }

    // Existing commands
    if (cmd == "MODE_AUTO") { current_mode = AUTO; Serial2.println("MODE_AUTO"); if (oled_on) updateOLED(); }
    else if (cmd == "MODE_MAN") {
        current_mode = MANUAL;
        lastManualActivity = millis();
        cancelAutoFlowLogic();
        if (oled_on) updateOLED();
    }
    else if (cmd == "PUMP_SUB_ON" && current_mode == MANUAL) { setPump(PUMP_SUB, true); lastManualActivity = millis(); }
    else if (cmd == "PUMP_SUB_OFF" && current_mode == MANUAL) { setPump(PUMP_SUB, false); lastManualActivity = millis(); }
    else if (cmd == "PUMP_TRA_ON" && current_mode == MANUAL) {
        if (isPumpInterlockSafe(true)) { setPump(PUMP_TRA, true); lastManualActivity = millis(); }
        else Serial.println(F("PUMP_TRA_ON ditolak - interlock"));
    }
    else if (cmd == "PUMP_TRA_OFF" && current_mode == MANUAL) { setPump(PUMP_TRA, false); lastManualActivity = millis(); }
    else if (cmd == "PUMP_TRB_ON" && current_mode == MANUAL) {
        if (isPumpInterlockSafe(false)) { setPump(PUMP_TRB, true); lastManualActivity = millis(); }
        else Serial.println(F("PUMP_TRB_ON ditolak - interlock"));
    }
    else if (cmd == "PUMP_TRB_OFF" && current_mode == MANUAL) { setPump(PUMP_TRB, false); lastManualActivity = millis(); }
    else if (cmd == "RESET_ERROR") {
        error_flow_a = false; error_flow_b = false; error_flow_c = false;
        state_a = NORM; state_b = NORM;
        retry_a = 0; retry_b = 0;
        perm_a = false; perm_b = false; both_fail = false;
        error_active = false; alarm_acknowledged = false; error_messages = "";
        digitalWrite(BUZZER, LOW);
        digitalWrite(LED_ERROR, LED_OFF);
        digitalWrite(LED_ALARM, LED_OFF);
    }
    else if (cmd == "BUZZER_ON") { buzzer_enabled = true; saveBuzzerSetting(); }
    else if (cmd == "BUZZER_OFF") { buzzer_enabled = false; digitalWrite(BUZZER, LOW); saveBuzzerSetting(); }
    else if (cmd.startsWith("SETHIGH:")) {
        float val = cmd.substring(8).toFloat();
        if (val > GL_LOW_THRESHOLD && val <= TANK_HEIGHT_CM) { GL_HIGH_THRESHOLD = val; saveThresholds(); }
    }
    else if (cmd.startsWith("SETLOW:")) {
        float val = cmd.substring(7).toFloat();
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_LOW_THRESHOLD = val; saveThresholds(); }
    }
    else if (cmd.startsWith("SETSAFE:")) {
        float val = cmd.substring(8).toFloat();
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_SAFE_THRESHOLD = val; saveThresholds(); }
    }
    else if (cmd.startsWith("SETFAN:")) {
        float val = cmd.substring(7).toFloat();
        if (val >= 0 && val <= 100) { FAN_THRESHOLD = val; saveThresholds(); }
    }
    else if (cmd == "PRIMARY_A") { primaryTransferPump = 1; savePrimaryPump(); }
    else if (cmd == "PRIMARY_B") { primaryTransferPump = 2; savePrimaryPump(); }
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
    Serial.println(F("MEGA #1 v22.3 - GROUND TANK + FAILOVER"));
    Serial.println(F("========================================"));
    Serial.println(F("  SET LOW <cm>           - Pump SUB ON"));
    Serial.println(F("  SET HIGH <cm>          - Pump SUB OFF"));
    Serial.println(F("  SET SAFE <cm>          - min. Transfer"));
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

void processSerialCommand(String cmd) {
    cmd.trim();
    String up = cmd; up.toUpperCase();

    if (up == "SHOW") {
        Serial.println(F("========================================"));
        Serial.print(F("GL LOW: ")); Serial.print(GL_LOW_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL HIGH: ")); Serial.print(GL_HIGH_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL SAFE: ")); Serial.print(GL_SAFE_THRESHOLD); Serial.println(F(" cm"));
        Serial.print(F("GL now: ")); Serial.print(gl_cm); Serial.println(F(" cm"));
        Serial.print(F("Toren Lt5: ")); Serial.print(toren_lt5_level); Serial.print(F(" cm, valid=")); Serial.println(toren_lt5_valid);
        Serial.print(F("Override: ")); Serial.println(overrideStateName(override_state));
        Serial.print(F("Active pump: ")); Serial.println(active_pump);
        Serial.print(F("Relay Seri: ")); Serial.println(relay_seri_open ? "OPEN" : "CLOSED");
        Serial.print(F("Relay A: ")); Serial.println(relay_paralel_a_closed ? "ON" : "OFF");
        Serial.print(F("Relay B: ")); Serial.println(relay_paralel_b_closed ? "ON" : "OFF");
        Serial.println(F("========================================"));
        return;
    }
    if (up == "HELP") { printThresholdHelp(); return; }
    if (up == "RESET_FAILOVER") { resetFailover(); return; }

    if (up.startsWith("SET LOW ")) {
        float val = cmd.substring(8).toFloat();
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_LOW_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (up.startsWith("SET HIGH ")) {
        float val = cmd.substring(9).toFloat();
        if (val > GL_LOW_THRESHOLD && val <= TANK_HEIGHT_CM) { GL_HIGH_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (up.startsWith("SET SAFE ")) {
        float val = cmd.substring(9).toFloat();
        if (val >= 0 && val < GL_HIGH_THRESHOLD) { GL_SAFE_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (up.startsWith("SET FAN ")) {
        float val = cmd.substring(8).toFloat();
        if (val >= 0 && val <= 100) { FAN_THRESHOLD = val; saveThresholds(); }
        return;
    }
    if (up.startsWith("SET TORENLOW ")) {
        float val = cmd.substring(13).toFloat();
        if (val > 0 && val < TOREN_LT5_HIGH_THRESHOLD) { TOREN_LT5_LOW_THRESHOLD = val; saveV22Params(); }
        return;
    }
    if (up.startsWith("SET TORENHIGH ")) {
        float val = cmd.substring(14).toFloat();
        if (val > TOREN_LT5_LOW_THRESHOLD && val < 500) { TOREN_LT5_HIGH_THRESHOLD = val; saveV22Params(); }
        return;
    }
    if (up.startsWith("SET RETRY ")) {
        uint8_t val = cmd.substring(10).toInt();
        if (val >= 1 && val <= 10) { PUMP_MAX_RETRY_COUNT = val; saveV22Params(); }
        return;
    }
    if (up.startsWith("SET COOLDOWN ")) {
        uint32_t val = cmd.substring(13).toInt() * 1000UL;
        if (val >= 10000 && val <= 300000) { PUMP_RETRY_COOLDOWN_MS = val; saveV22Params(); }
        return;
    }
    if (up.startsWith("SET TESTDUR ")) {
        uint32_t val = cmd.substring(12).toInt() * 1000UL;
        if (val >= 5000 && val <= 60000) { PUMP_TEST_DURATION_MS = val; saveV22Params(); }
        return;
    }
    if (up.startsWith("SET INTERLOCK ")) {
        uint32_t val = cmd.substring(14).toInt() * 1000UL;
        if (val >= 1000 && val <= 30000) { PUMP_INTERLOCK_DELAY_MS = val; saveV22Params(); }
        return;
    }

    if (up == "TIME") { Serial.println(getTimestamp()); return; }
    if (up == "SETTIME NOW") { rtc.adjust(DateTime(F(__DATE__), F(__TIME__))); return; }
    if (up.startsWith("SETTIME ")) {
        String param = cmd.substring(8); param.trim();
        if (param.length() < 19) return;
        int yr  = param.substring(0, 4).toInt();
        int mon = param.substring(5, 7).toInt();
        int day = param.substring(8, 10).toInt();
        int hh  = param.substring(11, 13).toInt();
        int mm  = param.substring(14, 16).toInt();
        int ss  = param.substring(17, 19).toInt();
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
        Serial2.println("MODE_AUTO");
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
        Serial.print(F("Relay: S=")); Serial.print(relay_seri_open);
        Serial.print(F(" A=")); Serial.print(relay_paralel_a_closed);
        Serial.print(F(" B=")); Serial.println(relay_paralel_b_closed);
        Serial.println(F("========================================\n"));
    #endif
}

// ============================================================
//  END OF PROGRAM - v22.0
// ============================================================