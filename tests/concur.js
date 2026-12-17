/* ОЛОН УТАС ЗЭРЭГ БҮРТГЭХ — бодит нөхцөлтэй ойр туршилт.

   Утас бүр ТУСДАА хөтөч (өөрийн localStorage, өөрийн апп), бүгд Node
   талын НЭГ «сервэр»-ийг хуваалцана (stub.js → window.__fbSrv). Сервэр нь
   4G-ийн хоцролттой (хүсэлт бүр 20–150 мс), транзакцыг жинхэнэ Firestore-ын
   адил хувилбараар шалгаж давхцвал дахин оролдуулна, өөрчлөлтийг бүх
   утасны сонсогч руу (onSnapshot) түгээнэ. Утаснууд аппын жинхэнэ
   функцээр (openTrack → openSection → record) зэрэг, санамсаргүй
   хурдаар бүртгэнэ.

   1. Нэг паспортын 4 өөр замд 4 хүн зэрэг (нэг нь сүүлийн үеэс ухарч),
      гол замын 3 өөр км-д 3 хүн зэрэг — нэг ч дэр алдагдахгүй.
   2. Нэг хүн замыг эхнээс, нөгөө нь өөр замыг ухарч — хоёулаа зөв
      дараалалтай үлдэнэ.
   3. Нэг замын өөр үед хоёр хүн зэрэг (нэг нь эхнээс, нөгөө нь ухарч) —
      v232 хүртэл нэгж нь зам байсан тул сүүлд илгээсэн нь нөгөөгийнхийг
      бүхэлд нь дарж 20 дэрээс 10 алдагддаг байв; v233-аас үеэр нэгтгэнэ —
      алдагдал 0, үеийн дараалал зөв (tests/secmerge.js дэлгэрэнгүй). */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const info=(n,d)=>console.log('  ℹ '+n+(d!==undefined?'  — '+d:''));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SEC='ПД-7';

