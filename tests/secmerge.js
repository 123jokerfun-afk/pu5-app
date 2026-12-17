/* ҮЕ ТҮВШНИЙ НЭГТГЭЛ (v233) — нэг зам/км-ийг хоёр хүн хувааж бүртгэх.

   v232 хүртэл үүлэнд нэгтгэх хамгийн жижиг нэгж нь зам (км) байсан тул
   нэг замын ӨӨР үеүдэд хоёр хүн зэрэг бүртгэхэд сүүлд илгээсэн нь бүх
   замыг дарж, нөгөөгийн бүртгэл бүхэлдээ алга болдог байв. Км-ийн баримт
   (m_) бүр энгийн багцаар бичигддэг байсан. Одоо хоёулаа нэг нэгжийг
   өөрчилсөн үед үе бүрээр нэгтгэнэ (_mergeSecs, үеийн суурь sg_secs).

   Утас бүр ТУСДАА хөтөч, бүгд Node талын нэг «сервэр»-ийг хуваалцана
   (concur.js-ийн адил, 4G хоцролттой, транзакц хувилбараар шалгагдана).
   Нэмэлт: утсыг «сүлжээгүй» (бүх хүсэлт алдаа) эсвэл «дүлий» (бусдын
   шинэчлэлт ирэхгүй — илгээгдээгүй ажилтай утсанд байнга тохиолддог)
   болгож болно.

   1. Нэг км-ийг хоёр хүн: нэг нь эхнээс, нөгөө нь ухарч — алдагдал 0.
   2. Нэг нь сүлжээгүй (км) — сүлжээ ормогц хоёулангийнх үлдэнэ.
   3. Нөгөөгийн дохио хүчингүй болсны дараа замаас гарч хоосон үе
      цэвэрлэхэд нөгөө хүний бүртгэлтэй үе устахгүй.
   4. Яг нэг үед хоёулаа — сүүлд илгээсний үе (мэдэгдэж буй хязгаар),
      бусад үе хоёулангийнх.
   5. Ухарч үе нээх (дэрийн дарааллыг эргүүлэх) нь «өөрчлөлт» биш —
      нөгөө хүний тэр үед хийсэн бүртгэлийг дарахгүй.
   6. Хоёр захаас шинэ үе нэмэх — хоёулаа зөв байрандаа.
   7. Бүртгэх тохиргоо (замын толгой) ба үеийн бүртгэл — хоёулаа үлдэнэ.
   8. Үеийн суурь алга (localStorage дүүрсэн гм) — хуучнаараа, алдаагүй. */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const info=(n,d)=>console.log('  ℹ '+n+(d!==undefined?'  — '+d:''));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SEC='ПД-7';

