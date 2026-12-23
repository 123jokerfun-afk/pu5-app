/* НЭГ УТАСНЫ ИЛГЭЭЛТИЙН ДАРААЛАЛ ба 5 ХҮН НЭГ ХАВТАСНЫ 5 СУМ (v234)

   Хэрэглэгчийн асуулт: «1 хавтасны 2 сумыг зэрэг бүртгэж болох уу»,
   «5 сумыг 5 хүн бүртгэх». Нэгжийн (сум/зам) түвшний нэгтгэл зөв
   байсан ч v233 хүртэл НЭГ УТАСНЫ дотор сүүлийн мөр алдагддаг байв:

   1. Илгээх хуулбар утсан дахь объекттой хуваалцдаг байв (_packDB сумыг
      огт хуулдаггүй, үеийн repl/plan-ыг хуваалцдаг). Илгээж байх зуур
      хийсэн бүртгэл илгээлтийн дараах сууриар «сервэрт бий» болж,
      дараагийн илгээлт тэр сумыг алгасдаг — сүүлийн мөр сервэрт хэзээ ч
      очихгүй, өөр утасны шинэчлэлт ирэхэд утаснаас ч алга болно.
   2. Нэг утасны хоёр илгээлт зэрэг явж болдог байв: хуучин транзакц
      шинийнхээ дараа дахин оролдож, сүүлийн бүртгэлийг хуучин
      хуулбараар дардаг.
   3. Хүлээн авсан төлөвийн суурийг ар талд АМЬД DB-ээс тооцдог байв —
      хооронд нь хийсэн товшилт «сервэрт бий» болж алгасагдана.

   Утас бүр ТУСДАА хөтөч, бүгд Node талын нэг «сервэр»-ийг хуваалцана
   (secmerge.js-ийн адил, 4G хоцролттой, транзакц хувилбараар шалгагдана).
   Сервэр нэг утасны дараагийн commit-ийг саатуулж (hold — шалгахаас өмнө,
   holdA — хэрэглэсний дараа, хариу илгээхээс өмнө), эсвэл татгалзаж
   (failN — давхцал) чадна.

   А. Илгээлт сервэрт саатаж байхад дараагийнх нь хүлээнэ (сервэрт хүрэхгүй),
      хүлээж буй хүсэлтүүд нэг илгээлт болно; суллахад сүүлийн хуулбар
      үлдэнэ — зам ба сум.
   Б. Илгээлт хэрэглэгдсэн, хариу ирэхээс өмнө бүртгэл — сум (мөр нэмэх),
      зам (БАЙГАА «сольсон» жагсаалтад нэмэх) — дараагийн илгээлтэд очно.
   В. Өөр утасны шинэчлэлт хүлээн авсны дараа, суурь тооцоохоос өмнө
      товшилт — суурь товшилтоос ӨМНӨХ, товшилт сервэрт очно.
   Г. Гацсан илгээлт (хариу ирэхгүй) — дараагийнх нь _PUSH_WAIT-ийн дараа
      эхэлнэ; гацсан нь сэргэхэд хуучин хуулбараа бичихгүй.
   Д. 5 оролдлого бүгд давхцаж «aborted» — утас өөрөө дахин илгээнэ.
   Е. 5 утас нэг хавтасны 5 сум: бүгд сүлжээтэй / 2 нь сүлжээгүй, 3 нь
      бусдынхыг харахгүй / нэг утас 2 сум дараалан — алдагдал 0.
   Ж. НЭГ сумыг хоёр хүн зэрэг — сүүлд илгээсний сум (мэдэгдэж буй
      хязгаар), бусад сум хөндөгдөхгүй.
   З. Илгээлт явж байхад гарах — гарахын өмнөх илгээлт дараалал хүлээхгүй,
      хуучин нь шинийнхээ дээр бичихгүй. */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const info=(n,d)=>console.log('  ℹ '+n+(d!==undefined?'  — '+d:''));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SEC='ПД-7';

