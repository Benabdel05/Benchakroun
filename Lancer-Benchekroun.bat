@echo off
title Plateforme Benchekroun - Dentiste
echo Demarrage de la plateforme Benchekroun...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-Server.ps1"
pause