/* ── Хуваалцсан сервэр ── */
const store=new Map();let ver=0;const pages=[];
const off=new Set(),deaf=new Set();
const lat=()=>sleep(15+Math.random()*100);
const kids=p=>{const pre=p+'/';return [...store.keys()].filter(k=>k.startsWith(pre)&&!k.slice(pre.length).includes('/'))};
const stats={tx:0,retry:0,batch:0};
function fan(chg){
  pages.forEach((p,i)=>{
    if(off.has(i))return;
    const c=chg.filter(x=>!(deaf.has(i)&&x.path.includes('/parts/')));
    if(!c.length)return;
    const cc=JSON.parse(JSON.stringify(c));
    lat().then(()=>p.evaluate(c=>window.__fbPush&&window.__fbPush(c),cc)).catch(()=>{})})
}
function apply(ops){
  const chg=[],now=Date.now();
  ops.forEach(o=>{
    if(o.op==='delete'){if(store.has(o.path)){store.delete(o.path);chg.push({path:o.path,data:null})}return}
    const cur=o.merge&&store.has(o.path)?store.get(o.path).data:{};
    const d=Object.assign({},cur,o.v,{updatedAt:{__ts:now}});
    if(o.v&&o.v.u!==undefined)d.u={__ts:now};
    store.set(o.path,{data:d,ver:++ver});chg.push({path:o.path,data:d})});
  if(chg.length)fan(chg);
}
async function srv(i,op,a){
  if(off.has(i)){await sleep(20);throw new Error('unavailable (сүлжээгүй)')}
  await lat();
  if(off.has(i))throw new Error('unavailable (сүлжээгүй)');
  let out;
  if(op==='get'){const e=store.get(a.path);out=e?{exists:true,data:e.data,ver:e.ver}:{exists:false,ver:0}}
  else if(op==='list')out=kids(a.path).map(k=>({path:k,data:store.get(k).data}));
  else if(op==='batch'){stats.batch++;apply(a.ops);out=true}
  else if(op==='commit'){stats.tx++;
    const okv=Object.keys(a.reads).every(p=>(store.has(p)?store.get(p).ver:0)===a.reads[p]);
    if(okv)apply(a.writes);else stats.retry++;out=okv}
  await lat();return JSON.parse(JSON.stringify(out===undefined?null:out));
}
store.set('adminCodes/ALL',{data:{code:'246810'},ver:++ver});
// Сүлжээ дахин орсны дараах сонсогчийн анхны агшин зураг (жинхэнэ Firestore
// дахин холбогдоход одоогийн төлөвийг илгээдэг)
async function resync(i){
  const pre='sections/'+SEC+'/parts/';
  const have=await pages[i].evaluate(pre=>Object.keys(window.__fbStore||{}).filter(k=>k.startsWith(pre)),pre);
  const chg=[...store.keys()].filter(k=>k.startsWith(pre)).map(k=>({path:k,data:store.get(k).data}))
    .concat(have.filter(k=>!store.has(k)).map(k=>({path:k,data:null})));
  await pages[i].evaluate(c=>window.__fbPush&&window.__fbPush(c),JSON.parse(JSON.stringify(chg)));
}

async function phone(br,i){
  const {page,errs}=await B.newPage(br,B.DEVICES[i%3]);
  await page.exposeFunction('__fbSrv',(op,a)=>srv(i,op,a));
  pages[i]=page;
  await B.login(page,SEC);
  await page.evaluate(()=>{window.__conf=[];window.__ans=true;
    window.appConfirm=m=>{__conf.push(m);return Promise.resolve(window.__ans)};
    window.__ty=s=>typeof s.sleepers==='string'?s.sleepers:(s.sleepers||[]).map(x=>_SLMAP[x.type]||'?').join('');
    // «Илгээгдээгүй өөрчлөлт … үүлэн дээр ч шинэ» баннер хэдэн удаа гарсан
    window.__ban=0;
    new MutationObserver(()=>{const b=document.getElementById('errBanner');
      if(b&&!b.__c&&/илгээгдээгүй өөрчлөлт/.test(b.textContent)){b.__c=1;window.__ban++}})
      .observe(document.body,{childList:true})});
  return {page,errs}
}
/* Утас: замыг нээж (rev — ухарч) plan-ын үе бүрт бүртгэнэ; leave — замаас
   гарна (хоосон үе цэвэрлэгдэнэ); дараа нь илгээнэ. Утсан дахь замыг буцаана. */
