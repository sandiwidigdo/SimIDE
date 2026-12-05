# Dokumentasi Komponen Wokwi, Pengabelan & Simulasi HIL — SimIDE

> **Aturan Pemeliharaan Dokumen:** Perbarui dokumen ini setiap kali menambah komponen baru ke `WOKWI_NATIVE_PIN_INFO`, mengubah logika routing kabel (`renderSchematicWires`), atau menambah evaluasi periferal di `evaluateCanvasHardwarePeripherals`.

---

## 1. Mesin Komponen `@wokwi/elements` (100% Offline)

SimIDE merender komponen elektronik menggunakan bundel lokal `@wokwi/elements` (di `src/03_canvas_svg_and_wiring.js`) dilengkapi *fallback* SVG *offline* yang presisi apabila *custom element* belum terdefinisi.

- **Katalog Pin (`WOKWI_NATIVE_PIN_INFO`)**: Berisi **54 definisi komponen** (MCU, display OLED/LCD/TFT/LED Matrix/7-Segment, sensor DHT22/HC-SR04/MPU6050/PIR/Gas/HX711/NTC/Flame/Photoresistor, aktuator Servo/Stepper/Buzzer/Relay, input Keypad/Encoder/Joystick/Switch/Potentiometer, serta IC logika & SD Card).
- **Dimensi Alami (`WOKWI_DIRECT_NATURAL_SIZES`)**: Berisi **70 entri** ukuran natural (`w × h`) agar skala visual komponen di kanvas cocok 1:1 dengan koordinat `pinInfo`.
- **Mode Penempatan Pin (Menu Three Dots `⋮`)**:
  - **Actual Part Pin (`pinPlacementMode = "actual"`)**: Pin menempel langsung pada titik kaki/lubang fisik komponen (`isExactXY: true` via `getWokwiDirectEffectiveLayout`).
  - **Bounding Box (`pinPlacementMode = "bbox"`)**: Pin ditempatkan di tepi kotak pembatas (*bounding box*) untuk tampilan skematik klasik.

---

## 2. Interaksi Kanvas, Z-Index & Prioritas Klik Kabel vs. Part

Agar komponen dan kabel tidak saling menghalangi saat diklik atau digeser:

1. **Susunan Layer (`src/01_offline_tailwind.css` & `simide_studio_modular.html`)**:
   - `.schem-part` (`part-visual-body`): `z-index: 10`
   - `#schematicSvgLayer` (kabel): `z-index: 25`, `pointer-events: none !important`
   - Terminal Pin (`[data-pin-key]`): `z-index: 30`–`40`
2. **Hit-Testing Kabel Khusus Garis (`pointer-events: stroke`)**:
   - `.wire-group` memakai `pointer-events: none !important`.
   - `.wire-hit` (`stroke-width: 14`) dan `.wire-path` memakai `fill: none !important; pointer-events: stroke !important;` sehingga poligon transparan di dalam belokan kabel (seperti belokan U di sekitar ESP32-C3) **tidak** menangkap klik mouse.
3. **Delegasi Prioritas Part (`findPartOrPinUnderClientPoint`)**:
   - Ketika klik atau *mousedown* terjadi tepat di titik ujung kabel yang menyentuh pin/bodi part, `renderSchematicWires` memeriksa koordinat kursor secara berurutan:
     1. Terminal Pin (`[data-pin-key]`) → memulai/menyelesaikan *routing* kabel.
     2. Tombol Interaktif di dalam Part (`.schem-part button`) → memicu aksi tombol panel/OLED/Sub-Assembly.
     3. Kotak Komponen (`.schem-part`) → memulai *drag* komponen atau membuka *popover* inspektor komponen.
     4. Jika tidak berada di atas part/pin mana pun → membuka *Wire Popover* (Cut/Delete/Warna) atau menggeser segmen kabel.

---

## 3. Mesin Routing Kabel (`Auto-Arrange`, *Jump Bridges* & *T-Junction*)

