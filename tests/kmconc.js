/* Гол замын км (parts/m_<id>) дээр хоёр утас ЗЭРЭГ ажиллах.

   v223-т км бүр тусдаа баримт болохдоо км түвшний нэгтгэл (транзакц +
   нэгжийн hash) алга болж, энгийн багцаар бичигддэг болсон. Үр дүнд:

   1. Утас А өөр утасны засварласан км-ийг (Б) хүлээн аваад, дараа нь
      ӨӨРИЙН км (А) дээр бүртгэл хийхэд хүлээн авсан Б км-ийн хуулбарыг
      дахин бичдэг байв. Хооронд нь нөгөө утас Б км дээр дахин бүртгэвэл
      тэр бүртгэл үүлэнд хуучин хуулбараар дарагдаж алга болно.
   2. Сүлжээгүй үед хийсэн ажлаа илгээхдээ утас «харсан ч хүлээж аваагүй»
      хэсгийг (өөр хүний шинээр нэмсэн км/паспорт) устгадаг байв —
      «харсан» ID (_knownPartIds) хүлээж авсан эсэхээс үл хамааран
      шинэчлэгдэж, устгалын суурь болдог байв.
   3. Хүлээн авсан ч өөрчлөөгүй км, паспортыг хадгалалт бүрд дахин илгээдэг
      байв (хэсгийн hash хүлээн авахад шинэчлэгддэггүй) — 4G-ийн зарцуулалт.

   Утас бүрийн төлөвийг (DB, хэсгийн hash, нэгжийн hash, тэмдэг)
   хадгалж/сэргээж нэг хуудсан дээр хоёр төхөөрөмжийг дуурайна. */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');

await page.evaluate(()=>{
  // Бодит цагийн сонсогчийг зогсооно — хүлээн авалтыг гараар удирдана
  if(_syncUnsub){_syncUnsub();_syncUnsub=null}
  const pre='sections/'+_sectionCode+'/parts/';
  const HK='sg_parts_'+_sectionCode,UK='sg_units_'+_sectionCode;
  window.__T={
    pre,
    km:(id,num,n)=>({id,num,kind:'main',note:'',mat:'wood',sections:[{id:id+'u1',type:'normal',label:'1-р үе',
      note:'',date:'2026-05-01',sleepers:Array.from({length:n||10},()=>({type:'normal',ts:0})),repl:{}}]}),
    reset(){Object.keys(__fbStore).filter(k=>k.startsWith(pre)).forEach(k=>delete __fbStore[k]);
      localStorage.removeItem(HK);localStorage.removeItem(UK);localStorage.removeItem(_dirtyKey())},
    dev:{},
    save(n){this.dev[n]={DB:JSON.stringify(_packDB(DB)),H:localStorage.getItem(HK),
      U:localStorage.getItem(UK),D:localStorage.getItem(_dirtyKey())}},
    load(n){const d=this.dev[n];DB=_unpackDB(JSON.parse(d.DB));activeFolderId=null;DB.tracks=[];
      d.H?localStorage.setItem(HK,d.H):localStorage.removeItem(HK);
      d.U?localStorage.setItem(UK,d.U):localStorage.removeItem(UK);
      d.D?localStorage.setItem(_dirtyKey(),d.D):localStorage.removeItem(_dirtyKey())},
    // Хуурамч Firestore баримтыг лавлагаагаар буцаадаг — хуулж өгнө
    snap(){return _readParts().then(r=>({db:JSON.parse(JSON.stringify(r.data().db)),srv:r.__srv}))},
    // Бодит цагийн сонсогчийн адил хүлээн авна
    async receive(ms){const s=await this.snap();_cloudHadData=true;
      _applyRemote(s.db,ms===undefined?Date.now():ms,s.srv);
      await new Promise(r=>setTimeout(r,30))},
    sl(id){const d=__fbStore[pre+'m_'+id];return d?d.mk.sections[0].sleepers:null}
  }
});

// ── 1. Хоёр утас өөр км дээр зэрэг бүртгэнэ ──
const c1=await page.evaluate(async()=>{
  const T=__T;T.reset();
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[],main:[T.km('K1',1),T.km('K2',2)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);
  T.save('A');T.save('C');
  // Утас C: K2-ын 0-р дэрийг муу гэж бүртгэнэ
  T.load('C');DB.main[1].sections[0].sleepers[0].type='bad';await _pushCloud(_packDB(DB));T.save('C');
  // Утас A: үүнийг хүлээн авна
  T.load('A');await T.receive();T.save('A');
  // Утас C: K2-ын 1-р дэрийг бүртгэнэ (A хараахан хүлээж аваагүй)
  T.load('C');DB.main[1].sections[0].sleepers[1].type='tbd';await _pushCloud(_packDB(DB));T.save('C');
  // Утас A: ӨӨРИЙН K1 дээр бүртгэнэ
  T.load('A');DB.main[0].sections[0].sleepers[5].type='bad';await _pushCloud(_packDB(DB));T.save('A');
  return {k1:T.sl('K1'),k2:T.sl('K2')}});
