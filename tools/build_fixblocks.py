"""Build fixblocks.json (blocks, concept checks, speaking prompts, phrase cards) for Fix My Errors.

  python3 tools/build_fixblocks.py
Reads tools/fix_blocks_src.py, tools/fix_phrases.txt and fixbank.json. Stops with a list of problems instead of writing a broken file.
"""
import json, re, sys, collections
sys.path.insert(0, __file__.rsplit('/', 1)[0] if '/' in __file__ else '.')
from fix_blocks_src import BLOCKS, TOPICS

ROOT = (__file__.rsplit('/', 1)[0] if '/' in __file__ else '.') + '/../'
bank = json.load(open(ROOT + 'fixbank.json', encoding='utf-8'))
bad = []
n = lambda s: re.sub(r'\s+', ' ', re.sub(r"[^\w' ]+", ' ', s.lower().replace('’', "'"))).strip()

phrases = []
for ln in open(ROOT + 'tools/fix_phrases.txt', encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    f = [x.strip() for x in ln.split(' | ')]
    if len(f) != 8: bad.append(('fields', len(f), ln[:60])); continue
    pid, topic, ru, ans, gap, wrong, why, src = f
    a = [x.strip() for x in ans.split(' ; ')]
    keys = [k.strip() for k in src.split(',') if k.strip() not in ('', '-')]
    if topic not in bank: bad.append(('topic', pid, topic))
    if gap.count('___') != 1: bad.append(('gap', pid))
    if not re.search('[а-яё]', ru + why, re.I): bad.append(('ru', pid))
    if any(n(x) == n(wrong) for x in a): bad.append(('wrong = answer', pid))
    phrases.append(dict(id=pid, topic=topic, ru=ru, en=a[0], alts=a[1:], gap=gap, wrong=wrong, why_ru=why, keys=sorted(keys)))
for x, c in collections.Counter(p['id'] for p in phrases).items():
    if c > 1: bad.append(('duplicate id', x))
for k, c in collections.Counter(k for p in phrases for k in p['keys']).items():
    if c > 1: bad.append(('key on two cards', k))

rules = [k for k in bank if k.split('.')[0] not in ('LEX', 'FF')]
placed = [x for b in BLOCKS for x in b['topics']]
if sorted(placed) != sorted(rules): bad.append(('blocks do not cover the rules', set(rules) ^ set(placed)))
if set(TOPICS) != set(rules): bad.append(('topic extras', set(rules) ^ set(TOPICS)))
for k, x in TOPICS.items():
    if len(x['ccq']) < 2 or len(x['out']) < 2: bad.append(('short', k))
    if {c['a'] for c in x['ccq']} - {0, 1}: bad.append(('ccq answer', k))
text = json.dumps([BLOCKS, TOPICS, phrases], ensure_ascii=False)
if '—' in text or '–' in text: bad.append(('long dash', re.findall('.{20}[—–].{20}', text)[:3]))
if bad:
    print(len(bad), 'problems'); [print(' ', *b) for b in bad]; sys.exit(1)
json.dump(dict(v=1, blocks=BLOCKS, topics=TOPICS, phrases=phrases), open(ROOT + 'fixblocks.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'{len(BLOCKS)} blocks, {len(rules)} rules, {len(phrases)} phrase cards, {sum(len(p["keys"]) for p in phrases)} linked errors')
