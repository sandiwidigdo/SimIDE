@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul 2>nul
title SimIDE - Microcontroller Studio

set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"

echo ============================================================================
echo   SimIDE - Microcontroller Studio v3.0
echo   Starting Localhost Server (http://localhost:5055) ^& Native Desktop Window
echo ============================================================================

if exist "%APP_DIR%vendor_packages\webview.py" del /f /q "%APP_DIR%vendor_packages\webview.py" >nul 2>nul
if exist "%APP_DIR%vendor_packages\fallback_shims\webview.py" del /f /q "%APP_DIR%vendor_packages\fallback_shims\webview.py" >nul 2>nul

REM Quote PYTHONPATH strictly so folders containing '&' (like 'Microcontroller & IoT Simulation') never break cmd.exe!
set "PYTHONPATH=%APP_DIR%;%APP_DIR%vendor_packages;%PYTHONPATH%"
REM P140: no __pycache__ in the synced Drive folder (cross-OS sync conflicts).
set "PYTHONDONTWRITEBYTECODE=1"

REM ----------------------------------------------------------------------------
REM 1. Locate a REAL Python 3 interpreter (Bypassing WindowsApps Microsoft Store stub!)
REM ----------------------------------------------------------------------------
set "PY_EXE="
set "PY_ARGS="
set "SIMIDE_PY_INSTALL_TRIED="

:find_python
REM Permintaan 60: a usable interpreter = real Python >= 3.8 that is NOT a Windows-on-ARM build (win-arm64): the
REM desktop window (pywebview) needs pythonnet / .NET Framework, which does not load in ARM64 Python. x64 Python runs
REM on ARM64 Windows through the built-in x64 emulation and works.
set "PY_OK_CODE=import sys,sysconfig; sys.exit(0 if sys.version_info >= (3, 8) and sysconfig.get_platform() not in ('win-arm64',) else 1)"

py -3 -c "%PY_OK_CODE%" >nul 2>nul
if !ERRORLEVEL! EQU 0 (
    set "PY_EXE=py"
    set "PY_ARGS=-3"
    goto :found_python
)
py -3.12 -c "%PY_OK_CODE%" >nul 2>nul
if !ERRORLEVEL! EQU 0 (
    set "PY_EXE=py"
    set "PY_ARGS=-3.12"
    goto :found_python
)
python -c "%PY_OK_CODE%" >nul 2>nul
if !ERRORLEVEL! EQU 0 (
    set "PY_EXE=python"
    goto :found_python
)

REM Search standard Windows Python installation directories (x64 folders; *-arm64 folders are rejected by the check)
for %%D in (
    "%LocalAppData%\Programs\Python\Python313"
    "%LocalAppData%\Programs\Python\Python312"
    "%LocalAppData%\Programs\Python\Python311"
    "%LocalAppData%\Programs\Python\Python310"
    "%LocalAppData%\Programs\Python\Python39"
    "%ProgramFiles%\Python313"
    "%ProgramFiles%\Python312"
    "%ProgramFiles%\Python311"
    "%ProgramFiles%\Python310"
    "C:\Python313"
    "C:\Python312"
    "C:\Python311"
    "C:\Python310"
    "%UserProfile%\anaconda3"
    "%UserProfile%\miniconda3"
    "C:\ProgramData\anaconda3"
    "C:\ProgramData\miniconda3"
) do (
    if exist "%%~D\python.exe" (
        "%%~D\python.exe" -c "%PY_OK_CODE%" >nul 2>nul
        if !ERRORLEVEL! EQU 0 (
            set "PY_EXE=%%~D\python.exe"
            goto :found_python
        )
    )
)
for /d %%P in ("%LocalAppData%\Programs\Python\Python3*") do (
    if exist "%%~fP\python.exe" (
        "%%~fP\python.exe" -c "%PY_OK_CODE%" >nul 2>nul
        if !ERRORLEVEL! EQU 0 (
            set "PY_EXE=%%~fP\python.exe"
            goto :found_python
        )
    )
)

REM ----------------------------------------------------------------------------
REM 1b. Permintaan 60: install Python 3.12 (x64) automatically - once, per user, no admin rights - then look again.
REM     winget first (built into Windows 10/11), otherwise the official python.org installer.
REM     simide_desktop.py then installs the Python packages (pywebview, flask, pyserial, ...) by itself.
REM ----------------------------------------------------------------------------
if not defined SIMIDE_PY_INSTALL_TRIED (
    set "SIMIDE_PY_INSTALL_TRIED=1"
    echo [Setup] Python 3 untuk SimIDE belum terpasang. Memasang Python 3.12 otomatis ^(sekali saja, tanpa hak admin^)...
    REM winget cannot add the x64 build next to an ARM64 Python 3.12 it already knows; ARM64 PCs go straight to python.org
    if /i not "%PROCESSOR_ARCHITECTURE%"=="ARM64" (
        where winget >nul 2>nul
        if !ERRORLEVEL! EQU 0 (
            winget install -e --id Python.Python.3.12 --source winget --architecture x64 --scope user --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
        )
    )
    call :refresh_user_path
    if not exist "%LocalAppData%\Programs\Python\Python312\python.exe" (
        echo [Setup] Mengunduh installer resmi python.org...
        set "PY_SETUP=%TEMP%\simide-python-3.12.10-amd64.exe"
        set "PY_URL=https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe"
        curl.exe -fL --retry 4 --retry-delay 3 -o "!PY_SETUP!" "!PY_URL!" >nul 2>nul
        if not exist "!PY_SETUP!" powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol='Tls12'; for ($i=0; $i -lt 3; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri $env:PY_URL -OutFile $env:PY_SETUP; break } catch { Start-Sleep -Seconds 3 } }"
        if exist "!PY_SETUP!" (
            "!PY_SETUP!" /quiet InstallAllUsers=0 PrependPath=1 Include_launcher=1 Include_test=0 Include_doc=0
            del /f /q "!PY_SETUP!" >nul 2>nul
        )
        call :refresh_user_path
    )
    goto :find_python
)

