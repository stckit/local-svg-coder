@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto missing_node
where npm >nul 2>nul
if errorlevel 1 goto missing_npm

if not exist "node_modules" goto prepare
if not exist "frontend\dist\index.html" goto prepare
goto start_app

:prepare
echo First launch requires dependency installation and a production build.
call npm run deploy
if errorlevel 1 goto failed

:start_app
echo Starting Local SVG Coder. The server prints its actual local URL below.
call npm start
if errorlevel 1 goto failed
goto finish

:missing_node
echo Node.js is missing. Install Node.js 22.13+ or 24+, then run this script again.
goto failed

:missing_npm
echo npm is missing. Reinstall Node.js with npm included, then run this script again.
goto failed

:failed
echo.
echo Startup failed or the service exited. Review the error messages above.

:finish
echo.
pause
endlocal
