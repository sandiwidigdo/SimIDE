#!/usr/bin/env python3
"""
Dashboard Water Pump System - V13_48
[V13_48] Tampilan pompa semua kartu (Toren Lt.5, Softener/Dmin, Supply Coating, Toilet DK) memakai tile gaya Ground Tank
         (templates/dashboard.html). Logika Python tidak berubah.
[V13_47] Refactor tahap 1: 4 template HTML (login/overview/dashboard/settings) dipindah ke folder templates/
         (render_template). Logika Python TIDAK berubah. Folder templates/ harus berada di sebelah file ini.
[V13_46] Mega 1 (Ground Tank): indikator kontrol pompa C (Satelite) = RADAR / BACKUP / RADAR DIPUTUS / BACKUP GAGAL / MANUAL,
         diturunkan dari field firmware v24: pump_sub, relay_seri_sub_open, sub_backup_fail, sub_radar_*_active.
         Status RUN pompa C kini juga membaca flow_c (saat normal pompa dijalankan radar, relay Mega mati).
[V13_46] Kartu Ground Tank (dashboard utama): status pompa C/A/B kini 3 tile berdampingan bergaya Flow Dmin
         (RUN/STANDBY besar + keterangan kontrol RADAR/BACKUP + Flow OK).
[V13_45] UI: teks "Perm: A/B/C/D" dihapus dari kartu (status sudah tampil di kartu pompa);
         angka level dipindah ke kanan toren dengan ukuran lebih besar (teks di dalam toren dihapus).
[V13_43] mega6: tombol Hard Reset di kartu Dmin (command HARD_RESET, firmware Dmin v1.8).
[V13_43] mega6 (Toren Dmin): 4 flow switch diganti 2 flowmeter YF-DN40 (IN=pompa A/B, OUT=pompa C/D).
         Field baru dari firmware v1.7: flow_in_lpm, flow_out_lpm, vol_in_l, vol_out_l.
         Kartu Dmin (dashboard + overview) menampilkan debit L/menit + volume hari ini per sisi,
         disimpan di logs/mega6_in_flow_daily.json & mega6_out_flow_daily.json.
         flow_soft_a..d tetap dipakai (turunan firmware). LOG_FIELDS TIDAK diubah (log lama aman).
[V13_42] mega2: flowmeter YF-DN40 tunggal -> 1 tampilan Flow (bukan A/B), debit L/menit,
         volume hari ini & rata-rata/hari (7 hari terakhir), disimpan di logs/mega2_flow_daily.json
[V13_40] mega3: tinggi toren 145 cm (AJ-SR04M), suhu DS18B20 (fallback chip), label suhu dinamis
[V13_39] Toren Supply Coating dipisah dari Toren Softener -> node mandiri mega3
         (ESP32 DevKit: 2 ultrasonik + solenoid input + kipas MOSFET). gl2/T2 dihapus dari mega4.
--- riwayat V13_25 ---
=====================================
[LOG SERVER-SIDE + DEVKIT FAN/TEMP + RS485 READY]

Gabungan V13_24 + perbaikan UI:
  - [FIX] Tombol AUTO/ON/OFF kipas ESP32 DIHAPUS dari dashboard utama.
    Kontrol kipas sekarang HANYA di halaman Settings (/settings).
    Dashboard utama murni monitoring (read-only).
  - [FIX] Label chip Mega 2 (DevKit V1, bukan C3 lagi): badge 'ESP',
    tipe chip 'ESP32'. Konsisten di dashboard & settings.
  - [KEEP] mega2 tetap di-exclude dari ESP32_TEMP_SUPPORTED_NODES
    (DevKit V1 tidak punya temperatureRead() internal).

Fitur V13_24 yang tetap ada:
  - Log server-side: semua POST /api/data ditulis ke folder logs/
    (per node per hari: logs/<node_key>_<YYYY-MM-DD>.csv)
  - Download log INSTAN dari file server (tidak blocking device)
  - Endpoint darurat download dari SD device + sync ke server
  - Statistik log + cleanup otomatis > 180 hari
  - Buffer RAM + flush periodik untuk efisiensi disk
  - Suhu chip + kipas + alarm overheat untuk SEMUA node ESP32
    (kecuali mega2 - DevKit V1 tanpa sensor suhu chip)
  - Buzzer toggle untuk 6 node (kecuali dk1)
  - Threshold ESP32 fan & alarm di Settings page
  - Sync malam otomatis (02:00) dari SD device
  - Forward level Toren Lt.5 (Mega 2) -> Mega 1
  - Chart history per 5 menit (tahan restart)
"""

from flask import Flask, render_template, jsonify, request, session, redirect, url_for, Response
import threading
import time
import json
import re
import os
from datetime import datetime, timedelta
from collections import deque
import hashlib
import requests
from functools import wraps
import glob
import csv
import atexit
import gzip
import shutil

app = Flask(__name__)
app.secret_key = 'waterpump_secret_key_2024'
app.permanent_session_lifetime = 86400

DEFAULT_PASSWORD = "1029"
PASSWORD_HASH = hashlib.sha256(DEFAULT_PASSWORD.encode()).hexdigest()

# ============================================================
#  [V13_24] KONFIGURASI LOG SERVER-SIDE
# ============================================================
LOG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logs')
LOG_ARCHIVE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logs_archive')
os.makedirs(LOG_DIR, exist_ok=True)
os.makedirs(LOG_ARCHIVE_DIR, exist_ok=True)

LOG_FIELDS = [
    'timestamp_server', 'timestamp_mega', 'node_id', 'location',
    'gl', 'ground_level', 'sensor_active',
    'error_sensor1', 'error_sensor2', 'both_fail',
    'flow_tr_lab_a', 'flow_tr_lab_b', 'pump_tr_lab_a', 'pump_tr_lab_b',
    'error_flow_tr_lab_a', 'error_flow_tr_lab_b',
    'state_tr_lab_a', 'state_tr_lab_b',
    'retry_tr_lab_a', 'retry_tr_lab_b',
    'perm_tr_lab_a', 'perm_tr_lab_b',
    'box_temp', 'fan_on', 'fan_threshold',
    'esp32_temp', 'esp32_temp_ok', 'esp32_fan_on', 'esp32_fan_mode',
    'esp32_fan_threshold', 'esp32_temp_alarm', 'esp32_temp_alarm_ack',
    'esp32_temp_alarm_th',
    'mode', 'low_level', 'safe_level', 'high_level',
    'error_active', 'error_messages', 'cnt', 'wifi_rssi',
    'flow1', 'flow2', 'flow3', 'flow4',
    'pump_pompa_a', 'pump_pompa_b',
    'water_level_cm', 'water_level_pct',
    'flow_soft_a', 'flow_soft_b', 'flow_soft_c', 'flow_soft_d',
    'pump_soft_a', 'pump_soft_b', 'pump_soft_c', 'pump_soft_d',
    'flow_soft_out', 'flow_ro_out',
    'volume_soft_today_l', 'volume_soft_week_l',
    'volume_ro_today_l', 'volume_ro_week_l',
    'gl2', 'sensor_active2',
    'wifi_status', 'wifi_disc_reason', 'wifi_disc_reason_str',
    'wifi_down_duration_s', 'wifi_event', 'wifi_event_seq',
    'wifi_disc_count_today', 'wifi_disc_count_week', 'wifi_disc_count_total',
    'wifi_down_total_s', 'wifi_rssi_min', 'wifi_rssi_avg',
]

def _migrate_old_logs_if_needed():
    if not os.path.isdir(LOG_DIR):
        return
    expected_cols = len(LOG_FIELDS)
    old_files = []
    for fpath in glob.glob(os.path.join(LOG_DIR, '*.csv')):
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                header = f.readline().strip()
                if not header:
                    continue
                cols = len(header.split(','))
                if cols != expected_cols:
                    old_files.append(fpath)
        except OSError:
            continue
    if not old_files:
        return
    backup_dir = os.path.join(
        os.path.dirname(LOG_DIR),
        f'logs_backup_{datetime.now().strftime("%Y%m%d_%H%M%S")}'
    )
    os.makedirs(backup_dir, exist_ok=True)
    moved = 0
    for fpath in old_files:
        try:
            shutil.move(fpath, os.path.join(backup_dir, os.path.basename(fpath)))
            moved += 1
        except OSError as e:
            print(f"[log_migrate] gagal pindah {fpath}: {e}")
    print(f"[log_migrate] {moved} file log lama dipindah ke: {backup_dir}")

_migrate_old_logs_if_needed()

# ============================================================
#  MASTER LIST ERROR - REFERENSI TEKNISI
# ============================================================
ERROR_REFERENCE = {
    'SENSOR1 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR 1 RUSAK','desc':'Sensor ultrasonic 1 tidak respon 3× berturut-turut.','saran':'Cek kabel & jarak objek sensor ultrasonic 1.'},
    'SENSOR2 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR 2 RUSAK','desc':'Sensor ultrasonic 2 tidak respon 3× berturut-turut.','saran':'Cek kabel & jarak objek sensor ultrasonic 2.'},
    'SENSOR1&2 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR 1 & 2 RUSAK','desc':'Kedua sensor ultrasonic tidak respon.','saran':'Cek kabel kedua sensor & koneksi ke board.'},
    'BOTH SENSOR FAIL': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR MATI','desc':'Kedua sensor ultrasonic gagal baca.','saran':'Cek kabel & power sensor, restart jika perlu.'},
    'T2 SENSOR1 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR T2-1 RUSAK','desc':'Sensor Toren-2 (1) tidak respon.','saran':'Cek kabel & jarak objek sensor T2-1.'},
    'T2 SENSOR2 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR T2-2 RUSAK','desc':'Sensor Toren-2 (2) tidak respon.','saran':'Cek kabel & jarak objek sensor T2-2.'},
    'T2 SENSOR1&2 ERR': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR T2 1 & 2 RUSAK','desc':'Kedua sensor Toren-2 tidak respon.','saran':'Cek kabel kedua sensor T2.'},
    'T2 BOTH SENSOR FAIL': {'kat':'SENSOR','icon':'🔴','judul':'SENSOR T2 MATI','desc':'Kedua sensor Toren-2 gagal baca.','saran':'Cek kabel kedua sensor T2.'},
    'TR_LAB_A PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA A GAGAL TOTAL','desc':'Flow A tidak deteksi air 20 detik, retry 2× habis.','saran':'Cek fisik pompa A, valve, dan flow switch A.'},
    'TR_LAB_B PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA B GAGAL TOTAL','desc':'Flow B tidak deteksi air 20 detik, retry 2× habis.','saran':'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_A PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA SOFTENER A GAGAL TOTAL','desc':'Flow A tidak deteksi air 20 detik, retry 3× habis.','saran':'Cek fisik pompa A, valve, dan flow switch A.'},
    'SOFT_B PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA SOFTENER B GAGAL TOTAL','desc':'Flow B tidak deteksi air 20 detik, retry 3× habis.','saran':'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_C PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA SOFTENER C GAGAL TOTAL','desc':'Flow C tidak deteksi air 20 detik, retry 3× habis.','saran':'Cek fisik pompa C, valve, dan flow switch C.'},
    'SOFT_D PERMANENT FAIL': {'kat':'POMPA','icon':'🔴','judul':'POMPA SOFTENER D GAGAL TOTAL','desc':'Flow D tidak deteksi air 20 detik, retry 3× habis.','saran':'Cek fisik pompa D, valve, dan flow switch D.'},
    'RADAR_STUCK_OFF': {'kat':'RADAR','icon':'🔴','judul':'RADAR TOREN LT.5 MACET (TIDAK MENYALAKAN POMPA)','desc':'Toren Lt.5 rendah dan tidak ada pompa jalan > 100 detik. Sistem backup mengambil alih dan menyalakan pompa A/B.','saran':'Periksa/ganti radar Toren Lt.5. Setelah radar terpasang & berjalan normal, sistem otomatis kembali ke radar.'},
    'RADAR_STUCK_ON': {'kat':'RADAR','icon':'🔴','judul':'RADAR TOREN LT.5 MACET (POMPA TIDAK BERHENTI)','desc':'Toren sudah penuh tetapi pompa tetap jalan > 60 detik. Backup memutus jalur radar lewat relay seri.','saran':'Periksa/ganti radar Toren Lt.5. Setelah radar normal, sistem otomatis kembali ke radar.'},
    'PUMP_A_PERMANENT_FAIL': {'kat':'POMPA','icon':'🔴','judul':'BACKUP: POMPA A TIDAK MENGALIR','desc':'Saat backup aktif, pompa A tidak menunjukkan aliran setelah percobaan ulang.','saran':'Cek pompa A, valve, dan flow switch A.'},
    'PUMP_B_PERMANENT_FAIL': {'kat':'POMPA','icon':'🔴','judul':'BACKUP: POMPA B TIDAK MENGALIR','desc':'Saat backup aktif, pompa B tidak menunjukkan aliran setelah percobaan ulang.','saran':'Cek pompa B, valve, dan flow switch B.'},
    'BOTH_PUMPS_FAIL': {'kat':'POMPA','icon':'🔴','judul':'BACKUP GAGAL: KEDUA POMPA TIDAK MENGALIR','desc':'Radar bermasalah DAN kedua pompa tidak mengalir. Kontrol dikembalikan ke radar, backup mencoba lagi tiap 1 menit.','saran':'SEGERA cek radar, pompa A/B, valve, dan suplai air ground tank.'},
    'PUMP_COLLISION': {'kat':'POMPA','icon':'🔴','judul':'POMPA A DAN B JALAN BERSAMAAN','desc':'Flow A dan B aktif bersamaan. Relay backup dilepas, kontrol kembali ke radar.','saran':'Cek relay (kemungkinan lengket) dan wiring pompa A/B. Tekan RESET_FAILOVER setelah diperbaiki.'},
    'FLOW_SWITCH_A_SUSPECT': {'kat':'SENSOR','icon':'🟡','judul':'FLOW SWITCH A DICURIGAI','desc':'Relay A tertutup tetapi flow A tidak terbaca > 60 detik.','saran':'Cek flow switch A dan pompa A.'},
    'FLOW_SWITCH_B_SUSPECT': {'kat':'SENSOR','icon':'🟡','judul':'FLOW SWITCH B DICURIGAI','desc':'Relay B tertutup tetapi flow B tidak terbaca > 60 detik.','saran':'Cek flow switch B dan pompa B.'},
    'LEVEL KRITIS': {'kat':'LEVEL','icon':'🟡','judul':'AIR KRITIS','desc':'Level air mendekati ambang kritis.','saran':'Cek Ground Tank & pompa transfer utama.'},
    'GL2 LOW CRITICAL': {'kat':'LEVEL','icon':'🟡','judul':'TOREN-2 AIR KRITIS','desc':'Level Toren-2 di bawah 50 cm (ambang kritis).','saran':'Cek suplai ke Toren-2 & valve inlet.'},
    'EXT_LOCKOUT': {'kat':'POMPA','icon':'🟡','judul':'CUTOFF AKTIF','desc':'Pompa output dikunci karena cutoff volume dari Ext Flow LT4.','saran':'Tekan tombol EXT_RESET fisik di LT4, atau via dashboard.'},
    'OVERHEAT ESP32': {'kat':'PANEL','icon':'🔴','judul':'PANEL PANAS','desc':'Suhu chip ESP32 melewati ambang aman.','saran':'Cek kipas panel & ventilasi box panel.'},
    'OVERHEAT ESP32-C3': {'kat':'PANEL','icon':'🔴','judul':'PANEL PANAS','desc':'Suhu chip ESP32-C3 melewati ambang aman.','saran':'Cek kipas panel & ventilasi box panel.'},
    'RTC ERROR': {'kat':'SISTEM','icon':'🟡','judul':'RTC RUSAK','desc':'RTC tidak terdeteksi atau data tidak valid.','saran':'Cek kabel I2C & baterai RTC.'},
    'SD ERROR': {'kat':'SISTEM','icon':'🟡','judul':'SD RUSAK','desc':'SD card tidak terdeteksi.','saran':'Cek SD card, format FAT32.'},
    'WIFI ERROR': {'kat':'SISTEM','icon':'🟡','judul':'WIFI PUTUS','desc':'ESP32 tidak terhubung ke WiFi.','saran':'Cek sinyal WiFi & restart ESP32.'},
}

FAILOVER_CODES = ('RADAR_STUCK_OFF', 'RADAR_STUCK_ON', 'PUMP_A_PERMANENT_FAIL', 'PUMP_B_PERMANENT_FAIL',
                  'BOTH_PUMPS_FAIL', 'PUMP_COLLISION', 'FLOW_SWITCH_A_SUSPECT', 'FLOW_SWITCH_B_SUSPECT')

