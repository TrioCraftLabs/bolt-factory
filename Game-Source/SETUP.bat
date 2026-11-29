@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "JAVA_HOME=D:\GameStudio\JDK21"
set "ANDROID_HOME=D:\GameStudio\AndroidSDK"
set "GRADLE_USER_HOME=D:\GameStudio\Gradle"
set "Path=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%Path%"

echo ==================================================
echo  Bolt Factory - Local Windows Setup
echo ==================================================

where node >nul 2>&1 || (echo [ERROR] Node.js not found in PATH.& goto :fail)
where npm >nul 2>&1 || (echo [ERROR] npm not found in PATH.& goto :fail)
if not exist "%JAVA_HOME%\bin\java.exe" (echo [ERROR] Java 21 not found at "%JAVA_HOME%".& goto :fail)
if not exist "%ANDROID_HOME%\platforms" (echo [ERROR] Android SDK not found at "%ANDROID_HOME%".& goto :fail)
if not exist "%GRADLE_USER_HOME%\Distributions\gradle-8.14.3-bin.zip" (
    echo [ERROR] Local Gradle 8.14.3 ZIP not found at "%GRADLE_USER_HOME%\Distributions\gradle-8.14.3-bin.zip".
    goto :fail
)

if not exist "node_modules" (
    echo [1/3] Installing npm dependencies...
    call npm install
    if errorlevel 1 goto :fail
) else (
    echo [1/3] node_modules already present; skipping npm install.
)

echo [2/3] Running automated tests...
call npm test
if errorlevel 1 goto :fail

echo [3/3] Initializing Android project and syncing assets...
call npm run android:init
if errorlevel 1 goto :fail

echo.
echo [SUCCESS] Bolt Factory local Android setup completed.
pause
exit /b 0

:fail
echo.
echo [FAILED] Setup did not complete. Review the error above.
pause
exit /b 1