async function rec(page,o){
  return page.evaluate(async({tid,km,rev,plan,leave,flush})=>{
    const w=ms=>new Promise(r=>setTimeout(r,ms));
    if(km){openMainKmList();await w(150)}
    else{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();await w(80)}
    openTrack(tid,1);if(rev){_revTrk[tid]=1;renderTrackView()}await w(180);
    for(const [sid,types] of plan){
      openSection(sid);await w(160);
      for(const tp of types){await record(tp);await w(30+Math.random()*90)}
    }
    if(leave!==false){goHome();await w(120)}
    if(flush!==false){await flushSave(true);await w(300)}
    const t=getTrack(tid);
    return t?t.sections.map(s=>s.id+':'+__ty(s)):null
  },o);
}
async function flushAll(ph){
  for(let r=0;r<4;r++){
    await Promise.all(ph.map(p=>p.page.evaluate(async()=>{try{await flushSave(true)}catch(e){}})));
    await sleep(700);
  }
}
async function settle(ph){
  await flushAll(ph);
  await Promise.all(ph.map(p=>p.page.evaluate(async()=>{await cloudReload(true);await new Promise(r=>setTimeout(r,300))})));
}
const M={normal:'n',bad:'b',tbd:'t',bad_tbd:'x'};
const sl=s=>typeof s.sleepers==='string'?s.sleepers:(s.sleepers||[]).map(x=>M[x.type]).join('');
const srvTrack=tid=>{
  for(const [k,e] of store){if(!k.startsWith('sections/'+SEC+'/parts/'))continue;
    const d=e.data;
    if(d.folder){const t=(d.folder.tracks||[]).find(x=>x.id===tid);if(t)return t}
    if(d.mk&&d.mk.id===tid)return d.mk}
  return null};
const secs=tid=>{const t=srvTrack(tid);return t?t.sections.map(s=>s.id+':'+sl(s)):null};
const rep=(tp,n)=>Array(n).fill(tp);
const T=['normal','tbd','normal','normal','bad','normal','bad_tbd','normal'];
const pat=(n,seed)=>Array.from({length:n},(_,k)=>T[(k*5+seed*3)%T.length]);
const ch=a=>a.map(x=>M[x]).join('');
const rch=a=>a.slice().reverse().map(x=>M[x]).join('');   // ухарч бүртгэсэн үеийн жинхэнэ дараалал