def translate_error(raw_msg):
    if not raw_msg:
        return []
    result = []
    for code in FAILOVER_CODES:
        if re.search(r'(?<![A-Z_])' + code + r'(?![A-Z_])', raw_msg):
            entry = dict(ERROR_REFERENCE[code]); entry['raw'] = code; result.append(entry)
            raw_msg = re.sub(r'(?<![A-Z_])' + code + r'(?![A-Z_])', ' ', raw_msg)
    parts = [p.strip() for p in raw_msg.split(',') if p.strip()]
    for part in parts:
        if part in ERROR_REFERENCE:
            entry = dict(ERROR_REFERENCE[part]); entry['raw'] = part; result.append(entry)
        else:
            matched = False
            for key in ERROR_REFERENCE:
                if key in part or part in key:
                    entry = dict(ERROR_REFERENCE[key]); entry['raw'] = part; result.append(entry)
                    matched = True; break
            if not matched:
                result.append({'kat':'SISTEM','icon':'🔴','raw':part,'judul':part.upper()[:24],'desc':'Error tidak dikenal.','saran':'Hubungi tim IT.'})
    return result

# ============================================================
#  [V13_15] KONFIGURASI NODE YANG PUNYA SENSOR SUHU ESP32
#  [V13_36] mega2 DIMASUKKAN - DevKit V1 + DS18B20 eksternal (firmware v6)
# ============================================================
ESP32_TEMP_SUPPORTED_NODES = {
    'mega1',    # Bridge ESP32-C3
    'mega4',    # S3 standalone
    'mega5',    # DevKit classic
    'mega6',    # S3 standalone
    'dk1',      # DevKit classic
    'ext_flow', # DevKit classic
    'mega2',    # DevKit V1 + sensor DS18B20 eksternal (firmware v6)
    'mega3',    # [V13_39] DevKit Toren Supply Coating (temperatureRead internal + kipas MOSFET)
}

# ============================================================
#  SCHEDULER SYNC MALAM
# ============================================================
ENABLE_AUTO_SYNC       = True
AUTO_SYNC_HOUR         = 2
AUTO_SYNC_MINUTE       = 0
AUTO_SYNC_LOOKBACK_DAYS = 1
AUTO_SYNC_NODES        = ['mega2']
AUTO_SYNC_TIMEOUT_SEC  = 15
AUTO_SYNC_MAX_FILE_MB  = 2

_sync_state = {
    'enabled': ENABLE_AUTO_SYNC,
    'last_run': None,
    'last_status': 'never',
    'last_detail': {},
    'running': False,
    'next_run': None,
}
_sync_lock = threading.Lock()
_log_buffer = {}
_log_buffer_lock = threading.Lock()
_log_buffer_last_flush = {}
LOG_FLUSH_INTERVAL_SEC = 10
LOG_FLUSH_MAX_ROWS = 100
LOG_AUTO_CLEANUP_DAYS = 180

def _log_file_for(node_key, date_str):
    return os.path.join(LOG_DIR, f'{node_key}_{date_str}.csv')

def _flush_log_buffer(force=False):
    with _log_buffer_lock:
        now = datetime.now()
        for key, rows in list(_log_buffer.items()):
            node_key, date_str = key
            last_flush = _log_buffer_last_flush.get(key)
            should_flush = (
                force or
                len(rows) >= LOG_FLUSH_MAX_ROWS or
                last_flush is None or
                (now - last_flush).total_seconds() >= LOG_FLUSH_INTERVAL_SEC
            )
            if not should_flush or not rows:
                continue
            log_file = _log_file_for(node_key, date_str)
            file_exists = os.path.isfile(log_file)
            try:
                with open(log_file, 'a', newline='', encoding='utf-8') as f:
                    writer = csv.writer(f)
                    if not file_exists:
                        writer.writerow(LOG_FIELDS)
                    writer.writerows(rows)
                _log_buffer[key] = []
                _log_buffer_last_flush[key] = now
            except OSError as e:
                print(f"[log] Gagal tulis {log_file}: {e}")

def _auto_cleanup_old_logs(days=LOG_AUTO_CLEANUP_DAYS):
    if not days:
        return
    cutoff = datetime.now() - timedelta(days=days)
    removed = 0
    for fpath in glob.glob(os.path.join(LOG_DIR, '*.csv')):
        m = re.search(r'(\d{4}-\d{2}-\d{2})\.csv$', os.path.basename(fpath))
        if not m:
            continue
        try:
            fdate = datetime.strptime(m.group(1), '%Y-%m-%d')
            if fdate < cutoff:
                os.remove(fpath)
                removed += 1
        except (ValueError, OSError):
            continue
    if removed:
        print(f"[log_cleanup] Hapus {removed} file log > {days} hari")

def _log_flusher_thread():
    while True:
        time.sleep(5)
        try:
            _flush_log_buffer()
        except Exception as e:
            print(f"[log_flusher] error: {e}")

def _log_flusher_thread_wrapper():
    try:
        _auto_cleanup_old_logs()
    except Exception as e:
        print(f"[log_cleanup] error: {e}")
    _log_flusher_thread()

def append_to_log(node_key, data):
    now = datetime.now()
    date_str = now.strftime('%Y-%m-%d')
    server_ts = now.strftime('%Y-%m-%d %H:%M:%S')
    mega_ts = data.get('timestamp', '')

    row = [server_ts, mega_ts, node_key, data.get('location', '')]
    for f in LOG_FIELDS[4:]:
        v = data.get(f, '')
        if isinstance(v, (list, dict)):
            v = ''
        row.append('' if v is None else v)
    key = (node_key, date_str)
    with _log_buffer_lock:
        _log_buffer.setdefault(key, []).append(row)

    wifi_events = data.get('wifi_events', [])
    if isinstance(wifi_events, list) and wifi_events:
        try:
            idx_status  = LOG_FIELDS.index('wifi_status')
            idx_rsn     = LOG_FIELDS.index('wifi_disc_reason')
            idx_rsn_str = LOG_FIELDS.index('wifi_disc_reason_str')
            idx_dur     = LOG_FIELDS.index('wifi_down_duration_s')
            idx_event   = LOG_FIELDS.index('wifi_event')
            idx_seq     = LOG_FIELDS.index('wifi_event_seq')
        except ValueError:
            return
        for ev in wifi_events:
            if not isinstance(ev, dict):
                continue
            ev_row = [server_ts, mega_ts, node_key, data.get('location', '')]
            for _ in LOG_FIELDS[4:]:
                ev_row.append('')
            ev_row[idx_status]  = data.get('wifi_status', '')
            ev_row[idx_rsn]     = ev.get('reason', '')
            ev_row[idx_rsn_str] = ev.get('reason_str', '')
            ev_row[idx_dur]     = ''
            ev_row[idx_event]   = ev.get('type_str', '')
            ev_row[idx_seq]     = ev.get('seq', '')
            with _log_buffer_lock:
                _log_buffer.setdefault(key, []).append(ev_row)

# ============================================================
#  IP / HOSTNAME mDNS TIAP NODE FISIK
# ============================================================
_ESP_HOSTNAMES = {
    'mega1': 'esp32ground.local',
    'mega2': 'esp32torenlt5.local',
    'mega3': 'esp32torensupplycoating.local',
    'mega4': 'esp32torensoftener.local',
    'dk1': 'esp32devkit.local',
    'mega5': 'toren_ro.local',
    'mega6': 'toren_dmin.local',
    'ext_flow': 'esp32extflow.local',
}

_node_last_ip = {}

class _EspAddrMap(dict):
    def get(self, key, default=None):
        return _node_last_ip.get(key) or dict.get(self, key, default)
    def items(self):
        return [(k, self.get(k)) for k in dict.keys(self)]

ESP_IPS = _EspAddrMap(_ESP_HOSTNAMES)

NODES_CONFIG = {
    'mega1':    {'name': 'GROUND TANK (Mega + ESP32-C3)',     'location': 'GROUND_TANK',           'type': 'ground'},
    'mega2':    {'name': 'TOREN LANTAI 5 (Mega + ESP32)',     'location': 'TOREN_LANTAI_5',        'type': 'toren_lt5'},
    'dk1':      {'name': 'TOREN TOILET LT 5 (ESP32 DevKit)',  'location': 'TOREN_TOILET_DK',       'type': 'toilet_dk'},
    'mega3':    {'name': 'TOREN SUPPLY COATING (ESP32 DEVKIT)',   'location': 'TOREN_SUPPLY_COATING',  'type': 'toren'},
    'mega4':    {'name': 'TOREN SOFTENER (ESP32-S3)',         'location': 'TOREN_SOFTENER',        'type': 'toren_softener'},
    'mega5':    {'name': 'TOREN RO (ESP32 DevKit)',           'location': 'TOREN_RO',              'type': 'toren_softener'},
    'mega6':    {'name': 'TOREN DMIN (ESP32-S3)',             'location': 'TOREN_DMIN',            'type': 'toren_softener'},
    'ext_flow': {'name': 'SOFTENER+RO OUTLET (ESP32 DevKit)', 'location': 'SOFTENER_RO_OUTLET_EXT','type': 'flow_ext'}
}

# ============================================================
#  SCHEDULER SYNC MALAM (SD DEVICE -> SERVER)
# ============================================================
def _sync_one_node_one_date(node_key, date_str):
    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return {'status': 'skip', 'message': f'IP {node_key} tidak ada di ESP_IPS'}

    url = f"http://{esp_ip}:80/download-log?date={date_str}"
    try:
        resp = requests.get(url, timeout=AUTO_SYNC_TIMEOUT_SEC)
    except requests.exceptions.Timeout:
        return {'status': 'error', 'message': f'timeout {AUTO_SYNC_TIMEOUT_SEC}s'}
    except requests.exceptions.RequestException as e:
        return {'status': 'error', 'message': f'request gagal: {e}'}

    if resp.status_code == 404:
        return {'status': 'skip', 'message': 'file tidak ada (hari itu kosong)'}
    if resp.status_code == 503:
        return {'status': 'skip', 'message': 'SD device tidak terdeteksi'}
    if resp.status_code != 200:
        return {'status': 'error', 'message': f'HTTP {resp.status_code}'}

    content_len = len(resp.content)
    max_bytes = AUTO_SYNC_MAX_FILE_MB * 1024 * 1024
    if content_len > max_bytes:
        return {'status': 'error', 'message': f'file > {AUTO_SYNC_MAX_FILE_MB}MB ({content_len} bytes)'}

    try:
        text = resp.content.decode('utf-8')
    except UnicodeDecodeError:
        text = resp.content.decode('latin-1')

    lines = text.splitlines()
    if len(lines) < 2:
        return {'status': 'skip', 'message': 'file kosong (header saja)'}

    header = lines[0].split(',')
    ts_idx = 0
    for i, h in enumerate(header):
        if h.strip().lower() in ('timestamp', 'timestamp_mega'):
            ts_idx = i
            break

    log_file = _log_file_for(node_key, date_str)
    existing_ts = set()
    if os.path.isfile(log_file):
        try:
            with open(log_file, 'r', encoding='utf-8') as f:
                reader = csv.reader(f)
                next(reader, None)
                for r in reader:
                    if len(r) > 1:
                        existing_ts.add(r[1])
        except OSError:
            pass

    file_exists = os.path.isfile(log_file)
    merged = 0
    skipped = 0
    try:
        with open(log_file, 'a', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            if not file_exists:
                writer.writerow(LOG_FIELDS)
            for line in lines[1:]:
                if len(line) < 10:
                    continue
                cols = line.split(',')
                if len(cols) <= ts_idx:
                    continue
                ts = cols[ts_idx]
                if ts in existing_ts:
                    skipped += 1
                    continue
                row = [datetime.now().strftime('%Y-%m-%d %H:%M:%S'), ts,
                       node_key, NODES_CONFIG[node_key]['location']]
                for v in cols[1:len(LOG_FIELDS)-3]:
                    row.append(v)
                while len(row) < len(LOG_FIELDS):
                    row.append('')
                writer.writerow(row)
                merged += 1
    except OSError as e:
        return {'status': 'error', 'message': f'gagal tulis log: {e}'}

    return {'status': 'success', 'merged': merged, 'skipped': skipped}

def _sync_one_node_all_dates(node_key):
    today = datetime.now().date()
    detail = {}
    total_merged = 0
    for i in range(AUTO_SYNC_LOOKBACK_DAYS):
        date_obj = today - timedelta(days=i)
        date_str = date_obj.strftime('%Y-%m-%d')
        result = _sync_one_node_one_date(node_key, date_str)
        detail[date_str] = result
        if result.get('status') == 'success':
            total_merged += result.get('merged', 0)
    return {'node': node_key, 'total_merged': total_merged, 'detail': detail}

def _run_sync_all():
    with _sync_lock:
        if _sync_state['running']:
            return {'status': 'busy', 'message': 'sync sedang berjalan'}
        _sync_state['running'] = True
        _sync_state['last_status'] = 'running'

    try:
        results = {}
        for node_key in AUTO_SYNC_NODES:
            try:
                results[node_key] = _sync_one_node_all_dates(node_key)
            except Exception as e:
                results[node_key] = {'node': node_key, 'error': str(e)}

        all_ok = all(
            isinstance(r, dict) and 'error' not in r
            for r in results.values()
        )
        _sync_state['last_run'] = datetime.now().isoformat()
        _sync_state['last_status'] = 'success' if all_ok else 'partial'
        _sync_state['last_detail'] = results

        total = sum(r.get('total_merged', 0) for r in results.values() if isinstance(r, dict))
        add_event("INFO", f"Sync malam selesai: {len(results)} node, {total} baris baru", 'system')
        print(f"[sync] Selesai: {results}")
        return {'status': 'success', 'results': results}
    except Exception as e:
        _sync_state['last_status'] = 'error'
        _sync_state['last_detail'] = {'error': str(e)}
        print(f"[sync] Error: {e}")
        return {'status': 'error', 'message': str(e)}
    finally:
        with _sync_lock:
            _sync_state['running'] = False
            now = datetime.now()
            next_run = now.replace(hour=AUTO_SYNC_HOUR, minute=AUTO_SYNC_MINUTE,
                                    second=0, microsecond=0)
            if next_run <= now:
                next_run += timedelta(days=1)
            _sync_state['next_run'] = next_run.isoformat()

def _sync_scheduler_thread():
    now = datetime.now()
    next_run = now.replace(hour=AUTO_SYNC_HOUR, minute=AUTO_SYNC_MINUTE,
                            second=0, microsecond=0)
    if next_run <= now:
        next_run += timedelta(days=1)
    _sync_state['next_run'] = next_run.isoformat()

    last_run_date = None
    while True:
        try:
            time.sleep(60)
            if not ENABLE_AUTO_SYNC:
                continue
            now = datetime.now()
            if (now.hour == AUTO_SYNC_HOUR and
                    now.minute < 5 and
                    last_run_date != now.date()):
                print(f"[sync] Trigger auto-sync jam {now.strftime('%H:%M')}")
                _run_sync_all()
                last_run_date = now.date()
        except Exception as e:
            print(f"[sync_scheduler] error: {e}")

# ============================================================
#  KONFIGURASI PERSISTEN (Settings page)
# ============================================================
CONFIG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dashboard_config.json')
config_lock = threading.Lock()

DEFAULT_SETTINGS_PASSWORD = "0000"

def _default_telegram_node_cfg():
    return {'enabled': False, 'bot_token': '', 'chat_id': ''}

def _default_telegram_nodes(seed=None):
    base = seed if seed else _default_telegram_node_cfg()
    return {key: dict(base) for key in TELEGRAM_TARGETS}

def load_app_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, 'r') as f:
                cfg = json.load(f)
                cfg.setdefault('settings_password_hash', hashlib.sha256(DEFAULT_SETTINGS_PASSWORD.encode()).hexdigest())
                if 'telegram_nodes' not in cfg:
                    legacy_seed = {
                        'enabled': cfg.get('telegram_enabled', False),
                        'bot_token': cfg.get('telegram_bot_token', ''),
                        'chat_id': cfg.get('telegram_chat_id', '')
                    }
                    cfg['telegram_nodes'] = _default_telegram_nodes(legacy_seed)
                else:
                    for key in TELEGRAM_TARGETS:
                        cfg['telegram_nodes'].setdefault(key, _default_telegram_node_cfg())
                cfg.pop('telegram_enabled', None)
                cfg.pop('telegram_bot_token', None)
                cfg.pop('telegram_chat_id', None)
                return cfg
        except (json.JSONDecodeError, OSError):
            pass
    return {
        'settings_password_hash': hashlib.sha256(DEFAULT_SETTINGS_PASSWORD.encode()).hexdigest(),
        'telegram_nodes': _default_telegram_nodes()
    }

def save_app_config(cfg):
    with open(CONFIG_FILE, 'w') as f:
        json.dump(cfg, f, indent=2)

def _log_only(event_type, message):
    event = {'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'), 'type': event_type, 'message': message}
    event_history.append(event)
    print(f"[{event['timestamp']}] {event_type}: {message}")

TELEGRAM_COOLDOWN_SECONDS = 120
_last_telegram_sent_at = {}
_telegram_cooldown_lock = threading.Lock()

def _parse_chat_ids(raw):
    """Field chat_id boleh berisi satu atau beberapa ID dipisah koma/titik koma,
    mis. "123456789, -1001234567890" (akun pribadi + grup)."""
    return [c.strip() for c in str(raw or '').replace(';', ',').split(',') if c.strip()]

