@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo 没有找到 Python。请先安装 Python 3，或把整个文件夹部署到 HTTPS 网站后再用手机打开。
  pause
  exit /b 1
)
echo 正在启动本地服务器并打开电脑浏览器...
echo 浏览器打开后会自动请求摄像头，点「允许」即可直接用手势（无需再点「手势互动」）。
echo 手机使用摄像头需要 HTTPS 网站，详见 README.md。
python serve-mobile.py --open
pause
