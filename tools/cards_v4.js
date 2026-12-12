// ---------- 19. Cards v4 (Modes 1 and 2): FSRS with learning steps, two stages, daily goal ----------
// Why it changed: the old scheduler sent a new card 20 days out after one "Good" and never showed a miss again in the
// same session, so most cards were forgotten before their first review. v4 follows Anki with FSRS:
// · a new or missed card comes back in the same session (after 1 min, then 10 min) until it is answered right;
// · after that FSRS sets each interval so that recall at review time stays at the target (90% by default);
// · two stages per chunk (Mode 2): recognition EN -> RU first, production RU -> EN (typed or spoken) once recognition
//   holds for 3+ days. Mode 1 phrases exist to be said, so they are trained as production from the start, after a
//   short intro. Alternatives are a later stage ("say it another way"), opened when the main phrase is mature (21+ days)
//   and the level is Main + Alternatives;
// · Know / Don't know only: the answer side must be seen before grading, so a card cannot be passed blind;
// · new cards per day: 10 phrases + 15 chunks (Settings); more on request;
// · daily goal: 20 card answers in any mode (cards, browse, drills, bullet);
// · cards before their review date only in Browse, which never changes the schedule;
// · Speak, Drills and Roleplay move the production stage only.
// Storage: keys phr4: / phr4a: / voc4: / voc4p: next to the old phr: / voc: keys, so the previous version keeps working.
const C4 = { goal:20, newDef:{ phr:10, voc:15 }, altPerDay:5, prodUnlock:3, altUnlock:21, aheadMin:20, steps:[1*MIN, 10*MIN], recMax:10 };
const c4New = d => { const v=Number((cfg.c4new||{})[d]); return Number.isFinite(v)&&v>=0&&v<=100 ? v : C4.newDef[d]; };
const c4GoalBase = () => { const v=Number(cfg.c4goal); return v>=5&&v<=200 ? v : C4.goal; };
const c4Goal = () => { const v=Number((log[today()]||{}).g4); return v>=5&&v<=200 ? v : c4GoalBase(); };   // today's goal
const c4NewToday = d => Math.round(c4New(d)*Math.min(1, c4Goal()/c4GoalBase()));                         // a lighter day brings fewer new cards
SYNC_CFG_KEYS.push('c4new','c4goal');
Object.values(AI_PROFILES).forEach(p=>{ p.chk=['2.5-flash-lite','3.1-flash-lite']; });   // voice check: a few seconds of audio, the cheapest model is enough
stepLabel.c4 = 'Cards'; stepLabel.c4b = 'Browse';

const isV4 = it => !!it && (it.deck==='phr'||it.deck==='voc');
const altMain = it => String(it.id).replace(/\.a\d+$/,'');
const live = c => c && !c.del ? c : undefined;
function stageKey(it, s){
  if(it.deck==='phr') return (s==='a'||it.status==='Alt' ? 'phr4a:' : 'phr4:')+altMain(it);
  return (s==='r' ? 'voc4:' : 'voc4p:')+it.id;
}
const firstStage = it => it.deck==='voc' ? 'r' : 'p';
const c4Stages = it => it.deck==='voc' ? ['r','p'] : it.status==='Alt' ? ['a'] : ['p','a'];
keyOf = it => isV4(it) ? stageKey(it, it._st||'p') : it.deck+':'+it.id;
card = it => { if(!isV4(it)) return srs[it.deck+':'+it.id];
  if(it._st) return live(srs[stageKey(it,it._st)]);
  return live(srs[stageKey(it,'p')]) || (it.deck==='voc' ? live(srs[stageKey(it,'r')]) : undefined); };
isNew = it => isV4(it) ? !card(it._st?{...it,_st:''}:it) : !srs[it.deck+':'+it.id];
isDue = it => { const now=Date.now();
  if(!isV4(it)){ const c=srs[it.deck+':'+it.id]; return !!c && c.due<=now; }
  return c4Stages(it).some(s=>{ const c=live(srs[stageKey(it,s)]); return !!c && c.due<=now; }); };

// ---- 19a. Scheduler (pure: returns the new card state, saves nothing)
function c4Next(c0, g, now=Date.now()){
  if(c0 && c0.del) c0=null;
  const G={again:1,hard:2,good:3,easy:4}[g]||3, c=c0?{...c0}:{ reps:0, lapses:0 }, was=c0&&c0.s?(c0.st||'review'):'new';
  if(was==='new'){
    c.s=FW[G-1]; c.d=fD0(G); c.st=G>=3?'review':'learn'; c.step=G===1?0:1; c.intro=c.intro||today(new Date(now));
  } else if(was==='learn' || was==='relearn'){
    if(G===1) c.step=0;
    else if(G===4 || c.step>=1 || was==='relearn'){ c.st='review'; if(G===4) c.s=Math.max(c.s, FW[2]); }
    else c.step=1;
  } else {
    const t=Math.max(0,(now-(c.last||now))/DAY), R=fR(t,c.s), D=c.d||5;
    if(G===1){ c.s=Math.max(0.1, Math.min(c.s, FW[11]*Math.pow(D,-FW[12])*(Math.pow(c.s+1,FW[13])-1)*Math.exp(FW[14]*(1-R)))); c.lapses=(c.lapses||0)+1; c.st='relearn'; c.step=0; }
    else c.s=c.s*(1+Math.exp(FW[8])*(11-D)*Math.pow(c.s,-FW[9])*(Math.exp(FW[10]*(1-R))-1)*(G===2?FW[15]:1)*(G===4?FW[16]:1));
    c.d=fClamp(FW[7]*fD0(3)+(1-FW[7])*(D-FW[6]*(G-3)),1,10);
  }
  if(c.st==='learn'||c.st==='relearn'){ c.ivl=0; c.due=now+C4.steps[c.step]; }
  else { let n=fIvl(c.s); if(was==='review' && G>=3) n=Math.max(n,(c0.ivl||0)+1);
    n=Math.min(MAX_IVL,n); const fz=n>3?Math.round(n*0.05*(Math.random()*2-1)):0; c.ivl=n; c.due=startOfDay(now+(n+fz)*DAY); }
  c.ease=fClamp(3-(c.d-1)/9*1.7,1.3,3); c.reps=(c.reps||0)+1; c.last=now; c.u=now;
  return c;
}
const c4When = c => c.st==='learn'||c.st==='relearn' ? (c.step===0?'1 min':'10 min') : fmtIvl(c.ivl);

