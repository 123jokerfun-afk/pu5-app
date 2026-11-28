/* ══════════════════════════════════════════════════════════════
   ҮЙЛ АЖИЛЛАГААНЫ ТЭМДЭГЛЭЛ — sections/<код>/log

   · Нэвтрэх товч дарахад «Нэвтэрсэн» тэмдэглэл, утасны дугаар, нэртэй
   · Үе/сум дээр анх бүртгэхэд «… бүртгэж эхэлсэн» НЭГ л удаа
     (дараагийн дэрнүүд давхар тэмдэглэл үүсгэхгүй, өөр үе — шинэ)
   · Мэдэгдэлд «Нэвтрэлт» / «Бүртгэл» таб, энэ утас тэмдэглэгдэнэ
   · Профайлд энэ төхөөрөмжийн мэдээлэл
   · Firebase-ийн дүрэм log-ийг хориглосон ч апп унахгүй, шалтгааныг хэлнэ
   · Тэмдэглэл паспортын хэсгүүдэд (parts) огт хүрэхгүй
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const logs=page=>page.evaluate(async()=>{
  const s=await fbDb.collection('sections').doc(_sectionCode).collection('log').get();
  const a=[];s.forEach(d=>a.push(d.data()));return a.sort((x,y)=>x.ms-y.ms)});

(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-11');

/* ── 1. Нэвтрэлт ── */
let L=await logs(page);
const dev=await page.evaluate(()=>_devId());
ok('Нэвтрэхэд «Нэвтэрсэн» тэмдэглэл бичигдэнэ',L.length===1&&L[0].t==='login'&&L[0].txt==='Нэвтэрсэн',JSON.stringify(L));
ok('Тэмдэглэлд утасны дугаар ба нэр',L[0]&&L[0].dev===dev&&!!L[0].dn&&L[0].ms>0,JSON.stringify(L[0]));
const idOk=await page.evaluate(()=>/^[0-9a-f-]{8,}$/i.test(_devId())&&_devId()===_devId());
ok('Утасны дугаар тогтвортой (дахин дуудахад ижил)',idOk);

/* ── 2. Бүртгэл эхэлсэн ── */
await page.evaluate(async()=>{
  const ue=n=>({id:'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',
    sc:'ПД-11',tracks:[{id:'t1',num:2,kind:'station',sections:[ue(1),ue(2)]}]}];
  activeFolderId='f1';DB.tracks=DB.folders[0].tracks;saveDB();
  openTrack('t1');openSection('u1');
  await new Promise(r=>setTimeout(r,420));
  await record('normal');await record('bad');await record('normal');
  openSection('u2');await new Promise(r=>setTimeout(r,300));
  await record('normal');
  await new Promise(r=>setTimeout(r,200));
});
L=await logs(page);
const rec=L.filter(x=>x.t==='rec').map(x=>x.txt);
ok('Үе дээр анх бүртгэхэд нэг тэмдэглэл, дараагийн дэр давхардахгүй',rec.filter(t=>/1-р үе/.test(t)).length===1,JSON.stringify(rec));
ok('Өөр үе — тусдаа тэмдэглэл',rec.length===2&&/2-р зам · 2-р үе — дэр бүртгэж эхэлсэн/.test(rec[1]||''),JSON.stringify(rec));

/* ── 3. Сум ── */
await page.evaluate(async()=>{
  DB.sw=[{id:'sf',name:'Зун 2026',season:'зун',year:'2026',date:'2026-06-01',sc:'ПД-11',
    turnouts:[{id:'w1',num:7,station:'Ст',mak:'Р-65',mark:'1/11',proj:'2764',head:4,it:''}]}];
  swFolderId='sf';swTurnoutId='w1';saveDB();
  showView('swRecView');renderSwRec();await new Promise(r=>setTimeout(r,400));
  await swPut('n');await swPut('b');
  await new Promise(r=>setTimeout(r,200));
});
L=await logs(page);
const sw=L.filter(x=>x.t==='rec'&&/сум/.test(x.txt));
ok('Сум дээр бүртгэхэд «7-р сум — дүнз бүртгэж эхэлсэн» нэг удаа',sw.length===1&&/^7-р сум — дүнз бүртгэж эхэлсэн$/.test(sw[0].txt),JSON.stringify(sw));

/* ── 4. Мэдэгдэлд харагдана ── */
const ui=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,400));
  const items=()=>[...document.querySelectorAll('#actList .act-it')].map(e=>e.textContent.replace(/\s+/g,' ').trim());
  const a=items();
  actSetTab('rec');await new Promise(r=>setTimeout(r,300));
  const b=items();
  const sel=[...document.querySelectorAll('.act-tabs button')].map(x=>x.getAttribute('aria-selected'));
  return {a,b,sel,box:!!document.getElementById('actBox')}});
