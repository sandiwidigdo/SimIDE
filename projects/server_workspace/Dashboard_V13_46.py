#!/usr/bin/env python3
"""
Dashboard Water Pump System - V13_46
[V13_46] Mega 1 (Ground Tank): indikator kontrol pompa C (Satelite) = RADAR / BACKUP / RADAR DIPUTUS / BACKUP GAGAL / MANUAL,
         diturunkan dari field firmware v24: pump_sub, relay_seri_sub_open, sub_backup_fail, sub_radar_*_active.
         Status RUN pompa C kini juga membaca flow_c (saat normal pompa dijalankan radar, relay Mega mati).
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

from flask import Flask, render_template_string, jsonify, request, session, redirect, url_for, Response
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
    return render_template_string(LOGIN_TEMPLATE)

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template_string(DASHBOARD_TEMPLATE)

@app.route('/overview')
def overview():
    return render_template_string(OVERVIEW_TEMPLATE)

@app.route('/settings')
@login_required
def settings_page():
    return render_template_string(SETTINGS_TEMPLATE)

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

LOGIN_TEMPLATE = '''
<!DOCTYPE html>
<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Login</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;background:linear-gradient(135deg,#0f0c29,#302b63,#24243e);min-height:100vh;display:flex;justify-content:center;align-items:center;color:#fff}.login-container{background:rgba(15,25,45,.95);padding:40px;border-radius:20px;border:1px solid rgba(0,212,255,.3);width:100%;max-width:400px}.login-header{text-align:center;margin-bottom:30px}.login-header h1{font-size:1.8em;background:linear-gradient(135deg,#00d4ff,#e94560);-webkit-background-clip:text;background-clip:text;color:transparent}.input-group{margin-bottom:20px}.input-group label{display:block;margin-bottom:8px;color:#00d4ff}.input-group input{width:100%;padding:12px 15px;background:rgba(255,255,255,.1);border:1px solid rgba(0,212,255,.3);border-radius:10px;color:#fff;font-size:1em}.input-group input:focus{outline:none;border-color:#00d4ff}.btn-login{width:100%;padding:12px;background:linear-gradient(135deg,#00d4ff,#0099cc);border:none;border-radius:10px;color:#fff;font-size:1em;font-weight:700;cursor:pointer}.btn-login:hover{transform:scale(1.02)}.info-text{text-align:center;margin-top:20px;font-size:.7em;color:#666}</style>
</head><body><div class="login-container"><div class="login-header"><h1>💧 WATER PUMP</h1></div><div class="input-group"><label>🔐 Password</label><input type="password" id="password" placeholder="Masukkan password" onkeypress="if(event.key==='Enter')login()"></div><button class="btn-login" onclick="login()">LOGIN</button><div class="info-text">🔑 Default: 1029</div></div>
<script>async function login(){const p=document.getElementById('password').value;try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:p})});r.status===200?window.location.href='/dashboard':alert('Password salah')}catch(e){alert('Error')}}</script>
</body></html>
'''

OVERVIEW_TEMPLATE = '''<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Smart Dashboard Factory — KS Tubun 72</title>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root{
    --bg: #080b0e;
    --panel: #10171d;
    --panel-2: #141d24;
    --border: #253340;
    --border-soft: #1a252d;
    --text: #eef2f5;
    --text-dim: #7d8fa0;
    --text-faint: #47555f;
    --flow: #0fb8ab;
    --run: #16a34a;
    --standby: #64809a;
    --alarm: #e6231a;
    --planned: #4a5560;
    --amber: #f2a900;
  }
  *{ box-sizing:border-box; margin:0; padding:0; }
  html,body{ height:100%; }
  body{
    background:
      radial-gradient(circle at 15% 0%, rgba(15,184,171,0.05), transparent 45%),
      radial-gradient(circle at 85% 100%, rgba(242,169,0,0.04), transparent 45%),
      var(--bg);
    color: var(--text);
    font-family: 'IBM Plex Sans', sans-serif;
    height:100vh;
    display:flex;
    flex-direction:column;
    font-size:15px;
    overflow:hidden;
  }
  .mono{ font-family:'IBM Plex Mono', monospace; }
  header{
    display:flex; align-items:center; justify-content:space-between;
    padding: 10px 30px 9px 30px;
    border-bottom: 1px solid var(--border-soft);
    flex-shrink:0; flex-wrap:wrap; gap:12px;
  }
  .brand{ display:flex; align-items:center; gap:14px; }
  .brand-mark{
    width:38px; height:38px; border-radius:10px;
    background: linear-gradient(155deg, #1c2932, #0f171d);
    border:1px solid var(--border);
    display:flex; align-items:center; justify-content:center;
  }
  .brand-mark svg{ width:20px; height:20px; }
  .brand h1{ font-size:19px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase; line-height:1.15; }
  .brand p{ font-size:12px; color:var(--text-dim); margin-top:3px; }
  .header-right{ display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .live-badge{
    font-family:'IBM Plex Mono', monospace; font-size:11px; letter-spacing:0.05em; font-weight:600;
    color:var(--run); border:1px solid rgba(22,163,74,0.35); background: rgba(22,163,74,0.08);
    padding:6px 11px; border-radius:6px; display:flex; align-items:center; gap:6px;
  }
  .live-badge .pulse{ width:6px; height:6px; border-radius:50%; background:var(--run); animation:pulse 1.8s ease-in-out infinite; }
  .stat-chip{
    font-family:'IBM Plex Mono', monospace; font-size:12px; font-weight:600; letter-spacing:0.02em;
    padding:7px 13px; border-radius:7px; border:1px solid var(--border); background: var(--panel);
    display:flex; align-items:center; gap:7px; white-space:nowrap;
  }
  .stat-chip .dot{ width:7px; height:7px; border-radius:50%; }
  .clockbox{ text-align:right; padding-left:8px; border-left:1px solid var(--border-soft); }
  .clockbox .time{ font-family:'IBM Plex Mono', monospace; font-size:19px; font-weight:600; }
  .clockbox .date{ font-size:11px; color:var(--text-dim); margin-top:1px; }
  main{ flex:1; padding: 16px 30px 6px 30px; overflow:hidden; display:flex; align-items:flex-start; justify-content:center; min-height:0; }
  .pipeline-grid{
    display:grid;
    grid-template-columns: 208px 52px 208px 52px 208px 52px 208px 52px 208px 52px 208px 52px 208px;
    grid-auto-rows: auto;
    align-items:center;
    justify-content:center;
    column-gap:0; row-gap:0;
    max-width:1800px;
    width:100%;
    transform-origin: top center;
    transition: transform 0.25s ease;
  }
  .gcell{ display:flex; align-items:center; justify-content:center; padding:2px 0; }
  .pipe-h{
    width:100%; height:9px; position:relative; border-radius:3px;
    background: repeating-linear-gradient(90deg, var(--flow) 0 11px, transparent 11px 22px);
    background-size: 44px 9px; animation: flowH 1.1s linear infinite;
  }
  .pipe-h.idle{ background: repeating-linear-gradient(90deg, var(--text-faint) 0 8px, transparent 8px 16px); animation:none; opacity:0.5; }
  .pipe-h::after{
    content:''; position:absolute; right:-3px; top:50%; transform:translateY(-50%);
    width:0; height:0; border-top:11px solid transparent; border-bottom:11px solid transparent;
    border-left:16px solid var(--flow); filter: drop-shadow(0 0 3px rgba(15,184,171,0.5));
  }
  .pipe-h.idle::after{ border-left-color: var(--text-faint); }
  @keyframes flowH{ from{ background-position:0 0; } to{ background-position:44px 0; } }
  .pipe-v{
    width:11px; height:46px; position:relative; border-radius:4px;
    background-size:11px 22px;
  }
  .pipe-v.dir-up{ background: repeating-linear-gradient(0deg, var(--flow) 0 6px, transparent 6px 11px); animation: flowV-up 1.1s linear infinite; }
  .pipe-v.dir-down{ background: repeating-linear-gradient(0deg, var(--flow) 0 6px, transparent 6px 11px); animation: flowV-down 1.1s linear infinite; }
  .pipe-v.idle{ background: repeating-linear-gradient(0deg, var(--text-faint) 0 5px, transparent 5px 10px) !important; animation:none !important; opacity:0.5; }
  .pipe-v.dir-down::after{ content:''; position:absolute; bottom:-3px; left:50%; transform:translateX(-50%); width:0;height:0; border-left:10px solid transparent; border-right:10px solid transparent; border-top:14px solid var(--flow); filter: drop-shadow(0 0 3px rgba(15,184,171,0.5)); }
  .pipe-v.dir-up::after{ content:''; position:absolute; top:-3px; left:50%; transform:translateX(-50%); width:0;height:0; border-left:10px solid transparent; border-right:10px solid transparent; border-bottom:14px solid var(--flow); filter: drop-shadow(0 0 3px rgba(15,184,171,0.5)); }
  .pipe-v.idle.dir-down::after{ border-top-color: var(--text-faint); }
  .pipe-v.idle.dir-up::after{ border-bottom-color: var(--text-faint); }
  @keyframes flowV-up{ from{ background-position:0 0; } to{ background-position:0 -22px; } }
  @keyframes flowV-down{ from{ background-position:0 0; } to{ background-position:0 22px; } }
  .card{
    width:208px;
    background: linear-gradient(180deg, var(--panel-2), var(--panel));
    border:1px solid var(--border); border-radius:14px;
    padding:14px 15px 16px 15px;
    box-shadow: 0 10px 26px -12px rgba(0,0,0,0.55);
    transition: opacity 0.3s;
  }
  .card.card-offline{ opacity:0.45; }
  .card-head{ display:flex; align-items:center; justify-content:space-between; margin-bottom:9px; }
  .eyebrow{ font-family:'IBM Plex Mono', monospace; font-size:9.5px; letter-spacing:0.05em; color:var(--text-dim); }
  .status-pill{ display:flex; align-items:center; gap:5px; font-size:9.5px; font-weight:600; letter-spacing:0.02em; font-family:'IBM Plex Mono', monospace; }
  .status-pill .dot{ width:6px; height:6px; border-radius:50%; background:var(--run); box-shadow:0 0 7px var(--run); animation:pulse 1.8s ease-in-out infinite; }
  .status-pill.pill-offline{ color:var(--planned); }
  .status-pill.pill-offline .dot{ background:var(--planned); box-shadow:none; animation:none; }
  .pill-group{ display:flex; align-items:center; gap:8px; white-space:nowrap; }
  .pill-wifi{ font-family:'IBM Plex Mono',monospace; font-size:9px; font-weight:600;
              padding:1px 5px; border-radius:4px; background:rgba(255,255,255,.06); }
  .pill-wifi.wifi-good{ color:#4ade80; }
  .pill-wifi.wifi-warn{ color:#fbbf24; }
  .pill-wifi.wifi-bad { color:#f87171; }
  .card-head{ gap:8px; }
  @keyframes pulse{ 0%,100%{ opacity:1;} 50%{ opacity:0.35; } }
  @keyframes blink{ 0%,49%{ opacity:1;} 50%,100%{ opacity:0.15; } }
  @keyframes blink-border{
    0%,49%{ border-color: var(--alarm); box-shadow:0 0 0 1.5px var(--alarm), 0 0 18px rgba(230,35,26,0.35); }
    50%,100%{ border-color: rgba(230,35,26,0.25); box-shadow:none; }
  }
  .card h3{ font-size:14.5px; font-weight:600; margin-bottom:10px; }
  .vessel-row{ display:flex; gap:11px; align-items:flex-end; margin-bottom:10px; }
  .vessel{ width:38px; height:78px; border-radius:6px; border:1.5px solid var(--border); position:relative; overflow:hidden; background:#0d1318; flex-shrink:0; }
  .vessel .liquid{ position:absolute; left:0; right:0; bottom:0; background: linear-gradient(180deg, #5fe3d6, #2a9d94); animation: wobble 3.4s ease-in-out infinite; transition: height 0.6s ease; }
  .vessel .liquid.danger-liquid{ background: linear-gradient(180deg, #b91c1c, #6b0f0f); }
  .vessel .liquid::before{ content:''; position:absolute; top:-2px; left:0; right:0; height:5px; background: rgba(255,255,255,0.25); }
  @keyframes wobble{ 0%,100%{ filter:brightness(1);} 50%{ filter:brightness(1.08);} }
  .vessel .tick{ position:absolute; left:0; right:0; height:1.5px; }
  .vessel .tick.amber{ background: var(--amber); box-shadow:0 0 4px rgba(242,169,0,0.6); }
  .vessel .tick.red{ background: var(--alarm); box-shadow:0 0 4px rgba(230,35,26,0.6); }
  .alert-banner{
    display:flex; align-items:center; gap:6px; margin-top:9px; padding:6px 8px;
    background: rgba(230,35,26,0.12); border:1px solid rgba(230,35,26,0.4); border-radius:7px;
    font-size:10px; color:var(--alarm); font-weight:700; line-height:1.25;
    animation: blink-bg 0.9s steps(1) infinite;
  }
  @keyframes blink-bg{
    0%,49%{ background: rgba(230,35,26,0.16); border-color: rgba(230,35,26,0.55); }
    50%,100%{ background: rgba(230,35,26,0.04); border-color: rgba(230,35,26,0.15); }
  }
  .alert-banner .pulse-dot{ width:6px; height:6px; border-radius:50%; background:var(--alarm); flex-shrink:0; margin-top:2px; animation:blink 0.9s steps(1) infinite; }
  .readout .lvl{ font-family:'IBM Plex Mono', monospace; font-size:21px; font-weight:600; line-height:1; }
  .readout .lvl span{ font-size:11px; color:var(--text-dim); font-weight:500; }
  .readout .lbl{ font-size:10.5px; color:var(--text-dim); margin-top:4px; }
  .pumps{ display:flex; flex-direction:column; gap:5px; margin-top:10px; padding-top:10px; border-top:1px solid var(--border-soft); }
  .pump-row{ display:flex; align-items:center; justify-content:space-between; }
  .pump-name{ font-size:11px; color:var(--text-dim); font-weight:500; }
  .pump-state{ font-family:'IBM Plex Mono', monospace; font-size:9.5px; font-weight:700; letter-spacing:0.02em; padding:2px 7px; border-radius:4px; }
  .pump-state.run{ background: rgba(53,208,138,0.12); color:var(--run); border:1px solid rgba(53,208,138,0.3); }
  .pump-state.standby{ background: rgba(157,179,196,0.1); color:var(--standby); border:1px solid rgba(157,179,196,0.25); }
  .pump-state.err{ background: rgba(230,35,26,0.15); color:var(--alarm); border:1px solid rgba(230,35,26,0.4); }
  .ctl-chip{ font-family:'IBM Plex Mono', monospace; font-size:8.5px; font-weight:700; letter-spacing:0.02em; padding:1px 5px; border-radius:4px; border:1px solid; margin-left:6px; }
  .card.is-alarm{ animation: blink-border 0.9s steps(1) infinite; }
  .card.is-alarm .eyebrow{ color:var(--alarm); }
  .card.card-small{ width:196px; padding:12px 14px 14px 14px; }
  .card.card-small h3{ font-size:12.5px; margin-bottom:8px; }
  .card.card-small .vessel{ width:32px; height:64px; }
  .card.card-small .readout .lvl{ font-size:17px; }
  .endnode{ width:208px; background: var(--panel); border:1px solid var(--border); border-radius:13px; padding:13px 14px; text-align:center; transition: opacity 0.3s; }
  .endnode.endnode-offline{ opacity:0.45; }
  .endnode-head{ display:flex; align-items:center; justify-content:space-between; margin-bottom:2px; }
  .endnode .icon{ font-size:19px; margin-bottom:6px; }
  .endnode h4{ font-size:12px; font-weight:600; margin-bottom:6px; }
  .endnode .rate{ font-family:'IBM Plex Mono', monospace; font-size:21px; font-weight:600; line-height:1.1; color:var(--flow); }
  .endnode .rate .unit{ font-size:11px; color:var(--text-dim); font-weight:500; margin-left:4px; }
  .flow-val{ font-family:'IBM Plex Mono', monospace; font-size:21px; font-weight:600; line-height:1; color:var(--flow); }
  .flow-val span{ font-size:11px; color:var(--text-dim); font-weight:500; margin-left:4px; }
  .flow-val.flow-val-off{ color:var(--text-faint); }
  .endnode .rate.no-sensor{ color:var(--text-faint); font-size:11px; }
  .endnode .rate.rate-alarm{ color:var(--alarm); }
  .endnode .vol-row{ display:flex; justify-content:space-between; font-size:10px; color:var(--text-dim); margin-top:6px; padding-top:6px; border-top:1px dashed var(--border-soft); }
  .endnode .vol-row b{ color:var(--text); font-family:'IBM Plex Mono', monospace; }
  .endnode .rate-lbl{ font-size:10px; color:var(--text-faint); margin-top:3px; }
  footer{ border-top:1px solid var(--border-soft); padding: 10px 30px; display:flex; align-items:center; justify-content:space-between; flex-shrink:0; flex-wrap:wrap; gap:10px; }
  .legend{ display:flex; gap:20px; align-items:center; flex-wrap:wrap; }
  .legend-item{ display:flex; align-items:center; gap:7px; font-size:11.5px; color:var(--text-dim); }
  .legend-item .dot{ width:8px; height:8px; border-radius:50%; }
  .topbar{ height:5px; background: linear-gradient(90deg, var(--flow) 0%, var(--flow) 30%, var(--amber) 55%, var(--amber) 75%, var(--alarm) 100%); flex-shrink:0; }
  .telegram-note{ font-size:11.5px; color:var(--text-dim); }
  .telegram-note strong{ color:var(--text); font-weight:600; }
</style>
</head>
<body>
<div class="topbar"></div>
<header>
  <div class="brand">
    <div class="brand-mark"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2C12 2 5 10.5 5 15a7 7 0 0 0 14 0C19 10.5 12 2 12 2Z" stroke="#4fd1c5" stroke-width="1.6"/></svg></div>
    <div><h1>Smart Factory Dashboard</h1><p>Sistem Monitoring Pompa &amp; Level Air — KS Tubun 72</p></div>
  </div>
  <div class="header-right">
    <span class="live-badge"><span class="pulse"></span>LIVE</span>
    <div class="stat-chip" id="chipActive"><span class="dot" style="background:var(--run)"></span>-- SISTEM AKTIF</div>
    <div class="stat-chip" id="chipAlarm" style="display:none;"><span class="dot" style="background:var(--alarm)"></span>-- ALARM</div>
    <div class="clockbox"><div class="time mono" id="clock">--:--:--</div><div class="date" id="dateline">-</div></div>
  </div>
</header>
<main><div class="pipeline-grid" id="pipelineRoot"></div></main>
<footer>
  <div class="legend">
    <div class="legend-item"><span class="dot" style="background:var(--run)"></span>Pompa Running</div>
    <div class="legend-item"><span class="dot" style="background:var(--standby)"></span>Standby</div>
    <div class="legend-item"><span class="dot" style="background:var(--alarm)"></span>Alarm / Level Kritis</div>
    <div class="legend-item"><span class="dot" style="background:var(--planned)"></span>Offline</div>
  </div>
  <div class="telegram-note">Update otomatis tiap 5 detik · Terakhir: <strong id="lastUpdate">--:--:--</strong></div>
</footer>
<script>
function tick(){const now=new Date();const pad=n=>String(n).padStart(2,'0');document.getElementById('clock').textContent=pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds());const hari=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][now.getDay()];const bulan=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][now.getMonth()];document.getElementById('dateline').textContent=`${hari}, ${now.getDate()} ${bulan} ${now.getFullYear()}`;}
tick();setInterval(tick,1000);
function subCtrlInfo(node){const m=node.sub_ctrl||'';const map={RADAR:{txt:'RADAR',short:'radar',color:'#35d08a',desc:'dikontrol radar'},BACKUP:{txt:'BACKUP',short:'backup',color:'#f5a623',desc:'backup Mega aktif'},CUT:{txt:'RADAR DIPUTUS',short:'diputus',color:'#e6231a',desc:'radar macet ON, diputus Mega'},FAIL:{txt:'BACKUP GAGAL',short:'gagal',color:'#e6231a',desc:'pompa C tidak mengalir'},MANUAL:{txt:'MANUAL',short:'manual',color:'#00aaff',desc:'kontrol manual Mega'}};return map[m]||null;}
function pumpBadgeC(node){const ci=subCtrlInfo(node);const on=!!(node.pump_sub||(ci&&node.flow_c));const err=!!node.error_flow_c;const cls=err?'err':(on?'run':'standby');const txt=err?'ERROR':(on?'RUN':'STANDBY');const warn=(ci&&ci.txt==='RADAR'&&node.sub_radar_fault)?' ⚠':'';const chip=ci?`<span class="ctl-chip" style="color:${ci.color};border-color:${ci.color}" title="${ci.desc}">${ci.txt}${warn}</span>`:'';return `<div class="pump-row"><span class="pump-name">Satelite${chip}</span><span class="pump-state ${cls}">${txt}</span></div>`;}
function pumpBadge(label,isOn,isError){const cls=isError?'err':(isOn?'run':'standby');const txt=isError?'ERROR':(isOn?'RUN':'STANDBY');return `<div class="pump-row"><span class="pump-name">${label}</span><span class="pump-state ${cls}">${txt}</span></div>`;}
function statusPill(connected,rssi){
  const pill=connected
    ? `<span class="status-pill"><span class="dot"></span>AKTIF</span>`
    : `<span class="status-pill pill-offline"><span class="dot"></span>OFFLINE</span>`;
  if(!connected||rssi===undefined||rssi===null) return pill;
  const cls = rssi<=-80 ? 'wifi-bad' : rssi<=-70 ? 'wifi-warn' : 'wifi-good';
  return `<span class="pill-group">${pill}<span class="pill-wifi ${cls}">${rssi} dBm</span></span>`;
}
function vessel(levelCm,maxCm,dangerBelowCm,ticks){const pct=Math.max(0,Math.min(100,maxCm>0?(levelCm/maxCm)*100:0));const danger=dangerBelowCm!=null&&levelCm<=dangerBelowCm;let ticksHtml='';(ticks||[]).forEach(t=>{const bottomPct=Math.max(0,Math.min(98,maxCm>0?(t.value/maxCm)*100:0));ticksHtml+=`<div class="tick ${t.cls}" style="bottom:${bottomPct}%;"></div>`;});return `<div class="vessel"><div class="liquid ${danger?'danger-liquid':''}" style="height:${pct}%;"></div>${ticksHtml}</div>`;}
function alertBanner(msg){return msg?`<div class="alert-banner"><span class="pulse-dot"></span>${msg}</div>`:'';}
function cell(col,row,inner){return `<div class="gcell" style="grid-column:${col};grid-row:${row};">${inner}</div>`;}
function cellSpan(col,rowStart,rowEnd,items,gapPx){const inner=items.join(`<div style="height:${gapPx||10}px;"></div>`);return `<div class="gcell" style="grid-column:${col};grid-row:${rowStart} / ${rowEnd};align-self:start;flex-direction:column;justify-content:flex-start;">${inner}</div>`;}
function cardGroundTank(node){if(!node)return'';const gl=node.gl||0,maxCm=260,low=node.low_level||70;const isFatal=node.connected&&(gl<low||node.error_flow_c||(node.perm_a&&node.perm_b)||(node.error_sensor1&&node.error_sensor2));return `<div class="card ${!node.connected?'card-offline':(isFatal?'is-alarm':'')}"><div class="card-head"><span class="eyebrow">GROUND TANK</span>${statusPill(node.connected,node.wifi_rssi)}</div><h3>Ground Tank</h3><div class="vessel-row">${vessel(gl,maxCm,low)}<div class="readout"><div class="lvl">${gl.toFixed(0)}<span>cm</span></div><div class="lbl">dari ${maxCm} cm</div></div></div><div class="pumps">${pumpBadgeC(node)}${pumpBadge('Transfer A',node.pump_tr_a,node.perm_a)}${pumpBadge('Transfer B',node.pump_tr_b,node.perm_b)}</div>${isFatal?alertBanner('LEVEL KRITIS / SENSOR BERMASALAH'):''}</div>`;}
function cardTorenLt5(node){if(!node)return'';const gl=node.gl||0,maxCm=230,low=node.low_level||30,safe=node.safe_level||20;const isFatal=node.connected&&gl<=safe;const ticks=[{value:low,cls:'amber'},{value:safe,cls:'red'}];return `<div class="card ${!node.connected?'card-offline':(isFatal?'is-alarm':'')}"><div class="card-head"><span class="eyebrow">TOREN LANTAI 5</span>${statusPill(node.connected,node.wifi_rssi)}</div><h3>Toren Utama Lt. 5</h3><div class="vessel-row">${vessel(gl,maxCm,safe,ticks)}<div class="readout"><div class="lvl">${gl.toFixed(1)}<span>cm</span></div><div class="lbl">dari ${maxCm} cm</div></div></div><div class="pumps">${pumpBadge('Transfer Lab A',node.pump_tr_lab_a,node.perm_tr_lab_a)}${pumpBadge('Transfer Lab B',node.pump_tr_lab_b,node.perm_tr_lab_b)}<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-soft);"><div style="font-size:10.5px;color:var(--text-dim);margin-bottom:4px;">Debit Transfer</div><div class="flow-val ${(node.flow_lpm||0)>0?'':'flow-val-off'}">${Number(node.flow_lpm||0).toFixed(1)}<span>L/menit</span></div><div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-dim);margin-top:6px;"><span>Hari ini</span><b class="mono" style="color:var(--text);">${Number(node.volume_today_l||0).toFixed(0)} L</b></div><div style="display:flex;justify-content:space-between;font-size:10px;color:var(--text-dim);margin-top:3px;"><span>Rata-rata/hari</span><b class="mono" style="color:var(--text);">${node.volume_avg_daily_l!=null?Number(node.volume_avg_daily_l).toFixed(0)+' L':'--'}</b></div></div></div>${isFatal?alertBanner('LEVEL KRITIS — dekat ambang kritis'):''}</div>`;}
function cardToiletLt5(node){if(!node)return'';const gl=(node.water_level_cm!==undefined?node.water_level_cm:(node.gl||0));const maxCm=node.high_level_dk||90,low=node.low_level_dk||40,critical=node.critical_level_dk||25;const isFatal=node.connected&&gl<=critical;const ticks=[{value:low,cls:'amber'},{value:critical,cls:'red'}];return `<div class="card card-small ${!node.connected?'card-offline':(isFatal?'is-alarm':'')}"><div class="card-head"><span class="eyebrow">TOREN TOILET LT 5</span>${statusPill(node.connected,node.wifi_rssi)}</div><h3>Toren Toilet Lt.5</h3><div class="vessel-row">${vessel(gl,maxCm,critical,ticks)}<div class="readout"><div class="lvl">${gl.toFixed(1)}<span>cm</span></div><div class="lbl">dari ${maxCm} cm</div></div></div><div class="pumps">${pumpBadge('Pompa A (isi)',node.pump_pompa_a,node.perm_pompa_a)}${pumpBadge('Pompa B (isi)',node.pump_pompa_b,node.perm_pompa_b)}</div>${isFatal?alertBanner('LEVEL KRITIS — air rendah'):''}</div>`;}
function card4Pump(node,title,eyebrow,extFlowValue,extFlowConnected){if(!node)return'';const gl=node.gl||0,maxCm=node.high_level||100,low=node.low_level||50,safety=node.level_safety||40;const lockout=!!node.safety_lockout;const ticks=[{value:low,cls:'amber'},{value:safety,cls:'red'}];let dminRow='';if(node.flow_in_lpm!==undefined){dminRow=`<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-soft);display:flex;gap:12px;"><div style="flex:1;"><div style="font-size:10.5px;color:var(--text-dim);margin-bottom:4px;">Debit Isi (A/B)</div><div class="flow-val ${(node.flow_in_lpm||0)>0?'':'flow-val-off'}">${Number(node.flow_in_lpm||0).toFixed(1)}<span>L/menit</span></div></div><div style="flex:1;"><div style="font-size:10.5px;color:var(--text-dim);margin-bottom:4px;">Debit Output (C/D)</div><div class="flow-val ${(node.flow_out_lpm||0)>0?'':'flow-val-off'}">${Number(node.flow_out_lpm||0).toFixed(1)}<span>L/menit</span></div></div></div>`;}let extRow='';if(extFlowValue!==undefined&&extFlowValue!==null){const isRun=extFlowConnected;extRow=`<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-soft);"><div style="font-size:10.5px;color:var(--text-dim);margin-bottom:4px;">Outlet Proses</div><div class="flow-val ${isRun?'':'flow-val-off'}">${Number(extFlowValue).toFixed(1)}<span>L/menit</span></div></div>`;}return `<div class="card ${!node.connected?'card-offline':(lockout?'is-alarm':'')}"><div class="card-head"><span class="eyebrow">${eyebrow}</span>${statusPill(node.connected,node.wifi_rssi)}</div><h3>${title}</h3><div class="vessel-row">${vessel(gl,maxCm,safety,ticks)}<div class="readout"><div class="lvl" style="${lockout?'color:var(--alarm);':''}">${gl.toFixed(1)}<span>cm</span></div><div class="lbl">dari ${maxCm} cm</div></div></div><div class="pumps">${pumpBadge('Pompa A (isi)',node.pump_soft_a,node.perm_soft_a)}${pumpBadge('Pompa B (isi)',node.pump_soft_b,node.perm_soft_b)}${pumpBadge('Pompa C (out)',node.pump_soft_c,node.perm_soft_c)}${pumpBadge('Pompa D (out)',node.pump_soft_d,node.perm_soft_d)}${dminRow}${extRow}</div>${lockout?alertBanner('LEVEL KRITIS — pompa A&B stop otomatis'):''}</div>`;}
function cardSupplyCoating(node){if(!node)return'';const gl=node.gl||0,maxCm=145,low=node.low_level||60,safe=node.safe_level||50;const bothFail=!!node.both_fail;const critical=!!node.safety_lockout;const isFatal=node.connected&&(bothFail||critical);const ticks=[{value:low,cls:'amber'},{value:safe,cls:'red'}];const sensorErr=node.error_sensor1||node.error_sensor2;const sol=!!node.solenoid_on;return `<div class="card card-small ${!node.connected?'card-offline':(isFatal?'is-alarm':'')}"><div class="card-head"><span class="eyebrow">TOREN SUPPLY COATING</span>${statusPill(node.connected,node.wifi_rssi)}</div><h3>Toren Supply Coating</h3><div class="vessel-row">${vessel(gl,maxCm,safe,ticks)}<div class="readout"><div class="lvl" style="${critical?'color:var(--alarm);':''}">${gl.toFixed(1)}<span>cm</span></div><div class="lbl">dari ${maxCm} cm</div></div></div><div class="pumps">${pumpBadge('Solenoid Input',sol,false)}</div><div style="font-size:0.7em;color:#8899aa;margin-top:4px;">Sensor Aktif: US ${node.sensor_active||'-'}${sensorErr&&!bothFail?' <span style="color:var(--alarm);">(1 sensor error)</span>':''}</div>${isFatal?alertBanner(bothFail?'BOTH SENSOR FAIL — level tidak terbaca':'LEVEL KRITIS — air rendah'):''}</div>`;}
function endnode(icon,label,rateText,sublabel,hasData,connected,alarm,volumes){const showPill=connected!==undefined;let volHtml='';if(volumes&&volumes.length){volHtml=volumes.map(v=>`<div class="vol-row"><span>${v.label}</span><b>${v.value}</b></div>`).join('');}return `<div class="endnode ${showPill&&!connected?'endnode-offline':''}"><div class="endnode-head"><div class="icon">${icon}</div>${showPill?statusPill(connected):''}</div><h4>${label}</h4><div class="rate ${hasData?(alarm?'rate-alarm':''):'no-sensor'}">${rateText}</div><div class="rate-lbl">${sublabel}</div>${volHtml}</div>`;}
async function fetchOverview(){try{const res=await fetch('/api/public_data');if(!res.ok)return;const data=await res.json();const n=data.nodes||{};const mega1=n.mega1,mega2=n.mega2,dk1=n.dk1,mega3=n.mega3,mega4=n.mega4,mega5=n.mega5,mega6=n.mega6,extFlow=n.ext_flow;let html='';
html+=cellSpan(1,1,4,[cardTorenLt5(mega2),`<div class="pipe-v dir-up ${mega1&&mega1.connected?'':'idle'}"></div>`,cardGroundTank(mega1)],10);
html+=cell(2,1,`<div class="pipe-h ${mega2&&mega2.connected?'':'idle'}"></div>`);
html+=cell(3,1,`<div class="pipe-h ${mega2&&mega2.connected?'':'idle'}"></div>`);
html+=cell(4,1,`<div class="pipe-h ${mega2&&mega2.connected?'':'idle'}"></div>`);
html+=cell(5,1,`<div class="pipe-h ${mega2&&mega2.connected?'':'idle'}"></div>`);
html+=cell(6,1,`<div class="pipe-h ${mega2&&mega2.connected?'':'idle'}"></div>`);
html+=cell(7,1,cardSupplyCoating(mega3));
html+=cell(8,1,`<div class="pipe-h ${mega4&&mega4.connected?'':'idle'}"></div>`);
html+=cellSpan(9,1,4,[card4Pump(mega4,'Toren Softener','TOREN SOFTENER',extFlow?extFlow.flow_soft_out:undefined,extFlow?extFlow.connected:false),`<div class="pipe-v dir-down ${mega4&&mega4.connected?'':'idle'}"></div>`,endnode('🏭','Ruang Dipping (Coating)',extFlow?(extFlow.flow_soft_out||0).toFixed(1)+'<span class="unit">L/menit</span>':'--','dari Toren Softener',!!extFlow,extFlow&&extFlow.connected)],14);
html+=cell(10,1,`<div class="pipe-h ${mega4&&mega4.connected?'':'idle'}"></div>`);
html+=cell(11,1,card4Pump(mega5,'Toren RO','TOREN RO',undefined));
html+=cell(12,1,`<div class="pipe-h ${mega5&&mega5.connected?'':'idle'}"></div>`);
html+=cellSpan(13,1,4,[card4Pump(mega6,'Toren Dmin','TOREN DMIN',extFlow?extFlow.flow_ro_out:undefined,extFlow?extFlow.connected:false),`<div class="pipe-v dir-down ${mega6&&mega6.connected?'':'idle'}"></div>`,endnode('🏭','Ruang Dipping (Coating)',extFlow?(extFlow.flow_ro_out||0).toFixed(1)+'<span class="unit">L/menit</span>':'--','dari Toren Dmin',!!extFlow,extFlow&&extFlow.connected,false,extFlow?[{label:'Volume Harian',value:(extFlow.volume_ro_today_l||0).toFixed(1)+' L'},{label:'Volume Mingguan',value:(extFlow.volume_ro_week_l||0).toFixed(1)+' L'}]:null)],14);
html+=cellSpan(3,2,4,[`<div class="pipe-v dir-down ${mega2&&mega2.connected?'':'idle'}" style="height:20px;"></div>`,cardToiletLt5(dk1),`<div class="pipe-v dir-down ${dk1&&dk1.connected?'':'idle'}" style="height:20px;"></div>`,endnode('🚻','Toilet Gedung Sisi Selatan',dk1?(dk1.flow3||0).toFixed(1)+'<span class="unit">L/menit</span>':'--','Flow Toilet A · dari Toren Toilet Lt.5',!!dk1&&dk1.connected,dk1&&dk1.connected,!!(dk1&&dk1.flow_alarm3)),endnode('🚻','Toilet Gedung Sisi Utara',dk1?(dk1.flow4||0).toFixed(1)+'<span class="unit">L/menit</span>':'--','Flow Toilet B · dari Toren Toilet Lt.5',!!dk1&&dk1.connected,dk1&&dk1.connected,!!(dk1&&dk1.flow_alarm4))],10);
html+=cellSpan(5,2,4,[`<div class="pipe-v dir-down ${mega2&&mega2.connected?'':'idle'}" style="height:20px;"></div>`,endnode('🪥','Mesin Polish','--','dari Toren Lantai 5',false,mega2&&mega2.connected)],8);
document.getElementById('pipelineRoot').innerHTML=html;fitPipelineGrid();
const mainNodes=[mega1,mega2,dk1,mega3,mega4,mega5,mega6].filter(Boolean);const activeCount=mainNodes.filter(x=>x.connected).length;document.getElementById('chipActive').innerHTML=`<span class="dot" style="background:var(--run)"></span>${activeCount}/${mainNodes.length} SISTEM AKTIF`;
let alarmCount=0;
if(mega1&&mega1.connected&&((mega1.gl||0)<(mega1.low_level||70)||(mega1.perm_a&&mega1.perm_b)))alarmCount++;
if(mega2&&mega2.connected&&(mega2.gl||0)<=(mega2.safe_level||30))alarmCount++;
if(dk1&&dk1.connected&&(dk1.water_level_cm!==undefined)&&dk1.water_level_cm<=(dk1.critical_level_dk||25))alarmCount++;
if(mega2&&mega2.connected&&mega2.esp32_temp_alarm&&!mega2.esp32_temp_alarm_ack)alarmCount++;
if(mega1&&mega1.connected&&mega1.esp32_temp_alarm&&!mega1.esp32_temp_alarm_ack)alarmCount++;
if(mega4&&mega4.connected&&mega4.esp32_temp_alarm&&!mega4.esp32_temp_alarm_ack)alarmCount++;
if(mega5&&mega5.connected&&mega5.esp32_temp_alarm&&!mega5.esp32_temp_alarm_ack)alarmCount++;
if(mega6&&mega6.connected&&mega6.esp32_temp_alarm&&!mega6.esp32_temp_alarm_ack)alarmCount++;
[mega4,mega5,mega6].forEach(x=>{if(x&&x.connected&&x.safety_lockout)alarmCount++;});
if(mega3&&mega3.connected&&(mega3.both_fail||mega3.safety_lockout||(mega3.esp32_temp_alarm&&!mega3.esp32_temp_alarm_ack)))alarmCount++;
const chipAlarm=document.getElementById('chipAlarm');if(alarmCount>0){chipAlarm.style.display='flex';chipAlarm.style.animation='blink-bg 0.9s steps(1) infinite';chipAlarm.innerHTML=`<span class="dot" style="background:var(--alarm)"></span>${alarmCount} ALARM`;}else{chipAlarm.style.display='none';}
document.getElementById('lastUpdate').textContent=data.last_update||'--:--:--';}catch(e){console.error('Gagal ambil data overview:',e);}}
function fitPipelineGrid(){const mainEl=document.querySelector('main');const grid=document.getElementById('pipelineRoot');if(!mainEl||!grid||!grid.firstChild)return;grid.style.transform='scale(1)';const gw=grid.scrollWidth,gh=grid.scrollHeight;const availW=mainEl.clientWidth,availH=mainEl.clientHeight;if(gw===0||gh===0)return;const scale=Math.min(availW/gw,availH/gh,1);grid.style.transform=`scale(${scale})`;}
window.addEventListener('resize',fitPipelineGrid);
fetchOverview();setInterval(fetchOverview,5000);
</script>
</body>
</html>
'''
# ============================================================
#  DASHBOARD_TEMPLATE - [V13_11] Update besar:
#    1) generateCardTorenLt5 sekarang render kotak suhu chip ESP32-C3 +
#       kipas + alarm overheat + tombol ACK + tombol mode AUTO/ON/OFF,
#       PERSIS seperti generateCard() generic yang dipakai mega1.
#    2) Tambah fungsi JS ackEsp32OverheatMega2() & setEsp32FanModeMega2()
#       yang POST ke endpoint yang sama dengan mega1 (node_key: 'mega2').
# ============================================================
DASHBOARD_TEMPLATE = '''
<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>💧 Water Pump</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',sans-serif;background:linear-gradient(135deg,#0f0c29,#302b63,#24243e);color:#fff;min-height:100vh;padding:20px}
.container{max-width:1600px;margin:0 auto}
.header{text-align:center;padding:20px;background:rgba(255,255,255,.05);border-radius:20px;margin-bottom:30px}
.header h1{font-size:2em;background:linear-gradient(135deg,#00d4ff,#e94560);-webkit-background-clip:text;background-clip:text;color:transparent}
.summary{display:flex;justify-content:center;gap:20px;flex-wrap:wrap;margin-top:15px}
.badge{background:rgba(0,0,0,.5);padding:8px 16px;border-radius:25px;font-size:.85em}
.badge.online{color:#0f0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:20px;margin-bottom:30px}
.card{background:rgba(15,25,45,.85);border-radius:20px;padding:20px;border:1px solid rgba(0,212,255,.25);transition:transform .3s,filter .4s,opacity .4s;position:relative}
.card.fatal-blink{animation:fatalBlink 1s infinite;border:2px solid #f44}
@keyframes fatalBlink{0%,100%{background:rgba(15,25,45,.85);box-shadow:0 0 25px 5px rgba(255,68,68,.8)}50%{background:rgba(120,10,10,.85);box-shadow:0 0 45px 12px rgba(255,68,68,1)}}
.card.offline-card{filter:grayscale(1) brightness(.55);opacity:.7;border:1px solid rgba(150,150,150,.35)}
.card:hover{transform:translateY(-5px)}
.card-title{font-size:1.1em;color:#00d4ff;border-left:4px solid #00d4ff;padding-left:12px;margin-bottom:15px;display:flex;justify-content:space-between;align-items:center}
.status-dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px}
.status-dot.online{background:#0f0}
.status-dot.offline{background:#f44;animation:blink 1s infinite}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
.wifi-badge{display:inline-block;font-size:0.7em;font-weight:600;margin-left:8px;padding:2px 7px;border-radius:9px;vertical-align:middle}
.wifi-badge.wifi-good{color:#0f0;background:rgba(0,255,0,0.12)}
.wifi-badge.wifi-warn{color:#ffcc00;background:rgba(255,204,0,0.12)}
.wifi-badge.wifi-bad{color:#f44;background:rgba(255,68,68,0.12)}
.tank-container{display:flex;align-items:center;justify-content:center;gap:25px;margin-bottom:15px;flex-wrap:wrap}
.tank{width:110px;height:180px;background:rgba(0,0,0,.4);border:2px solid #00d4ff;border-radius:10px;position:relative;overflow:hidden;flex-shrink:0}
.tank-water{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(180deg,rgba(0,212,255,.3),#00d4ff);transition:height .8s ease;border-radius:0 0 8px 8px}
.tank-water.danger{background:linear-gradient(180deg,rgba(255,68,68,.3),#f44)}
.tank-water.warning{background:linear-gradient(180deg,rgba(255,170,0,.3),#fa0)}
.tank-water.full{background:linear-gradient(180deg,rgba(0,255,136,.3),#0f8)}
.tank-label{position:absolute;top:4px;left:50%;transform:translateX(-50%);font-size:.5em;color:#8899aa;background:rgba(0,0,0,.6);padding:2px 8px;border-radius:10px;z-index:2;white-space:nowrap}
.tank-level-text{position:absolute;bottom:4px;left:50%;transform:translateX(-50%);font-size:.65em;font-weight:700;color:#fff;text-shadow:0 0 8px rgba(0,0,0,.9);z-index:2;background:rgba(0,0,0,.5);padding:1px 6px;border-radius:8px}
.tank-extra{margin:0 0 12px 0;padding:8px 12px;background:rgba(0,0,0,.2);border-radius:10px}
.tank-extra .status{font-size:.8em;margin-top:4px}
.tank-extra .status:first-child{margin-top:0}
.tank-info .level{font-size:2.9em;font-weight:700;color:#00d4ff;line-height:1.1;margin-bottom:4px}
.tank-info .status{font-size:.8em;margin-top:4px}
.toren-empty{color:#fa0;font-weight:700}
.toren-full{color:#0f8}
.pump-status-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0}
.pump-status-item{background:rgba(0,0,0,.3);border-radius:10px;padding:8px;text-align:center;border-left:3px solid #888}
.pump-status-item .pump-name{font-size:.6em;color:#8899aa;text-transform:uppercase}
.pump-status-item .pump-state{font-size:.9em;font-weight:700;margin-top:2px}
.pump-state.on{color:#0f8}
.pump-state.off{color:#f44}
.pump-state.error{color:#fa0;animation:blink .5s infinite}
.pump-indicator{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}
.pump-indicator.on{background:#0f8;box-shadow:0 0 8px #0f8}
.pump-indicator.off{background:#f44}
.pump-indicator.error{background:#fa0;box-shadow:0 0 8px #fa0;animation:blink .5s infinite}
.flow-row{display:flex;justify-content:center;gap:15px;margin:6px 0;font-size:.8em}
.flow-dot{display:inline-block;width:10px;height:10px;border-radius:50%}
.flow-dot.on{background:#0f8}
.flow-dot.off{background:#f44}
.error-box{background:rgba(233,69,96,.15);border:1px solid #e94560;border-radius:10px;padding:6px 10px;margin-top:8px;font-size:.75em;display:flex;justify-content:space-between;align-items:center}
.no-error{background:rgba(0,255,0,.08);border-color:#0f0}
.reset-btn{background:#fa0;color:#0a0e17;border:none;border-radius:8px;padding:6px 14px;font-size:.7em;font-weight:700;cursor:pointer;transition:all .3s}
.reset-btn:hover{transform:scale(1.05);opacity:.9}
.reset-all-btn{background:#e94560;color:#fff;border:none;border-radius:8px;padding:8px 20px;font-size:.8em;font-weight:700;cursor:pointer;transition:all .3s}
.reset-all-btn:hover{transform:scale(1.05);opacity:.9}
.chart-container{background:rgba(15,25,45,.85);border-radius:20px;padding:20px;margin-bottom:30px}
.chart-container h3{color:#00d4ff;margin-bottom:15px}
.history-section{background:rgba(15,25,45,.85);border-radius:20px;padding:20px}
.history-table{width:100%;font-size:.7em;border-collapse:collapse}
.history-table th,.history-table td{padding:6px 10px;text-align:left;border-bottom:1px solid rgba(255,255,255,.1)}
.history-table th{background:rgba(0,212,255,.2);color:#00d4ff}
.scrollable{max-height:250px;overflow-y:auto}
.user-info{position:fixed;top:15px;right:15px;background:rgba(0,0,0,.6);padding:8px 15px;border-radius:25px;font-size:.75em;z-index:100;display:flex;gap:10px;align-items:center}
.user-info button{background:0 0;border:none;color:#e94560;cursor:pointer}
.footer{text-align:center;margin-top:30px;color:#666;font-size:.75em}
.refresh{text-align:center;color:#888;font-size:.7em;margin-top:10px}
.toast{position:fixed;bottom:20px;right:20px;background:#00d4ff;color:#0a0e17;padding:12px 20px;border-radius:12px;z-index:1001;font-weight:700;animation:slideIn .3s ease}
@keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
@media(max-width:600px){.grid{grid-template-columns:1fr}.pump-status-grid{grid-template-columns:1fr}.tank-container{flex-direction:column}.tank{width:90px;height:140px}}
</style></head>
<body>

<div class="user-info"><span>👤 operator</span><button onclick="location.href='/settings'" style="margin-right:8px;">⚙️ Settings</button><button onclick="logout()">🚪 Logout</button></div>
<div class="container">
<div class="header">
<h1>💧 SMART FACTORY DASHBOARD</h1>
<p style="color:#8899aa;">Water Supply Monitoring System</p>
<div class="summary" id="summaryStats"></div>
<div class="refresh" id="refreshInfo">Last update: --:--:--</div>
<div style="margin-top:10px;"><button class="reset-all-btn" onclick="resetAll()">🔄 Reset All Errors</button></div>
</div>

<div class="grid" id="nodeGrid"></div>

<div class="chart-container">
<h3>📊 GROUND LEVEL COMPARISON <span style="font-size:0.6em;font-weight:400;color:#8899aa;">(1 titik per 5 menit, 24 jam terakhir)</span></h3>
<div style="position:relative;width:100%;height:460px;"><canvas id="comparisonChart"></canvas></div>
</div>

<div class="history-section">
<h3>📋 Event History</h3>
<div class="scrollable"><table class="history-table"><thead><tr><th>Waktu</th><th>Tipe</th><th>Pesan</th></tr></thead><tbody id="historyBody"><tr><td colspan="3">Loading...</td></tr></tbody></table></div>
</div>
<div class="footer">Water Pump Monitoring System | 5 ESP32-C3 + 5 MEGA + 1 ESP32 DevKit (Toren Toilet)</div>
</div>
<div id="toastContainer"></div>

<div id="downloadLogModal" style="display:none;position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);z-index:2000;align-items:center;justify-content:center;">
  <div style="background:#141a2e;border:1px solid rgba(0,212,255,.3);border-radius:16px;padding:24px;max-width:380px;width:90%;">
    <input type="hidden" id="dlModalNodeId">
    <h3 id="dlModalTitle" style="color:#00d4ff;margin-bottom:16px;font-size:1em;">📥 Download Log</h3>
    <div style="font-size:.75em;color:#8899aa;margin-bottom:14px;">Log tersimpan di server. Kosongkan tanggal untuk download SEMUA log, atau isi rentang untuk log spesifik.</div>
    <div style="margin-bottom:10px;">
      <label style="font-size:.75em;color:#aabbcc;display:block;margin-bottom:4px;">Dari tanggal</label>
      <input type="date" id="dlFrom" style="width:100%;padding:8px 10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#fff;">
    </div>
    <div style="margin-bottom:16px;">
      <label style="font-size:.75em;color:#aabbcc;display:block;margin-bottom:4px;">Sampai tanggal</label>
      <input type="date" id="dlTo" style="width:100%;padding:8px 10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#fff;">
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button onclick="confirmDownloadRange()" style="flex:1 1 auto;padding:9px 12px;background:linear-gradient(135deg,#00d4ff,#0099cc);border:none;border-radius:8px;color:#fff;font-weight:700;cursor:pointer;font-size:.8em;">📅 Download Rentang</button>
      <button onclick="confirmDownloadAll()" style="flex:1 1 auto;padding:9px 12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);border-radius:8px;color:#fff;cursor:pointer;font-size:.8em;">📦 Download Semua</button>
    </div>
    <div style="margin-top:14px;padding-top:12px;border-top:1px dashed rgba(255,170,0,.3);">
      <div style="font-size:.7em;color:#fa0;margin-bottom:8px;">⚠️ Jalur darurat — blocking device 16+ detik. Pakai hanya kalau log server rusak/hilang.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button onclick="confirmDownloadDevice()" style="flex:1 1 auto;padding:8px 12px;background:rgba(255,170,0,.15);border:1px solid #fa0;border-radius:8px;color:#fa0;cursor:pointer;font-size:.75em;">🆘 Download dari SD Device</button>
        <button onclick="confirmImportDevice()" style="flex:1 1 auto;padding:8px 12px;background:rgba(0,255,136,.15);border:1px solid #0f8;border-radius:8px;color:#0f8;cursor:pointer;font-size:.75em;">🔄 Sync dari SD ke Server</button>
      </div>
    </div>
    <button onclick="closeDownloadModal()" style="width:100%;margin-top:12px;padding:8px;background:transparent;border:none;color:#8899aa;cursor:pointer;font-size:.75em;">Batal</button>
  </div>
</div>

<script>
let comparisonChart;
const NODE_NAMES={'mega1':'GROUND TANK','mega2':'TOREN LANTAI 5','dk1':'TOREN TOILET LT 5','mega3':'TOREN SUPPLY COATING','mega4':'TOREN SOFTENER','mega5':'TOREN RO','mega6':'TOREN DMIN'};

// [V13_16 Fix] Badge chip per node untuk judul kartu dashboard
const CHIP_BADGE = {
    'mega1': 'C3',
    'mega2': 'DEVKIT',
    'mega3': 'DEVKIT',
    'mega4': 'S3',
    'mega5': 'DEVKIT',
    'mega6': 'S3',
    'dk1': 'DEVKIT',
    'ext_flow': 'DEVKIT'
};
function chipBadgeHTML(id){
    const b = CHIP_BADGE[id];
    if(!b) return '';
    return ` <span style="display:inline-block;font-size:0.55em;font-weight:700;padding:2px 6px;border-radius:4px;background:rgba(0,212,255,0.15);color:#00d4ff;border:1px solid rgba(0,212,255,0.35);vertical-align:middle;margin-left:6px;letter-spacing:0.5px;">${b}</span>`;
}
const NODE_LIST=['mega1','mega2','dk1','mega3','mega4','mega5','mega6'];
const CHART_LIST=['mega1','mega2','dk1','mega3','mega4','mega5','mega6'];
// v13_20: TANK_MAX per node (sesuai tinggi fisik toren)
const TANK_MAX_PER_NODE = {
    'mega1': 260,   // Ground Tank — sesuaikan tinggi fisik
    'mega2': 230,   // Toren Lt 5 — sesuaikan
    'mega3': 145,   // Toren Supply Coating — 145 cm (sinkron TANK_HEIGHT_CM di firmware DevKit)
    'mega4': 100,   // Toren Softener — 100 cm
    'mega5': 120,   // Toren RO — sesuaikan
    'mega6': 120,   // Toren DMIN — sesuaikan
    'dk1': 100,      // Toren Toilet — sesuaikan
};

function getTankMax(nodeId){
    return TANK_MAX_PER_NODE[nodeId] || 100;
}

// [V13_16] Master list error untuk dashboard (bahasa ramah teknisi)
const ERROR_REFERENCE = {
    'RADAR_STUCK_OFF': {kat:'RADAR', icon:'🔴', judul:'RADAR TOREN LT.5 MACET (TIDAK MENYALAKAN POMPA)', desc:'Toren Lt.5 rendah, tidak ada pompa jalan > 10 menit. Backup mengambil alih.', saran:'Periksa/ganti radar. Setelah normal, sistem otomatis kembali ke radar.'},
    'RADAR_STUCK_ON': {kat:'RADAR', icon:'🔴', judul:'RADAR TOREN LT.5 MACET (POMPA TIDAK BERHENTI)', desc:'Toren penuh tetapi pompa tetap jalan > 60 detik. Jalur radar diputus relay seri.', saran:'Periksa/ganti radar. Setelah normal, sistem otomatis kembali ke radar.'},
    'PUMP_A_PERMANENT_FAIL': {kat:'POMPA', icon:'🔴', judul:'BACKUP: POMPA A TIDAK MENGALIR', desc:'Pompa A tidak mengalir saat backup aktif.', saran:'Cek pompa A, valve, flow switch A.'},
    'PUMP_B_PERMANENT_FAIL': {kat:'POMPA', icon:'🔴', judul:'BACKUP: POMPA B TIDAK MENGALIR', desc:'Pompa B tidak mengalir saat backup aktif.', saran:'Cek pompa B, valve, flow switch B.'},
    'BOTH_PUMPS_FAIL': {kat:'POMPA', icon:'🔴', judul:'BACKUP GAGAL: KEDUA POMPA TIDAK MENGALIR', desc:'Radar bermasalah dan kedua pompa tidak mengalir. Kontrol kembali ke radar; backup coba lagi tiap 15 menit.', saran:'SEGERA cek radar, pompa A/B, valve, dan suplai ground tank.'},
    'PUMP_COLLISION': {kat:'POMPA', icon:'🔴', judul:'POMPA A DAN B JALAN BERSAMAAN', desc:'Flow A dan B aktif bersamaan.', saran:'Cek relay (mungkin lengket) dan wiring A/B.'},
    'FLOW_SWITCH_A_SUSPECT': {kat:'SENSOR', icon:'🟡', judul:'FLOW SWITCH A DICURIGAI', desc:'Relay A tertutup tapi flow A tidak terbaca > 60 detik.', saran:'Cek flow switch A dan pompa A.'},
    'FLOW_SWITCH_B_SUSPECT': {kat:'SENSOR', icon:'🟡', judul:'FLOW SWITCH B DICURIGAI', desc:'Relay B tertutup tapi flow B tidak terbaca > 60 detik.', saran:'Cek flow switch B dan pompa B.'},
    'SENSOR1 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 1 RUSAK', desc:'Sensor ultrasonic 1 tidak respon 3× berturut-turut.', saran:'Cek kabel & jarak objek sensor ultrasonic 1.'},
    'SENSOR2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 2 RUSAK', desc:'Sensor ultrasonic 2 tidak respon 3× berturut-turut.', saran:'Cek kabel & jarak objek sensor ultrasonic 2.'},
    'SENSOR1&2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 1 & 2 RUSAK', desc:'Kedua sensor ultrasonic tidak respon.', saran:'Cek kabel kedua sensor & koneksi ke board.'},
    'BOTH SENSOR FAIL': {kat:'SENSOR', icon:'🔴', judul:'SENSOR MATI', desc:'Kedua sensor ultrasonic gagal baca.', saran:'Cek kabel & power sensor, restart jika perlu.'},
    'T2 SENSOR1 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2-1 RUSAK', desc:'Sensor Toren-2 (1) tidak respon.', saran:'Cek kabel & jarak objek sensor T2-1.'},
    'T2 SENSOR2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2-2 RUSAK', desc:'Sensor Toren-2 (2) tidak respon.', saran:'Cek kabel & jarak objek sensor T2-2.'},
    'T2 SENSOR1&2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2 1 & 2 RUSAK', desc:'Kedua sensor Toren-2 tidak respon.', saran:'Cek kabel kedua sensor T2.'},
    'T2 BOTH SENSOR FAIL': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2 MATI', desc:'Kedua sensor Toren-2 gagal baca.', saran:'Cek kabel kedua sensor T2.'},
    'TR_LAB_A PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA A GAGAL TOTAL', desc:'Flow A tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa A, valve, dan flow switch A.'},
    'TR_LAB_B PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA B GAGAL TOTAL', desc:'Flow B tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_A PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER A GAGAL TOTAL', desc:'Flow A tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa A, valve, dan flow switch A.'},
    'SOFT_B PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER B GAGAL TOTAL', desc:'Flow B tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_C PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER C GAGAL TOTAL', desc:'Flow C tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa C, valve, dan flow switch C.'},
    'SOFT_D PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER D GAGAL TOTAL', desc:'Flow D tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa D, valve, dan flow switch D.'},
    'LEVEL KRITIS': {kat:'LEVEL', icon:'🟡', judul:'AIR KRITIS', desc:'Level air mendekati ambang kritis.', saran:'Cek Ground Tank & pompa transfer utama.'},
    'GL2 LOW CRITICAL': {kat:'LEVEL', icon:'🟡', judul:'TOREN-2 AIR KRITIS', desc:'Level Toren-2 di bawah 50 cm (ambang kritis).', saran:'Cek suplai ke Toren-2 & valve inlet.'},
    'EXT_LOCKOUT': {kat:'POMPA', icon:'🟡', judul:'CUTOFF AKTIF', desc:'Pompa output dikunci karena cutoff volume dari Ext Flow LT4.', saran:'Tekan tombol EXT_RESET fisik di LT4, atau via dashboard.'},
    'OVERHEAT ESP32': {kat:'PANEL', icon:'🔴', judul:'PANEL PANAS', desc:'Suhu chip ESP32 melewati ambang aman.', saran:'Cek kipas panel & ventilasi box panel.'},
    'OVERHEAT ESP32-C3': {kat:'PANEL', icon:'🔴', judul:'PANEL PANAS', desc:'Suhu chip ESP32-C3 melewati ambang aman.', saran:'Cek kipas panel & ventilasi box panel.'}
};
Object.assign(ERROR_REFERENCE, {
  'FLOW_A ERR': {kat:'POMPA', icon:'🔴', judul:'FLOW A GAGAL', desc:'Flow switch A tidak mendeteksi aliran.', saran:'Cek flow switch A dan pompa A.'},
  'FLOW_B ERR': {kat:'POMPA', icon:'🔴', judul:'FLOW B GAGAL', desc:'Flow switch B tidak mendeteksi aliran.', saran:'Cek flow switch B dan pompa B.'},
  'FLOW_C ERR': {kat:'POMPA', icon:'🔴', judul:'FLOW C GAGAL (Satelite)', desc:'Pompa Satelite tidak mengalir.', saran:'Cek pompa Satelite dan flow switch C.'},
  'TRANSFER_A PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'TRANSFER A GAGAL TOTAL', desc:'Pompa A gagal setelah retry habis.', saran:'Cek fisik pompa A, valve, dan flow switch A.'},
  'TRANSFER_B PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'TRANSFER B GAGAL TOTAL', desc:'Pompa B gagal setelah retry habis.', saran:'Cek fisik pompa B, valve, dan flow switch B.'}
});

function parseMegaErrors(raw){
  if(!raw) return [];
  let s = ' ' + raw + ' ';
  const found = [];
  Object.keys(ERROR_REFERENCE).sort((a,b)=>b.length-a.length).forEach(k=>{
    const re = new RegExp('(?<![A-Z0-9_&])' + k + '(?![A-Z0-9_&])');
    if(re.test(s)){ found.push(k); s = s.replace(re,' '); }
  });
  return found;
}

function errorBlockHTML(errorList, node){
  const katColors = {SENSOR:'#f44', POMPA:'#f44', LEVEL:'#fa0', PANEL:'#f44', SISTEM:'#fa0', RADAR:'#f44'};
  if(!errorList.length) return `<div class="error-box no-error" style="margin-top:10px;"><span>✅ Tidak ada error</span></div>`;
  return `
  <div style="margin-top:10px;padding:10px 12px;background:rgba(230,35,26,0.08);border:1px solid rgba(230,35,26,0.4);border-radius:10px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <span style="color:#f44;font-weight:700;font-size:.85em;">⚠️ ${errorList.length} ERROR AKTIF</span>
      <div style="display:flex; gap:5px;">
    <button class="reset-btn" onclick="resetNode('${node.location}')">🔄 Soft Reset</button>
    <button class="reset-btn" style="background:#e94560;" onclick="hardResetNode('${node.location}')">⚡ Hard Reset</button>
</div>
    </div>
    ${errorList.map(raw=>{
      const e = ERROR_REFERENCE[raw] || {icon:'🔴',kat:'SISTEM',judul:raw,desc:'Error terdeteksi.',saran:'Hubungi tim IT.'};
      const c = katColors[e.kat] || '#fa0';
      return `<div style="margin-bottom:8px;padding:6px 8px;background:rgba(0,0,0,0.25);border-left:3px solid ${c};border-radius:6px;">
        <div style="font-size:.8em;font-weight:700;color:#fff;">${e.icon} ${e.judul} <span style="font-size:.85em;color:#8899aa;font-weight:400;">[${e.kat}]</span></div>
        <div style="font-size:.72em;color:#ccc;margin-top:3px;">${e.desc}</div>
        <div style="font-size:.72em;color:#0af;margin-top:3px;">→ ${e.saran}</div>
      </div>`;
    }).join('')}
  </div>`;
}
function showToast(msg,err=false){const c=document.getElementById('toastContainer');const t=document.createElement('div');t.className='toast';t.style.background=err?'#e94560':'#00d4ff';t.innerHTML=msg;c.appendChild(t);setTimeout(()=>t.remove(),3000);}

function initChart(){const ctx=document.getElementById('comparisonChart').getContext('2d');comparisonChart=new Chart(ctx,{type:'line',data:{labels:[],datasets:CHART_LIST.map((n,i)=>({label:NODE_NAMES[n],data:[],borderColor:['#00d4ff','#e94560','#a78bfa','#f97316','#ffaa00','#00ff88','#ff66ff'][i],backgroundColor:'rgba(255,255,255,0.05)',borderWidth:2,fill:false,tension:0.2,spanGaps:false,pointRadius:2,pointHoverRadius:4}))},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'white'}}},scales:{y:{title:{display:true,text:'Level (cm)',color:'white'},grid:{color:'rgba(255,255,255,0.05)'},ticks:{color:'white'},min:0,suggestedMax:200},x:{grid:{color:'rgba(255,255,255,0.05)'},ticks:{color:'white',maxRotation:45,autoSkip:true,maxTicksLimit:13}}}}});}

function subCtrlInfo(node){const m=node.sub_ctrl||'';const map={RADAR:{txt:'RADAR',short:'radar',color:'#0f8',desc:'dikontrol radar'},BACKUP:{txt:'BACKUP',short:'backup',color:'#fa0',desc:'backup Mega aktif'},CUT:{txt:'RADAR DIPUTUS',short:'diputus',color:'#f44',desc:'radar macet ON, diputus Mega'},FAIL:{txt:'BACKUP GAGAL',short:'gagal',color:'#f44',desc:'pompa C tidak mengalir'},MANUAL:{txt:'MANUAL',short:'manual',color:'#0af',desc:'kontrol manual Mega'}};return map[m]||null;}
function subCtrlLine(node){const ci=subCtrlInfo(node);if(!ci)return '';return '<div class="status"><span style="color:#8899aa;">Kontrol Pompa C:</span> <strong style="color:'+ci.color+';">'+ci.txt+'</strong> <span style="color:#8899aa;font-size:0.8em;">['+ci.desc+']</span>'+(node.sub_radar_fault?' <span style="color:#f44;font-size:0.8em;">⚠ alarm radar C aktif</span>':'')+'</div>';}
function getPumpState(pump,isPermanentError,flowState){if(isPermanentError)return{text:'❌ ERROR',cls:'error'};if(flowState==='COOL')return{text:'🟡 COOLDOWN',cls:'error'};if(flowState==='TEST')return{text:'🔵 TESTING',cls:'error'};if(pump)return{text:'🟢 ON',cls:'on'};return{text:'⚪ OFF',cls:'off'};}
function getFlowStateText(s){if(s==='NORM')return'NORMAL';if(s==='COOL')return'COOLDOWN';if(s==='TEST')return'TESTING';return s;}
function getTankColor(l, maxCm){
    const max = maxCm || 100;
    const p = (l / max) * 100;
    if(p<20)return'danger';
    if(p<40)return'warning';
    if(p>90)return'full';
    return '';
}

function wifiBadge(connected, rssi){
  if(!connected || rssi===undefined || rssi===null) return '';
  let cls;
  if(rssi <= -80) cls='wifi-bad';
  else if(rssi <= -70) cls='wifi-warn';
  else cls='wifi-good';
  return `<span class="wifi-badge ${cls}">📶 ${rssi} dBm</span>`;
}

// ============================================================
//  [V13_11] Helper bersama: render kotak suhu chip ESP32-C3 + kipas +
//  alarm + tombol ACK + tombol mode. Dipakai oleh mega1 (generateCard)
//  DAN mega2 (generateCardTorenLt5). Parameter nodeKey dipakai untuk
//  dispatch tombol ke endpoint yang benar ('mega1' atau 'mega2').
// ============================================================

function esp32FanBlock(node, nodeKey){
    const CHIP_TYPE_BY_NODE = {
        'mega1': 'ESP32-C3',
        'mega2': 'ESP32',
        'mega3': 'ESP32',
        'mega4': 'ESP32-S3',
        'mega5': 'ESP32',
        'mega6': 'ESP32-S3',
        'dk1': 'ESP32',
        'ext_flow': 'ESP32',
    };
    const chipType = CHIP_TYPE_BY_NODE[nodeKey] || 'ESP32';
    const tempLabel = (nodeKey === 'mega2') ? 'Suhu DevKit (DS18B20)' : (nodeKey === 'mega3' ? (node.temp_source === 'DS18B20' ? 'Suhu Panel (DS18B20)' : 'Chip ' + chipType + ' (DS18B20 tidak terbaca)') : ('Chip ' + chipType));
    const alarm = !!node.esp32_temp_alarm;
    const alarmAck = !!node.esp32_temp_alarm_ack;
    let bg = 'rgba(0,212,255,0.04)';
    let borderColor = node.esp32_temp_ok ? (node.esp32_fan_on ? 'rgba(0,255,136,0.3)' : 'rgba(0,212,255,0.2)') : 'rgba(255,68,68,0.4)';
    let anim = '';
    let tempColor = '#0af';
    if (!node.esp32_temp_ok) { tempColor = '#f44'; }
    else if (alarm && !alarmAck) { tempColor = '#f44'; bg = 'rgba(255,68,68,0.15)'; borderColor = '#f44'; anim = 'animation: fatalBlink 0.8s infinite;'; }
    else if (alarm && alarmAck) { tempColor = '#fa0'; bg = 'rgba(255,170,0,0.12)'; borderColor = '#fa0'; }
    else if ((node.esp32_temp||0) >= (node.esp32_fan_threshold||55)) { tempColor = '#fa0'; }
    // [V13_25] Tombol ACK & tombol AUTO/ON/OFF DIHAPUS dari dashboard.
    // Kontrol kipas hanya di halaman Settings (/settings).
    return `
<div style="font-size:0.75em;margin-top:6px;padding:6px 8px;border-radius:8px;background:${bg};border:1px solid ${borderColor};${anim}">
    <div style="display:flex;justify-content:space-between;align-items:center;">
        <span>🖥️ ${tempLabel}:
            <strong style="color:${tempColor};">
                ${node.esp32_temp_ok?(node.esp32_temp||0).toFixed(1)+'°C':'SENSOR ERR'}
            </strong>
            <span style="color:#8899aa;">(thr ${(node.esp32_fan_threshold||55).toFixed(0)}°C, alarm ${(node.esp32_temp_alarm_th||60).toFixed(0)}°C)</span>
        </span>
        <span>🌀 Kipas:
            <strong style="color:${node.esp32_fan_on?'#0f8':'#8899aa'};">${node.esp32_fan_on?'ON':'OFF'}</strong>
            <span style="color:#8899aa;font-size:0.9em;">[${node.esp32_fan_mode||'AUTO'}]</span>
        </span>
    </div>
    ${alarm && !alarmAck ? `
    <div style="margin-top:4px;padding:4px 6px;background:rgba(255,68,68,0.25);border-radius:4px;color:#fff;font-weight:700;font-size:0.95em;">
        <div style="text-align:center;">🚨 OVERHEAT! Cek kipas panel ${chipType}!</div>
        <div style="text-align:center;font-size:0.8em;color:#fdd;margin-top:2px;">ACK alarm via halaman Settings</div>
    </div>` : ''}
    ${alarm && alarmAck ? `
    <div style="margin-top:4px;padding:4px 6px;background:rgba(255,170,0,0.2);border-radius:4px;color:#fa0;font-weight:700;font-size:0.9em;text-align:center;">
        ⏳ Alarm di-ACK - menunggu suhu turun ke ${((node.esp32_temp_alarm_th||60) - 2).toFixed(0)}°C
    </div>` : ''}
</div>`;
}


function generateCard(id,node,name,extNode){
    const isOnline=node.connected;
    const gl=node.gl||0;
    const maxCm = getTankMax(id);
    const percent = Math.min(100, (gl / maxCm) * 100);
    const tankColor = getTankColor(gl, maxCm);
    const hasError = node.error_active || node.error_flow_c ||
                     node.perm_a || node.perm_b || node.both_fail ||
                     node.error_sensor1 || node.error_sensor2;
    let errorMessages = [];
    if (node.error_sensor1) errorMessages.push('Sensor1 ERR');
    if (node.error_sensor2) errorMessages.push('Sensor2 ERR');
    if (node.error_flow_c) errorMessages.push('Flow C ERR (Satelite)');
    if (node.perm_a) errorMessages.push('Transfer A PERMANENT FAIL');
    if (node.perm_b) errorMessages.push('Transfer B PERMANENT FAIL');
    if (node.both_fail) errorMessages.push('Both Sensors FAIL');
    const hasRealError = errorMessages.length > 0 || node.error_active;
    // [V13_19] Kode failover Mega 1 -> teks singkat yang mudah dipahami operator
    const FAILOVER_SHORT = {
        'RADAR_STUCK_OFF':'RADAR LT.5 MACET (pompa tidak nyala) - BACKUP AKTIF',
        'RADAR_STUCK_ON':'RADAR LT.5 MACET (pompa tidak mati) - RADAR DIPUTUS',
        'PUMP_A_PERMANENT_FAIL':'Backup: pompa A tidak mengalir',
        'PUMP_B_PERMANENT_FAIL':'Backup: pompa B tidak mengalir',
        'BOTH_PUMPS_FAIL':'BACKUP GAGAL: kedua pompa tidak mengalir',
        'PUMP_COLLISION':'Pompa A & B jalan bersamaan',
        'FLOW_SWITCH_A_SUSPECT':'Flow switch A dicurigai',
        'FLOW_SWITCH_B_SUSPECT':'Flow switch B dicurigai'
    };
    const rawErr = errorMessages.length > 0 ? errorMessages.join(', ') : (node.error_messages || 'Error');
    let errorText = rawErr.replace(/[A-Z][A-Z_]{8,}/g, m => FAILOVER_SHORT[m] || m);
    if (node.override_state && node.override_state !== 'NORMAL') {
        errorText += ' [backup: ' + node.override_state + (node.active_pump && node.active_pump !== 'NONE' ? ' pompa ' + node.active_pump : '') + ']';
    }
    const isFatal = (gl < (node.low_level||70)) || node.error_flow_c ||
                     (node.perm_a && node.perm_b) ||
                     (node.error_sensor1 && node.error_sensor2);
    const subError = node.error_flow_c || node.error_sensor1 || node.error_sensor2;
    const ci=subCtrlInfo(node);
    const sub=getPumpState((node.pump_sub||(ci&&node.flow_c))?1:0, subError, null);
    if(ci&&sub.cls==='on'){sub.text='🟢 ON ('+ci.short+')';}
    const tra = node.relay_paralel_a_closed
    ? {text:'🟢 ON (backup)', cls:'on'}
    : getPumpState(node.pump_tr_a, node.perm_a, node.state_a);
    const trb = node.relay_paralel_b_closed
    ? {text:'🟢 ON (backup)', cls:'on'}
    : getPumpState(node.pump_tr_b, node.perm_b, node.state_b);
    const torenText=node.toren_kosong?'🔴 KOSONG (butuh air)':'🟢 FULL';
    const torenClass=node.toren_kosong?'toren-empty':'toren-full';
    return `
    <div class="card ${!isOnline?'offline-card':(isFatal?'fatal-blink':'')}">
        <div class="card-title"><span>🏢 ${name}${chipBadgeHTML(id)}</span><span><span class="status-dot ${isOnline?'online':'offline'}"></span>${isOnline?'ONLINE':'OFFLINE'}${wifiBadge(isOnline,node.wifi_rssi)}</span></div>
        <div class="tank-container">
            <div class="tank"><div class="tank-label">${node.type==='ground'?'GROUND TANK':''}</div><div class="tank-water ${tankColor}" style="height:${percent}%;"></div></div>
            <div class="tank-info">
                <div class="level">${gl.toFixed(0)} <span style="font-size:0.4em;color:#8899aa;">cm</span></div>
                <div class="status"><span style="color:#8899aa;">Sensor Aktif</span> : <span style="color:#0af;font-weight:700;">US ${node.sensor_active||'-'}</span></div>
            </div>
        </div>
        <div class="tank-extra">
                <div class="status"><span style="color:#8899aa;">Threshold</span> : <span style="color:#0f8;">HIGH ${node.high_level||200}cm</span> <span style="color:#fa0;">LOW ${node.low_level||70}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ambang Kritis</span> : <span style="color:#f44;font-weight:700;">${node.safe_level||50}cm</span> <span style="color:#8899aa;">(level air)</span></div>
                <div class="status"><span style="color:#8899aa;">Toren:</span><span class="${torenClass}">${torenText}</span></div>
                ${id==='mega1' ? (() => {
                    // [V13_19] Info backup radar Toren Lt.5 (firmware Mega 1 v22.x)
                    if (!node.fw_version) {
                        return '<div class="status" style="color:#8899aa;font-size:0.85em;">Toren Lt.5: <span style="color:#fa0;">firmware Mega 1 belum v22 (tidak ada data backup)</span></div>';
                    }
                    const lt5ok = !!node.toren_lt5_valid;
                    const lt5Txt = lt5ok ? Number(node.toren_lt5_level||0).toFixed(1)+' cm' : '<span style="color:#fa0;">tidak ada data</span>';
                    const st = node.override_state || 'NORMAL';
                    const stNormal = (st === 'NORMAL');
                    const stColor = stNormal ? '#0f8' : ((st === 'FAIL_PASS') ? '#fa0' : '#f44');
                    const stLabel = stNormal ? 'NORMAL (Control by Radar)' : st + (node.active_pump && node.active_pump !== 'NONE' ? ' - pompa ' + node.active_pump : '');
                    return '<div class="status"><span style="color:#8899aa;">Toren Lt.5 (backup):</span> <strong style="color:#0af;">'+lt5Txt+'</strong></div>'
                         + '<div class="status"><span style="color:#8899aa;">Kontrol Pompa A/B:</span> <strong style="color:'+stColor+';">'+stLabel+'</strong>'
                         + ' <span style="color:#8899aa;font-size:0.8em;">[radar '+(node.relay_seri_open?'DIPUTUS':'tersambung')+']</span></div>'
                         + subCtrlLine(node);
                })() : ''}
        </div>
        <div class="pump-status-grid">
            <div class="pump-status-item" style="border-left-color:${sub.cls==='on'?'#0f8':sub.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">💧 Satelite</div>
                <div class="pump-state ${sub.cls}"><span class="pump-indicator ${sub.cls}"></span>${sub.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">Flow C${ci?' | <span style="color:'+ci.color+';font-weight:700;">'+ci.txt+'</span>':''}</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${tra.cls==='on'?'#0f8':tra.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🔄 Transfer A</div>
                <div class="pump-state ${tra.cls}"><span class="pump-indicator ${tra.cls}"></span>${tra.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_a)} | Flow A</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${trb.cls==='on'?'#0f8':trb.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🔄 Transfer B</div>
                <div class="pump-state ${trb.cls}"><span class="pump-indicator ${trb.cls}"></span>${trb.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_b)} | Flow B</div>
            </div>
        </div>
        <div class="flow-row">
            <span style="color:#8899aa;font-size:0.7em;">Flow:</span>
            <span><span class="flow-dot ${node.flow_a?'on':'off'}"></span> A</span>
            <span><span class="flow-dot ${node.flow_b?'on':'off'}"></span> B</span>
            <span><span class="flow-dot ${node.flow_c?'on':'off'}"></span> C</span>
            <span style="color:#8899aa;font-size:0.7em;">Retry: ${node.retry_a||0}/${node.retry_b||0}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🎮 Mode: <strong>${node.mode||'AUTO'}</strong></span>
        </div>
        ${node.type==='ground' ? `
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🌡️ Panel Mega: <strong style="color:${(node.box_temp||0)>=(node.fan_threshold||35)?'#f44':'#0af'};">${(node.box_temp||0).toFixed(1)}°C</strong> <span style="color:#8899aa;">(batas ${node.fan_threshold||35}°C)</span></span>
            <span>🌀 Kipas Mega: <strong style="color:${node.fan_on?'#0f8':'#8899aa'};">${node.fan_on?'ON':'OFF'}</strong></span>
        </div>
        ${esp32FanBlock(node, 'mega1')}` : ''}
${errorBlockHTML(parseMegaErrors(node.error_messages), node)}
        <div style="margin-top:8px;text-align:right;">
            <button class="reset-btn" style="background:#00d4ff;" onclick="downloadLog('${node.location}')">📥 Download Log</button>
        </div>
    </div>`;
}

// ============================================================
//  [V13_11] generateCardTorenLt5 - sekarang render kotak suhu chip
//  ESP32-C3 (esp32_temp) + kipas panel ESP32-C3 + alarm overheat + ACK
//  + tombol mode AUTO/ON/OFF. Persis seperti mega1 punya.
//  Suhu panel Mega (box_temp/fan_on dari DS3231) juga ditampilkan.
// ============================================================
function generateCardTorenLt5(id,node,name){
    const isOnline=node.connected;
    const gl=node.gl||0;
    const maxCm = getTankMax(id);
    const percent = Math.min(100, (gl / maxCm) * 100);
    const tankColor = getTankColor(gl, maxCm);

    // [V13_16] Bangun list error dengan kode internal (untuk lookup ERROR_REFERENCE)
    let errorList = [];
    if (node.error_sensor1) errorList.push('SENSOR1 ERR');
    if (node.error_sensor2) errorList.push('SENSOR2 ERR');
    if (node.perm_tr_lab_a) errorList.push('TR_LAB_A PERMANENT FAIL');
    if (node.perm_tr_lab_b) errorList.push('TR_LAB_B PERMANENT FAIL');
    if (node.both_fail) errorList.push('BOTH SENSOR FAIL');
    if (node.gl > 0 && node.gl <= (node.safe_level || 20)) errorList.push('LEVEL KRITIS');

    const hasRealError = errorList.length > 0 || node.error_active;

    const trA=getPumpState(node.pump_tr_lab_a, node.perm_tr_lab_a, node.state_tr_lab_a);
    const trB=getPumpState(node.pump_tr_lab_b, node.perm_tr_lab_b, node.state_tr_lab_b);

    const groundText=(node.ground_level!==undefined && node.ground_level>=0)?node.ground_level.toFixed(0)+' cm':'--';

    return `
    <div class="card ${!isOnline?'offline-card':''}">
        <div class="card-title"><span>🏢 ${name}${chipBadgeHTML(id)}</span><span><span class="status-dot ${isOnline?'online':'offline'}"></span>${isOnline?'ONLINE':'OFFLINE'}${wifiBadge(isOnline,node.wifi_rssi)}</span></div>
        <div class="tank-container">
            <div class="tank"><div class="tank-label"></div><div class="tank-water ${tankColor}" style="height:${percent}%;"></div></div>
            <div class="tank-info">
                <div class="level">${gl.toFixed(0)} <span style="font-size:0.4em;color:#8899aa;">cm</span></div>
                <div class="status"><span style="color:#8899aa;">Sensor Aktif</span> : <span style="color:#0af;font-weight:700;">US ${node.sensor_active||'-'}</span></div>
            </div>
        </div>
        <div class="tank-extra">
                <div class="status"><span style="color:#8899aa;">Threshold</span> : <span style="color:#fa0;">LOW ${node.low_level||30}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ambang Kritis</span> : <span style="color:#f44;font-weight:700;">${node.safe_level||20}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ground Tank:</span><span style="color:#0af;"> ${groundText}</span></div>
        </div>
        <div class="pump-status-grid">
            <div class="pump-status-item" style="border-left-color:${trA.cls==='on'?'#0f8':trA.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🔄 TR Lab A</div>
                <div class="pump-state ${trA.cls}"><span class="pump-indicator ${trA.cls}"></span>${trA.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_tr_lab_a)}</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${trB.cls==='on'?'#0f8':trB.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🔄 TR Lab B</div>
                <div class="pump-state ${trB.cls}"><span class="pump-indicator ${trB.cls}"></span>${trB.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_tr_lab_b)}</div>
            </div>
        </div>
        <div class="flow-row">
            <span style="color:#8899aa;font-size:0.7em;">Flow:</span>
            <span><span class="flow-dot ${(node.flow_tr_lab_a||node.flow_tr_lab_b)?'on':'off'}"></span> <strong style="color:${(node.flow_lpm||0)>0?'#0f8':'#8899aa'};">${(node.flow_lpm||0).toFixed(1)} L/mnt</strong></span>
            <span style="color:#8899aa;font-size:0.7em;">Retry: ${node.retry_tr_lab_a||0}/${node.retry_tr_lab_b||0}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>📊 Hari ini: <strong style="color:#00d4ff;">${(node.volume_today_l||0).toFixed(0)} L</strong></span>
            <span>Rata-rata/hari${node.volume_avg_days?' ('+node.volume_avg_days+' hr)':''}: <strong style="color:#00d4ff;">${node.volume_avg_daily_l!=null?node.volume_avg_daily_l.toFixed(0)+' L':'--'}</strong></span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🎮 Mode: <strong>${node.mode||'AUTO'}</strong></span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🌡️ Panel Mega: <strong style="color:${(node.box_temp||0)>=(node.fan_threshold||35)?'#f44':'#0af'};">${(node.box_temp||0).toFixed(1)}°C</strong> <span style="color:#8899aa;">(batas ${node.fan_threshold||35}°C)</span></span>
            <span>🌀 Kipas Mega: <strong style="color:${node.fan_on?'#0f8':'#8899aa'};">${node.fan_on?'ON':'OFF'}</strong></span>
        </div>
        ${esp32FanBlock(node, 'mega2')}
        ${hasRealError ? `
        <div style="margin-top:10px;padding:10px 12px;background:rgba(230,35,26,0.08);border:1px solid rgba(230,35,26,0.4);border-radius:10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span style="color:#f44;font-weight:700;font-size:.85em;">⚠️ ${errorList.length} ERROR AKTIF</span>
                <div style="display:flex; gap:5px;">
                    <button class="reset-btn" onclick="resetNode('${node.location}')">🔄 Soft Reset</button>
                    <button class="reset-btn" style="background:#e94560;" onclick="hardResetNode('${node.location}')">⚡ Hard Reset</button>
                </div>
            </div>
            ${errorList.map(raw => {
                const e = (typeof ERROR_REFERENCE !== 'undefined' && ERROR_REFERENCE[raw]) ? ERROR_REFERENCE[raw] : {
                    icon: '🔴', kat: 'SISTEM', judul: raw, desc: 'Error terdeteksi.', saran: 'Hubungi tim IT.'
                };
                const katColors = {SENSOR:'#f44', POMPA:'#f44', LEVEL:'#fa0', PANEL:'#f44', SISTEM:'#fa0'};
                const katColor = katColors[e.kat] || '#fa0';
                return `
                <div style="margin-bottom:8px;padding:6px 8px;background:rgba(0,0,0,0.25);border-left:3px solid ${katColor};border-radius:6px;">
                    <div style="font-size:.8em;font-weight:700;color:#fff;">${e.icon} ${e.judul} <span style="font-size:.85em;color:#8899aa;font-weight:400;">[${e.kat}]</span></div>
                    <div style="font-size:.72em;color:#ccc;margin-top:3px;">${e.desc}</div>
                    <div style="font-size:.72em;color:#0af;margin-top:3px;">→ ${e.saran}</div>
                </div>`;
            }).join('')}
        </div>
        ` : `
        <div class="error-box no-error" style="margin-top:10px;">
            <span>✅ Tidak ada error</span>
        </div>
        `}
        <div style="margin-top:8px;text-align:right;">
            <button class="reset-btn" style="background:#00d4ff;" onclick="downloadLog('${node.location}')">📥 Download Log</button>
        </div>
    </div>`;
}

function flowmeterBlockDmin(node){
    const fmt=(v,d)=>Number(v||0).toFixed(d);
    const side=(label,lpm,today,avg)=>`<div style="flex:1;padding:6px 8px;background:rgba(0,170,255,0.06);border:1px solid rgba(0,170,255,0.25);border-radius:8px;">
        <div style="font-size:0.6em;color:#8899aa;">${label}</div>
        <div style="font-size:1.9em;line-height:1.15;font-weight:800;color:${(lpm||0)>0?'#00ff88':'#8899aa'};${(lpm||0)>0?'text-shadow:0 0 10px rgba(0,255,136,.45);':''}">${fmt(lpm,1)} <span style="font-size:0.55em;color:#8899aa;">L/mnt</span></div>
        <div style="font-size:0.55em;color:#8899aa;">Hari ini <b style="color:#cde;">${fmt(today,0)} L</b> | Rata2 <b style="color:#cde;">${avg!=null?fmt(avg,0)+' L':'--'}</b></div></div>`;
    return `<div style="display:flex;gap:8px;margin:8px 0 4px 0;">${side('💧 Flowmeter Input (A/B)',node.flow_in_lpm,node.vol_in_today_l,node.vol_in_avg_daily_l)}${side('🏭 Flowmeter Output (C/D)',node.flow_out_lpm,node.vol_out_today_l,node.vol_out_avg_daily_l)}</div>`;
}
function generateCardSoftener(id,node,name,extNode){
    const isOnline=node.connected;
    const gl=node.gl||0;
const maxCm = getTankMax(id);
const percent = Math.min(100, (gl / maxCm) * 100);
const tankColor = getTankColor(gl, maxCm);

// [V13_16 Softener] Bangun errorList dari field node (gaya Mega 2)
let errorList = [];
if (node.error_sensor1) errorList.push('SENSOR1 ERR');
if (node.error_sensor2) errorList.push('SENSOR2 ERR');
if (node.perm_soft_a) errorList.push('SOFT_A PERMANENT FAIL');
if (node.perm_soft_b) errorList.push('SOFT_B PERMANENT FAIL');
if (node.perm_soft_c) errorList.push('SOFT_C PERMANENT FAIL');
if (node.perm_soft_d) errorList.push('SOFT_D PERMANENT FAIL');
if (node.both_fail) errorList.push('BOTH SENSOR FAIL');
if (node.safety_lockout) errorList.push('LEVEL KRITIS');
if (node.ext_lockout_active) errorList.push('EXT_LOCKOUT');
if (node.esp32_temp_alarm) errorList.push('OVERHEAT ESP32');
const hasRealError = errorList.length > 0 || node.error_active;
const softA=getPumpState(node.pump_soft_a, node.perm_soft_a, node.state_soft_a);
    const softB=getPumpState(node.pump_soft_b, node.perm_soft_b, node.state_soft_b);
    const softC=getPumpState(node.pump_soft_c, node.perm_soft_c, node.state_soft_c);
    const softD=getPumpState(node.pump_soft_d, node.perm_soft_d, node.state_soft_d);
    return `
    <div class="card ${!isOnline?'offline-card':''}">
        <div class="card-title"><span>🏢 ${name}${chipBadgeHTML(id)}</span><span><span class="status-dot ${isOnline?'online':'offline'}"></span>${isOnline?'ONLINE':'OFFLINE'}${wifiBadge(isOnline,node.wifi_rssi)}</span></div>
        <div class="tank-container">
            <div class="tank"><div class="tank-label"></div><div class="tank-water ${tankColor}" style="height:${percent}%;"></div></div>
            <div class="tank-info">
                <div class="level">${gl.toFixed(0)} <span style="font-size:0.4em;color:#8899aa;">cm</span></div>
                <div class="status"><span style="color:#8899aa;">Sensor Aktif</span> : <span style="color:#0af;font-weight:700;">US ${node.sensor_active||'-'}</span></div>
            </div>
        </div>
        <div class="tank-extra">
                <div class="status"><span style="color:#8899aa;">Threshold</span> : <span style="color:#0f8;">HIGH ${node.high_level||100}cm</span> <span style="color:#fa0;">LOW ${node.low_level||50}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ambang Kritis</span> : <span style="color:#f44;font-weight:700;">${node.level_safety||40}cm</span> <span style="color:#8899aa;">(level air)</span> ${node.safety_lockout?'<span class="toren-empty">🔒 LOCKOUT</span>':''}</div>
        </div>
        <div class="pump-status-grid">
            <div class="pump-status-item" style="border-left-color:${softA.cls==='on'?'#0f8':softA.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">💧 Pompa A</div>
                <div class="pump-state ${softA.cls}"><span class="pump-indicator ${softA.cls}"></span>${softA.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_soft_a)} | Flow ${node.flow_soft_a?'OK':'-'}</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${softB.cls==='on'?'#0f8':softB.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">💧 Pompa B</div>
                <div class="pump-state ${softB.cls}"><span class="pump-indicator ${softB.cls}"></span>${softB.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_soft_b)} | Flow ${node.flow_soft_b?'OK':'-'}</div>
            </div>
        </div>
        <div style="font-size:0.65em;color:#8899aa;margin-top:6px;margin-bottom:2px;">🏭 Output ke ${id==='mega4'?'Mesin Dipping':'Proses'} ${node.dipping_demand?'<span style="color:#0f8;">● MINTA AIR</span>':'<span style="color:#556;">○ standby</span>'}</div>
        <div class="pump-status-grid">
            <div class="pump-status-item" style="border-left-color:${softC.cls==='on'?'#0f8':softC.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🏭 Pompa C</div>
                <div class="pump-state ${softC.cls}"><span class="pump-indicator ${softC.cls}"></span>${softC.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_soft_c)} | Flow ${node.flow_soft_c?'OK':'-'}</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${softD.cls==='on'?'#0f8':softD.cls==='error'?'#fa0':'#f44'};">
                <div class="pump-name">🏭 Pompa D</div>
                <div class="pump-state ${softD.cls}"><span class="pump-indicator ${softD.cls}"></span>${softD.text}</div>
                <div style="font-size:0.55em;color:#8899aa;">${getFlowStateText(node.state_soft_d)} | Flow ${node.flow_soft_d?'OK':'-'}</div>
            </div>
        </div>
        ${id==='mega6' ? flowmeterBlockDmin(node) : ''}
        ${id==='mega6' ? '' : `
        <div class="flow-row">
            <span style="color:#8899aa;font-size:0.7em;">Flow:</span>
            <span><span class="flow-dot ${node.flow_soft_a?'on':'off'}"></span> A</span>
            <span><span class="flow-dot ${node.flow_soft_b?'on':'off'}"></span> B</span>
            <span><span class="flow-dot ${node.flow_soft_c?'on':'off'}"></span> C</span>
            <span><span class="flow-dot ${node.flow_soft_d?'on':'off'}"></span> D</span>
            <span style="color:#8899aa;font-size:0.7em;">Retry: ${node.retry_soft_a||0}/${node.retry_soft_b||0}/${node.retry_soft_c||0}/${node.retry_soft_d||0}</span>
        </div>
        `}
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🎮 Mode: <strong>${node.mode||'AUTO'}</strong></span>
        </div>
                ${id==='mega6' ? generateROOutletBlock(extNode) : (id==='mega4' ? generateSoftOutletBlock(extNode) : '')}
        ${(id==='mega4'||id==='mega6'||id==='mega5') ? esp32FanBlock(node, id) : ''}


        ${hasRealError ? `
<div style="margin-top:10px;padding:10px 12px;background:rgba(230,35,26,0.08);border:1px solid rgba(230,35,26,0.4);border-radius:10px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="color:#f44;font-weight:700;font-size:.85em;">⚠️ ${errorList.length} ERROR AKTIF</span>
        <div style="display:flex; gap:5px;">
            <button class="reset-btn" onclick="resetNode('${node.location}')">🔄 Reset</button>
            ${id==='mega6' ? `<button class="reset-btn" style="background:#e94560;" onclick="hardResetNode('${node.location}')">⚡ Hard Reset</button>` : ''}
        </div>
    </div>
    ${errorList.map(raw => {
        const e = (typeof ERROR_REFERENCE !== 'undefined' && ERROR_REFERENCE[raw]) ? ERROR_REFERENCE[raw] : {
            icon: '🔴', kat: 'SISTEM', judul: raw, desc: 'Error terdeteksi.', saran: 'Hubungi tim IT.'
        };
        const katColors = {SENSOR:'#f44', POMPA:'#f44', LEVEL:'#fa0', PANEL:'#f44', SISTEM:'#fa0'};
        const katColor = katColors[e.kat] || '#fa0';
        return `
        <div style="margin-bottom:8px;padding:6px 8px;background:rgba(0,0,0,0.25);border-left:3px solid ${katColor};border-radius:6px;">
            <div style="font-size:.8em;font-weight:700;color:#fff;">${e.icon} ${e.judul} <span style="font-size:.85em;color:#8899aa;font-weight:400;">[${e.kat}]</span></div>
            <div style="font-size:.72em;color:#ccc;margin-top:3px;">${e.desc}</div>
            <div style="font-size:.72em;color:#0af;margin-top:3px;">→ ${e.saran}</div>
        </div>`;
    }).join('')}
</div>
` : `
<div class="error-box no-error">
    <span>✅ Tidak ada error</span>
</div>
`}
        <div style="margin-top:8px;text-align:right;">
            <button class="reset-btn" style="background:#00d4ff;" onclick="downloadLog('${node.location}')">📥 Download Log</button>
        </div>
    </div>`;
}

function generateSoftOutletBlock(ext){
    if(!ext) return '';
    const on=ext.connected;
    const flow=(ext.flow_soft_out||0).toFixed(1);
    const today=(ext.volume_soft_today_l||0).toFixed(1);
    const week=(ext.volume_soft_week_l||0).toFixed(1);
    const thresh=(ext.threshold_soft_l||0).toFixed(0);
    const alarm=ext.alarm_soft_active;
    const err=ext.error_flow_soft_out || !ext.sensor_soft_ok;
    return `
        <div style="margin-top:8px;padding:6px 8px;border:1px solid ${alarm?'#f44':'#223'};border-radius:6px;background:${alarm?'rgba(255,68,68,0.08)':'rgba(0,212,255,0.04)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.7em;color:#8899aa;margin-bottom:4px;">
                <span>🚰 Outlet ke Proses (DevKit)</span>
                <span><span class="status-dot ${on?'online':'offline'}"></span>${on?'ONLINE':'OFFLINE'}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.75em;">
                <span>Flow: <strong style="color:${err?'#f44':'#0f8'};">${flow} L/min</strong></span>
                <span>Hari ini: <strong style="color:${alarm?'#f44':'#00d4ff'};">${today} L</strong></span>
                <span>Minggu ini: <strong style="color:#00d4ff;">${week} L</strong></span>
            </div>
            <div style="font-size:0.65em;color:#556;margin-top:2px;">Threshold: ${thresh} L/hari</div>
            ${alarm?'<div style="font-size:0.7em;color:#f44;margin-top:2px;font-weight:bold;">🚨 ALARM: pemakaian melewati threshold harian!</div>':''}
            ${err?'<div style="font-size:0.65em;color:#f44;margin-top:2px;">⚠️ Sensor/flow bermasalah</div>':''}
            ${ext.connected ? esp32FanBlock(ext, 'ext_flow') : ''}
        </div>`;
}

function generateROOutletBlock(ext){
    if(!ext) return '';
    const on=ext.connected;
    const flow=(ext.flow_ro_out||0).toFixed(1);
    const today=(ext.volume_ro_today_l||0).toFixed(1);
    const week=(ext.volume_ro_week_l||0).toFixed(1);
    const thresh=(ext.threshold_ro_l||0).toFixed(0);
    const alarm=ext.alarm_ro_active;
    const err=ext.error_flow_ro_out || !ext.sensor_ro_ok;
    return `
        <div style="margin-top:8px;padding:6px 8px;border:1px solid ${alarm?'#f44':'#223'};border-radius:6px;background:${alarm?'rgba(255,68,68,0.08)':'rgba(0,212,255,0.04)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.7em;color:#8899aa;margin-bottom:4px;">
                <span>🚰 Outlet ke Proses (DevKit)</span>
                <span><span class="status-dot ${on?'online':'offline'}"></span>${on?'ONLINE':'OFFLINE'}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.75em;">
                <span>Flow: <strong style="color:${err?'#f44':'#0f8'};">${flow} L/min</strong></span>
                <span>Hari ini: <strong style="color:${alarm?'#f44':'#00d4ff'};">${today} L</strong></span>
                <span>Minggu ini: <strong style="color:#00d4ff;">${week} L</strong></span>
            </div>
            <div style="font-size:0.65em;color:#556;margin-top:2px;">Threshold: ${thresh} L/hari</div>
            ${alarm?'<div style="font-size:0.7em;color:#f44;margin-top:2px;font-weight:bold;">🚨 ALARM: pemakaian melewati threshold harian!</div>':''}
            ${err?'<div style="font-size:0.65em;color:#f44;margin-top:2px;">⚠️ Sensor/flow bermasalah</div>':''}
            ${ext.connected ? esp32FanBlock(ext, 'ext_flow') : ''}
        </div>`;
}

function generateCardSupplyCoating(node){
    const id = 'mega3';
    const isOnline = node.connected;
    const gl = node.gl||0;
    const maxCm = getTankMax(id);
    const percent = Math.min(100, (gl / maxCm) * 100);
    const tankColor = getTankColor(gl, maxCm);
    const hi = node.high_level||100, lo = node.low_level||60, crit = node.safe_level||50;
    const bothFail = !!node.both_fail;
    const critical = !!node.safety_lockout;
    const sol = !!node.solenoid_on;

    let errorList = [];
    if (bothFail) errorList.push('BOTH SENSOR FAIL');
    else {
        if (node.error_sensor1) errorList.push('SENSOR1 ERR');
        if (node.error_sensor2) errorList.push('SENSOR2 ERR');
    }
    if (critical) errorList.push('LEVEL KRITIS');
    if (node.esp32_temp_alarm) errorList.push('OVERHEAT ESP32');
    const hasRealError = errorList.length > 0;
    const isFatal = isOnline && (bothFail || critical);

    // Teks khusus node ini (ERROR_REFERENCE bawaan menyebut Ground Tank)
    const OVERRIDE = {
        'LEVEL KRITIS': {judul:'AIR KRITIS', desc:'Level Toren Supply Coating di bawah ambang kritis ('+crit.toFixed(0)+' cm).', saran:'Cek solenoid suplai input & sumber air ke toren ini.'},
        'BOTH SENSOR FAIL': {judul:'SENSOR MATI', desc:'Kedua sensor ultrasonic gagal baca. Solenoid ditutup otomatis (fail-safe).', saran:'Cek kabel & power kedua sensor, lalu Soft Reset.'}
    };

    const steps = [50,60,70,80,90,100,110];
    const stepDots = steps.map(t => {
        const on = !bothFail && gl >= t;
        return '<span style="display:inline-block;min-width:26px;text-align:center;margin:0 2px;padding:1px 0;border-radius:6px;font-size:0.8em;font-weight:700;'
             + 'background:' + (on ? 'rgba(0,255,136,0.2)' : 'rgba(255,255,255,0.05)') + ';'
             + 'color:' + (on ? '#0f8' : '#556') + ';border:1px solid ' + (on ? 'rgba(0,255,136,0.5)' : 'rgba(255,255,255,0.1)') + ';">' + t + '</span>';
    }).join('');

    const solCls = sol ? 'on' : 'off';
    const solText = sol ? '🟢 BUKA (mengisi)' : '⚪ TUTUP';

    return `
    <div class="card ${!isOnline?'offline-card':(isFatal?'fatal-blink':'')}">
        <div class="card-title"><span>🛢️ Toren Supply Coating${chipBadgeHTML(id)}</span><span><span class="status-dot ${isOnline?'online':'offline'}"></span>${isOnline?'ONLINE':'OFFLINE'}${wifiBadge(isOnline,node.wifi_rssi)}</span></div>
        <div class="tank-container">
            <div class="tank"><div class="tank-label"></div><div class="tank-water ${tankColor}" style="height:${percent}%;"></div></div>
            <div class="tank-info">
                <div class="level">${gl.toFixed(0)} <span style="font-size:0.4em;color:#8899aa;">cm</span></div>
                <div class="status"><span style="color:#8899aa;">Sensor Aktif</span> : <span style="color:#0af;font-weight:700;">US ${node.sensor_active||'-'}</span></div>
            </div>
        </div>
        <div class="tank-extra">
                <div class="status"><span style="color:#8899aa;">Threshold</span> : <span style="color:#0f8;">HIGH ${hi.toFixed(0)}cm</span> <span style="color:#fa0;">LOW ${lo.toFixed(0)}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ambang Kritis</span> : <span style="color:#f44;font-weight:700;">${crit.toFixed(0)}cm</span> <span style="color:#8899aa;">(level air)</span> ${critical?'<span class="toren-empty">🚨 KRITIS</span>':''}</div>
        </div>
        <div style="text-align:center;margin:4px 0 8px 0;">${stepDots}</div>
        <div class="pump-status-grid" style="grid-template-columns:repeat(2,1fr);">
            <div class="pump-status-item" style="border-left-color:${sol?'#0f8':'#f44'};">
                <div class="pump-name">🚰 Solenoid Input</div>
                <div class="pump-state ${solCls}">${solText}</div>
                <div style="font-size:0.55em;color:#8899aa;">Buka ≤ ${lo.toFixed(0)}cm | Tutup ≥ ${hi.toFixed(0)}cm</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${bothFail?'#f44':'#0f8'};">
                <div class="pump-name">📡 Sensor US1 / US2</div>
                <div class="pump-state" style="font-size:0.85em;"><span style="color:${node.error_sensor1?'#f44':'#0f8'};">S1:${node.error_sensor1?'ERR':'OK'}</span> <span style="color:${node.error_sensor2?'#f44':'#0f8'};">S2:${node.error_sensor2?'ERR':'OK'}</span></div>
                <div style="font-size:0.55em;color:#8899aa;">Level LED: ${node.level_step||0}/7</div>
            </div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.75em;margin-top:4px;">
            <span>🎮 Mode: <strong>${node.mode||'AUTO'}</strong></span>
            <span>Firmware: <strong>${node.fw_version||'-'}</strong></span>
        </div>
        ${bothFail ? '<div style="text-align:center;font-size:0.75em;color:#f44;margin-top:4px;">⚠️ Kedua sensor gagal — solenoid ditutup otomatis (fail-safe)</div>' : ''}
        ${esp32FanBlock(node, id)}
        ${hasRealError ? `
        <div style="margin-top:10px;padding:10px 12px;background:rgba(230,35,26,0.08);border:1px solid rgba(230,35,26,0.4);border-radius:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span style="color:#f44;font-weight:700;font-size:.85em;">⚠️ ${errorList.length} ERROR AKTIF</span>
                <div style="display:flex; gap:5px;">
                    <button class="reset-btn" onclick="resetNode('${node.location}')">🔄 Soft Reset</button>
                    <button class="reset-btn" style="background:#e94560;" onclick="hardResetNode('${node.location}')">⚡ Hard Reset</button>
                </div>
            </div>
            ${errorList.map(raw => {
                const base = (typeof ERROR_REFERENCE !== 'undefined' && ERROR_REFERENCE[raw]) ? ERROR_REFERENCE[raw] : {
                    icon: '🔴', kat: 'SISTEM', judul: raw, desc: 'Error terdeteksi.', saran: 'Hubungi tim IT.'
                };
                const e = Object.assign({}, base, OVERRIDE[raw] || {});
                const katColors = {SENSOR:'#f44', POMPA:'#f44', LEVEL:'#fa0', PANEL:'#f44', SISTEM:'#fa0'};
                const katColor = katColors[e.kat] || '#fa0';
                return `
                <div style="margin-bottom:8px;padding:6px 8px;background:rgba(0,0,0,0.25);border-left:3px solid ${katColor};border-radius:6px;">
                    <div style="font-size:.8em;font-weight:700;color:#fff;">${e.icon} ${e.judul} <span style="font-size:.85em;color:#8899aa;font-weight:400;">[${e.kat}]</span></div>
                    <div style="font-size:.72em;color:#ccc;margin-top:3px;">${e.desc}</div>
                    <div style="font-size:.72em;color:#0af;margin-top:3px;">→ ${e.saran}</div>
                </div>`;
            }).join('')}
        </div>
        ` : `
        <div class="error-box no-error" style="margin-top:10px;">
            <span>✅ Tidak ada error</span>
        </div>
        `}
        <div style="margin-top:8px;text-align:right;">
            <button class="reset-btn" style="background:#00d4ff;" onclick="downloadLog('${node.location}')">📥 Download Log</button>
        </div>
    </div>`;
}

function generateCardToiletDK(id,node,name){
    const isOnline=node.connected;
    const waterCm=node.water_level_cm!==undefined?node.water_level_cm:-1;
    const waterKnown=waterCm>=0;
    const percentFull=waterKnown?Math.min(100,Math.max(0,node.water_level_pct||0)):0;
    const highLvl=node.high_level_dk||90, lowLvl=node.low_level_dk||40, criticalLvl=node.critical_level_dk||25;
    const tankColorDK=(waterKnown&&waterCm<=criticalLvl)?'danger':(waterKnown&&waterCm<=lowLvl)?'warning':(percentFull>90?'full':'');
    const activeSensorText=node.us_active_sensor===1?'1':node.us_active_sensor===2?'2':'--';
    const hasError = node.dk_alarm_active || node.us_both_fail ||
                     node.perm_pompa_a || node.perm_pompa_b ||
                     node.flow_alarm3 || node.flow_alarm4 || (!node.us1_ok && !node.us2_ok);
    let errorMessages = [];
    if (!node.us1_ok) errorMessages.push('Sensor US1 ERR');
    if (!node.us2_ok) errorMessages.push('Sensor US2 ERR');
    if (node.us_both_fail) errorMessages.push('KEDUA sensor US gagal (fail-safe: pompa tidak akan nyala)');
    if (node.perm_pompa_a) errorMessages.push('Pompa Toren A PERMANENT FAIL');
    if (node.perm_pompa_b) errorMessages.push('Pompa Toren B PERMANENT FAIL');
    if (node.flow_alarm3) errorMessages.push('Flow Toilet A berlebih (> threshold)');
    if (node.flow_alarm4) errorMessages.push('Flow Toilet B berlebih (> threshold)');
    const hasRealError = errorMessages.length > 0;
    const errorText = errorMessages.length > 0 ? errorMessages.join(', ') : 'Error';
    let warnMessages = [];
    if (node.weak_pompa_a) warnMessages.push('Pompa Toren A lemah (flow di bawah Thr)');
    if (node.weak_pompa_b) warnMessages.push('Pompa Toren B lemah (flow di bawah Thr)');
    const hasWarning = warnMessages.length > 0;
    const pompaA = getPumpState(node.pump_pompa_a, node.perm_pompa_a, node.state_pompa_a);
    const pompaB = getPumpState(node.pump_pompa_b, node.perm_pompa_b, node.state_pompa_b);
    const borderA = pompaA.cls==='error'?'#f44':(node.weak_pompa_a?'#fa0':(pompaA.cls==='on'?'#0f8':'#f44'));
    const borderB = pompaB.cls==='error'?'#f44':(node.weak_pompa_b?'#fa0':(pompaB.cls==='on'?'#0f8':'#f44'));
    const toiletA = node.flow_alarm3 ? {text:'⚠️ ALARM',cls:'off'} : {text:'🟢 NORMAL',cls:'on'};
    const toiletB = node.flow_alarm4 ? {text:'⚠️ ALARM',cls:'off'} : {text:'🟢 NORMAL',cls:'on'};
    const flowTotal = (node.flow1||0) + (node.flow2||0);
    return `
    <div class="card ${!isOnline?'offline-card':''}">
        <div class="card-title"><span>🚽 ${name}${chipBadgeHTML(id)}</span><span><span class="status-dot ${isOnline?'online':'offline'}"></span>${isOnline?'ONLINE':'OFFLINE'}${wifiBadge(isOnline,node.wifi_rssi)}</span></div>
        <div class="tank-container">
            <div class="tank"><div class="tank-label">TOREN TOILET</div><div class="tank-water ${tankColorDK}" style="height:${percentFull}%;"></div></div>
            <div class="tank-info">
                <div class="level">${waterKnown?waterCm.toFixed(0):'--'} <span style="font-size:0.4em;color:#8899aa;">cm</span></div>
                <div class="status"><span style="color:#8899aa;">Sensor Aktif</span> : <span style="color:#0af;font-weight:700;">US ${activeSensorText}</span></div>
            </div>
        </div>
        <div class="tank-extra">
                <div class="status"><span style="color:#8899aa;">Threshold</span> : <span style="color:#0f8;">High ${highLvl.toFixed(0)}cm</span> <span style="color:#fa0;">Low ${lowLvl.toFixed(0)}cm</span></div>
                <div class="status"><span style="color:#8899aa;">Ambang Kritis</span> : <span style="color:#f44;font-weight:700;">${criticalLvl.toFixed(0)}cm</span> <span style="color:#8899aa;">(alarm, terpisah dari LOW)</span></div>
                <div class="status"><span style="color:#8899aa;">Flow Toren Total.</span> : <span style="color:#0f8;font-weight:700;">${flowTotal.toFixed(0)} L /mnt</span></div>
        </div>
        <div class="pump-status-grid" style="grid-template-columns:repeat(4,1fr);">
            <div class="pump-status-item" style="border-left-color:${borderA};">
                <div class="pump-name">Flow Toren Pompa A</div>
                <div class="pump-state on">${(node.flow1||0).toFixed(1)} L/mnt</div>
                <div class="pump-state ${pompaA.cls}" style="font-size:0.7em;margin-top:2px;"><span class="pump-indicator ${pompaA.cls}"></span>${pompaA.text}${node.weak_pompa_a?' ⚠️':''}</div>
                <div style="font-size:0.55em;color:${node.weak_pompa_a?'#fa0':'#8899aa'};">${node.weak_pompa_a?'LEMAH':getFlowStateText(node.state_pompa_a)} | Thr ${(node.thr1_dk||20).toFixed(0)}L</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${borderB};">
                <div class="pump-name">Flow Toren Pompa B</div>
                <div class="pump-state on">${(node.flow2||0).toFixed(1)} L/mnt</div>
                <div class="pump-state ${pompaB.cls}" style="font-size:0.7em;margin-top:2px;"><span class="pump-indicator ${pompaB.cls}"></span>${pompaB.text}${node.weak_pompa_b?' ⚠️':''}</div>
                <div style="font-size:0.55em;color:${node.weak_pompa_b?'#fa0':'#8899aa'};">${node.weak_pompa_b?'LEMAH':getFlowStateText(node.state_pompa_b)} | Thr ${(node.thr2_dk||20).toFixed(0)}L</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${toiletA.cls==='on'?'#0f8':'#f44'};">
                <div class="pump-name">Flow Toilet A</div>
                <div class="pump-state on">${(node.flow3||0).toFixed(1)} L/mnt</div>
                <div style="font-size:0.55em;color:#8899aa;">${node.flow_alarm3?'Alarm':'Normal'} | Thr ${(node.thr3_dk||20).toFixed(0)}L</div>
                <div class="pump-state ${toiletA.cls}"><span class="pump-indicator ${toiletA.cls}"></span>${toiletA.cls==='on'?'ON':'OFF'}</div>
            </div>
            <div class="pump-status-item" style="border-left-color:${toiletB.cls==='on'?'#0f8':'#f44'};">
                <div class="pump-name">Flow Toilet B</div>
                <div class="pump-state on">${(node.flow4||0).toFixed(1)} L/mnt</div>
                <div style="font-size:0.55em;color:#8899aa;">${node.flow_alarm4?'Alarm':'Normal'} | Thr ${(node.thr4_dk||20).toFixed(0)}L</div>
                <div class="pump-state ${toiletB.cls}"><span class="pump-indicator ${toiletB.cls}"></span>${toiletB.cls==='on'?'ON':'OFF'}</div>
            </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,.3);border-radius:10px;padding:8px 14px;margin-top:10px;">
            <span style="font-size:0.85em;font-weight:700;"><span class="pump-indicator" style="background:#a78bfa;"></span>Mode: <b>AUTO</b></span>
            <span style="font-size:1.1em;font-weight:700;color:${node.us1_ok?'#0f8':'#f44'};">S1:${node.us1_ok?'OK':'ERR'}</span>
            <span style="font-size:1.1em;font-weight:700;color:${node.us2_ok?'#0f8':'#f44'};">S2:${node.us2_ok?'OK':'ERR'}</span>
        </div>
        ${node.us_both_fail?'<div style="text-align:center;font-size:0.75em;color:#f44;margin-top:4px;">⚠️ Kedua sensor gagal (fail-safe: pompa tidak akan nyala)</div>':''}
        ${esp32FanBlock(node, 'dk1')}
        <div class="${hasRealError?'error-box':'error-box no-error'}">
            <span>${hasRealError?'⚠️ '+errorText:'✅ No errors'}</span>
        </div>
        ${hasWarning?`<div style="text-align:center;font-size:0.75em;color:#fa0;margin-top:4px;">⚠️ ${warnMessages.join(', ')} (pompa tetap jalan normal)</div>`:''}
        <div style="font-size:0.6em;color:#556;margin-top:8px;text-align:center;">ℹ️ Pompa Toren A/B dikontrol otomatis (ON &le;${lowLvl.toFixed(0)}cm, OFF &ge;${highLvl.toFixed(0)}cm). Flow Toilet A/B murni monitor pemakaian.</div>
        <div style="margin-top:8px;text-align:right;">
            ${hasRealError ? `<button class="reset-btn" onclick="resetNode('${node.location}')">🔄 Reset</button>` : ''}
            <button class="reset-btn" style="background:#00d4ff;" onclick="downloadLog('${node.location}')">📥 Download Log</button>
        </div>
    </div>`;
}

function downloadLog(nodeId){
    document.getElementById('dlModalNodeId').value = nodeId;
    document.getElementById('dlModalTitle').textContent = '📥 Download Log - ' + nodeId;
    document.getElementById('dlFrom').value = '';
    document.getElementById('dlTo').value = '';
    document.getElementById('downloadLogModal').style.display = 'flex';
}
function closeDownloadModal(){
    document.getElementById('downloadLogModal').style.display = 'none';
}
function confirmDownloadAll(){
    const nodeId = document.getElementById('dlModalNodeId').value;
    showToast('⏳ Mengambil semua log dari '+nodeId+'... (bisa 5-15 detik)');
    window.location.href = '/api/download_log/' + encodeURIComponent(nodeId);
    closeDownloadModal();
}
// [V13_14 FIX] confirmDownloadRange() sempat terhapus - dikembalikan
function confirmDownloadRange(){
    const nodeId = document.getElementById('dlModalNodeId').value;
    const from = document.getElementById('dlFrom').value;
    const to = document.getElementById('dlTo').value;
    if(!from || !to){ showToast('❌ Isi tanggal dari & sampai dulu', true); return; }
    if(from > to){ showToast('❌ Tanggal "dari" harus sebelum "sampai"', true); return; }
    showToast('⏳ Mengambil log '+from+' s/d '+to+'...');
    window.location.href = '/api/download_log/' + encodeURIComponent(nodeId) + '?from=' + from + '&to=' + to;
    closeDownloadModal();
}
// [V13_14] Fungsi DARURAT baru - jalur dari SD device
function confirmDownloadDevice(){
    const nodeId = document.getElementById('dlModalNodeId').value;
    if(!confirm('⚠️ Download dari SD device = BLOCKING device 16+ detik.\\nSelama itu sensor & kontrol pompa TERTUNDA.\\n\\nYakin lanjutkan?')) return;
    showToast('🆘 Download dari SD device '+nodeId+'...');
    window.location.href = '/api/download_log_device/' + encodeURIComponent(nodeId);
    closeDownloadModal();
}
async function confirmImportDevice(){
    const nodeId = document.getElementById('dlModalNodeId').value;
    if(!confirm('Sync log dari SD device ke server?\\nBaris duplikat (timestamp sama) akan dilewati.')) return;
    showToast('⏳ Sync log '+nodeId+' dari SD device... (bisa 30+ detik)');
    try{
        const res = await fetch('/api/import_device_log/' + encodeURIComponent(nodeId), {method:'POST'});
        const j = await res.json();
        if(res.status===200){
            showToast(`✅ Sync selesai: ${j.merged} baris baru, ${j.skipped_duplicates} duplikat dilewati`);
        } else {
            showToast('❌ '+(j.message||'Gagal sync'), true);
        }
    }catch(e){ showToast('Error: '+e.message, true); }
    closeDownloadModal();
}

// ============================================================
//  [V13_11] Fungsi generik untuk ACK overheat ESP32-C3 & set mode kipas.
//  nodeKey menentukan node mana ('mega1' atau 'mega2'). Menggantikan
//  ackEsp32Overheat() & setEsp32FanMode() lama yang hardcoded 'mega1'.
// ============================================================
async function ackEsp32Overheat(nodeKey){
  if(!confirm('ACK alarm overheat ESP32-C3? Alarm dibisukan (Telegram + kedip), tapi kotak tetap oranye sampai suhu turun di bawah threshold.')) return;
  try{
    const res = await fetch('/api/settings/esp32-fan-ack',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({node_key:nodeKey})
    });
    const j = await res.json();
    if(res.status===200){ showToast('✅ Alarm di-ACK - pantau sampai suhu turun'); fetchData(); }
    else { showToast('❌ '+(j.message||'Gagal ACK'), true); }
  }catch(e){ showToast('Error koneksi: '+e.message, true); }
}

async function setEsp32FanMode(nodeKey, mode){
  try{
    const res = await fetch('/api/settings/esp32-fan-mode',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({node_key:nodeKey, mode:mode})
    });
    const j = await res.json();
    if(res.status===200){
      showToast('🌀 Kipas mode '+mode);
      fetchData();
    } else {
      showToast('❌ '+(j.message||'Gagal set mode'), true);
    }
  }catch(e){ showToast('Error koneksi: '+e.message, true); }
}

// Wrapper nama lama untuk backward-compat (kalau ada referensi lain yang
// masih pakai nama ini, mis. dari template lain).
async function ackEsp32OverheatMega2(){ return ackEsp32Overheat('mega2'); }
async function setEsp32FanModeMega2(mode){ return setEsp32FanMode('mega2', mode); }
async function hardResetNode(nodeId){
  if(!confirm(`⚠️ HARD RESET (Restart Mikrokontroler) ${nodeId}?\n\nSama seperti mencabut colokan listrik. Sistem akan restart dan butuh waktu beberapa detik untuk kembali online.\n\nLanjutkan?`)) return;

  try{
    const res=await fetch('/api/hard_reset',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({node_id:nodeId})
    });
    const data=await res.json();
    if(res.status===200){
      showToast('🔄 '+nodeId+' sedang restart (Hard Reset)...');
    } else {
      showToast('❌ Gagal Hard Reset: '+data.message,true);
    }
  }catch(e){
    showToast('❌ Error: '+e.message,true);
  }
}

async function resetAll(){try{const res=await fetch('/api/reset_all',{method:'POST'});res.status===200?showToast('✅ All nodes reset successful'):showToast('❌ Reset all failed',true);}catch(e){showToast('❌ Error: '+e.message,true);}}

function updateSummary(data){let online=0;NODE_LIST.forEach(id=>{if(data.nodes[id]?.connected)online++;});document.getElementById('summaryStats').innerHTML='<span class="badge online">✅ Online: '+online+'/'+NODE_LIST.length+'</span>'+NODE_LIST.map(id=>{const n=data.nodes[id];if(id==='dk1'){const d=n&&n.water_level_cm>=0?n.water_level_cm.toFixed(1)+' cm':'--';return'<span class="badge">'+NODE_NAMES[id]+': '+d+'</span>';}return'<span class="badge">'+NODE_NAMES[id]+': '+(n?n.gl.toFixed(1):'--')+' cm</span>';}).join('');}
let _wifiStatsCache = {mega1: null, mega2: null, lastFetch: 0};
async function renderWifiStatsCard(nodeKey, nodeName){
  try {
    const now = Date.now();
    // [V13_26] Cache 60 detik - biar tidak baca CSV tiap 3 detik
    if (_wifiStatsCache[nodeKey] && (now - _wifiStatsCache.lastFetch) < 60000) {
      return _wifiStatsCache[nodeKey];
    }
    const res = await fetch(`/api/wifi_stats/${encodeURIComponent(nodeKey)}`);
    if (!res.ok) return '';
    const j = await res.json();
    const healthColor = j.health === 'good' ? '#0f8' : (j.health === 'warn' ? '#fa0' : '#f44');
    const healthLabel = j.health === 'good' ? 'STABIL' : (j.health === 'warn' ? 'PERLU DIPANTAU' : 'TIDAK STABIL');
    const html = `
    <div class="card" style="border-color:${healthColor};grid-column:1/-1;">
        <div class="card-title">
            <span>📶 Statistik WiFi — ${nodeName}</span>
            <span style="color:${healthColor};font-size:0.85em;">● ${healthLabel}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font-size:0.85em;">
            <div>Putus hari ini: <strong style="color:${j.disc_today>10?'#f44':'#0f8'};">${j.disc_today}×</strong></div>
            <div>Putus 7 hari: <strong>${j.disc_week}×</strong></div>
            <div>Putus total: <strong>${j.disc_total}×</strong></div>
            <div>Downtime hari ini: <strong>${j.down_today_min} menit</strong></div>
            <div>RSSI min: <strong>${j.rssi_min} dBm</strong></div>
            <div>RSSI rata-rata: <strong>${j.rssi_avg} dBm</strong></div>
            <div>Node offline hari ini: <strong style="color:${j.offline_today_count>0?'#fa0':'#0f8'};">${j.offline_today_count}×</strong></div>
            <div>Total offline hari ini: <strong>${j.offline_today_min} menit</strong>${j.offline_now?' <span style="color:#f44;">(sedang offline)</span>':''}</div>
        </div>
        ${j.disc_today > 10 ? '<div style="color:#f44;font-size:0.8em;margin-top:8px;">⚠️ WiFi tidak stabil — cek router/AP atau posisi antena</div>' : ''}
        ${j.rssi_min <= -85 ? '<div style="color:#f44;font-size:0.8em;margin-top:4px;">⚠️ Sinyal sangat lemah — pertimbangkan tambah repeater/AP</div>' : ''}
    </div>`;
    _wifiStatsCache[nodeKey] = html;
    _wifiStatsCache.lastFetch = Date.now();
    return html;
  } catch(e) { return ''; }
}

async function updateGrid(data){
  const grid=document.getElementById('nodeGrid');
  grid.innerHTML='';
  NODE_LIST.forEach(id=>{
    const node=data.nodes[id];
    if(!node)return;
    let html;
    if(id==='mega3')html=generateCardSupplyCoating(node);
    else if(node.type==='toren_lt5')html=generateCardTorenLt5(id,node,NODE_NAMES[id]);
    else if(node.type==='toren_softener')html=generateCardSoftener(id,node,NODE_NAMES[id],data.nodes['ext_flow']);
    else if(node.type==='toilet_dk')html=generateCardToiletDK(id,node,NODE_NAMES[id]);
    else html=generateCard(id,node,NODE_NAMES[id],id==='mega5'?data.nodes['ext_flow']:undefined);
    grid.innerHTML+=html;
  });
  // [FASE 2] Tambah kartu WiFi stats untuk mega1 & mega2
  if(data.nodes['mega1']) {
    grid.innerHTML += await renderWifiStatsCard('mega1', 'GROUND TANK');
  }
  if(data.nodes['mega2']) {
    grid.innerHTML += await renderWifiStatsCard('mega2', 'TOREN LANTAI 5');
  }
}

function updateHistory(history){const tbody=document.getElementById('historyBody');tbody.innerHTML='';const entries=history.slice().reverse().slice(0,30);if(entries.length===0){tbody.innerHTML='<tr><td colspan="3">No events</td></tr>';return;}entries.forEach(e=>{const row=tbody.insertRow();row.insertCell(0).textContent=e.timestamp.substring(11,19);const m={'ALARM':'🔔 ALARM','ERROR':'❌ ERROR','WARNING':'⚠️ WARNING','PUMP':'🔄 PUMP','MODE':'🎮 MODE','RESET':'🔄 RESET','SETTING':'⚙️ SETTING','ACK':'✅ ACK','DOWNLOAD':'⬇️ DOWNLOAD','TELEGRAM_FAIL':'📵 TELEGRAM GAGAL','TELEGRAM_SUPPRESSED':'🔕 TELEGRAM DITAHAN (cooldown)','INFO':'ℹ️ INFO'};const cell=row.insertCell(1);cell.textContent=m[e.type]||('ℹ️ '+e.type);if(e.type==='ALARM'||e.type==='TELEGRAM_FAIL')cell.style.color='#f44';row.insertCell(2).textContent=e.message;});}
async function loadChartHistory(){try{const res=await fetch('/api/chart_history');if(!res.ok)return;const j=await res.json();const pts=j.points||[];const today=new Date().toDateString();let lastDay='';comparisonChart.data.labels=pts.map(p=>{const d=new Date(p.t);const hm=d.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===today?hm:(d.toLocaleDateString('id-ID',{day:'2-digit',month:'2-digit'})+' '+hm);});CHART_LIST.forEach((id,i)=>{comparisonChart.data.datasets[i].data=pts.map(p=>{const v=p.v?p.v[id]:null;return(v===undefined||v===null)?null:v;});});comparisonChart.update();}catch(e){console.error(e);}}
let _isFetching = false;
async function fetchData(){
  if(_isFetching) return;
  _isFetching = true;
  try{
    const res=await fetch('/api/data');
    if(res.status===401){window.location.href='/';return;}
    const data=await res.json();
    updateSummary(data);
    await updateGrid(data);
    if(data.history)updateHistory(data.history);
    document.getElementById('refreshInfo').textContent='Last update: '+(data.last_update||'--:--:--');
  }catch(e){console.error(e);}
  finally{_isFetching=false;}
}
async function logout(){await fetch('/api/auth/logout',{method:'POST'});window.location.href='/';}
initChart();loadChartHistory();setInterval(loadChartHistory,60000);setInterval(fetchData,3000);fetchData();showToast('📡 Monitoring started');
</script></body></html>
'''

SETTINGS_TEMPLATE = '''
<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>⚙️ Settings - Smart Factory Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',sans-serif;background:linear-gradient(135deg,#0f0c29,#302b63,#24243e);color:#fff;min-height:100vh;padding:20px}
.container{max-width:900px;margin:0 auto}
.topbar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;}
.topbar a{color:#00d4ff;text-decoration:none;font-size:.85em;}
.topbar button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;padding:8px 14px;border-radius:10px;cursor:pointer;font-size:.8em;}
h1{font-size:1.7em;background:linear-gradient(135deg,#00d4ff,#e94560);-webkit-background-clip:text;background-clip:text;color:transparent;margin-bottom:4px;}
.sub{color:#8899aa;font-size:.85em;margin-bottom:24px;}
.gate{max-width:400px;margin:80px auto;background:rgba(15,25,45,.95);padding:36px;border-radius:20px;border:1px solid rgba(0,212,255,.3);text-align:center;}
.gate h2{margin-bottom:20px;color:#00d4ff;}
.gate input{width:100%;padding:12px 15px;background:rgba(255,255,255,.1);border:1px solid rgba(0,212,255,.3);border-radius:10px;color:#fff;font-size:1em;margin-bottom:16px;}
.gate button{width:100%;padding:12px;background:linear-gradient(135deg,#00d4ff,#0099cc);border:none;border-radius:10px;color:#fff;font-size:1em;font-weight:700;cursor:pointer;}
.gate .hint{margin-top:16px;font-size:.7em;color:#667;}
.card{background:rgba(15,25,45,.85);border-radius:16px;padding:20px;border:1px solid rgba(0,212,255,.2);margin-bottom:18px;}
.card h3{font-size:1em;color:#00d4ff;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;}
.badge{font-size:.65em;padding:3px 8px;border-radius:20px;font-weight:700;}
.badge-on{background:rgba(0,255,136,.15);color:#0f8;border:1px solid rgba(0,255,136,.3);}
.badge-off{background:rgba(255,68,68,.15);color:#f44;border:1px solid rgba(255,68,68,.3);}
.badge-warn{background:rgba(255,170,0,.15);color:#fa0;border:1px solid rgba(255,170,0,.3);}
.field-row{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;}
.field-row label{flex:1 1 220px;font-size:.8em;color:#aabbcc;}
.field-row input{flex:0 0 120px;padding:8px 10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#fff;font-size:.9em;}
.field-row button{flex:0 0 auto;padding:8px 14px;background:linear-gradient(135deg,#00d4ff,#0099cc);border:none;border-radius:8px;color:#fff;font-size:.8em;font-weight:700;cursor:pointer;}
.field-row button:disabled{background:#334;cursor:not-allowed;opacity:.6;}
.node-note{font-size:.7em;color:#667;margin-top:2px;margin-bottom:10px;}
.telegram-row{display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap;}
.telegram-row label{font-size:.8em;color:#aabbcc;flex:1 1 140px;}
.telegram-row input{flex:1 1 220px;padding:9px 12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#fff;font-size:.9em;}
.switch{position:relative;display:inline-block;width:46px;height:24px;}
.switch input{opacity:0;width:0;height:0;}
.slider{position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background:#334;border-radius:24px;transition:.2s;}
.slider:before{position:absolute;content:"";height:18px;width:18px;left:3px;bottom:3px;background:#fff;border-radius:50%;transition:.2s;}
input:checked + .slider{background:#0f8;}
input:checked + .slider:before{transform:translateX(22px);}
.btnrow{display:flex;gap:10px;margin-top:8px;flex-wrap:wrap;}
.btnrow button{padding:9px 16px;border:none;border-radius:8px;font-size:.8em;font-weight:700;cursor:pointer;}
.btn-primary{background:linear-gradient(135deg,#00d4ff,#0099cc);color:#fff;}
.btn-secondary{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2)!important;}
.toast{position:fixed;bottom:20px;right:20px;background:#00d4ff;color:#0a0e17;padding:12px 20px;border-radius:12px;z-index:1001;font-weight:700;animation:slideIn .3s ease}
.toast.err{background:#f44;color:#fff;}
@keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
@media(max-width:600px){.field-row label{flex-basis:100%;}.field-row input{flex:1 1 auto;}}
</style></head>
<body>
<div class="container">
  <div class="topbar">
    <a href="/dashboard">← Kembali ke Dashboard</a>
    <button onclick="settingsLogout()" id="btnSettingsLogout" style="display:none;">🚪 Keluar dari Settings</button>
  </div>
  <h1>⚙️ Settings</h1>
  <div class="sub">Threshold Toren &amp; Notifikasi Telegram — KS Tubun 72</div>

  <div id="gateBox" class="gate" style="display:none;">
    <h2>🔒 Password Settings</h2>
    <input type="password" id="gatePassword" placeholder="Password khusus Settings" onkeypress="if(event.key==='Enter')settingsLogin()">
    <button onclick="settingsLogin()">Masuk</button>
    <div class="hint">Password ini TERPISAH dari password login dashboard. Default: 0000 — segera ganti lewat menu Ganti Password di bawah setelah masuk.</div>
  </div>

  <div id="mainBox" style="display:none;">
    <div class="card">
      <div class="node-note" style="margin:0;">Threshold &amp; Notifikasi Telegram digabung per node biar gampang dilihat. Tiap node punya Bot Token/Chat ID/aktif-tidaknya Telegram SENDIRI-SENDIRI. Panel Kipas Panel ESP32-C3 muncul di mega1 dan mega2 (dua node ini punya chip ESP32-C3 dengan kontrol kipas MOSFET). Node yang OFFLINE juga dikabari lewat Telegram-nya masing-masing.</div>
    </div>
    <div id="nodesArea"></div>

    <div class="card" id="syncCard">
      <h3>🔄 Sync Log dari SD Device <span id="syncStatusBadge" class="badge badge-on">--</span></h3>
      <div style="font-size:.75em;color:#8899aa;margin-bottom:10px;">
        Auto-sync otomatis jam 02:00 untuk node: <strong id="syncNodes">--</strong>. Tombol di bawah untuk trigger manual (test / recovery).
      </div>
      <div style="font-size:.75em;color:#aabbcc;margin-bottom:12px;line-height:1.6;">
        <div>🕐 <strong>Last run:</strong> <span id="syncLastRun">--</span></div>
        <div>📊 <strong>Last status:</strong> <span id="syncLastStatus">--</span></div>
        <div>⏭️ <strong>Next run:</strong> <span id="syncNextRun">--</span></div>
        <div>⚡ <strong>Running:</strong> <span id="syncRunning">--</span></div>
      </div>
      <div class="btnrow">
        <button class="btn-primary" id="btnSyncNow" onclick="triggerSyncNow()">🔄 Sync Sekarang</button>
        <button class="btn-secondary" onclick="refreshSyncStatus()">📊 Refresh Status</button>
      </div>
      <div id="syncDetail" style="margin-top:12px;font-size:.7em;color:#8899aa;"></div>
    </div>
        <div class="card" id="errorRefCard">
      <h3>📖 Referensi Error (untuk Teknisi)</h3>
      <div style="font-size:.75em;color:#8899aa;margin-bottom:12px;">
        Daftar semua jenis error yang mungkin muncul, lengkap dengan penjelasan & saran tindakan.
      </div>
      <div id="errorRefContent">Loading...</div>
    </div>
    <div class="card" id="logStatsCard">
      <h3>📁 Statistik Log Server <span id="logTotalBadge" class="badge badge-on">-- MB</span></h3>
      <div id="logStatsContent">Loading...</div>
      <div class="btnrow" style="margin-top:12px;">
        <button class="btn-secondary" onclick="refreshLogStats()">🔄 Refresh</button>
        <button class="btn-secondary" onclick="cleanupLogs(180)" style="background:rgba(255,68,68,.15);border-color:#f44!important;color:#f44!important;">🗑️ Cleanup &gt; 180 hari</button>
        <button class="btn-secondary" onclick="cleanupLogs(365)" style="background:rgba(255,170,0,.15);border-color:#fa0!important;color:#fa0!important;">🗑️ Cleanup &gt; 1 tahun</button>
      </div>
    </div>

    <div class="card">
      <h3>🔑 Ganti Password Settings</h3>
      <div class="telegram-row">
        <label>Password baru</label>
        <input type="password" id="newSettingsPw" placeholder="Minimal 4 karakter">
      </div>
      <div class="btnrow"><button class="btn-primary" onclick="changeSettingsPassword()">💾 Ganti Password</button></div>
    </div>
  </div>
</div>

<script>
function showToast(msg, isErr){
  const t=document.createElement('div');
  t.className='toast'+(isErr?' err':'');
  t.textContent=msg;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(),3000);
}

async function loadSettings(){
  try{
    const res = await fetch('/api/settings/data');
    if(res.status===401){
      document.getElementById('gateBox').style.display='block';
      document.getElementById('mainBox').style.display='none';
      document.getElementById('btnSettingsLogout').style.display='none';
      return;
    }
    document.getElementById('gateBox').style.display='none';
    document.getElementById('mainBox').style.display='block';
    document.getElementById('btnSettingsLogout').style.display='inline-block';
    const data = await res.json();
    renderSettingsCards(data.nodes, data.telegram);
    refreshLogStats();      // [V13_14] tambahan
    refreshSyncStatus();    // [V13_15] tambahan
    renderErrorReference(); // [V13_16] tambahan
  }catch(e){ console.error(e); }
}

// [V13_14] Fungsi baru untuk statistik log
async function refreshLogStats(){
  try{
    const res = await fetch('/api/log_stats');
    if(res.status!==200) return;
    const data = await res.json();
    document.getElementById('logTotalBadge').textContent = data.total_size_mb + ' MB';
    let html = `<div style="font-size:.75em;color:#8899aa;margin-bottom:10px;">Total: ${data.total_rows.toLocaleString()} baris · ${data.total_size_mb} MB · Auto-cleanup: &gt; ${data.auto_cleanup_days} hari</div>`;
    html += '<table style="width:100%;font-size:.7em;border-collapse:collapse;">';
    html += '<tr style="background:rgba(0,212,255,.15);color:#00d4ff;"><th style="padding:4px;text-align:left;">Node</th><th style="padding:4px;text-align:right;">Files</th><th style="padding:4px;text-align:right;">Rows</th><th style="padding:4px;text-align:right;">Size (KB)</th></tr>';
    for(const [k,v] of Object.entries(data.per_node)){
      html += `<tr style="border-bottom:1px solid rgba(255,255,255,.05);"><td style="padding:4px;">${k}</td><td style="padding:4px;text-align:right;">${v.files}</td><td style="padding:4px;text-align:right;">${v.rows.toLocaleString()}</td><td style="padding:4px;text-align:right;">${v.size_kb}</td></tr>`;
    }
    html += '</table>';
    document.getElementById('logStatsContent').innerHTML = html;
  }catch(e){ console.error(e); }
}
async function cleanupLogs(days){
  if(!confirm(`Hapus log > ${days} hari? Tindakan ini tidak bisa dibatalkan.`)) return;
  try{
    const res = await fetch('/api/log_cleanup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({days:days, archive:false})});
    const j = await res.json();
    if(res.status===200){ showToast(`✅ Hapus ${j.removed} file`); refreshLogStats(); }
    else { showToast('❌ '+(j.message||'Gagal'), true); }
  }catch(e){ showToast('Error: '+e.message, true); }
}

async function settingsLogin(){
  const pw = document.getElementById('gatePassword').value;
  try{
    const res = await fetch('/api/settings/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pw})});
    if(res.status===200){ loadSettings(); } else { showToast('Password Settings salah', true); }
  }catch(e){ showToast('Error koneksi', true); }
}

async function settingsLogout(){
  await fetch('/api/settings/auth/logout',{method:'POST'});
  loadSettings();
}

const CARD_ORDER = ['mega1','mega2','dk1','mega3','mega4','mega5','mega6','ext_flow','system'];


// [V13_16 Fix] Tipe chip per node - untuk label di panel kipas
const CHIP_TYPE_BY_NODE = {
    'mega1': 'ESP32-C3',
    'mega2': 'ESP32',
    'mega3': 'ESP32',
    'mega4': 'ESP32-S3',
    'mega5': 'ESP32',
    'mega6': 'ESP32-S3',
    'dk1': 'ESP32',
    'ext_flow': 'ESP32',
};

function renderSettingsCards(nodes, telegram){
  const area = document.getElementById('nodesArea');
  let html = '';
  CARD_ORDER.forEach(key=>{
    const n = nodes[key];
    const tg = telegram[key];
    if(!n && !tg) return;

    const title = n ? n.name : (tg ? tg.label : key);
    const statusBadge = n ? (n.connected ? '<span class="badge badge-on">ONLINE</span>' : '<span class="badge badge-off">OFFLINE</span>') : '';
    html += `<div class="card"><h3>🏢 ${title} ${statusBadge}</h3>`;

    if(n){
      const ipBadge = n.has_ip ? '' : ' <span class="badge badge-warn">IP belum diisi</span>';
      const fwBadge = n.firmware_ready ? '' : ' <span class="badge badge-warn">Firmware belum support</span>';
      html += `<div class="node-note">${ipBadge}${fwBadge}</div>`;
      if(n.buzzer_supported){
        const buzzId = `buzz_${key}`;
        html += `<div class="field-row">
          <label>🔊 Suara Buzzer Alarm</label>
          <label class="switch"><input type="checkbox" id="${buzzId}" ${n.buzzer_enabled?'checked':''} ${(!n.has_ip)?'disabled':''} onchange="toggleBuzzer('${key}','${buzzId}')"><span class="slider"></span></label>
          <span style="font-size:.65em;color:#556;">${n.buzzer_enabled?'Bunyi saat alarm':'Bisu -- OLED & LED alarm tetap jalan'}</span>
        </div>`;
      }
      // [V13_15] Panel kipas ESP32-C3 hanya untuk node yang BENAR-BENAR punya
      // sensor suhu chip. mega2 (DevKit V1 tanpa sensor) di-exclude meskipun
      // backend kirim esp32_fan_supported=true (dari ESP32_FAN_SUPPORTED_NODES
      // yang tidak exclude mega2).

            if(n.esp32_fan_supported){
        const fanOn = n.esp32_fan_on;
        const mode = n.esp32_fan_mode || 'AUTO';
        const tempOk = n.esp32_temp_ok;
        const tempVal = tempOk ? (n.esp32_temp||0).toFixed(1)+'°C' : 'SENSOR ERR';
        const chipType = CHIP_TYPE_BY_NODE[key] || 'ESP32';
        const alarmOn = n.esp32_temp_alarm && !n.esp32_temp_alarm_ack;
        html += `
          <div style="margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid ${alarmOn?'#f44':(tempOk?'rgba(0,212,255,0.25)':'rgba(255,68,68,0.4)')};background:${alarmOn?'rgba(255,68,68,0.08)':'rgba(0,212,255,0.04)'};">
            <div style="display:flex;justify-content:space-between;font-size:.8em;color:#aabbcc;margin-bottom:8px;">
              <span>🖥️ ${key==='mega2'?'Suhu DevKit (DS18B20)':(key==='mega3'&&n.temp_source==='DS18B20'?'Suhu Panel (DS18B20)':'Chip '+chipType)}: <strong style="color:${!tempOk?'#f44':((n.esp32_temp||0)>=(n.esp32_fan_threshold||55)?'#fa0':'#0af')};">${tempVal}</strong></span>
              <span>🌀 Kipas: <strong style="color:${fanOn?'#0f8':'#8899aa'};">${fanOn?'ON':'OFF'}</strong></span>
            </div>
            <div class="field-row">
              <label>Mode Kipas Panel</label>
              <span style="display:flex;gap:6px;">
                <button onclick="setEsp32FanModeSettings('${key}','AUTO',this)" style="padding:6px 14px;border-radius:8px;font-size:.8em;font-weight:700;cursor:pointer;border:1px solid ${mode==='AUTO'?'#0f8':'rgba(255,255,255,0.2)'};background:${mode==='AUTO'?'rgba(0,255,136,0.15)':'transparent'};color:${mode==='AUTO'?'#0f8':'#fff'};">AUTO</button>
                <button onclick="setEsp32FanModeSettings('${key}','ON',this)" style="padding:6px 14px;border-radius:8px;font-size:.8em;font-weight:700;cursor:pointer;border:1px solid ${mode==='ON'?'#0f8':'rgba(255,255,255,0.2)'};background:${mode==='ON'?'rgba(0,255,136,0.15)':'transparent'};color:${mode==='ON'?'#0f8':'#fff'};">ON</button>
                <button onclick="setEsp32FanModeSettings('${key}','OFF',this)" style="padding:6px 14px;border-radius:8px;font-size:.8em;font-weight:700;cursor:pointer;border:1px solid ${mode==='OFF'?'#f44':'rgba(255,255,255,0.2)'};background:${mode==='OFF'?'rgba(255,68,68,0.15)':'transparent'};color:${mode==='OFF'?'#f44':'#fff'};">OFF</button>
              </span>
            </div>
            <div style="font-size:.65em;color:#556;margin-top:6px;">AUTO: nyala jika chip ≥ threshold. ON/OFF: paksa abaikan suhu.</div>
            ${alarmOn ? `
            <div style="margin-top:10px;padding:8px 10px;background:rgba(255,68,68,0.2);border:1px solid #f44;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:.8em;color:#f44;font-weight:700;">🚨 OVERHEAT AKTIF</span>
              <button onclick="ackEsp32FanOverheatSettings('${key}')" style="padding:6px 12px;border:none;border-radius:6px;background:#fff;color:#f44;font-weight:700;cursor:pointer;font-size:.8em;">✅ ACK</button>
            </div>
            ${n.esp32_temp_alarm_ack ? '<div style="font-size:.7em;color:#fa0;margin-top:6px;text-align:center;">⏳ Alarm di-ACK — menunggu suhu turun</div>' : ''}
            ` : ''}
          </div>
        `;
      }

      if(n.reset_cutoff_channels && n.reset_cutoff_channels.length){
        n.reset_cutoff_channels.forEach(ch=>{
          html += `<div class="field-row">
            <label>🔁 Reset Cutoff ${ch.label}</label>
            <button onclick="resetCutoff('${key}','${ch.key}', this)" ${(!n.has_ip)?'disabled':''}>♻️ Reset</button>
            <span style="font-size:.65em;color:#556;">Cadangan dari tombol fisik di unit - dipakai kalau tidak sempat ke lokasi</span>
          </div>`;
        });
      }
      if(n.primary_pump_supported){
        const dis = (!n.has_ip) ? 'disabled' : '';
        html += `<div class="field-row">
          <label>🔀 Pompa Transfer Utama (Primary)</label>
          <span>
            <label style="margin-right:10px;"><input type="radio" name="pp_${key}" value="A" ${n.primary_pump==='A'?'checked':''} ${dis} onchange="setPrimaryPump('${key}','A')"> A</label>
            <label><input type="radio" name="pp_${key}" value="B" ${n.primary_pump==='B'?'checked':''} ${dis} onchange="setPrimaryPump('${key}','B')"> B</label>
          </span>
          <span style="font-size:.65em;color:#556;">Yang bukan primary otomatis jadi cadangan</span>
        </div>`;
      }
      if(n.primary_pump_pairs){
        const dis = (!n.has_ip) ? 'disabled' : '';
        n.primary_pump_pairs.forEach(([pairKey, label, optA, optB])=>{
          const current = pairKey==='ab' ? n.primary_ab : n.primary_cd;
          html += `<div class="field-row">
            <label>🔀 ${label}</label>
            <span>
              <label style="margin-right:10px;"><input type="radio" name="pp_${key}_${pairKey}" value="${optA}" ${current===optA?'checked':''} ${dis} onchange="setPrimaryPumpPair('${key}','${pairKey}','${optA}')"> ${optA}</label>
              <label><input type="radio" name="pp_${key}_${pairKey}" value="${optB}" ${current===optB?'checked':''} ${dis} onchange="setPrimaryPumpPair('${key}','${pairKey}','${optB}')"> ${optB}</label>
            </span>
            <span style="font-size:.65em;color:#556;">Yang bukan primary otomatis jadi cadangan</span>
          </div>`;
        });
      }
      n.fields.forEach(f=>{
        const inputId = `thr_${key}_${f.key}`;
        const val = (f.value===null||f.value===undefined) ? '' : f.value;
        html += `<div class="field-row">
          <label>${f.label}</label>
          <input type="number" step="0.1" id="${inputId}" value="${val}">
          <button onclick="saveThreshold('${key}','${f.key}','${inputId}')" ${(!n.has_ip || !n.firmware_ready)?'disabled':''}>💾 Simpan</button>
          <span style="font-size:.65em;color:#556;">${(!n.has_ip)?'Isi IP dulu':(!n.firmware_ready?'Firmware blm support':'')}</span>
        </div>`;
      });
    }

    if(tg){
      html += `<div style="border-top:1px solid rgba(255,255,255,.12);margin-top:${n?'14px':'0'};padding-top:12px;">${telegramSectionHtml(key, tg)}</div>`;
    }

    html += `</div>`;
  });
  area.innerHTML = html;
}

async function saveThreshold(nodeKey, field, inputId){
  const val = document.getElementById(inputId).value;
  if(val==='' || isNaN(parseFloat(val))){ showToast('Isi angka yang valid', true); return; }
  try{
    const res = await fetch('/api/settings/threshold',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node_key:nodeKey, field:field, value:parseFloat(val)})});
    const j = await res.json();
    if(res.status===200){ showToast('✅ Threshold terkirim ke device'); }
    else { showToast('❌ '+(j.message||'Gagal kirim'), true); }
  }catch(e){ showToast('Error koneksi ke server', true); }
}

async function toggleBuzzer(nodeKey, checkboxId){
  const cb = document.getElementById(checkboxId);
  const enabled = cb.checked;
  try{
    const res = await fetch('/api/settings/buzzer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node_key:nodeKey, enabled:enabled})});
    const j = await res.json();
    if(res.status===200){ showToast(enabled?'✅ Buzzer diaktifkan':'✅ Buzzer dibisukan'); loadSettings(); }
    else { cb.checked = !enabled; showToast('❌ '+(j.message||'Gagal kirim'), true); }
  }catch(e){ cb.checked = !enabled; showToast('Error koneksi ke server', true); }
}

async function resetCutoff(nodeKey, channel, btnEl){
  if(!confirm('Reset status cutoff channel ini?')) return;
  btnEl.disabled = true;
  const orig = btnEl.textContent;
  btnEl.textContent = '⏳ Mengirim...';
  try{
    const res = await fetch('/api/settings/reset_cutoff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node_key:nodeKey, channel:channel})});
    const j = await res.json();
    if(res.status===200){
      if(j.warning){ showToast('⚠️ '+j.warning, true); }
      else { showToast('✅ Cutoff direset, pompa dikonfirmasi menyala lagi'); }
    } else { showToast('❌ '+(j.message||'Gagal kirim'), true); }
  }catch(e){ showToast('Error koneksi ke server', true); }
  btnEl.disabled = false;
  btnEl.textContent = orig;
}

async function setPrimaryPump(nodeKey, pump){
  try{
    const res = await fetch('/api/settings/primary-pump',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node_key:nodeKey, pump:pump})});
    const j = await res.json();
    if(res.status===200){ showToast(`✅ Pompa Transfer ${pump} diset jadi primary`); loadSettings(); }
    else { showToast('❌ '+(j.message||'Gagal kirim'), true); loadSettings(); }
  }catch(e){ showToast('Error koneksi ke server', true); loadSettings(); }
}

async function setPrimaryPumpPair(nodeKey, pair, pump){
  try{
    const res = await fetch('/api/settings/primary-pump-pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node_key:nodeKey, pair:pair, pump:pump})});
    const j = await res.json();
    if(res.status===200){ showToast(`✅ Pompa ${pump} diset jadi primary`); loadSettings(); }
    else { showToast('❌ '+(j.message||'Gagal kirim'), true); loadSettings(); }
  }catch(e){ showToast('Error koneksi ke server', true); loadSettings(); }
}

function telegramSectionHtml(key, tg){
  const badgeId = `tgBadge_${key}`;
  const enabledId = `tgEnabled_${key}`;
  const tokenId = `tgToken_${key}`;
  const chatId = `tgChatId_${key}`;
  const tokenPlaceholder = tg.bot_token_set ? ('Token tersimpan: '+tg.bot_token_masked+' (isi utk ganti)') : 'Isi bot token dari @BotFather';
  return `<div style="font-size:.8em;color:#00d4ff;font-weight:700;margin-bottom:10px;">📲 Notifikasi Telegram <span id="${badgeId}" class="badge ${tg.enabled?'badge-on':'badge-off'}">${tg.enabled?'ON':'OFF'}</span></div>
    <div class="telegram-row">
      <label>Aktifkan notifikasi</label>
      <label class="switch"><input type="checkbox" id="${enabledId}" ${tg.enabled?'checked':''} onchange="toggleTelegram('${key}')"><span class="slider"></span></label>
    </div>
    <div class="telegram-row">
      <label>Bot Token</label>
      <input type="text" id="${tokenId}" placeholder="${tokenPlaceholder}">
    </div>
    <div class="telegram-row">
      <label>Chat ID</label>
      <input type="text" id="${chatId}" value="${tg.chat_id||''}" placeholder="Chat ID / Group ID (beberapa tujuan: pisahkan dengan koma)">
    </div>
    <div class="btnrow">
      <button class="btn-primary" onclick="saveTelegram('${key}')">💾 Simpan Konfigurasi</button>
      <button class="btn-secondary" onclick="testTelegram('${key}')">📨 Test Kirim Pesan</button>
    </div>`;
}

function toggleTelegram(key){
  const enabled = document.getElementById(`tgEnabled_${key}`).checked;
  document.getElementById(`tgBadge_${key}`).className = 'badge ' + (enabled?'badge-on':'badge-off');
  document.getElementById(`tgBadge_${key}`).textContent = enabled?'ON':'OFF';
}

async function saveTelegram(key){
  const enabled = document.getElementById(`tgEnabled_${key}`).checked;
  const token = document.getElementById(`tgToken_${key}`).value.trim();
  const chatId = document.getElementById(`tgChatId_${key}`).value.trim();
  try{
    const res = await fetch(`/api/settings/telegram/${key}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:enabled, bot_token:token, chat_id:chatId})});
    if(res.status===200){ showToast('✅ Konfigurasi Telegram tersimpan'); loadSettings(); }
    else { showToast('❌ Gagal simpan', true); }
  }catch(e){ showToast('Error koneksi', true); }
}

async function testTelegram(key){
  try{
    const res = await fetch(`/api/settings/telegram/${key}/test`,{method:'POST'});
    const j = await res.json();
    if(res.status===200){ showToast('✅ Test terkirim, cek Telegram'); }
    else { showToast('❌ '+(j.message||'Gagal test'), true); }
  }catch(e){ showToast('Error koneksi', true); }
}

async function setEsp32FanModeSettings(nodeKey, mode, btnEl){
  btnEl.disabled = true;
  try{
    const res = await fetch('/api/settings/esp32-fan-mode',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({node_key:nodeKey, mode:mode})
    });
    const j = await res.json();
    if(res.status===200){ showToast('🌀 Kipas mode '+mode); loadSettings(); }
    else { showToast('❌ '+(j.message||'Gagal'), true); }
  }catch(e){ showToast('Error koneksi', true); }
  btnEl.disabled = false;
}

async function changeSettingsPassword(){
  const pw = document.getElementById('newSettingsPw').value;
  if(pw.length<4){ showToast('Password minimal 4 karakter', true); return; }
  try{
    const res = await fetch('/api/settings/change_password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({new_password:pw})});
    if(res.status===200){ showToast('✅ Password Settings diganti'); document.getElementById('newSettingsPw').value=''; }
    else { showToast('❌ Gagal ganti password', true); }
  }catch(e){ showToast('Error koneksi', true); }
}
async function refreshSyncStatus(){
  try{
    const res = await fetch('/api/sync_status');
    if(res.status !== 200) return;
    const j = await res.json();
    document.getElementById('syncNodes').textContent = (j.nodes || []).join(', ') || '--';
    document.getElementById('syncLastRun').textContent = j.last_run || 'belum pernah';
    document.getElementById('syncLastStatus').textContent = j.last_status || '--';
    document.getElementById('syncNextRun').textContent = j.next_run ? j.next_run.replace('T', ' ').substring(0, 19) : '--';
    document.getElementById('syncRunning').textContent = j.running ? '⏳ sedang jalan...' : '✅ idle';

    const badge = document.getElementById('syncStatusBadge');
    if (j.running) {
      badge.className = 'badge badge-warn';
      badge.textContent = 'RUNNING';
    } else if (j.last_status === 'success') {
      badge.className = 'badge badge-on';
      badge.textContent = 'OK';
    } else if (j.last_status === 'partial') {
      badge.className = 'badge badge-warn';
      badge.textContent = 'PARTIAL';
    } else if (j.last_status === 'error') {
      badge.className = 'badge badge-off';
      badge.textContent = 'ERROR';
    } else {
      badge.className = 'badge badge-on';
      badge.textContent = 'IDLE';
    }

    // Detail per node
    let detailHtml = '';
    if (j.last_detail && Object.keys(j.last_detail).length) {
      for (const [node, det] of Object.entries(j.last_detail)) {
        if (det.total_merged !== undefined) {
          detailHtml += `<div style="margin-bottom:6px;"><strong>${node}:</strong> ${det.total_merged} baris baru</div>`;
        }
      }
    }
    document.getElementById('syncDetail').innerHTML = detailHtml || '<em>Belum ada detail. Klik "Sync Sekarang" untuk test.</em>';
  }catch(e){ console.error(e); }
}

async function triggerSyncNow(){
  const btn = document.getElementById('btnSyncNow');
  btn.disabled = true;
  btn.textContent = '⏳ Mengirim...';
  try{
    const res = await fetch('/api/sync_now', {method: 'POST'});
    const j = await res.json();
    if(res.status === 200){
      showToast('✅ Sync dimulai di background');
      setTimeout(refreshSyncStatus, 1500);
      setTimeout(refreshSyncStatus, 5000);
      setTimeout(refreshSyncStatus, 15000);
    } else if(res.status === 409){
      showToast('⏳ Sync sedang berjalan', true);
    } else {
      showToast('❌ ' + (j.message || 'Gagal trigger sync'), true);
    }
  }catch(e){ showToast('Error koneksi: ' + e.message, true); }
  btn.disabled = false;
  btn.textContent = '🔄 Sync Sekarang';
}

// [V13_16] Render kartu referensi error
function renderErrorReference(){
  const ref = {
    'SENSOR1 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 1 RUSAK', desc:'Sensor ultrasonic 1 tidak respon 3× berturut-turut.', saran:'Cek kabel & jarak objek sensor ultrasonic 1.'},
    'SENSOR2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 2 RUSAK', desc:'Sensor ultrasonic 2 tidak respon 3× berturut-turut.', saran:'Cek kabel & jarak objek sensor ultrasonic 2.'},
    'SENSOR1&2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR 1 & 2 RUSAK', desc:'Kedua sensor ultrasonic tidak respon.', saran:'Cek kabel kedua sensor & koneksi ke board.'},
    'BOTH SENSOR FAIL': {kat:'SENSOR', icon:'🔴', judul:'SENSOR MATI', desc:'Kedua sensor ultrasonic gagal baca.', saran:'Cek kabel & power sensor, restart jika perlu.'},
    'T2 SENSOR1 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2-1 RUSAK', desc:'Sensor Toren-2 (1) tidak respon.', saran:'Cek kabel & jarak objek sensor T2-1.'},
    'T2 SENSOR2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2-2 RUSAK', desc:'Sensor Toren-2 (2) tidak respon.', saran:'Cek kabel & jarak objek sensor T2-2.'},
    'T2 SENSOR1&2 ERR': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2 1 & 2 RUSAK', desc:'Kedua sensor Toren-2 tidak respon.', saran:'Cek kabel kedua sensor T2.'},
    'T2 BOTH SENSOR FAIL': {kat:'SENSOR', icon:'🔴', judul:'SENSOR T2 MATI', desc:'Kedua sensor Toren-2 gagal baca.', saran:'Cek kabel kedua sensor T2.'},
    'TR_LAB_A PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA A GAGAL TOTAL', desc:'Flow A tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa A, valve, dan flow switch A.'},
    'TR_LAB_B PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA B GAGAL TOTAL', desc:'Flow B tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_A PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER A GAGAL TOTAL', desc:'Flow A tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa A, valve, dan flow switch A.'},
    'SOFT_B PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER B GAGAL TOTAL', desc:'Flow B tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa B, valve, dan flow switch B.'},
    'SOFT_C PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER C GAGAL TOTAL', desc:'Flow C tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa C, valve, dan flow switch C.'},
    'SOFT_D PERMANENT FAIL': {kat:'POMPA', icon:'🔴', judul:'POMPA SOFTENER D GAGAL TOTAL', desc:'Flow D tidak deteksi air 20 detik, retry 3× habis.', saran:'Cek fisik pompa D, valve, dan flow switch D.'},
    'LEVEL KRITIS': {kat:'LEVEL', icon:'🟡', judul:'AIR KRITIS', desc:'Level air mendekati ambang kritis.', saran:'Cek Ground Tank & pompa transfer utama.'},
    'GL2 LOW CRITICAL': {kat:'LEVEL', icon:'🟡', judul:'TOREN-2 AIR KRITIS', desc:'Level Toren-2 di bawah 50 cm (ambang kritis).', saran:'Cek suplai ke Toren-2 & valve inlet.'},
    'EXT_LOCKOUT': {kat:'POMPA', icon:'🟡', judul:'CUTOFF AKTIF', desc:'Pompa output dikunci karena cutoff volume dari Ext Flow LT4.', saran:'Tekan tombol EXT_RESET fisik di LT4, atau via dashboard.'},
    'OVERHEAT ESP32': {kat:'PANEL', icon:'🔴', judul:'PANEL PANAS', desc:'Suhu chip ESP32 melewati ambang aman.', saran:'Cek kipas panel & ventilasi box panel.'},
    'OVERHEAT ESP32-C3': {kat:'PANEL', icon:'🔴', judul:'PANEL PANAS', desc:'Suhu chip ESP32-C3 melewati ambang aman.', saran:'Cek kipas panel & ventilasi box panel.'},
    'RTC ERROR': {kat:'SISTEM', icon:'🟡', judul:'RTC RUSAK', desc:'RTC tidak terdeteksi atau data tidak valid.', saran:'Cek kabel I2C & baterai RTC.'},
    'SD ERROR': {kat:'SISTEM', icon:'🟡', judul:'SD RUSAK', desc:'SD card tidak terdeteksi.', saran:'Cek SD card, format FAT32.'},
    'WIFI ERROR': {kat:'SISTEM', icon:'🟡', judul:'WIFI PUTUS', desc:'ESP32 tidak terhubung ke WiFi.', saran:'Cek sinyal WiFi & restart ESP32.'}
  };
  const katOrder = ['SENSOR', 'POMPA', 'LEVEL', 'PANEL', 'SISTEM'];
  const katColors = {SENSOR:'#f44', POMPA:'#f44', LEVEL:'#fa0', PANEL:'#f44', SISTEM:'#fa0'};
  let html = '';
  katOrder.forEach(kat => {
    const items = Object.entries(ref).filter(([k,v]) => v.kat === kat);
    if (!items.length) return;
    html += `<div style="margin-bottom:14px;">
      <div style="font-size:.85em;font-weight:700;color:${katColors[kat]};margin-bottom:6px;">${kat}</div>`;
    items.forEach(([k, v]) => {
      html += `
      <div style="margin-bottom:6px;padding:6px 10px;background:rgba(0,0,0,0.25);border-left:3px solid ${katColors[kat]};border-radius:6px;">
        <div style="font-size:.78em;font-weight:700;color:#fff;">${v.icon} ${v.judul}</div>
        <div style="font-size:.72em;color:#ccc;margin-top:2px;">${v.desc}</div>
        <div style="font-size:.72em;color:#0af;margin-top:2px;">→ ${v.saran}</div>
      </div>`;
    });
    html += `</div>`;
  });
  document.getElementById('errorRefContent').innerHTML = html;
}
loadSettings();
</script>
</body></html>
'''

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