const _gradeV3 = grade;
grade = function(it, g){
  if(!isV4(it)) return _gradeV3(it, g);
  const ext=!it._st, k=keyOf(it); let c0=live(srs[k]);
  if(ext && !c0){   // used in Speak, Drills or Roleplay before it was trained as a card: no intro needed
    if(g==='again') return null;
    c0={ st:'learn', step:1, s:FW[g==='hard'?1:2], d:fD0(g==='hard'?2:3), reps:0, lapses:0, intro:today(), ext:1 };
  }
  const c=c4Next(c0, g); srs[k]=c; LS.set(K.srs, srs);
  bump(g!=='again'); queueSync(); return c;
};
const _softLapseV3 = softLapse;
softLapse = it => isV4(it) ? undefined : _softLapseV3(it);   // practice drills do not move the schedule
const _markActiveV3 = markActive;
markActive = function(){ _markActiveV3(); const S=st.S; if(st.view==='session' && S && (S.kind==='drill'||S.kind==='bullet')) dayLog('d4'); };

// ---- 19b. Daily quota and goal
function c4IntroToday(deck, stage){
  const t=today(), pre=deck==='phr'?(stage==='a'?'phr4a:':'phr4:'):(stage==='p'?'voc4p:':'voc4:'); let n=0;
  for(const k in srs) if(k.startsWith(pre)){ const c=srs[k]; if(c && !c.del && c.intro===t && !c.ext) n++; }
  return n;
}
const c4Extra = d => (log[today()]||{})['x4'+d]||0;
function c4NewLeft(d){ return Math.max(0, c4NewToday(d)+c4Extra(d)-c4IntroToday(d, d==='voc'?'r':'p')); }
const c4Count = () => { const t=log[today()]||{}; return (t.c4||0)+(t.d4||0); };
const c4DoneToday = () => c4Count()>=c4Goal();

// ---- 19c. Queue: learning steps due now (or within 20 min), then reviews (lowest recall first) woven with new cards
function c4Queue(decks, { usePool=false }={}){
  const now=Date.now(), ahead=now+C4.aheadMin*MIN, learn=[], rev=[], fresh=[];
  decks.forEach(d=>{
    if(!data[d]) return;
    const items=(usePool?pool():(data[d].items||[]).filter(inScope)).filter(i=>i.status!=='Alt');
    const altsOn = d==='phr' && cfg.scope==='alts';
    const nw=[], pr=[], al=[];
    shuffle(items).sort((a,b)=>rank(a)-rank(b)).forEach(it=>{
      c4Stages(it).forEach(s=>{
        if(s==='a' && !(altsOn && it.alts?.length)) return;
        const c=live(srs[stageKey(it,s)]), e={ it, s };
        if(c){ if(c.st==='learn'||c.st==='relearn'){ if(c.due<=ahead) learn.push([c.due,e]); }
               else if(c.due<=now) rev.push([fR(Math.max(0,(now-(c.last||now))/DAY), c.s||1), e]);
               return; }
        if(s===firstStage(it)){ if(!(s==='r' && live(srs[stageKey(it,'p')]))) nw.push(e); }
        else if(s==='p'){ const r=live(srs[stageKey(it,'r')]); if(r && r.st==='review' && (r.ivl||0)>=C4.prodUnlock) pr.push(e); }
        else if(s==='a'){ const p=live(srs[stageKey(it,'p')]); if(p && p.st==='review' && (p.ivl||0)>=C4.altUnlock) al.push(e); }
      });
    });
    const nProd = d==='voc' ? Math.max(0, c4NewToday('voc')+c4Extra('voc')-c4IntroToday('voc','p')) : 0;
    const nAlt = altsOn ? Math.max(0, C4.altPerDay-c4IntroToday('phr','a')) : 0;
    fresh.push(...pr.slice(0,nProd), ...al.slice(0,nAlt), ...nw.slice(0,c4NewLeft(d)));
  });
  const L=learn.sort((a,b)=>a[0]-b[0]).map(x=>x[1]), Rv=rev.sort((a,b)=>a[0]-b[0]).map(x=>x[1]), F=shuffle(fresh);
  // one new card after every k reviews, so new cards are spread through the session
  const out=[...L], k=F.length?Math.max(1,Math.round(Rv.length/F.length)):0; let f=0;
  Rv.forEach((e,i)=>{ out.push(e); if(k && (i+1)%k===0 && f<F.length) out.push(F[f++]); });
  while(f<F.length) out.push(F[f++]);
  return out;
}
function c4Start(decks, opt={}){
  const q=c4Queue(decks, opt);
  if(!q.length){ toast(c4DoneToday()?'Nothing due. Goal for today is done.':'Nothing due and no new cards left today. Add 10 new or Browse.'); return false; }
  st.S={ kind:'c4', steps:['c4','summary'], step:'c4', q, i:0, done:0, ok:0, misses:new Map(), decks, opt, items:[], skipped:new Set(), practised:0, ph:'q' };
  go('session'); return true;
}
function c4Browse(decks){
  const items=decks.flatMap(d=>(st.deck===d&&decks.length===1?pool():(data[d]?.items||[]).filter(inScope)).filter(i=>i.status!=='Alt'));
  const seen=shuffle(items.filter(i=>!isNew(i))), fresh=shuffle(items.filter(isNew));
  const q=[...seen, ...fresh].slice(0,30).map(it=>({ it, s:'b' }));
  if(!q.length) return toast('No cards in this filter.');
  st.S={ kind:'c4b', steps:['c4b','summary'], step:'c4b', q, i:0, done:0, ok:0, misses:new Map(), decks, items:[], skipped:new Set(), practised:0, ph:'q' };
  go('session');
}

