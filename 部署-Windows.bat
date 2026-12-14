@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto missing_node
where npm >nul 2>nul
if errorlevel 1 goto missing_npm

call npm run deploy
if errorlevel 1 goto failed

echo.
echo Deployment completed. Run the Windows start script to launch the app.
goto finish

:missing_node
echo Node.js is missing. Install Node.js 22.13+ or 24+, then run this script again.
goto failed

:missing_npm
echo npm is missing. Reinstall Node.js with npm included, then run this script again.
goto failed

:failed
echo.
echo Deployment failed. Review the error messages above.

:finish
echo.
pause
endlocal