/* ── Хуваалцсан сервэр ── */
const store=new Map();let ver=0;const pages=[];
const lat=()=>sleep(20+Math.random()*130);
const kids=p=>{const pre=p+'/';return [...store.keys()].filter(k=>k.startsWith(pre)&&!k.slice(pre.length).includes('/'))};
const stats={tx:0,retry:0,batch:0};
function apply(ops){
  const chg=[],now=Date.now();
  ops.forEach(o=>{
    if(o.op==='delete'){if(store.has(o.path)){store.delete(o.path);chg.push({path:o.path,data:null})}return}
    const cur=o.merge&&store.has(o.path)?store.get(o.path).data:{};
    const d=Object.assign({},cur,o.v,{updatedAt:{__ts:now}});
    if(o.v&&o.v.u!==undefined)d.u={__ts:now};
    store.set(o.path,{data:d,ver:++ver});chg.push({path:o.path,data:d})});
  if(chg.length)pages.forEach(p=>{const c=JSON.parse(JSON.stringify(chg));
    lat().then(()=>p.evaluate(c=>window.__fbPush&&window.__fbPush(c),c)).catch(()=>{})});
}
async function srv(op,a){
  await lat();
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

async function phone(br,i){
  const {page,errs}=await B.newPage(br,B.DEVICES[i%3]);
  await page.exposeFunction('__fbSrv',srv);
  pages.push(page);
  await B.login(page,SEC);
  // Баталгаажуулах цонх: асуултыг тэмдэглэж, __ans хариултаар (анхдагч «Тийм») хариулна
  await page.evaluate(()=>{window.__conf=[];window.__ans=true;
    window.appConfirm=m=>{__conf.push(m);return Promise.resolve(window.__ans)};
    window.__ty=s=>(s.sleepers||[]).map(x=>_SLMAP[x.type]||'?').join('')});
  return {page,errs}
}
const T=['normal','normal','normal','bad','normal','tbd','normal','bad_tbd'];
const pat=(n,seed)=>Array.from({length:n},(_,k)=>T[(k*7+seed*3)%T.length]);

/* Утас: замыг нээж үе бүрт бүртгэнэ. rev — сүүлийн үеээс ухарч. */
async function work(page,{tid,km,rev,types,per}){
  return page.evaluate(async({tid,km,rev,types,per})=>{
    const w=ms=>new Promise(r=>setTimeout(r,ms));
    if(km){openMainKmList();await w(200)}else{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome()}
    openTrack(tid,1);if(rev)_revTrk[tid]=1;renderTrackView();await w(200);
    const order=walkSections(activeTrack()).map(s=>s.id);
    let k=0;
    for(const sid of order){
      openSection(sid);await w(220);
      for(let j=0;j<per&&k<types.length;j++,k++){await record(types[k]);await w(40+Math.random()*160)}
    }
    goHome();await w(150);                      // замаас гарна (_revLeave)
    await flushSave(true);await w(400);
    const t=getTrack(tid);
    return {order,secs:t.sections.map(s=>__ty(s))}
  },{tid,km,rev,types,per});
}
/* Илгээгдээгүй ажилгүй болтол илгээж, дараа нь үүлнээс бүтнээр нь татна */
async function settle(ph){
  for(let r=0;r<4;r++){
    await Promise.all(ph.map(p=>p.page.evaluate(async()=>{try{await flushSave(true)}catch(e){}})));
    await sleep(900);
  }
  await Promise.all(ph.map(p=>p.page.evaluate(async()=>{await cloudReload(true);await new Promise(r=>setTimeout(r,300))})));
}
const srvTrack=tid=>{
  for(const [k,e] of store){if(!k.startsWith('sections/'+SEC+'/parts/'))continue;
    const d=e.data;
    if(d.folder){const t=(d.folder.tracks||[]).find(x=>x.id===tid);if(t)return t}
    if(d.mk&&d.mk.id===tid)return d.mk}
  return null};
const M={normal:'n',bad:'b',tbd:'t',bad_tbd:'x'};
const sl=s=>typeof s.sleepers==='string'?s.sleepers:(s.sleepers||[]).map(x=>M[x.type]).join('');
const ch=a=>a.map(x=>M[x]);

(async()=>{
const br=await B.launch();
const N=5;const ph=[];
for(let i=0;i<N;i++)ph.push(await phone(br,i));

/* Паспорт ба км-ийг 1-р утас үүсгэнэ */
await ph[0].page.evaluate(async()=>{
  const ue=(tid,n)=>({id:tid+'v'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  const tr=(id,num)=>({id,num,kind:'station',sections:[ue(id,1),ue(id,2),ue(id,3)]});
  DB.location='Мандал';
  DB.rpt={cls:'3',sec:'7',secName:'ПД-7',season:'хавар',year:'2026',date:'2026-04-01'};
  DB.folders=[{id:'CF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-7',
    tracks:[tr('A',1),tr('Bt',2),tr('C',3),tr('D',4),tr('E',5),tr('G',6)]}];
  const km=(id,num)=>({id,num,kind:'main',mat:'wood',note:'',sections:[{id:id+'u1',type:'normal',label:'1-р үе',note:'',date:'2026-05-01',sleepers:[]},
    {id:id+'u2',type:'normal',label:'2-р үе',note:'',date:'2026-05-01',sleepers:[]}]});
  DB.main=[km('K1',101),km('K2',102),km('K3',103)];DB.sw=[];
  activeFolderId='CF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await new Promise(r=>setTimeout(r,800))});
await settle(ph);
let seen=await Promise.all(ph.map(p=>p.page.evaluate(()=>({f:(DB.folders.find(f=>f.id==='CF')||{tracks:[]}).tracks.length,m:DB.main.length}))));
ok('Бүх утас паспорт (6 зам), гол зам (3 км)-ыг хүлээн авсан',seen.every(s=>s.f===6&&s.m===3),JSON.stringify(seen));

/* ── 1. 5 утас зэрэг: 4 өөр зам (D ухарч), дараа нь 3 өөр км ── */
console.log('\n1. Нэг паспортын өөр замд, гол замын өөр км-д зэрэг');
const jobs=[
  {i:0,tid:'A',types:pat(24,1),per:8},
  {i:1,tid:'Bt',types:pat(24,2),per:8},
  {i:2,tid:'C',types:pat(24,3),per:8},
  {i:3,tid:'D',types:pat(24,4),per:8,rev:1},
  {i:4,tid:'K1',km:1,types:pat(20,5),per:10},
];
let res=await Promise.all(jobs.map(j=>work(ph[j.i].page,j)));
// Км-ийн хоёр дахь давалгаа (3 өөр км, 3 утас зэрэг)
const jobs2=[{i:0,tid:'K2',km:1,types:pat(16,6),per:8},{i:1,tid:'K3',km:1,types:pat(16,7),per:8},{i:2,tid:'E',types:pat(15,8),per:5}];
let res2=await Promise.all(jobs2.map(j=>work(ph[j.i].page,j)));
await settle(ph);
const all=jobs.concat(jobs2),allRes=res.concat(res2);
all.forEach((j,x)=>{
  const t=srvTrack(j.tid),mine=allRes[x].secs;
  const got=t?t.sections.map(sl):null;
  const total=(got||[]).join('').length;
  ok(`${j.km?'Км':'Зам'} ${j.tid}${j.rev?' (ухарч)':''}: сервэрт ${j.types.length} дэр бүгд, утсанд бүртгэсэнтэй яг ижил`,
    t&&JSON.stringify(got)===JSON.stringify(mine)&&total===j.types.length,JSON.stringify({mine,got}))});
// Ухарсан зам: эхний бүртгэсэн дэр (сүүлийн үеийн эхнийх) жинхэнэ дарааллаар ТӨГСГӨЛД
{const j=jobs[3],t=srvTrack('D');const real=t?t.sections.map(sl).join(''):'';
 const want=ch(j.types);
 // Ухарч: 3-р үе ← эхний 8, 2-р үе ← дараагийн 8, 1-р үе ← сүүлийн 8; үе бүр дотроо урвуу
 const exp=[want.slice(16,24).reverse().join(''),want.slice(8,16).reverse().join(''),want.slice(0,8).reverse().join('')].join('');
 ok('Ухарсан замын дараалал жинхэнэ (1-р үе → 3-р үе)',real===exp,JSON.stringify({real,exp}))}
// Бүх утас бусдын ажлыг харна
const view=await Promise.all(ph.map(p=>p.page.evaluate(ids=>ids.map(id=>{const t=DB.main.find(x=>x.id===id)||[].concat(...DB.folders.map(f=>f.tracks||[])).find(x=>x.id===id);return t?t.sections.map(s=>(s.sleepers||[]).length).reduce((a,b)=>a+b,0):-1}),all.map(j=>j.tid))));
const want=all.map(j=>j.types.length);
ok('Таталтын дараа 5 утас бүгд бүх зам, км-ийн дэрийг харна',view.every(v=>JSON.stringify(v)===JSON.stringify(want)),JSON.stringify({want,view}));
info('Сервэрийн статистик',JSON.stringify(stats));
const pres=await Promise.all(ph.map(p=>p.page.evaluate(()=>__conf.filter(m=>/бүртгэл хийж байна/.test(m)))));
ok('Өөр зам, өөр км дээр «зэрэг бүртгэл» анхааруулга гарахгүй',pres.every(a=>!a.length),JSON.stringify(pres));

/* ── 2. Нэг хүн эхнээс, нөгөө нь өөр замыг ухарч — дахин, хурдан ── */
console.log('\n2. Нэг хүн эхнээс, нөгөө өөр замыг ухарч');
const j3=[{i:3,tid:'G',types:pat(18,9),per:6},{i:4,tid:'A',types:pat(12,10),per:4,rev:1}];
// A-д 1-р хэсэгт бүртгэсэн 24 дэр байгаа — ухарч нэмэхэд үе бүрийн ЭХЭНД (жинхэнэ дарааллаар) орно
const beforeA=srvTrack('A').sections.map(sl);
let r3=await Promise.all(j3.map(j=>work(ph[j.i].page,j)));
await settle(ph);
{const t=srvTrack('G');ok('Эхнээс бүртгэсэн зам (G) бүтэн, дараалал зөв',
  t&&t.sections.map(sl).join('')===ch(j3[0].types).join(''),JSON.stringify(t&&t.sections.map(sl)))}
{const t=srvTrack('A'),got=t.sections.map(sl);
 const w=ch(j3[1].types);
 // 3-р үе ← эхний 4 (урвуу), 2-р үе ← дараагийн 4, 1-р үе ← сүүлийн 4; хуучин дэрийн ӨМНӨ
 const exp=[w.slice(8,12).reverse().join('')+beforeA[0],w.slice(4,8).reverse().join('')+beforeA[1],w.slice(0,4).reverse().join('')+beforeA[2]];
 ok('Ухарч нэмсэн зам (A): шинэ дэр үе бүрийн эхэнд, хуучин 24 дэр хэвээр',JSON.stringify(got)===JSON.stringify(exp),JSON.stringify({got,exp}))}

/* ── 3. Нэг замын өөр үед хоёр хүн зэрэг ── */
console.log('\n3. Нэг замын өөр үед хоёр хүн зэрэг');
await ph[0].page.evaluate(async()=>{
  const ue=(tid,n)=>({id:tid+'v'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  DB.folders.find(f=>f.id==='CF').tracks.push({id:'S',num:9,kind:'station',sections:[ue('S',1),ue('S',2),ue('S',3),ue('S',4)]});
  saveDB();await flushSave(true);await new Promise(r=>setTimeout(r,600))});
await settle(ph);
await Promise.all(ph.map(p=>p.page.evaluate(()=>{__conf=[]})));
const sameRes=await Promise.all([
  ph[1].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
    activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;openTrack('S',1);await w(200);
    openSection('Sv1');await w(220);for(let k=0;k<10;k++){await record('normal');await w(60+Math.random()*120)}
    goHome();await flushSave(true);await w(300);return 10}),
  ph[2].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
    activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;openTrack('S',1);_revTrk['S']=1;renderTrackView();await w(200);
    openSection('Sv4');await w(220);for(let k=0;k<10;k++){await record('bad');await w(60+Math.random()*120)}
    goHome();await flushSave(true);await w(300);return 10})]);
await settle(ph);
{const t=srvTrack('S'),got=t.sections.map(s=>s.id+':'+sl(s));
 const lost=20-t.sections.map(sl).join('').length;
 // 2, 3-р үе хоосон: хоёулаа бие биеийнхээ дохиог харсан бол цэвэрлэхгүй
 // (_presBusy), эс бөгөөс цэвэрлэгдэнэ — аль нь ч зөв
 const data=got.filter(x=>!/:$/.test(x));
 ok('Нэг зам (S): 1-р үе эхнээс 10 «n», 4-р үе ухарч 10 «b» — алдагдал 0, дараалал зөв',
   lost===0&&JSON.stringify(data)===JSON.stringify(['Sv1:nnnnnnnnnn','Sv4:bbbbbbbbbb'])&&
   got.every(x=>/^Sv[1-4]:/.test(x))&&got.map(x=>x[2]).join('')===got.map(x=>x[2]).sort().join(''),JSON.stringify(got))}
{const w=await Promise.all([1,2].map(i=>ph[i].page.evaluate(()=>__conf.filter(m=>/бүртгэл хийж байна/.test(m)))));
 ok('Нэг замд зэрэг бүртгэхэд анхааруулга гарсан («… дээр … бүртгэл хийж байна … эрсдэлтэй»)',w.some(a=>a.length&&/9-р зам дээр .*эрсдэлтэй/.test(a[0])),JSON.stringify(w))}

/* ── 4. Сануулга: «Болих» — замаас гарна; нөгөө нь гарсны дараа анхааруулахгүй ── */
console.log('\n4. Нэг зам/км дээр өөр хүн бүртгэж байхад нээх');
await ph[0].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
  openMainKmList();await w(200);openTrack('K2',1);await w(200);openSection('K2u1');await w(220);
  for(let k=0;k<3;k++){await record('normal');await w(80)}});
await sleep(700);
let r4=await ph[3].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
  __conf=[];__ans=false;openMainKmList();await w(200);openTrack('K2',1);await w(900);
  const v=document.querySelector('.view.active').id;__ans=true;return {conf:__conf.slice(),v}});
ok('Өөр хүн бүртгэж буй км-ийг нээхэд анхааруулна (нэр, албан тушаалтай)',r4.conf.length===1&&/102-р км дээр ПД Тест Мастер бүртгэл хийж байна/.test(r4.conf[0]),JSON.stringify(r4));
ok('«Болих» дарвал км-ийн жагсаалт руу буцна',r4.v==='mainKmView',r4.v);
// 1-р утас км-ээс гарна → дохио устна → дахин нээхэд анхааруулахгүй
await ph[0].page.evaluate(async()=>{openMainKmList();await new Promise(r=>setTimeout(r,500))});
await sleep(600);
r4=await ph[3].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
  __conf=[];openTrack('K2',1);await w(900);const v=document.querySelector('.view.active').id;goHome();return {conf:__conf.slice(),v}});
