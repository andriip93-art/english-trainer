#!/usr/bin/env python3
"""Build Cards v4 on top of the main app.

  python3 tools/build_cards_v4.py preview   -> cards/index.html (preview at /cards/, paths point one level up)
  python3 tools/build_cards_v4.py promote   -> index.html in place (run once, when the preview is accepted)

Every edit must match exactly once, so a change in index.html stops the build instead of producing a broken page.
"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
mode = sys.argv[1] if len(sys.argv) > 1 else 'preview'
src = (ROOT / 'index.html').read_text(encoding='utf-8')
js = (ROOT / 'tools' / 'cards_v4.js').read_text(encoding='utf-8')

if '// ---------- 19. Cards v4' in src:
    sys.exit('index.html already contains Cards v4')


def rep(s, old, new, count=1):
    n = s.count(old)
    if n != count:
        sys.exit(f'expected {count} match(es), found {n}: {old[:90]!r}')
    return s.replace(old, new)


CSS = """
/* ---- Cards v4 ---- */
.c4-mic{width:48px;height:48px;border-radius:50%;border:1px solid var(--line);background:var(--surface);color:var(--primary);display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.c4-mic svg{width:22px;height:22px}.c4-mic.on{background:var(--primary);color:var(--primary-ink);animation:spkBreath 1.6s ease-in-out infinite}
.grade.c4-sug{outline:2px solid currentColor;outline-offset:2px}
.linkish{background:none;border:0;color:var(--muted);text-decoration:underline;font:inherit;padding:4px;cursor:pointer}
#c4In{display:block;font:inherit;font-size:1.05rem;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--fg);resize:vertical}
.c4-ans .note{margin-top:8px}
.c4-undo{background:none;border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:.8rem;font-weight:600;color:var(--fg)}
.c4-swipe{touch-action:pan-y;will-change:transform}
.c4-swipe.sw-r .face,.c4-swipe.sw-r.card{box-shadow:inset 0 0 0 2px var(--navy)}
.c4-swipe.sw-l .face,.c4-swipe.sw-l.card{box-shadow:inset 0 0 0 2px var(--bad)}
.flip.peek .flip-in{transition-duration:.35s}

/* ---- Colour harmony (impeccable · colorize, refactor mode: same Economist concept, clearer roles) ----
   One red = brand rule, primary action, "don't know" and errors. Navy = meaning, "know", new material.
   Amber = in progress (due, learning, almost). Green = done (right, mature). Neutrals warmed to match the paper. */
:root{ --muted:#57554F; --line:#DAD8D1; }
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){ --muted:#A9A7A0; --line:#36342F; }}
:root[data-theme="dark"]{ --muted:#A9A7A0; --line:#36342F; }
.eyebrow{color:var(--fg)}                                  /* red stays in the rule above the label */
.hero .lbl{color:var(--primary)}
.trans{color:var(--navy)}
.face.back{border-top-color:var(--navy)}
.pill.new{background:var(--navy-soft);color:var(--navy)}
.pill.due{background:var(--warn-soft);color:var(--warn)}
.grade{border:1px solid transparent}
.grade.again{background:var(--bad-soft);color:var(--bad);border-color:color-mix(in srgb,var(--bad) 22%,transparent)}
.grade.good{background:var(--navy-soft);color:var(--navy);border-color:color-mix(in srgb,var(--navy) 22%,transparent)}
.grade.c4-sug{outline:0}
.grade.again.c4-sug{background:var(--bad);color:var(--primary-ink)}
.grade.good.c4-sug{background:var(--navy);color:var(--bg)}
.summary-hero{background:var(--surface-2)!important}
.dict-row summary,.linkish{color:var(--navy)}
.fb.warn .ttl{color:var(--warn)}
.note{border-left-color:color-mix(in srgb,var(--navy) 35%,var(--line))}
.c4-intro{background:var(--surface-2)!important;border-top:3px solid var(--navy)!important}
.dlg mark{background:var(--navy-soft);box-shadow:inset 0 -2px 0 var(--navy)}
</style>"""

s = src
# card helpers become reassignable (section 19 replaces them)
s = rep(s, 'const keyOf = it =>', 'let keyOf = it =>')
s = rep(s, 'const card = it =>', 'let card = it =>')
s = rep(s, 'const isNew = it =>', 'let isNew = it =>')
s = rep(s, 'const isDue = it =>', 'let isDue = it =>')
s = rep(s, '</style>', CSS)

# Home hero: the ring and the first number show the daily goal, not the backlog
s = rep(s, "const dueAll=all.filter(isDue).length, goal=t.rev+dueAll, pct=goal?t.rev/goal:0, C=2*Math.PI*27;",
        "const dueAll=all.filter(isDue).length, g4=c4Count(), goal=c4Goal(), pct=Math.min(1,g4/goal), C=2*Math.PI*27;")
s = rep(s, "aria-label=\"${Math.round(pct*100)}% of today's queue done\"", "aria-label=\"${g4} of ${goal} cards today\"")
s = rep(s, "<b>${Math.round(pct*100)}%</b></div></div>", "<b>${Math.min(g4,goal)}/${goal}</b></div></div>")
s = rep(s, "<div><b>${t.rev}</b>reviews today</div>", "<div><b>${g4}</b>cards today</div>")
s = rep(s, "<div><b>${t.rev?Math.round(t.ok/t.rev*100)+'%':'–'}</b>recalled</div>",
        "<div><b>${t.c4?Math.round((t.c4ok||0)/t.c4*100)+'%':'–'}</b>known</div>")

# Deck page: Cards today instead of Daily lesson
s = rep(s, "const p=pool(), due=p.filter(isDue).length, fresh=p.filter(isNew).length, newLeft=fresh;",
        "const p=pool().filter(i=>i.status!=='Alt'), due=p.filter(isDue).length, fresh=p.filter(isNew).length, newLeft=Math.min(fresh,c4NewLeft(st.deck));")
s = rep(s, '<div class="lbl">Daily lesson</div>', '<div class="lbl">Cards today</div>')
s = rep(s, "<p style=\"opacity:.8;font-size:.88rem;margin:8px 0 0\">Review cards, then drill the ones you missed: ${isP?'match → scramble → fill the gap':'match → pairs → scramble → write → recall'}.</p>",
        "<p style=\"opacity:.8;font-size:.88rem;margin:8px 0 0\">${isP?'New phrases: a short intro, then you say them in English.':'Chunks: recognise first, then type or say them.'} Misses come back in the same session. Today ${Math.min(c4Count(),c4Goal())}/${c4Goal()}.</p>")
s = rep(s, """<button class="btn" style="background:var(--yellow);color:#24222E" data-act="lesson" ${due+newLeft?'':'disabled'}>Start lesson</button>""",
        """${due+newLeft?'<button class="btn" style="background:var(--yellow);color:#24222E" data-act="lesson">Start</button>':'<button class="btn" style="background:var(--yellow);color:#24222E" data-act="c4extraDeck">+10 new cards</button>'}""")
s = rep(s, """data-act="flash" ${p.length?'':'disabled'}>Cards</button>""", """data-act="flash" ${p.length?'':'disabled'}>Browse</button>""")

if mode == 'preview':
    for f in ('fixbank.json', 'roleplay.json', 'everyday.json', 'grammar.json'):
        s = rep(s, f"fetch('{f}'", f"fetch('../{f}'")
    s = rep(s, '<link rel="manifest" href="manifest.webmanifest">', '')
    s = rep(s, "navigator.serviceWorker.register('sw.js')", "Promise.resolve()")
    s = rep(s, 'href="v2/"', 'href="../v2/"', 2)
    s = rep(s, "The previous version stays at <a href=\"../v2/\">/v2/</a> with the same progress. ",
            "Preview of Cards v4: Mode 1 and 2 cards start from zero here, the <a href=\"../\">main app</a> is unchanged. ")
elif mode != 'promote':
    sys.exit('mode: preview | promote')

s = rep(s, '\nrpLoad();\nengLoad();', '\n' + js + '\nrpLoad();\nengLoad();')

out = ROOT / ('cards/index.html' if mode == 'preview' else 'index.html')
out.parent.mkdir(exist_ok=True)
out.write_text(s, encoding='utf-8')
print('wrote', out.relative_to(ROOT), len(s), 'bytes')