- **Perhitungan Jalur (`computeAllArrangedWirePolylines`)**: Menghasilkan jalur ortogonal dengan jarak antar kabel (`wireSpacing`, default `12 px`) dan jarak aman dari bodi part (`partClearance`, default `26 px`) yang dapat diatur melalui *Arrange Settings Popover*.
- **Jump Bridges (`⌒`)**: `buildSvgPathFromPolylineWithJumpBridges` otomatis menggambar lengkungan lompatan beradius `jumpRadius` (`5.5 px`) setiap kali segmen horizontal bersilangan dengan segmen vertikal dari *net* listrik yang berbeda.
- **T-Junction (`●`)**: Mendeteksi sambungan kabel pada *net* yang sama dan menggambar titik simpul (*junction dot*).
- **Wire Segment Drag**: Mengklik kabel memunculkan *handle* ungu di tengah tiap segmen horizontal/vertikal untuk digeser manual (`customRoute = true`).

---

## 4. Mesin Simulasi Periferal HIL (`src/04_json_sync_and_firmware_sim.js`)

Seluruh komponen kanvas terhubung dengan mesin simulasi melalui tiga fungsi inti:

1. **`checkPartPowerContinuity(part, schem)`**: Melakukan penelusuran graf *netlist* (`buildSchematicNetGraph`) untuk memverifikasi apakah pin daya (`VCC`/`5V`/`3V3` dan `GND`) komponen terhubung ke rel daya aktif.
2. **`findConnectedMcuPinsForPart(part, schem)`**: Menemukan pin MCU (`mcu1` atau `esp_bridge`) yang terhubung ke pin sinyal komponen tertentu.
3. **`evaluateCanvasHardwarePeripherals()` & `syncLiveWokwiElementProps()`**:
   - Memperbarui properti live pada elemen Wokwi (`wokwi-led`, `wokwi-rgb-led`, `wokwi-neopixel`, `wokwi-led-bar-graph`, `wokwi-7segment`, `wokwi-lcd1602`, `wokwi-lcd2004`, `wokwi-servo`, `wokwi-stepper-motor`, `wokwi-buzzer`, dll.) sesuai status GPIO/PWM/I2C/SPI dari firmware atau `avr8js`.
   - Menangani interaksi klik langsung pada kanvas & *inspector popover* (`openComponentPopover`) untuk sensor dan input (trim level air `HC-SR04`/`AJ-SR04M`, suhu & kelembapan `DHT22`, sudut potensiometer, tombol *pushbutton*, *slide-switch*, *DIP-switch*, *rotary encoder KY-040*, dan *membrane keypad*).

---

## 5. `SimIdePinManager` & Plugin `PartSimulationRegistry`

- **`window.pinManager` (`SimIdePinManager`)**: Menyediakan *facade* terpadu untuk seluruh status pin (`digital`, `analogMv`, `adc10`, `adc12`, `pwmDuty`, `pwmRaw`, `mode`, `pullup`, `signalId`, `rmtPixels`) dengan *listener* berbasis *event* (`onPinChange`, `onPwmChange`, `onAnalogChange`, `onRmtFrame`) serta pembaruan port 8-bit AVR (`updatePort`).
- **`window.PartSimulationRegistry`**: Memisahkan perilaku komponen Wokwi ke dalam *handler* modular (`onPinStateChange`, `onPwmChange`, `onRmtFrame`, `driveInput`, `driveAdc`) untuk `wokwi-led`, `wokwi-servo`, `wokwi-neopixel`, `wokwi-buzzer`, `wokwi-pushbutton`, dan `wokwi-potentiometer`.

---

## 7. Standar Penambahan Komponen Baru via `PartSimulationRegistry`

Sejak migrasi penuh `evaluateCanvasHardwarePeripherals()` ke `window.PartSimulationRegistry`, penambahan komponen baru di SimIDE tidak lagi menggunakan percabangan `if/else` di fungsi utama, melainkan cukup memanggil `PartSimulationRegistry.register(types, handler)`:

```javascript
window.PartSimulationRegistry.register(['wokwi-my-custom-sensor'], {
  category: 'input', // 'input' | 'output' | 'io'
  requiresPower: true,
  evaluateInput(part, ctx) {
    const val = Number(part.attrs.value || 0);
    ctx.driveAnalogNet(part.id, ['OUT', 'AO'], val);
    ctx.driveNet(part.id, ['DO', 'OUT'], val > 50 ? 1 : 0);
  },
  onUnpowered(part, ctx) {
    part.attrs._active = false;
  },
  attachEvents(part, el, reg) {
    el.addEventListener('input', (ev) => {
      part.attrs.value = String(ev.target.value || 0);
    });
  }
});
```