/* ── Хуваалцсан сервэр ── */
const store=new Map();let ver=0;const pages=[];
const off=new Set(),deaf=new Set();
const hold={},holdA={},failN={};const CLOG=[];
const mk=()=>{let r;const p=new Promise(x=>r=x);return {armed:true,hit:false,p,release:r}};
const arm=i=>(hold[i]=mk());      // дараагийн commit-ийг ШАЛГАХААС өмнө саатуулна
const armA=i=>(holdA[i]=mk());    // хэрэглэсний дараа, хариу илгээхээс өмнө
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
  else if(op==='commit'){
    const h=hold[i];
    if(h&&h.armed){h.armed=false;h.hit=true;await Promise.race([h.p,sleep(8000)])}
    stats.tx++;
    let okv=Object.keys(a.reads).every(p=>(store.has(p)?store.get(p).ver:0)===a.reads[p]);
    if(okv&&failN[i]>0){failN[i]--;okv=false}       // өөр утас яг түрүүлсэн мэт
    if(okv)apply(a.writes);else stats.retry++;
    (a.writes||[]).forEach(w=>CLOG.push({i,ok:okv,path:w.path.split('/').pop()}));
    out=okv;
    const hA=holdA[i];
    if(okv&&hA&&hA.armed){hA.armed=false;hA.hit=true;await Promise.race([hA.p,sleep(8000)])}}
  await lat();return JSON.parse(JSON.stringify(out===undefined?null:out));
}
store.set('adminCodes/ALL',{data:{code:'246810'},ver:++ver});
// Сүлжээ дахин орсны дараах сонсогчийн анхны агшин зураг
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
    window.__w=ms=>new Promise(r=>setTimeout(r,ms));
    window.__to=id=>((DB.sw.find(f=>f.id==='SF')||{}).turnouts||[]).find(x=>x.id===id);
    // Сумын бүртгэлд төгсгөлд нь нэг мөр (бодит swPut — бөмбөрөг төгсгөлд)
    window.__put=async c=>{const t=swTurnout();DRM.target=DRM.pos=(t.it||'').length;DRM.vel=0;await swPut(c)};
    window.__ban=0;
    new MutationObserver(()=>{const b=document.getElementById('errBanner');
      if(b&&!b.__c&&/илгээгдээгүй өөрчлөлт/.test(b.textContent)){b.__c=1;window.__ban++}})
      .observe(document.body,{childList:true})});
  return {page,errs}
}
/* Утас: сумын бүртгэлийг нээж chars-ыг төгсгөлд нь нэг нэгээр бүртгэнэ;
   leave — сумын жагсаалт руу гарна; flush — илгээнэ. */
async function swrec(page,o){
  return page.evaluate(async({tid,chars,flush,leave})=>{
    swFolderId='SF';showView('swHomeView');await __w(80);
    openSwRec(tid);await __w(200);
    for(const c of chars){await __put(c);await __w(30+Math.random()*90)}
    if(leave!==false){showView('swHomeView');await __w(120)}
    if(flush!==false){await flushSave(true);await __w(300)}
    const t=__to(tid);return t?t.it:null
  },o);
}
async function flushAll(ph,skip){
  for(let r=0;r<4;r++){
    await Promise.all(ph.map((p,i)=>skip&&skip.has(i)?null:p.page.evaluate(async()=>{try{await flushSave(true)}catch(e){}})));
    await sleep(700);
  }
}
async function settle(ph){
  await flushAll(ph);
  await Promise.all(ph.map(p=>p.page.evaluate(async()=>{await cloudReload(true);await __w(300)})));
}
async function waitHit(h,n){for(let k=0;k<(n||80)&&!h.hit;k++)await sleep(50);return h.hit}
const srvSw=()=>{for(const [k,e] of store){if(!k.startsWith('sections/'+SEC+'/parts/'))continue;
  const d=e.data;if(d.sw&&d.sw.id==='SF')return d.sw}return null};
const srvTo=id=>{const s=srvSw();return s?(s.turnouts||[]).find(t=>t.id===id):null};
const srvIt=()=>{const s=srvSw();const o={};((s&&s.turnouts)||[]).forEach(t=>{o[t.id]=t.it||''});return o};
const srvTrack=tid=>{for(const [k,e] of store){if(!k.startsWith('sections/'+SEC+'/parts/'))continue;
  const d=e.data;if(d.folder){const t=(d.folder.tracks||[]).find(x=>x.id===tid);if(t)return t}}return null};
const srvSec=sid=>{const t=srvTrack('S');return t?(t.sections||[]).find(s=>s.id===sid):null};
const loc=p=>p.page.evaluate(()=>{const o={};(((DB.sw||[]).find(f=>f.id==='SF')||{}).turnouts||[]).forEach(t=>{o[t.id]=t.it||''});return o});
const dirty=p=>p.page.evaluate(()=>!!_dirtyAt());
// Утас бүрд өөр хэв (сум бүр 24 мөр) — хэний бүртгэл хаана орсныг ялгана
const pat=i=>Array.from({length:24},(_,k)=>((k*7+i*3)%5===0?'b':'n')).join('');
const W21='nnnnnnbnnbnn';   // 21-р сум аль хэдийн 12 мөртэй