(async()=>{
const br=await B.launch();
const N=5;const ph=[];
for(let i=0;i<N;i++)ph.push(await phone(br,i));

await ph[0].page.evaluate(async()=>{
  const L={n:'normal',b:'bad',t:'tbd',x:'bad_tbd'};
  const ue=(pre,n,s)=>({id:pre+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',
    sleepers:(s||'').split('').filter(Boolean).map(c=>({type:L[c],ts:0}))});
  const st=(id,num,ns,fill)=>({id,num,kind:'station',sections:ns.map(n=>ue(id,n,(fill||{})[n]))});
  DB.location='Мандал';
  DB.rpt={cls:'3',sec:'7',secName:'ПД-7',season:'хавар',year:'2026',date:'2026-04-01'};
  DB.folders=[{id:'CF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-7',
    tracks:[st('S',1,[1,2,3,4]),st('U',2,[1,2,3]),st('V',3,[3,4,5],{4:'nn'}),
            st('W',4,[1,2,3],{2:'nnnnn'}),st('X',5,[1,2,3]),st('Y',6,[1,2,3])]}];
  const km=(id,num,n)=>({id,num,kind:'main',mat:'wood',note:'',sections:Array.from({length:n},(_,k)=>ue(id+'u',k+1))});
  DB.main=[km('K1',201,6),km('K2',202,4)];DB.sw=[];
  activeFolderId='CF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await new Promise(r=>setTimeout(r,800))});
await settle(ph);
{const seen=await Promise.all(ph.map(p=>p.page.evaluate(()=>({f:(DB.folders.find(f=>f.id==='CF')||{tracks:[]}).tracks.length,m:DB.main.length}))));
 ok('Бүх утас паспорт (6 зам), гол зам (2 км)-ыг хүлээн авсан',seen.every(s=>s.f===6&&s.m===2),JSON.stringify(seen))}
{const rs=await ph[1].page.evaluate(()=>{const b=_loadSecBase();return Object.keys(b).filter(k=>/^(p|m)_/.test(k)).sort()});
 ok('Үеийн суурь (sg_secs) нэвтрэлт/хүлээн авалтаар бүрдсэн — паспорт, км бүр',
   rs.includes('p_CF')&&rs.includes('m_K1')&&rs.includes('m_K2'),JSON.stringify(rs))}

/* ── 1. Нэг км-ийг хоёр хүн хувааж (бодит цагт бие биеийнхээ шинэчлэлтийг авна).
   Гол замд ухрах горим байхгүй (isRevTrack) — 2-р утас сүүлийн үеэс эхэлж
   үе бүрийг эхнээс нь бүртгэнэ. ── */
console.log('\n1. Нэг км (201): 1-р утас 1→3-р үе, 2-р утас 6→4-р үе, зэрэг');
const a1=pat(24,1),b1=pat(24,2).map(x=>x==='normal'?'bad':x);
let r1=await Promise.all([
  rec(ph[1].page,{tid:'K1',km:1,plan:[['K1u1',a1.slice(0,8)],['K1u2',a1.slice(8,16)],['K1u3',a1.slice(16,24)]]}),
  rec(ph[2].page,{tid:'K1',km:1,plan:[['K1u6',b1.slice(0,8)],['K1u5',b1.slice(8,16)],['K1u4',b1.slice(16,24)]]})]);
await settle(ph);
{const got=secs('K1');
 const exp=['K1u1:'+ch(a1.slice(0,8)),'K1u2:'+ch(a1.slice(8,16)),'K1u3:'+ch(a1.slice(16,24)),
   'K1u4:'+ch(b1.slice(16,24)),'K1u5:'+ch(b1.slice(8,16)),'K1u6:'+ch(b1.slice(0,8))];
 const lost=48-(got||[]).map(x=>x.split(':')[1]).join('').length;
 ok('Км 201: 48 дэр бүгд сервэрт, үе бүр өөрийн хүнийх, дараалал 1→6 (алдагдал '+lost+')',JSON.stringify(got)===JSON.stringify(exp),JSON.stringify({got,exp}))}
{const v=await Promise.all(ph.map(p=>p.page.evaluate(()=>{const t=DB.main.find(x=>x.id==='K1');return t.sections.map(s=>(s.sleepers||[]).length).join(',')})));
 ok('Таталтын дараа 5 утас бүгд 6 үеийг 8-аар харна',v.every(x=>x==='8,8,8,8,8,8'),JSON.stringify(v))}
{const w=await Promise.all([1,2].map(i=>ph[i].page.evaluate(()=>__conf.filter(m=>/бүртгэл хийж байна/.test(m)).length)));
 ok('Зэрэг бүртгэх анхааруулга гарсан (хориглохгүй)',w.some(n=>n>0),JSON.stringify(w))}

/* ── 2. Нэг нь сүлжээгүй ── */
console.log('\n2. Км 202: 3-р утас сүлжээгүй 1–2-р үе, 4-р утас сүлжээтэй 4→3-р үе ухарч');
off.add(3);
const a2=pat(16,3),b2=rep('bad',16);
let r2=await Promise.all([
  rec(ph[3].page,{tid:'K2',km:1,plan:[['K2u1',a2.slice(0,8)],['K2u2',a2.slice(8,16)]]}),
  rec(ph[4].page,{tid:'K2',km:1,rev:1,plan:[['K2u4',b2.slice(0,8)],['K2u3',b2.slice(8,16)]]})]);
await flushAll([ph[4]]);
{const d=await ph[3].page.evaluate(()=>({dirty:!!_dirtyAt(),err:_lastSaveErr||''}));
 const s=secs('K2');
 ok('Сүлжээгүй утасны ажил үүлэнд хүрээгүй (илгээгдээгүй тэмдэгтэй), сервэрт зөвхөн 4-р утасных',
   d.dirty&&/unavailable/.test(d.err)&&JSON.stringify(s)===JSON.stringify(['K2u3:bbbbbbbb','K2u4:bbbbbbbb']),JSON.stringify({d,s}))}
// Сүлжээ орлоо: online үйл явдал (апп өөрөө илгээнэ), дараа нь сонсогчийн агшин зураг
off.delete(3);
await ph[3].page.evaluate(async()=>{dispatchEvent(new Event('online'));await new Promise(r=>setTimeout(r,1500))});
await resync(3);await sleep(600);
await settle(ph);
{const got=secs('K2');
 const exp=['K2u1:'+ch(a2.slice(0,8)),'K2u2:'+ch(a2.slice(8,16)),'K2u3:bbbbbbbb','K2u4:bbbbbbbb'];
 ok('Сүлжээ ормогц хоёулангийнх үлдсэн: 32 дэр, дараалал 1→4',JSON.stringify(got)===JSON.stringify(exp),JSON.stringify({got,exp}))}
{const v=await ph[3].page.evaluate(()=>({d:!!_dirtyAt(),k:DB.main.find(x=>x.id==='K2').sections.map(s=>(s.sleepers||[]).length).join(',')}));
 ok('Сүлжээгүй байсан утас илгээгдээгүй ажилгүй, 4 үеийг бүгдийг харна',!v.d&&v.k==='8,8,8,8',JSON.stringify(v))}

/* ── 3. Өртөөний зам: ухарч бүртгэсэн үеэс гарах + хоосон үе цэвэрлэх ──
   2-р утас 4-р үеийг ухарч бүртгээд (эргүүлсэн rw хувилбар нь бүтнээрээ
   илгээгдсэн) үедээ үлдэнэ; хооронд 1-р утас 1-р үед бүртгэнэ; дараа нь
   2-р утас гарна — жинхэнэ дараалалд эргүүлсэн нь сервэрт очих ёстой
   (агуулга ижил ч сервэрийн эргүүлсэн хуулбар үлдвэл админы нэгтгэлд
   дараалал урвуу). Эцэст нь 1-р утас нөгөөгийн дохио хүчингүй болсны дараа
   замаас гарч хоосон үеүдийг цэвэрлэнэ. */
console.log('\n3. Зам 1: 4-р үе ухарч (2-р утас), 1-р үе эхнээс (1-р утас)');
const p3=['bad','bad_tbd','bad','tbd','bad','normal'];
deaf.add(2);
await ph[2].page.evaluate(async(p3)=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
  activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();await w(80);
  openTrack('S',1);_revTrk['S']=1;renderTrackView();await w(180);openSection('S4');await w(160);
  for(const tp of p3){await record(tp);await w(50)}
  await w(2300)},p3);
{const s=(srvTrack('S').sections.find(x=>x.id==='S4'))||{};
 ok('2-р утасны эргүүлсэн (rw) 4-р үе бүтнээрээ сервэрт',!!s.rw&&sl(s)===ch(p3),JSON.stringify({rw:s.rw,s:sl(s)}))}
await rec(ph[1].page,{tid:'S',plan:[['S1',rep('normal',6)]],leave:false});
await ph[2].page.evaluate(async()=>{goHome();await new Promise(r=>setTimeout(r,150));await flushSave(true);await new Promise(r=>setTimeout(r,400))});
{const t=srvTrack('S'),s=t.sections.find(x=>x.id==='S4')||{},s1=t.sections.find(x=>x.id==='S1')||{};
 ok('Үеэс гарахад жинхэнэ дараалал сервэрт (rw-гүй), 1-р утасны 1-р үе хэвээр',
   !s.rw&&sl(s)===rch(p3)&&sl(s1)==='nnnnnn',JSON.stringify({rw:s.rw||0,s4:sl(s),s1:sl(s1)}))}
deaf.delete(2);
{const r=await ph[1].page.evaluate(async()=>{const busy=_presBusy('S');_presSeen={};
   goHome();await new Promise(r=>setTimeout(r,150));await flushSave(true);await new Promise(r=>setTimeout(r,400));
   return {busy,loc:getTrack('S').sections.map(s=>s.id)}});
 ok('Нөгөө нь бүртгэж байхад (дохиотой) хоосон үе цэвэрлэхгүй байх ёстой',r.busy,JSON.stringify(r))}
await settle(ph);
{const got=secs('S');
 ok('Дохио хүчингүй болсны дараа: хоосон 2, 3-р үе устсан, 2-р утасны 4-р үе үлдсэн',
   JSON.stringify(got)===JSON.stringify(['S1:nnnnnn','S4:'+rch(p3)]),JSON.stringify(got))}

/* ── 4. Яг нэг үед хоёулаа ── */
console.log('\n4. Зам 2: 1-р утас 1, 2-р үе; 2-р утас 3, 2-р үе — 2-р үе хоёулаа');
deaf.add(1);deaf.add(2);
let r4=await Promise.all([
  rec(ph[1].page,{tid:'U',plan:[['U1',rep('normal',4)],['U2',rep('normal',5)]]}),
  rec(ph[2].page,{tid:'U',plan:[['U3',rep('bad',4)],['U2',rep('bad',5)]]})]);
await flushAll(ph);
const loc4=await Promise.all([1,2].map(i=>ph[i].page.evaluate(()=>{const t=getTrack('U');return __ty(t.sections.find(s=>s.id==='U2'))})));
deaf.delete(1);deaf.delete(2);
await settle(ph);
{const got=secs('U'),u2=(got||[]).find(x=>x.startsWith('U2:'));
 ok('Өөр үеүд хоёулангийнх үлдсэн (1-р үе, 3-р үе)',got&&got.includes('U1:nnnn')&&got.includes('U3:bbbb'),JSON.stringify(got));
 ok('Нэг үед хоёулаа: аль нэгнийх нь үе бүтнээрээ (холилдохгүй) — сүүлд илгээсний',
   !!u2&&loc4.includes(u2.split(':')[1]),JSON.stringify({u2,loc4}))}

/* ── 5. Ухарч үе нээх (эргүүлэлт) нь өөрчлөлт биш ── */
console.log('\n5. Зам 4: 1-р утас 2-р үед 3 дэр нэмнэ; 2-р утас тэр үеийг ухарч нээгээд гарна');
deaf.add(2);
await rec(ph[1].page,{tid:'W',plan:[['W2',rep('bad',3)]]});
{const r=await ph[2].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
   activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();await w(80);
   openTrack('W',1);_revTrk['W']=1;renderTrackView();await w(180);
   openSection('W2');await w(2300);                 // эргүүлсэн (rw) хувилбар илгээгдэнэ
   const sent=!_dirtyAt(),rw=activeSec().rw||0,walk=__ty(activeSec());
   goHome();await w(150);await flushSave(true);await w(400);
   return {sent,rw,walk}});
 ok('2-р утас үеийг ухарч нээж, эргүүлсэн хувилбараа илгээсэн',r.sent&&r.rw===1&&r.walk==='nnnnn',JSON.stringify(r))}
deaf.delete(2);
await settle(ph);
{const got=secs('W');
 // 1, 3-р үе хоосон — 1-р утас замаас гарахад цэвэрлэсэн (2-р утас тэнд
 // бүртгээгүй тул дохио байхгүй)
 ok('1-р утасны нэмсэн 3 дэр үлдсэн — эргүүлэлт «өөрчлөлт» болоогүй',
   JSON.stringify(got)===JSON.stringify(['W2:nnnnnbbb']),JSON.stringify(got))}

/* ── 6. Хоёр захаас шинэ үе ── */
console.log('\n6. Зам 3 (3–5-р үе): 1-р утас 5-р үеэс цааш (6-р үе), 2-р утас 3-р үеэс ухарч (2-р үе)');
deaf.add(1);deaf.add(2);
let r6=await Promise.all([
  ph[1].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
    activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();await w(80);
    openTrack('V',1);await w(180);openSection('V5');await w(160);
    for(let k=0;k<2;k++){await record('normal');await w(60)}
    navNextSection();await w(200);
    for(let k=0;k<2;k++){await record('tbd');await w(60)}
    const lab=activeSec().label;goHome();await w(120);await flushSave(true);await w(300);return lab}),
  ph[2].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
    activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();await w(80);
    openTrack('V',1);_revTrk['V']=1;renderTrackView();await w(180);openSection('V3');await w(160);
    for(let k=0;k<2;k++){await record('bad');await w(60)}
    navNextSection();await w(200);
    for(let k=0;k<2;k++){await record('bad_tbd');await w(60)}
    const lab=activeSec().label;goHome();await w(120);await flushSave(true);await w(300);return lab})]);