ok('Нөгөө нь гарсны дараа анхааруулахгүй',r4.conf.length===0&&r4.v==='trackView',JSON.stringify(r4));
ok('Гарахад дохионы баримт устсан',![...store.keys()].some(k=>/\/presence\/K2$/.test(k)),[...store.keys()].filter(k=>/presence/.test(k)).join(','));
// Нээлттэй байхад өөр хүн бүртгэж эхэлбэл (бодит цагийн сонсогч) мөн анхааруулна
r4=await (async()=>{
  await ph[3].page.evaluate(async()=>{__conf=[];__ans=true;openMainKmList();await new Promise(r=>setTimeout(r,200));openTrack('K3',1)});
  await ph[1].page.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));
    openMainKmList();await w(200);openTrack('K3',1);await w(200);openSection('K3u2');await w(220);await record('bad');await w(200);goHome()});
  await sleep(900);
  return ph[3].page.evaluate(()=>{const c=__conf.slice();goHome();return c})})();
ok('Км нээлттэй байхад өөр хүн бүртгэж эхэлбэл анхааруулна',r4.length===1&&/103-р км дээр/.test(r4[0]),JSON.stringify(r4));

const bad=[].concat(...ph.map(p=>p.errs)).filter(e=>!/ERR_REQUEST_RANGE|favicon|permission|gstatic|Failed to load resource/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,4)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.stack||e.message);process.exit(1)});
