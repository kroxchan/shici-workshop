"""Start the delivered browser game with Python's standard library."""
import functools
import http.server
from pathlib import Path
import webbrowser

HERE = Path(__file__).resolve().parent
WEB = HERE if (HERE / "index.html").is_file() else HERE / "dist" / "web"
if not (WEB / "index.html").is_file():
    raise SystemExit("缺少试玩文件，请先运行构建或重新解压完整试玩包。")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(WEB))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
address = f"http://127.0.0.1:{server.server_port}/"
print(f"拾瓷工坊已启动：{address}\n关闭此终端窗口或按 Ctrl+C 即可停止。")
webbrowser.open(address)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