ok('Мэдэгдэлд «Үйл ажиллагаа» хэсэг',ui.box);
ok('Нэвтрэлт таб: нэвтрэлт, «энэ утас» тэмдэгтэй',ui.a.length===1&&/Нэвтэрсэн/.test(ui.a[0])&&/энэ утас/.test(ui.a[0]),JSON.stringify(ui.a));
ok('Бүртгэл таб: 3 тэмдэглэл, шинэ нь дээрээ',ui.b.length===3&&/7-р сум/.test(ui.b[0]),JSON.stringify(ui.b));
ok('Таб сонголт тэмдэглэгдэнэ',JSON.stringify(ui.sel)==='["false","true"]',JSON.stringify(ui.sel));

/* ── 5. Профайл ── */
const pf=await page.evaluate(async()=>{openProfSheet();await new Promise(r=>setTimeout(r,300));
  const e=document.getElementById('pfDev');return e?e.textContent:''});
ok('Профайлд энэ төхөөрөмжийн мэдээлэл (дугаартай)',/№[0-9A-Z]{6}/.test(pf),pf);

/* ── 6. Апп дахин нээхэд 30 минутад нэг л «Апп нээсэн» ── */
const reopen=await page.evaluate(async()=>{
  const before=(await fbDb.collection('sections').doc(_sectionCode).collection('log').get()).size;
  _actNext='open';_actLogin();await new Promise(r=>setTimeout(r,80));
  const mid=(await fbDb.collection('sections').doc(_sectionCode).collection('log').get()).size;
  localStorage.setItem('pu5_actlogin_'+_sectionCode,String(Date.now()-31*60000));
  _actNext='open';_actLogin();await new Promise(r=>setTimeout(r,80));
  const s=await fbDb.collection('sections').doc(_sectionCode).collection('log').get();
  const last=s.docs.map(d=>d.data()).sort((x,y)=>y.ms-x.ms)[0];
  return {before,mid,after:s.size,txt:last.txt}});
ok('Нэвтэрснээс хойш 30 минутын дотор дахин нээхэд давхар тэмдэглэхгүй',reopen.mid===reopen.before,JSON.stringify(reopen));
ok('30 минутын дараа «Апп нээсэн» тэмдэглэнэ',reopen.after===reopen.before+1&&reopen.txt==='Апп нээсэн',JSON.stringify(reopen));

/* ── 7. Паспортын хэсгүүдэд хүрэхгүй ── */
const parts=await page.evaluate(async()=>{
  try{await flushSave(true)}catch(e){}
  await new Promise(r=>setTimeout(r,1800));
  const s=await fbDb.collection('sections').doc(_sectionCode).collection('parts').get();
  return s.docs.map(d=>d.id)});
ok('Тэмдэглэл паспортын хэсгүүдийн дунд орохгүй',parts.length>0&&parts.every(id=>/^(p_|s_|meta$|main$)/.test(id)),JSON.stringify(parts));

/* ── 8. Firebase дүрэм хориглосон үед ── */
const den=await page.evaluate(async()=>{
  const col=fbDb.collection('sections').doc(_sectionCode).collection('log');
  const proto=Object.getPrototypeOf(fbDb);
  const orig=fbDb.collection.bind(fbDb);
  fbDb.collection=function(c){const r=orig(c);if(c!=='sections')return r;
    const od=r.doc.bind(r);r.doc=id=>{const d=od(id);const oc=d.collection.bind(d);
      d.collection=n=>{const cc=oc(n);if(n!=='log')return cc;
        const err=()=>Promise.reject(Object.assign(new Error('denied'),{code:'permission-denied'}));
        return {doc:()=>({set:err}),orderBy:()=>({limit:()=>({get:err})}),get:err}};return d};return r};
  let threw=false;
  try{_actLog('rec','туршилт');await new Promise(r=>setTimeout(r,60));openSyncSheet();await new Promise(r=>setTimeout(r,300))}catch(e){threw=true}
  const msg=(document.getElementById('actList')||{}).textContent||'';
  fbDb.collection=orig;
  return {threw,msg,err:_actErr}});
ok('Дүрэм хориглосон ч апп унахгүй',!den.threw&&den.err==='permission-denied',JSON.stringify(den));
ok('Мэдэгдэлд шалтгааныг хэлнэ',/дүрэмд/.test(den.msg),den.msg);

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon/.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
