@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 LTS from https://nodejs.org and restart this file & pause & exit /b 1)
node server.mjs --open
pause
