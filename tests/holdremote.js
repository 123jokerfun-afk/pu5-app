/* БАТАЛГААЖУУЛАХ ЦОНХ НЭЭЛТТЭЙ ҮЕД ИРСЭН ШИНЭЧЛЭЛТ (v224).
   «Өөрчлөх үү?», «Устгах уу?» гэж асуудаг 17 функц (record, saveRepl,
   applyBulk, deleteSleeper, swPut …) үе, замаа асуухаас ӨМНӨ барьж аваад
   хариултын ДАРАА өөрчилдөг. Хооронд нь өөр утасны шинэчлэлт ирж
   _applyRemote DB-г шинэ объектоор сольчихвол өөрчлөлт салангид объектод
   орж, saveDB шинэ DB-г хадгалдаг тул ЧИМЭЭГҮЙ алга болдог байв — дэлгэц
   дээр харагдсаар. Одоо цонх нээлттэй байхад шинэчлэлт хүлээгдэж, хаагдсаны
   дараа ердийн шалгуураар орно. Энд ЖИНХЭНЭ appConfirm цонх ба хуурамч
   сервэрийн сонсогчийг ашиглана. */
const B=require('./base'),S=require('./seed');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');await S.seed(page);
await page.evaluate(async()=>{
  window.__W=ms=>new Promise(r=>setTimeout(r,ms));
  const mk=(id,n)=>({id,type:'normal',label:'1-р үе',note:'',date:'2026-05-01',
    sleepers:Array.from({length:n},()=>({type:'normal',ts:0}))});
  DB.folders=[{id:'HF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
    tracks:[{id:'HT1',num:2,kind:'station',note:'',sections:[mk('HS1',5)]},
            {id:'HT2',num:3,kind:'station',note:'',sections:[mk('HS2',3)]}]}];
  activeFolderId='HF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await __W(800);
  // Өөр утасны бичилт: HT2-т n дэр болгоно — хуурамч сервэрт шууд бичихэд
  // аппын бодит цагийн сонсогч ажиллана (энэ утасны илгээлт биш)
  window.__other=async n=>{
    const o=JSON.parse(JSON.stringify(DB));
    const s=o.folders[0].tracks.find(t=>t.id==='HT2').sections[0];
    while(s.sleepers.length<n)s.sleepers.push({type:'bad',ts:9});
    const parts=_splitDB(_packDB(o));
    await fbDb.collection('sections').doc('ПД-6').collection('parts').doc('p_HF')
      .set(Object.assign({u:1},parts['p_HF']))};
  window.__ty=db=>{const f=(db.folders||[]).find(x=>x.id==='HF');
    const s=id=>f.tracks.find(t=>t.sections[0].id===id).sections[0];
    const t=x=>typeof x.sleepers==='string'?x.sleepers:x.sleepers.map(q=>q.type[0]).join('');
    return t(s('HS1'))+'|'+t(s('HS2'))};
  window.__cloud=async()=>__ty((await _readParts()).data().db);
  // Хуучин хувилбар дээр ч (шинэ функцгүй) унахгүй ажиллахын тулд
  window.__cOpen=()=>{const m=document.getElementById('appConfirmModal');return !!(m&&m.classList.contains('open'))};
  window.__held=()=>{try{return !!(0,eval)('_heldRemote')}catch(e){return false}}});

/* ── 1. «Өөрчлөх үү?» нээлттэй байхад шинэчлэлт ирээд «Өөрчлөх» ── */
let r=await page.evaluate(async()=>{
  goHome();openTrack('HT1',1);openSection('HS1');await __W(300);
  _drumTo(1,true);await __W(120);
  const db0=DB;
  const rp=record('bad');await __W(150);         // #2 хэвийн → муу: асууна
  const asked=__cOpen();
  await __other(4);await __W(150);
  const replaced=DB!==db0;
  document.getElementById('appConfirmOkBtn').click();
  await rp;await __W(1300);                       // барьсан шинэчлэлт → илгээлт
  await flushSave(true);await __W(700);
  const local=__ty(DB),cloud=await __cloud();
  await cloudReload(true);await __W(300);
  return {asked,replaced,local,cloud,after:__ty(DB),dirty:_dirtyAt()}});
ok('Жинхэнэ баталгаажуулах цонх нээгдэв (давтах нөхцөл)',r.asked,JSON.stringify(r));
ok('Цонх нээлттэй байхад DB солигдохгүй (шинэчлэлт хүлээнэ)',!r.replaced,JSON.stringify(r));
ok('Хариултын дараах өөрчлөлт утсанд хадгалагдсан (#2 муу)',r.local.split('|')[0]==='nbnnn',r.local);
ok('Үүлэнд хоёулаа: миний өөрчлөлт ба өөр утасны 4-р дэр',r.cloud==='nbnnn|nnnb',r.cloud);
ok('Дахин татахад ч хоёулаа үлдэнэ',r.after==='nbnnn|nnnb'&&!r.dirty,JSON.stringify(r));

/* ── 2. «Болих» — барьсан шинэчлэлт алдагдахгүй, цонх хаагдсаны дараа орно ── */
r=await page.evaluate(async()=>{
  goHome();openFolder('HF');await __W(150);            // cloudReload паспортыг хаасан
  openTrack('HT1',1);openSection('HS1');await __W(300);
  _drumTo(2,true);await __W(120);
  const rp=record('bad');await __W(150);
  const asked=__cOpen();
  await __other(5);await __W(150);
  const held=__held();
  document.getElementById('appConfirmCancelBtn').click();
  await rp;await __W(900);
  return {asked,held,local:__ty(DB),left:__held()}});