ok('Утас A-ийн K1 бүртгэл үүлэнд орсон',c1.k1&&c1.k1[5]==='b',c1.k1);
ok('Утас C-ийн K2 дээрх ХОЁР бүртгэл хоёулаа үлдсэн (A дарж бичээгүй)',
  c1.k2&&c1.k2[0]==='b'&&c1.k2[1]!=='n',c1.k2);

// ── 2. Сүлжээгүй ажилласан утас өөр хүний нэмсэн км-ийг устгахгүй ──
const c2=await page.evaluate(async()=>{
  const T=__T;T.reset();
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);
  T.save('A');T.save('C');
  // Утас C: шинэ км K3 нэмнэ
  T.load('C');DB.main.push(T.km('K3',3));await _pushCloud(_packDB(DB));T.save('C');
  // Утас A: сүлжээгүй үед K1 дээр бүртгэсэн (илгээгдээгүй, шинэ)
  T.load('A');DB.main[0].sections[0].sleepers[2].type='bad';
  localStorage.setItem(_dirtyKey(),String(Date.now()));
  // Сүлжээ орж ирэв: A үүлний шинэчлэлтийг ХАРНА, гэхдээ өөрийнх нь шинэ
  // тул хүлээж авахгүй, оронд нь өөрийн ажлыг илгээнэ (_canOverwriteLocal=false)
  await T.receive(1);
  await new Promise(r=>setTimeout(r,300));
  return {k3:!!__fbStore[T.pre+'m_K3'],k1:T.sl('K1')}});
ok('Сүлжээгүй ажлаа илгээхэд өөр хүний нэмсэн K3 үүлэнд үлдсэн',c2.k3,JSON.stringify(c2));
ok('Сүлжээгүй хийсэн K1 бүртгэл илгээгдсэн',c2.k1&&c2.k1[2]==='b',c2.k1);

// ── 3. Хүлээн авсан км-ийг устгах нь хэвийн ажиллана ──
const c3=await page.evaluate(async()=>{
  const T=__T;T.reset();
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);T.save('A');T.save('C');
  T.load('C');DB.main.push(T.km('K4',4));await _pushCloud(_packDB(DB));T.save('C');
  // A хүлээн аваад (K4 орж ирнэ) устгана
  T.load('A');await T.receive();const had=DB.main.some(k=>k.id==='K4');
  DB.main=DB.main.filter(k=>k.id!=='K4');await _pushCloud(_packDB(DB));
  return {had,k4:!!__fbStore[T.pre+'m_K4']}});
ok('Хүлээн авсан K4 утсанд орж ирсэн',c3.had);
ok('Хүлээн авсан K4-ийг устгахад үүлнээс устсан',!c3.k4,JSON.stringify(c3));

// ── 4. Хүлээж авсны дараа өөрчлөөгүй хэсгүүдийг дахин илгээхгүй (4G хэмнэлт) ──
const c4=await page.evaluate(async()=>{
  const T=__T;T.reset();
  const fold={id:'F1',name:'Намар',season:'намар',year:'2026',date:'2026-09-01',sc:'ПД-6',
    tracks:[{id:'T1',num:3,kind:'station',note:'',sections:[{id:'s1',type:'normal',label:'1',note:'',date:'2026-05-01',
      sleepers:Array.from({length:8},()=>({type:'normal',ts:0})),repl:{}}]}]};
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[fold],main:[T.km('K1',1),T.km('K2',2)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);T.save('A');T.save('C');
  // C: паспорт ба K2-ыг засна
  T.load('C');DB.folders[0].tracks[0].sections[0].sleepers[0].type='bad';
  DB.main[1].sections[0].sleepers[3].type='bad';await _pushCloud(_packDB(DB));T.save('C');
  // A: хүлээж аваад зөвхөн K1-ийг засна
  T.load('A');await T.receive();
  DB.main[0].sections[0].sleepers[1].type='bad';
  const n=await _writeParts(_packDB(DB));
  return {n,wrote:_partsWrote}});