await flushAll(ph);
deaf.delete(1);deaf.delete(2);
await settle(ph);
{const t=srvTrack('V'),got=t.sections.map(s=>s.label+':'+sl(s));
 ok('Хоёр захын шинэ үе хоёулаа зөв байрандаа (2 · 3 · 4 · 5 · 6)',
   JSON.stringify(got)===JSON.stringify(['2-р үе:xx','3-р үе:bb','4-р үе:nn','5-р үе:nn','6-р үе:tt']),JSON.stringify({got,r6}))}

/* ── 7. Бүртгэх тохиргоо (замын толгой) ба үеийн бүртгэл ── */
console.log('\n7. Зам 5: 2-р утас 1-р үед бүртгэнэ, 1-р утас замын бүртгэх тохиргоог өөрчилнө');
deaf.add(1);deaf.add(2);
await rec(ph[2].page,{tid:'X',plan:[['X1',rep('normal',4)]]});
await ph[1].page.evaluate(async()=>{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;
  _rcSaveFor('X',{m:'APC',s:'CZ',a:''});await flushSave(true);await new Promise(r=>setTimeout(r,400))});
await flushAll(ph);
deaf.delete(1);deaf.delete(2);
await settle(ph);
{const t=srvTrack('X');
 ok('Тохиргоо (1-р утас) ба 1-р үеийн 4 дэр (2-р утас) хоёулаа үлдсэн',
   t&&t.rc&&t.rc.m==='APC'&&t.rc.s==='CZ'&&sl(t.sections[0])==='nnnn',JSON.stringify(t&&{rc:t.rc,s:t.sections.map(sl)}))}

