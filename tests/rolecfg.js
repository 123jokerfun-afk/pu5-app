/* ══════════════════════════════════════════════════════════════
   АДМИНЫ ЭРХИЙН ХҮСНЭГТ (v225, хэрэглэгч баталсан)

   · Админ ПДБк, ПДБр, ПДБст, ПР-5-ын эрхийг нэмж, хасна — roleCfg/ALL,
     БҮХ хэсэгт нэг тохиргоо
   · Тогтмол: ПД бүх эрхтэй, ажилтны кодыг зөвхөн ПД удирдана (админ ч
     тохиргоогоор өөр хүнд өгч чадахгүй)
   · Шинэ эрх «Excel татах» (export) — бүх экспорт шалгана
   · Тохиргоо байхгүй/уншиж чадаагүй бол анхны хүснэгт (ROLE_CAN), утсанд
     сүүлд авсан нь офлайн үед хүчинтэй
   Жинхэнэ дүрмийг (cfgCan, canNew, canDel) tests/rules/rules.js шалгана.
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6');
await page.evaluate(()=>{const b=document.getElementById('__errbar');if(b)b.remove()});
const tbl=()=>page.evaluate(()=>{const o={},sv=_role;
  ROLES.forEach(x=>{_role=x;o[x]=Object.keys(ROLE_CAN).filter(_can).join(',')});_role=sv;return o});

/* ── 1. Тохиргоогүй — анхны хүснэгт ── */
let r=await tbl();
ok('Тохиргоогүй үед анхны хүснэгт: Excel хүн бүрд, бусад хэвээр',
  r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes,export'&&r['ПДБк']==='rec,repl,plan,addTrk,export'
  &&r['ПДБр']==='repl,export'&&r['ПР-5']==='repl,export',JSON.stringify(r));

/* ── 2. Админы дэлгэц: хүснэгт, өөрчлөх, баталгаажуулж хадгалах ── */
r=await page.evaluate(async()=>{
  const sv=_isAdmin;_isAdmin=true;
  await openRoleCan();await new Promise(r=>setTimeout(r,200));
  const b=document.getElementById('roleCanBody');
  const locked=b.querySelectorAll('.rc-t[disabled]').length;
  const cells=b.querySelectorAll('.rc-t[data-k]').length;
  const saveOff=document.getElementById('rcSave').disabled;
  const t=(k,r)=>rcTog(document.querySelector(`#roleCanBody .rc-t[data-k="${k}"][data-r="${r}"]`));
  t('export','ПР-5');t('rec','ПДБр');t('del','ПДБк');t('repl','ПДБст');
  const n=(document.getElementById('rcSave').textContent||'');
  rcSave();
  const cf=(document.getElementById('rcCf')||{}).textContent||'';
  const before=!!window.__fbStore['roleCfg/ALL'];
  await rcSaveGo();await new Promise(r=>setTimeout(r,200));
  const doc=window.__fbStore['roleCfg/ALL'];
  closeModal('roleCanModal');_isAdmin=sv;
  return {locked,cells,saveOff,n,cf,before,can:doc&&doc.can,keys:doc&&Object.keys(doc).filter(k=>k!=='updatedAt').sort().join(',')}});   // updatedAt — хуурамч Firestore өөрөө нэмдэг
ok('Админы хүснэгт: 8 үйлдэл × 4 албан тушаал, тогтмол 2 мөр солигдохгүй',r.cells===32&&r.locked===8,JSON.stringify(r).slice(0,200));
ok('Өөрчлөлтгүй үед хадгалах товч идэвхгүй, 4 өөрчлөлт тоологдоно',r.saveOff&&/\(4\)/.test(r.n),r.n);
ok('Хадгалахаас өмнө өөрчлөлт бүрийг жагсааж асууна (асуухад бичихгүй)',
  !r.before&&/ПР-5: «Excel, ПУ-5 маягт татах» хаагдана/.test(r.cf)&&/ПДБр: «Дэр, дүнз бүртгэх» нээгдэнэ/.test(r.cf)&&/ПДБст: «Сольсон бүртгэл» хаагдана/.test(r.cf),r.cf);
ok('roleCfg/ALL-д бичигдэнэ: ПД үргэлж, codes байхгүй',
  r.keys==='at,can'&&!('codes' in r.can)&&r.can.rec.join()==='ПД,ПДБк,ПДБр'&&r.can.export.indexOf('ПР-5')<0
  &&r.can.del.join()==='ПД,ПДБк'&&Object.values(r.can).every(l=>l[0]==='ПД'),JSON.stringify(r.can));

