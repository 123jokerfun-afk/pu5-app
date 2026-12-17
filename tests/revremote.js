/* УХАРЧ БҮРТГЭЖ БАЙХАД ӨӨР УТАСНЫ ШИНЭЧЛЭЛТ ИРЭХ (v224).
   Ажилтан замыг сүүлийн үеэс эхлэн ухарч бүртгэж байхад (sec.rw — үе ЯВАХ
   дарааллаар) өөр утас (ПД, ПДБк) тэр хэсэгт ажиллаж, бодит цагийн
   шинэчлэлт ирнэ. _applyRemote DB-г бүхэлд нь шинэ объектоор сольж,
   _migrateDB нь rw-тэй үеийг (апп унасны дараах сэргээлт) жинхэнэ
   дараалалд оруулдаг. v223 хүртэл _revOpen хуучин объект руу заасаар
   үлдэж, дараагийн дэр жинхэнэ дарааллын БУРУУ төгсгөлд нэмэгддэг, үеэс
   гарахад ч юу ч эргэдэггүй байв — дэрийн дугаар паспортод солигдоно.
   Энд: шинэчлэлтийн дараа ч дэлгэц ба өгөгдөл явах дарааллаар, дараагийн
   дэр зөв байрлалд, гарахад жинхэнэ дараалал үүлэнд очно. */