### Kontrak Objek `ctx` pada `evaluateInput` / `evaluateOutput`:
- `ctx.readNet(partId, pinCandidates)`: Membaca nilai logika digital (`0` atau `1`) dari pin komponen yang terhubung ke jaring (`netValues`).
- `ctx.readAnalogNet(partId, pinCandidates)`: Membaca nilai analog (`0..1023` atau satuan sensor) dari jaring (`analogNetValues`).
- `ctx.driveNet(partId, pinCandidates, level)`: Mendorong nilai logika (`0` atau `1`) dari pin output sensor/sakelar ke jaring dan memperbarui register pin MCU yang terhubung.
- `ctx.driveAnalogNet(partId, pinCandidates, analogVal)`: Mendorong nilai analog ke jaring dan pin ADC MCU (`A0..A15` / GPIO ADC ESP32).
- `ctx.isPartPowered(part, tag)`: Memvalidasi ketersediaan suplai daya (`VCC`/`5V`/`3V3` dan `GND`) pada komponen.
- `ctx.recordTelemetry(key, entry)`: Mencatat status real-time komponen ke `window._lastCanvasPeripheralState` untuk inspeksi UI dan pengujian otomatis.

---

## 8. Modul Perangkat Keras Aktual Vektor Lossless 1:1 (`Pure-SVG Direct Mode`)

Empat modul antarmuka daya, sinyal, komunikasi, dan aktuasi industri pada SimIDE telah digambar ulang (*vector redraw*) secara presisi 1:1 menggunakan SVG murni (`shape-rendering="geometricPrecision"`) agar tetap tajam (*lossless*) pada tingkat perbesaran (*zoom*) berapa pun dan memetakan titik pin langsung di atas *solder pad* / lubang PCB fisik:

