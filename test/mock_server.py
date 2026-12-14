#!/usr/bin/env python3
"""Servidor local de pruebas: sirve web/ y /api/data desde el fixture."""
import http.server, json, os, socketserver
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, 'web')
FIX = os.path.join(ROOT, 'test', 'fixtures', 'api_data.json')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=WEB, **kw)
    def log_message(self, fmt, *args):
        pass
    def do_GET(self):
        if self.path.split('?')[0] == '/api/data':
            body = open(FIX, 'rb').read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == '/':
            self.path = '/index.html'
        return super().do_GET()
    def guess_type(self, path):
        if path.endswith('.js'): return 'text/javascript'
        if path.endswith('.webmanifest'): return 'application/manifest+json'
        return super().guess_type(path)
class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8766'))
    print('mock en http://127.0.0.1:%d' % port, flush=True)
    S(('127.0.0.1', port), H).serve_forever()
