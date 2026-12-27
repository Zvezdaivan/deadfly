from playwright.sync_api import sync_playwright
import sys,base64
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1800,'height':1200})
    g.on('console',lambda m:print('·',m.text[:300]) if m.type in('error','warning') and 'GPU stall' not in m.text else None);g.on('pageerror',lambda e:print('ERR',e))
    g.goto('http://127.0.0.1:8200/game/work/photo/'+sys.argv[1]);g.wait_for_function("document.title.startsWith('ok')||document.title.startsWith('ERR')",timeout=580000);print(g.title()[:800])
    for i,u in enumerate(g.evaluate("[...document.querySelectorAll('canvas')].map(c=>[c.id,c.toDataURL('image/jpeg',.9)])")):open(f"{sys.argv[2]}{u[0] or i}.jpg",'wb').write(base64.b64decode(u[1].split(',')[1]))
