// SimIDE host shim (P134): U8g2 / U8x8 OLED & LCD drivers. Drawing calls are recorded; every sendBuffer() /
// nextPage() end emits {"ev":"display","lines":[…]} with the text drawn (top to bottom) so SimIDE can show it on the
// Canvas display part. Constructor class names (U8G2_SH1106_…_HW_I2C etc.) and u8g2_font_* names are declared by the
// header the bridge generates for each sketch (simide_gen.h).
#pragma once
#include "Arduino.h"
#include "simide_host.h"
#include <vector>
#include <map>
#define U8X8_PIN_NONE 255
struct u8g2_cb_t { int r; };
inline const u8g2_cb_t U8G2_R0_v{0}, U8G2_R1_v{1}, U8G2_R2_v{2}, U8G2_R3_v{3}, U8G2_MIRROR_v{4};
#define U8G2_R0 (&U8G2_R0_v)
#define U8G2_R1 (&U8G2_R1_v)
#define U8G2_R2 (&U8G2_R2_v)
#define U8G2_R3 (&U8G2_R3_v)
#define U8G2_MIRROR (&U8G2_MIRROR_v)
class U8G2 : public Print {
 public:
  U8G2() {}
  template <typename... A> U8G2(A...) {}
  bool begin() { return true; }
  bool begin(uint8_t, uint8_t = 0, uint8_t = 0, uint8_t = 0, uint8_t = 0, uint8_t = 0) { return true; }
  void initDisplay() {}
  void setBusClock(uint32_t) {}
  void setI2CAddress(uint8_t) {}
  void setPowerSave(uint8_t on) { if (powerSave != on) { powerSave = on; flush(); } }
  void setContrast(uint8_t) {}
  void setFlipMode(uint8_t) {}
  void setFont(const uint8_t* f) { fontH = (f && f[0]) ? f[0] : 8; }
  void setFontMode(uint8_t) {}
  void setFontPosTop() {}
  void setFontPosBaseline() {}
  void setFontPosCenter() {}
  void setFontDirection(uint8_t) {}
  void setDrawColor(uint8_t) {}
  void setBitmapMode(uint8_t) {}
  void clearBuffer() { items.clear(); }
  void clearDisplay() { items.clear(); flush(); }
  void clear() { clearDisplay(); }
  void sendBuffer() { flush(); }
  void firstPage() { items.clear(); }
  uint8_t nextPage() { flush(); return 0; }
  void setCursor(int x, int y) { cx = x; cy = y; }
  int getCursorX() { return cx; }
  int getCursorY() { return cy; }
  int drawStr(int x, int y, const char* s) { add(x, y, s); return getStrWidth(s); }
  int drawUTF8(int x, int y, const char* s) { return drawStr(x, y, s); }
  int getStrWidth(const char* s) { return s ? (int)strlen(s) * 6 : 0; }
  int getUTF8Width(const char* s) { return getStrWidth(s); }
  int getMaxCharHeight() { return 10; }
  int getAscent() { return 8; }
  int getDescent() { return -2; }
  int getDisplayWidth() { return 128; }
  int getDisplayHeight() { return 64; }
  int getWidth() { return 128; }
  int getHeight() { return 64; }
  void drawBox(int, int, int, int) {}
  void drawFrame(int, int, int, int) {}
  void drawRBox(int, int, int, int, int) {}
  void drawRFrame(int, int, int, int, int) {}
  void drawLine(int, int, int, int) {}
  void drawHLine(int, int, int) {}
  void drawVLine(int, int, int) {}
  void drawPixel(int, int) {}
  void drawCircle(int, int, int, uint8_t = 0xFF) {}
  void drawDisc(int, int, int, uint8_t = 0xFF) {}
  void drawTriangle(int, int, int, int, int, int) {}
  void drawXBM(int, int, int, int, const uint8_t*) {}
  void drawXBMP(int, int, int, int, const uint8_t*) {}
  void drawGlyph(int, int, uint16_t) {}
  void home() { cx = cy = 0; }
  size_t write(uint8_t c) override {
    if (c == '\n') { cy += 10; cx = 0; return 1; }
    char s[2] = {(char)c, 0}; add(cx, cy, s, true); cx += 6; return 1;
  }
  using Print::write;
 private:
  struct Item { int x, y; std::string s; };
  std::vector<Item> items;
  int cx = 0, cy = 0, fontH = 8;
  uint8_t powerSave = 0;
  std::string lastSent;
  void add(int x, int y, const char* s, bool append = false) {
    if (!s) return;
    if (append && !items.empty() && items.back().y == y && items.back().x + (int)items.back().s.size() * 6 == x) { items.back().s += s; return; }
    items.push_back({x, y, s});
  }
  void flush() {
    std::map<int, std::vector<Item>> rows;  // group by baseline (±3 px) and sort left to right
    for (auto& it : items) { int key = it.y; for (auto& r : rows) if (abs(r.first - it.y) <= 3) { key = r.first; break; } rows[key].push_back(it); }
    std::string j = "{\"ev\":\"display\",\"power\":" + std::to_string(powerSave ? 0 : 1) + ",\"lines\":[";
    bool first = true;
    for (auto& r : rows) {
      auto v = r.second; std::sort(v.begin(), v.end(), [](const Item& a, const Item& b) { return a.x < b.x; });
      std::string line; int endX = -1000;
      for (auto& it : v) { if (!line.empty() && it.x > endX + 3) line += " "; line += it.s; endX = it.x + (int)it.s.size() * 6; }
      j += (first ? "" : ",") + simide_json_str(line); first = false;
    }
    j += "]}";
    if (j != lastSent) { lastSent = j; simide_emit(j); }
  }
};
typedef U8G2 U8X8;
