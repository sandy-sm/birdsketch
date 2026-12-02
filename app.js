(async()=>{
/* ---------- config + data loading ---------- */
// Set this to your deployed Worker URL (see worker/README). Leave '' to hide the smart-check button.
const WORKER_URL='';
async function loadBirds(){const r=await fetch('birds.json');if(!r.ok)throw new Error('birds.json '+r.status);return r.json()}
async function askWorker(payload){
  const r=await fetch(WORKER_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  if(r.status===429){const e=new Error('rate limited');e.code='rate_limited';throw e}
  if(r.status===404||r.status===403){const e=new Error('unavailable');e.code='not_granted';throw e}
  if(!r.ok)throw new Error('worker '+r.status);
  return r.json();
}
const $=s=>document.querySelector(s);
const C={red:['red','#d62828'],crimson:['red','#b3122e'],scarlet:['red','#e3242b'],maroon:['red','#7b1e2c'],coral:['red','#f2665a'],orange:['orange','#f07f1f'],rust:['orange','#b4532a'],amber:['orange','#f2a03d'],yellow:['yellow','#f5c518'],golden:['yellow','#e0a526'],gold:['yellow','#e0a526'],lemon:['yellow','#f4e04d'],green:['green','#3a9d4a'],olive:['green','#6b7a2a'],lime:['green','#8fd14f'],emerald:['green','#1f9d6a'],teal:['blue','#13867f'],turquoise:['blue','#22b3c4'],cyan:['blue','#29c4e0'],blue:['blue','#2a6fdb'],navy:['blue','#1d3772'],azure:['blue','#3b8be0'],cobalt:['blue','#1f4fbf'],indigo:['purple','#3f3a9e'],purple:['purple','#7a3fb0'],violet:['purple','#8a4fd6'],lavender:['purple','#b49be0'],magenta:['pink','#c2338c'],pink:['pink','#f08bb0'],rose:['pink','#e36d8f'],brown:['brown','#8a5a36'],chestnut:['brown','#8b3f22'],tan:['brown','#c9a27a'],beige:['brown','#d9c3a0'],buff:['brown','#d9c3a0'],cream:['white','#f1e6cc'],black:['black','#1c1c1e'],white:['white','#f7f5f0'],grey:['grey','#8e9196'],gray:['grey','#8e9196'],silver:['grey','#c4c7cc']};
const CN=Object.keys(C).sort((a,b)=>b.length-a.length).join('|');
const MOD='light|pale|pastel|sky|baby|dark|deep|bright|vivid|electric|neon|rich|dull';
const CW=`(?:(?:${MOD})[\\s-]+)?(?:${CN})`;
const reCol=new RegExp(`\\b(?:(${MOD})[\\s-]+)?(${CN})(?:ish|dish)?\\b`,'g');
const reAnd=new RegExp(`(${CW})\\s*(?:-and-|\\s+and\\s+|&|\\/)\\s*(${CW})\\b`,'g');
const mix=(h,t,k)=>{const a=parseInt(h.slice(1),16),b=parseInt(t.slice(1),16),ch=s=>Math.round(((a>>s)&255)*(1-k)+((b>>s)&255)*k);return'#'+[16,8,0].map(s=>ch(s).toString(16).padStart(2,'0')).join('')};
function colorsIn(c){const out=[];for(const m of c.matchAll(reCol)){const[f,h]=C[m[2]],mod=m[1]||'';let hex=h;if(/light|pale|pastel|sky|baby/.test(mod))hex=mix(h,'#ffffff',.45);else if(/dark|deep|rich/.test(mod))hex=mix(h,'#000000',.35);else if(mod==='dull')hex=mix(h,'#8e9196',.4);out.push({n:(mod?mod+' ':'')+m[2],f,h:hex})}return out}
const P={vent:/\b(vent(ed)?|under ?(the )?tail|undertail)\b/,beak:/\b(beak(ed)?|bill(ed)?|mouth)\b/,crest:/\b(crest(ed)?|tuft(ed)?|mohawk|plume)\b/,head:/\b(head(ed)?|face(d)?|cap(ped)?|crown(ed)?|forehead)\b/,throat:/\b(throat(ed)?|chin|neck(ed)?|collar(ed)?)\b/,breast:/\b(breast(ed)?|chest(ed)?)\b/,belly:/\b(belly|bellied|tummy|underside|underparts|stomach)\b/,back:/\b(back(ed)?|upperparts|mantle)\b/,wings:/\bwing(s|ed)?\b/,tail:/\btail(s|ed)?\b/,legs:/\b(leg(s|ged)?|feet|foot(ed)?|claws|talons)\b/,eye:/\beye(s|d)?\b/,body:/\b(body|plumage|feathers|all over|overall|everywhere)\b/};
const SZ=[[1,/\b(tiny|very small|teeny|minuscule|miniature|itsy|hummingbird[- ]sized)\b/],[2,/\b(small|little|petite|sparrow[- ]sized)\b/],[3,/\b(medium|mid-?sized|average|pigeon[- ]sized|crow[- ]sized|moderate)\b/],[4,/\b(large|big|huge|giant|enormous|massive|tall)\b/]];
const FEAT={hooked:/\b(hook(ed)?|curved|bent|parrot[- ]like|down-?curved)\b/,huge:/\b(huge|massive|giant|enormous|big|large|oversized|banana|thick|heavy|chunky)\b/,thin:/\b(thin|needle|slender|skinny|fine)\b/,long:/\b(long|longer|elongated|lengthy|dagger|pointy|pointed|sharp)\b/,short:/\b(short|stubby|small|tiny|little|stumpy|conical)\b/};
const LBL={vent:'under-tail',beak:'beak',head:'head',crest:'crest',throat:'throat',breast:'breast',belly:'belly',back:'back',wings:'wings',tail:'tail',legs:'legs',eye:'eyes'};
const SIZE={1:{n:'tiny',s:.55,d:'under 12 cm'},2:{n:'small',s:.8,d:'12–25 cm'},3:{n:'medium',s:1.02,d:'25–45 cm'},4:{n:'large',s:1.25,d:'over 45 cm'}};
const UP=['head','back','wings','tail'],LO=['breast','belly','throat'];
const SCORED=['beak','head','throat','breast','belly','back','wings','tail','legs'];
const NEAR={red:'orange pink purple',orange:'red yellow brown',yellow:'orange green white',green:'yellow blue',blue:'green purple',purple:'blue pink red',pink:'red purple white',brown:'orange black grey',black:'grey brown',white:'grey pink yellow',grey:'white black brown'};
const FN={beak:{long:'thin',thin:'long',huge:'long',hooked:'huge'}};

const BIRDS=await loadBirds();
const RAW=BIRDS.map(b=>[b.name,b.sci,b.size,b.colors,b.features,b.note,b.marks]);
const kv=s=>Object.fromEntries(s.split(' ').filter(Boolean).map(x=>{const[k,v]=x.split(':');return[k,v]}));
const SP=RAW.map(([n,sci,z,c,f,note,marks])=>{const cc=kv(c),ff=kv(f);for(const k in cc)cc[k]=cc[k].split('/');for(const k in ff)if(/^\d$/.test(ff[k]))ff[k]=+ff[k];return{n,sci,z,c:cc,f:ff,note,marks}});
SP.forEach((s,i)=>{s.img=BIRDS[i].image||null});

/* ---------- RAG: BM25 retrieval over each species' written description ---------- */
const STOP=new Set("the a an is are was were it its it's has have had with and of on in to very bit bird looks look like i saw see seen some kind color colour colored coloured that this but or at as from be by so also quite really mostly mainly all over kinda sort little bit".split(' '));
const CANON={bill:'beak',billed:'beak',beaked:'beak',mouth:'beak',chest:'breast',breasted:'breast',tummy:'belly',underparts:'belly',underside:'belly',bellied:'belly',stomach:'belly',winged:'wing',tailed:'tail',legged:'leg',feet:'leg',foot:'leg',footed:'leg',crested:'crest',tuft:'crest',tufted:'crest',headed:'head',face:'head',faced:'head',throated:'throat',chin:'throat',necked:'neck',forked:'fork',huge:'big',enormous:'big',massive:'big',giant:'big',large:'big',colourful:'rainbow',colorful:'rainbow',multicoloured:'rainbow',multicolored:'rainbow',glossy:'iridescent',shiny:'iridescent',shimmering:'iridescent',metallic:'iridescent',raptor:'prey',hawk:'prey',peacock:'peafowl',peahen:'peafowl',dove:'pigeon',ribbon:'streamer',ribbons:'streamer',streamers:'streamer',mask:'stripe',rufous:'orange',ruby:'red',tiny:'tiny',little:'small'};
function stem(w){
  if(CANON[w])return CANON[w];if(C[w])return C[w][0];
  w=w.replace(/'s$/,'');
  if(w.length>4&&w.endsWith('ing'))w=w.slice(0,-3);
  else if(w.length>4&&w.endsWith('ed'))w=w.slice(0,-2);
  else if(w.length>5&&w.endsWith('es')&&!w.endsWith('ses'))w=w.slice(0,-2);
  else if(w.length>3&&w.endsWith('s')&&!w.endsWith('ss'))w=w.slice(0,-1);
  if(CANON[w])return CANON[w];if(C[w])return C[w][0];
  if(w.length>3&&w.endsWith('e'))w=w.slice(0,-1);
  return w;
}
function terms(text,orig){
  const out=[];
  for(const clause of text.toLowerCase().split(/[.,;:!?\n|()]+/)){
    let prev=null,prevRaw=null;
    for(const raw of clause.split(/[^a-z']+/)){
      if(!raw||STOP.has(raw)){prev=null;continue}
      const t=stem(raw);if(t.length<2||STOP.has(t)){prev=null;continue}
      out.push(t);if(orig&&!orig[t])orig[t]=raw;
      if(prev){const bg=prev+'_'+t;out.push(bg);if(orig&&!orig[bg])orig[bg]=prevRaw+' '+raw}
      prev=t;prevRaw=raw;
    }
  }
  return out;
}
function docText(s){
  const parts=[s.n,s.note,s.marks];
  for(const p in s.c)for(const c of s.c[p]){const l=p==='wings'?'wing':p==='legs'?'leg':p;parts.push(`${c} ${l}`,`${l} ${c}`)}
  parts.push(SIZE[s.z].n);
  for(const k in s.f)parts.push(k==='crest'?'crest':`${s.f[k]} ${k}`);
  return parts.join('. ');
}
const IDX=(()=>{const docs=SP.map(s=>{const tf={},ts=terms(docText(s));for(const t of ts)tf[t]=(tf[t]||0)+1;return{tf,len:ts.length}});
  const df={};for(const d of docs)for(const t in d.tf)df[t]=(df[t]||0)+1;
  const avg=docs.reduce((a,d)=>a+d.len,0)/docs.length,N=docs.length,idf={};
  for(const t in df)idf[t]=Math.log(1+(N-df[t]+.5)/(df[t]+.5));
  return{docs,idf,avg}})();
let RQ=null,RR=null;
function retrieve(q){
  if(q===RQ)return RR;
  const orig={},qt=[...new Set(terms(q,orig))].filter(t=>IDX.idf[t]!==undefined),uni=qt.filter(t=>!t.includes('_'));
  const k1=1.2,b=.75;
  const raw=IDX.docs.map(d=>{let s=0;const hits=[];for(const t of qt){const f=d.tf[t];if(!f)continue;hits.push(t);s+=IDX.idf[t]*(f*(k1+1))/(f+k1*(1-b+b*d.len/IDX.avg))*(t.includes('_')?1.5:1)}return{s,hits}});
  const mx=Math.max(0,...raw.map(r=>r.s));
  RQ=q;RR={any:mx>0,qt,s:raw.map(r=>mx?.5*r.s/mx+.5*(uni.length?r.hits.filter(t=>!t.includes('_')).length/uni.length:0):0),
    hits:raw.map(r=>r.hits.sort((a,b)=>b.includes('_')-a.includes('_')).map(t=>orig[t]||t.replace('_',' ')))};
  return RR;
}

let W=.4;try{const w=parseFloat(localStorage.getItem('birdsketchW'));if(w>=0&&w<=1)W=w}catch(e){}
const blank=()=>({p:{},size:null,f:{beak:null,tail:null,legs:null,crest:null},q:[]});
let T=blank(),LOG=[],UNDO=[],CL=null,SAMPLE=null,busy=false;
try{const s=JSON.parse(localStorage.getItem('birdsketch1')||'null');if(s&&s.T&&s.LOG){T=s.T;LOG=s.LOG;T.q=T.q||[]}}catch(e){}
const save=()=>{try{localStorage.setItem('birdsketch1',JSON.stringify({T,LOG:LOG.slice(-60)}))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);

function parse(text){
  const t=text.toLowerCase().replace(/[’]/g,"'").replace(reAnd,'$1 + $2');
  const ch=[];let last=null,lastCols=null;
  for(const raw of t.split(/[,.;!?\n]+|\band\b|\bbut\b|\bwhile\b|\bwhereas\b|(?=\bwith\b)/)){
    const c=(raw||'').trim();if(!c)continue;
    const cols=colorsIn(c);
    let parts=Object.keys(P).filter(k=>P[k].test(c));
    if(parts.includes('vent'))parts=parts.filter(p=>p!=='tail');
    if(parts.some(p=>p!=='body'))parts=parts.filter(p=>p!=='body');
    const spec=parts.filter(p=>p!=='body');
    if(parts.includes('crest'))ch.push({k:'feat',p:'crest',v:/\b(no|without|not|lacks?)\b/.test(c)?0:1});
    const sz=!spec.length&&SZ.find(([,r])=>r.test(c));
    if(sz)ch.push({k:'size',v:sz[0]});
    let tgt=parts;
    if(!parts.length&&cols.length){
      if(/^with\b/.test(c)){if(last)ch.push({k:'add',p:last,c:cols});continue}
      tgt=(!last||cols.length>1||/\b(it|it's|its|bird|mostly|mainly|all)\b/.test(c))?['body']:[last];
    }
    const fk=Object.keys(FEAT).find(k=>FEAT[k].test(c));
    let use=cols;
    if(spec.length&&!cols.length&&!fk&&!parts.includes('crest')&&lastCols)use=lastCols;
    if(use.length)for(const p of tgt)ch.push({k:'col',p,c:use});
    let fp=spec.filter(p=>['beak','tail','legs'].includes(p));
    if(!fp.length&&!parts.length&&!cols.length&&!sz&&['beak','tail','legs'].includes(last))fp=[last];
    if(fk)for(const p of fp){const v=p==='beak'?fk:(/huge|long|thin/.test(fk)?'long':fk==='short'?'short':null);if(v)ch.push({k:'feat',p,v})}
    if(spec.length)last=spec[spec.length-1];
    if(cols.length)lastCols=cols;
  }
  return ch;
}
const names=c=>c.map(x=>x.n).join(' & ');
function apply(ch){
  const said=[];
  for(const x of ch){
    if(x.k==='size'){T.size=x.v;said.push(SIZE[x.v].n+' size')}
    else if(x.k==='feat'){T.f[x.p]=x.v;said.push(x.p==='crest'?(x.v?'a crest':'no crest'):`${x.v} ${LBL[x.p]}`)}
    else if(x.k==='add'){const o=T.p[x.p];T.p[x.p]=o?{c:[o.c[0],...x.c].slice(0,3),pr:2}:{c:x.c,pr:2};said.push(`${names(x.c)} on the ${LBL[x.p]}`)}
    else if(x.p==='body'){const two=x.c.length>1;for(const p of[...UP,...LO]){if(T.p[p]&&T.p[p].pr===2)continue;T.p[p]={c:[two&&LO.includes(p)?x.c[1]:x.c[0]],pr:1}}said.push(two?`${x.c[0].n} above, ${x.c[1].n} below`:`${x.c[0].n} all over`)}
    else{T.p[x.p]={c:x.c,pr:2};if(x.p==='crest')T.f.crest=1;said.push(`${names(x.c)} ${LBL[x.p]}`)}
  }
  return said;
}
function rank(){
  const R=retrieve(T.q.join('. '));
  return SP.map((s,i)=>{let sc=0,mx=0;
    for(const p of SCORED){const tp=T.p[p];if(!tp)continue;const w=tp.pr===2?3:1.5,L=s.c[p]||[];mx+=w;
      sc+=w*tp.c.reduce((a,c)=>a+(L.includes(c.f)?1:L.some(l=>NEAR[c.f].includes(l))?.3:-.4),0)/tp.c.length}
    if(T.size){mx+=2;sc+=[2,1,-1,-2][Math.abs(T.size-s.z)]}
    for(const k in T.f){const v=T.f[k];if(v==null)continue;mx+=3;const sv=s.f[k]??(k==='crest'?0:'short');sc+=v==sv?3:(FN[k]&&FN[k][v]===sv)?1:-1.5}
    const reg=mx?Math.max(0,Math.min(1,sc/mx)):0,rag=R.s[i];
    const p=mx?(R.any?(1-W)*reg+W*rag:reg):rag;
    return{s,p,reg,rag,hasReg:mx>0,hasRag:R.any,hits:R.hits[i]}}).sort((a,b)=>b.p-a.p);
}
const has=()=>Object.keys(T.p).length||T.size||Object.values(T.f).some(v=>v!=null)||T.q.length&&retrieve(T.q.join('. ')).any;

const BEAK={short:'M82,-48 L106,-40 L82,-32Z',long:'M80,-50 L142,-40 L80,-31Z',thin:'M83,-44 L152,-38 L83,-36Z',hooked:'M80,-52 C98,-56 110,-46 106,-28 C102,-34 96,-36 82,-31Z',huge:'M78,-60 C128,-66 160,-48 166,-30 C140,-30 110,-26 78,-22Z'};
const TAIL={short:'M-52,-4 L-108,14 L-104,30 L-46,16Z',long:'M-52,-4 L-172,40 L-162,58 L-46,16Z'};
const hexOf=p=>T.p[p]?T.p[p].c[0].h:null;
const paint=(id,h)=>{$('#'+id).style.fill=h||'url(#unk)'};
function draw(){
  for(const p of['head','back','breast','belly','throat','wings','tail','beak'])paint('b-'+p,hexOf(p));
  paint('b-crest',hexOf('crest')||hexOf('head'));
  const w=T.p.wings;paint('b-tips',w?(w.c[1]?w.c[1].h:mix(w.c[0].h,'#000000',.28)):null);
  const lg=hexOf('legs')||'#9a8f85';
  const ly=T.f.legs==='long'?128:72;
  $('#legL').setAttribute('d',`M-8,40 L-12,${ly} M-12,${ly} L-24,${ly+4} M-12,${ly} L-2,${ly+4}`);
  $('#legR').setAttribute('d',`M12,40 L10,${ly} M10,${ly} L-2,${ly+4} M10,${ly} L22,${ly+4}`);
  for(const id of['#legL','#legR'])$(id).style.stroke=lg;
  $('#b-eye').style.fill=hexOf('eye')||'#1b1b1b';
  $('#b-beak').setAttribute('d',BEAK[T.f.beak]||BEAK.short);
  $('#b-tail').setAttribute('d',TAIL[T.f.tail]||TAIL.short);
  $('#b-crest').style.display=(T.f.crest||T.p.crest)?'':'none';
  const z=T.size?SIZE[T.size].s:.9;
  $('#pos').style.transform=`translate(235px,${292-(ly+4)*z}px) scale(${z})`;
  const missing=SCORED.filter(p=>!T.p[p]).length;
  $('#cap').textContent=!has()?'Your bird appears here':missing?'Hatched parts: not described yet':'Fully described';
  $('#sizeL').textContent=T.size?`${SIZE[T.size].n} · ${SIZE[T.size].d}`:'Size: not set';
}
function heard(){
  const out=[];
  for(const p of['beak','crest','head','throat','breast','belly','back','wings','tail','vent','legs','eye']){const t=T.p[p];if(t)out.push(`<li>${t.c.map(c=>`<span class="sw" style="background:${c.h}"></span>`).join('')}<span>${LBL[p]}: ${names(t.c)}</span></li>`)}
  if(T.size)out.push(`<li><span class="dot">↕</span><span>size: ${SIZE[T.size].n}</span></li>`);
  for(const k of['beak','tail','legs'])if(T.f[k])out.push(`<li><span class="dot">✎</span><span>${T.f[k]} ${k}</span></li>`);
  if(T.f.crest!=null)out.push(`<li><span class="dot">✎</span><span>${T.f.crest?'has a crest':'no crest'}</span></li>`);
  return out.join('');
}
const safeUrl=u=>/^https:\/\//.test(u||'')?esc(u):'';
const googleImages=s=>'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(`${s.n} ${s.sci} bird`);
function photoHtml(s){
  const im=s.img;if(!im||!safeUrl(im.url))return'';
  const lic=safeUrl(im.licenseUrl)?`<a href="${safeUrl(im.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(im.license)}</a>`:esc(im.license);
  const src=safeUrl(im.page)?` · <a href="${safeUrl(im.page)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>`:' · Wikimedia Commons';
  return`<figure class="photo"><img src="${safeUrl(im.url)}" alt="Reference photo of a ${esc(s.n)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').remove()"><figcaption>Reference photo of the species, not your sighting.<br>Photo: ${esc(im.author)}${src} · ${lic}</figcaption></figure>`;
}
function renderMatch(){
  const M=$('#mres');
  if(!has()){M.innerHTML=`<h2>Best guess</h2><p class="empty">Describe a bird and I'll compare it against ${SP.length} species in my field guide, from hummingbirds to cranes.</p><h2>Try saying</h2><p class="empty">Colours with body parts, a size from tiny to large, or field marks like a forked tail, eye stripe, casque or heart-shaped face.</p>`;return}
  const r=rank(),a=r[0],pc=v=>Math.round(v*100),i=x=>SP.indexOf(x.s);
  const brk=x=>[x.hasReg?`regex ${pc(x.reg)}`:'',x.hasRag?`RAG ${pc(x.rag)}`:''].filter(Boolean).join(' · ');
  const key=JSON.stringify(T),cl=CL&&CL.key===key?CL:null;
  M.innerHTML=`<h2>Best guess</h2><div class="top">${photoHtml(a.s)}<div class="pct">${pc(a.p)}<small>%</small></div><h3>${a.s.n}</h3><p class="sci">${a.s.sci}</p><span class="meter"><i style="width:${pc(a.p)}%"></i></span><p class="brk">${brk(a)}</p>${a.hits.length?`<p class="hits">Matched in its description: ${a.hits.slice(0,6).map(esc).join(', ')}</p>`:''}<p>${a.s.note}</p><button class="btn" data-sp="${i(a)}">Paint it as this bird</button>
  <a class="btn ghost link" href="${googleImages(a.s)}" target="_blank" rel="noopener noreferrer">See photos on Google</a>
  ${SAMPLE?`<button class="btn ghost" data-claude ${busy?'disabled':''}>${busy?'Claude is checking…':'Double-check with Claude'}</button>`:''}
  ${cl?`<p class="cl"><b>Claude:</b> ${cl.name?esc(cl.name):'none of these'+(cl.sug?`, maybe a ${esc(cl.sug)}`:'')} · ${cl.conf}%</p>`:''}</div>
  <h2>Also possible · tap to paint</h2><ul class="alt">${r.slice(1,5).map(x=>`<li><button data-sp="${i(x)}"><span>${x.s.n}</span><b>${pc(x.p)}%</b><span class="meter"><i style="width:${pc(x.p)}%"></i></span><small>${brk(x)}</small></button></li>`).join('')}</ul>
  <h2>What I heard</h2><ul class="heard">${heard()||'<li class="empty">Nothing I can draw yet.</li>'}</ul>`;
}
async function askClaude(){
  if(!SAMPLE||busy)return;
  busy=true;renderMatch();
  const r=rank().slice(0,6),key=JSON.stringify(T);
  const traits=$('#mres .heard').textContent.replace(/\s+/g,' ').trim();
  const payload={query:T.q.join(' | '),traits,candidates:r.map(x=>({name:x.s.n,sci:x.s.sci,note:x.s.note,marks:x.s.marks}))};
  try{
    const v=await SAMPLE(payload);
    const pick=SP.find(s=>s.n.toLowerCase()===String(v.pick||'').trim().toLowerCase());
    const conf=Math.max(0,Math.min(100,Math.round(+v.confidence||0))),sug=String(v.suggestion||'').slice(0,80),why=String(v.reason||'').slice(0,400);
    CL={name:pick?pick.n:null,sug,conf,key};
    addMsg('b',pick?`Claude's check: ${pick.n} (${conf}% confident). ${why}`:`Claude's check: none of the top ${r.length} fits well${sug?`; it may be a ${sug}`:''} (${conf}% confident). ${why}`);
  }catch(e){
    const c=e&&e.code;
    addMsg('b',c==='rate_limited'?'Claude is busy right now. Try the check again in a minute.':c==='not_granted'?'The smart check isn’t available right now.':'The Claude check didn’t work this time.');
    if(c==='not_granted')SAMPLE=null;
  }
  busy=false;save();renderMatch();
}
function addMsg(who,text,guess){
  LOG.push({who,text,guess});
  const d=document.createElement('div');d.className='m '+who;d.textContent=text;
  if(guess){const g=document.createElement('span');g.className='g';g.textContent=guess;d.appendChild(g)}
  $('#log').appendChild(d);
  d.scrollIntoView({block:'nearest'});
}
function guessLine(){
  const r=rank()[0],pc=Math.round(r.p*100);
  return r.p>=.55?`Looks most like a ${r.s.n.toLowerCase()} (${pc}%).`:`Tell me more. So far it could be a ${r.s.n.toLowerCase()} (${pc}%).`;
}
function refresh(){draw();renderMatch();save()}
function handle(text){
  const t=text.trim();if(!t)return;
  addMsg('u',t);
  const low=t.toLowerCase();
  if(/^(reset|start over|clear|new bird|restart)\b/.test(low)){UNDO.push(JSON.stringify(T));T=blank();addMsg('b','Fresh page. Describe a new bird.');return refresh()}
  if(/^undo\b/.test(low)){undo(true);return}
  const before=JSON.stringify(T),said=apply(parse(t));
  const known=[...new Set(terms(t))].filter(x=>!x.includes('_')&&IDX.idf[x]!==undefined);
  if(said.length||known.length){UNDO.push(before);T.q.push(t)}
  if(said.length)addMsg('b','Drew '+said.join(', ')+'.',guessLine());
  else if(known.length)addMsg('b','I can’t draw that, but I used it to search the field guide.',guessLine());
  else addMsg('b','I couldn’t pick out a bird detail there. Try colours with parts, like “green head”, a size such as tiny or large, or a field mark like “forked tail”.');
  refresh();
}
function undo(fromChat){
  if(!UNDO.length){addMsg('b','Nothing to undo yet.');return save()}
  T=JSON.parse(UNDO.pop());
  addMsg('b','Undone. Back to the previous sketch.',has()?guessLine():'');refresh();
}
function paintSpecies(s){
  UNDO.push(JSON.stringify(T));T=blank();
  for(const p of SCORED)if(s.c[p])T.p[p]={c:s.c[p].map(n=>({n,f:C[n][0],h:C[n][1]})),pr:2};
  if(s.c.crest)T.p.crest={c:[{n:s.c.crest[0],f:C[s.c.crest[0]][0],h:C[s.c.crest[0]][1]}],pr:2};
  T.size=s.z;for(const k in s.f)T.f[k]=s.f[k];if(s.c.crest)T.f.crest=1;
  addMsg('b',`Here’s a full ${s.n.toLowerCase()}. ${s.note}`);refresh();
}

const EX=['The beak is red, the wings are blue, it’s tiny','Bright red all over with a crest','Black and white with a long tail','Huge orange beak and a black body','Green with a red hooked beak','Pink with long legs'];
$('#chips').innerHTML=EX.map(e=>`<button type="button">${e}</button>`).join('');
$('#chips').addEventListener('click',e=>{const b=e.target.closest('button');if(b)handle(b.textContent)});
$('#f').addEventListener('submit',e=>{e.preventDefault();const q=$('#q');handle(q.value);q.value=''});
$('#undo').addEventListener('click',()=>undo());
$('#reset').addEventListener('click',()=>handle('new bird'));
$('#mres').addEventListener('click',e=>{const b=e.target.closest('[data-sp]');if(b)return paintSpecies(SP[+b.dataset.sp]);if(e.target.closest('[data-claude]'))askClaude()});
const wIn=$('#w'),wOut=$('#wv');
const showW=()=>{wIn.value=Math.round(W*100);wOut.textContent=`${Math.round((1-W)*100)}% regex · ${Math.round(W*100)}% RAG`};
wIn.addEventListener('input',()=>{W=wIn.value/100;showW();renderMatch();try{localStorage.setItem('birdsketchW',W)}catch(e){}});
showW();
if(WORKER_URL)SAMPLE=askWorker;
renderMatch();

if(!LOG.length)LOG.push({who:'b',text:'Hi! Describe a bird bit by bit: colours of the beak, head, throat, breast, belly, back, wings, tail or legs, plus its size and shape. I’ll sketch as you go and guess what it is.'});
const saved=LOG;LOG=[];for(const m of saved)addMsg(m.who,m.text,m.guess);
refresh();
})().catch(e=>{console.error(e);const l=document.getElementById('log');if(l)l.textContent='Could not load the bird data. Please refresh.'});
