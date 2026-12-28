import struct,json
R='/home/claude/deadfly/roach/v1.0/pc/hd/people/'
def rd(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[:4])[0];return json.loads(b[4:4+n]),b[4+n:]
def part(H,n):return json.loads(json.dumps(next(p for p in H['parts'] if p['n']==n)))
def eye(H):
    e=part(H,'eyes');return [(a+b)/2 for a,b in zip(e['lo'],e['hi'])],e['hi'][0]-e['lo'][0]
def build(out,base,drop,adds):
    D,_=base;parts=[];blob=b''
    def put(p,src,scale=1,off=(0,0,0),m=None):
        nonlocal blob
        q={k:v for k,v in p.items() if k not in('L',)};v,i=p['v'],p['i']
        for k,n in(('p',v*6),('N',v*4),('u',v*4),('J',v*4),('W',v*4),('I',i*2)):
            blob+=b'\0'*(-len(blob)%4);q[k]=len(blob);blob+=src[p[k]:p[k]+n]
        q['M']={}
        for n,(c,r,a,b) in p['M'].items():
            blob+=b'\0'*(-len(blob)%4);A=len(blob);blob+=src[a:a+c*4];B=len(blob);blob+=src[b:b+c*6];q['M'][n]=[c,r*scale,A,B]
        q['lo']=[x*scale+o for x,o in zip(p['lo'],off)];q['hi']=[x*scale+o for x,o in zip(p['hi'],off)]
        if m:q['m']=m
        parts.append(q)
    for n,(H,src),mode in adds:
        assert [b[0] for b in H['bones']]==[b[0] for b in D['bones']]
        if mode=='eye':
            (a,w),(b,w2)=eye(H),eye(D);s=w2/w;put(part(H,n),src,s,[y-x*s for x,y in zip(a,b)])
        else:s=D['H']/H['H'];put(part(H,n),src,s)
    for p in D['parts']:
        if p['n'] not in drop:put(p,base[1],m={'shorts':'b'}.get(p['m']))
    H=dict(D);H['parts']=parts;h=json.dumps(H,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
    open('/home/claude/game/site/npc/'+out,'wb').write(struct.pack('<I',len(h))+h+blob);print(out,4+len(h)+len(blob))
W=rd(R+'c/waiter.bin');D=rd(R+'dad.bin');ST=rd(R+'c/stu.bin');MG=rd(R+'c/mgr.bin')
build('officer.bin',W,['hair','apron','band'],[('hair',MG,'eye')])
build('officer2.bin',W,['apron','band'],[])
build('inmate.bin',D,['top','hair'],[('top',W,'h'),('hair',ST,'eye')])
