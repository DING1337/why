#!/usr/bin/env python3
"""在同一个 Wi-Fi 下，用手机浏览器打开这个跨年烟花页面。

用法：
    python serve-mobile.py
    python serve-mobile.py --open   # 同时在电脑默认浏览器里打开
"""
from __future__ import annotations

import http.server
import os
import socket
import sys
import threading
import webbrowser
from functools import partial

ROOT = os.path.dirname(os.path.abspath(__file__))
HOST = "0.0.0.0"
PREFERRED_PORTS = (8787, 8788, 8789, 8090, 8765, 9000)


def lan_ip() -> str:
    """Ask the OS which local address would be used for an outside route."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))  # UDP connect sends no packet
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def pick_port() -> int:
    for port in PREFERRED_PORTS:
        probe = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            probe.bind((HOST, port))
            return port
        except OSError:
            pass
        finally:
            probe.close()
    probe = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    probe.bind((HOST, 0))
    port = probe.getsockname()[1]
    probe.close()
    return port


def main() -> None:
    port = pick_port()
    handler = partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    server = http.server.ThreadingHTTPServer((HOST, port), handler)
    local_url = f"http://127.0.0.1:{port}/"
    phone_url = f"http://{lan_ip()}:{port}/"

    print("=" * 64)
    print("  跨年烟花 · 手机同 Wi-Fi 预览服务已启动")
    print("=" * 64)
    print(f"  手机浏览器打开：  {phone_url}")
    print(f"  电脑浏览器打开：  {local_url}")
    print()
    print("  提示：手机需与电脑连接同一个 Wi-Fi；保持本窗口开启。")
    print("  如果手机无法打开：检查是否开了访客网络 / AP 隔离，")
    print("  并在 Windows 防火墙弹窗中允许 Python 的“专用网络”访问。")
    print("  手机使用摄像头需要 HTTPS 网站；普通 Wi-Fi http 地址仅支持触屏。")
    print("  电脑访问 localhost 地址可直接用摄像头手势互动。")
    print("  按 Ctrl+C 可停止服务。")
    print("=" * 64, flush=True)

    if "--open" in sys.argv:
        threading.Timer(0.4, lambda: webbrowser.open(local_url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