/* ── 8. Үеийн суурь алга ── */
console.log('\n8. Зам 6: 2-р утасны үеийн суурь алга (localStorage дүүрсэн гм)');
deaf.add(1);deaf.add(2);
await rec(ph[1].page,{tid:'Y',plan:[['Y1',rep('normal',3)]]});
await ph[2].page.evaluate(()=>{localStorage.removeItem(_secsKey())});
await rec(ph[2].page,{tid:'Y',plan:[['Y3',rep('bad',3)]]});
await flushAll(ph);
deaf.delete(1);deaf.delete(2);
await settle(ph);
{const got=secs('Y');
 // v232-ын адил: сүүлд илгээсний зам бүхэлдээ (1-р утас аль хэдийн гарсан
 // тул дохиогүй — 2-р утас хоосон 1, 2-р үеийг цэвэрлэсэн; 1-р утасны 1-р
 // үе ч дарагдана). Үеийн сууриа алдсан утас хуучин суурьтай нэгтгэж буруу
 // шийдвэр гаргахгүй байгааг л батална.
 ok('Суурьгүй үед хуучнаараа (сүүлд илгээсний зам бүхэлдээ), алдаа гарахгүй',
   JSON.stringify(got)===JSON.stringify(['Y3:bbb']),JSON.stringify(got))}
{const rs=await ph[2].page.evaluate(()=>!!(_loadSecBase()['p_CF']||{})['Y']);
 ok('Дараагийн илгээлтээр үеийн суурь дахин бүрдсэн',rs)}

