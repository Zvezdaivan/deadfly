import http.server,os,sys,socketserver
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory='/home/claude/game/site',**k)
    def do_POST(s):
        n=int(s.headers['content-length']);open('/home/claude/game/work/scene.bin','wb').write(s.rfile.read(n));s.send_response(200);s.end_headers()
    def end_headers(s):s.send_header('Cache-Control','no-store');super().end_headers()
    def log_message(s,*a):pass
socketserver.ThreadingTCPServer.allow_reuse_address=True
socketserver.ThreadingTCPServer(('127.0.0.1',8123),H).serve_forever()
