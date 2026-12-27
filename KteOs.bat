@echo off
setlocal EnableExtensions
chcp 65001 >nul
title KteOs 12
cd /d "%~dp0"

rem ==========================================================================
rem  KteOs 12 — запуск как отдельного приложения (запасной вариант без EXE).
rem  Если рядом есть KteOs.exe, он сам запустит сервер и откроет окно.
rem  Принудительно использовать только BAT:  KteOs.bat --bat-only
rem ==========================================================================
if /i not "%~1"=="--bat-only" if exist "%~dp0KteOs.exe" (
    start "" "%~dp0KteOs.exe" %*
    exit /b 0
)

set "APPURL=http://127.0.0.1:8765/"
if not exist "%~dp0KteOsServer.exe" (
    echo [Ошибка] Не найден KteOsServer.exe в папке:
    echo   %~dp0
    echo.
    pause
    exit /b 1
)

rem Проверяем, запущен ли уже локальный сервер KteOs.
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest 'http://127.0.0.1:8765/api/status' -UseBasicParsing -TimeoutSec 1; if ($r.Content -like '*proxyOrigin*') { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 goto server_ready

echo Запуск локального сервера KteOs...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~dp0KteOsServer.exe' -ArgumentList '--root','%~dp0.','--port','8765','--proxy-port','8766' -WorkingDirectory '%~dp0' -WindowStyle Hidden" >nul 2>&1
if errorlevel 1 start "" /min "%~dp0KteOsServer.exe" --root "%~dp0." --port 8765 --proxy-port 8766

rem Ждём готовности сервера (до 12 секунд).
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 60;$i++){ try { $r=Invoke-WebRequest 'http://127.0.0.1:8765/api/status' -UseBasicParsing -TimeoutSec 1; if($r.Content -like '*proxyOrigin*'){ $ok=$true; break } } catch {}; Start-Sleep -Milliseconds 200 }; if($ok){ exit 0 } else { exit 1 }" >nul 2>&1
if errorlevel 1 goto server_fail

:server_ready
rem Ищем Chrome или Edge, чтобы открыть KteOs в отдельном окне приложения.
set "BROWSER="
if not defined BROWSER if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%LocalAppData%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%LocalAppData%\Microsoft\Edge\Application\msedge.exe"

if not defined BROWSER goto open_default
start "" "%BROWSER%" --app=%APPURL% --user-data-dir="%LocalAppData%\KteOs\WebApp" --window-size=1440,900 --no-first-run --no-default-browser-check --disable-background-mode
exit /b 0

:open_default
start "" "%APPURL%"
exit /b 0

:server_fail
echo [Ошибка] Не удалось запустить локальный сервер KteOs на порту 8765.
echo Проверьте, не занят ли порт, и посмотрите журнал:
echo   %LocalAppData%\KteOs\server.log
echo.
pause
exit /b 1