| Modul Komponen | Tag Internal (`WOKWI_DIRECT`) | Dimensi Natural (`px`) | Koordinat Pin Aktual (`x, y` pada PCB) & Alias | Detail Komponen Fisik pada Vektor SVG |
| :--- | :--- | :--- | :--- | :--- |
| **LM2596 DC-DC Adjustable Buck Power Supply Module** (`buck_5v` / `part-dcdc-stepdown`) | `simide-lm2596-buck` | `210 × 102` | `VIN_PLUS` / `IN+` `(11, 11)`, `VIN_GND` / `IN-` `(11, 91)`, `VOUT_5V` / `OUT+` `(199, 11)`, `VOUT_GND` / `OUT-` `(199, 91)` | Kapasitor elko SMD `100 50V RVT` (kiri) & `220 35V RVT` (kanan), IC regulator TO-263-5 `JM34RP / LM2596S -ADJ P+`, dioda Schottky `SS34`, trimpot biru multi-turn `W103` dengan sekrup kuningan, induktor ferit `470`, dan LED indikator `OUT+`. |
| **4-Channel I2C-Safe Bi-Directional Logic Level Converter** (`level_shifter` / `part-logic-level-shifter`) | `simide-logic-level-shifter-4ch` | `180 × 144` | **Atas (`y=12`)**: `HV_TX`/`HV1` `(18, 12)`, `HV_RX`/`HV2` `(47, 12)`, `HV_5V`/`HV` `(76, 12)`, `GND` `(104, 12)`, `HV3` `(133, 12)`, `HV4` `(162, 12)`<br>**Bawah (`y=132`)**: `LV_DI`/`LV1` `(18, 132)`, `LV_RO`/`LV2` `(47, 132)`, `LV_3V3`/`LV` `(76, 132)`, `GND_LV` `(104, 132)`, `LV3` `(133, 132)`, `LV4` `(162, 132)` | PCB biru-teal dengan jalur tembaga terlihat, 12 *through-hole* berlapis timah, 4× MOSFET SOT-23 `J1` (BSS138), *via* tengah, dan 8× resistor SMD 0805 `103` (10 kΩ) dengan orientasi teks identik modul asli. |
| **UART TTL to RS485 Two-Way Converter** (`rs485_mod` / `part-rs485-transceiver`) | `simide-ttl-to-rs485` | `236 × 88` | **Kiri TTL (`x=6`)**: `VCC` `(6, 21)`, `DI_IN`/`TXD` `(6, 36)`, `RO_OUT`/`RXD` `(6, 51)`, `GND_TTL` `(6, 66)`<br>**Kanan RS485 (`x=228`)**: `BUS_A`/`A+` `(228, 19)`, `BUS_B`/`B-` `(228, 46)`, `GND`/`接地` `(228, 73)` | 4 *castellated pad* TTL di kiri, IC inverter SOIC-14 `CD4069BM`, dioda kaca MELF `D1`, IC transceiver SOIC-8 `MAX485 ECA +2306`, LED `TXD`/`RXD`, 2× komponen proteksi `010 / S`, 2× dioda TVS, dan 3 terminal *castellated* besar `A+`, `B-`, `接地` di kanan. |
| **8-Channel 5V Relay Module with Optocoupler** (`relay_pumps` / `simide-relay-module`) | `simide-relay-module` (`1–16 Ch`, default `8 Ch`) | `604 × 236` (8-Ch) | **Atas (`inset=26px` tepat di sekrup)**: `NO1, COM1, NC1` .. `NO8, COM8, NC8`<br>**Bawah (`inset=22px` tepat di pin header)**: `GND`, `TRA`/`In1`, `TRB`/`In2`, `SUB`/`In3`, `SERI`/`In4`, `PARA`/`In5`, `PARB`/`In6`, `FAN`/`In7`, `IN8`/`In8`, `VCC` | PCB cyan-biru dengan teks vertikal `8 relay module`, simbol kontak `NC/COM/NO` di atas 8 blok terminal sekrup biru, 8× relay biru muda `SONGLE SRD-05VDC-SL-C` (teks vertikal `10A 250VAC`, logo `CQC`, `△`, `cRUus`), transistor SOT-23 `J3Y` (`Q1..Q8`), dioda kaca MELF (`D1..D8`), resistor SMD (`R5..R16`, `R1..R12`), LED indikator (`DS1..DS8`), optocoupler 4-pin vertikal `PC 817C F081`, header 10-pin `Gnd In1..In8 Vcc`, dan jumper kuning `Gnd Vcc JD-Vcc`. |
| **AJ-SR04M Waterproof Ultrasonic Sensor Module** (`us1`, `us2` / `simide-aj-sr04m`) | `simide-aj-sr04m` | `205 × 132` | **Bawah (`J1` 4-Pin Right-Angle Header)**: `VCC`/`5V` `(56, 127)`, `TRIG`/`RX` `(68, 127)`, `ECHO`/`TX` `(80, 127)`, `GND` `(92, 127)` | Redraw vektor 1:1 dari foto fisik *Top View* & *Bottom View*: PCB biru tua 4 lubang baut, *inductor/transformer can* persegi logam di kiri-atas dengan inti ferit bulat hitam beralur miring, 3× transistor SOT-23 (`A09T`, `A7`, `2TY`), 2× kapasitor elektrolit radial (pandangan atas dengan garis *K-vent*), *jumper pad* mode `R19`, IC SOIC-14 `RCWL-9324 / 20240922` di tengah-atas, IC MCU SOIC-16 di tengah-bawah, kristal logam lonjong `HC-49S 8.000MHz` di kanan-bawah, *silkscreen* `J1` & `RX / TX` / `5V Trig Echo GND`, serta konektor putih 2-pin `JST-XH` (`AJ-SR04M` *back-view*) yang terhubung ke *waterproof coaxial probe* beserta indikator level & jarak aktual. |

## 10. Standar Pin Skematik IEC 60617, Pemisahan Geometri Antar-Mode, dan Kode Tujuan (`-Designator:Pin`)

1. **Posisi Pin Standar Skematik IEC 60617 / EPLAN (`getIecSchematicEffectiveLayout`)**:
   - Pada **Mode Schematic (`⚡ Schematic (IEC)`)**, seluruh komponen menggunakan tata letak pin tepi simbol standar IEC 60617 / EPLAN (`x = 0`, `x = w`, `y = 0`, atau `y = h`, dengan margin atas `>= 38px` di bawah *header* penanda komponen EPLAN) serta label nama pin internal yang dirender di atas latar simbol.
   - Aliran sinyal disusun dari kiri ke kanan (*Input/Sensor* di sisi kiri, *Controller* `-U1` di tengah, *Actuator/Relay/Bus* di sisi kanan).
