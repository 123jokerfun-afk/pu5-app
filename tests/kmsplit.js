/* v223: гол зам км бүрээр тусдаа баримт (parts/m_<id>).
   Өмнө нь хэсгийн бүх гол зам нэг parts/main-д байсан тул солилтын
   бүртгэл хуримтлагдаад 1 МиБ хязгаарт хүрэх байв. Энд:
   хуучин бүтцээс өөрөө шилжих, дараалал, шинэчлэгдээгүй утасны
   хуучин parts/main давхардахгүй, хэмжээ, 400+ баримтын багц. */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');

// Гол замын км үүсгэгч (задалсан хэлбэр); rs — хэд дэх дэр бүрт солилт
await page.evaluate(()=>{
  window.__mkKm=(id,num,ue,rs)=>{const secs=[];
    for(let n=1;n<=ue;n++){const s={id:id+'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',
      sleepers:Array.from({length:46},(_,i)=>({type:i%9?'normal':'bad',ts:0})),repl:{}};
      if(rs)for(let i=0;i<46;i+=rs)s.repl[i]={d:'2031-05-'+(10+i%18),t:'tbd',m:'tbd',o:1};
      secs.push(s)}
    return {id,num,kind:'main',note:'',mat:'wood',sections:secs}};
  window.__ids=()=>{const pre='sections/'+_sectionCode+'/parts/';
    return Object.keys(__fbStore).filter(k=>k.startsWith(pre)&&k.indexOf('/',pre.length)<0)
      .map(k=>k.slice(pre.length)).sort()};
});

// ── 1. Хуучин бүтэц (нэг parts/main) → уншина, бичихэд өөрөө шилжинэ ──
const mig=await page.evaluate(async()=>{
  const pre='sections/'+_sectionCode+'/parts/';
  Object.keys(__fbStore).filter(k=>k.startsWith(pre)).forEach(k=>delete __fbStore[k]);
  _clearPartHashes();
  const old={location:'ПД-6',v:3,folders:[],sw:[],rpt:{},
    main:[__mkKm('K3',3,4,10),__mkKm('K1',1,4,0),__mkKm('K2',2,4,5)]};
  const packed=_packDB(old);
  const want=JSON.stringify(_canon(packed.main.slice().sort((a,b)=>a.id<b.id?-1:1)));
  __fbStore[pre+'meta']={location:'ПД-6',v:3,rpt:{},sinc:[]};
  __fbStore[pre+'main']={main:packed.main};
  const rd=await _readParts();
  const db=rd.data().db;
  const readOrder=db.main.map(k=>k.id).join(',');
  const readSame=JSON.stringify(_canon(db.main))===JSON.stringify(_canon(packed.main));
  // Нэвтрэлт/cloudReload-ийн адил хүлээн авна (v224): хэсгийн hash-д сервэрийн
  // ID (meta, main) орж, утсанд байхгүй parts/main нь устгагдахаар тэмдэглэгдэнэ
  _syncPartHashesFrom(_unpackDB(JSON.parse(JSON.stringify(db))),rd.__srv);
  await _writeParts(db);
  const ids=__ids();
  // Хуурамч Firestore баримтыг лавлагаагаар буцаадаг тул сонсогчийн
  // _unpackDB түүнийг газар дээр нь задалдаг — дахин шахаж тулгана
  const P=m=>JSON.stringify(_canon(_packDB({folders:[],sw:[],main:m.slice().sort((a,b)=>a.id<b.id?-1:1)}).main));
  const rd2=await _readParts();
  const db2=rd2.data().db;
  return {readOrder,readSame,ids,
    order2:db2.main.map(k=>k.id).join(','),
    same2:P(db2.main)===want}});
ok('Хуучин parts/main-аас бүрэн уншина',mig.readSame);
ok('Хуучин дараалал хэвээр',mig.readOrder==='K3,K1,K2',mig.readOrder);
ok('Бичихэд км-ийн баримт үүсч, хуучин parts/main устав',
  ['m_K1','m_K2','m_K3'].every(i=>mig.ids.includes(i))&&!mig.ids.includes('main'),mig.ids.join(','));
ok('Шилжсэний дараа өгөгдөл ЯГ адил',mig.same2);
ok('Шилжсэний дараа дараалал хэвээр (meta.mo)',mig.order2==='K3,K1,K2',mig.order2);

