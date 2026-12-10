/* НЭГТГЭЛИЙН СУУРЬ — илгээгдээгүй ажилтай утас (v224).
   Утас A бүртгэж байх зуур (илгээлт 1.5 сек хойшилдог) утас B нэг
   паспортод өөр замд дэр, шинэ зам нэмэв. A өөрийн ажил шинэ тул B-ийн
   шинэчлэлтийг хүлээж авалгүй илгээнэ (_applyRemote → flushSave);
   транзакц сервэр дээр зөв нэгтгэнэ. Гэвч өмнө нь A нэгжийн суурийг
   (sg_units) НЭГТГЭСЭН үр дүнгээр хадгалдаг байсан, утсан дахь хуулбар нь
   хуучнаараа — A-ийн ДАРААГИЙН бүртгэлд B-ийн дэр «A өөрчилсөн» хуучин
   хуулбараар дарагдаж, B-ийн нэмсэн зам «A устгасан» гэж сервэрээс
   устдаг байв. Сумын паспортод (сум бүр нэгж) мөн адил. Идэвхтэй
   бүртгэж буй утас бараг үргэлж илгээгдээгүй ажилтай тул хоёр хүн нэг
   паспорт дээр зэрэг ажиллахад байнга тохиолдох байв. */
const B=require('./base'),S=require('./seed');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');await S.seed(page);
await page.evaluate(async()=>{
  window.__W=ms=>new Promise(r=>setTimeout(r,ms));
  const mk=(id,n)=>({id,type:'normal',label:'1-р үе',note:'',date:'2026-05-01',
    sleepers:Array.from({length:n},()=>({type:'normal',ts:0}))});
  window.__mk=mk;
  DB.folders=[{id:'HF',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
    tracks:[{id:'HT1',num:2,kind:'station',note:'',sections:[mk('HS1',5)]},
            {id:'HT2',num:3,kind:'station',note:'',sections:[mk('HS2',3)]}]}];
  const tu=(id,num)=>({id,num,station:'Өртөө',mak:'Р65',mark:'1/11',proj:'',head:0,it:'nn'});
  DB.sw=[{id:'SF1',name:'Намар сум',season:'намар',year:'2026',date:'2026-09-01',sc:'ПД-6',
    turnouts:[tu('W1',1),tu('W2',2)]}];
  window.__tu=tu;
  activeFolderId='HF';DB.tracks=DB.folders[0].tracks;saveDB();
  await flushSave(true);await __W(800);
  // Өөр утасны бичилт — СЕРВЭРИЙН төлөвөөс (энэ утасны илгээгээгүйг агуулахгүй)
  window.__other=async(pid,fn)=>{
    const u=_unpackDB((await _readParts()).data().db);fn(u);
    await fbDb.collection('sections').doc('ПД-6').collection('parts').doc(pid)
      .set(Object.assign({u:1},_splitDB(_packDB(u))[pid]))};
  window.__srv=async()=>_unpackDB((await _readParts()).data().db);
  window.__trk=db=>db.folders.find(x=>x.id==='HF').tracks.map(t=>t.id+':'+t.sections[0].sleepers.length).join(',');
  window.__tus=db=>db.sw.find(x=>x.id==='SF1').turnouts.map(t=>t.id+':'+t.it).join(',')});

/* ── 1. Паспортын зам (p_) ── */
let r=await page.evaluate(async()=>{
  goHome();openFolder('HF');await __W(150);
  openTrack('HT1',1);openSection('HS1');await __W(300);
  _drumTo(activeSec().sleepers.length,true);await __W(80);
  await record('normal');await __W(150);               // илгээгдээгүй (1.5 сек)
  const dirty0=!!_dirtyAt();
  await __other('p_HF',u=>{const f=u.folders.find(x=>x.id==='HF');
    f.tracks.find(t=>t.id==='HT2').sections[0].sleepers.push({type:'bad',ts:9});
    f.tracks.push({id:'HT3',num:4,kind:'station',note:'',sections:[__mk('HS3',2)]})});
  await __W(2500);                                     // A илгээнэ (нэгтгэл)
  const s1=__trk(await __srv());
  _drumTo(activeSec().sleepers.length,true);await __W(80);
  await record('normal');await __W(100);               // A-ийн дараагийн бүртгэл
  await flushSave(true);await __W(800);
  const s2=__trk(await __srv());
  _drumTo(activeSec().sleepers.length,true);await __W(80);
  await record('normal');await __W(100);               // бас нэг (суурь тогтвортой)
  await flushSave(true);await __W(800);
  return {dirty0,s1,s2,s3:__trk(await __srv())}});