// ---- 19d. Checking an answer: typed text locally, speech with Gemini (the phone keyboard's dictation is not reliable enough)
const c4Targets = (it, s) => s==='a' ? (it.alts||[]) : it.deck==='phr' ? [it.en, ...(it.alts||[])] : [it.en];
function c4Judge(input, targets){
  let best=null;
  targets.forEach(t=>{ const r=check(input,t), sc=r==='exact'?2:r==='typo'?1:0, d=lev(norm(input).replace(/ /g,''), norm(stripBr(t)).replace(/ /g,''));
    if(!best || sc>best.sc || (sc===best.sc && d<best.d)) best={ sc, d, t }; });
  return { verdict:best.sc===2?'right':best.sc===1?'close':'wrong', target:best.t };
}
async function c4Listen(blob, mime, it, s){
  await ensureKeys(); const key=aiKey(); if(!key) throw new Error('No Gemini key. Connect sync or add a key in Settings > AI coach.');
  const tg=c4Targets(it,s);
  const sys='You check one spoken answer in a phrase-recall drill. The learner (Russian native speaker, B2+ English) saw a Russian cue and had to say an English phrase from memory.\n'+
    '1) heard: write down exactly what the learner said in English, word for word, without correcting anything. Leave out fillers (uh, um) and false starts that the learner repaired.\n'+
    '2) verdict: compare with the accepted answers. Parts in [square brackets] are optional or stand for any suitable words. "right" = one of the accepted answers, small slips allowed (a/the, contractions, singular/plural, one extra or missing function word). "close" = most key words are there, but a content word, a preposition or the word order is wrong. "wrong" = another phrase, a literal translation that misses the expression, or nothing audible.\n'+
    '3) note_ru: one short sentence in Russian on what differed. Empty if right.\n'+
    'Return only JSON: {"heard":"...","verdict":"right|close|wrong","note_ru":"..."}';
  const user=`Russian cue: ${it.ru}\nAccepted answers:\n- ${tg.join('\n- ')}`;
  const models=pickModels(await gemModels(key),'chk'); let data64=await b64(blob), mt=mime||'audio/webm', wavTried=false, last='';
  for(const m of models){
    for(let attempt=0; attempt<2; attempt++){
      let r;
      try{ r=await fetch(`${GEM}/models/${m}:generateContent`,{ method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
        body:JSON.stringify({ systemInstruction:{parts:[{text:sys}]}, contents:[{role:'user',parts:[{inline_data:{mime_type:mt,data:data64}},{text:user}]}],
          generationConfig:{ responseMimeType:'application/json', temperature:0, maxOutputTokens:400 } }) }); }
      catch(e){ last='network'; await sleep(800); continue; }
      if(r.ok){ const j=await r.json(), c=j.candidates?.[0], txt=(c?.content?.parts||[]).filter(x=>!x.thought).map(x=>x.text||'').join('');
        trackUsage(m,'chk',j.usageMetadata);
        try{ const o=parseJSON(txt); const loc=o.heard?c4Judge(o.heard,tg):null;
          const rank={wrong:0,close:1,right:2}, v=loc && rank[loc.verdict]>(rank[o.verdict]??0) ? loc.verdict : (o.verdict in rank ? o.verdict : 'wrong');
          return { heard:String(o.heard||''), verdict:v, note:v==='right'?'':String(o.note_ru||''), target:(loc||c4Judge(o.heard||'',tg)).target }; }
        catch(e){ last=m+': bad JSON'; break; } }
      const body=await r.text(); last=`${m}: HTTP ${r.status}`;
      if(r.status===401||r.status===403) throw new Error('Gemini rejected the key.');
      if(r.status===400 && /mime|audio|unsupported|invalid argument/i.test(body) && !wavTried){ wavTried=true; try{ data64=await b64(await toWav(blob)); mt='audio/wav'; attempt--; continue; }catch(e){} }
      if([429,500,502,503,504].includes(r.status)){ await sleep(1500); continue; }
      break;
    }
  }
  throw new Error('Voice check failed ('+last+')');
}
const C4R = {};
async function c4RecStart(){
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('This browser cannot record audio. Type the answer instead.');
  try{ C4R.stream=await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true } }); }
  catch(e){ return toast('Microphone blocked. Allow it in the browser settings.'); }
  const mime=recMime(); C4R.mr=new MediaRecorder(C4R.stream, mime?{ mimeType:mime, audioBitsPerSecond:32000 }:{}); C4R.chunks=[];
  C4R.mr.ondataavailable=e=>{ if(e.data?.size) C4R.chunks.push(e.data); };
  C4R.mr.onstop=()=>c4RecDone(mime);
  C4R.mr.start(); C4R.at=Date.now(); st.S.rec='on'; speechSynthesis?.cancel(); render();
  C4R.timer=setTimeout(c4RecStop, C4.recMax*1000);
}
function c4RecStop(){ clearTimeout(C4R.timer); if(C4R.mr && C4R.mr.state!=='inactive') C4R.mr.stop(); try{ C4R.stream?.getTracks().forEach(t=>t.stop()); }catch(e){} }
async function c4RecDone(mime){
  const S=st.S; if(!S || S.kind!=='c4') return; const e=S.q[S.i]; if(!e) return;
  const blob=new Blob(C4R.chunks,{ type:(mime||'audio/webm').split(';')[0] });
  if(Date.now()-C4R.at<600 || blob.size<1500){ S.rec=null; render(); return toast('Too short. Hold on a moment longer.'); }
  S.rec='wait'; render();
  try{ const r=await c4Listen(blob, blob.type, e.it, e.s); if(st.S!==S || S.q[S.i]!==e) return; S.res={ ...r, how:'voice' }; S.ph='a'; }
  catch(err){ if(st.S!==S) return; toast(err.message+' Showing the answer.'); S.ph='a'; S.res=null; }
  S.rec=null; render();
}

// ---- 19e. The card screen
const c4Head = (S, lbl) => { const left=S.q.length-S.i; bar(S.i/Math.max(1,S.q.length)*100);
  return `<div class="sess-head"><div><div class="step">${lbl}</div></div><div class="row" style="gap:10px;justify-content:flex-end">${S.hist?.length?`<button class="c4-undo" data-act="c4undo" aria-label="Back to the previous card">↶ Back</button>`:''}<span class="cnt">${left} left · ${c4Count()}/${c4Goal()}</span></div></div>`; };