ok('«Болих» дарахад барьсан шинэчлэлт цонх хаагдсаны дараа орно',
  r.asked&&r.held&&r.local==='nbnnn|nnnbb'&&!r.left,JSON.stringify(r));

/* ── 4. Өөр утасны шинэчлэлт ирэхэд бүртгэлийн курсор үсрэхгүй ──
   Өмнө нь курсор үргэлж төгсгөл (шинэ дэрийн хайрцаг) рүү очдог тул
   өмнөх дэрийг засах гэж байсан ажилтны дараагийн товшилт шинэ дэр нэмдэг. */
r=await page.evaluate(async()=>{
  goHome();openFolder('HF');await __W(150);
  openTrack('HT1',1);openSection('HS1');await __W(300);
  _drumTo(1,true);await __W(100);
  await __other(6);await __W(900);
  const c1=drumCursor(),hs2a=__ty(DB).split('|')[1];
  const n=activeSec().sleepers.length;_drumTo(n,true);await __W(100);
  await __other(7);await __W(900);
  return {c1,hs2a,end:drumCursor(),n,hs2b:__ty(DB).split('|')[1]}});
ok('Шинэчлэлт ирэхэд курсор засаж буй дэр дээрээ үлдэнэ (төгсгөл рүү үсрэхгүй)',
  r.c1===1&&r.hs2a==='nnnbbb',JSON.stringify(r));
ok('Төгсгөлд (шинэ дэрийн хайрцаг) байсан курсор төгсгөлдөө',r.end===r.n&&r.hs2b==='nnnbbbb',JSON.stringify(r));

/* ── 5. Цонх нээлттэй байхад энэ утасны хойшлуулсан илгээлт явбал ──
   Бүртгэл (saveDB 1.5 сек хойшлуулдаг) → шууд «Өөрчлөх үү?» → өөр утасны
   шинэчлэлт (бүртгэлгүй) барина → илгээлт явж тэмдэг арилна → «Болих».
   Барьсан хуучин төлөвийг хэрэглэвэл бүртгэл утаснаас алга болж, дараагийн
   бүртгэл үүлэн дэхийг ч дарна. Өөр утасны бичилтийг СЕРВЭРИЙН төлөвөөс
   хийнэ (утсан дахь шинэ дэрийг агуулахгүй). */
r=await page.evaluate(async()=>{
  goHome();openFolder('HF');await __W(150);
  openTrack('HT1',1);openSection('HS1');await __W(300);
  const n0=activeSec().sleepers.length;
  _drumTo(n0,true);await __W(100);
  await record('normal');await __W(100);        // төгсгөлд шинэ дэр — асуухгүй
  const n1=activeSec().sleepers.length;
  _drumTo(2,true);await __W(100);
  const rp=record('bad');await __W(150);         // хэвийн → муу: асууна
  const asked=__cOpen();
  const o=(await _readParts()).data().db;        // сервэр: шинэ дэргүй
  const s2=o.folders.find(f=>f.id==='HF').tracks.find(t=>t.id==='HT2').sections[0];
  const ns=(typeof s2.sleepers==='string'?s2.sleepers.length:s2.sleepers.length)+1;
  const s1=o.folders.find(f=>f.id==='HF').tracks.find(t=>t.id==='HT1').sections[0];
  const srv1=s1.sleepers.length,dirty0=!!_dirtyAt();
  const u=_unpackDB(o);
  const q=u.folders.find(f=>f.id==='HF').tracks.find(t=>t.id==='HT2').sections[0];
  while(q.sleepers.length<ns)q.sleepers.push({type:'bad',ts:9});
  await fbDb.collection('sections').doc('ПД-6').collection('parts').doc('p_HF')
    .set(Object.assign({u:1},_splitDB(_packDB(u))['p_HF']));
  await __W(2600);                               // хойшлуулсан илгээлт явж дуусна
  const pushed=!_dirtyAt(),heldB=__held();
  document.getElementById('appConfirmCancelBtn').click();
  await rp;await __W(900);
  const keep=activeSec().sleepers.length;
  const n2=activeSec().sleepers.length;_drumTo(n2,true);await __W(100);
  await record('normal');await __W(100);         // дараагийн бүртгэл
  await flushSave(true);await __W(700);
  const cl=(await __cloud()).split('|');
  return {asked,srv1,dirty0,pushed,heldB,n0,n1,keep,cloud1:cl[0].length,cloud2:cl[1].length,ns}});
ok('Цонх нээлттэй байхад илгээгдсэн бүртгэл барьсан хуучин шинэчлэлтээр утаснаас арилахгүй',
  r.asked&&r.srv1===r.n0&&r.dirty0&&r.pushed&&r.n1===r.n0+1&&r.keep===r.n1,JSON.stringify(r));
ok('Дараагийн бүртгэлийн дараа үүлэнд хоёр шинэ дэр хоёулаа, өөр утасных ч үлдэнэ',
  r.cloud1===r.n0+2&&r.cloud2===r.ns,JSON.stringify(r));

/* ── 3. Хэсэг солигдвол барьсан шинэчлэлтийг хаяна ── */
r=await page.evaluate(async()=>{
  const db0=DB;
  try{(0,eval)("_heldRemote={sc:'ПД-99',db:{folders:[],main:[],sw:[]},ms:Date.now(),srv:null};_flushHeld()")}
  catch(e){return {err:String(e.message)}}
  return {same:DB===db0,left:(0,eval)('_heldRemote')}});
ok('Өөр хэсгийн барьсан шинэчлэлт энэ хэсэгт орохгүй',r.same&&r.left===null,JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|sw\.js/.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1)})();