// ── 2. Км засахад зөвхөн тэр км-ийн баримт бичигдэнэ ──
const one=await page.evaluate(async()=>{
  const rd=await _readParts();const db=rd.data().db;
  const before={};__ids().forEach(i=>before[i]=JSON.stringify(__fbStore['sections/'+_sectionCode+'/parts/'+i]));
  const u=_unpackDB(db);u.main.find(k=>k.id==='K2').sections[0].note='засав';
  const n=await _writeParts(_packDB(u));
  const changed=__ids().filter(i=>JSON.stringify(__fbStore['sections/'+_sectionCode+'/parts/'+i])!==before[i]);
  return {n,changed}});
ok('Нэг км засахад нэг л баримт бичигдэв',one.n===1&&one.changed.join()==='m_K2',JSON.stringify(one));

// ── 3. Шинэчлэгдээгүй утас хуучин parts/main-д бүх км-ийг бичсэн ч давхардахгүй ──
const mix=await page.evaluate(async()=>{
  const pre='sections/'+_sectionCode+'/parts/';
  const stale=[__mkKm('K1',1,2,0),__mkKm('K9',9,2,0)];
  stale.push(Object.assign(__mkKm('',7,2,0),{id:undefined}));   // id-гүй хуучин км
  __fbStore[pre+'main']={main:_packDB({folders:[],sw:[],main:stale}).main};
  const rd=await _readParts();const db=rd.data().db;
  delete __fbStore[pre+'main'];
  return {ids:db.main.map(k=>k.id||'—'+k.num).join(',')}});
ok('Км-ийн баримт байхад хуучин parts/main-аас зөвхөн id-гүй км авна',
  mix.ids==='K3,K1,K2,—7',mix.ids);

// ── 4. meta.mo-д байхгүй км (өөр утас зэрэг нэмсэн) дугаараар сүүлд ──
const ord=await page.evaluate(()=>{
  const p=_splitDB(_packDB({folders:[],sw:[],main:[__mkKm('A',5,1,0),__mkKm('B',2,1,0)]}));
  p[_partId('m','C')]={mk:_packDB({folders:[],sw:[],main:[__mkKm('C',4,1,0)]}).main[0]};
  p[_partId('m','D')]={mk:_packDB({folders:[],sw:[],main:[__mkKm('D',1,1,0)]}).main[0]};
  return _joinParts(p).main.map(k=>k.id).join(',')});
ok('Дараалалд байхгүй км дугаараараа сүүлд нэмэгдэнэ',ord==='A,B,D,C',ord);

// ── 5. Хэмжээ: ПД-6 шиг 21 км, дэрний 35% солигдсон ──
const sz=await page.evaluate(()=>{
  const main=[];for(let k=1;k<=21;k++)main.push(__mkKm('Z'+k,k,40,3));
  const packed=_packDB({folders:[],sw:[],main});
  const old=_fsSize({main:packed.main});
  const parts=_splitDB(packed);let mx=0;
  Object.keys(parts).forEach(k=>{mx=Math.max(mx,_fsSize(parts[k]))});
  return {old:Math.round(old/1024),mx:Math.round(mx/1024)}});
ok('Хуучин бүтцэд 1 МиБ хэтрэх байсан',sz.old>1024,sz.old+' КБ');
ok('Шинэ бүтцэд хамгийн том баримт 100 КБ-аас бага',sz.mx<100,sz.mx+' КБ');

// ── 6. 450 км — багц 400-аар хуваагдаж бүгд бичигдэнэ ──
const big=await page.evaluate(async()=>{
  const pre='sections/'+_sectionCode+'/parts/';
  Object.keys(__fbStore).filter(k=>k.startsWith(pre)).forEach(k=>delete __fbStore[k]);
  _clearPartHashes();
  let maxOps=0;const ob=fbDb.batch.bind(fbDb);
  fbDb.batch=()=>{const b=ob();let n=0;const s=b.set.bind(b),d=b.delete.bind(b),c=b.commit.bind(b);
    b.set=(...a)=>{n++;return s(...a)};b.delete=(...a)=>{n++;return d(...a)};
    b.commit=()=>{maxOps=Math.max(maxOps,n);return c()};return b};
  const main=[];for(let k=1;k<=450;k++)main.push(__mkKm('B'+k,k,1,0));
  await _writeParts(_packDB({location:'ПД-6',folders:[],sw:[],main}));
  fbDb.batch=ob;
  return {n:__ids().filter(i=>i.startsWith('m_')).length,maxOps}});
ok('450 км бүгд бичигдэв',big.n===450,big.n);
ok('Нэг багцад 400-аас ихгүй үйлдэл',big.maxOps>0&&big.maxOps<=400,big.maxOps);

ok('JS алдаагүй',!errs.length,errs.join(' | '));
console.log(`SUMMARY ${R.filter(Boolean).length}/${R.length}`);
await br.close();process.exit(R.every(Boolean)?0:1)
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
