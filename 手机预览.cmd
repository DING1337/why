@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo 没有找到 Python。请先安装 Python 3，或把整个文件夹部署到静态托管后再用手机打开。
  pause
  exit /b 1
)
python serve-mobile.py --open
pause