const B=require('./base'),S=require('./seed');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');await S.seed(page);
await page.evaluate(()=>{window.appConfirm=()=>Promise.resolve(true);
  window.__ty=s=>(s.sleepers||[]).map(x=>x.type[0]).join('');   // n b t
  window.__cloudSec=async(tid,sid)=>{const db=(await _readParts()).data().db;
    const f=db.folders.find(x=>x.id===activeFolderId);
    const s=f.tracks.find(t=>t.id===tid).sections.find(x=>x.id===sid);
    return {sl:s.sleepers,rw:s.rw||0}};
  window.__start=async(tid)=>{
    const ue=n=>({id:tid+'v'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
    activeFolderId=DB.folders[0].id;
    DB.folders[0].tracks.push({id:tid,num:7,kind:'station',sections:[ue(1),ue(2),ue(3)]});
    DB.tracks=DB.folders[0].tracks;saveDB();
    goHome();openTrack(tid,1);_revTrk[tid]=1;renderTrackView();
    await new Promise(r=>setTimeout(r,220));
    openSection(walkSections(activeTrack())[0].id);await new Promise(r=>setTimeout(r,280));
    for(const tp of ['bad','normal','normal','tbd','normal'])await record(tp);
    await flushSave(true);await new Promise(r=>setTimeout(r,700))}});

/* ── 1. Сервэрт энэ утасны илгээсэн ухарсан хувилбар ── */
let r=await page.evaluate(async()=>{
  await __start('rA');
  const sec0=activeSec(),walk0=__ty(sec0);
  _applyRemote(JSON.parse(JSON.stringify(_packDB(DB))),Date.now(),null);
  await new Promise(r=>setTimeout(r,120));
  const s=activeSec();
  const after={same:_revOpen===s,newObj:s!==sec0,rw:s.rw||0,walk:__ty(s),
    nums:[...document.querySelectorAll('#rvLog .dr-rec .dr-num')].map(e=>e.textContent).slice(0,2)};
  await record('bad');await new Promise(r=>setTimeout(r,100));
  const walk1=__ty(activeSec());
  navNextSection();await new Promise(r=>setTimeout(r,260));
  const v3=activeTrack().sections.find(x=>x.id==='rAv3');
  await flushSave(true);await new Promise(r=>setTimeout(r,300));
  return {walk0,after,walk1,stored:__ty(v3),rwAfter:v3.rw||0,cloud:await __cloudSec('rA','rAv3')}});
ok('Шинэчлэлтийн дараа ч үе явах дарааллаар, шинэ объект дээр (rw)',
  r.after.newObj&&r.after.same&&r.after.rw===1&&r.after.walk===r.walk0&&r.walk0==='bnntn',JSON.stringify(r));
ok('Дараагийн дэр явах дарааллын төгсгөлд (#6)',r.walk1==='bnntnb',r.walk1);
ok('Үеэс гарахад жинхэнэ дараалал: сүүлд бүртгэсэн нь #1',r.stored==='bntnnb'&&!r.rwAfter,JSON.stringify(r));
ok('Үүлэнд жинхэнэ дараалал, rw тэмдэггүй',r.cloud.sl==='bntnnb'&&!r.cloud.rw,JSON.stringify(r.cloud));

/* ── 2. Өөр утас тэр замын өөр үеийг засаж, замыг жинхэнэ дарааллаар бичсэн ── */
r=await page.evaluate(async()=>{
  await __start('rB');
  // Нөгөө утасны хувилбар: ухарсан үеийг жинхэнэ дараалалд нь (тэр утсанд
  // _migrateDB хийсэн), 1-р үед 2 дэр нэмсэн
  const other=JSON.parse(JSON.stringify(DB));
  const ot=other.folders.find(f=>f.id===activeFolderId).tracks.find(t=>t.id==='rB');
  const ov=ot.sections.find(x=>x.id==='rBv3');_revSwap(ov);delete ov.rw;
  ot.sections.find(x=>x.id==='rBv1').sleepers.push({type:'bad',ts:1},{type:'normal',ts:2});
  // Нөгөө утас үүнийг СЕРВЭРТ илгээсэн (бодит шинэчлэлт үргэлж сервэрээс
  // ирнэ). v232 хүртэл энд сервэрт бичдэггүй байсан ч энэ утас бүх замаа
  // дарж бичдэг тул нөгөөгийн засварыг санамсаргүй «хадгалдаг» байв; v233
  // үеэр нэгтгэхэд өөрчлөөгүй үеийг сервэрээс авна.
  {const pid=_partId('p',activeFolderId);
   await fbDb.collection('sections').doc('ПД-6').collection('parts').doc(pid)
     .set(Object.assign({u:1},_splitDB(_packDB(other))[pid]))}
  _applyRemote(JSON.parse(JSON.stringify(_packDB(other))),Date.now(),null);
  await new Promise(r=>setTimeout(r,120));
  const s=activeSec();
  const after={same:_revOpen===s,rw:s.rw||0,walk:__ty(s),
    v1:__ty(activeTrack().sections.find(x=>x.id==='rBv1'))};
  await record('tbd');await new Promise(r=>setTimeout(r,100));
  navNextSection();await new Promise(r=>setTimeout(r,260));
  const v3=activeTrack().sections.find(x=>x.id==='rBv3');
  await flushSave(true);await new Promise(r=>setTimeout(r,300));
  return {after,stored:__ty(v3),rwAfter:v3.rw||0,cloud:await __cloudSec('rB','rBv3'),cv1:(await __cloudSec('rB','rBv1')).sl}});
ok('Жинхэнэ дараалалтай ирсэн үеийг ч явах дараалалд эргүүлнэ, өөр үеийн засвар орно',
  r.after.same&&r.after.rw===1&&r.after.walk==='bnntn'&&r.after.v1==='bn',JSON.stringify(r));
ok('Дараагийн дэр зөв байрлалд — гарахад #1',r.stored==='tntnnb'&&!r.rwAfter,JSON.stringify(r));
ok('Үүлэнд жинхэнэ дараалал, нөгөө утасны засвар хадгалагдсан',r.cloud.sl==='tntnnb'&&!r.cloud.rw&&r.cv1==='bn',JSON.stringify(r));

/* ── 3. Үүлнээс дахин татах (Үүлэн дэхийг авах) ── */
r=await page.evaluate(async()=>{
  await __start('rC');
  await cloudReload(true);await new Promise(r=>setTimeout(r,200));
  const f=DB.folders.find(x=>(x.tracks||[]).some(t=>t.id==='rC'));
  const v3=f.tracks.find(t=>t.id==='rC').sections.find(x=>x.id==='rCv3');
  return {open:_revOpen===null,stored:__ty(v3),rw:v3.rw||0}});
ok('Дахин татсаны дараа хуучин объектыг заасан ухралт үлдэхгүй, үе жинхэнэ дараалалтай',
  r.open&&r.stored==='ntnnb'&&!r.rw,JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|sw\.js/.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1)})();
