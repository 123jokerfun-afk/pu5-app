/* Бүртгэх тохиргоо ЗАМД (v232) — нэг утсанд тохируулсныг бусад утас авна.
   concur.js-ийн хуваалцсан сервэрийг (утас бүр тусдаа хөтөч, нэг «сервэр»)
   ашиглана: тохиргоо паспорт/км-ийн баримтаар дамжина, сольсон нь бүртгэлийн
   дэлгэц дээрх утсанд шинэчлэгдэнэ, v231-ийн утасны тохиргоо бүртгэх үед замд
   шилжинэ (зөвхөн нээхэд бичихгүй), эрхгүй утас бичихгүй, шинэ паспортын
   ижил дугаартай зам өмнөхөөсөө өвлөнө. */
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

/* Тохиргоог цонхоор (жинхэнэ урсгалаар) тохируулна */
async function setCfg(page,tid,km,cfg){
  return page.evaluate(async({tid,km,cfg})=>{
    const w=ms=>new Promise(r=>setTimeout(r,ms));
    if(km){openMainKmList();await w(150)}else{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome()}
    openTrack(tid,1);await w(150);openSection(activeTrack().sections[0].id);await w(200);
    openRecCfg();await w(120);
    const set=async(k,name)=>{const el=document.getElementById('rcW_'+k);
      const L=[...el.querySelectorAll('.rc-wi')].map(e=>e.textContent);const i=L.indexOf(name);
      if(i<0)return'алга:'+k+':'+name+' ['+L.join('|')+']';
      el.scrollTop=i*40;el.dispatchEvent(new Event('scroll'));await w(60);return''};
    // Давхардлаас сэргийлж эхлээд бусдыг Хоосон болгоно
    let e=(await set('a','Хоосон'))+(await set('s','Хоосон'));
    e+=await set('m',cfg.m);e+=await set('s',cfg.s);e+=await set('a',cfg.a);
    rcCheck();await w(60);rcApply();await w(100);
    await flushSave(true);await w(300);
    return e},{tid,km,cfg});
}
const RCN={wood:'Модон дэр',APC:'APC ТБД',CZ:'CZ ТБД','ЖБР':'ЖБР ТБД','ПАНДРОЛ':'Пандрол','':'Хоосон'};
const view=(page,tid,km)=>page.evaluate(async({tid,km})=>{
  const w=ms=>new Promise(r=>setTimeout(r,ms));
  if(km){openMainKmList();await w(150)}else{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome()}
  openTrack(tid,1);await w(150);openSection(activeTrack().sections[0].id);await w(250);
  const c=rcOf(activeTrack(),activeSec());
  const hint=['joyHintTop','joyHintRight','joyHintLeft','joyHintBot'].map(i=>document.getElementById(i).textContent).join(' | ');
  let loc={};try{loc=JSON.parse(localStorage.getItem('pu5_reccfg_'+_sectionCode)||'{}')}catch(e){}
  return{c:{m:c.m,s:c.s,a:c.a},legacy:!!c.legacy,hint,sum:document.getElementById('recCfgSum').textContent,
    tr:activeTrack().rc||null,local:loc[tid]||null}},{tid,km});

