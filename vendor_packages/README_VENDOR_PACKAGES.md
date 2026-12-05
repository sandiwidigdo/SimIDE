# SimIDE Studio v3.0 — Local Python Library Bundle (`vendor_packages/`)

Folder ini menyimpan seluruh library Python yang diperlukan oleh **SimIDE Desktop Launcher (`simide_desktop.py`)**, **Local HIL Bridge (`simide_bridge.py`)**, dan **Python SCADA Dashboard (`Dashboard_V13_36.py`)** agar aplikasi dapat berjalan mandiri tanpa repot menginstal manual.

## Daftar Paket yang Sudah Dibundel di Dalam `vendor_packages/`
1. **`requests`**, **`urllib3`**, **`idna`**, **`certifi`**, **`charset_normalizer`** — Klien HTTP untuk telemetri `/api/data` dan sinkronisasi HIL.
2. **`jinja2`**, **`click`**, **`itsdangerous`** — Engine template & utilitas CLI untuk server Flask SCADA Dashboard.
3. **`fallback_shims/` (`flask`, `werkzeug`, `serial`)** — Modul kompatibilitas *offline* murni Python sehingga meskipun PC belum memiliki internet untuk mengunduh *wheel* biner, `simide_desktop.py` dan server SCADA tetap langsung berjalan 100% tanpa error `ModuleNotFoundError`.
4. **`wheels/`** — Folder penyimpanan file instalasi `.whl`. Saat pertama kali `simide_desktop.py` dijalankan di komputer yang memiliki koneksi internet, peluncur otomatis mengunduh file `.whl` untuk `pywebview`, `flask`, `werkzeug`, `requests`, dan `pyserial` ke dalam `vendor_packages/wheels/` sehingga untuk pemakaian berikutnya (atau saat dipindahkan ke PC lain yang 100% offline), instalasi cukup diambil dari folder `wheels/` ini.
