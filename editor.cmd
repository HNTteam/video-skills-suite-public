@echo off
rem Xưởng Dựng — trình dựng timeline cục bộ (bấm đúp để mở). Đóng cửa sổ này để tắt.
cd /d "%~dp0"
node apps\editor\launch.mjs %*
if errorlevel 1 pause