const c4Pill = c => !c ? '<span class="pill new">New</span>' : c.st==='learn'||c.st==='relearn' ? `<span class="pill due">${c.st==='relearn'?'Relearning':'Learning'}</span>` : `<span class="pill ${c.ivl>=21?'ok':''}">Review · ${fmtIvl(c.ivl)}</span>`;
const c4Dlg = it => it.dialogue ? `<div class="note dlg">${fmtDialogue(blankByPhrase(it),'show')}</div>` : '';
function c4Answer(it, s){
  const alts=s==='a'&&(it.alts||[]).length?`<div class="note"><b>Accepted</b>${it.alts.map(esc).join(' · ')}</div>`:'';   // otherwise notes() lists them as "Also say"
  return `<div class="c4-ans"><div class="phrase" style="font-size:1.35rem">${s==='a'?`<span class="muted" style="font-size:1rem">Main: </span>${esc(it.en)}`:esc(it.en)}</div>
    ${s==='r'?`<div class="trans" style="font-size:1.25rem;margin-top:6px">${esc(it.ru)}</div>`:''}
    <div class="media-row" style="margin:10px 0">${audioBtn(it.en)}${clipBtn(it.en,1)}</div>${alts}${notes(it)}${it.deck==='phr'?c4Dlg(it):''}</div>`;
}
function c4Buttons(c, sug){
  const nx=g=>c4When(c4Next(c, g));
  return `<div id="grades"><div class="grades" style="grid-template-columns:1fr 1fr">
    <button class="grade again ${sug==='again'?'c4-sug':''}" data-act="c4g" data-g="again">✕ Don't know<small>${nx('again')} <span class="kbd desk-only">1</span></small></button>
    <button class="grade good ${sug==='good'?'c4-sug':''}" data-act="c4g" data-g="good">✓ Know<small>${nx('good')} <span class="kbd desk-only">2</span></small></button></div>
    <p class="hint" style="margin-top:8px;text-align:center">${(!c||c.st==='review')&&sug!=='again'?`<button class="linkish" data-act="c4g" data-g="easy">Too easy · ${nx('easy')}</button> · `:'Back until you know it · '}swipe → know · ← don't know</p></div>`;
}
function vC4(){
  const S=st.S; if(S.step==='summary') return vC4Sum();
  const e=S.q[S.i]; if(!e){ S.step='summary'; return vC4Sum(); }
  const it=e.it, s=e.s;
  if(S.kind==='c4b'){   // Browse: no schedule change, every answer counts for the goal
    return c4Head(S,'Browse · no effect on reviews')+`<div class="flip c4-swipe ${S.ph==='a'?'on':''} ${S.peek?'peek':''}" id="c4card" data-act="c4flip"><div class="flip-in">
      <div class="face"><div class="row" style="justify-content:space-between">${c4Pill(card(it))}<span class="pill">${esc(it.cat)}</span></div>
        <div class="phrase" style="flex:1;display:flex;align-items:center">${esc(it.en)}</div><div class="row" style="justify-content:space-between"><span class="hint">Tap to see the meaning</span>${audioBtn(it.en)}</div></div>
      <div class="face back">${c4Answer(it,'r')}</div></div></div>
      ${S.ph==='a'||S.seen?`<div id="grades"><div class="grades" style="grid-template-columns:1fr 1fr"><button class="grade again" data-act="c4b" data-g="0">✕ Don't know</button><button class="grade good" data-act="c4b" data-g="1">✓ Know</button></div><p class="hint" style="margin-top:8px;text-align:center">Swipe → know · ← don't know</p></div>`
        :`<div id="grades"><button class="btn" style="width:100%" data-act="c4flip">Show answer <span class="kbd desk-only">Space</span></button></div>`}`;
  }
  const x={...it,_st:s}, c=live(srs[stageKey(it,s)]), lbl=s==='r'?'Recognise':s==='a'?'Say it another way':'Say it in English';
  // A new Mode 1 phrase: a short intro first, then it is recalled in this session
  if(!c && s==='p' && it.deck==='phr'){
    return c4Head(S,'New phrase')+`<div class="card keep c4-intro c4-swipe" id="c4card" style="border:0">
      <div class="row" style="justify-content:space-between"><span class="pill new">New</span><span class="pill">${esc(it.cat)}</span></div>
      <div class="phrase" style="margin-top:10px">${esc(it.en)}</div><div class="trans" style="margin:8px 0 12px;color:var(--fg)">${esc(it.ru)}</div>
      <div class="media-row" style="margin-bottom:10px">${audioBtn(it.en)}${clipBtn(it.en,1)}</div>
      ${it.alts?.length?`<div class="note"><b>Also say</b>${it.alts.map(esc).join(' · ')}</div>`:''}${it.note?`<div class="note"><b>Strategic intent</b>${esc(it.note)}</div>`:''}${c4Dlg(it)}</div>
      <div id="grades"><div class="grades" style="grid-template-columns:1fr 1fr">
        <button class="grade again" data-act="c4g" data-g="again">Learn it<small>back in 1 min</small></button>
        <button class="grade good" data-act="c4g" data-g="good">I know it<small>next in ${c4When(c4Next(null,'good'))}</small></button></div></div>`;
  }
  if(s==='r'){
    return c4Head(S,lbl)+`<div class="flip c4-swipe ${S.ph==='a'?'on':''} ${S.peek?'peek':''}" id="c4card" data-act="c4flip"><div class="flip-in">
      <div class="face"><div class="row" style="justify-content:space-between">${c4Pill(c)}<span class="row" style="gap:6px">${regPill(it)}${it.type?`<span class="pill">${esc(short(it.type))}</span>`:''}</span></div>
        <div class="phrase" style="flex:1;display:flex;align-items:center">${esc(it.en)}</div>
        <div class="row" style="justify-content:space-between"><span class="hint">What does it mean? Tap to check</span>${audioBtn(it.en)}</div></div>
      <div class="face back">${c4Answer(it,'r')}</div></div></div>
      ${S.ph==='a'||S.seen?c4Buttons(c):`<div id="grades"><button class="btn" style="width:100%" data-act="c4flip">Show answer <span class="kbd desk-only">Space</span></button></div>`}`;
  }
  // Production (Mode 1 phrase, Mode 2 chunk after recognition) and alternatives
  const R=S.res, tg=c4Targets(it,s);
  const cue=`<div class="row" style="justify-content:space-between">${c4Pill(c)}<span class="pill">${esc(it.deck==='phr'?it.cat:short(it.type||it.cat))}</span></div>
    <div class="trans" style="font-size:1.4rem;color:var(--fg);margin-top:10px">${esc(it.ru)}</div>
    ${s==='a'?`<div class="note" style="margin-top:8px"><b>Another way than</b>${esc(it.en)}</div>`:it.deck==='phr'&&it.note?`<p class="hint" style="margin:6px 0 0">${esc(it.note)}</p>`:''}
    ${S.hint&&S.ph==='q'?`<p class="hint" style="margin:8px 0 0">Starts with: <b>${esc(stripBr(tg[0]).split(' ').slice(0,2).join(' '))}…</b> (${stripBr(tg[0]).split(' ').length} words)</p>`:''}`;
  if(S.ph==='q'){
    const rec=S.rec;
    return c4Head(S,lbl)+`<div class="card keep">${cue}
      <textarea id="c4In" rows="2" placeholder="Type the phrase, or tap the mic below and say it" style="width:100%;margin-top:14px" ${rec?'disabled':''}>${esc(S.typed||'')}</textarea>
      <div class="row" style="justify-content:space-between;margin-top:6px"><span class="hint" style="margin:0">${rec==='on'?'Listening… tap the mic again when done':rec==='wait'?'Checking what you said…':'Enter = check'}</span>
        ${S.hint?'':`<button class="linkish" data-act="c4hint" ${rec?'disabled':''}>Hint</button>`}</div></div>
      <div id="grades"><div class="c4-bar"><button class="btn ghost" data-act="c4show" ${rec?'disabled':''}>Answer</button>
        <button class="c4-mic ${rec==='on'?'on':''}" data-act="${rec==='on'?'c4stop':'c4mic'}" ${rec==='wait'?'disabled':''} aria-label="${rec==='on'?'Stop and check':'Say it'}">${rec==='wait'?'<span class="spin" style="width:22px;height:22px;margin:0"></span>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>'}</button>
        <button class="btn" data-act="c4check" ${rec?'disabled':''}>Check</button></div></div>`;
  }
  const sug = R ? (R.verdict==='wrong' ? 'again' : 'good') : null;
  const fb = R ? `<div class="fb ${R.verdict==='right'?'ok':R.verdict==='close'?'warn':'bad'}" style="margin-top:12px"><span class="ttl">${R.verdict==='right'?'Right':R.verdict==='close'?'Almost':'Not this time'}${R.how==='voice'?' · heard':''}</span>
    ${R.how==='voice'?`<div class="serif">“${esc(R.heard||'…')}”</div>`:''}
    ${R.verdict!=='right'&&(R.how==='type'?R.typed:R.heard)?`<div class="diff" style="margin-top:6px">${diff((R.how==='type'?R.typed:R.heard)||'', stripBr(R.target))}</div>`:''}
    ${R.verdict==='right'&&R.target!==it.en&&s!=='a'?`<div class="muted" style="margin-top:4px;font-size:.9rem">Also right. Main phrase: ${esc(it.en)}</div>`:''}
    ${R.note?`<div class="muted" style="margin-top:4px;font-size:.9rem">${esc(R.note)}</div>`:''}</div>` : '';
  return c4Head(S,lbl)+`<div class="card keep c4-swipe" id="c4card">${cue}${fb}<div style="margin-top:14px">${c4Answer(it,s)}</div></div>`+c4Buttons(c, sug)
    .replace('<p class="hint" style="margin-top:8px;text-align:center">', `<p class="hint" style="margin-top:8px;text-align:center">${sug?`${sug==='good'?'Know':'Don\'t know'} suggested <span class="kbd desk-only">Enter</span> · `:''}`).replace(sug?'Back until you know it · ':'\u0000','');
}
actions.c4flip = () => { const S=st.S; if(!S || S.rec) return; const e=S.q[S.i]; if(!e) return;
  const flippable = S.kind==='c4b' || e.s==='r';
  if(S.ph==='a'){ if(!flippable) return; S.ph='q'; S.peek=true; } else { S.ph='a'; S.seen=true; }   // tap again: back to the front (grades stay, the answer was seen)
  const el=$('#c4card'); if(!flippable || !el) return render();
  el.classList.toggle('on', S.ph==='a');
  const t=document.createElement('div'); t.innerHTML=vC4(); const g=t.querySelector('#grades'), old=$('#grades'); if(g && old) old.replaceWith(g); else render(); };