def _send_telegram_blocking(node_key, message):
    cfg = app_config.get('telegram_nodes', {}).get(node_key, {})
    token = cfg.get('bot_token', '')
    chat_ids = _parse_chat_ids(cfg.get('chat_id', ''))
    if not token or not chat_ids:
        return
    # Satu request sendMessage per chat_id; kegagalan satu tujuan tidak menghentikan yang lain
    for chat_id in chat_ids:
        try:
            resp = requests.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={'chat_id': chat_id, 'text': message},
                timeout=5
            )
            if resp.status_code != 200:
                _log_only("TELEGRAM_FAIL", f"[{node_key}] Telegram menolak pesan ke {chat_id} (HTTP {resp.status_code}): {resp.text[:150]}")
        except requests.exceptions.RequestException as e:
            _log_only("TELEGRAM_FAIL", f"[{node_key}] Gagal kirim Telegram ke {chat_id}: {e}")

def send_telegram_message(node_key, message, force=False):
    cfg = app_config.get('telegram_nodes', {}).get(node_key, {})
    if not cfg.get('enabled'):
        return
    now = datetime.now()
    with _telegram_cooldown_lock:
        last_sent = _last_telegram_sent_at.get(node_key)
        if (not force) and last_sent and (now - last_sent).total_seconds() < TELEGRAM_COOLDOWN_SECONDS:
            remaining = int(TELEGRAM_COOLDOWN_SECONDS - (now - last_sent).total_seconds())
            _log_only("TELEGRAM_SUPPRESSED", f"[{node_key}] Notifikasi ditahan {remaining}s lagi (cooldown, kemungkinan flapping) -> {message}")
            return
        _last_telegram_sent_at[node_key] = now
    threading.Thread(target=_send_telegram_blocking, args=(node_key, message), daemon=True).start()

TELEGRAM_TARGETS = list(NODES_CONFIG.keys()) + ['system']   # [V13_39] mega3 sekarang punya Telegram sendiri
app_config = load_app_config()

OFFLINE_THRESHOLD_SECONDS = 150

current_data = {}
event_history = deque(maxlen=200)
data_lock = threading.Lock()

for node_id in NODES_CONFIG:
    if node_id == 'ext_flow':
        continue
    current_data[node_id] = {
        'connected': False, 'last_update': None, 'gl': 0,
        'wifi_rssi': None,
        'wifi_disc_count_today': 0,
        'wifi_disc_count_week': 0,
        'wifi_disc_count_total': 0,
        'wifi_down_total_s': 0,
        'wifi_rssi_min': 0,
        'wifi_rssi_avg': 0,
        'sensor_active': 1, 'error_sensor1': 0, 'error_sensor2': 0,
        'flow_a': 0, 'flow_b': 0, 'flow_c': 0,
        'toren_kosong': 0,
        'pump_sub': 0, 'pump_tr_a': 0, 'pump_tr_b': 0,
        'sub_ctrl': '', 'sub_radar_fault': 0, 'relay_seri_sub_open': 0,
        'error_flow_a': 0, 'error_flow_b': 0, 'error_flow_c': 0,
        'state_a': 'NORM', 'state_b': 'NORM',
        'retry_a': 0, 'retry_b': 0,
        'perm_a': 0, 'perm_b': 0,
        'both_fail': 0,
        'mode': 'AUTO',
        'error_active': 0,
        'error_messages': '',
        'buzzer_enabled': 1,
        'high_level': 200, 'low_level': 70, 'safe_level': 50,
        'location': NODES_CONFIG[node_id]['location'],
        'type': NODES_CONFIG[node_id]['type'],
        'ground_level': -1,
        'flow_tr_lab_a': 0, 'flow_tr_lab_b': 0,
        'flow_lpm': 0.0,
        'volume_total_l': 0.0, 'volume_today_l': 0.0, 'volume_avg_daily_l': None, 'volume_avg_days': 0,
        'pump_tr_lab_a': 0, 'pump_tr_lab_b': 0,
        'error_flow_tr_lab_a': 0, 'error_flow_tr_lab_b': 0,
        'state_tr_lab_a': 'NORM', 'state_tr_lab_b': 'NORM',
        'retry_tr_lab_a': 0, 'retry_tr_lab_b': 0,
        'perm_tr_lab_a': 0, 'perm_tr_lab_b': 0,
        'box_temp': 0.0, 'fan_on': 0, 'fan_threshold': 35.0,
        'esp32_temp': 0.0,
        'esp32_temp_ok': 0,
        'esp32_fan_on': 0,
        'esp32_fan_mode': 'AUTO',
        'esp32_fan_threshold': 55.0,
        'esp32_temp_alarm': 0,
        'esp32_temp_alarm_ack': 0,
        'esp32_temp_alarm_th': 60.0,
        'flow_soft_a': 0, 'flow_soft_b': 0,
        'pump_soft_a': 0, 'pump_soft_b': 0,
        'error_flow_soft_a': 0, 'error_flow_soft_b': 0,
        'state_soft_a': 'NORM', 'state_soft_b': 'NORM',
        'retry_soft_a': 0, 'retry_soft_b': 0,
        'perm_soft_a': 0, 'perm_soft_b': 0,
        'safety_lockout': 0,
        'level_safety': 40,
        'flow_soft_c': 0, 'flow_soft_d': 0,
        'pump_soft_c': 0, 'pump_soft_d': 0,
        'error_flow_soft_c': 0, 'error_flow_soft_d': 0,
        'state_soft_c': 'NORM', 'state_soft_d': 'NORM',
        'retry_soft_c': 0, 'retry_soft_d': 0,
        'perm_soft_c': 0, 'perm_soft_d': 0,
        'dipping_demand': 0,
        'solenoid_on': 0, 'level_step': 0,
        'ext_lockout_active': 0,
        'flow1': 0, 'flow2': 0,
        'thr1_dk': 20.0, 'thr2_dk': 20.0,
        'pump_pompa_a': 0, 'pump_pompa_b': 0,
        'state_pompa_a': 'NORM', 'state_pompa_b': 'NORM',
        'retry_pompa_a': 0, 'retry_pompa_b': 0,
        'perm_pompa_a': 0, 'perm_pompa_b': 0,
        'weak_pompa_a': 0, 'weak_pompa_b': 0,
        'flow3': 0, 'flow4': 0,
        'thr3_dk': 20.0, 'thr4_dk': 20.0,
        'flow_alarm3': 0, 'flow_alarm4': 0,
        'us_distance_cm': -1,
        'water_level_cm': -1,
        'water_level_pct': -1,
        'us_active_sensor': 0,
        'us1_ok': 1, 'us2_ok': 1,
        'us_both_fail': 0,
        'high_level_dk': 90.0,
        'low_level_dk': 40.0,
        'critical_level_dk': 25.0,
        'dk_alarm_active': 0,
        'dk_alarm_reason': '',
        'dk_ack_pending': 0
    }

current_data['ext_flow'] = {
    'connected': False, 'last_update': None,
    'wifi_rssi': None,
    'location': NODES_CONFIG['ext_flow']['location'],
    'type': NODES_CONFIG['ext_flow']['type'],
    'flow_soft_out': 0.0,
    'sensor_soft_ok': 1,
    'error_flow_soft_out': 0,
    'volume_soft_total_l': 0.0,
    'volume_soft_today_l': 0.0,
    'volume_soft_week_l': 0.0,
    'threshold_soft_l': 10000.0,
    'alarm_soft_active': 0,
    '_baseline_soft_day_l': 0.0, '_baseline_soft_week_l': 0.0,
    '_baseline_soft_day_date': None, '_baseline_soft_week_date': None,
    'flow_ro_out': 0.0,
    'sensor_ro_ok': 1,
    'error_flow_ro_out': 0,
    'volume_ro_total_l': 0.0,
    'volume_ro_today_l': 0.0,
    'volume_ro_week_l': 0.0,
    'threshold_ro_l': 100.0,
    'alarm_ro_active': 0,
    '_baseline_ro_day_l': 0.0, '_baseline_ro_week_l': 0.0,
    '_baseline_ro_day_date': None, '_baseline_ro_week_date': None,
    'esp32_temp': 0.0,
    'esp32_temp_ok': 0,
    'esp32_fan_on': 0,
    'esp32_fan_mode': 'AUTO',
    'esp32_fan_threshold': 55.0,
    'esp32_temp_alarm': 0,
    'esp32_temp_alarm_ack': 0,
    'esp32_temp_alarm_th': 60.0,
    'buzzer_enabled': 1,
    'cutoff_soft_active': 0, 'cutoff_soft_ack': 0,
    'cutoff_ro_active': 0,   'cutoff_ro_ack': 0,
}

def add_event(event_type, message, node_key='system', force_telegram=False):
    event = {'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'), 'type': event_type, 'message': message}
    event_history.append(event)
    print(f"[{event['timestamp']}] {event_type}: {message}")
    if event_type in ('ALARM', 'WARNING', 'ERROR'):
        send_telegram_message(node_key, f"🔔 [{event_type}] {message}", force=force_telegram)

# ============================================================
#  NOTIFIKASI BACKUP RADAR TOREN LT.5 (Mega 1)
# ============================================================
_prev_backup_state = {'state': None, 'radar_fault': False}

def _derive_sub_ctrl(data):
    """[V13_46] Siapa yang mengontrol pompa C (Satelite) saat ini.
    '' = firmware lama (tidak ada data), RADAR / BACKUP / CUT / FAIL / MANUAL.
    Di firmware v24 relay pump_sub (pin 28) HANYA dipakai Mega saat backup,
    sedangkan saat normal pompa dijalankan radar."""
    if 'relay_seri_sub_open' not in data:
        return ''
    if data.get('sub_backup_fail'):
        return 'FAIL'
    if data.get('relay_seri_sub_open'):
        return 'CUT'
    if data.get('pump_sub'):
        return 'MANUAL' if str(data.get('mode', 'AUTO')) == 'MANUAL' else 'BACKUP'
    return 'RADAR'

def _check_backup_transition(data):
    state = str(data.get('override_state', '') or '')
    if not state:
        return
    errs = str(data.get('error_messages', '') or '')
    radar_fault = ('RADAR_STUCK_OFF' in errs) or ('RADAR_STUCK_ON' in errs)
    prev = _prev_backup_state['state']
    prev_fault = _prev_backup_state['radar_fault']
    _prev_backup_state['state'] = state
    _prev_backup_state['radar_fault'] = radar_fault
    if prev is None:
        return

    if state != prev:
        if state in ('POMPA_A ON', 'POMPA_B ON', 'RADAR_KONSLET') and prev in ('NORMAL', 'FAIL_PASS', 'RADAR_TERPUTUS', 'EMERGENCY') and radar_fault:
            kind = 'tidak menyalakan pompa' if 'RADAR_STUCK_OFF' in errs else 'tidak mematikan pompa (toren penuh)'
            add_event('ALARM', f"RADAR TOREN LT.5 BERMASALAH - radar {kind}. Sistem backup mengambil alih. Segera perbaiki radar.", 'mega1', force_telegram=True)
        elif state == 'RADAR_TERPUTUS':
            add_event('ALARM', "BACKUP GAGAL - radar bermasalah dan kedua pompa tidak mengalir. Kontrol dikembalikan ke radar. Cek pompa/radar SEGERA.", 'mega1', force_telegram=True)
        elif state == 'EMERGENCY':
            add_event('ALARM', "EMERGENCY - Flow pompa A dan B aktif bersamaan. Backup dilepas, kontrol kembali ke radar. Cek relay & wiring.", 'mega1', force_telegram=True)
        elif state == 'FAIL_PASS':
            add_event('WARNING', "Backup radar nonaktif sementara - data level Toren Lt.5 tidak masuk ke Ground Tank (cek Mega 2 / jaringan).", 'mega1')
        elif state == 'NORMAL' and prev in ('A_RUN', 'B_RUN', 'RADAR_KONSLET', 'RADAR_TERPUTUS', 'EMERGENCY', 'POMPA_A ON', 'POMPA_B ON'):
            add_event('INFO', "Backup selesai - kontrol dikembalikan ke radar" + (" (radar masih perlu diperbaiki)" if radar_fault else "") + ".", 'mega1')
        elif state == 'NORMAL' and prev == 'FAIL_PASS':
            add_event('INFO', "Data Toren Lt.5 kembali masuk - backup radar aktif lagi.", 'mega1')

    if prev_fault and not radar_fault:
        add_event('INFO', "RADAR TOREN LT.5 NORMAL KEMBALI - radar terbukti menyalakan dan mematikan pompa sendiri.", 'mega1', force_telegram=True)

_prev_alarm_state = {}
_prev_alarm_message = {}

# [V13_41] Suhu naik sampai kipas menyala BUKAN alarm -> tidak kirim Telegram.
# Telegram hanya dikirim saat alarm overheat (esp32_temp_alarm atau token OVERHEAT).
# Token error_messages yang berkaitan suhu/kipas (tanpa kata OVERHEAT) disaring.
_FAN_TEMP_TOKEN_RE = re.compile(r'FAN|KIPAS|TEMP|SUHU|PANAS|HOT|COOL(?!DOWN)', re.I)

def _split_fan_only_errors(raw):
    """Pisahkan error_messages jadi (token_nyata, token_kipas_saja)."""
    real, fan_only = [], []
    for part in [p.strip() for p in str(raw or '').split(',') if p.strip()]:
        if _FAN_TEMP_TOKEN_RE.search(part) and 'OVERHEAT' not in part.upper():
            fan_only.append(part)
        else:
            real.append(part)
    return real, fan_only

ESP32_ALARM_HYSTERESIS_C = 2.0   # sama dengan teks "menunggu suhu turun ke th-2" di dashboard

def _esp32_overheat_effective(node_data):
    """True hanya kalau alarm overheat BENAR-BENAR terjadi: flag alarm dari ESP32 aktif
    DAN suhu >= (ambang alarm - hysteresis). Kalau firmware ESP32 menyalakan flag alarm
    pada ambang kipas (suhu masih di bawah ambang alarm), Telegram tidak dikirim."""
    if not node_data.get('esp32_temp_alarm'):
        return False
    try:
        th = float(node_data.get('esp32_temp_alarm_th') or 0)
        temp = float(node_data.get('esp32_temp') or 0)
    except (TypeError, ValueError):
        return True   # data aneh -> jangan telan alarm
    if th <= 0 or not node_data.get('esp32_temp_ok', 1):
        return True
    return temp >= (th - ESP32_ALARM_HYSTERESIS_C)

def check_node_alarm_transition(node_key, node_data):
    _overheat = _esp32_overheat_effective(node_data)
    _raw_err = node_data.get('error_messages') or ''
    _real_errs, _fan_errs = _split_fan_only_errors(_raw_err)
    # error_active dihitung alarm kecuali SEMUA pesannya hanya soal kipas/suhu
    _error_active_effective = bool(node_data.get('error_active')) and not (_fan_errs and not _real_errs)
    is_alarm = bool(
        _error_active_effective or
        node_data.get('dk_alarm_active') or
        node_data.get('safety_lockout') or
        node_data.get('both_fail') or
        node_data.get('ext_lockout_active') or
        node_data.get('perm_a') or node_data.get('perm_b') or
        node_data.get('perm_soft_a') or node_data.get('perm_soft_b') or
        node_data.get('perm_soft_c') or node_data.get('perm_soft_d') or
        node_data.get('perm_tr_lab_a') or node_data.get('perm_tr_lab_b') or
        _overheat
    )
    was_alarm = _prev_alarm_state.get(node_key, False)
    if _overheat:
        reason = f"PANEL PANAS - suhu {node_data.get('esp32_temp', 0):.1f}°C"
    else:
        raw = ', '.join(_real_errs) if _raw_err else (node_data.get('dk_alarm_reason') or '')
        if raw:
            translated = translate_error(raw)
            reason = ', '.join([t['judul'] for t in translated]) if translated else raw
        else:
            reason = 'Error terdeteksi'
    prev_reason = _prev_alarm_message.get(node_key, '')
    name = NODES_CONFIG.get(node_key, {}).get('name', node_key)

    if is_alarm and (not was_alarm or reason != prev_reason):
        add_event("ALARM", f"{name}: {reason}", node_key)
    elif was_alarm and not is_alarm:
        add_event("INFO", f"{name}: kondisi kembali normal", node_key)

    _prev_alarm_state[node_key] = is_alarm
    _prev_alarm_message[node_key] = reason if is_alarm else ''

# [V13_37] Notifikasi OFFLINE ditahan (debounce): node dianggap offline setelah
# OFFLINE_THRESHOLD_SECONDS tanpa data, lalu Telegram baru dikirim kalau masih
# offline OFFLINE_NOTIFY_AFTER_S detik berikutnya. Putus-nyambung singkat tidak
# memicu notifikasi. Node yang belum pernah online tidak dinotifikasi.
OFFLINE_NOTIFY_AFTER_S = 60
_prev_connected_state = {}
_offline_since = {}
_offline_notified = {}
_seen_online = set()

