/* ══════════════════════════════════════════════════════════════
   v217 — эрхийн засвар, хоосон үе, сум хооронд шудрах, ПУ-5 урсгал

   · Орлого нэмэх, УСТГАХ — зөвхөн ПД (ПДБк ч үгүй)
   · Үеийн сүүлд шудрахад автоматаар үе нэмэгдэх нь үе нэмэх эрхтэйд л
   · Замаас гарахад дэр бүртгээгүй энгийн үе устна; тэмдэглэл, солилт,
     төлөвлөгөөтэй, сум үе үлдэнэ; эрхгүй хүн паспортыг өөрчлөхгүй
   · Сумын дэр бүртгэх дэлгэцэнд баруун = дараагийн сум, зүүн = өмнөх
   · ПУ-5: Дэр/Дүнз, зам солиход товойлт шинэ товчны голоос ургаж шилжинэ
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const as=(page,role)=>page.evaluate(r=>{_role=r},role);
(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-11');
await page.evaluate(()=>{
  const ue=(n,sl)=>({id:'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:sl||[]});
  DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-11',tracks:[
    {id:'t1',num:2,kind:'station',sections:[ue(1,[{type:'normal'}]),ue(2,[{type:'bad'}])]},
    {id:'t2',num:3,kind:'station',sections:[ue(5,[{type:'normal'}])]}]}];
  activeFolderId='f1';DB.tracks=DB.folders[0].tracks;DB.sinc=[{id:'i1',n:20,d:'2026-05-01'}];saveDB();
  window.appConfirm=async()=>true});

/* ── 1. Орлого ── */
let r=await page.evaluate(async()=>{
  const out={};
  _role='ПДБк';openDerIncAdd();out.addBk=document.getElementById('derIncAddModal').classList.contains('open');
  await delDerInc('i1');out.delBk=DB.sinc.length;
  const toast=document.getElementById('toast').textContent;
  _role='ПД';await delDerInc('i1');out.delPd=DB.sinc.length;
  out.toast=toast;return out});
ok('ПДБк орлого нэмэх цонх нээгдэхгүй',!r.addBk,JSON.stringify(r));
ok('ПДБк орлого устгаж чадахгүй, шалтгааныг хэлнэ',r.delBk===1&&/«орлого» эрх алга/.test(r.toast),JSON.stringify(r));
ok('ПД орлого устгана',r.delPd===0,JSON.stringify(r));

/* ── 2. Шудрахад авто үе ── */
r=await page.evaluate(async()=>{
  _role='ПДБр';openTrack('t1');openSection('u2');await new Promise(r=>setTimeout(r,350));
  navNextSection();const brN=activeTrack().sections.length,brT=document.getElementById('toast').textContent;
  _role='ПДБк';navNextSection();const bkN=activeTrack().sections.length,bkId=activeSectionId;
  return {brN,brT,bkN,lbl:(activeSec()||{}).label}});
ok('ПДБр сүүлийн үенээс шудрахад шинэ үе нэмэгдэхгүй',r.brN===2&&/Сүүлийн үе/.test(r.brT),JSON.stringify(r));
ok('ПДБк шудрахад шинэ үе нэмэгдэнэ (3-р үе)',r.bkN===3&&r.lbl==='3-р үе',JSON.stringify(r));

/* ── 3. Замаас гарахад хоосон үе устна ── */
r=await page.evaluate(async()=>{
  const t=activeTrack();
  t.sections.push({id:'un',type:'normal',label:'7-р үе',note:'гүүрний ард',sleepers:[]});
  t.sections.push({id:'ur',type:'normal',label:'8-р үе',note:'',sleepers:[],repl:{0:{d:'2026-05-01'}}});
  t.sections.push({id:'ut',type:'turnout',label:'Сум',note:'',sleepers:[]});
  saveDB();goTrack();await new Promise(r=>setTimeout(r,200));
  const inTrack=t.sections.length;              // үеийн жагсаалт руу буцахад устахгүй
  backFromTrack();await new Promise(r=>setTimeout(r,200));
  return {inTrack,ids:t.sections.map(s=>s.id)}});
ok('Замдаа байх хооронд (үеийн жагсаалт) устахгүй',r.inTrack===6,JSON.stringify(r));
ok('Замаас гарахад бүртгэлгүй 3-р үе устна',r.ids.indexOf(r.ids.find(x=>/^[a-z0-9]{6,}$/.test(x)&&!['un','ur','ut'].includes(x)&&!/^u\d$/.test(x)))<0&&r.ids.length===5,JSON.stringify(r.ids));
ok('Тэмдэглэлтэй, солилттой, сум үе үлдэнэ',['u1','u2','un','ur','ut'].every(x=>r.ids.includes(x)),JSON.stringify(r.ids));
r=await page.evaluate(async()=>{
  _role='ПДБр';const t=DB.tracks[0];t.sections.push({id:'ue2',type:'normal',label:'9-р үе',note:'',sleepers:[]});saveDB();
  openTrack('t1');await new Promise(r=>setTimeout(r,150));backFromTrack();await new Promise(r=>setTimeout(r,150));
  const keep=t.sections.some(s=>s.id==='ue2');
  _role='ПД';openTrack('t1');await new Promise(r=>setTimeout(r,150));navTrk(1);await new Promise(r=>setTimeout(r,150));
  return {keep,after:t.sections.some(s=>s.id==='ue2'),cur:activeTrackId}});
