"""Validate fixbank.json (Fix My Errors): python3 tools/check_fixbank.py [path]. Prints the number of problems, then each one."""
import json,re,collections,sys
b=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'fixbank.json')); bad=[]
n=lambda s:re.sub(r'\s+',' ',re.sub(r"[^\w' ]+",' ',s.lower().replace('’',"'"))).strip()
for k,v in b.items():
    L=v['lesson']; ts=v['tasks']; c=collections.Counter('build' if t.get('tiles') else t['type'] for t in ts)
    if not L.get('tip_ru') or not L.get('gap_ru'): bad.append((k,'no tip/gap'))
    if c['choose']<3 or c['gap']+c['build']<3 or c['fix']<3 or c['translate']<2: bad.append((k,dict(c)))
    d=L['deep']; m=re.findall(r'\*\*(.+?)\*\*',d['text'])
    if len(m)<4: bad.append((k,'text'))
    seen=collections.defaultdict(list)
    for t in ts:
        i=t['id']; a=t.get('answers',[])
        if t['type']=='choose':
            if not(0<=t['answer']<len(t['options'])) or len(set(t['options']))!=len(t['options']): bad.append((i,'choose'))
        else:
            if not a or any(not x for x in a): bad.append((i,'answers'))
        if t['type']=='gap':
            if len(re.findall(r'_{2,}',t['q']))!=1: bad.append((i,'gap marks'))
            seen[n(t['q'].replace('___',a[0]))].append(i)
        if t['type']=='fix':
            if any(n(x)==n(t['q']) for x in a): bad.append((i,'fix answer equals question'))
            seen[n(a[0])].append(i)
        if t.get('tiles'):
            w=sorted(n(' '.join(t['tiles'])).split())
            for x in a:
                if sorted(n(x).split())!=w: bad.append((i,'tiles mismatch',x))
        if '—' in ' '.join(a+t.get('options',[])) or (t['type'] in('gap','fix') and '—' in t['q']): bad.append((i,'em dash'))
        if t['type']=='gap' and re.search('[а-яё]',t['q'],re.I): bad.append((i,'russian in gap'))
    for s,x in seen.items():
        if len(x)>1: bad.append(('dup',x))
print(len(bad)); [print(x) for x in bad]
sys.exit(1 if bad else 0)