(async()=>{
const br=await B.launch();
const N=5;const ph=[];
for(let i=0;i<N;i++)ph.push(await phone(br,i));

await ph[0].page.evaluate(async W21=>{
  const ue=(pre,n)=>({id:pre+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  DB.location='Мандал';
  DB.rpt={cls:'3',sec:'7',secName:'ПД-7',season:'хавар',year:'2026',date:'2026-04-01'};
  DB.folders=[{id:'CF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-7',
    tracks:[{id:'S',num:1,kind:'station',sections:[ue('S',1),ue('S',2)]}]}];
  DB.main=[];
  const tu=n=>({id:'W'+n,num:n,station:'Мандал',mak:'Р-65',mark:'1/11',proj:'2764',head:4,slFast:'CZ',it:''});
  const ts=Array.from({length:23},(_,k)=>tu(k+1));
  ts[20].it=W21;
  DB.sw=[{id:'SF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-7',turnouts:ts}];
  activeFolderId='CF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await __w(800)},W21);
await settle(ph);
{const seen=await Promise.all(ph.map(p=>p.page.evaluate(()=>(((DB.sw||[]).find(f=>f.id==='SF')||{}).turnouts||[]).length)));
 ok('5 утас бүгд нэг хавтас (23 сум)-ыг хүлээн авсан',seen.every(n=>n===23),JSON.stringify(seen))}

/* ── А. Нэг утасны давхцсан илгээлт ── */
console.log('\nА1. Зам: 1-р илгээлт (5 дэр) сервэрт саатаж байхад 6-р дэр + 2 илгээх хүсэлт');
await ph[0].page.evaluate(async()=>{
  activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();
  await __w(80);openTrack('S',1);await __w(180);openSection('S1');await __w(160);
  for(let k=0;k<5;k++){await record('normal');await __w(40)}
  clearTimeout(_saveTimer)});
{const H=arm(0);const c0=CLOG.length;
 await ph[0].page.evaluate(()=>{window.__p1=flushSave(true)});
 ok('1-р илгээлт сервэрт саатсан',await waitHit(H));
 await ph[0].page.evaluate(async()=>{await record('bad');clearTimeout(_saveTimer);
   window.__p2=flushSave(true);window.__p3=flushSave(true)});
 await sleep(500);
 {const n=((srvSec('S1')||{}).sleepers||'').length;
  ok('Саатаж байхад 6-р дэр сервэрт хүрээгүй (дараагийн илгээлт хүлээж байна)',n<6,n+' дэр')}
 H.release();
 const r=await ph[0].page.evaluate(async()=>{const a=[await __p1,await __p2,await __p3];await __w(800);
   const s=getTrack('S').sections.find(x=>x.id==='S1');return {a,n:(s.sleepers||[]).length,d:!!_dirtyAt()}});
 const cs=CLOG.slice(c0).filter(x=>x.i===0&&x.path==='p_CF');
 ok('Хүлээж байсан 2 хүсэлт НЭГ илгээлт болсон (нийт 2 commit, давхцалгүй)',cs.length===2&&cs.every(x=>x.ok),JSON.stringify(cs.map(x=>x.ok)));
 ok('3 илгээлт бүгд амжилттай гэж хариулсан',r.a.every(x=>x===true),JSON.stringify(r.a));
 const s=srvSec('S1');const sl=s?s.sleepers:'';
 ok('Сервэрт 6 дэр (сүүлийнх нь b)',sl==='nnnnnb',JSON.stringify(sl));
 ok('Утсанд 6 дэр, «илгээгдээгүй» тэмдэг алга',r.n===6&&!r.d,r.n+' дэр, тэмдэг='+r.d)}

console.log('\nА2. Сум: 1-р илгээлт (23 мөр) сервэрт саатаж байхад 24-р мөр');
await swrec(ph[0].page,{tid:'W1',chars:'n'.repeat(23),leave:false,flush:false});
{const H=arm(0);
 await ph[0].page.evaluate(async()=>{clearTimeout(_saveTimer);window.__p1=flushSave(true)});
 ok('1-р илгээлт сервэрт саатсан',await waitHit(H));
 await ph[0].page.evaluate(async()=>{await __put('b');clearTimeout(_saveTimer);window.__p2=flushSave(true)});
 await sleep(500);
 // 1-р илгээлт хоёр баримттай (зам — хоосон үе цэвэрлэсэн, сум) байж болох
 // тул саатсан нь аль нэг нь; нөгөө нь бичигдэж болно — 24-р мөр л биш
 {const n=((srvTo('W1')||{}).it||'').length;
  ok('Саатаж байхад 24-р мөр сервэрт хүрээгүй (дараагийн илгээлт хүлээж байна)',n<24,n+' мөр')}
 H.release();
 const r=await ph[0].page.evaluate(async()=>{await __p1;await __p2;await __w(800);return {it:__to('W1').it,d:!!_dirtyAt()}});
 const it=(srvTo('W1')||{}).it||'';
 ok('Сервэрт 24 мөр (сүүлийнх нь b)',it==='n'.repeat(23)+'b',it.length+' мөр');
 ok('Утсанд 24 мөр, тэмдэг алга',r.it.length===24&&!r.d,r.it.length+' мөр, тэмдэг='+r.d)}

/* ── Б. Илгээлт хэрэглэгдсэн, хариу ирэхээс өмнө бүртгэл ── */
console.log('\nБ1. Сум: сервэр 5 мөрийг хэрэглээд хариугаа саатуулж байхад 6-р мөр');
await ph[0].page.evaluate(async()=>{showView('swHomeView');await __w(100)});
await swrec(ph[0].page,{tid:'W2',chars:'nnnnn',leave:false,flush:false});
{const H=armA(0);
 await ph[0].page.evaluate(async()=>{clearTimeout(_saveTimer);window.__p1=flushSave(true)});
 ok('Сервэр 5 мөрийг хэрэглээд хариуг саатуулсан',await waitHit(H),((srvTo('W2')||{}).it||'').length+' мөр');
 await ph[0].page.evaluate(async()=>{await __put('b');clearTimeout(_saveTimer)});
 H.release();
 await ph[0].page.evaluate(async()=>{await __p1;await __w(600);await flushSave(true);await __w(600);
   showView('swHomeView');await __w(100)});
 // Өөр утас өөр сумд бүртгэж, шинэчлэлт ирнэ (жинхэнэ нөхцөл)
 await ph[1].page.evaluate(async()=>{await cloudReload(true);await __w(300)});
 await swrec(ph[1].page,{tid:'W23',chars:'nnn'});
 await sleep(1500);
 const it=(srvTo('W2')||{}).it||'';
 const r=await ph[0].page.evaluate(()=>({it:__to('W2').it,d:!!_dirtyAt()}));
 ok('Сервэрт 6 мөр (сүүлийнх нь b)',it==='nnnnnb',it);
 ok('Утсанд 6 мөр (шинэчлэлт ирсний дараа ч), тэмдэг алга',r.it==='nnnnnb'&&!r.d,r.it+', тэмдэг='+r.d)}

console.log('\nБ2. Зам: «сольсон» жагсаалт аль хэдийн байгаа үед хариу ирэхээс өмнө 2-р дэрийг «сольсон»');
await ph[0].page.evaluate(async()=>{
  activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();
  await __w(80);openTrack('S',1);await __w(180);openSection('S1');await __w(160);
  const s=activeSec();s.repl={0:{d:'2026-05-10',o:'ЖД',t:'normal'}};saveDB();clearTimeout(_saveTimer);
  await flushSave(true);await __w(700);
  await record('normal');clearTimeout(_saveTimer)});
ok('1-р дэрийн «сольсон» сервэрт',!!((srvSec('S1')||{}).repl||{})[0]);
{const H=armA(0);
 await ph[0].page.evaluate(()=>{window.__p1=flushSave(true)});
 ok('Сервэр 7 дэрийг хэрэглээд хариуг саатуулсан',await waitHit(H),((srvSec('S1')||{}).sleepers||'').length+' дэр');
 await ph[0].page.evaluate(()=>{activeSec().repl[1]={d:'2026-05-12',o:'ЖД',t:'normal'};saveDB();clearTimeout(_saveTimer)});
 H.release();
 await ph[0].page.evaluate(async()=>{await __p1;await __w(600);await flushSave(true);await __w(600);goHome();await __w(100)});
 await swrec(ph[1].page,{tid:'W23',chars:'b'});
 await sleep(1500);
 const rp=(srvSec('S1')||{}).repl||{};
 const lo=await ph[0].page.evaluate(()=>{const s=getTrack('S').sections.find(x=>x.id==='S1');return {r:Object.keys(s.repl||{}).join(','),d:!!_dirtyAt()}});
 ok('Сервэрт 1, 2-р дэр хоёулаа «сольсон»',!!rp[0]&&!!rp[1],Object.keys(rp).join(','));
 ok('Утсанд хоёулаа, тэмдэг алга',lo.r==='0,1'&&!lo.d,lo.r+', тэмдэг='+lo.d)}

/* ── В. Хүлээн авсны дараа, суурь тооцоохоос өмнө товшилт ── */
console.log('\nВ. Өөр утасны шинэчлэлт хүлээн авмагц (суурь тооцоохоос өмнө) 3-р суманд мөр нэмэх');
await sleep(800);
ok('Эхлэхэд 1-р утас бүгдийг илгээсэн',!(await dirty(ph[0])));
await ph[0].page.evaluate(()=>{
  window.__tapped=0;const orig=window.__origAR=_applyRemote;
  _applyRemote=function(){
    const r=orig.apply(this,arguments);
    // Удаан утсанд дэлгэц зурах зуур хүлээсэн товшилт: шинэ DB дээр,
    // суурийн ар талын тооцоо (setTimeout 0) эхлэхээс ӨМНӨ
    const t=__to('W3');window.__preH=_uHash(JSON.parse(JSON.stringify(t)));
    t.it=(t.it||'')+'b';saveDB();clearTimeout(_saveTimer);
    _applyRemote=orig;window.__tapped=1;return r}});
await swrec(ph[1].page,{tid:'W23',chars:'n'});
{let k=0;while(k++<60&&!(await ph[0].page.evaluate(()=>window.__tapped)))await sleep(50)}
{const r=await ph[0].page.evaluate(async()=>{
   if(!window.__tapped){_applyRemote=window.__origAR;return null}
   await __w(80);
   const base=(_loadUnitHashes()[_partId('s','SF')]||{}).W3;
   const f=await flushSave(true);await __w(600);
   return {baseOk:base===window.__preH,f,it:__to('W3').it,d:!!_dirtyAt()}});
 ok('Шинэчлэлт хүлээн авч, товшилт хийгдсэн',!!r);
 ok('Суурь нь товшилтоос ӨМНӨХ төлөв (тэр агшны хуулбараас)',r&&r.baseOk);
 ok('Товшилт сервэрт очсон',((srvTo('W3')||{}).it||'')==='b',JSON.stringify((srvTo('W3')||{}).it));
 ok('Утсанд үлдсэн, тэмдэг алга',r&&r.it==='b'&&!r.d)}

/* ── Г. Гацсан илгээлт ── */
console.log('\nГ. 1-р илгээлтийн хариу ирэхгүй (гацсан) — 5-р мөр дараагийн илгээлтээр');
await swrec(ph[0].page,{tid:'W4',chars:'nnnn',leave:false,flush:false});
{const H=arm(0);
 await ph[0].page.evaluate(()=>{_PUSH_WAIT=1500;clearTimeout(_saveTimer);window.__p1=flushSave(true)});
 ok('1-р илгээлт сервэрт гацсан',await waitHit(H));
 await ph[0].page.evaluate(async()=>{await __put('b');clearTimeout(_saveTimer);window.__p2=flushSave(true)});
 await sleep(3000);
 const mid=(srvTo('W4')||{}).it||'';
 ok('Хүлээлтийн дараа (1.5 с) 2-р илгээлт гацсаныг хүлээлгүй бичигдсэн',mid==='nnnnb',mid);
 H.release();          // гацсан нь сэргэнэ — транзакц нь дахин оролдоно
 const r=await ph[0].page.evaluate(async()=>{const a=[await __p1,await __p2];await __w(2500);
   _PUSH_WAIT=25000;return {a,it:__to('W4').it,d:!!_dirtyAt(),e:_lastSaveErr}});
 const it=(srvTo('W4')||{}).it||'';
 ok('Сэргэсэн хуучин илгээлт шинийнхээ дээр бичээгүй (5 мөр хэвээр)',it==='nnnnb',it);
 ok('Хуучин нь чимээгүй цуцлагдсан, шинэ нь амжилттай',r.a[0]===false&&r.a[1]===true&&!r.e,JSON.stringify(r.a)+' '+r.e);
 ok('Утсанд 5 мөр, тэмдэг алга',r.it==='nnnnb'&&!r.d,r.it+', тэмдэг='+r.d)}

/* ── Д. Давхцал 5 удаа — өөрөө дахин илгээх ── */
console.log('\nД. Транзакцын 5 оролдлого бүгд давхцаж бүтэлгүйтнэ («aborted»)');
await ph[0].page.evaluate(()=>{window.__fbTxBackoff=60});
failN[0]=5;
{const f=await ph[0].page.evaluate(async()=>{showView('swHomeView');await __w(80);openSwRec('W5');await __w(200);
   for(const c of 'nnb'){await __put(c);await __w(40)}
   showView('swHomeView');await __w(80);return await flushSave(true)});
 ok('Илгээлт бүтэлгүйтсэн (5 оролдлого давхцсан)',f===false&&!failN[0],String(f));
 ok('Энэ агшинд сервэрт алга, утсанд «илгээгдээгүй»',!((srvTo('W5')||{}).it)&&(await dirty(ph[0])));
 let k=0;while(k++<80&&((srvTo('W5')||{}).it||'')!=='nnb')await sleep(100);
 await sleep(900);
 ok('Хэрэглэгч юу ч дараагүй — утас өөрөө дахин илгээсэн',((srvTo('W5')||{}).it||'')==='nnb',JSON.stringify((srvTo('W5')||{}).it));
 ok('«Илгээгдээгүй» тэмдэг арилсан',!(await dirty(ph[0])))}
await ph[0].page.evaluate(()=>{window.__fbTxBackoff=null});
await settle(ph);

/* ── Е. 5 хүн, нэг хавтасны 5 сум ── */
console.log('\nЕ1. Бүгд сүлжээтэй: 1–5-р утас 6–10-р сумыг (сум бүр 24 мөр) нэгэн зэрэг');
let r0=stats.retry;
await Promise.all(ph.map((p,i)=>swrec(p.page,{tid:'W'+(i+6),chars:pat(i)})));
await settle(ph);
{const s=srvIt();
 ph.forEach((_,i)=>ok(`${i+1}-р утасны ${i+6}-р сум бүтэн (24 мөр)`,s['W'+(i+6)]===pat(i),s['W'+(i+6)]));
 info('Транзакц давхцаж дахин оролдсон',String(stats.retry-r0))}
{const L=await Promise.all(ph.map(loc));const want=JSON.stringify(srvIt());
 ok('5 утас бүгд сумдыг сервэртэй ижил харж байна',L.every(x=>JSON.stringify(x)===want),
   JSON.stringify(L.map(x=>[6,7,8,9,10].map(n=>(x['W'+n]||'').length).join('/'))))}

console.log('\nЕ2. 2, 4-р утас сүлжээгүй; 1, 3, 5-р утас бусдынхыг харахгүй — 11–15-р сум зэрэг');
off.add(1);off.add(3);[0,2,4].forEach(i=>deaf.add(i));
r0=stats.retry;
await Promise.all(ph.map((p,i)=>swrec(p.page,{tid:'W'+(i+11),chars:pat(i+5)})));
await flushAll(ph,off);
{const s=srvIt();
 ok('Сүлжээтэй 3 утасны сум (11, 13, 15) сервэрт',s.W11===pat(5)&&s.W13===pat(7)&&s.W15===pat(9),[11,13,15].map(n=>n+':'+s['W'+n].length).join(' '));
 ok('Сүлжээгүй 2 утасны сум (12, 14) хараахан сервэрт алга',!s.W12&&!s.W14)}
[0,2,4].forEach(i=>deaf.delete(i));
off.delete(1);off.delete(3);
for(const i of [1,3]){await ph[i].page.evaluate(()=>window.dispatchEvent(new Event('online')));await resync(i)}
await sleep(400);
await settle(ph);
{const s=srvIt();
 [11,12,13,14,15].forEach(n=>ok(`${n}-р сум бүтэн (${n-10}-р утас${[12,14].includes(n)?', сүлжээгүй байсан':''})`,s['W'+n]===pat(n-6),s['W'+n]));
 ok('6–10-р сум хөндөгдөөгүй (сүлжээгүй утасны хуучин хуулбар дараагүй)',[6,7,8,9,10].every(n=>s['W'+n]===pat(n-6)));
 info('Транзакц давхцаж дахин оролдсон',String(stats.retry-r0))}
{const L=await Promise.all(ph.map(loc));const want=JSON.stringify(srvIt());
 ok('5 утас бүгд ижил харж байна',L.every(x=>JSON.stringify(x)===want))}

console.log('\nЕ3. Бүгд сүлжээтэй: 1-р утас 16, 17-р сум дараалан; 2–4-р утас 18–20; 5-р утас 21-р сумын төгсгөлд');
r0=stats.retry;
await Promise.all([
  (async()=>{await swrec(ph[0].page,{tid:'W16',chars:pat(15),flush:false});await swrec(ph[0].page,{tid:'W17',chars:pat(16)})})(),
  swrec(ph[1].page,{tid:'W18',chars:pat(17)}),
  swrec(ph[2].page,{tid:'W19',chars:pat(18)}),
  swrec(ph[3].page,{tid:'W20',chars:pat(19)}),
  (async()=>{await sleep(900);await swrec(ph[4].page,{tid:'W21',chars:'bnb'})})()
]);
await settle(ph);
{const s=srvIt();
 [16,17,18,19,20].forEach(n=>ok(`${n}-р сум бүтэн (24 мөр — сүүлийн мөр ч)`,s['W'+n]===pat(n-1),s['W'+n]));
 ok('21-р сум (5-р утас төгсгөлд нь 3 мөр нэмсэн)',s.W21===W21+'bnb',s.W21);
 info('Транзакц давхцаж дахин оролдсон',String(stats.retry-r0))}
{const L=await Promise.all(ph.map(loc));const want=JSON.stringify(srvIt());
 ok('5 утас бүгд ижил харж байна',L.every(x=>JSON.stringify(x)===want))}

/* ── Ж. НЭГ сумыг хоёр хүн — мэдэгдэж буй хязгаар ── */
console.log('\nЖ. НЭГ сум (21-р): 1-р утас 2 мөр нэмнэ, 2-р утас 7-р мөрийг «сольсон» — хоёулаа бусдынхыг харахгүй');
deaf.add(0);deaf.add(1);
const before=srvIt();
await Promise.all([
  swrec(ph[0].page,{tid:'W21',chars:'nn'}),
  ph[1].page.evaluate(async()=>{
    swFolderId='SF';showView('swHomeView');openSwRec('W21');await __w(200);
    const t=swTurnout();_swDzIdx=6;_swDzY=2026;_swDzM=5;_swDzD=12;_swDzL=swSlot(t,6).len;
    saveSwDzRepl();
    showView('swHomeView');await __w(120);await flushSave(true)})
]);
await flushAll(ph);
deaf.delete(0);deaf.delete(1);
await settle(ph);
{const t=srvTo('W21');const it=t.it,rp=t.dRepl&&t.dRepl[6];
 const a=it===before.W21+'nn',b=!!rp;
 info('21-р сум','өмнө '+before.W21+' → одоо '+it+(rp?' · 7-р мөр сольсон '+rp.d:' · сольсон тэмдэглэл алга'));
 info('Үр дүн',a&&b?'хоёулангийнх үлдсэн':a?'1-р утасных (мөр) үлдэж, 2-р утасны «сольсон» алга (сүүлд илгээсний)':b?'2-р утасных («сольсон») үлдэж, 1-р утасны 2 мөр алга (сүүлд илгээсний)':'хоёулаа алга?!');
 ok('Аль нэгнийх нь бүтэн үлдсэн',a||b);
 const s=srvIt();
 ok('Бусад 22 сум хөндөгдөөгүй',Object.keys(before).filter(k=>k!=='W21').every(k=>s[k]===before[k]))}

/* ── З. Илгээлт явж байхад гарах ── */
console.log('\nЗ. 2-р утасны илгээлт сервэрт саатаж байхад 3-р мөр нэмээд гарна');
await swrec(ph[1].page,{tid:'W22',chars:'nn',leave:false,flush:false});
{const H=arm(1);
 await ph[1].page.evaluate(()=>{clearTimeout(_saveTimer);window.__p1=flushSave(true)});
 ok('1-р илгээлт сервэрт саатсан',await waitHit(H));
 await ph[1].page.evaluate(async()=>{await __put('b');clearTimeout(_saveTimer);
   window.__dk=_dirtyKey(_sectionCode);_doLogoutCore()});
 await sleep(1500);
 const mid=(srvTo('W22')||{}).it||'';
 ok('Гарахын өмнөх илгээлт дараалал хүлээлгүй бичигдсэн',mid==='nnb',mid);
 H.release();
 await sleep(2500);
 const it=(srvTo('W22')||{}).it||'';
 const r=await ph[1].page.evaluate(()=>({d:localStorage.getItem(window.__dk),v:(document.querySelector('.view.active')||{}).id}));
 ok('Сэргэсэн хуучин илгээлт шинийнхээ дээр бичээгүй',it==='nnb',it);
 ok('Гарсан, тэр хэсгийн «илгээгдээгүй» тэмдэг алга',r.v==='loginView'&&!r.d,r.v+' '+r.d)}

/* ── И. Сумын «… бүртгэл хийж байна» анхааруулга (v235) ── */
console.log('\nИ. 3-р утас 23-р суманд бүртгэж байхад 4, 5-р утас тэр сумыг нээнэ');
{const PK='sections/'+SEC+'/presence/sw_W23',it0=(srvTo('W23')||{}).it||'';
 // З-д 2-р утас 22-р суманд бүртгэж байгаад гарсан — дохио нь үлдэж бусдад
 // 10 минут худал анхааруулга өгдөг байв (гарахад _sectionCode хоосорсон)
 ok('Гарсан утасны сумын дохио устсан (presence/sw_W22)',!store.has('sections/'+SEC+'/presence/sw_W22'),[...store.keys()].filter(k=>/presence/.test(k)).join(','));
 await swrec(ph[2].page,{tid:'W23',chars:'nb',leave:false});
 await sleep(700);
 ok('Бүртгэж буй утас сумын дохио бичсэн (presence/sw_W23)',store.has(PK),[...store.keys()].filter(k=>/presence/.test(k)).join(','));
 const open=(i,tid,ans)=>ph[i].page.evaluate(async({tid,ans})=>{__conf=[];__ans=ans;
   swFolderId='SF';showView('swHomeView');await __w(80);openSwRec(tid);await __w(900);
   const r={conf:__conf.slice(),v:(document.querySelector('.view.active')||{}).id};__ans=true;return r},{tid,ans});
 let r=await open(3,'W23',false);
 ok('Өөр хүн бүртгэж буй сумыг нээхэд анхааруулна (сум, албан тушаал, нэртэй)',
   r.conf.length===1&&/^23-р сум дээр ПД Тест Мастер бүртгэл хийж байна/.test(r.conf[0]),JSON.stringify(r.conf));
 ok('«Болих» дарвал сумын жагсаалт руу буцна',r.v==='swHomeView',r.v);
 r=await open(3,'W2',false);
 ok('Өөр сум (2-р) нээхэд анхааруулахгүй',r.conf.length===0&&r.v==='swRecView',JSON.stringify(r));
 // Сум хооронд шудрахад (22 → 23) мөн анхааруулна
 r=await ph[3].page.evaluate(async()=>{__conf=[];__ans=false;
   swFolderId='SF';showView('swHomeView');await __w(80);openSwRec('W22');await __w(500);
   const c0=__conf.length;_swRecGo(1);await __w(900);
   const r={c0,conf:__conf.slice(),v:(document.querySelector('.view.active')||{}).id};__ans=true;return r});
 ok('22-р сумаас шударч 23-р суманд ороход анхааруулна',r.c0===0&&r.conf.length===1&&/^23-р сум дээр/.test(r.conf[0])&&r.v==='swHomeView',JSON.stringify(r));
 // «Эхлүүлэх» гэвэл үлдэж бүртгэнэ; ижил сум руу дахин ороход (схемийн цонхны дараа гм) дахин асуухгүй
 r=await ph[3].page.evaluate(async()=>{__conf=[];__ans=true;
   swFolderId='SF';showView('swHomeView');await __w(80);openSwRec('W23');await __w(900);
   showView('swRecView');await __w(700);const r={conf:__conf.slice(),v:(document.querySelector('.view.active')||{}).id};
   showView('swHomeView');await __w(300);return r});
 ok('«Эхлүүлэх» — үлдэнэ, ижил сум руу дахин ороход дахин асуухгүй',r.conf.length===1&&r.v==='swRecView',JSON.stringify(r));
 // 3-р утас гарна → дохио устна → анхааруулахгүй
 await ph[2].page.evaluate(async()=>{showView('swHomeView');await __w(600)});
 await sleep(700);
 ok('Сумын бүртгэлээс гарахад дохио устсан',!store.has(PK),[...store.keys()].filter(k=>/presence/.test(k)).join(','));
 r=await open(3,'W23',false);
 ok('Нөгөө нь гарсны дараа анхааруулахгүй',r.conf.length===0&&r.v==='swRecView',JSON.stringify(r));
 // Сум нээлттэй байхад өөр хүн бүртгэж эхэлбэл (бодит цагийн сонсогч) анхааруулна
 await ph[4].page.evaluate(async()=>{__conf=[];__ans=true});
 await swrec(ph[4].page,{tid:'W23',chars:'n',leave:false});
 await sleep(1200);
 const c3=await ph[3].page.evaluate(async()=>{const c=__conf.slice();showView('swHomeView');await __w(300);return c});
 ok('Сум нээлттэй байхад өөр хүн бүртгэж эхэлбэл анхааруулна',c3.length===1&&/^23-р сум дээр/.test(c3[0]),JSON.stringify(c3));
 await ph[4].page.evaluate(async()=>{showView('swHomeView');await __w(500)});
 await sleep(700);
 ok('Замын дохио хөндөгдөөгүй, сумын дохио үлдээгүй',![...store.keys()].some(k=>/presence\/sw_/.test(k)),[...store.keys()].filter(k=>/presence/.test(k)).join(','));
 const it=(srvTo('W23')||{}).it||'';
 ok('23-р сумын бүртгэл (3-р утас nb + 5-р утас n) хадгалагдсан',it===it0+'nbn',it0+' → '+it)}

{const ban=await Promise.all(ph.map(p=>p.page.evaluate(()=>window.__ban)));
 info('«Илгээгдээгүй + үүлэнд шинэ» баннер (утас бүрээр)',JSON.stringify(ban));
 const conf=await Promise.all(ph.map(p=>p.page.evaluate(()=>window.__conf.filter(m=>/бүртгэл хийж байна/.test(m)).length)));
 info('«… бүртгэл хийж байна» анхааруулга (утас бүрээр)',JSON.stringify(conf))}
info('Сервэрийн статистик',JSON.stringify(stats));
// Д хэсгийн «aborted» нь зориуд үүсгэсэн (давхцал) — бусад алдаа байх ёсгүй
const bad=[].concat(...ph.map(p=>p.errs)).filter(e=>!/ERR_REQUEST_RANGE|favicon|permission|gstatic|Failed to load resource|unavailable|сүлжээгүй|aborted/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,4)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.stack||e.message);process.exit(1)});
