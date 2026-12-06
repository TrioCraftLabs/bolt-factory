@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "JAVA_HOME=D:\GameStudio\JDK21"
set "ANDROID_HOME=D:\GameStudio\AndroidSDK"
set "GRADLE_USER_HOME=D:\GameStudio\Gradle"
set "AAB_DEST_DIR=D:\GameStudio\AAB"
set "Path=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%Path%"

echo ==================================================
echo  Bolt Factory - Build Signed Release AAB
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

echo [2/3] Building signed release AAB...
call npm run android:aab
if errorlevel 1 goto :fail

set "AAB_SRC=android\app\build\outputs\bundle\release\app-release.aab"
if not exist "%AAB_SRC%" (echo [ERROR] Expected signed AAB not found at "%AAB_SRC%".& goto :fail)

if not exist "%AAB_DEST_DIR%" mkdir "%AAB_DEST_DIR%"
set "AAB_DEST=%AAB_DEST_DIR%\BoltFactory-v%APP_VERSION%-release.aab"
echo [3/3] Copying signed AAB to "%AAB_DEST%"...
copy /y "%AAB_SRC%" "%AAB_DEST%" >nul
if errorlevel 1 goto :fail

for %%F in ("%AAB_DEST%") do echo. & echo [SUCCESS] Signed AAB ready: %%~fF (%%~zF bytes)
pause
exit /b 0

:fail
echo.
echo [FAILED] Signed AAB build was not completed.
pause
exit /b 1