def check_node_connectivity_transition(node_key, is_connected):
    name = NODES_CONFIG.get(node_key, {}).get('name', node_key)
    now = datetime.now()
    _prev_connected_state[node_key] = is_connected
    if is_connected:
        if _offline_notified.get(node_key):
            add_event("INFO", f"{name}: ONLINE kembali", node_key)
        _offline_since.pop(node_key, None)
        _offline_notified[node_key] = False
        _seen_online.add(node_key)
        return
    if node_key not in _seen_online:
        return
    since = _offline_since.setdefault(node_key, now)
    elapsed = (now - since).total_seconds()
    if not _offline_notified.get(node_key) and elapsed >= OFFLINE_NOTIFY_AFTER_S:
        _offline_notified[node_key] = True
        total_min = int(elapsed + OFFLINE_THRESHOLD_SECONDS) // 60
        add_event("WARNING", f"{name}: OFFLINE - tidak ada data masuk > {total_min} menit", node_key)

def _connectivity_watchdog():
    while True:
        time.sleep(5)
        try:
            now = datetime.now()
            with data_lock:
                for node_key, node_data in current_data.items():
                    if node_data.get('last_update'):
                        try:
                            last_update_time = datetime.fromisoformat(node_data['last_update'])
                            seconds_since = (now - last_update_time).total_seconds()
                            is_connected = seconds_since <= OFFLINE_THRESHOLD_SECONDS
                        except (ValueError, TypeError):
                            is_connected = False
                    else:
                        is_connected = False
                    node_data['connected'] = is_connected
                    check_node_connectivity_transition(node_key, is_connected)
        except Exception as e:
            print(f"[connectivity_watchdog] error: {e}")

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('authenticated'):
            if request.path.startswith('/api/'):
                return jsonify({'status': 'error', 'message': 'Login required'}), 401
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated_function

def settings_login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('settings_authenticated'):
            if request.path.startswith('/api/'):
                return jsonify({'status': 'error', 'message': 'Settings login required'}), 401
            return redirect(url_for('settings_page'))
        return f(*args, **kwargs)
    return decorated_function

@app.route('/')
def login_page():
    if session.get('authenticated'):
        return redirect(url_for('dashboard'))
    return render_template('login.html')

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html')

@app.route('/overview')
def overview():
    return render_template('overview.html')

@app.route('/settings')
@login_required
def settings_page():
    return render_template('settings.html')

@app.route('/api/settings/auth/login', methods=['POST'])
@login_required
def settings_auth_login():
    data = request.json or {}
    password = data.get('password', '')
    if hashlib.sha256(password.encode()).hexdigest() == app_config.get('settings_password_hash'):
        session['settings_authenticated'] = True
        add_event("INFO", "Settings page unlocked")
        return jsonify({'status': 'success'})
    add_event("WARNING", "Percobaan login Settings gagal")
    return jsonify({'status': 'error', 'message': 'Password Settings salah'}), 401

@app.route('/api/settings/auth/logout', methods=['POST'])
@login_required
def settings_auth_logout():
    session.pop('settings_authenticated', None)
    return jsonify({'status': 'success'})

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    password = data.get('password', '')
    if hashlib.sha256(password.encode()).hexdigest() == PASSWORD_HASH:
        session.permanent = True
        session['authenticated'] = True
        session['username'] = 'operator'
        add_event("INFO", "User logged in")
        return jsonify({'status': 'success'})
    add_event("WARNING", "Failed login attempt")
    return jsonify({'status': 'error', 'message': 'Invalid password'}), 401

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    add_event("INFO", "User logged out")
    return jsonify({'status': 'success'})

def _build_live_payload():
    with data_lock:
        now = datetime.now()
        for node_key, node_data in current_data.items():
            if node_data.get('last_update'):
                try:
                    last_update_time = datetime.fromisoformat(node_data['last_update'])
                    seconds_since = (now - last_update_time).total_seconds()
                    node_data['connected'] = seconds_since <= OFFLINE_THRESHOLD_SECONDS
                except (ValueError, TypeError):
                    node_data['connected'] = False
            else:
                node_data['connected'] = False

        return {
            'nodes': current_data,
            'history': list(event_history),
            'last_update': now.strftime('%H:%M:%S')
        }

@app.route('/api/data', methods=['GET'])
@login_required
def get_data():
    return jsonify(_build_live_payload())

@app.route('/api/public_data', methods=['GET'])
def get_public_data():
    return jsonify(_build_live_payload())

def _track_node_offline_gap(node_key, now):
    """Catat lama node tidak mengirim data (penyebab apa pun: WiFi putus,
    listrik mati, reboot). Dipanggil di receive_data SEBELUM last_update diganti.
    Harus dipanggil di dalam data_lock."""
    cd = current_data[node_key]
    today = now.strftime('%Y-%m-%d')
    if cd.get('node_offline_date') != today:
        cd['node_offline_date'] = today
        cd['node_offline_today_s'] = 0
        cd['node_offline_today_count'] = 0
    prev = cd.get('last_update')
    if not prev:
        return
    try:
        gap = (now - datetime.fromisoformat(prev)).total_seconds()
    except (ValueError, TypeError):
        return
    if gap > OFFLINE_THRESHOLD_SECONDS:
        cd['node_offline_today_s'] += int(gap)
        cd['node_offline_today_count'] += 1

# ============================================================
#  [V13_42] VOLUME HARIAN MEGA 2 (flowmeter YF-DN40)
#  Mega kirim volume_total_l (akumulasi sejak boot). Server menghitung
#  selisih antar paket -> volume per hari, disimpan ke file (tahan restart).
#  Reboot Mega (total turun) terdeteksi otomatis: selisih = nilai baru.
# ============================================================
FLOW_DAILY_FILE = os.path.join(LOG_DIR, 'mega2_flow_daily.json')
FLOW_AVG_DAYS = 7          # rata-rata dari N hari terakhir (hari lengkap, tanpa hari ini)
FLOW_DAILY_KEEP_DAYS = 400
_flow_daily = {}
_flow_last_total = None
_flow_last_save = 0.0
_flow_daily_lock = threading.Lock()

def _flow_daily_load():
    global _flow_daily, _flow_last_total
    try:
        with open(FLOW_DAILY_FILE, 'r', encoding='utf-8') as f:
            j = json.load(f)
        with _flow_daily_lock:
            _flow_daily = {str(k): float(v) for k, v in (j.get('days') or {}).items()}
            lt = j.get('last_total')
            _flow_last_total = float(lt) if lt is not None else None
    except FileNotFoundError:
        pass
    except Exception as e:
        print(f'[flow_daily] gagal muat file: {e}')

def _flow_daily_save(force=False):
    global _flow_last_save
    now = time.time()
    with _flow_daily_lock:
        if not force and now - _flow_last_save < 30:
            return
        _flow_last_save = now
        snap = {'days': dict(_flow_daily), 'last_total': _flow_last_total}
    try:
        tmp = FLOW_DAILY_FILE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(snap, f)
        os.replace(tmp, FLOW_DAILY_FILE)
    except Exception as e:
        print(f'[flow_daily] gagal simpan file: {e}')

def _flow_daily_stats():
    """(volume_hari_ini_L, rata2_harian_L atau None, jumlah_hari_dipakai). Panggil di dalam _flow_daily_lock."""
    today = datetime.now().date()
    today_s = today.strftime('%Y-%m-%d')
    cutoff_s = (today - timedelta(days=FLOW_AVG_DAYS)).strftime('%Y-%m-%d')
    vals = [v for k, v in _flow_daily.items() if cutoff_s <= k < today_s]
    avg = round(sum(vals) / len(vals), 1) if vals else None
    return round(_flow_daily.get(today_s, 0.0), 1), avg, len(vals)

def _flow_daily_update(total_l):
    """Dipanggil tiap paket mega2. Return (hari_ini, rata2, n_hari)."""
    global _flow_last_total
    today_s = datetime.now().strftime('%Y-%m-%d')
    with _flow_daily_lock:
        if _flow_last_total is None:
            delta = 0.0                      # paket pertama: baru set baseline
        elif total_l >= _flow_last_total:
            delta = total_l - _flow_last_total
        else:
            delta = total_l                  # total turun = Mega reboot
        _flow_last_total = total_l
        if delta > 0:
            _flow_daily[today_s] = _flow_daily.get(today_s, 0.0) + delta
            old = (datetime.now() - timedelta(days=FLOW_DAILY_KEEP_DAYS)).strftime('%Y-%m-%d')
            for k in [k for k in _flow_daily if k < old]:
                del _flow_daily[k]
        result = _flow_daily_stats()
    if delta > 0:
        _flow_daily_save()
    return result

# ============================================================
#  [V13_43] VOLUME HARIAN MEGA 6 / TOREN DMIN (2 flowmeter YF-DN40: IN & OUT)
# ============================================================
class _FlowDailyTracker:
    def __init__(self, filename):
        self.file = os.path.join(LOG_DIR, filename)
        self.days = {}
        self.last_total = None
        self.last_save = 0.0
        self.lock = threading.Lock()
        try:
            with open(self.file, 'r', encoding='utf-8') as f:
                j = json.load(f)
            self.days = {str(k): float(v) for k, v in (j.get('days') or {}).items()}
            lt = j.get('last_total')
            self.last_total = float(lt) if lt is not None else None
        except FileNotFoundError:
            pass
        except Exception as e:
            print(f'[flow_daily:{filename}] gagal muat file: {e}')

    def update(self, total_l):
        """Return (hari_ini_L, rata2_harian_L atau None)."""
        now = datetime.now()
        today_s = now.strftime('%Y-%m-%d')
        with self.lock:
            if self.last_total is None:
                delta = 0.0
            elif total_l >= self.last_total:
                delta = total_l - self.last_total
            else:
                delta = total_l              # total turun = ESP32 reboot
            self.last_total = total_l
            if delta > 0:
                self.days[today_s] = self.days.get(today_s, 0.0) + delta
                old = (now - timedelta(days=FLOW_DAILY_KEEP_DAYS)).strftime('%Y-%m-%d')
                for k in [k for k in self.days if k < old]:
                    del self.days[k]
            cutoff_s = (now.date() - timedelta(days=FLOW_AVG_DAYS)).strftime('%Y-%m-%d')
            vals = [v for k, v in self.days.items() if cutoff_s <= k < today_s]
            avg = round(sum(vals) / len(vals), 1) if vals else None
            result = (round(self.days.get(today_s, 0.0), 1), avg)
            do_save = delta > 0 and (time.time() - self.last_save >= 30)
            if do_save:
                self.last_save = time.time()
                snap = {'days': dict(self.days), 'last_total': self.last_total}
        if do_save:
            try:
                tmp = self.file + '.tmp'
                with open(tmp, 'w', encoding='utf-8') as f:
                    json.dump(snap, f)
                os.replace(tmp, self.file)
            except Exception as e:
                print(f'[flow_daily] gagal simpan {self.file}: {e}')
        return result

_dmin_flow_in = _FlowDailyTracker('mega6_in_flow_daily.json')
_dmin_flow_out = _FlowDailyTracker('mega6_out_flow_daily.json')

