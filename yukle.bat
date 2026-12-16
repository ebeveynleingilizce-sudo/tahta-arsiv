@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==========================================
echo   Ingilizce AIHL - GitHub Yukleyici
echo ==========================================
echo.

git pull --rebase -X theirs --autostash
if %errorlevel% neq 0 (
    echo [HATA] GitHub'dan guncelleme alinamadi!
    pause
    exit /b 1
)

where python >nul 2>nul
if %errorlevel%==0 (
    python scripts\generate_index.py
) else (
    if exist "C:\Python314\python.exe" (
        "C:\Python314\python.exe" scripts\generate_index.py
    )
)

git add .
git diff --cached --quiet
if %errorlevel%==0 (
    echo Yeni veya degisen dosya bulunamadi.
    pause
    exit /b 0
)

for /f "tokens=1-3 delims=." %%a in ("%date%") do set TARIH=%%a.%%b.%%c
git commit -m "Materyal guncellemesi (%TARIH%)"
git pull --rebase -X theirs
if %errorlevel% neq 0 (
    echo [HATA] GitHub ile senkronizasyon basarisiz!
    pause
    exit /b 1
)
git push

if %errorlevel% neq 0 (
    echo [HATA] GitHub'a gonderilemedi!
    pause
    exit /b 1
)

echo.
echo [BASARILI] Dosyalar GitHub'a yuklendi!
echo 15-30 saniye icinde akilli tahtada "Yenile" butonuna basabilirsiniz.
pause
