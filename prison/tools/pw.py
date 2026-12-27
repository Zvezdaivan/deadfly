from playwright.sync_api import sync_playwright
import contextlib,os
N='/home/claude/game/node_modules/three/'
@contextlib.contextmanager
def page(w=1280,h=720,**k):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        c=b.new_context(viewport={'width':w,'height':h},**k);g=c.new_page()
        g.on('console',lambda m:print('·',m.type,m.text[:600]) if m.type in('error','warning') and 'GPU stall' not in m.text else None);g.on('pageerror',lambda e:print('ERR',e))
        def r(route):
            u=route.request.url
            if 'three@0.180.0/' in u:route.fulfill(path=N+u.split('three@0.180.0/')[1],content_type='text/javascript')
            elif '127.0.0.1' in u or u.startswith(('data:','blob:')):route.continue_()
            else:route.abort()
        g.route('**/*',r);yield g;b.close()
