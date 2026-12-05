# Ground Tank example

Sample firmware and Python dashboard that used to be embedded in
`src/02_boards_and_subassembly_presets.js`. SimIDE no longer ships them as built-in
defaults. They are plain files you can open on purpose.

## Contents

| File | Former slot / board |
|---|---|
| `firmware/mega_1_Groundtank_v22_8.ino` | `mega1_ino` / `simide-arduino-mega` |
| `firmware/Esp32_C3_Groundtank_V12.ino` | `esp32c3_ino` / `board-esp32-c3-devkitm-1` |
| `firmware/Mega_2_Toren_Lantai5_v26.ino` | `mega2_ino` / `simide-arduino-mega` |
| `firmware/Esp32_Devkit_V1_Toren_Lantai_5_V_5.ino` | `esp32dk_ino` / `simide-esp32-devkit-v1` |
| `dashboard/Dashboard_example.py` | former `window.REAL_DASHBOARD_V13_36_PY` (an older snapshot, its header says V13_25) |
| `dashboard/dashboard_config.example.json` | former `window.REAL_DASHBOARD_CONFIG_JSON` |

## Secrets were replaced with placeholders

- Telegram bot tokens: `<TELEGRAM_BOT_TOKEN>`
- Telegram chat IDs: `<TELEGRAM_CHAT_ID>`
- WiFi SSID and password, Flask `secret_key`, default login and settings passwords, settings password hash: `<SET_ME>`
  (inside HTML templates it is written as `&lt;SET_ME&gt;` so it stays visible)

Fill these in before you run the code on real hardware or a real server.

## Where the real project lives

The working project is under `projects/`. The bridge (`simide_bridge.py`) loads it at runtime.
This folder is only a reference copy and can be out of date.

## Loading from the UI

```js
window.simideLoadExampleAsset("groundtank/firmware/Esp32_C3_Groundtank_V12.ino").then(code => { /* ... */ });
```

Nothing loads these files automatically.