ok('Эрхгүй (ПДБр) хүн гарахад паспорт өөрчлөгдөхгүй',r.keep,JSON.stringify(r));
ok('Зам хооронд шудрахад гарч буй замын хоосон үе устна',!r.after&&r.cur==='t2',JSON.stringify(r));

/* ── 4. Сум хооронд шудрах ── */
r=await page.evaluate(async()=>{
  _role='ПД';
  DB.sw=[{id:'sf',name:'Зун 2026',season:'зун',year:'2026',date:'2026-06-01',sc:'ПД-11',turnouts:[
    {id:'w9',num:9,station:'Ст',mak:'Р-65',mark:'1/11',proj:'2764',head:0,it:'nn'},
    {id:'w3',num:3,station:'Ст',mak:'Р-65',mark:'1/11',proj:'2764',head:0,it:'nb'},
    {id:'w5',num:5,station:'Ст',mak:'Р-65',mark:'1/11',proj:'2764',head:0,it:'bb'}]}];
  swFolderId='sf';saveDB();openSwRec('w3');await new Promise(r=>setTimeout(r,250));
  const d=_swRecDirs();const a=[d['1']&&d['1'].lbl,d['-1']&&d['-1'].lbl];
  d['1'].go();await new Promise(r=>setTimeout(r,200));const n1=swTurnoutId,t1=document.getElementById('swRecTitle').textContent;
  _swRecDirs()['1'].go();await new Promise(r=>setTimeout(r,200));const n2=swTurnoutId;
  _swRecDirs()['1'].go();const last=document.getElementById('toast').textContent;
  _swRecDirs()['-1'].go();await new Promise(r=>setTimeout(r,200));
  return {a,n1,t1,n2,last,back:swTurnoutId}});
ok('Эхний сум дээр: баруун = дараагийн сум, зүүн = «эхний сум»',r.a[0]==='Дараагийн сум →'&&r.a[1]==='Эхний сум',JSON.stringify(r));
ok('Баруун шудрахад дугаарын дарааллаар дараагийн сум (3 → 5 → 9)',r.n1==='w5'&&/Сум 5/.test(r.t1)&&r.n2==='w9',JSON.stringify(r));
ok('Сүүлийн сум дээр цааш явахгүй, зүүн тийш буцна',/Сүүлийн сум/.test(r.last)&&r.back==='w5',JSON.stringify(r));
// Бодит шудралт (touch)
r=await page.evaluate(async()=>{
  const v=document.getElementById('swRecView'),T=(x,y)=>new Touch({identifier:1,target:v,clientX:x,clientY:y});
  v.dispatchEvent(new TouchEvent('touchstart',{touches:[T(80,400)],changedTouches:[T(80,400)],bubbles:true}));
  v.dispatchEvent(new TouchEvent('touchmove',{touches:[T(200,404)],changedTouches:[T(200,404)],bubbles:true}));
  v.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[T(260,405)],bubbles:true}));
  await new Promise(r=>setTimeout(r,250));return swTurnoutId});
ok('Хуруугаар баруун тийш шудрахад дараагийн сум',r==='w9',r);

/* ── 5. ПУ-5 товойлт шилжих (v218) ── */
r=await page.evaluate(async()=>{
  openPu5();await new Promise(r=>setTimeout(r,400));
  const der=document.getElementById('p5TabDer'),sw=document.getElementById('p5TabSw');
  // ::before-ийн өргөнийг товчны өргөнтэй харьцуулна (0…1)
  const sc=el=>{const w=parseFloat(getComputedStyle(el,'::before').width)||0;return w/el.getBoundingClientRect().width};
  p5SetMode('sw');await new Promise(r=>setTimeout(r,160));
  const mid={fin:sw.classList.contains('fl-in'),fout:der.classList.contains('fl-out'),grow:sc(sw),shrink:sc(der),
    svg:!!document.querySelector('.lq-cup,.p5-flow')};
  await new Promise(r=>setTimeout(r,800));
  const gone=!document.querySelector('.fl-in,.fl-out');
  const n=document.querySelectorAll('#p5Trks .p5-trk-c').length;
  p5Trk(1);await new Promise(r=>setTimeout(r,120));
  const tr=document.querySelectorAll('#p5Trks .fl-in').length===1&&document.querySelectorAll('#p5Trks .fl-out').length===1;
  await new Promise(r=>setTimeout(r,800));
  return {mid,gone,n,tr,gone2:!document.querySelector('.fl-in,.fl-out')}});
ok('Дэр → Дүнз: шинэ товчны голоос товгор ургаж, хуучных жижгэрнэ',r.mid.fin&&r.mid.fout&&r.mid.grow>0&&r.mid.grow<1&&r.mid.shrink<1&&!r.mid.svg,JSON.stringify(r.mid));
ok('Хөдөлгөөн дуусахад түр класс арилна',r.gone&&r.gone2,JSON.stringify(r));
ok('Сум хооронд шилжихэд ч товойлт шилжинэ',r.n>1&&r.tr,JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|permission/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
