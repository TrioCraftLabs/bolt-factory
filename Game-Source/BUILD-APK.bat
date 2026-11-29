@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "JAVA_HOME=D:\GameStudio\JDK21"
set "ANDROID_HOME=D:\GameStudio\AndroidSDK"
set "GRADLE_USER_HOME=D:\GameStudio\Gradle"
set "APK_DEST_DIR=D:\GameStudio\APK"
set "Path=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%Path%"

echo ==================================================
echo  Bolt Factory - Build Local Debug APK
echo ==================================================

where node >nul 2>&1 || (echo [ERROR] Node.js not found in PATH.& goto :fail)
where npm >nul 2>&1 || (echo [ERROR] npm not found in PATH.& goto :fail)
if not exist "%JAVA_HOME%\bin\java.exe" (echo [ERROR] Java 21 not found at "%JAVA_HOME%".& goto :fail)
if not exist "%ANDROID_HOME%\platforms" (echo [ERROR] Android SDK not found at "%ANDROID_HOME%".& goto :fail)
if not exist "node_modules" (echo [ERROR] node_modules missing. Run SETUP.bat first.& goto :fail)
if not exist "android\gradlew.bat" (echo [ERROR] android\ missing. Run SETUP.bat first.& goto :fail)

for /f "usebackq delims=" %%V in (`node -e "console.log(JSON.parse(require('fs').readFileSync('package.json','utf8')).version)"`) do set "APP_VERSION=%%V"
if "%APP_VERSION%"=="" (echo [ERROR] Could not read version from package.json.& goto :fail)

echo [1/3] Running automated tests...
call npm test
if errorlevel 1 goto :fail

echo [2/3] Building and syncing web + compiling debug APK...
call npm run android:apk
if errorlevel 1 goto :fail

set "APK_SRC=android\app\build\outputs\apk\debug\app-debug.apk"
if not exist "%APK_SRC%" (echo [ERROR] Expected APK not found at "%APK_SRC%".& goto :fail)

if not exist "%APK_DEST_DIR%" mkdir "%APK_DEST_DIR%"
set "APK_DEST=%APK_DEST_DIR%\BoltFactory-v%APP_VERSION%-debug.apk"
echo [3/3] Copying APK to "%APK_DEST%" and "APK\"...
copy /y "%APK_SRC%" "%APK_DEST%" >nul
if errorlevel 1 goto :fail

if not exist "APK" mkdir "APK"
set "APK_LOCAL=APK\BoltFactory-v%APP_VERSION%-debug.apk"
copy /y "%APK_SRC%" "%APK_LOCAL%" >nul
if errorlevel 1 goto :fail

if not exist "..\APK" mkdir "..\APK"
copy /y "%APK_SRC%" "..\APK\BoltFactory-v%APP_VERSION%-debug.apk" >nul

for %%F in ("%APK_DEST%") do echo. & echo [SUCCESS] Central APK ready: %%~fF (%%~zF bytes)
for %%F in ("%APK_LOCAL%") do echo [SUCCESS] Game Folder APK:   %%~fF (%%~zF bytes)
pause
exit /b 0

:fail
echo.
echo [FAILED] APK build failed. Review the error above.
pause
exit /b 1