2. **Isolasi Penuh Posisi Komponen & Alur Belokan Kabel Antar-Mode**:
   - Posisi komponen disimpan terpisah antara Mode Wiring (`part.left`, `part.top`) dan Mode Schematic (`part.schemLeft`, `part.schemTop`) melalui helper `getPartModeLeft`, `getPartModeTop`, dan `setPartModeCoords`.
   - Titik belokan kabel (*waypoints* & rute kustom) disimpan terpisah antara Mode Wiring (`conn[3]` & `conn[4].customRoute`) dan Mode Schematic (`conn[4].schemWaypoints` & `conn[4].schemCustomRoute`) melalui helper `getConnModeWaypoints`, `setConnModeWaypoints`, dan `hasConnModeCustomRoute`. Menggeser segmen/belokan kabel di satu mode tidak akan mengubah tampilan alur belokan kabel di mode lainnya.
3. **Standar Sambungan Kode Tujuan (`Target Pin Code Port Flags` — `-Designator:Pin`)**:
   - Setiap pin yang tersambung di Mode Schematic dilengkapi bendera *Net Port* bertuliskan **Kode Tujuan (`-Designator:Pin`)** dari komponen pasangan sambungannya (contoh: `-G2:VIN_PLUS`, `-X1:V5_IN`, `-B1:TRIG`, `-K1:TRA`, `-Q1:KM_TRA`, `-U3:HV_TX`, `-U4:DI_IN`).
   - Pengguna dapat beralih antara tampilan **`🏷️ Kode Tujuan + Kabel`** (`both`) dan **`🏷️ Kode Tujuan: Port Saja`** (`ports`, menyembunyikan garis kabel panjang sehingga sambungan antar-komponen murni diwakili oleh kode tujuan standar skematik industri) melalui tombol `#btnToggleSchemPortMode` pada toolbar atas.


## 9. Standar ECAD Mode Schematic: Simbol Garis Tanpa Background Hitam & Togel Interruption Point Per-Kabel
- **Simbol IEC 60617 / EPLAN Murni Garis (`fill="none"`)**: Seluruh simbol komponen pada mode Schematic dirender tanpa background hitam (`fill="none"`) dengan ketebalan garis dan warna teks adaptif terhadap gaya plot (`white`, `monochrome`, maupun `blueprint`) serta orientasi tegak (`rot = 0`) yang bebas tumpang-tindih.
- **Togel Representasi Konduktor Per-Kabel di `#wirePopover` (`conn[4].schemDisplay`)**:
  - **`Direct Wire + Cross-Ref` (`"both"`)**: Menampilkan garis konduktor ortogonal utuh beserta label referensi silang (`-DT:Pin`).
  - **`Interruption Point (Port Only)` (`"ports"`)**: Standar **EPLAN Electric P8 (`Interruption Point`)** / **AutoCAD Electrical (`Source/Destination Signal Arrow`)** yang menyembunyikan segmen garis kabel terpilih dan hanya menampilkan panah kode tujuan (`-DT:Pin`) di kedua pin komponen. Bendera `-DT:Pin` dapat diklik kapan saja untuk membuka kembali `#wirePopover` pada kabel tersebut.

- **Kepatuhan Penuh IEC 61082-1 (Tanpa Duplikasi Label pada *Direct Wire*)**:
  - Sesuai aturan **IEC 61082-1**, apabila garis kabel antar-komponen sudah tergambar utuh (*Direct Wire / Continuous Line*), panah kode tujuan (`-DT:Pin`) dan kotak label sinyal (`UART_TX`, `BTN_GND`) **otomatis disembunyikan** agar tidak menumpuk di atas jalur bus kabel.
  - Panah kode tujuan (`-DT:Pin`) **hanya ditampilkan** pada konduktor yang disetel ke mode **`Interruption Point (Port Only)`** (ketika garis kabel diputus/disembunyikan).

## 16. Perbaikan Auto-Arrange & 5-Segment Orthogonal Dogleg Routing di Mode Schematic
- **5-Segment Dogleg (`H-V-H-V-H`)**: Sambungan antar pin `left/right <-> left/right` yang terhalang bodi simbol di kolom tengah kini otomatis menggunakan jalur 5-segmen melalui koridor horizontal bebas (`hy`), mencegah kegagalan Z-route 3-segmen.
- **Post-Route Segment De-Stacking & Part-Clearance Pass**: Memastikan **0 segmen vertikal/horizontal beda-net yang menumpuk** (seperti `5V` dan `GND`) serta **0 segmen memotong bodi komponen** (`partCuts = 0`).
- **Orientasi Pin Terminal Strip (`-X1` / `tb_pwr_dist`)**: Pin distribusi daya ke arah kiri/tengah (`V5_IN`, `GND_IN`, `V5_US1`, `GND_US1`, `V5_US2`, `GND_US2`, `V5_MCU`, `GND_MCU`, `V5_AUX`, `GND_AUX`) ditempatkan di sisi kiri simbol `-X1`, sedangkan pin menuju beban kanan (`V5_RLY`, `GND_RLY`) berada di sisi kanan.