ok('Хүлээн авсны дараа зөвхөн өөрчилсөн K1 л бичигдэнэ (паспорт, K2 дахин илгээгдэхгүй)',c4.n===1,JSON.stringify(c4));

// ── 5. Сүлжээгүй утас өөр хүний үүсгэсэн ПАСПОРТЫГ устгахгүй ──
const c5=await page.evaluate(async()=>{
  const T=__T;T.reset();
  const fo=(id,n)=>({id,name:n,season:'намар',year:'2026',date:'2026-09-01',sc:'ПД-6',
    tracks:[{id:id+'t',num:4,kind:'station',note:'',sections:[{id:id+'s',type:'normal',label:'1',note:'',date:'2026-05-01',
      sleepers:Array.from({length:6},()=>({type:'normal',ts:0})),repl:{}}]}]});
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[fo('F1','Хавар')],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);T.save('A');T.save('C');
  T.load('C');DB.folders.push(fo('F2','Намар'));await _pushCloud(_packDB(DB));T.save('C');
  T.load('A');DB.main[0].sections[0].sleepers[4].type='bad';
  localStorage.setItem(_dirtyKey(),String(Date.now()));
  await T.receive(1);await new Promise(r=>setTimeout(r,300));
  return {f2:!!__fbStore[T.pre+'p_F2'],k1:T.sl('K1')}});
ok('Сүлжээгүй ажлаа илгээхэд өөр хүний үүсгэсэн паспорт үүлэнд үлдсэн',c5.f2&&c5.k1&&c5.k1[4]==='b',JSON.stringify(c5));

// ── 6. cloudReload-оор хүлээн авсны дараа өөр утасны засвар дарагдахгүй ──
//    (өмнө нь cloudReload нэгжийн hash шинэчилдэггүй байв)
const c6=await page.evaluate(async()=>{
  const T=__T;T.reset();
  const tr=(id,num)=>({id,num,kind:'station',note:'',sections:[{id:id+'s',type:'normal',label:'1',note:'',date:'2026-05-01',
    sleepers:Array.from({length:6},()=>({type:'normal',ts:0})),repl:{}}]});
  const F={id:'F1',name:'Хавар',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',sinc:[],tracks:[tr('T1',1),tr('T2',2)]};
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[F],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);T.save('A');T.save('C');
  const t2=()=>DB.folders[0].tracks.find(t=>t.id==='T2').sections[0].sleepers;
  // C: T2-ын 0-р дэр (1-р засвар)
  T.load('C');t2()[0].type='bad';await _pushCloud(_packDB(DB));T.save('C');
  // A: cloudReload-оор хүлээн авна
  T.load('A');activeFolderId=null;const got=await cloudReload(true);
  await new Promise(r=>setTimeout(r,30));T.save('A');
  // C: T2-ын 1-р дэр (2-р засвар) — A хүлээж аваагүй
  T.load('C');t2()[1].type='tbd';await _pushCloud(_packDB(DB));T.save('C');
  // A: T1 дээр бүртгэнэ
  T.load('A');DB.folders[0].tracks.find(t=>t.id==='T1').sections[0].sleepers[2].type='bad';
  await _pushCloud(_packDB(DB));
  const f=__fbStore[T.pre+'p_F1'].folder;
  return {got,t1:f.tracks.find(t=>t.id==='T1').sections[0].sleepers,
    t2:f.tracks.find(t=>t.id==='T2').sections[0].sleepers}});
ok('cloudReload-ийн дараа өөр утасны T2 засвар дарагдаагүй, A-ийн T1 орсон',
  c6.got===true&&c6.t2==='btnnnn'&&c6.t1==='nnbnnn',JSON.stringify(c6));

// ── 7. Илгээж байх зуур хийсэн бүртгэл «илгээгдсэн» гэж тэмдэглэгдэхгүй ──
const c7=await page.evaluate(async()=>{
  const T=__T;T.reset();
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);_cloudLoaded=true;_cloudHadData=true;
  // 4G-ийн удаан илгээлтийг дуурайна
  const orig=_pushCloud;let gate;
  _pushCloud=p=>new Promise(r=>{gate=r}).then(()=>orig(p));
  DB.main[0].sections[0].sleepers[0].type='bad';saveDB();
  localStorage.setItem(_dirtyKey(),String(Date.now()-60000));   // 1 минутын өмнөх бүртгэл
  const tStart=Date.now();
  const fl=flushSave(true);                 // 1-р илгээлт эхэлсэн
  DB.main[0].sections[0].sleepers[1].type='bad';saveDB();   // илгээж байх зуур
  gate();await fl;
  const dirtyAfter1=!!_dirtyAt(),restamped=_dirtyAt()>=tStart;
  _pushCloud=orig;
  await flushSave(true);
  return {dirtyAfter1,restamped,dirtyEnd:!!_dirtyAt(),k1:T.sl('K1')}});