actions.c4hint = () => { const S=st.S; S.typed=$('#c4In')?.value||''; S.hint=true; render(); };
actions.c4show = () => { const S=st.S; S.typed=$('#c4In')?.value||''; S.res=null; S.ph='a'; render(); const e=S.q[S.i]; if(cfg.autoSpeak && e) speak(e.it.en); };
actions.c4check = () => { const S=st.S, e=S.q[S.i], v=($('#c4In')?.value||'').trim();
  if(!v) return toast('Type the phrase, or tap the mic and say it.');
  const j=c4Judge(v, c4Targets(e.it,e.s)); S.typed=v; S.res={ ...j, how:'type', typed:v }; S.ph='a'; buzz(j.verdict==='wrong'?[30,40,30]:15); render(); if(cfg.autoSpeak) speak(e.it.en); };
actions.c4mic = () => { const S=st.S; S.typed=$('#c4In')?.value||''; c4RecStart(); };
actions.c4stop = () => c4RecStop();
const c4Reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function c4Exit(right, then){ const el=$('#c4card'); if(!el || c4Reduced()) return then();
  el.style.transition='transform .17s cubic-bezier(.55,0,1,.45), opacity .17s'; el.style.transform=`translateX(${right?60:-60}vw) rotate(${right?6:-6}deg)`; el.style.opacity='0'; setTimeout(then, 150); }
actions.c4g = d => {
  const S=st.S, e=S?.q[S.i]; if(!e || S.busy || S.rec) return;
  if(!d.swiped){ S.busy=true; return c4Exit(d.g!=='again', ()=>{ S.busy=false; actions.c4g({ ...d, swiped:1 }); }); }
  S.busy=true; setTimeout(()=>{ S.busy=false; },250);
  const k0=stageKey(e.it,e.s), prevCard=srs[k0]?{...srs[k0]}:null, qLen=S.q.length;
  const g=d.g, c=grade({ ...e.it, _st:e.s }, g);
  (S.hist=S.hist||[]).push({ i:S.i, k:k0, prevCard, qLen, g, misKey:k0, kind:'c4' }); if(S.hist.length>30) S.hist.shift();
  const before=c4Count(); S.done++; dayLog('c4'); const hitGoal = before<c4Goal() && c4Count()>=c4Goal(); if(hitGoal){ toast(`Goal for today done ✓ ${c4Goal()} cards`); buzz([20,60,20]); }
  if(g==='again') S.misses.set(stageKey(e.it,e.s), e.it); else { S.ok++; dayLog('c4ok'); }
  if(c && (c.st==='learn'||c.st==='relearn')){ const gap=c.step===0?4:10, rest=S.q.length-S.i-1;
    if(c.step===0 || rest>=6) S.q.splice(Math.min(S.q.length, S.i+1+gap), 0, e); }
  S.i++; S.ph='q'; S.res=null; S.typed=''; S.hint=false; S.seen=false; S.peek=false;
  if(S.i>=S.q.length || hitGoal) S.step='summary';
  render(); window.scrollTo(0,0);
};
actions.c4b = d => { const S=st.S, e=S.q[S.i]; if(!d.swiped){ if(S.busy) return; S.busy=true; return c4Exit(d.g==='1', ()=>{ S.busy=false; actions.c4b({ ...d, swiped:1 }); }); } (S.hist=S.hist||[]).push({ i:S.i, g:d.g, kind:'c4b', misKey:'b:'+e.it.deck+e.it.id }); S.done++; dayLog('c4'); if(d.g==='1'){ S.ok++; dayLog('c4ok'); } else S.misses.set('b:'+e.it.deck+e.it.id, e.it);
  S.i++; S.ph='q'; S.seen=false; if(S.i>=S.q.length) S.step='summary'; render(); };