/* ── 9. Санах ой дүүрсэн ── */
console.log('\n9. Утасны санах ой дүүрсэн: үеийн суурь гол өгөгдлийг шахаж гаргахгүй');
{const r=await ph[2].page.evaluate(()=>{
   const P=Storage.prototype,orig=P.setItem,ob=window._errBanner;let thrown=0,banner=0;
   const hasSecs=()=>{for(let i=0;i<localStorage.length;i++)if((localStorage.key(i)||'').startsWith('sg_secs_'))return true;return false};
   const had=hasSecs();
   window._errBanner=function(){banner++};_lsWarnAt=0;
   // Үеийн суурь байгаа цагт гол өгөгдөл «багтахгүй»
   P.setItem=function(k,v){if(k===_lsKey()&&hasSecs()){thrown++;throw new DOMException('ТЕСТ-ДҮҮРСЭН','QuotaExceededError')}return orig.call(this,k,v)};
   try{const p=_packDB(DB);_lsWrite(p);
     return {had,thrown,banner,gone:!hasSecs(),same:localStorage.getItem(_lsKey())===JSON.stringify(p)}}
   finally{P.setItem=orig;window._errBanner=ob;_lsWarnAt=0}});
 ok('Үеийн суурийг хаяж гол өгөгдлийг хадгалсан, анхааруулгагүй',
   r.had&&r.thrown===1&&r.gone&&r.same&&r.banner===0,JSON.stringify(r))}
{const n0=ph[2].errs.length;
 const r=await ph[2].page.evaluate(()=>{
   const P=Storage.prototype,orig=P.setItem,ob=window._errBanner;let banner=0;
   window._errBanner=function(){banner++};_lsWarnAt=0;
   P.setItem=function(k,v){if(k===_lsKey())throw new DOMException('ТЕСТ-ДҮҮРСЭН','QuotaExceededError');return orig.call(this,k,v)};
   try{_lsWrite(_packDB(DB));return {banner}}finally{P.setItem=orig;window._errBanner=ob;_lsWarnAt=0}});
 await new Promise(r=>setTimeout(r,300));
 // Санаатай үүсгэсэн алдааны бичлэгийг доорх «Консолд алдаа алга»-аас хасна
 for(let i=ph[2].errs.length-1;i>=n0;i--)if(/Утсанд хадгалж чадсангүй|ТЕСТ-ДҮҮРСЭН/.test(ph[2].errs[i]))ph[2].errs.splice(i,1);
 ok('Хаях суурь байхгүй үед жинхэнэ дүүрэлтийг хуучнаараа мэдэгдэнэ',r.banner===1,JSON.stringify(r))}