@app.route('/api/data', methods=['POST'])
def receive_data():
    if not request.is_json:
        return jsonify({'status': 'error'}), 400
    data = request.json
    location = data.get('location', '')
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == location:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error'}), 404

    if request.remote_addr and not request.remote_addr.startswith('127.') and request.remote_addr != '::1':
        _node_last_ip[node_key] = request.remote_addr

    append_to_log(node_key, data)

    with data_lock:
        _now_rx = datetime.now()
        _track_node_offline_gap(node_key, _now_rx)
        current_data[node_key]['connected'] = True
        current_data[node_key]['last_update'] = _now_rx.isoformat()
        if 'wifi_rssi' in data:
            current_data[node_key]['wifi_rssi'] = data.get('wifi_rssi')
        for f in ('wifi_disc_count_today', 'wifi_disc_count_week',
                  'wifi_disc_count_total', 'wifi_down_total_s',
                  'wifi_rssi_min', 'wifi_rssi_avg'):
            if f in data:
                current_data[node_key][f] = data.get(f)
        check_node_connectivity_transition(node_key, True)
        current_data[node_key]['gl'] = data.get('gl', 0)
        current_data[node_key]['sensor_active'] = data.get('sensor_active', 1)
        current_data[node_key]['error_sensor1'] = data.get('error_sensor1', 0)
        current_data[node_key]['error_sensor2'] = data.get('error_sensor2', 0)
        current_data[node_key]['flow_a'] = data.get('flow_a', 0)
        current_data[node_key]['flow_b'] = data.get('flow_b', 0)
        current_data[node_key]['flow_c'] = data.get('flow_c', 0)
        current_data[node_key]['toren_kosong'] = data.get('toren_kosong', 0)
        current_data[node_key]['pump_sub'] = data.get('pump_sub', 0)
        current_data[node_key]['pump_tr_a'] = data.get('pump_tr_a', 0)
        current_data[node_key]['pump_tr_b'] = data.get('pump_tr_b', 0)
        current_data[node_key]['error_flow_a'] = data.get('error_flow_a', 0)
        current_data[node_key]['error_flow_b'] = data.get('error_flow_b', 0)
        current_data[node_key]['error_flow_c'] = data.get('error_flow_c', 0)
        current_data[node_key]['state_a'] = data.get('state_a', 'NORM')
        current_data[node_key]['state_b'] = data.get('state_b', 'NORM')
        current_data[node_key]['retry_a'] = data.get('retry_a', 0)
        current_data[node_key]['retry_b'] = data.get('retry_b', 0)
        current_data[node_key]['perm_a'] = data.get('perm_a', 0)
        current_data[node_key]['perm_b'] = data.get('perm_b', 0)
        current_data[node_key]['both_fail'] = data.get('both_fail', 0)
        current_data[node_key]['mega_data_age_s'] = data.get('mega_data_age_s')
        if node_key == 'mega1':
            for f in ('toren_lt5_level', 'toren_lt5_valid', 'override_state',
                      'override_reason', 'active_pump', 'relay_seri_open',
                      'relay_paralel_a_closed', 'relay_paralel_b_closed',
                      'flow_switch_a_suspect', 'flow_switch_b_suspect',
                      'retry_max', 'fw_version',
                      'toren_lt5_low', 'toren_lt5_high',
                      'relay_seri_sub_open', 'sub_backup_fail',
                      'sub_radar_off_active', 'sub_radar_on_active'):
                if f in data:
                    current_data[node_key][f] = data.get(f)
            current_data[node_key]['sub_ctrl'] = _derive_sub_ctrl(data)
            current_data[node_key]['sub_radar_fault'] = 1 if (data.get('sub_radar_off_active') or data.get('sub_radar_on_active')) else 0
            _check_backup_transition(data)
        current_data[node_key]['mode'] = data.get('mode', 'AUTO')
        current_data[node_key]['error_active'] = data.get('error_active', 0)
        current_data[node_key]['error_messages'] = data.get('error_messages', '')
        current_data[node_key]['buzzer_enabled'] = data.get('buzzer_enabled', current_data[node_key].get('buzzer_enabled', 1))
        current_data[node_key]['primary_pump'] = data.get('primary_pump', current_data[node_key].get('primary_pump', 'A'))
        current_data[node_key]['high_level'] = data.get('high_level', current_data[node_key].get('high_level', 200))
        current_data[node_key]['low_level'] = data.get('low_level', current_data[node_key].get('low_level', 70))
        current_data[node_key]['safe_level'] = data.get('safe_level', current_data[node_key].get('safe_level', 50))
        if node_key in ('mega1', 'mega2'):
            current_data[node_key]['box_temp'] = data.get('box_temp', current_data[node_key].get('box_temp', 0.0))
            current_data[node_key]['fan_on'] = data.get('fan_on', current_data[node_key].get('fan_on', 0))
            current_data[node_key]['fan_threshold'] = data.get('fan_threshold', current_data[node_key].get('fan_threshold', 35.0))
        if node_key in ESP32_TEMP_SUPPORTED_NODES:
            current_data[node_key]['esp32_temp'] = data.get('esp32_temp', current_data[node_key].get('esp32_temp', 0.0))
            current_data[node_key]['esp32_temp_ok'] = data.get('esp32_temp_ok', current_data[node_key].get('esp32_temp_ok', 0))
            current_data[node_key]['esp32_fan_on'] = data.get('esp32_fan_on', current_data[node_key].get('esp32_fan_on', 0))
            current_data[node_key]['esp32_fan_mode'] = data.get('esp32_fan_mode', current_data[node_key].get('esp32_fan_mode', 'AUTO'))
            current_data[node_key]['esp32_fan_threshold'] = data.get('esp32_fan_threshold', current_data[node_key].get('esp32_fan_threshold', 55.0))
            current_data[node_key]['esp32_temp_alarm'] = data.get('esp32_temp_alarm', current_data[node_key].get('esp32_temp_alarm', 0))
            current_data[node_key]['esp32_temp_alarm_ack'] = data.get('esp32_temp_alarm_ack', current_data[node_key].get('esp32_temp_alarm_ack', 0))
            current_data[node_key]['esp32_temp_alarm_th'] = data.get('esp32_temp_alarm_th', current_data[node_key].get('esp32_temp_alarm_th', 60.0))
        else:
            current_data[node_key]['esp32_temp'] = 0.0
            current_data[node_key]['esp32_temp_ok'] = 0
            current_data[node_key]['esp32_fan_on'] = 0
            current_data[node_key]['esp32_fan_mode'] = 'N/A'
            current_data[node_key]['esp32_fan_threshold'] = 0.0
            current_data[node_key]['esp32_temp_alarm'] = 0
            current_data[node_key]['esp32_temp_alarm_ack'] = 0
            current_data[node_key]['esp32_temp_alarm_th'] = 0.0
        if node_key == 'mega2':
            current_data[node_key]['ground_level'] = data.get('ground_level', -1)
            current_data[node_key]['flow_tr_lab_a'] = data.get('flow_tr_lab_a', 0)
            current_data[node_key]['flow_tr_lab_b'] = data.get('flow_tr_lab_b', 0)
            current_data[node_key]['pump_tr_lab_a'] = data.get('pump_tr_lab_a', 0)
            current_data[node_key]['pump_tr_lab_b'] = data.get('pump_tr_lab_b', 0)
            current_data[node_key]['error_flow_tr_lab_a'] = data.get('error_flow_tr_lab_a', 0)
            current_data[node_key]['error_flow_tr_lab_b'] = data.get('error_flow_tr_lab_b', 0)
            current_data[node_key]['state_tr_lab_a'] = data.get('state_tr_lab_a', 'NORM')
            current_data[node_key]['state_tr_lab_b'] = data.get('state_tr_lab_b', 'NORM')
            current_data[node_key]['retry_tr_lab_a'] = data.get('retry_tr_lab_a', 0)
            current_data[node_key]['retry_tr_lab_b'] = data.get('retry_tr_lab_b', 0)
            current_data[node_key]['perm_tr_lab_a'] = data.get('perm_tr_lab_a', 0)
            current_data[node_key]['perm_tr_lab_b'] = data.get('perm_tr_lab_b', 0)
            # [V13_42] Flowmeter YF-DN40 (1 unit utk Pompa A & B), L/menit
            try:
                current_data[node_key]['flow_lpm'] = float(data.get('flow_lpm', 0) or 0)
            except (TypeError, ValueError):
                current_data[node_key]['flow_lpm'] = 0.0
            _vt = data.get('volume_total_l')
            if _vt is not None:
                try:
                    _vt = float(_vt)
                    _td, _avg, _nd = _flow_daily_update(_vt)
                    current_data[node_key]['volume_total_l'] = _vt
                    current_data[node_key]['volume_today_l'] = _td
                    current_data[node_key]['volume_avg_daily_l'] = _avg
                    current_data[node_key]['volume_avg_days'] = _nd
                except (TypeError, ValueError):
                    pass
        if node_key == 'dk1':
            current_data[node_key]['flow1'] = data.get('flow1', 0)
            current_data[node_key]['flow2'] = data.get('flow2', 0)
            current_data[node_key]['thr1_dk'] = data.get('thr1_dk', current_data[node_key].get('thr1_dk', 20.0))
            current_data[node_key]['thr2_dk'] = data.get('thr2_dk', current_data[node_key].get('thr2_dk', 20.0))
            current_data[node_key]['pump_pompa_a'] = data.get('pump_pompa_a', 0)
            current_data[node_key]['pump_pompa_b'] = data.get('pump_pompa_b', 0)
            current_data[node_key]['state_pompa_a'] = data.get('state_pompa_a', 'NORM')
            current_data[node_key]['state_pompa_b'] = data.get('state_pompa_b', 'NORM')
            current_data[node_key]['retry_pompa_a'] = data.get('retry_pompa_a', 0)
            current_data[node_key]['retry_pompa_b'] = data.get('retry_pompa_b', 0)
            current_data[node_key]['perm_pompa_a'] = data.get('perm_pompa_a', 0)
            current_data[node_key]['perm_pompa_b'] = data.get('perm_pompa_b', 0)
            current_data[node_key]['weak_pompa_a'] = data.get('weak_pompa_a', 0)
            current_data[node_key]['weak_pompa_b'] = data.get('weak_pompa_b', 0)
            current_data[node_key]['flow3'] = data.get('flow3', 0)
            current_data[node_key]['flow4'] = data.get('flow4', 0)
            current_data[node_key]['thr3_dk'] = data.get('thr3_dk', current_data[node_key].get('thr3_dk', 20.0))
            current_data[node_key]['thr4_dk'] = data.get('thr4_dk', current_data[node_key].get('thr4_dk', 20.0))
            current_data[node_key]['flow_alarm3'] = data.get('flow_alarm3', 0)
            current_data[node_key]['flow_alarm4'] = data.get('flow_alarm4', 0)
            current_data[node_key]['us_distance_cm'] = data.get('us_distance_cm', -1)
            current_data[node_key]['water_level_cm'] = data.get('water_level_cm', -1)
            current_data[node_key]['water_level_pct'] = data.get('water_level_pct', -1)
            current_data[node_key]['us_active_sensor'] = data.get('us_active_sensor', 0)
            current_data[node_key]['us1_ok'] = data.get('us1_ok', 1)
            current_data[node_key]['us2_ok'] = data.get('us2_ok', 1)
            current_data[node_key]['us_both_fail'] = data.get('us_both_fail', 0)
            current_data[node_key]['high_level_dk'] = data.get('high_level_dk', current_data[node_key].get('high_level_dk', 90.0))
            current_data[node_key]['low_level_dk'] = data.get('low_level_dk', current_data[node_key].get('low_level_dk', 40.0))
            current_data[node_key]['critical_level_dk'] = data.get('critical_level_dk', current_data[node_key].get('critical_level_dk', 25.0))
            current_data[node_key]['dk_alarm_active'] = data.get('dk_alarm_active', 0)
            current_data[node_key]['dk_alarm_reason'] = data.get('dk_alarm_reason', '')
        if node_key == 'ext_flow':
            nd = current_data[node_key]
            today_str = datetime.now().strftime('%Y-%m-%d')
            monday_str = (datetime.now() - timedelta(days=datetime.now().weekday())).strftime('%Y-%m-%d')

            def update_channel(prefix, flow_key, volume_key, sensor_key, error_key):
                nd[flow_key] = data.get(flow_key, 0.0)
                nd[sensor_key] = data.get(sensor_key, 1)
                nd[error_key] = data.get(error_key, 0)
                total_key = f'volume_{prefix}_total_l'
                today_key = f'volume_{prefix}_today_l'
                week_key = f'volume_{prefix}_week_l'
                bday_l = f'_baseline_{prefix}_day_l'
                bweek_l = f'_baseline_{prefix}_week_l'
                bday_d = f'_baseline_{prefix}_day_date'
                bweek_d = f'_baseline_{prefix}_week_date'
                incoming_total = float(data.get(total_key, nd[total_key]))
                reset_detected = incoming_total < nd[total_key]
                if nd[bday_d] != today_str or reset_detected:
                    nd[bday_l] = incoming_total
                    nd[bday_d] = today_str
                if nd[bweek_d] != monday_str or reset_detected:
                    nd[bweek_l] = incoming_total
                    nd[bweek_d] = monday_str
                nd[total_key] = incoming_total
                nd[today_key] = round(incoming_total - nd[bday_l], 2)
                nd[week_key] = round(incoming_total - nd[bweek_l], 2)
                thresh_key = f'threshold_{prefix}_l'
                alarm_key = f'alarm_{prefix}_active'
                if thresh_key in data:
                    nd[thresh_key] = float(data.get(thresh_key, nd[thresh_key]))
                prev_alarm = nd[alarm_key]
                new_alarm = 1 if nd[today_key] > nd[thresh_key] else 0
                nd[alarm_key] = new_alarm
                if new_alarm and not prev_alarm:
                    label = 'Softener' if prefix == 'soft' else 'RO'
                    add_event("ALARM", f"Pemakaian {label} hari ini ({nd[today_key]:.1f} L) melewati threshold ({nd[thresh_key]:.0f} L/hari)", 'ext_flow')
                return reset_detected

            reset_soft = update_channel('soft', 'flow_soft_out', 'volume_soft_total_l', 'sensor_soft_ok', 'error_flow_soft_out')
            reset_ro = update_channel('ro', 'flow_ro_out', 'volume_ro_total_l', 'sensor_ro_ok', 'error_flow_ro_out')

            if reset_soft:
                add_event("WARNING", "Ext Flow DevKit (Softener channel): totalizer ter-reset/reboot, baseline harian & mingguan disesuaikan otomatis", 'ext_flow')
            if reset_ro:
                add_event("WARNING", "Ext Flow DevKit (RO channel): totalizer ter-reset/reboot, baseline harian & mingguan disesuaikan otomatis", 'ext_flow')

            nd['esp32_temp']           = data.get('esp32_temp', nd.get('esp32_temp', 0.0))
            nd['esp32_temp_ok']        = data.get('esp32_temp_ok', nd.get('esp32_temp_ok', 0))
            nd['esp32_fan_on']         = data.get('esp32_fan_on', nd.get('esp32_fan_on', 0))
            nd['esp32_fan_mode']       = data.get('esp32_fan_mode', nd.get('esp32_fan_mode', 'AUTO'))
            nd['esp32_fan_threshold']  = data.get('esp32_fan_threshold', nd.get('esp32_fan_threshold', 55.0))
            nd['esp32_temp_alarm']     = data.get('esp32_temp_alarm', nd.get('esp32_temp_alarm', 0))
            nd['esp32_temp_alarm_ack'] = data.get('esp32_temp_alarm_ack', nd.get('esp32_temp_alarm_ack', 0))
            nd['esp32_temp_alarm_th']  = data.get('esp32_temp_alarm_th', nd.get('esp32_temp_alarm_th', 60.0))
            nd['buzzer_enabled']       = data.get('buzzer_enabled', nd.get('buzzer_enabled', 1))
            nd['cutoff_soft_active']   = data.get('cutoff_soft_active', nd.get('cutoff_soft_active', 0))
            nd['cutoff_soft_ack']      = data.get('cutoff_soft_ack', nd.get('cutoff_soft_ack', 0))
            nd['cutoff_ro_active']     = data.get('cutoff_ro_active', nd.get('cutoff_ro_active', 0))
            nd['cutoff_ro_ack']        = data.get('cutoff_ro_ack', nd.get('cutoff_ro_ack', 0))
        if node_key in ('mega4', 'mega5', 'mega6'):
            current_data[node_key]['flow_soft_a'] = data.get('flow_soft_a', 0)
            current_data[node_key]['flow_soft_b'] = data.get('flow_soft_b', 0)
            current_data[node_key]['pump_soft_a'] = data.get('pump_soft_a', 0)
            current_data[node_key]['pump_soft_b'] = data.get('pump_soft_b', 0)
            current_data[node_key]['error_flow_soft_a'] = data.get('error_flow_soft_a', 0)
            current_data[node_key]['error_flow_soft_b'] = data.get('error_flow_soft_b', 0)
            current_data[node_key]['state_soft_a'] = data.get('state_soft_a', 'NORM')
            current_data[node_key]['state_soft_b'] = data.get('state_soft_b', 'NORM')
            current_data[node_key]['retry_soft_a'] = data.get('retry_soft_a', 0)
            current_data[node_key]['retry_soft_b'] = data.get('retry_soft_b', 0)
            current_data[node_key]['perm_soft_a'] = data.get('perm_soft_a', 0)
            current_data[node_key]['perm_soft_b'] = data.get('perm_soft_b', 0)
            current_data[node_key]['safety_lockout'] = data.get('safety_lockout', 0)
            current_data[node_key]['high_level'] = data.get('level_high', current_data[node_key].get('high_level', 100))
            current_data[node_key]['low_level'] = data.get('level_low', current_data[node_key].get('low_level', 50))
            current_data[node_key]['level_safety'] = data.get('level_safety', current_data[node_key].get('level_safety', 40))
            current_data[node_key]['flow_soft_c'] = data.get('flow_soft_c', 0)
            current_data[node_key]['flow_soft_d'] = data.get('flow_soft_d', 0)
            current_data[node_key]['pump_soft_c'] = data.get('pump_soft_c', 0)
            current_data[node_key]['pump_soft_d'] = data.get('pump_soft_d', 0)
            current_data[node_key]['error_flow_soft_c'] = data.get('error_flow_soft_c', 0)
            current_data[node_key]['error_flow_soft_d'] = data.get('error_flow_soft_d', 0)
            current_data[node_key]['state_soft_c'] = data.get('state_soft_c', 'NORM')
            current_data[node_key]['state_soft_d'] = data.get('state_soft_d', 'NORM')
            current_data[node_key]['retry_soft_c'] = data.get('retry_soft_c', 0)
            current_data[node_key]['retry_soft_d'] = data.get('retry_soft_d', 0)
            current_data[node_key]['perm_soft_c'] = data.get('perm_soft_c', 0)
            current_data[node_key]['perm_soft_d'] = data.get('perm_soft_d', 0)
            current_data[node_key]['dipping_demand'] = data.get('dipping_demand', 0)
            current_data[node_key]['buzzer_enabled'] = data.get('buzzer_enabled', current_data[node_key].get('buzzer_enabled', 1))
            current_data[node_key]['primary_ab'] = data.get('primary_ab', current_data[node_key].get('primary_ab', 'A'))
            current_data[node_key]['primary_cd'] = data.get('primary_cd', current_data[node_key].get('primary_cd', 'C'))
        if node_key == 'mega6':
            # [V13_43] 2 flowmeter YF-DN40 (IN = pompa A/B, OUT = pompa C/D)
            for _side, _trk in (('in', _dmin_flow_in), ('out', _dmin_flow_out)):
                try:
                    current_data[node_key]['flow_%s_lpm' % _side] = float(data.get('flow_%s_lpm' % _side, 0) or 0)
                except (TypeError, ValueError):
                    current_data[node_key]['flow_%s_lpm' % _side] = 0.0
                _v = data.get('vol_%s_l' % _side)
                if _v is not None:
                    try:
                        _td, _avg = _trk.update(float(_v))
                        current_data[node_key]['vol_%s_l' % _side] = float(_v)
                        current_data[node_key]['vol_%s_today_l' % _side] = _td
                        current_data[node_key]['vol_%s_avg_daily_l' % _side] = _avg
                    except (TypeError, ValueError):
                        pass
        if node_key == 'mega3':
            # [V13_39] Toren Supply Coating (DevKit): level pakai field generik gl / error_sensor1/2 / both_fail
            current_data[node_key]['safety_lockout'] = data.get('safety_lockout', 0)
            current_data[node_key]['solenoid_on'] = data.get('solenoid_on', 0)
            current_data[node_key]['level_step'] = data.get('level_step', 0)
            current_data[node_key]['fw_version'] = data.get('fw_version', '')
            current_data[node_key]['temp_source'] = data.get('temp_source', 'CHIP')
        if node_key == 'mega4':
            current_data[node_key]['ext_lockout_active'] = data.get('ext_lockout_active', 0)

        check_node_alarm_transition(node_key, current_data[node_key])
    print(f"✅ Data from {location}: GL={data.get('gl', 0)}cm")

    ack_flag = 0
    if node_key == 'dk1':
        with data_lock:
            if current_data['dk1'].get('dk_ack_pending', 0):
                ack_flag = 1
                current_data['dk1']['dk_ack_pending'] = 0
    return jsonify({'status': 'success', 'ack': ack_flag})

@app.route('/api/hard_reset', methods=['POST'])
@login_required
def hard_reset_node():
    data = request.json
    node_id = data.get('node_id', '')
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == node_id:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404
    
    esp_ip = ESP_IPS.get(node_key)
    if esp_ip:
        try:
            # Kirim perintah khusus ke ESP32-C3
            requests.post(f"http://{esp_ip}:80/command", json={'command': 'HARD_RESET'}, timeout=2)
            add_event("RESET", f"Hardware Reset (Restart) untuk {node_id}", node_key)
            return jsonify({'status': 'success'})
        except:
            add_event("ERROR", f"Gagal Hard Reset {node_id}", node_key)
            return jsonify({'status': 'error', 'message': 'ESP tidak merespon'}), 500
    return jsonify({'status': 'error', 'message': 'ESP IP not found'}), 404   

@app.route('/api/dk1_alarm', methods=['GET'])
def dk1_alarm_status():
    with data_lock:
        d = current_data['dk1']
        return jsonify({
            'active': d.get('dk_alarm_active', 0),
            'reason': d.get('dk_alarm_reason', ''),
            'flow1': d.get('flow1', 0), 'flow2': d.get('flow2', 0),
            'thr1': d.get('thr1_dk', 20.0), 'thr2': d.get('thr2_dk', 20.0),
            'perm_a': d.get('perm_pompa_a', 0), 'perm_b': d.get('perm_pompa_b', 0),
            'flow3': d.get('flow3', 0), 'flow4': d.get('flow4', 0),
            'thr3': d.get('thr3_dk', 20.0), 'thr4': d.get('thr4_dk', 20.0),
            'alarm3': d.get('flow_alarm3', 0), 'alarm4': d.get('flow_alarm4', 0)
        })

