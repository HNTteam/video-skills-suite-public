@echo off
rem Cap nhat 2 bo skill tu GitHub, gom ca phan tu hoc (nhap dup chuot)
node "%~dp0scripts\update-from-github.mjs" %* & pause & exit /b
