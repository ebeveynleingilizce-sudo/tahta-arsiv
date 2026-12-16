@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo   Ingilizce AIHL - Indirilenleri Tara ve Yukle
echo ==================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
    python scripts\sync_downloads.py
) else (
    if exist "C:\Python314\python.exe" (
        "C:\Python314\python.exe" scripts\sync_downloads.py
    ) else (
        echo [HATA] Python bulunamadi!
        pause
        exit /b 1
    )
)

echo.
pause
