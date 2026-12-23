#!/usr/bin/env python3
"""Builds chunkmeta.json: tags for the chunk dictionary (tab Eng_Chunks of vocabulary_v2).

Sources: tools/chunk_tags.txt (type, register, synonym groups) and tools/chunk_traps.txt (Russian calques).
The app adds these tags to the sheet rows by id, and only when the English text still matches, so a renumbered
or rewritten row never gets a wrong tag. A value in the sheet's own column (type, register, group_id, ru_trap) wins.

Usage: python3 tools/build_chunkmeta.py Eng_Chunks.csv   (CSV export of the tab; needs columns id and en)
"""
import csv, json, os, re, sys
T = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
EN = {r['id'].strip(): r['en'].strip() for r in rows if r.get('id')}
M, bad = {}, []
def put(i, k, v):
    if i not in EN: bad.append(f'{k}: id {i} is not in the sheet'); return
    if k in M.setdefault(i, {}): bad.append(f'{k}: id {i} listed twice'); return
    M[i][k] = v
mode = None
for line in open(os.path.join(T, 'chunk_tags.txt'), encoding='utf-8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    m = re.match(r'type ([^:]+): (.*)', line)
    if m: [put(i, 't', m[1]) for i in m[2].split()]; continue
    m = re.match(r'informal only: (.*)', line)
    if m: [put(i, 'r', 'Informal') for i in m[1].split()]; continue
    if line in ('informal', 'caution', 'groups'): mode = line; g = 0; continue
    if mode == 'informal': i, s = line.split('|'); put(i, 'r', 'Informal'); put(i, 's', s)
    elif mode == 'caution': i, w, s = line.split('|'); put(i, 'r', 'Caution'); put(i, 'w', w); put(i, 's', s)
    elif mode == 'groups': g += 1; [put(i, 'g', f'g{g}') for i in line.split()]
for i in EN:
    M.setdefault(i, {}).setdefault('t', 'Business idiom'); M[i].setdefault('r', 'Neutral')
n = 0
for line in open(os.path.join(T, 'chunk_traps.txt'), encoding='utf-8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    p = line.split('|')
    if len(p) != 5 or p[1].count('___') != 1: bad.append('trap: ' + line); continue
    put(p[0], 'x', {'s': p[1], 'bad': p[2], 'ok': p[3], 'why': p[4]}); n += 1
if bad: sys.exit('\n'.join(bad))
norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
out = {'v': 1, 'items': {i: {'e': norm(EN[i]), **M[i]} for i in EN}}
json.dump(out, open(os.path.join(T, '..', 'chunkmeta.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
c = lambda k: {v: sum(1 for x in M.values() if x.get(k) == v) for v in sorted({x.get(k) for x in M.values() if x.get(k)})}
print(len(EN), 'chunks |', c('t'), '|', c('r'), '|', len({x.get('g') for x in M.values()}) - 1, 'groups |', n, 'calques')
