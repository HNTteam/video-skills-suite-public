@echo off
rem Lenh dau vao 1 buoc (chay nhieu lan duoc): chua cai thi cai, da cai thi cap nhat, roi kiem tra.
rem   setup.cmd [--with-content] [cac co cua install.mjs]
rem Tu cai Node LTS neu thieu (winget). Khong doi Execution Policy cua may: chi bo qua cho dung lan chay nay.
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" --setup %*
set ERR=%ERRORLEVEL%
if "%~1"=="" pause
exit /b %ERR%
