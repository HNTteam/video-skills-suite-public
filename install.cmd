@echo off
rem Bo cai 1 lenh cho video-skills-suite (Windows) - nhap dup chuot hoac goi tu bat ky thu muc nao:
rem   D:\path\video-skills-suite\install.cmd [--workspace D:\Du-an] [--yes] [--skip-system] [--offline]
rem Tu cai Node LTS neu thieu, roi chay install.mjs (ffmpeg, Python, pip, skill, AGENTS.md, npm, doctor).
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
set ERR=%ERRORLEVEL%
if "%~1"=="" pause
exit /b %ERR%
