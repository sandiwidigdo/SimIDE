#include <Wire.h>
#include <RTClib.h>
#include <EEPROM.h>
RTC_DS3231 rtc;
void setup() {
  Serial.begin(115200); Serial2.begin(19200);
  pinMode(26, OUTPUT); pinMode(13, OUTPUT); pinMode(A0, INPUT_PULLUP); pinMode(22, OUTPUT); pinMode(23, INPUT);
  EEPROM.put(10, (long)123456L); long v = 0; EEPROM.get(10, v);
  Serial.print("eeprom="); Serial.println(v);
  Serial.println(rtc.begin() ? "rtc=ok" : "rtc=missing");
  DateTime n = rtc.now(); Serial.print("year="); Serial.println(n.year());
  digitalWrite(22, LOW); delayMicroseconds(2); digitalWrite(22, HIGH); delayMicroseconds(10); digitalWrite(22, LOW);
  unsigned long d = pulseIn(23, HIGH, 30000); Serial.print("cm="); Serial.println(d / 58);
}
unsigned long t = 0; int k = 0;
void loop() {
  if (millis() - t >= 250) { t = millis(); k++; digitalWrite(13, k & 1); digitalWrite(26, digitalRead(A0) ? HIGH : LOW); Serial.print("ms="); Serial.println(millis()); Serial2.println("HELLO"); }
  if (Serial2.available()) { String s = Serial2.readStringUntil('\n'); Serial.print("rx2="); Serial.println(s); }
}