## 17. Multi-Page Electrical Schematic (IEC 61082-1 Cross-Page Reference `-DT:Pin / P.x`)
- **Move to Page pada Component Popover**: Saat memilih part di Mode Schematic, tersedia menu **Move to Page** (`#popMoveToPageSection`) untuk memindahkan komponen ke halaman skematik yang sudah ada atau membuat halaman baru (**+ New Page**).
- **Cross-Page Interruption Point (`-DT:Pin / P.x`)**: Koneksi antar komponen yang berada di halaman skematik berbeda otomatis dirender sebagai panah referensi lintas halaman (`-B1:TRIG / P.2` di Halaman 1 dan `-U1:22 / P.1` di Halaman 2) sesuai standar IEC 61082-1 / EPLAN, sementara tampilan **Wiring View (Physical)** tetap menampilkan 100% komponen dan kabel secara utuh.
- **Fast-Switch Dropdown & Sub-Tab Schematic**: Tombol `Schematic (IEC)` di samping `Wiring View` kini berupa dropdown pemilihan cepat halaman skematik (`#schemFastPageSelect`), dan di dalam Sidebar tab **Project** tersedia sub-tab **Schematic** untuk mengelola daftar halaman.


## 14. Pemetaan & Penyelarasan Pin Hardware (`esp_bridge`, `rs485_mod`, `level_shifter`, `buck_5v`, `mcu1`)
- **ESP32-C3 SuperMini (`esp_bridge`)**:
  - Pin fisik pada sisi kiri: `5, 6, 7, 8, 9, 10, 20, 21` (`offset: 16..122`, `x: 8.3`).
  - Pin fisik pada sisi kanan: `5V, GND, 3V3, 4, 3, 2, 1, 0` (`offset: 16..122`, `x: 99.7`).
  - Koneksi RS485 Bus A+ (`w_rs485_a`) terhubung langsung ke **`esp_bridge:4`** (`GPIO4 / UART1 RX / RX4`, Right Hole 4, `offset: 61`, `y: 61.3`) dan RS485 Bus B- (`w_rs485_b`) terhubung langsung ke **`esp_bridge:3`** (`GPIO3 / UART1 TX / TX3`, Right Hole 5, `offset: 77`, `y: 76.5`).
  - Fungsi `resolveCanonicalPinForPart(part, rawPinName, pinsList)` dan `upgradeSchematicWithPowerAndRs485Chain` secara otomatis memetakan alias (`RX4 -> 4`, `TX3 -> 3`, `IO4 -> 4`, `IO3 -> 3`, `IN -> 1`, `OUT -> 2`, `VIN_5V -> VIN`, dll.) ke pin fisik yang ada sehingga tidak pernah membuat pin sintetis/fallback yang menumpuk di sisi bawah komponen.
- **Penyelarasan Pin `level_shifter`, `rs485_mod`, & `buck_5v`**:
  - `level_shifter` (`180x144`): Sisi atas `HV_TX (18), HV_RX (47), HV_5V (76), GND (104)` dan sisi bawah `LV_DI (18), LV_RO (47), LV_3V3 (76)` sejajar 1:1 dengan lubang solder `HV1, HV2, HV, GND` dan `LV1, LV2, LV`.
  - `rs485_mod` (`236x88`): Sisi kiri `VCC (21), DI_IN (36), RO_OUT (51)` sejajar dengan pad `VCC, TXD, RXD`, dan sisi kanan `BUS_A (19), BUS_B (46), GND (73)` sejajar dengan terminal sekrup `A+, B-, GND`.
  - `buck_5v` (`210x102`): Sisi kiri `VIN_PLUS (14), VIN_GND (91)` dan sisi kanan `VOUT_5V (14), VOUT_GND (91)` sejajar 1:1 dengan pad `IN+, IN-, OUT+, OUT-`.


