@echo off
cd /d "%~dp0server"
call npm install || goto :err
call npx prisma migrate dev --name init || goto :err
call npm run seed || goto :err
cd /d "%~dp0client"
call npm install || goto :err
echo.
echo SETUP COMPLETE. Now double-click start.bat
pause
exit /b 0
:err
echo.
echo SETUP FAILED - copy the error above and send it to Claude.
pause