// Суурь хаясны дараа энгийн бүртгэл, илгээлт хэвийн; суурь дахин бүрдэнэ
await rec(ph[2].page,{tid:'Y',plan:[['Y3',rep('normal',2)]]});
await flushAll(ph);await settle(ph);
{const got=secs('Y');
 ok('Суурь хаясны дараах бүртгэл сервэрт хүрсэн',JSON.stringify(got)===JSON.stringify(['Y3:bbbnn']),JSON.stringify(got))}
{const rs=await ph[2].page.evaluate(()=>!!(_loadSecBase()['p_CF']||{})['Y']);
 ok('Үеийн суурь дахин бүрдсэн',rs)}

/* ── Нийт ── */
{const rw=[];for(const [k,e] of store){if(!k.startsWith('sections/'+SEC+'/parts/'))continue;const d=e.data;
   const ts=d.folder?d.folder.tracks:d.mk?[d.mk]:[];(ts||[]).forEach(t=>(t.sections||[]).forEach(s=>{if(s.rw)rw.push(t.id+'/'+s.id)}))}
 ok('Бүгд замаас гарсны дараа сервэрт ухраасан (rw) үе үлдээгүй',rw.length===0,rw.join(','))}
{const ban=await Promise.all(ph.map(p=>p.page.evaluate(()=>window.__ban)));
 info('«Илгээгдээгүй + үүлэнд шинэ» баннер (утас бүрээр)',JSON.stringify(ban))}
info('Сервэрийн статистик',JSON.stringify(stats));
const bad=[].concat(...ph.map(p=>p.errs)).filter(e=>!/ERR_REQUEST_RANGE|favicon|permission|gstatic|Failed to load resource|unavailable|сүлжээгүй/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,4)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.stack||e.message);process.exit(1)});