## Pembaruan Modul Step-Down 12V → 3.3V (`buck_3v3`), Driver MOSFET `HW-532 / LR7843` (`mosfet_fan`), & Kipas `ESP32-C3` (`fan_esp32`)

- **Step-Down Buck #2 (`buck_3v3`, `12V -> 3.3V DC`, `-G3`)**: Mengambil input `+12V` (`VIN_PLUS`) dan `0V` (`VIN_GND`) dari `pwr_adapter`, lalu menyuplai tegangan teregulasi `+3.3V` (`VOUT_3V3`) dan `GND` (`VOUT_GND`) langsung ke `esp_bridge:3V3` dan `esp_bridge:GND` (menggantikan suplai `5V` dari sumber Mega).
- **Pengaturan Voltage Output Interaktif pada Step-Down (`buck_5v`, `buck_3v3`, `part-dcdc-stepdown`)**: Klik/pilih modul step-down pada kanvas untuk menampilkan panel pengaturan **Regulated Output (`VOUT+`)** dengan tombol preset cepat (`3.3V (C3)`, `5.0V (Mega)`, `9.0V`, `12.0V`), input angka langsung (`1.25V – 35.0V`), dan slider yang memperbarui badge voltase pada SVG modul secara *real-time*.
- **Modul Opto-Isolated MOSFET `HW-532 / LR7843` (`mosfet_fan`, `-Q2`, PCB Hitam Pekat `#050507`) & Kipas `12VDC` (`fan_esp32`, `-M4`)**:
  - Dikontrol oleh `esp_bridge:6` (`GPIO6` / `FAN_RELAY_PIN 6` / `FAN_ACTIVE_HIGH`) menuju terminal hijau 2-pin kanan (`PWM` & `GND_IN`).
  - Terminal biru 3-pin kiri (`V_PLUS`, `LOAD`, `GND_OUT`): `V_PLUS` menerima `+12V` dan meneruskannya ke kabel merah kipas (`fan_esp32:V_PLUS`), `LOAD` mengalirkan drain *low-side switched* ke kabel biru kipas (`fan_esp32:LOAD_NEG`), dan `GND_OUT` terhubung ke `0V Power GND`.

---

## Pembaruan 20 November 2026 — Gaya Konduktor Tunggal, Check Run Firmware & Escape Teks
- **`window.SIMIDE_WIRE_STYLE`** (di `src/03`) adalah satu-satunya sumber lebar konduktor, pola putus-putus konduktor terbuka, radius titik sambung dan pin; CSS membacanya via variabel `--simide-*`, Paper dan PDF memakai nilai yang sama.
- **Registri Check run**: fungsi di `window.SIMIDE_ERC_RULES` menerima `ctx {schematic, netGraph, activeNode, simNode, isRoot}` dan mengembalikan pesan `{severity, code, text, deviceTag?, pin?}`; hasil masuk badge ERC dan daftar "Check run messages". Aturan bawaan `src/04`: **ERC-FW-001** (connection point terhubung tapi tidak dideklarasikan firmware), **ERC-FW-002** (dideklarasikan tapi tidak terhubung, info), **ERC-FW-003** (pin invalid/flash untuk board, error).
- **Model perilaku berbasis firmware**: pin yang tidak dipakai firmware aktif tidak pernah dibaca/digerakkan simulator (`SIMIDE_MODEL_SIGNAL_BINDINGS`).
- **Komponen baru** tetap: kirim pratinjau tampak atas dulu, pin hanya dari `WOKWI_NATIVE_PIN_INFO`, label/ID dari file selalu lewat `simideEscapeHtml/Attr`.
- **Label connection point di popover** (sejak 20 Nov 2026, Permintaan 22): deskripsi flow/float/pressure switch dan kanal `relay_pumps`/`relay_failover` mengambil nomor pin dari firmware aktif (`simideFirmwareDisplayProfile`). Bila firmware tidak memakai sinyal tersebut, tertulis "not used by the loaded firmware" atau barisnya disembunyikan; angka lama hanya dipakai bila MCU belum punya firmware.

## Pembaruan 20 November 2026 (Permintaan 24) — Check Run Desain, Device Tag & Ekspor BOM/Netlist