// Back: undo the last answer. The card returns to its previous state (or to New) and is shown again.
actions.c4undo = () => {
  const S=st.S, h=S?.hist?.pop(); if(!h || S.rec) return;
  const t=today(), L=log[t]||{}, dec=f=>{ if(L[f]) L[f]--; };
  dec('c4'); if(h.g!=='again' && h.g!=='0') dec('c4ok');
  if(h.kind==='c4'){ dec('rev'); if(h.g!=='again') dec('ok');
    srs[h.k] = h.prevCard ? { ...h.prevCard, u:Date.now() } : { del:1, u:Date.now() };   // newer stamp, so sync keeps the undo
    if(S.q.length>h.qLen){ const j=S.q.findIndex((x,j)=>j>h.i && x===S.q[h.i]); if(j>-1) S.q.splice(j,1); }   // drop the in-session repeat
    LS.set(K.srs,srs); }
  log[t]=L; LS.set(K.log,log); queueSync();
  S.done=Math.max(0,S.done-1); if(h.g!=='again' && h.g!=='0') S.ok=Math.max(0,S.ok-1); else S.misses.delete(h.misKey);
  S.i=h.i; S.step=S.kind; S.ph='q'; S.res=null; S.typed=''; S.hint=false; S.seen=false; S.peek=false;
  render(); window.scrollTo(0,0);
};
function vC4Sum(){
  bar(100); const S=st.S, m=[...S.misses.values()], goal=c4Goal(), n=c4Count(), more=S.kind==='c4'?c4Queue(S.decks,S.opt).length:0;
  const byDeck=d=>[...new Set(m.filter(x=>x.deck===d))];
  const newOut=S.decks.filter(d=>c4NewLeft(d)===0);
  return `<div class="summary-hero" style="${m.length?'background:var(--primary-soft)':''}">
    <div class="n">${S.done}</div><h2 style="margin:10px 0 4px;font-size:1.25rem">${S.kind==='c4b'?'cards browsed':'answers'}</h2>
    <p class="muted" style="margin:0">${S.done?Math.round(S.ok/S.done*100)+'% known · ':''}Today ${Math.min(n,goal)}/${goal}${n>=goal?' · goal done ✓':''}</p></div>
  ${m.length?`<div class="card" style="margin-top:14px"><div class="eyebrow" style="margin-bottom:6px">Missed</div>${[...new Set(m)].map(it=>`<div class="dict-row"><div class="meta"><b>${esc(it.en)}</b><div class="muted">${esc(it.ru)}</div></div>${clipBtn(it.en,1)}${audioBtn(it.en)}</div>`).join('')}</div>`:''}
  <div class="actions" style="flex-direction:column">
    ${more?`<button class="btn" data-act="c4more">Continue · ${more} card${more===1?'':'s'} ready</button>`:''}
    ${['phr','voc'].filter(d=>byDeck(d).length).map(d=>`<button class="btn ghost" data-act="c4drill" data-d="${d}">Drill the misses · ${DECKS[d].short} (${byDeck(d).length})</button>`).join('')}
    ${S.kind==='c4'&&!more&&newOut.length?`<button class="btn ghost" data-act="c4extra" data-d="${newOut.join(',')}">+10 new cards</button>`:''}
    <button class="btn ${more||m.length?'ghost':''}" data-act="c4home">Done</button></div>`;
}
actions.c4more = () => { const S=st.S; c4Start(S.decks, S.opt); };
actions.c4extra = d => { const t=today(); log[t]=log[t]||{rev:0,ok:0,new:0}; d.d.split(',').forEach(x=>{ log[t]['x4'+x]=(log[t]['x4'+x]||0)+10; }); LS.set(K.log,log); queueSync();
  const S=st.S, decks=S?.decks||d.d.split(','); c4Start(decks, S?.opt||{}); };
actions.c4drill = d => { const S=st.S, items=shuffle([...new Set([...S.misses.values()].filter(x=>x.deck===d.d))]).slice(0,10);
  st.deck=d.d; st.cat='all'; st.type='all'; st.dom='all';
  newSession({ kind:'drill', items, steps: d.d==='phr' ? ['match','scramble','cloze','summary'] : ['match','pairs','scramble','spell','summary'] }); };
actions.c4home = () => { st.S=null; go(st.c4from==='deck'?'deck':'home'); };
{ const _vs=vSession; vSession=function(){ const S=st.S; return S && (S.kind==='c4'||S.kind==='c4b') ? vC4() : _vs(); }; }
document.addEventListener('keydown', e => {
  const S=st.S; if(st.view!=='session' || !S || (S.kind!=='c4'&&S.kind!=='c4b') || S.step==='summary' || $('#exitSheet')) return;
  if(e.target.matches('textarea,input')){ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); actions.c4check(); } return; }
  const q=S.q[S.i]; if(!q) return;
  if(e.code==='Space' && (S.kind==='c4b'||q.s==='r')){ e.preventDefault(); return actions.c4flip(); }
  if(e.key==='Backspace' || e.key==='z'){ e.preventDefault(); return actions.c4undo(); }
  const ready = S.ph==='a' || S.seen || (q.s==='p' && q.it.deck==='phr' && !live(srs[stageKey(q.it,q.s)]));
  const k = e.key==='ArrowLeft' ? '1' : e.key==='ArrowRight' ? '2' : e.key;
  if(S.kind==='c4b'){ if(ready && (k==='1'||k==='2')) actions.c4b({ g:k==='2'?'1':'0' }); return; }
  if(!ready && (k==='1'||k==='2')) return;
  if(k==='1') actions.c4g({ g:'again' }); else if(k==='2') actions.c4g({ g:'good' });
  else if(e.key==='Enter' && S.ph==='a'){ e.preventDefault(); actions.c4g({ g:S.res?.verdict==='wrong'?'again':'good' }); }
}, true);
{ const _ar=afterRender; afterRender=function(){ _ar(); const S=st.S; if(st.view==='session' && S && S.kind==='c4' && S.ph==='q' && !S.rec){ const t=$('#c4In'); if(t && !('ontouchstart' in window)) t.focus(); } }; }

