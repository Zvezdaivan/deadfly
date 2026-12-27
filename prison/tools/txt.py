import re,json,opencc
cc=opencc.OpenCC('s2hk')
Q=lambda s:s.translate(str.maketrans('“”‘’户','「」『』戶'))
for src,out,title,au in(('sg.txt','sanguo','三國演義','羅貫中'),('sh.txt','shuihu','水滸傳','施耐庵')):
    ls=[re.sub(r'\s+',' ',l).strip().strip('　') for l in open(src,encoding='utf-8').read().split('\n')]
    ch=[]
    for l in ls:
        if not l:continue
        if (re.match(r'^第.{1,8}回[\s　]',l) and len(l)<45) or re.match(r'^楔子[\s　]',l):ch.append([Q(cc.convert(l.replace('　',' '))),[]]);continue
        if ch:ch[-1][1].append(Q(cc.convert(l)))
    print(title,len(ch),sum(len(p) for c in ch for p in c[1]),ch[0][0],ch[-1][0]);print(ch[1][1][0][:90])
    json.dump([title,au],open('/dev/null','w'))
    open(f'../site/txt/{out}.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps({'t':c[0],'p':c[1]},ensure_ascii=False) for c in ch)+'\n]')
