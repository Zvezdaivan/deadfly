import numpy as np,cv2
rng=np.random.default_rng(3);n=512;yy,xx=np.mgrid[0:n,0:n].astype(np.float32)/n
def pn(f):
    g=rng.random((f,f)).astype(np.float32);g=np.pad(g,((1,2),(1,2)),mode='wrap');s=n//f;r=cv2.resize(g,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC);return r[s:s+n,s:s+n]
h=np.zeros((n,n),np.float32)
for f,a in((4,1.),(8,.62),(16,.36),(32,.15)):
    for k in range(2):h+=a*abs(pn(f)-.5)*(1 if k else -1)*1.6
# hard creases
for _ in range(46):
    a=rng.random()*np.pi;c=rng.random();d=(np.cos(a)*(xx-rng.random())+np.sin(a)*(yy-rng.random()));m=np.exp(-(((xx-rng.random())**2+(yy-rng.random())**2)/.03));h+=.10*m*np.exp(-abs(d)/.006)
e=np.minimum(np.minimum(xx,1-xx),np.minimum(yy,1-yy));
gx=np.roll(h,-1,1)-np.roll(h,1,1);gy=np.roll(h,-1,0)-np.roll(h,1,0);N=np.dstack([-gx*22,gy*22,np.ones_like(h)]);N/=np.linalg.norm(N,axis=2,keepdims=True)
cv2.imwrite('site/tex/bag_n.jpg',cv2.cvtColor(((N*.5+.5)*255).clip(0,255).astype(np.uint8),cv2.COLOR_RGB2BGR),[1,86])