// ---- 19e2. Swipe: right = know, left = don't know. Before the answer is seen, a swipe just reveals it.
{ let sw=null;
  const canGrade = S => { const e=S.q[S.i]; if(!e) return false; if(S.kind==='c4b') return S.ph==='a'||S.seen;
    if(e.s==='p' && e.it.deck==='phr' && !live(srs[stageKey(e.it,e.s)])) return true;   // intro: right = I know it, left = learn it
    return S.ph==='a' || S.seen; };
  document.addEventListener('touchstart', e => { const S=st.S, el=e.target.closest('#c4card');
    if(!el || st.view!=='session' || !S || (S.kind!=='c4'&&S.kind!=='c4b') || S.rec || e.target.closest('textarea,button,a,input')) return;
    sw={ el, x:e.touches[0].clientX, y:e.touches[0].clientY, t:Date.now(), dx:0, lock:null }; }, { passive:true });
  document.addEventListener('touchmove', e => { if(!sw) return; const dx=e.touches[0].clientX-sw.x, dy=e.touches[0].clientY-sw.y;
    if(sw.lock===null && Math.hypot(dx,dy)>8) sw.lock = Math.abs(dx)>Math.abs(dy)*1.2 ? 'x' : 'y';
    if(sw.lock!=='x') return; sw.dx=dx; sw.el.style.transition='none'; sw.el.style.transform=`translateX(${dx}px) rotate(${dx/40}deg)`;
    sw.el.classList.toggle('sw-r', dx>40); sw.el.classList.toggle('sw-l', dx<-40); }, { passive:true });
  document.addEventListener('touchend', () => { if(!sw) return; const s0=sw; sw=null; if(s0.lock!=='x') return;
    const S=st.S, v=Math.abs(s0.dx)/Math.max(1,Date.now()-s0.t), go=Math.abs(s0.dx)>80 || (v>0.6 && Math.abs(s0.dx)>30);
    s0.el.style.transition='transform .22s var(--ease)';
    if(!go || !S){ s0.el.style.transform=''; s0.el.classList.remove('sw-r','sw-l'); return; }
    if(!canGrade(S)){ s0.el.style.transform=''; s0.el.classList.remove('sw-r','sw-l'); if(S.ph==='q') actions.c4flip(); return; }
    const right=s0.dx>0; s0.el.style.transform=`translateX(${right?120:-120}vw) rotate(${right?12:-12}deg)`; buzz(10);
    setTimeout(()=>{ if(S.kind==='c4b') actions.c4b({ g:right?'1':'0', swiped:1 }); else actions.c4g({ g:right?'good':'again', swiped:1 }); }, 180); });
  document.addEventListener('touchcancel', () => { if(sw){ sw.el.style.transform=''; sw.el.classList.remove('sw-r','sw-l'); sw=null; } });
}

// ---- 19e3. Entry picker
function c4Pick(decks, opt, from){
  if(c4DoneToday()) return c4Start(decks, opt);
  $('#c4pick')?.remove();
  const cur=c4Goal(), done=c4Count(), el=document.createElement('div'); el.id='c4pick'; el.className='sheet-wrap';
  el.innerHTML=`<div class="sheet-bg" data-act="c4pickClose"></div><div class="sheet" role="dialog" aria-label="Cards today">
    <h3>How many cards today?</h3><p class="hint" style="margin:4px 0 16px">${done?`${done} done so far. `:''}The session stops at your goal; you can always continue.</p>
    <div class="c4-pick">${[10,15,20].map(n=>`<button class="${n===cur?'on':''}" data-act="c4go" data-n="${n}" ${n<=done?'disabled':''}><b>${n}</b><small>≈ ${Math.max(1,Math.round(n*0.2))} min · ${Math.round(c4New('phr')*Math.min(1,n/c4GoalBase()))}+${Math.round(c4New('voc')*Math.min(1,n/c4GoalBase()))} new</small></button>`).join('')}</div>
    <button class="btn ghost" style="width:100%;margin-top:12px" data-act="c4pickClose">Cancel</button></div>`;
  document.body.appendChild(el); C4P.decks=decks; C4P.opt=opt; C4P.from=from;
  el.querySelector('.c4-pick .on:not([disabled])')?.focus();
}
const C4P = {};
actions.c4pickClose = () => $('#c4pick')?.remove();
actions.c4go = d => { const t=today(); log[t]=log[t]||{rev:0,ok:0,new:0}; log[t].g4=+d.n; LS.set(K.log,log); queueSync();
  $('#c4pick')?.remove(); st.c4from=C4P.from; if(!c4Start(C4P.decks, C4P.opt)) render(); };

// ---- 19f. Entry points: deck page, Today plan, home
actions.lesson = () => { st.c4from='deck'; c4Pick([st.deck], { usePool:true }, 'deck'); };
actions.flash = () => { st.c4from='deck'; c4Browse([st.deck]); };
async function c4LoadAll(){ for(const d of ['phr','voc']) if(!data[d]){ try{ await loadDeck(d); }catch(e){} } return ['phr','voc'].filter(d=>data[d]); }
actions.todayCards = async () => { const ds=await c4LoadAll(); if(!ds.length) return toast('Open a deck to load your phrases first.');
  st.deck=ds.includes('voc')?'voc':ds[0]; st.cat='all'; st.type='all'; st.dom='all'; st.c4from='home';
  c4Pick(ds, {}, 'home'); };
