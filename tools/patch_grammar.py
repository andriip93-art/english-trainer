#!/usr/bin/env python3
"""Second pass over grammar.json, run after build_grammar.py.

1. Adds a short Russian explanation ("why") to every item from tools/grammar_why.txt
   (format: "## <unit>" then "<item number>|<text>").
2. Repairs answer keys that were cut or merged when the textbook was parsed.
3. Adds other correct answers, so a right sentence is not marked wrong.
Safe to run many times: python3 tools/patch_grammar.py
"""
import json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PATH = os.path.join(ROOT, 'grammar.json')
G = json.load(open(PATH, encoding='utf-8'))
U = G['units']

WHY, unit = {}, None
for line in open(os.path.join(ROOT, 'tools', 'grammar_why.txt'), encoding='utf-8'):
    line = line.rstrip('\n')
    if line.startswith('## '): unit = line[3:].strip()
    elif line: n, t = line.split('|', 1); WHY[f'{unit}.{int(n)}'] = t

# whole answer list replaced: the parsed key was broken
FIX = {
 '2.11': ["I want to discuss the revolver margin."],
 '7.9': [["won't agree", "will not agree"]],
 '8.12': ["I'll tell you as soon as I know the result."],
 '11.11': ["Last week I managed to finish the report in one day despite the problems.", "Last week I was able to finish the report in one day despite the problems.",
           "Last week I managed to finish the report in one day.", "Last week I was able to finish the report in one day."],
 '13.10': ["The deal may not close this week, but I'm not sure.", "The deal might not close this week, but I'm not sure."],
 '16.13': ["What was the roadshow like?", "What was the roadshow like? (I want to know if it was good.)"],
 '22.13': [["was said that the issuer was in talks with creditors", "It was said that the issuer was in talks with creditors."]],
 '29.1': ["I'm reading a report that was written by an agency.", "I'm reading a report which was written by an agency.", "I'm reading a report written by an agency."],
 '29.11': ["The hotel where I stayed was cheap.", "The hotel I stayed in was cheap.", "The hotel that I stayed in was cheap.", "The hotel which I stayed in was cheap."],
 '32.9': ["Each of the loans matures in 2028.", "Every one of the loans matures in 2028."],
 '32.11': ["Both of the banks refused.", "Both banks refused."],
 '41.9': ["Although it was late, we continued.", "Despite the late hour, we continued.", "Despite it being late, we continued."],
 '41.10': ["In spite of the weak market, we priced.", "Although the market was weak, we priced.", "In spite of the market being weak, we priced."],
 '44.4': [["we need is more time", "What we need is more time."]],
 '44.5': [["worries me is the delay", "What worries me is the delay."]],
 '50.9': ["We do business with Asia. It's an important market.", "We do business with Asia; it's an important market.", "We do business with Asia, and it's an important market."],
}
# more correct answers, added to the list
ADD = {
 '2.14': ["He has lived in Rotterdam for three months."], '7.11': ["He will probably not approve it."],
 '8.13': ["We are going to announce the results next year.", "We will announce the results next year."],
 '12.11': ["Do you have to work this evening?"], '12.13': ["You needn't pay now; we offer credit.", "You don't need to pay now; we offer credit."],
 '12.14': ["You ought to speak to your manager."], '13.11': ["He will probably not attend the call."],
 '14.11': ["Would you mind if I opened the window?"],
 '17.11': ["If sales increase, we will make more profit.", "If sales increased, we would make more profit."],
 '20.14': ["It started raining.", "It started to rain.", "It was beginning to rain."],
 '21.2': ["She said that she had sent the draft to the lawyers."],
 '21.3': ["He said that they would launch the bond the next day.", "He said they would launch the bond the following day.", "He said that they would launch the bond the following day."],
 '21.4': ["He said that he couldn't attend the call."],
 '21.5': ["She said that they had issued the notes the year before.", "She said they had issued the notes the previous year.", "She said that they had issued the notes the previous year."],
 '21.8': ["He said that he was going to call us the following day."], '21.9': ["She said she was meeting the lenders the following day."],
 '24.12': ["Can we put it back until Friday?"], '25.12': ["He suggested a solution."],
 '28.9': ["The person that I spoke to was helpful."], '28.10': ["This is the model I told you about.", "This is the model which I told you about."],
 '29.2': ["We signed a facility which matures in 2028.", "We signed a facility maturing in 2028."],
 '29.10': ["This is the bank I work for.", "This is the bank which I work for.", "This is the bank where I work."],
 '30.12': ["We need information about the project."], '30.14': ["She gave me lots of advice.", "She gave me many pieces of advice."],
 '31.12': ["We must hurry up."], '32.10': ["We found no mistakes."], '34.12': ["I need a piece of advice."],
 '36.15': ["We carefully planned everything."], '38.13': ["Our costs are lower than last year."],
 '39.13': ["We don't have enough time."], '39.14': ["It was so good a result.", "The result was so good."],
 '41.5': ["Despite the spread being wide, we went ahead."], '41.6': ["Despite our tiredness, we finished the model."],
 '41.11': ["The market was weak, but we priced."],
 '42.12': ["We called so that we could discuss the terms.", "We called in order to discuss the terms.", "We called so as to discuss the terms."],
 '43.14': ["Costs rose; however, margins held.", "Costs rose, but margins held."],
 '50.6': ["The market is volatile: spreads are wide and yields are rising.", "The market is volatile: spreads are wide, and yields are rising."],
 '50.7': ['The CFO said, "The deal is on track."'],
}
ADD_GAP = { '46.13': [["of"]], '47.1': [["at", "by"]] }
OPTS = { '44.12': ['i.e.', 'e.g.'], '44.13': ['i.e.', 'e.g.'] }

seen = 0
for n, u in U.items():
    for e in u['ex']:
        for it in e['items']:
            k = f"{n}.{int(it['n'])}"; seen += 1
            if k not in WHY: sys.exit(f'no explanation for {k}')
            it['why'] = WHY[k]
            if k in FIX: it['ans'] = FIX[k]
            for a in ADD.get(k, []):
                if a not in it['ans']: it['ans'].append(a)
            for g, more in enumerate(ADD_GAP.get(k, [])):
                it['ans'][g] += [x for x in more if x not in it['ans'][g]]
            if k in OPTS: it['opts'] = OPTS[k]
            if it['t'] in ('fix', 'rewrite'):
                for a in it['ans']:
                    if '...' in a or re.search(r'\w/\w', a): sys.exit(f'broken key {k}: {a}')
if len(WHY) != seen: sys.exit(f'{len(WHY)} explanations for {seen} items')
G['v'] = max(2, int(G.get('v') or 1))
json.dump(G, open(PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{seen} items explained, {len(FIX)} keys repaired, {len(ADD) + len(ADD_GAP)} items got more answers')