ok('Нөхцөл: A илгээгдээгүй ажилтай, анхны нэгтгэл сервэрт зөв',
  r.dirty0&&r.s1==='HT1:6,HT2:4,HT3:2',JSON.stringify(r));
ok('A-ийн дараагийн бүртгэл B-ийн дэрийг (HT2:4) дарахгүй, B-ийн замыг (HT3) устгахгүй',
  r.s2==='HT1:7,HT2:4,HT3:2',JSON.stringify(r));
ok('Дахин бүртгэсэн ч хэвээр (HT1:8,HT2:4,HT3:2)',r.s3==='HT1:8,HT2:4,HT3:2',JSON.stringify(r));

/* ── 2. Сумын паспорт (s_) — сум бүр нэгж ── */
r=await page.evaluate(async()=>{
  const me=()=>DB.sw.find(x=>x.id==='SF1').turnouts.find(t=>t.id==='W1');
  me().it+='b';saveDB();await __W(150);
  await __other('s_SF1',u=>{const f=u.sw.find(x=>x.id==='SF1');
    f.turnouts.find(t=>t.id==='W2').it+='b';f.turnouts.push(__tu('W3',3))});
  await __W(2500);
  const s1=__tus(await __srv());
  me().it+='n';saveDB();await flushSave(true);await __W(800);
  return {s1,s2:__tus(await __srv())}});
ok('Сум: анхны нэгтгэл сервэрт зөв',r.s1==='W1:nnb,W2:nnb,W3:nn',JSON.stringify(r));
ok('Сум: A-ийн дараагийн бичилт B-ийн W2-ыг дарахгүй, W3-ыг устгахгүй',
  r.s2==='W1:nnbn,W2:nnb,W3:nn',JSON.stringify(r));

/* ── 3. Хожим илгээгдээгүй ажилгүй үед өөр утасны шинэчлэлт ирэхэд
       A бүгдийг хүлээн авна (утсанд хуучин хуулбар үлдэхгүй) ── */
r=await page.evaluate(async()=>{
  await __W(700);
  await __other('p_HF',u=>{u.folders.find(x=>x.id==='HF').tracks.find(t=>t.id==='HT3').sections[0].sleepers.push({type:'normal',ts:9})});
  await __W(600);
  return {dirty:!!_dirtyAt(),local:__trk(DB),srv:__trk(await __srv())}});
ok('Ажилгүй үед ирсэн шинэчлэлтээр A бүгдийг (B-ийн дэр, зам) харна',
  !r.dirty&&r.local==='HT1:8,HT2:4,HT3:3'&&r.srv===r.local,JSON.stringify(r));

/* ── 4. Бүр мөсөн устгаад ижил ID-аар сэргээх (нөөцөөс импорт гм) ──
   Устгасан паспортын нэгжийн суурь үлдэж, сэргээхэд «өөрчлөөгүй» гэж
   үзэн ХООСОН паспорт бичдэг байв — дараа нь хүлээн авахад утсан дахь
   замууд ч алга болно. */
r=await page.evaluate(async()=>{
  const keep=JSON.parse(JSON.stringify(DB.folders.find(x=>x.id==='HF')));
  goHome();
  DB.folders=DB.folders.filter(x=>x.id!=='HF');activeFolderId=null;DB.tracks=[];
  saveDB();await flushSave(true);await __W(700);
  const gone=!(await fbDb.collection('sections').doc('ПД-6').collection('parts').doc('p_HF').get()).exists;
  DB.folders.push(keep);saveDB();await flushSave(true);await __W(700);
  const s1=__trk(await __srv());
  await cloudReload(true);await __W(300);
  return {gone,s1,local:__trk(DB)}});
ok('Бүр мөсөн устгаад ижил ID-аар сэргээсэн паспорт сервэрт бүтнээрээ (хоосон биш)',
  r.gone&&r.s1==='HT1:8,HT2:4,HT3:3',JSON.stringify(r));
ok('Дахин татахад утсан дахь замууд алга болохгүй',r.local==='HT1:8,HT2:4,HT3:3',JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|sw\.js/.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1)})();
