@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "JAVA_HOME=D:\GameStudio\JDK21"
set "ANDROID_HOME=D:\GameStudio\AndroidSDK"
set "GRADLE_USER_HOME=D:\GameStudio\Gradle"
set "Path=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%Path%"

echo ==================================================
echo  Bolt Factory - Open Android Project in Android Studio
echo ==================================================

where node >nul 2>&1 || (echo [ERROR] Node.js not found in PATH.& goto :fail)
where npm >nul 2>&1 || (echo [ERROR] npm not found in PATH.& goto :fail)
if not exist "node_modules" (echo [ERROR] node_modules missing. Run SETUP.bat first.& goto :fail)
if not exist "android\app\src\main\AndroidManifest.xml" (echo [ERROR] android\ missing. Run SETUP.bat first.& goto :fail)

call npm run android:open
if errorlevel 1 goto :fail

echo.
echo [SUCCESS] Android Studio launch command completed.
pause
exit /b 0

:fail
echo.
echo [FAILED] Could not open Android Studio. Review the error above.
pause
exit /b 1