- **Check run desain** (`src/03f`, terdaftar di `window.SIMIDE_ERC_RULES`, berjalan di atas topologi desain statis):
  - ERC-CON-001/002: device yang dikabel tetapi tidak punya titik 0 V / suplai yang terhubung (switch, LED, resistor, terminal strip dianggap pasif; board MCU dilewati untuk suplai karena bisa bertenaga USB).
  - ERC-CON-003 (info): device tanpa konduktor. ERC-CON-004: ujung konduktor ke device yang tidak ada di halaman.
  - ERC-PWR-001: tegangan sumber (`attrs.vout` regulator / `attrs.dcOut` adaptor) di luar batas pin (`SIMIDE_SUPPLY_PIN_LIMITS`: 3V3 ESP32 3,0–3,6 V; 5V Arduino 4,5–5,5 V; VIN Arduino 6–20 V, rekomendasi 7–12 V). Contoh: slider VOUT `buck_3v3` di atas 3,6 V yang menyuplai 3V3 ESP32-C3 → **error**.
  - ERC-PWR-002: dua sumber dengan tegangan berbeda pada satu net.
  - ERC-DRC-001: konduktor pada GPIO flash SPI modul (ESP32-C3 GPIO12–17, ESP32 GPIO6–11, S2/S3 GPIO26–32, C6 GPIO24–30).
  - ERC-TAG-001: Device tag ganda di satu halaman → tombol **Renumber duplicate device tags** (tab Verify).
- **Device tag manual**: `part.attrs.deviceTag` menang atas tag otomatis dan ikut tampil di canvas, Paper Layout, PDF, BOM, dan netlist.
- **Ekspor** (tab Verify → Export): BOM (CSV), KiCad (.net) dan SPICE (.cir, struktural). Rincian format di `docs/ARCHITECTURE.md` §12.

## Pembaruan 20 November 2026 (Permintaan 25) — Device Tag Otomatis Unik & Edit di Popover

- **Tidak ada lagi tag ganda otomatis**: setiap halaman dinomori ulang otomatis (manual → otomatis bernomor unik → nomor bebas per huruf IEC 81346-2). Contoh proyek universal: `uno` -U1, `led1` -P1, `led2` -P2, `r1` -R1, `btn1` -S1, `led_red` -P3, `led_green` -P4, `dht` -B1, `servo_arm` -M1.
- Halaman root proyek contoh tidak berubah; halaman sub-assembly contoh kini unik (-K1…K3, -Q1…Q3, -M1…M3, -S1…S5, -R1…R5, -P1…P6).
- **Popover part → Device tag**: kosong = otomatis, isi + Enter = manual, Esc = batal, Auto = kembali otomatis. Tag manual yang mengambil nomor milik perangkat lain membuat perangkat itu pindah ke nomor bebas berikutnya (ditampilkan di hint). Tag sama dengan tag manual lain → ERC-TAG-001.
- Tag tampil identik di canvas, Paper Layout, PDF, BOM dan netlist (satu fungsi `getIecDesignatorForPart`).

## Pembaruan 22 November 2026 (Permintaan 37) — Gambar offline elemen Wokwi
Pushbutton (juga 6 mm), LED, buzzer, resistor dan relay KS2E-M DC5 kini punya gambar SVG offline di src/03b (`window.simideOfflineWokwiSvgs`), ukuran asli Wokwi dan kaki di koordinat `WOKWI_NATIVE_PIN_INFO`. Sebelumnya part ini kosong di mode Wiring karena elemen `<wokwi-*>` tidak tersedia offline. Komponen baru yang memakai elemen Wokwi wajib membawa gambar offline (QA S2.5).

## Pembaruan 25 November 2026 (Permintaan 49) — Gambar Wiring offline untuk seluruh library
- 38 part (LCD1602/2004, ILI9341, DHT22, servo, stepper, potensiometer, keypad, NeoPixel, 7-segment, MPU6050, HX711, sensor suara/api/gas/IR/PIR, Uno, Nano, Nano RP2040, Franzininho, dll.) memakai gambar statis dari `@wokwi/elements` 1.9.2 (MIT) di `src/02b`; tabel pin = `pinInfo` asli elemen (nama dan posisi). Pi Pico, ATtiny85 dan MAX7219 (tidak ada di paket itu) digambar SimIDE di atas tabel pin yang sudah ada. Relay KS2E tetap gambar P37.
- Gambar statis: kondisi live (sudut servo, teks LCD, LED menyala) belum dianimasikan pada part-part ini.