actions.todayBrowse = async () => { const ds=await c4LoadAll(); if(!ds.length) return; st.deck=ds.includes('voc')?'voc':ds[0]; st.cat='all'; st.type='all'; st.dom='all'; st.c4from='home'; c4Browse(ds); };
actions.c4extraHome = async d => { await c4LoadAll(); const t=today(); log[t]=log[t]||{rev:0,ok:0,new:0}; ['phr','voc'].forEach(x=>{ log[t]['x4'+x]=(log[t]['x4'+x]||0)+10; }); LS.set(K.log,log); queueSync(); actions.todayCards(); };
function c4Summary(){
  const items=d=>(data[d]?.items||[]).filter(inScope).filter(i=>i.status!=='Alt');
  const due=['phr','voc'].reduce((a,d)=>a+items(d).filter(isDue).length,0), nl=['phr','voc'].reduce((a,d)=>a+(data[d]?Math.min(c4NewLeft(d),items(d).filter(isNew).length):0),0);
  return { due, nl, unloaded:['phr','voc'].some(d=>!data[d]) };
}
todayPlan = function(){
  const t=log[today()]||{}, mx=mixTopics(), top=topRule(), day=Math.floor(Date.now()/DAY), n4=c4Count(), goal=c4Goal(), sm=c4Summary();
  const third = day%3===2 ? { act:'openTalk', h:'Roleplay', s:'One ready dialogue: read, fill, recall' } : day%2===1 ? { act:'openSpeak', h:'Speak', s:'2 to 3 minutes with your cards, or free talk' } : { act:'openCoach', h:'Write', s:'Context drills: reply, translate, upgrade' };
  const cardsDone=n4>=goal;
  const steps=[
    { done:cardsDone, act:sm.due||sm.nl||sm.unloaded?'todayCards':'todayBrowse', h:'Cards', s:sm.unloaded&&!sm.due?`${Math.min(n4,goal)} of ${goal} today · tap to load your decks`:`${Math.min(n4,goal)} of ${goal} today · ${sm.due} due · ${sm.nl} new left${!sm.due&&!sm.nl&&!cardsDone?' · browse to reach the goal':''}` },
    { done:(t.fix||0)>0 && !mx.length, act:mx.length?'todayFixMix':top?'todayFix':'openFix', h:'Fix one rule', s:mx.length?`${mx.length} rule${mx.length===1?'':'s'} due for review`:top?top.title:'All rules on schedule' },
    { done:(t.out||0)>0, ...third }
  ];
  const n=steps.filter(x=>x.done).length, next=steps.findIndex(x=>!x.done);
  return `<div class="card t-plan"><div class="row" style="justify-content:space-between"><span class="eyebrow">Today</span><span class="hint" style="margin:0">${n===3?'Done for today':n+' of 3 · about 15 minutes'}</span></div>
    ${steps.map((x,i)=>`<button class="t-step ${x.done?'done':i===next?'next':''}" data-act="${x.act}"><span class="t-n">${x.done?'✓':i+1}</span><span class="t-m"><b>${x.h}</b><small>${esc(x.s)}</small></span><span class="t-go">${x.done?'':i===next?'Start':''}</span></button>`).join('')}
    ${cardsDone&&(sm.due||sm.nl)?`<div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost small" data-act="todayCards">More cards · ${sm.due} due, ${sm.nl} new</button></div>`:''}
    ${cardsDone&&!sm.due&&!sm.nl?`<div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost small" data-act="c4extraHome">+10 new cards</button><button class="btn ghost small" data-act="todayBrowse">Browse</button></div>`:''}</div>`;
};
counts = function(deck){
  const items=(data[deck]?.items||[]).filter(inScope).filter(i=>i.status!=='Alt');
  const due=items.filter(isDue).length, fresh=items.filter(isNew).length;
  return { total:items.length, due, fresh, newLeft:Math.min(fresh, c4NewLeft(deck)) };
};
// Settings: Cards v4 replaces the first-answer intervals
document.addEventListener('change', e => { const f=e.target.closest('input[data-c4new]'); if(!f) return;
  const v=Math.round(Number(f.value)); if(!Number.isFinite(v)||v<0||v>100){ toast('Use a whole number from 0 to 100'); f.value=c4New(f.dataset.c4new); return; }
  cfg.c4new={ ...C4.newDef, ...(cfg.c4new||{}), [f.dataset.c4new]:v }; touchCfg(); toast(`${DECKS[f.dataset.c4new].short}: ${v} new per day`); });
actions.c4extraDeck = () => { const t=today(); log[t]=log[t]||{rev:0,ok:0,new:0}; log[t]['x4'+st.deck]=(log[t]['x4'+st.deck]||0)+10; LS.set(K.log,log); queueSync(); actions.lesson(); };
actions.c4goal = d => { cfg.c4goal=+d.v; touchCfg(); render(); };
{ const _set=vSettings; vSettings=function(){
    const r=fsrsTarget(), g=c4GoalBase();
    const block=`<div><div class="eyebrow" style="margin-bottom:6px">Cards (Modes 1 and 2)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${['phr','voc'].map(d=>`<label class="grade good" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 6px;cursor:default">New ${DECKS[d].short.toLowerCase()} per day
        <input type="number" inputmode="numeric" min="0" max="100" step="1" data-c4new="${d}" value="${c4New(d)}" style="width:100%;max-width:5em;text-align:center;padding:6px 4px;font:inherit"></label>`).join('')}</div>
      <div class="eyebrow" style="margin:12px 0 6px">Default daily goal · card answers in any mode (you pick 10, 15 or 20 when you start)</div>
      <div class="seg">${[10,20,30,50].map(v=>`<button class="${g===v?'on':''}" data-act="c4goal" data-v="${v}">${v}</button>`).join('')}</div>
      <div class="eyebrow" style="margin:12px 0 6px">Target recall at review time</div>
      <div class="seg">${[0.85,0.9,0.93].map(v=>`<button class="${r===v?'on':''}" data-act="fsrsR" data-v="${v}">${Math.round(v*100)}%</button>`).join('')}</div>
      <p class="hint" style="margin:6px 0 0">New and missed cards come back in the same session (1 min, then 10 min). After that FSRS sets each interval so you still remember the card with this probability. Higher = more reviews. Chunks start with recognition (EN → RU); typing or saying them (RU → EN) opens once recognition holds for ${C4.prodUnlock}+ days. Voice answers are checked by Gemini Flash-Lite (a fraction of a cent each).</p></div>`;
    return _set().replace(/<div><div class="eyebrow" style="margin-bottom:6px">Days until next review<\/div>[\s\S]*?Default 3 · 10 · 20 · 40<\/button><\/div>/, block)
      .replace('<h3>Scheduler</h3>','<h3>Scheduler · Everyday English</h3>'); }; }