/* ── 3. Ажилтны утас: тохиргоог уншиж эрх өөрчлөгдөнө ── */
await page.evaluate(async()=>{_roleCfg=null;localStorage.removeItem('pu5_rolecan');await _roleCfgLoad()});
r=await tbl();
ok('Тохиргоо уншсаны дараа: ПДБр бүртгэнэ, ПДБк устгана, ПР-5 Excel-гүй, ПДБст солилтгүй',
  r['ПДБр']==='rec,repl,export'&&r['ПДБк']==='rec,repl,plan,addTrk,del,export'&&r['ПР-5']==='repl'&&r['ПДБст']==='export'
  &&r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes,export',JSON.stringify(r));
ok('Утсанд хадгалагдана (офлайн нээхэд хүчинтэй)',await page.evaluate(()=>{
  const v=JSON.parse(localStorage.getItem('pu5_rolecan')||'null');return !!v&&v.export.indexOf('ПР-5')<0}));

/* ── 4. ПР-5 Excel татах бүх товч зогсоно ── */
r=await page.evaluate(async()=>{
  const sv=_role;_role='ПР-5';let dl=0;const oc=URL.createObjectURL;URL.createObjectURL=function(){dl++;return oc.apply(this,arguments)};
  const out={};
  for(const f of ['exportCarveForm','exportColoredExcel','exportPlanForm','exportReplForm','exportSwReplForm','exportSwForms']){
    document.getElementById('toast').textContent='';
    try{await window[f]()}catch(e){out[f]='ERR '+e.message;continue}
    out[f]=/ПР-5.*«Excel татах» эрх алга/.test(document.getElementById('toast').textContent)}
  document.getElementById('toast').textContent='';
  await exportPu5Book('main');out.pu5=/«Excel татах» эрх алга/.test(document.getElementById('toast').textContent);
  document.getElementById('toast').textContent='';
  await dlBlob(new Blob(['x']),'a.txt');out.dlBlob=/«Excel татах» эрх алга/.test(document.getElementById('toast').textContent);
  URL.createObjectURL=oc;_role=sv;out.dl=dl;return out});
ok('ПР-5: Excel, ПУ-5, бүх маягт татах товч «эрх алга» гэж зогсоно, файл үүсэхгүй',
  Object.keys(r).filter(k=>k!=='dl').every(k=>r[k]===true)&&r.dl===0,JSON.stringify(r));

/* ── 5. ПДБр бүртгэх эрх авсан бол бодитоор бүртгэнэ ── */
r=await page.evaluate(async()=>{
  const sv=_role;
  DB.folders=[{id:'rf',name:'RF',date:'2026-01-01',tracks:[{id:'rt',num:1,kind:'station',
    sections:[{id:'rs',type:'normal',label:'1-р үе',note:'',sleepers:[]}]}]}];
  activeFolderId='rf';DB.tracks=DB.folders[0].tracks;activeTrackId='rt';activeSectionId='rs';
  _role='ПДБр';showView('recordView');renderRecordView();await new Promise(r=>setTimeout(r,200));
  await record('normal');await record('bad');
  const n=activeSec().sleepers.length;_role=sv;showView('homeView');return n});
ok('ПДБр (админ зөвшөөрсөн) дэр бүртгэж чадна',r===2,String(r));

/* ── 6. Ажилтны код зөвхөн ПД; ПД-ийг хасах боломжгүй ── */
r=await page.evaluate(async()=>{
  window.__fbStore['roleCfg/ALL']={can:{codes:['ПД','ПДБк'],export:[],rec:['ПДБк'],repl:[],plan:[],addTrk:[],store:['ПР-5'],newPass:[],del:[]}};
  await _roleCfgLoad();const o={},sv=_role;
  ROLES.forEach(x=>{_role=x;o[x]=Object.keys(ROLE_CAN).filter(_can).join(',')});_role=sv;return o});
ok('Тохиргоонд codes бичсэн ч ПДБк код удирдахгүй; ПД бүх эрхтэй хэвээр',
  r['ПДБк']==='rec'&&r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes,export'&&r['ПР-5']==='store',JSON.stringify(r));

/* ── 7. Уншиж чадаагүй бол сүүлд авсан хэвээр; баримт устгавал анхны хүснэгт ── */
r=await page.evaluate(async()=>{
  const g=fbDb.collection;fbDb.collection=c=>{if(c==='roleCfg')throw new Error('offline');return g.call(fbDb,c)};
  await _roleCfgLoad();fbDb.collection=g;
  const sv=_role;_role='ПР-5';const a=_can('store');
  delete window.__fbStore['roleCfg/ALL'];await _roleCfgLoad();
  const b=_can('store'),c=_can('export'),ls=localStorage.getItem('pu5_rolecan');_role=sv;return {a,b,c,ls}});
ok('Сүлжээгүй үед сүүлд авсан тохиргоо хүчинтэй',r.a===true,JSON.stringify(r));
ok('Админ тохиргоог устгавал анхны хүснэгт рүү буцна',r.b===false&&r.c===true&&r.ls===null,JSON.stringify(r));

/* ── 8. Анхны тохиргоо товч ── */
r=await page.evaluate(async()=>{
  window.__fbStore['roleCfg/ALL']={can:_roleCfgNorm({export:['ПДБк'],rec:[],repl:[],plan:[],addTrk:[],store:[],newPass:[],del:[]}),at:1};
  const sv=_isAdmin;_isAdmin=true;await openRoleCan();await new Promise(r=>setTimeout(r,150));
  rcDefault();const n=document.getElementById('rcSave').textContent;rcSave();await rcSaveGo();
  closeModal('roleCanModal');_isAdmin=sv;
  return {n,can:window.__fbStore['roleCfg/ALL'].can,def:_roleCfgNorm(null)}});
ok('«Анхны тохиргоо» анхны хүснэгтийг сэргээж хадгална',JSON.stringify(r.can)===JSON.stringify(r.def)&&/Хадгалах \(\d+\)/.test(r.n),JSON.stringify(r).slice(0,160));
ok('Админ биш бол админы функц юу ч хийхгүй',await page.evaluate(async()=>{
  const b=JSON.stringify(window.__fbStore['roleCfg/ALL']);_rcCur=_roleCfgNorm({export:[]});await rcSaveGo();
  return JSON.stringify(window.__fbStore['roleCfg/ALL'])===b}));

const E=errs.filter(e=>!/gstatic|ERR_|favicon|net::/.test(e));
ok('Консолд алдаа алга',E.length===0,JSON.stringify(E.slice(0,3)));
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
