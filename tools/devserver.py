"""Servidor de teste da interface no navegador do PC.

Serve app/src/main/assets/www em http://127.0.0.1:8770/app/ e repassa /api/* para o painel
(por padrao a copia de teste em 127.0.0.1:8099, via tunel SSH).
Uso: python tools/devserver.py [http://127.0.0.1:8099]
"""
import http.client
import http.server
import os
import sys
import urllib.parse

WWW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "src", "main", "assets", "www")
UP = urllib.parse.urlparse(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099")
TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}


class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        self.handle_any()

    def do_POST(self):
        self.handle_any()

    def handle_any(self):
        path = urllib.parse.urlparse(self.path).path
        if path.startswith("/api/"):
            return self.proxy()
        rel = path[len("/app/"):] if path.startswith("/app/") else path.lstrip("/")
        rel = rel or "index.html"
        if rel.endswith("/"):
            rel += "index.html"
        full = os.path.normpath(os.path.join(WWW, rel))
        if not full.startswith(os.path.normpath(WWW)) or not os.path.isfile(full):
            self.send_error(404)
            return
        data = open(full, "rb").read()
        self.send_response(200)
        self.send_header("Content-Type", TYPES.get(os.path.splitext(full)[1], "application/octet-stream"))
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def proxy(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        hdr = {k: v for k, v in self.headers.items() if k.lower() not in ("host", "origin", "referer", "connection", "content-length")}
        hdr["Host"] = UP.netloc
        if body is not None:
            hdr["Content-Length"] = str(len(body))
        c = http.client.HTTPConnection(UP.hostname, UP.port or 80, timeout=60)
        c.request(self.command, self.path, body=body, headers=hdr)
        r = c.getresponse()
        self.send_response(r.status)
        stream = (r.getheader("Content-Type") or "").startswith("text/event-stream")
        for k, v in r.getheaders():
            if k.lower() in ("transfer-encoding", "connection", "content-length"):
                continue
            if k.lower() == "set-cookie":
                v = v.replace("; Secure", "")
            self.send_header(k, v)
        if stream:
            self.send_header("Connection", "close")
            self.end_headers()
            try:
                while True:
                    line = r.readline()
                    if not line:
                        break
                    self.wfile.write(line)
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass
            self.close_connection = True
            return
        data = r.read()
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    print("Abra http://127.0.0.1:8770/app/  (painel: %s)" % UP.geturl())
    http.server.ThreadingHTTPServer(("127.0.0.1", 8770), H).serve_forever()