(async()=>{
const br=await B.launch();
const ph=[];for(let i=0;i<3;i++)ph.push(await phone(br,i));
const [A,Bp,C]=ph.map(p=>p.page);

await A.evaluate(async()=>{
  const ue=(tid,n)=>({id:tid+'v'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  const tr=(id,num)=>({id,num,kind:'station',sections:[ue(id,1),ue(id,2)]});
  DB.location='Мандал';
  DB.rpt={cls:'3',sec:'7',secName:'ПД-7',season:'хавар',year:'2026',date:'2026-04-01'};
  DB.folders=[{id:'CF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-7',
    tracks:[tr('A',1),tr('Bt',2),tr('C3',3)]}];
  const km=(id,num)=>({id,num,kind:'main',mat:'wood',note:'',sections:[{id:id+'u1',type:'normal',label:'1-р үе',note:'',date:'2026-05-01',sleepers:[]}]});
  DB.main=[km('K1',101),km('K2',102)];DB.sw=[];
  activeFolderId='CF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await new Promise(r=>setTimeout(r,800))});
await settle(ph);

/* ── 1. А утас тохируулна → Б утас тэр замыг нээхэд бэлэн ── */
console.log('\n1. Нэг утсанд тохируулсан нь бусад утсанд');
let e=await setCfg(A,'A',0,{m:RCN.APC,s:RCN['ЖБР'],a:RCN.wood});
ok('А утсанд цонхоор тохируулав',e==='',e);
await settle(ph);
const sA=srvTrack('A');
ok('Сервэр дэх замд тохиргоо хадгалагдсан',sA&&sA.rc&&sA.rc.m==='APC'&&sA.rc.s==='ЖБР'&&sA.rc.a==='wood',JSON.stringify(sA&&sA.rc));
let v=await view(Bp,'A',0);
ok('Б утас (localStorage хоосон) замын тохиргоог авна',v.c.m==='APC'&&v.c.s==='ЖБР'&&v.c.a==='wood'&&!v.legacy&&!v.local,JSON.stringify(v));
ok('Б утасны жойстикийн тайлбар',v.hint==='↑ Тэнц. APC | ЖБР → | ← Тэнц. ЖБР | ↓ Модон',v.hint);
const rB=await Bp.evaluate(async()=>{
  const out=[];for(const k of ['c','r','l','d']){const i=joyTypeInfo(k);await record(i.type,i.fast,i.mat,i.base);
    const s=activeSec(),n=s.sleepers.length-1;out.push(s.sleepers[n].type+':'+(fastOf(s,n,activeTrack())||'-'))}
  await flushSave(true);return out});
// Өртөөний зам: төрөл материалыг дагана — APC ТБД товшилт = ТБД (APC), модон = хэвийн
ok('Б утас замын тохиргоогоор бүртгэнэ',rB.map(x=>x.startsWith('normal')?'normal':x).join(',')==='tbd:APC,tbd:ЖБР,bad_tbd:ЖБР,normal',rB.join(','));
await settle(ph);
v=await view(C,'A',0);
ok('В утас ч мөн адил (Б бүртгэсний дараа тохиргоо хэвээр)',v.c.m==='APC'&&v.c.s==='ЖБР'&&v.c.a==='wood',JSON.stringify(v.c));

/* ── 2. Б утас сольсон → бүртгэлийн дэлгэц дээр байгаа А-д шинэчлэгдэнэ ── */
console.log('\n2. Тохиргоо сольход нөгөө утсанд');
await view(A,'A',0);
// А илгээх ажилгүй болтол хүлээнэ: нэг зам дээр хоёр утас зэрэг бичвэл сүүлд
// илгээсэн нь үлддэг (мэдэгдэж буй хязгаар, CLAUDE.md «Синк»)
await A.evaluate(async()=>{await flushSave(true)});await settle(ph);
await A.evaluate(async()=>{activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;openTrack('A',1);
  await new Promise(r=>setTimeout(r,150));openSection(activeTrack().sections[0].id);await new Promise(r=>setTimeout(r,200))});
e=await setCfg(Bp,'A',0,{m:RCN.wood,s:RCN.CZ,a:RCN['']});
ok('Б утас тохиргоог сольсон',e==='',e);
await settle(ph);
const a2=await A.evaluate(()=>({c:rcOf(activeTrack(),activeSec()),hint:document.getElementById('joyHintRight').textContent,
  view:(document.querySelector('.view.active')||{}).id}));
ok('А утас сүүлийн тохиргоог авна',a2.c.m==='wood'&&a2.c.s==='CZ'&&a2.c.a==='',JSON.stringify(a2.c));
ok('А утасны жойстикийн тайлбар шинэчлэгдсэн',a2.hint==='CZ →',a2.hint+' · '+a2.view);

/* ── 3. v231-д утсанд л хадгалсан тохиргоо замд шилжинэ ── */
console.log('\n3. v231-ийн утасны тохиргоог замд шилжүүлэх');
await A.evaluate(()=>{const k='pu5_reccfg_'+_sectionCode;let o={};try{o=JSON.parse(localStorage.getItem(k)||'{}')}catch(e){}
  o.K1={m:'wood',s:'ПАНДРОЛ',a:'APC'};localStorage.setItem(k,JSON.stringify(o))});
const ver0=ver;
v=await view(A,'K1',1);
ok('А утас өөрийн хуучин тохиргоогоор',v.c.s==='ПАНДРОЛ'&&!v.tr,JSON.stringify(v));
await sleep(1500);
ok('Зөвхөн нээхэд үүлэнд бичихгүй',ver===ver0,ver0+' → '+ver);
v=await view(Bp,'K1',1);
ok('Б утас — замд тохиргоо алга тул хуучин жойстик',v.legacy,JSON.stringify(v.c));
await A.evaluate(async()=>{const i=joyTypeInfo('r');await record(i.type,i.fast,i.mat,i.base);await flushSave(true)});
await settle(ph);
ok('А бүртгэхэд тохиргоо км-ийн баримтад бичигдсэн',(srvTrack('K1')||{}).rc&&srvTrack('K1').rc.s==='ПАНДРОЛ',JSON.stringify((srvTrack('K1')||{}).rc));
v=await view(Bp,'K1',1);
ok('Б утас одоо А-ийн тохиргоог авна',!v.legacy&&v.c.m==='wood'&&v.c.s==='ПАНДРОЛ'&&v.c.a==='APC',JSON.stringify(v.c));
const k1=await Bp.evaluate(()=>{const s=activeSec(),t=activeTrack();return s.sleepers.map((x,n)=>x.type+':'+fastOf(s,n,t))});
ok('А-ийн бүртгэсэн дэр Пандрол ТБД',k1.join()==='tbd:ПАНДРОЛ',k1.join());

/* ── 4. Замын тохиргоо утсан дахь хуучнаас давуу ── */
console.log('\n4. Давуу эрэмбэ');
await C.evaluate(()=>{const k='pu5_reccfg_'+_sectionCode;localStorage.setItem(k,JSON.stringify({A:{m:'CZ',s:'APC',a:''}}))});
v=await view(C,'A',0);
ok('Замд байгаа тохиргоо утасны хуучнаас давуу',v.c.m==='wood'&&v.c.s==='CZ',JSON.stringify(v.c));
const v4=await C.evaluate(async()=>{const i=joyTypeInfo('c');await record(i.type,i.fast,i.mat,i.base);return activeTrack().rc});
ok('Бүртгэхэд утасны хуучин тохиргоо замыг дарахгүй',v4&&v4.m==='wood'&&v4.s==='CZ',JSON.stringify(v4));

/* ── 5. Эрхгүй утас нээхэд юу ч бичихгүй ── */
console.log('\n5. Эрх');
await settle(ph);
const ver1=ver;
const r5=await Bp.evaluate(async()=>{_isAdmin=false;_role='ПДБр';
  activeFolderId='CF';DB.tracks=DB.folders.find(f=>f.id==='CF').tracks;goHome();openTrack('Bt',1);
  await new Promise(r=>setTimeout(r,200));openSection(activeTrack().sections[0].id);await new Promise(r=>setTimeout(r,200));
  openRecCfg();await new Promise(r=>setTimeout(r,100));
  const open=document.getElementById('recCfgModal').classList.contains('open');
  return{open,rc:activeTrack().rc||null,btn:getComputedStyle(document.getElementById('recCfgBtn')).display}});
await sleep(1500);
ok('ПДБр тохиргоо нээж, өөрчилж чадахгүй',!r5.open&&!r5.rc&&r5.btn==='none',JSON.stringify(r5));
ok('Эрхгүй утас нээхэд үүлэнд бичилт алга',ver===ver1,ver1+' → '+ver);

/* ── 6. Шинэ паспорт: өмнөх паспортын ижил дугаартай замаас ── */
console.log('\n6. Шинэ паспортад өвлөх');
const r6=await A.evaluate(async()=>{
  const w=ms=>new Promise(r=>setTimeout(r,ms));
  const nf={id:'NF',name:'Намар 2026',season:'намар',year:'2026',date:'2026-09-01',sc:_sectionCode,tracks:[]};
  DB.folders.push(nf);activeFolderId='NF';DB.tracks=nf.tracks;goHome();await w(150);
  openAddTrack();await w(200);
  document.getElementById('atNum').value='1';
  addTrack();await w(400);
  const t=activeTrack(),ask=document.getElementById('recCfgModal').classList.contains('open');
  const sel=['m','s','a'].map(k=>{const s=document.querySelector('#rcW_'+k+' .rc-wi.sel');return s?s.textContent:''});
  closeRecCfg();
  return{num:t&&t.num,rc:t&&t.rc,ask,sel}});
ok('Шинэ паспортын 1-р зам өмнөх паспортын тохиргоог авна',r6.rc&&r6.rc.m==='wood'&&r6.rc.s==='CZ'&&r6.rc.a==='',JSON.stringify(r6));
ok('Асуухдаа өвлөсөн тохиргоог санал болгоно',r6.ask&&r6.sel.join('|')==='Модон дэр|CZ ТБД|Хоосон',r6.sel.join('|'));

const errs=ph.flatMap(p=>p.errs).filter(e=>!/ERR_REQUEST_RANGE|favicon|sw\.js|gstatic|net::/.test(e));
ok('Консолд алдаа алга',errs.length===0,JSON.stringify(errs.slice(0,3)));
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1)})();