REM ----------------------------------------------------------------------------
REM 2. Fallback when Python could NOT be installed on this Windows PC:
REM    Uses built-in PowerShell to create a branded Windows Shortcut (.lnk) with
REM    assets\simide_icon.ico and applies Win32 WM_SETICON + SetClassLongPtr so
REM    SimIDE opens as a Native Desktop Window with the SimIDE Taskbar Icon!
REM ----------------------------------------------------------------------------
echo [Info] Python 3 tidak dapat dipasang otomatis ^(periksa koneksi internet^). SimIDE dibuka dalam mode terbatas.
echo [Info] Membuka SimIDE - Microcontroller Studio (Native Desktop Mode + Taskbar Icon)...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$appDir = $env:APP_DIR; " ^
  "$htmlPath = Join-Path $appDir 'simide_studio_modular.html'; " ^
  "$icoPath = Join-Path $appDir 'assets\simide_icon.ico'; " ^
  "$fileUri = ([System.Uri]$htmlPath).AbsoluteUri; " ^
  "$profileDir = Join-Path $env:USERPROFILE '.simide_win_app_profile'; " ^
  "New-Item -ItemType Directory -Force -Path $profileDir | Out-Null; " ^
  "$edgeCandidates = @( " ^
  "  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'), " ^
  "  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'), " ^
  "  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe') " ^
  "); " ^
  "$browserExe = $edgeCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; " ^
  "if ($browserExe) { " ^
  "  $lnkPath = Join-Path $profileDir 'SimIDE - Microcontroller Studio.lnk'; " ^
  "  $wsh = New-Object -ComObject WScript.Shell; " ^
  "  $sc = $wsh.CreateShortcut($lnkPath); " ^
  "  $sc.TargetPath = $browserExe; " ^
  "  $sc.Arguments = \"--app=`\"$fileUri`\" --user-data-dir=`\"$profileDir`\" --window-size=1480,920 --no-first-run --no-default-browser-check\"; " ^
  "  $sc.WorkingDirectory = $appDir; " ^
  "  if (Test-Path $icoPath) { $sc.IconLocation = \"$icoPath,0\" }; " ^
  "  $sc.Save(); " ^
  "  Start-Process -FilePath $lnkPath; " ^
  "  if (Test-Path $icoPath) { " ^
  "    $code = '[DllImport(\"user32.dll\")] public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, IntPtr wParam, IntPtr lParam); [DllImport(\"user32.dll\", CharSet=CharSet.Auto)] public static extern IntPtr LoadImage(IntPtr hInst, string lpsz, int uType, int cx, int cy, int uFlags); [DllImport(\"user32.dll\", EntryPoint=\"SetClassLongPtrW\")] public static extern IntPtr SetClassLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);'; " ^
  "    $winApi = Add-Type -MemberDefinition $code -Name 'Win32IconSetter' -Namespace 'SimIDE' -PassThru; " ^
  "    $hIconBig = $winApi::LoadImage([IntPtr]::Zero, $icoPath, 1, 256, 256, 0x0010); " ^
  "    $hIconSm  = $winApi::LoadImage([IntPtr]::Zero, $icoPath, 1, 32, 32, 0x0010); " ^
  "    for ($i=0; $i -lt 25; $i++) { " ^
  "      Start-Sleep -Milliseconds 250; " ^
  "      $procs = Get-Process | Where-Object { $_.MainWindowTitle -like '*SimIDE*' }; " ^
  "      foreach ($p in $procs) { " ^
  "        if ($p.MainWindowHandle -ne [IntPtr]::Zero) { " ^
  "          [void]$winApi::SendMessage($p.MainWindowHandle, 0x0080, [IntPtr]1, $hIconBig); " ^
  "          [void]$winApi::SendMessage($p.MainWindowHandle, 0x0080, [IntPtr]0, $hIconSm); " ^
  "          try { [void]$winApi::SetClassLongPtr64($p.MainWindowHandle, -14, $hIconBig); [void]$winApi::SetClassLongPtr64($p.MainWindowHandle, -34, $hIconSm); } catch {} " ^
  "        } " ^
  "      } " ^
  "    } " ^
  "  } " ^
  "} else { Start-Process $htmlPath }"
goto :eof

:found_python
echo [OK] Using Python interpreter: "!PY_EXE!" !PY_ARGS!
"!PY_EXE!" !PY_ARGS! "%APP_DIR%simide_desktop.py" %*
goto :eof

REM Re-read the user's PATH from the registry after an installer changed it (this cmd.exe keeps the old copy).
:refresh_user_path
for /f "tokens=2,*" %%A in ('reg query "HKCU\Environment" /v Path 2^>nul ^| findstr /i "Path"') do set "SIMIDE_USER_PATH=%%B"
if defined SIMIDE_USER_PATH set "PATH=%SIMIDE_USER_PATH%;%PATH%"
set "PATH=%LocalAppData%\Programs\Python\Launcher;%PATH%"
exit /b 0