@app.route('/api/dk1_ack', methods=['POST'])
def dk1_ack():
    with data_lock:
        current_data['dk1']['dk_ack_pending'] = 1
    add_event("ACK", "Tombol ACK ditekan di Slave DK1")
    return jsonify({'status': 'success'})

@app.route('/api/reset', methods=['POST'])
@login_required
def reset_node():
    data = request.json
    node_id = data.get('node_id', '')
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == node_id:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404
    esp_ip = ESP_IPS.get(node_key)
    if esp_ip:
        try:
            requests.post(f"http://{esp_ip}:80/command", json={'command': 'RESET_ERROR'}, timeout=2)
            add_event("RESET", f"Reset error for {node_id}", node_key)
            return jsonify({'status': 'success'})
        except:
            add_event("ERROR", f"Failed to reset {node_id}", node_key)
            return jsonify({'status': 'error', 'message': 'ESP not responding'}), 500
    return jsonify({'status': 'error', 'message': 'ESP IP not found'}), 404

@app.route('/api/reset_all', methods=['POST'])
@login_required
def reset_all():
    for node_key, esp_ip in ESP_IPS.items():
        if not esp_ip:
            continue
        try:
            requests.post(f"http://{esp_ip}:80/command", json={'command': 'RESET_ERROR'}, timeout=1)
        except:
            pass
    add_event("RESET", "All nodes reset")
    return jsonify({'status': 'success'})

@app.route('/api/status')
def status():
    return jsonify({'status': 'running'})

@app.route('/api/ground_level')
def ground_level():
    with data_lock:
        gl = current_data.get('mega1', {}).get('gl', -1)
    return jsonify({'gl': gl})

@app.route('/api/wifi_stats/<node_id>')
@login_required
def wifi_stats(node_id):
    node_key = None
    if node_id in NODES_CONFIG:
        node_key = node_id
    else:
        for key, config in NODES_CONFIG.items():
            if config['location'] == node_id:
                node_key = key
                break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404

    today = datetime.now().strftime('%Y-%m-%d')
    week_ago = (datetime.now() - timedelta(days=7)).strftime('%Y-%m-%d')

    disc_today = disc_week = disc_total = 0
    down_today_s = 0
    rssi_values = []

    _flush_log_buffer(force=True)

    for fpath in glob.glob(os.path.join(LOG_DIR, f'{node_key}_*.csv')):
        m = re.search(r'(\d{4}-\d{2}-\d{2})\.csv$', os.path.basename(fpath))
        if not m:
            continue
        fdate = m.group(1)
        if fdate < week_ago:      # [V13_37] jangan baca log lama, hemat RAM/CPU
            continue
        try:
            with open(fpath, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    if row.get('wifi_event') == 'DISCONNECTED':
                        disc_total += 1
                        if fdate == today: disc_today += 1
                        if fdate >= week_ago: disc_week += 1
                    if fdate == today and row.get('wifi_down_duration_s'):
                        try: down_today_s += float(row['wifi_down_duration_s'])
                        except (ValueError, TypeError): pass
                    if fdate == today and row.get('wifi_rssi'):
                        try: rssi_values.append(int(row['wifi_rssi']))
                        except (ValueError, TypeError): pass
        except OSError:
            continue

    rssi_min = min(rssi_values) if rssi_values else 0
    rssi_avg = round(sum(rssi_values) / len(rssi_values)) if rssi_values else 0

    with data_lock:
        cd = current_data.get(node_key, {})
        disc_today_live = cd.get('wifi_disc_count_today', disc_today)
        disc_week_live = cd.get('wifi_disc_count_week', disc_week)
        disc_total_live = cd.get('wifi_disc_count_total', disc_total)
        down_total_live = cd.get('wifi_down_total_s', down_today_s)
        rssi_min_live = cd.get('wifi_rssi_min', rssi_min) or rssi_min
        rssi_avg_live = cd.get('wifi_rssi_avg', rssi_avg) or rssi_avg

        # Offline yang diukur server (WiFi putus, listrik mati, reboot)
        _now_ws = datetime.now()
        if cd.get('node_offline_date') == today:
            offline_s = int(cd.get('node_offline_today_s', 0))
            offline_n = int(cd.get('node_offline_today_count', 0))
        else:
            offline_s, offline_n = 0, 0
        offline_now = False
        _lu = cd.get('last_update')
        if _lu:
            try:
                _age = (_now_ws - datetime.fromisoformat(_lu)).total_seconds()
                if _age > OFFLINE_THRESHOLD_SECONDS:
                    offline_now = True
                    offline_s += int(_age)
                    offline_n += 1
            except (ValueError, TypeError):
                pass

    health = 'good' if disc_today_live <= 3 else ('warn' if disc_today_live <= 10 else 'bad')

    return jsonify({
        'status': 'success',
        'node': node_key,
        'disc_today': disc_today_live,
        'disc_week': disc_week_live,
        'disc_total': disc_total_live,
        'down_today_s': down_total_live,
        'down_today_min': round(down_total_live / 60, 1),
        'rssi_min': rssi_min_live,
        'rssi_avg': rssi_avg_live,
        'rssi_samples': len(rssi_values),
        'offline_today_count': offline_n,
        'offline_today_s': offline_s,
        'offline_today_min': round(offline_s / 60, 1),
        'offline_now': offline_now,
        'health': health,
    })

@app.route('/api/download_log/<node_id>')
@login_required
def download_log(node_id):
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == node_id:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404

    date_from = request.args.get('from', '').strip()
    date_to = request.args.get('to', '').strip()
    date_pattern = re.compile(r'^\d{4}-\d{2}-\d{2}$')
    if date_from and not date_pattern.match(date_from):
        return jsonify({'status': 'error', 'message': 'Format "from" harus YYYY-MM-DD'}), 400
    if date_to and not date_pattern.match(date_to):
        return jsonify({'status': 'error', 'message': 'Format "to" harus YYYY-MM-DD'}), 400

    _flush_log_buffer(force=True)

    all_files = sorted(glob.glob(os.path.join(LOG_DIR, f'{node_key}_*.csv')))
    if not all_files:
        return jsonify({'status': 'error', 'message': f'Belum ada log untuk {node_id}'}), 404

    selected_files = []
    for fpath in all_files:
        fname = os.path.basename(fpath)
        m = re.search(r'(\d{4}-\d{2}-\d{2})\.csv$', fname)
        if not m:
            continue
        fdate = m.group(1)
        if date_from and fdate < date_from:
            continue
        if date_to and fdate > date_to:
            continue
        selected_files.append(fpath)

    if not selected_files:
        return jsonify({
            'status': 'error',
            'message': f'Tidak ada file log di rentang {date_from or "awal"} s/d {date_to or "akhir"}'
        }), 404

    header_written = False
    def generate():
        nonlocal header_written
        for fpath in selected_files:
            try:
                with open(fpath, 'r', encoding='utf-8', newline='') as f:
                    reader = csv.reader(f)
                    for i, row in enumerate(reader):
                        if i == 0:
                            if not header_written:
                                yield ','.join(row) + '\n'
                                header_written = True
                            continue
                        yield ','.join(row) + '\n'
            except OSError as e:
                print(f"[download_log] error baca {fpath}: {e}")
                continue

    if date_from or date_to:
        range_label = f"{date_from or 'awal'}_sd_{date_to or 'akhir'}"
    else:
        range_label = f"semua_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
    filename = f"log_{node_id}_{range_label}.csv"

    add_event("DOWNLOAD", f"Log downloaded for {node_id} ({len(selected_files)} file)", node_key)

    return Response(
        generate(),
        mimetype='text/csv',
        headers={'Content-Disposition': f'attachment; filename={filename}'}
    )

@app.route('/api/download_log_device/<node_id>')
@login_required
def download_log_device(node_id):
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == node_id:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': 'ESP IP not found'}), 404

    add_event("DOWNLOAD", f"⚠️ DOWNLOAD DARURAT dari SD device {node_id} (blocking)", node_key)

    try:
        resp = requests.get(f"http://{esp_ip}:80/download-log", stream=True, timeout=60)
        if resp.status_code != 200:
            return jsonify({'status': 'error', 'message': resp.text}), resp.status_code
        filename = f"log_device_{node_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        return Response(
            resp.iter_content(chunk_size=512),
            mimetype='text/csv',
            headers={'Content-Disposition': f'attachment; filename={filename}'}
        )
    except requests.exceptions.RequestException as e:
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/import_device_log/<node_id>', methods=['POST'])
@login_required
def import_device_log(node_id):
    node_key = None
    for key, config in NODES_CONFIG.items():
        if config['location'] == node_id:
            node_key = key
            break
    if not node_key:
        return jsonify({'status': 'error', 'message': 'Node not found'}), 404

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': 'ESP IP not found'}), 404

    try:
        resp = requests.get(f"http://{esp_ip}:80/download-log", timeout=60)
        if resp.status_code != 200:
            return jsonify({'status': 'error', 'message': resp.text}), resp.status_code

        try:
            text = resp.content.decode('utf-8')
        except UnicodeDecodeError:
            text = resp.content.decode('latin-1')

        lines = text.splitlines()
        if len(lines) < 2:
            return jsonify({'status': 'error', 'message': 'Log device kosong'}), 404

        header = lines[0].split(',')
        ts_idx = 0
        for i, h in enumerate(header):
            if h.strip().lower() in ('timestamp', 'timestamp_mega'):
                ts_idx = i
                break

        rows_by_date = {}
        for line in lines[1:]:
            if len(line) < 10:
                continue
            cols = line.split(',')
            if len(cols) <= ts_idx:
                continue
            ts = cols[ts_idx]
            date_str = ts[:10]
            if not re.match(r'^\d{4}-\d{2}-\d{2}$', date_str):
                continue
            rows_by_date.setdefault(date_str, []).append((ts, line))

        merged_count = 0
        skipped_count = 0
        for date_str, rows in rows_by_date.items():
            log_file = _log_file_for(node_key, date_str)
            existing_ts = set()
            if os.path.isfile(log_file):
                try:
                    with open(log_file, 'r', encoding='utf-8') as f:
                        reader = csv.reader(f)
                        next(reader, None)
                        for r in reader:
                            if len(r) > 1:
                                existing_ts.add(r[1])
                except OSError:
                    pass

            file_exists = os.path.isfile(log_file)
            with open(log_file, 'a', newline='', encoding='utf-8') as f:
                writer = csv.writer(f)
                if not file_exists:
                    writer.writerow(LOG_FIELDS)
                for ts, line in rows:
                    if ts in existing_ts:
                        skipped_count += 1
                        continue
                    device_cols = line.split(',')
                    row = [datetime.now().strftime('%Y-%m-%d %H:%M:%S'), ts, node_key, NODES_CONFIG[node_key]['location']]
                    for v in device_cols[1:len(LOG_FIELDS)-3]:
                        row.append(v)
                    while len(row) < len(LOG_FIELDS):
                        row.append('')
                    writer.writerow(row)
                    merged_count += 1

        add_event("INFO", f"Import dari SD {node_id}: {merged_count} baris baru, {skipped_count} duplikat dilewati", node_key)
        return jsonify({
            'status': 'success',
            'merged': merged_count,
            'skipped_duplicates': skipped_count,
            'files_affected': len(rows_by_date)
        })

    except requests.exceptions.RequestException as e:
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/log_stats')
@login_required
def log_stats():
    _flush_log_buffer(force=True)
    stats = {}
    total_size = 0
    total_rows = 0
    for node_key in NODES_CONFIG.keys():
        files = sorted(glob.glob(os.path.join(LOG_DIR, f'{node_key}_*.csv')))
        size = sum(os.path.getsize(f) for f in files)
        rows = 0
        for f in files:
            try:
                with open(f, 'r', encoding='utf-8') as fh:
                    rows += sum(1 for _ in fh) - 1
            except OSError:
                pass
        stats[node_key] = {
            'files': len(files),
            'size_kb': round(size / 1024, 1),
            'rows': rows,
            'oldest': os.path.basename(files[0]) if files else None,
            'newest': os.path.basename(files[-1]) if files else None,
        }
        total_size += size
        total_rows += rows
    return jsonify({
        'status': 'success',
        'total_size_mb': round(total_size / (1024*1024), 2),
        'total_rows': total_rows,
        'log_dir': LOG_DIR,
        'auto_cleanup_days': LOG_AUTO_CLEANUP_DAYS,
        'per_node': stats,
    })

@app.route('/api/log_cleanup', methods=['POST'])
@login_required
def log_cleanup():
    data = request.json or {}
    days = int(data.get('days', LOG_AUTO_CLEANUP_DAYS))
    archive = bool(data.get('archive', False))
    if days < 30:
        return jsonify({'status': 'error', 'message': 'Minimal 30 hari'}), 400

    cutoff = datetime.now() - timedelta(days=days)
    removed = 0
    archived = 0
    for fpath in glob.glob(os.path.join(LOG_DIR, '*.csv')):
        m = re.search(r'(\d{4}-\d{2}-\d{2})\.csv$', os.path.basename(fpath))
        if not m:
            continue
        try:
            fdate = datetime.strptime(m.group(1), '%Y-%m-%d')
            if fdate < cutoff:
                if archive:
                    month_dir = os.path.join(LOG_ARCHIVE_DIR, fdate.strftime('%Y-%m'))
                    os.makedirs(month_dir, exist_ok=True)
                    base = os.path.basename(fpath)
                    with open(fpath, 'rb') as fin, gzip.open(os.path.join(month_dir, base + '.gz'), 'wb') as fout:
                        shutil.copyfileobj(fin, fout)
                    archived += 1
                os.remove(fpath)
                removed += 1
        except (ValueError, OSError) as e:
            print(f"[log_cleanup] error {fpath}: {e}")
            continue

    add_event("SETTING", f"Cleanup log > {days} hari: {removed} file dihapus, {archived} diarsipkan")
    return jsonify({'status': 'success', 'removed': removed, 'archived': archived, 'days': days})

@app.route('/api/sync_status', methods=['GET'])
@login_required
def sync_status_endpoint():
    return jsonify({
        'status': 'success',
        'enabled': ENABLE_AUTO_SYNC,
        'auto_sync_hour': AUTO_SYNC_HOUR,
        'auto_sync_minute': AUTO_SYNC_MINUTE,
        'lookback_days': AUTO_SYNC_LOOKBACK_DAYS,
        'nodes': AUTO_SYNC_NODES,
        'last_run': _sync_state['last_run'],
        'last_status': _sync_state['last_status'],
        'last_detail': _sync_state['last_detail'],
        'running': _sync_state['running'],
        'next_run': _sync_state['next_run'],
    })

@app.route('/api/sync_now', methods=['POST'])
@login_required
def sync_now_endpoint():
    if _sync_state['running']:
        return jsonify({'status': 'busy', 'message': 'sync sedang berjalan'}), 409
    threading.Thread(target=_run_sync_all, daemon=True).start()
    add_event("INFO", "Sync manual dipicu via /api/sync_now", 'system')
    return jsonify({'status': 'started', 'message': 'sync berjalan di background, cek /api/sync_status'})

