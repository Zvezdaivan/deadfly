import subprocess,sys,numpy as np,cv2,json,base64,time
from pw import page
ALT=len(sys.argv)>3
with page(400,300) as g:
    g.goto('http://127.0.0.1:8123/bake.html'+('?alt' if ALT else ''));g.wait_for_function('window.done',timeout=120000);print(g.evaluate('window.done'));slots=g.evaluate('window.slots');nP=g.evaluate('window.nPlane')
t=time.time();open('meta.json','w').write(json.dumps([slots,nP]))
print(subprocess.run(['./bake','scene.bin','out.bin',sys.argv[1],sys.argv[2]],capture_output=True,text=True).stdout,time.time()-t)
O=np.fromfile('out.bin',np.float32).reshape(-1,3,3);S=30.0
P=O[:nP];V=O[nP:];o=0;at=np.zeros((3,1024,1024,3),np.float32)
raw=[]
for sx,sy,w,h in slots:
    hh,ww=h//2+2,w//2+2;n=hh*ww;b=P[o:o+n].reshape(hh,ww,3,3);o+=n
    for s in range(3):
        im=b[:,:,s].copy();im=cv2.bilateralFilter(cv2.medianBlur(np.sqrt(im),3),9,.09,2.6);im=cv2.resize(im,(ww*2,hh*2),interpolation=cv2.INTER_CUBIC).clip(0);im=cv2.GaussianBlur(im,(0,0),.8);at[s,max(0,sy-2):sy+h+2,max(0,sx-2):sx+w+2]=im**2
sc=[]
# normalise each light set so that floor-centre mean irradiance ~ 3.14
fl=slots[3];k=[]
for s in range(3):
    m=at[s,fl[1]:fl[1]+fl[3],fl[0]:fl[0]+fl[2]].mean();k.append(3.14/m)
if ALT:k=json.load(open('../site/bake.json'))[0]['gain']
print('gain',k)
for s,n in enumerate('TCD'):
    e=np.sqrt((at[s]*k[s]/S).clip(0,1))*255;e+=np.random.default_rng(s).random(e.shape)-.5;cv2.imwrite(f'../site/tex/lm{n}.png' if 0 else f'../site/tex/lm{n}{2 if ALT else ""}.jpg',cv2.cvtColor(e.clip(0,255).round().astype(np.uint8),cv2.COLOR_RGB2BGR),[1,95])
js={}
for s,n in enumerate(('bT','bC','bD')):js[n]=base64.b64encode((np.sqrt((V[:,s]*k[s]/S).clip(0,1))*255).round().astype(np.uint8).tobytes()).decode()
js['gain']=[float(x) for x in k];json.dump([js],open('../site/bake2.json' if ALT else '../site/bake.json','w'));print('verts',len(V),'max',[(V[:,s]*k[s]).max() for s in range(3)])