ok('Илгээж байх зуур хийсэн бүртгэлийн тэмдэг үлдсэн',c7.dirtyAfter1===true,JSON.stringify(c7));
ok('Үлдсэн тэмдгийн цаг илгээлт эхэлсэн мөч болсон (хуурамч «хоёулаа шинэ» гарахгүй)',c7.restamped===true,JSON.stringify(c7));
ok('Дараагийн илгээлтийн дараа тэмдэг арилж, хоёр бүртгэл хоёулаа үүлэнд',
  c7.dirtyEnd===false&&c7.k1&&c7.k1.slice(0,2)==='bb',JSON.stringify(c7));

// ── 8. ПД биш утас хогийн савыг цэвэрлэхгүй, паспорт устгах гэж багцаа унагаахгүй ──
//    Өмнө нь нэвтрэх бүрд 30+ хоногийн хогийн савыг ямар ч албан тушаалд
//    цэвэрлэж, дүрэм хориглосон устгалын улмаас БҮХ багц (гол замын бүртгэл
//    ч) үүлэнд хүрэхгүй гацдаг байв.
const c8=await page.evaluate(async()=>{
  const T=__T;T.reset();
  const old=new Date(Date.now()-40*864e5).toISOString();
  const fo=(id,extra)=>Object.assign({id,name:id,season:'хавар',year:'20'+id.slice(1),date:'2026-04-01',sc:'ПД-6',sinc:[],
    tracks:[{id:id+'t',num:5,kind:'station',note:'',sections:[{id:id+'s',type:'normal',label:'1',note:'',date:'2026-05-01',
      sleepers:Array.from({length:6},()=>({type:'normal',ts:0})),repl:{}}]}]},extra||{});
  DB=_unpackDB({location:'ПД-6',v:3,tracks:[],rpt:{},sw:[],folders:[fo('F24',{trashedAt:old}),fo('F26')],main:[T.km('K1',1)]});
  await _pushCloud(_packDB(DB));_syncUnitHashesFrom(DB);
  const r={};
  // ПДБк: дүрэм паспорт/км устгахыг хориглоно (жинхэнэ Firestore-ын адил)
  _role='ПДБк';
  window.__fbRule=(op,path)=>!(op==='delete'&&/\/parts\/(p_|s_|m_)/.test(path));
  _purgeOldTrash();r.keptBk=DB.folders.length;
  // Автомат нэгтгэл зэргээр утсанд паспорт алга болсон ч багц унахгүй
  DB.folders=DB.folders.filter(f=>f.id!=='F24');
  DB.main[0].sections[0].sleepers[3].type='bad';
  try{await _pushCloud(_packDB(DB));r.errBk=null}catch(e){r.errBk=e.message}
  r.f24Bk=!!__fbStore[T.pre+'p_F24'];r.k1=T.sl('K1');
  window.__fbRule=null;
  // ПД: хүлээн аваад хогийн савыг цэвэрлэж, үүлнээс бүр мөсөн устгана
  _role='ПД';localStorage.removeItem(_dirtyKey());
  await cloudReload(true);
  _purgeOldTrash();r.keptPd=DB.folders.length;
  await flushSave(true);
  r.f24Pd=!!__fbStore[T.pre+'p_F24'];r.f26=!!__fbStore[T.pre+'p_F26'];
  return r});
ok('ПД биш (ПДБк) утас хогийн савыг цэвэрлэхгүй',c8.keptBk===2,JSON.stringify(c8));
ok('ПД биш утсанд паспорт алга болсон ч багц унахгүй, гол замын бүртгэл үүлэнд орно',
  c8.errBk===null&&c8.k1&&c8.k1[3]==='b'&&c8.f24Bk===true,JSON.stringify(c8));
ok('ПД-ийн утас хогийн савыг цэвэрлэж үүлнээс устгана, бусдыг үлдээнэ',
  c8.keptPd===1&&c8.f24Pd===false&&c8.f26===true,JSON.stringify(c8));

ok('JS алдаагүй',!errs.length,errs.join(' | '));
console.log(`SUMMARY ${R.filter(Boolean).length}/${R.length}`);
await br.close();process.exit(R.every(Boolean)?0:1)
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