# ============================================================
#  SETTINGS PAGE - threshold per node + Telegram
# ============================================================
THRESHOLD_SCHEMA = {
    'mega1': [
        ('high_level', 'HIGH (cm) - Pompa SUB OFF'),
        ('low_level', 'LOW (cm) - Pompa SUB ON'),
        ('safe_level', 'SAFE (cm) - min. cadangan Transfer Pump'),
        ('toren_lt5_low', 'Toren Lt.5 LOW (cm) - radar dianggap gagal nyalakan pompa'),
        ('toren_lt5_high', 'Toren Lt.5 HIGH (cm) - radar dianggap gagal matikan pompa'),
        ('fan_threshold', 'FAN Mega (°C) - kipas panel Mega ON di atas suhu ini'),
        ('esp32_fan_threshold', 'FAN ESP32-C3 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32-C3 (°C) - warning jika chip ≥ suhu ini')
    ],
    # [V13_25] mega2 pakai DevKit V1 - tidak ada fan_threshold Mega (DS3231 tetap
    # ada untuk suhu panel, jadi fan_threshold tetap valid), dan tidak ada
    # esp32_fan_threshold/esp32_temp_alarm_th (DevKit V1 tanpa sensor suhu chip).
    'mega2': [
        ('low_level', 'LOW (cm) - min. level pompa distribusi jalan (operasional)'),
        ('safe_level', 'SAFE (cm) - Ambang Kritis (alarm, harus < LOW)'),
        ('fan_threshold', 'FAN Mega (°C) - kipas panel Mega ON di atas suhu ini'),
        ('esp32_fan_threshold', 'FAN DevKit (°C) - kipas DevKit AUTO ON di atas suhu DS18B20 ini'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT DevKit (°C) - warning jika DS18B20 >= suhu ini (harus > FAN DevKit)'),
    ],
    'dk1': [
        ('high_level_dk', 'HIGH (cm) - Pompa OFF'),
        ('low_level_dk', 'LOW (cm) - Pompa ON (operasional)'),
        ('critical_level_dk', 'CRITICAL (cm) - Ambang Kritis (alarm, harus < LOW)'),
        ('esp32_fan_threshold', 'FAN ESP32 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32 (°C) - warning jika chip ≥ suhu ini')
    ],
    # [V13_39] Toren Supply Coating: solenoid input dikontrol threshold ini
    'mega3': [
        ('high_level', 'HIGH (cm) - Solenoid TUTUP (juga proteksi luapan di semua mode)'),
        ('low_level', 'LOW (cm) - Solenoid BUKA (harus < HIGH)'),
        ('safe_level', 'KRITIS (cm) - Ambang alarm level kritis (harus < LOW)'),
        ('esp32_fan_threshold', 'FAN (°C) - kipas AUTO ON di atas suhu DS18B20 ini (harus < ALARM)'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT (°C) - warning jika DS18B20 ≥ suhu ini (harus > FAN)')
    ],
    'mega4': [
        ('high_level', 'HIGH (cm) - Pompa A/B OFF'),
        ('low_level', 'LOW (cm) - Pompa A/B ON'),
        ('level_safety', 'SAFETY (cm) - Lockout'),
        ('esp32_fan_threshold', 'FAN ESP32-S3 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32-S3 (°C) - warning jika chip ≥ suhu ini')
    ],
    'mega5':  [
        ('high_level', 'HIGH (cm) - Pompa A/B OFF'),
        ('low_level', 'LOW (cm) - Pompa A/B ON'),
        ('level_safety', 'SAFETY (cm) - Lockout'),
        ('esp32_fan_threshold', 'FAN ESP32 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32 (°C) - warning jika chip ≥ suhu ini')
    ],
    'mega6': [
        ('high_level', 'HIGH (cm) - Pompa A/B OFF'),
        ('low_level', 'LOW (cm) - Pompa A/B ON'),
        ('level_safety', 'SAFETY (cm) - Lockout'),
        ('esp32_fan_threshold', 'FAN ESP32-S3 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32-S3 (°C) - warning jika chip ≥ suhu ini')
    ],
    'ext_flow': [
        ('threshold_soft_l', 'THRESHOLD SOFTENER (L per jendela) - alarm & auto-cutoff pompa Softener'),
        ('threshold_ro_l', 'THRESHOLD RO/DMIN (L per jendela) - alarm & auto-cutoff pompa Dmin'),
        ('esp32_fan_threshold', 'FAN ESP32 (°C) - ambang mode AUTO kipas chip'),
        ('esp32_temp_alarm_th', 'ALARM OVERHEAT ESP32 (°C) - warning jika chip ≥ suhu ini')
    ],
}

THRESHOLD_FIRMWARE_READY = {'mega1', 'mega2', 'mega3', 'mega4', 'mega5', 'mega6', 'dk1', 'ext_flow'}

BUZZER_SUPPORTED_NODES = {'mega1', 'mega2', 'mega4', 'mega5', 'mega6', 'ext_flow'}

RESET_CUTOFF_CHANNELS = {
    'ext_flow': [('soft', 'Softener'), ('ro', 'RO / Dmin')],
}

PRIMARY_PUMP_SUPPORTED_NODES = {'mega1', 'mega2'}

PRIMARY_PUMP_PAIRS_SUPPORTED_NODES = {
    'mega6': [
        ('ab', 'Pompa Isi Toren (Primary)', 'A', 'B'),
        ('cd', 'Pompa Output ke Proses (Primary)', 'C', 'D'),
    ],
}

ESP32_FAN_SUPPORTED_NODES = {'mega1', 'mega2', 'mega3', 'mega4', 'mega5', 'mega6', 'dk1', 'ext_flow'}

MEGA_BRIDGE_COMMAND_MAP = {
    'mega1': {
        'high_level': 'SETHIGH',
        'low_level': 'SETLOW',
        'safe_level': 'SETSAFE',
        'toren_lt5_low': 'SET_TOREN_LOW',
        'toren_lt5_high': 'SET_TOREN_HIGH',
        'fan_threshold': 'SETFAN',
        'esp32_fan_threshold': 'ESP32_SET_TEMP',
        'esp32_temp_alarm_th': 'ESP32_SET_ALARM_TEMP'
    },
    'mega2': {
        'low_level': 'SETLOW',
        'safe_level': 'SETSAFE',
        'fan_threshold': 'SETFAN',
        # [V13_36] ditangani LANGSUNG oleh DevKit (firmware v6), tidak diteruskan ke Mega
        'esp32_fan_threshold': 'ESP32_SET_TEMP',
        'esp32_temp_alarm_th': 'ESP32_SET_ALARM_TEMP',
    },
}

@app.route('/api/settings/data', methods=['GET'])
@login_required
@settings_login_required
def settings_data():
    with data_lock:
        nodes_out = {}
        for node_key, fields in THRESHOLD_SCHEMA.items():
            node = current_data.get(node_key, {})
            nodes_out[node_key] = {
                'name': NODES_CONFIG[node_key]['name'],
                'connected': node.get('connected', False),
                'has_ip': bool(ESP_IPS.get(node_key)),
                'firmware_ready': node_key in THRESHOLD_FIRMWARE_READY,
                'fields': [{'key': k, 'label': lbl, 'value': node.get(k)} for k, lbl in fields],
                'buzzer_supported': node_key in BUZZER_SUPPORTED_NODES,
                'buzzer_enabled': bool(node.get('buzzer_enabled', 1)),
                'esp32_fan_supported': node_key in ESP32_FAN_SUPPORTED_NODES,
                'esp32_temp': node.get('esp32_temp', 0.0),
                'esp32_temp_ok': node.get('esp32_temp_ok', 0),
                'esp32_fan_on': node.get('esp32_fan_on', 0),
                'esp32_fan_mode': node.get('esp32_fan_mode', 'AUTO'),
                'esp32_fan_threshold': node.get('esp32_fan_threshold', 55.0),
                'esp32_temp_alarm': node.get('esp32_temp_alarm', 0),
                'esp32_temp_alarm_ack': node.get('esp32_temp_alarm_ack', 0),
                'esp32_temp_alarm_th': node.get('esp32_temp_alarm_th', 60.0),
                'reset_cutoff_channels': [{'key': ck, 'label': cl} for ck, cl in RESET_CUTOFF_CHANNELS.get(node_key, [])],
                'primary_pump_supported': node_key in PRIMARY_PUMP_SUPPORTED_NODES,
                'primary_pump': node.get('primary_pump', 'A'),
                'primary_pump_pairs': PRIMARY_PUMP_PAIRS_SUPPORTED_NODES.get(node_key),
                'primary_ab': node.get('primary_ab', 'A'),
                'primary_cd': node.get('primary_cd', 'C')
            }
    telegram_out = {}
    for key in TELEGRAM_TARGETS:
        tcfg = app_config.get('telegram_nodes', {}).get(key, {})
        token = tcfg.get('bot_token', '')
        masked_token = (token[:6] + '...' + token[-4:]) if len(token) > 12 else ('*' * len(token) if token else '')
        telegram_out[key] = {
            'label': 'Umum (login/lain-lain)' if key == 'system' else NODES_CONFIG.get(key, {}).get('name', key),
            'enabled': tcfg.get('enabled', False),
            'chat_id': tcfg.get('chat_id', ''),
            'bot_token_masked': masked_token,
            'bot_token_set': bool(token)
        }
    return jsonify({
        'nodes': nodes_out,
        'telegram': telegram_out
    })

@app.route('/api/settings/threshold', methods=['POST'])
@login_required
@settings_login_required
def settings_set_threshold():
    data = request.json or {}
    node_key = data.get('node_key', '')
    field = data.get('field', '')
    value = data.get('value', None)

    if node_key not in THRESHOLD_SCHEMA:
        return jsonify({'status': 'error', 'message': 'Node tidak dikenal'}), 404
    if node_key not in THRESHOLD_FIRMWARE_READY:
        return jsonify({'status': 'error', 'message': f'Firmware {NODES_CONFIG[node_key]["name"]} belum punya handler command threshold'}), 400
    valid_fields = [k for k, _ in THRESHOLD_SCHEMA[node_key]]
    if field not in valid_fields:
        return jsonify({'status': 'error', 'message': 'Field threshold tidak dikenal'}), 400
    try:
        value = float(value)
    except (TypeError, ValueError):
        return jsonify({'status': 'error', 'message': 'Value harus angka'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': f'Hostname/IP untuk node ini belum diisi di ESP_IPS'}), 404

    if node_key in MEGA_BRIDGE_COMMAND_MAP:
        prefix = MEGA_BRIDGE_COMMAND_MAP[node_key].get(field)
        if not prefix:
            return jsonify({'status': 'error', 'message': f'Field "{field}" belum didukung firmware node ini (arsitektur Mega+bridge)'}), 400
        payload = {'command': f'{prefix}:{value}'}
    else:
        payload = {'command': 'SET_THRESHOLD', 'field': field, 'value': value}

    try:
        resp = requests.post(
            f"http://{esp_ip}:80/command",
            json=payload,
            timeout=3
        )
        if resp.status_code == 200:
            add_event("SETTING", f"Threshold {field}={value} dikirim ke {NODES_CONFIG[node_key]['name']}", node_key)
            return jsonify({'status': 'success'})
        else:
            add_event("ERROR", f"Device {NODES_CONFIG[node_key]['name']} menolak threshold {field}={value} (HTTP {resp.status_code})", node_key)
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code}): {resp.text[:200]}'}), 502
    except requests.exceptions.RequestException as e:
        add_event("ERROR", f"Gagal kirim threshold ke {NODES_CONFIG[node_key]['name']}: {e}", node_key)
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/settings/buzzer', methods=['POST'])
@login_required
@settings_login_required
def settings_set_buzzer():
    data = request.json or {}
    node_key = data.get('node_key', '')
    enabled = data.get('enabled', None)

    if node_key not in BUZZER_SUPPORTED_NODES:
        return jsonify({'status': 'error', 'message': f'Node ini belum punya handler buzzer di firmware'}), 400
    if not isinstance(enabled, bool):
        return jsonify({'status': 'error', 'message': 'Field "enabled" harus true/false'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': f'Hostname/IP untuk node ini belum diisi di ESP_IPS'}), 404

    payload = {'command': 'BUZZER_ON' if enabled else 'BUZZER_OFF'}
    try:
        resp = requests.post(
            f"http://{esp_ip}:80/command",
            json=payload,
            timeout=3
        )
        if resp.status_code == 200:
            with data_lock:
                current_data[node_key]['buzzer_enabled'] = 1 if enabled else 0
            add_event("SETTING", f"Buzzer {'diaktifkan' if enabled else 'dinonaktifkan'} di {NODES_CONFIG[node_key]['name']}", node_key)
            return jsonify({'status': 'success'})
        else:
            add_event("ERROR", f"Device {NODES_CONFIG[node_key]['name']} menolak perintah buzzer (HTTP {resp.status_code})", node_key)
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code}): {resp.text[:200]}'}), 502
    except requests.exceptions.RequestException as e:
        add_event("ERROR", f"Gagal kirim perintah buzzer ke {NODES_CONFIG[node_key]['name']}: {e}", node_key)
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/settings/reset_cutoff', methods=['POST'])
@login_required
@settings_login_required
def settings_reset_cutoff():
    data = request.json or {}
    node_key = data.get('node_key', '')
    channel = data.get('channel', '')

    valid_channels = [k for k, _ in RESET_CUTOFF_CHANNELS.get(node_key, [])]
    if channel not in valid_channels:
        return jsonify({'status': 'error', 'message': 'Channel tidak dikenal utk node ini'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': f'Hostname/IP untuk node ini belum diisi di ESP_IPS'}), 404

    payload = {'command': f'RESET_CUTOFF_{channel.upper()}'}
    channel_label = dict(RESET_CUTOFF_CHANNELS[node_key])[channel]
    try:
        resp = requests.post(
            f"http://{esp_ip}:80/command",
            json=payload,
            timeout=5
        )
        if resp.status_code == 200:
            j = resp.json()
            ext_ok = j.get('ext_reset_ok', None)
            if ext_ok is False:
                add_event("WARNING", f"Reset cutoff {channel_label} ({NODES_CONFIG[node_key]['name']}) - status direset di sistem, TAPI pompa fisik gagal dikontak (mungkin masih mati, cek manual!)", node_key)
                return jsonify({'status': 'success', 'warning': f'Status direset, TAPI unit tujuan (pompa) tidak berhasil dikontak - cek pompa {channel_label} secara manual!'})
            add_event("INFO", f"✅ Cutoff {channel_label} ({NODES_CONFIG[node_key]['name']}) direset dari dashboard, pompa dikonfirmasi menyala lagi", node_key)
            return jsonify({'status': 'success'})
        else:
            add_event("ERROR", f"Device {NODES_CONFIG[node_key]['name']} menolak reset cutoff {channel_label} (HTTP {resp.status_code})", node_key)
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code}): {resp.text[:200]}'}), 502
    except requests.exceptions.RequestException as e:
        add_event("ERROR", f"Gagal kirim reset cutoff {channel_label} ke {NODES_CONFIG[node_key]['name']}: {e}", node_key)
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/settings/primary-pump', methods=['POST'])
@login_required
@settings_login_required
def settings_set_primary_pump():
    data = request.json or {}
    node_key = data.get('node_key', '')
    pump = data.get('pump', '')

    if node_key not in PRIMARY_PUMP_SUPPORTED_NODES:
        return jsonify({'status': 'error', 'message': f'Node ini belum punya handler primary-pump di firmware'}), 400
    if pump not in ('A', 'B'):
        return jsonify({'status': 'error', 'message': 'Field "pump" harus "A" atau "B"'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': f'Hostname/IP untuk node ini belum diisi di ESP_IPS'}), 404

    payload = {'command': 'PRIMARY_A' if pump == 'A' else 'PRIMARY_B'}
    try:
        resp = requests.post(
            f"http://{esp_ip}:80/command",
            json=payload,
            timeout=3
        )
        if resp.status_code == 200:
            with data_lock:
                current_data[node_key]['primary_pump'] = pump
            add_event("SETTING", f"Primary Transfer Pump diset ke {pump} di {NODES_CONFIG[node_key]['name']}", node_key)
            return jsonify({'status': 'success'})
        else:
            add_event("ERROR", f"Device {NODES_CONFIG[node_key]['name']} menolak perintah primary-pump (HTTP {resp.status_code})", node_key)
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code}): {resp.text[:200]}'}), 502
    except requests.exceptions.RequestException as e:
        add_event("ERROR", f"Gagal kirim perintah primary-pump ke {NODES_CONFIG[node_key]['name']}: {e}", node_key)
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/settings/primary-pump-pair', methods=['POST'])
@login_required
@settings_login_required
def settings_set_primary_pump_pair():
    data = request.json or {}
    node_key = data.get('node_key', '')
    pair = data.get('pair', '')
    pump = data.get('pump', '')

    pairs = PRIMARY_PUMP_PAIRS_SUPPORTED_NODES.get(node_key)
    if not pairs:
        return jsonify({'status': 'error', 'message': 'Node ini belum punya handler primary-pump-pair di firmware'}), 400
    pair_cfg = next((p for p in pairs if p[0] == pair), None)
    if not pair_cfg:
        return jsonify({'status': 'error', 'message': 'Pair tidak dikenal'}), 400
    _, _, opt1, opt2 = pair_cfg
    if pump not in (opt1, opt2):
        return jsonify({'status': 'error', 'message': f'Field "pump" harus "{opt1}" atau "{opt2}"'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': f'Hostname/IP untuk node ini belum diisi di ESP_IPS'}), 404

    payload = {'command': f'PRIMARY_{pair.upper()}_{pump}'}
    field_key = f'primary_{pair}'
    try:
        resp = requests.post(
            f"http://{esp_ip}:80/command",
            json=payload,
            timeout=3
        )
        if resp.status_code == 200:
            with data_lock:
                current_data[node_key][field_key] = pump
            add_event("SETTING", f"Primary {pair.upper()} diset ke {pump} di {NODES_CONFIG[node_key]['name']}", node_key)
            return jsonify({'status': 'success'})
        else:
            add_event("ERROR", f"Device {NODES_CONFIG[node_key]['name']} menolak perintah primary-pump-pair (HTTP {resp.status_code})", node_key)
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code}): {resp.text[:200]}'}), 502
    except requests.exceptions.RequestException as e:
        add_event("ERROR", f"Gagal kirim perintah primary-pump-pair ke {NODES_CONFIG[node_key]['name']}: {e}", node_key)
        return jsonify({'status': 'error', 'message': f'Device tidak merespon: {e}'}), 500

@app.route('/api/settings/esp32-fan-mode', methods=['POST'])
@login_required
@settings_login_required
def settings_esp32_fan_mode():
    data = request.json or {}
    node_key = data.get('node_key', '')
    mode = data.get('mode', '').upper()

    # [V13_25] mega2 TIDAK didukung karena DevKit V1 tanpa sensor suhu chip
    if node_key not in ESP32_FAN_SUPPORTED_NODES:
        return jsonify({'status': 'error', 'message': f'Node {node_key} tidak punya kipas panel ESP32'}), 400
    if mode not in ('AUTO', 'ON', 'OFF'):
        return jsonify({'status': 'error', 'message': 'Mode harus AUTO / ON / OFF'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': 'Hostname ESP32 belum diisi di ESP_IPS'}), 404

    payload = {'command': f'ESP32_FAN:{mode}'}
    try:
        resp = requests.post(f"http://{esp_ip}:80/command", json=payload, timeout=3)
        if resp.status_code == 200:
            with data_lock:
                current_data[node_key]['esp32_fan_mode'] = mode
                if mode == 'ON':
                    current_data[node_key]['esp32_fan_on'] = 1
                elif mode == 'OFF':
                    current_data[node_key]['esp32_fan_on'] = 0
            add_event("SETTING", f"Kipas panel ESP32 -> mode {mode} di {NODES_CONFIG[node_key]['name']}", node_key)
            return jsonify({'status': 'success'})
        else:
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code})'}), 502
    except requests.exceptions.RequestException as e:
        return jsonify({'status': 'error', 'message': f'ESP32 tidak merespon: {e}'}), 500

@app.route('/api/settings/esp32-fan-ack', methods=['POST'])
@login_required
@settings_login_required
def settings_esp32_fan_ack():
    data = request.json or {}
    node_key = data.get('node_key', '')

    # [V13_25] mega2 TIDAK didukung
    if node_key not in ESP32_FAN_SUPPORTED_NODES:
        return jsonify({'status': 'error', 'message': f'Node {node_key} tidak punya alarm overheat ESP32'}), 400

    esp_ip = ESP_IPS.get(node_key)
    if not esp_ip:
        return jsonify({'status': 'error', 'message': 'Hostname ESP32 belum diisi di ESP_IPS'}), 404

    payload = {'command': 'ESP32_ACK_OVERHEAT'}
    try:
        resp = requests.post(f"http://{esp_ip}:80/command", json=payload, timeout=3)
        if resp.status_code == 200:
            with data_lock:
                current_data[node_key]['esp32_temp_alarm_ack'] = 1
            add_event("ACK", f"Alarm overheat ESP32 di-ACK dari dashboard ({NODES_CONFIG[node_key]['name']})", node_key)
            return jsonify({'status': 'success'})
        else:
            return jsonify({'status': 'error', 'message': f'Device menolak (HTTP {resp.status_code})'}), 502
    except requests.exceptions.RequestException as e:
        return jsonify({'status': 'error', 'message': f'ESP32 tidak merespon: {e}'}), 500

@app.route('/api/settings/telegram/<node_key>', methods=['POST'])
@login_required
@settings_login_required
def settings_save_telegram(node_key):
    if node_key not in TELEGRAM_TARGETS:
        return jsonify({'status': 'error', 'message': 'Node tidak dikenal'}), 404
    data = request.json or {}
    with config_lock:
        tcfg = app_config.setdefault('telegram_nodes', {}).setdefault(node_key, _default_telegram_node_cfg())
        if 'enabled' in data:
            tcfg['enabled'] = bool(data['enabled'])
        if data.get('bot_token'):
            tcfg['bot_token'] = str(data['bot_token']).strip()
        if 'chat_id' in data:
            tcfg['chat_id'] = str(data['chat_id']).strip()
        save_app_config(app_config)
    label = 'Umum (login/lain-lain)' if node_key == 'system' else NODES_CONFIG.get(node_key, {}).get('name', node_key)
    add_event("SETTING", f"Konfigurasi Telegram diperbarui ({label})", node_key)
    return jsonify({'status': 'success'})

@app.route('/api/settings/telegram/<node_key>/test', methods=['POST'])
@login_required
@settings_login_required
def settings_test_telegram(node_key):
    if node_key not in TELEGRAM_TARGETS:
        return jsonify({'status': 'error', 'message': 'Node tidak dikenal'}), 404
    tcfg = app_config.get('telegram_nodes', {}).get(node_key, {})
    token = tcfg.get('bot_token', '')
    chat_ids = _parse_chat_ids(tcfg.get('chat_id', ''))
    if not token or not chat_ids:
        return jsonify({'status': 'error', 'message': 'Bot Token / Chat ID belum diisi'}), 400
    label = 'Umum (login/lain-lain)' if node_key == 'system' else NODES_CONFIG.get(node_key, {}).get('name', node_key)
    failures = []
    for chat_id in chat_ids:
        try:
            resp = requests.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={'chat_id': chat_id, 'text': f'✅ Test notifikasi Smart Factory Dashboard - KS Tubun 72 ({label}) berhasil!'},
                timeout=8
            )
            if resp.status_code != 200:
                failures.append(f"{chat_id}: {resp.text[:200]}")
        except requests.exceptions.RequestException as e:
            failures.append(f"{chat_id}: {e}")
    if not failures:
        return jsonify({'status': 'success'})
    return jsonify({'status': 'error', 'message': 'Gagal ke: ' + ' | '.join(failures)}), 502

@app.route('/api/settings/change_password', methods=['POST'])
@login_required
@settings_login_required
def settings_change_password():
    data = request.json or {}
    new_pw = str(data.get('new_password', ''))
    if len(new_pw) < 4:
        return jsonify({'status': 'error', 'message': 'Password minimal 4 karakter'}), 400
    with config_lock:
        app_config['settings_password_hash'] = hashlib.sha256(new_pw.encode()).hexdigest()
        save_app_config(app_config)
    add_event("SETTING", "Password Settings diganti")
    return jsonify({'status': 'success'})

# ============================================================
#  FORWARD LEVEL TOREN LT.5 (Mega 2) -> MEGA 1
# ============================================================
def _esp_targets(node_key):
    out = []
    ip = _node_last_ip.get(node_key)
    if ip:
        out.append(ip)
    host = _ESP_HOSTNAMES.get(node_key)
    if host and host not in out:
        out.append(host)
    return out

TOREN_LT5_FORWARD_ENABLED = True
TOREN_LT5_FORWARD_INTERVAL_S = 5
TOREN_LT5_MAX_DATA_AGE_S = 90
TOREN_LT5_MAX_LEVEL_CM = 500

_toren_fwd_state = {
    'last_ok': None,
    'last_value': None,
    'sending': None,
    'reason': 'belum jalan',
    'fail_since': None,
    'warned': False,
}

def _toren_lt5_pick_value():
    with data_lock:
        node = dict(current_data.get('mega2', {}))
    if not node.get('connected'):
        return None, 'Mega 2 offline'
    try:
        age = (datetime.now() - datetime.fromisoformat(node['last_update'])).total_seconds()
    except Exception:
        return None, 'last_update Mega 2 tidak valid'
    if age > TOREN_LT5_MAX_DATA_AGE_S:
        return None, f'data Mega 2 basi ({int(age)} dtk)'
    mega_age = node.get('mega_data_age_s')
    if mega_age is not None:
        try:
            if float(mega_age) < 0:
                return None, 'Mega 2 belum pernah kirim data asli ke ESP32 (mega_data_age_s = -1)'
            if float(mega_age) > TOREN_LT5_MAX_DATA_AGE_S:
                return None, f'Mega 2 diam, data lama ({int(float(mega_age))} dtk)'
        except (TypeError, ValueError):
            pass
    if node.get('both_fail'):
        return None, 'kedua sensor Mega 2 rusak (both_fail)'
    try:
        level = float(node.get('gl'))
    except (TypeError, ValueError):
        return None, 'nilai gl Mega 2 tidak valid'
    if level < 0 or level > TOREN_LT5_MAX_LEVEL_CM:
        return None, f'nilai gl di luar batas ({level})'
    return int(round(level)), None

TOREN_LT5_WARN_AFTER_S = 120   # WARNING Telegram hanya jika gagal terus selama ini

def _fwd_mark_fail(now, msg):
    st = _toren_fwd_state
    st['sending'] = False
    if st['fail_since'] is None:
        st['fail_since'] = now
    elif (not st['warned']) and (now - st['fail_since']).total_seconds() >= TOREN_LT5_WARN_AFTER_S:
        st['warned'] = True
        add_event('WARNING', msg, 'mega1')

def _toren_lt5_forwarder():
    while True:
        try:
            time.sleep(TOREN_LT5_FORWARD_INTERVAL_S)
            if not TOREN_LT5_FORWARD_ENABLED:
                continue
            targets = _esp_targets('mega1')
            # ESP beda subnet dgn server -> mDNS (.local) tidak bisa resolve.
            # Kalau IP sudah diketahui, pakai IP saja.
            if _node_last_ip.get('mega1'):
                targets = targets[:1]
            if not targets:
                continue

            now = datetime.now()
            value, why = _toren_lt5_pick_value()

            if value is None:
                _toren_fwd_state['reason'] = why
                _fwd_mark_fail(now, f'Pengiriman level Toren Lt.5 ke Mega 1 terhenti > '
                                    f'{TOREN_LT5_WARN_AFTER_S // 60} menit: {why}. Mega 1 akan fail-passive.')
                continue

            ok = False
            fail_msgs = []
            for esp_ip in targets:
                try:
                    resp = requests.post(f'http://{esp_ip}:80/command',
                                         json={'command': f'TOREN_LT5:{value}'}, timeout=3)
                    if resp.status_code == 200:
                        ok = True
                        break
                    fail_msgs.append(f'{esp_ip}: HTTP {resp.status_code}')
                except requests.exceptions.RequestException as e:
                    fail_msgs.append(f'{esp_ip}: {type(e).__name__}')
            fail_msg = ' | '.join(fail_msgs)

            if ok:
                was_warned = _toren_fwd_state['warned']
                _toren_fwd_state.update(last_ok=now.isoformat(), last_value=value,
                                        sending=True, reason='OK',
                                        fail_since=None, warned=False)
                if was_warned:
                    add_event('INFO', f'Pengiriman level Toren Lt.5 ke Mega 1 pulih ({value} cm)', 'mega1')
            else:
                _toren_fwd_state['reason'] = f'gagal kirim ke Mega 1: {fail_msg}'
                _fwd_mark_fail(now, f'Gagal kirim level Toren Lt.5 ke Mega 1 > '
                                    f'{TOREN_LT5_WARN_AFTER_S // 60} menit: {fail_msg}')
        except Exception as e:
            print(f'[toren_lt5_forwarder] error: {e}')

# ============================================================
#  RIWAYAT GRAFIK PER 5 MENIT
# ============================================================
CHART_SAMPLE_INTERVAL_S = 300
CHART_HISTORY_MAX = 288
CHART_NODES = ['mega1', 'mega2', 'dk1', 'mega3', 'mega4', 'mega5', 'mega6']
CHART_HISTORY_FILE = os.path.join(LOG_DIR, 'chart_history.json')
_chart_history = deque(maxlen=CHART_HISTORY_MAX)
_chart_lock = threading.Lock()

def _chart_load_history():
    try:
        with open(CHART_HISTORY_FILE, 'r', encoding='utf-8') as f:
            rows = json.load(f)
        cutoff = datetime.now() - timedelta(seconds=CHART_SAMPLE_INTERVAL_S * CHART_HISTORY_MAX)
        with _chart_lock:
            for r in rows:
                if isinstance(r, dict) and 't' in r and 'v' in r:
                    try:
                        if datetime.fromisoformat(r['t']) >= cutoff:
                            _chart_history.append(r)
                    except (ValueError, TypeError):
                        pass
    except FileNotFoundError:
        pass
    except Exception as e:
        print(f'[chart_history] gagal muat file: {e}')

def _chart_value(node_key, node):
    if not node or not node.get('connected'):
        return None
    try:
        if node_key == 'dk1':
            v = float(node.get('water_level_cm', -1))
            return round(v, 1) if v >= 0 else None
        return round(float(node.get('gl', 0)), 1)
    except (TypeError, ValueError):
        return None

def _chart_take_sample():
    with data_lock:
        values = {k: _chart_value(k, current_data.get(k)) for k in CHART_NODES}
    row = {'t': datetime.now().replace(second=0, microsecond=0).isoformat(), 'v': values}
    with _chart_lock:
        _chart_history.append(row)
        snapshot = list(_chart_history)
    try:
        os.makedirs(LOG_DIR, exist_ok=True)
        tmp = CHART_HISTORY_FILE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(snapshot, f)
        os.replace(tmp, CHART_HISTORY_FILE)
    except Exception as e:
        print(f'[chart_history] gagal simpan file: {e}')

def _chart_sampler_thread():
    time.sleep(15)
    _chart_take_sample()
    while True:
        now = time.time()
        time.sleep(CHART_SAMPLE_INTERVAL_S - (now % CHART_SAMPLE_INTERVAL_S) + 1)
        try:
            _chart_take_sample()
        except Exception as e:
            print(f'[chart_history] error: {e}')

@app.route('/api/chart_history')
@login_required
def chart_history():
    with _chart_lock:
        rows = list(_chart_history)
    return jsonify({'interval_s': CHART_SAMPLE_INTERVAL_S, 'nodes': CHART_NODES, 'points': rows})

@app.route('/api/failover_reset', methods=['POST'])
@login_required
def failover_reset():
    last_err = 'IP Mega 1 tidak dikonfigurasi'
    for esp_ip in _esp_targets('mega1'):
        try:
            r = requests.post(f'http://{esp_ip}:80/command', json={'command': 'RESET_FAILOVER'}, timeout=5)
            add_event('INFO', 'RESET_FAILOVER dikirim ke Mega 1 (manual)', 'mega1')
            return jsonify({'status': 'ok', 'http': r.status_code, 'via': esp_ip})
        except requests.exceptions.RequestException as e:
            last_err = str(e)
    return jsonify({'status': 'error', 'message': last_err}), 502

@app.route('/api/toren_lt5_forward')
def toren_lt5_forward_status():
    return jsonify(dict(_toren_fwd_state, enabled=TOREN_LT5_FORWARD_ENABLED, targets=_esp_targets('mega1')))

# [V13_47] LOGIN_TEMPLATE dipindah ke templates/login.html (isi tidak berubah).

# [V13_47] OVERVIEW_TEMPLATE dipindah ke templates/overview.html (isi tidak berubah).
# ============================================================
#  DASHBOARD_TEMPLATE - [V13_11] Update besar:
#    1) generateCardTorenLt5 sekarang render kotak suhu chip ESP32-C3 +
#       kipas + alarm overheat + tombol ACK + tombol mode AUTO/ON/OFF,
#       PERSIS seperti generateCard() generic yang dipakai mega1.
#    2) Tambah fungsi JS ackEsp32OverheatMega2() & setEsp32FanModeMega2()
#       yang POST ke endpoint yang sama dengan mega1 (node_key: 'mega2').
# ============================================================
# [V13_47] DASHBOARD_TEMPLATE dipindah ke templates/dashboard.html (isi tidak berubah).

# [V13_47] SETTINGS_TEMPLATE dipindah ke templates/settings.html (isi tidak berubah).

if __name__ == '__main__':
    print("\n" + "="*70)
    print("💧 WATER PUMP MONITORING - V13_40")
    print("="*70)
    print("🔐 Password: 1029")
    print("🔐 Password settings: 0000")
    print("🚀 Running at: http://localhost:5000")
    print(f"📁 Log directory: {LOG_DIR}")
    print(f"📦 Auto-cleanup : > {LOG_AUTO_CLEANUP_DAYS} hari")
    print("✨ V13_39: Toren Supply Coating = node mandiri mega3 (DevKit), gl2/T2 dihapus dari mega4")
    print("✨ Perubahan V13_25 dari V13_24:")
    print("   [UI]  Tombol AUTO/ON/OFF kipas ESP32 DIHAPUS dari dashboard utama")
    print("         (sekarang hanya di halaman Settings /settings)")
    print("   [UI]  Label chip Mega 2: ESP32 (DevKit V1, bukan C3 lagi)")
    print("   [FIX] mega2 tetap di-exclude dari ESP32_TEMP_SUPPORTED_NODES")
    print("   [KEEP] Semua fitur V13_24 tetap utuh:")
    print("          - Log server-side + download instan")
    print("          - Sync malam dari SD device (02:00)")
    print("          - Forward level Toren Lt.5 ke Mega 1")
    print("          - Chart history per 5 menit (tahan restart)")
    print("          - Suhu chip + kipas untuk 6 node ESP32 (kecuali mega2)")
    print("="*70 + "\n")

    if not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true':
        threading.Thread(target=_connectivity_watchdog, daemon=True).start()
        threading.Thread(target=_log_flusher_thread_wrapper, daemon=True).start()
        # [V13_15] Start scheduler sync malam
        threading.Thread(target=_sync_scheduler_thread, daemon=True).start()
        # [V13_18] Forward level Toren Lt.5 -> Mega 1
        threading.Thread(target=_toren_lt5_forwarder, daemon=True).start()
        # [V13_19] Riwayat grafik per 5 menit
        _chart_load_history()
        _flow_daily_load()
        threading.Thread(target=_chart_sampler_thread, daemon=True).start()
        # [V13_26] Flush buffer log saat server shutdown biar tidak ada data hilang
        atexit.register(lambda: _flush_log_buffer(force=True))
        atexit.register(lambda: _flow_daily_save(force=True))
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)