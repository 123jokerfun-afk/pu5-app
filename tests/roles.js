/* ══════════════════════════════════════════════════════════════
   АЛБАН ТУШААЛЫН ЭРХ (v215) — CLAUDE.md-ийн хүснэгт

   · Хэсгийн хаягаар нэвтэрмэгц албан тушаалын цонх гарна, кодгүйгээр
     апп өгөгдөл уншихгүй, харуулахгүй
   · Админ Мэдэгдэлд бүх ПД-д НЭГ код бичнэ; ПД ажилтны кодыг бичнэ
     (дурын код, санамсаргүй биш)
   · Код буруу бол татгалзана, 5 удаа буруу бол түр хаана
   · Нэг утсанд олон хэсэг, олон албан тушаал: ажил, тэмдэглэл, өгөгдөл
     хоорондоо холилдохгүй
   · Албан тушаал бүр зөвхөн өөрийн эрхтэй; хассан хүн орохгүй

   Хуурамч Firebase дүрэм хэрэгжүүлдэггүй тул firestore.rules-ийн
   логикийг доорх RULE-д давтан бичсэн (жинхэнэ дүрмийг tests/rules/
   эмулятороор шалгана).
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const RULE=()=>{
  const S=window.__fbStore;
  const lat=s=>s.toLowerCase().replace(/п/g,'p').replace(/д/g,'d');
  const codeOk=(s,role,c)=>{
    if(typeof c!=='string'||!/^[0-9]{6}$/.test(c))return false;
    if(role==='ПД')return !!S['adminCodes/ALL']&&S['adminCodes/ALL'].code===c;
    const cs=S['sections/'+s+'/auth/codes']||{};
    return ['ПДБк','ПДБр','ПДБст','ПР-5'].indexOf(role)>=0&&cs[role]===c};
  window.__fbRule=(op,path,data,u)=>{
    const p=path.split('/');
    const admin=!!u&&u.email==='admin@railway.mn';
    if(p[0]==='adminCodes')return admin;
    if(p[0]!=='sections')return !!u;
    if(p[1]==='sw-specs')return op==='get'?!!u:admin;
    if(p.length===1)return admin;
    const s=p[1];
    const mem=u&&S['sections/'+s+'/members/'+u.uid];
    const isMem=!!mem&&mem.revoked!==true;
    const isPD=isMem&&mem.role==='ПД';
    const on=!!(S['sections/'+s+'/auth/config']||{}).on;
    const owns=!!u&&u.email===lat(s)+'@railway.mn';
    const canUse=admin||isMem||(owns&&!on);
    const canManage=admin||isPD||(owns&&!on);
    if(p.length<=2)return canUse;
    const col=p[2],id=p[3];
    if(col==='parts'){
      if(op==='delete')return canManage;
      if(op==='create'&&id&&!/^(meta|main)$/.test(id))return canUse&&canManage;
      return canUse}
    if(col==='log')return (op==='update'||op==='delete')?admin:canUse;
    if(col==='auth'){
      if(id==='config')return op==='get'?!!u:admin;
      return admin||isPD}
    if(col==='members'){
      if(op==='get')return admin||isPD||(!!u&&u.uid===id);
      if(op==='list')return admin||isPD;
      if(op==='create'){
        if(!u||u.uid!==id||!data||data.revoked!==false)return false;
        return codeOk(s,data.role,data.code)}
      if(op==='update'){
        if(admin||isPD)return true;
        // Өөрийгөө кодоор сэргээх (15 хоног тутам): зөвхөн code/at/dev/dn, хасагдаагүй
        const cur=S[path];
        return !!u&&u.uid===id&&!!cur&&cur.revoked!==true&&Object.keys(data).every(k=>['code','at','dev','dn'].indexOf(k)>=0)&&codeOk(s,cur.role,data.code)}
      return admin||isPD}
    return canUse}};

const logout=page=>page.evaluate(async()=>{_doLogoutCore();await new Promise(r=>setTimeout(r,300))});
async function loginRaw(page,sc){
  await page.waitForSelector('#loginCode',{timeout:10000});
  await page.fill('#loginCode',sc);await page.fill('#loginPass','test1234');
  await page.click('#loginBtn');
  await page.waitForFunction(()=>document.getElementById('roleGate').classList.contains('open')||
    document.getElementById('homeView').classList.contains('active'),{timeout:15000});
  await page.waitForTimeout(500);
}
const gate=page=>page.evaluate(()=>({open:document.getElementById('roleGate').classList.contains('open'),
  home:document.getElementById('homeView').classList.contains('active'),
  txt:document.getElementById('roleGate').textContent.replace(/\s+/g,' ').trim(),
  accs:[...document.querySelectorAll('#rgDrop .rg-acc')].map(b=>b.textContent.replace(/\s+/g,' ').trim()),
  saved:!!document.getElementById('rgSaved'),chip:(document.getElementById('rgChip')||{}).textContent||'',
  nm:(document.getElementById('rgName')||{}).value||'',codeOn:!!(document.getElementById('rgCodeBox')||{classList:{contains:()=>false}}).classList.contains('on'),
  role:_role,sc:_sectionCode,email:fbAuth.currentUser&&fbAuth.currentUser.email}));
async function verify(page,role,name,code){
  await page.evaluate(async([role,name,code])=>{
    // Интерфэйсээр: албан тушаал → нэр + ✓ → 6 оронтой код
    if(_rgRole!==role){if(_rgRole)_rgBack();_rgPick(role,true)}
    document.getElementById('rgName').value=name;_rgOk(true);
    _rgSetCode(code);await roleVerify()},[role,name,code]);
  await page.waitForTimeout(1900);
  return page.evaluate(()=>({err:(document.getElementById('rgErr')||{}).textContent||'',
    open:document.getElementById('roleGate').classList.contains('open'),
    home:document.getElementById('homeView').classList.contains('active'),
    role:_role,name:_roleName,email:fbAuth.currentUser&&fbAuth.currentUser.email,uid:fbAuth.currentUser&&fbAuth.currentUser.uid}));
}
// Ногоон цоожтой товч → жагсаалтаас хүнээ дарна
async function useAcc(page,re){
  await page.click('#rgSaved');await page.waitForTimeout(350);
  const btns=await page.$$('#rgDrop .rg-acc');let hit=null;
  for(const b of btns){if(re.test(await b.textContent())){hit=b;break}}
  if(!hit)return {open:true,missing:true};
  await hit.click();await page.waitForTimeout(2200);
  return gate(page);
}
const memCount=(page,sc)=>page.evaluate(sc=>Object.keys(window.__fbStore).filter(k=>k.indexOf('sections/'+sc+'/members/')===0).length,sc);
// Тухайн хэсэгт паспорт үүсгэж n дэр бүртгэнэ
const work=(page,fid,n)=>page.evaluate(async([fid,n])=>{
  const ue=k=>({id:fid+'u'+k,type:'normal',label:k+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  DB.folders=(DB.folders||[]).concat([{id:fid,name:'Хавар '+fid,season:'хавар',year:'2026',date:'2026-04-01',
    sc:_sectionCode,tracks:[{id:fid+'t',num:3,kind:'station',sections:[ue(1)]}]}]);
  activeFolderId=fid;DB.tracks=DB.folders.find(f=>f.id===fid).tracks;saveDB();
  openTrack(fid+'t');openSection(fid+'u1');await new Promise(r=>setTimeout(r,420));
  for(let i=0;i<n;i++)await record(i%2?'bad':'normal');
  try{await flushSave(true)}catch(e){}
  await new Promise(r=>setTimeout(r,1800));
  return activeSec().sleepers.length},[fid,n]);
// Хэсэг бүрийн тэмдэглэлийг «үүл»-ээс шууд уншина (нэг хэсгийн хүн нөгөөгийнхийг дүрмээр уншиж чадахгүй)
const logsOf=(page,sc)=>page.evaluate(sc=>Object.keys(window.__fbStore).filter(k=>k.indexOf('sections/'+sc+'/log/')===0).map(k=>window.__fbStore[k]),sc);
const partsOf=(page,sc)=>page.evaluate(sc=>Object.keys(window.__fbStore).filter(k=>k.indexOf('sections/'+sc+'/parts/p_')===0).map(k=>k.split('/').pop()),sc);
const asAdmin=(page,fn)=>page.evaluate(async src=>{
  const sv={a:_isAdmin,u:fbAuth.currentUser,c:window.appConfirm};
  window.appConfirm=async()=>true;_isAdmin=true;fbAuth.currentUser={uid:'adm',email:'admin@railway.mn'};
  let r;try{r=await (new Function('return ('+src+')()'))()}finally{_isAdmin=sv.a;fbAuth.currentUser=sv.u;window.appConfirm=sv.c}
  return r},fn.toString());

(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await page.evaluate(RULE);

/* ── 1. Админ Мэдэгдэлд бүх ПД-д нэг код бичнэ ── */
let r=await asAdmin(page,async()=>{
  renderSyncSheet();await new Promise(r=>setTimeout(r,300));
  const has=!!document.getElementById('rlPdIn');
  const rnd=[...document.querySelectorAll('#roleBox button')].some(b=>/⟳|санамсаргүй/i.test(b.textContent+b.getAttribute('aria-label')));
  document.getElementById('rlPdIn').value='12345';await roleAdmSave();
  const short=(window.__fbStore['adminCodes/ALL']||{}).code||'';
  const ty=[document.getElementById('rlPdIn').getAttribute('inputmode'),document.getElementById('rlPdIn').maxLength];
  document.getElementById('rlPdIn').value='135790';await roleAdmSave();await new Promise(r=>setTimeout(r,200));
  return {has,rnd,short,ty,code:(window.__fbStore['adminCodes/ALL']||{}).code||'',val:(document.getElementById('rlPdIn')||{}).value}});
ok('Админы Мэдэгдэлд ПД-ийн код бичих талбар, санамсаргүй товчгүй',r.has&&!r.rnd,JSON.stringify(r));
ok('6 оронгүй код хадгалагдахгүй; талбар тооны гартай, 6 тэмдэгт',r.short===''&&r.ty[0]==='numeric'&&r.ty[1]===6,JSON.stringify(r));
ok('Админы бичсэн 6 оронтой код (бүх хэсэгт нэг) хадгалагдана',r.code==='135790'&&r.val==='135790',JSON.stringify(r));

/* ── 2. Хэсгийн хаягаар нэвтэрмэгц албан тушаалын цонх ── */
await loginRaw(page,'ПД-11');
let g=await gate(page);
const fol=await page.evaluate(()=>(DB.folders||[]).length);
ok('Нэвтэрмэгц албан тушаалын цонх гарна',g.open&&/Албан тушаалаар нэвтрэх/.test(g.txt),g.txt.slice(0,80));
ok('Кодгүйгээр Нүүр нээгдэхгүй, өгөгдөл уншихгүй; жагсаалтын товч алга',!g.home&&fol===0&&!g.saved,JSON.stringify({home:g.home,fol,saved:g.saved}));

/* ── 3. Буруу код ── */
r=await verify(page,'ПД','Б.Бат','999999');
ok('Буруу код: татгалзана',/код буруу/.test(r.err)&&r.open&&!r.role,JSON.stringify(r));
ok('Буруу код: хэсгийн хаягаар үлдэнэ',r.email==='pd-11@railway.mn',r.email);
r=await verify(page,'ПДБк','Б.Бат','135790');
ok('ПД-ийн кодоор өөр албан тушаал авч чадахгүй',/код буруу/.test(r.err)&&!r.role,JSON.stringify(r));

/* ── 4. ПД ── */
r=await verify(page,'ПД','Б.Бат','135790');
ok('ПД админы 6 оронтой кодоор апп руу орно',r.role==='ПД'&&!r.open&&r.home,JSON.stringify(r));
ok('Хүний бүртгэл рүү шилжинэ (pd-11.<утас>@)',/^pd-11\.[a-z0-9]+@railway\.mn$/.test(r.email||''),r.email);
const pd11=r.uid;

/* ── 5. ПД ажилтны кодыг өөрөө бичнэ ── */
r=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,400));
  const ins=ROLES.slice(1).map(x=>!!document.getElementById('rlc_'+x));
  document.getElementById('rlc_ПДБр').value='12';await roleCodesSave();
  const bad=JSON.stringify(window.__fbStore['sections/ПД-11/auth/codes']||null);
  document.getElementById('rlc_ПДБр').value='111222';document.getElementById('rlc_ПДБк').value='333444';
  await roleCodesSave();await new Promise(r=>setTimeout(r,300));
  return {ins,bad,c:window.__fbStore['sections/ПД-11/auth/codes']||{},me:(document.querySelector('#roleBox .rl-me')||{}).textContent||''}});
ok('ПД: 4 албан тушаалд код бичих талбар',r.ins.every(Boolean),JSON.stringify(r.ins));
ok('ПД: буруу урттай код хадгалагдахгүй',r.bad==='null',r.bad);
ok('ПД: бичсэн код яг тэр хэвээр (санамсаргүй биш)',r.c['ПДБр']==='111222'&&r.c['ПДБк']==='333444'&&r.c['ПР-5']==='',JSON.stringify(r.c));
ok('Мэдээлэлд өөрийн албан тушаал',/ПД/.test(r.me)&&/Б\.Бат/.test(r.me),r.me);

/* ── 6. ПД-11 дээр ажил ── */
let n=await work(page,'f11',3);
ok('ПД-11 ПД: 3 дэр бүртгэв',n===3,n);

/* ── 7. Нэг утсанд ПД-11 ПДБр ── */
await logout(page);await loginRaw(page,'ПД-11');
g=await gate(page);
ok('Дахин нэвтрэхэд ногоон цоожны товчинд энэ утсан дахь хүн жагсана',g.open&&g.saved&&g.accs.length===1&&/ПД.*Б\.Бат.*хоног/.test(g.accs[0]),JSON.stringify(g.accs));
r=await verify(page,'ПДБр','Д.Дорж','111222');
ok('Нэг утсанд өөр албан тушаалаар (ПДБр) орно',r.role==='ПДБр'&&r.home&&r.uid!==pd11,JSON.stringify(r));
r=await page.evaluate(async()=>{
  activeFolderId='f11';DB.tracks=DB.folders.find(f=>f.id==='f11').tracks;
  openTrack('f11t');openSection('f11u1');await new Promise(r=>setTimeout(r,420));
  const n0=activeSec().sleepers.length;await record('normal');
  const toast=(document.getElementById('toast')||{}).textContent||'';
  openEditSleeper(1);await new Promise(r=>setTimeout(r,150));
  openTypeModal();const ty=document.getElementById('typeModal').classList.contains('open');
  openReplModal();await new Promise(r=>setTimeout(r,150));
  const rp=document.getElementById('replModal').classList.contains('open');
  ['replModal','typeModal','editSleeperModal'].forEach(id=>{try{closeModal(id)}catch(e){}});
  openAddFolder();const af=document.getElementById('addFolderModal').classList.contains('open');
  return {n0,n1:activeSec().sleepers.length,toast,ty,rp,af,can:Object.keys(ROLE_CAN).filter(_can)}});
ok('ПДБр ПД-ийн бүртгэлийг харна (3 дэр)',r.n0===3,JSON.stringify(r));
ok('ПДБр бүртгэж чадахгүй, шалтгааныг хэлнэ',r.n1===3&&/ПДБр.*«бүртгэх» эрх алга/.test(r.toast),JSON.stringify(r));
ok('ПДБр солилт оруулна; төрөл өөрчлөх, паспорт үүсгэх хаалттай',r.rp&&!r.ty&&!r.af,JSON.stringify(r));
ok('ПДБр-ийн эрх яг хүснэгтээр: солилт ба Excel',JSON.stringify(r.can)==='["repl","export"]',JSON.stringify(r.can));
/* v224: товч нуух биш, функц өөрөө шалгана. Удаан дарах, гараар тоо
   засах, төрөл солих, сумын бүртгэл эхлүүлэх/схем солих, импорт нь v223
   хүртэл ямар ч албан тушаалд нээлттэй байв (tests/rolefuzz.js олсон). */
r=await page.evaluate(async()=>{
  let asked=0;window.appConfirm=async()=>{asked++;return true};
  const tr=()=>DB.folders.find(f=>f.id==='f11').tracks.length,t0=tr();
  const toast=()=>(document.getElementById('toast')||{}).textContent||'';
  const open=id=>document.getElementById(id).classList.contains('open');
  openTrack('f11t');openOverrideModal('f11u1');const ov=open('overrideModal');
  openSection('f11u1');await new Promise(r=>setTimeout(r,200));
  openSecType();const stp=open('secTypeModal');
  ['overrideModal','secTypeModal'].forEach(id=>{try{closeModal(id)}catch(e){}});
  // Төлөвлөгөөний цонх нээлттэй үлдсэн мэт (албан тушаал солигдох гэх мэт)
  editIdx=0;_planMode='sec';savePlan('wood');const pl=planAt(activeSec(),0)||null;
  goHome();await confirmDeleteTrack('f11t');const tDel=toast(),a1=asked;
  // Сумын шалгалтад түр паспорт (хадгалахгүй — ПДБр сумын паспорт үүсгэх эрхгүй)
  DB.sw=(DB.sw||[]).concat([{id:'W11',name:'Хавар сум',season:'хавар',year:'2026',date:'2026-04-10',sc:'ПД-11',
    turnouts:[{id:'w11a',num:1,mak:'Р-65',mark:'1/9',head:null,it:''},
              {id:'w11b',num:2,mak:'Р-65',mark:'1/11',head:2,it:'nnnbn',slFast:'APC'}]}]);
  const W=()=>DB.sw.find(f=>f.id==='W11');swFolderId='W11';
  const tu=id=>(W().turnouts||[]).find(x=>x.id===id)||{};
  openSwRec('w11a');const hm=open('swHeadModal'),tSw=toast();
  document.getElementById('swHeadN').value='2';saveSwHead();
  swTurnoutId='w11b';showView('swRecView');renderSwRec();
  openSwSchemeModal(false);const sch=open('swSchemeModal');pickSwScheme('CZ');
  await confirmDelSwTurnout('w11b');
  const out={t0,t1:tr(),tDel,a1,ov,stp,pl,hm,tSw,head:tu('w11a').head,fast:tu('w11b').slFast,nT:W().turnouts.length};
  asked=0;await manualLocalImport();const tImp=toast();await _checkLocalImport();out.imp=asked;out.tImp=tImp;
  ['overrideModal','secTypeModal','swHeadModal','swSchemeModal'].forEach(id=>{try{closeModal(id)}catch(e){}});
  DB.sw=DB.sw.filter(f=>f.id!=='W11');swFolderId=null;goHome();
  return out});
ok('ПДБр удаан дарж зам устгахгүй — асуухгүй, шалтгааныг хэлнэ',r.t1===r.t0&&r.t0>0&&r.a1===0&&/ПДБр.*«устгах» эрх алга/.test(r.tDel),JSON.stringify(r));
ok('ПДБр дэрийн тоог гараар засах, курсороос хойш төрөл солих цонх нээхгүй',!r.ov&&!r.stp,JSON.stringify(r));
ok('ПДБр солих дэр төлөвлөхгүй (цонх нээлттэй үлдсэн ч хадгалах функц шалгана)',!r.pl,JSON.stringify(r));
ok('ПДБр сумын бүртгэл эхлүүлэхгүй (рам замын дэрийн тоо), шалтгааныг хэлнэ',!r.hm&&r.head===null&&/бүртгэл эхлээгүй/.test(r.tSw),JSON.stringify(r));
ok('ПДБр сумын схем солихгүй, сум устгахгүй',!r.sch&&r.fast==='APC'&&r.nT===2,JSON.stringify(r));
ok('ПДБр-д хуучин өгөгдөл импортлох санал гарахгүй (паспорт үүсгэдэг)',r.imp===0&&/«шинэ паспорт үүсгэх» эрх алга/.test(r.tImp),JSON.stringify(r));
const br11=await page.evaluate(()=>fbAuth.currentUser.uid);

/* ── 8. Нэг утсанд өөр хэсэг (ПД-12) ── */
await logout(page);await loginRaw(page,'ПД-12');
g=await gate(page);
ok('Өөр хэсэгт ПД-11-ийн хүмүүс жагсахгүй',g.open&&!g.saved&&g.accs.length===0,JSON.stringify(g.accs));
r=await verify(page,'ПД','Г.Гэрэл','135790');
ok('Админы нэг кодоор өөр хэсгийн ПД орно',r.role==='ПД'&&r.home&&/^pd-12\./.test(r.email||''),JSON.stringify(r));
r=await page.evaluate(()=>(DB.folders||[]).map(f=>f.id));
ok('ПД-12-д ПД-11-ийн паспорт харагдахгүй',r.indexOf('f11')<0,JSON.stringify(r));
n=await work(page,'f12',2);
ok('ПД-12 ПД: 2 дэр бүртгэв',n===2,n);
r=await page.evaluate(()=>window.__fbStore['sections/ПД-12/auth/codes']||null);
ok('ПД-11-ийн ажилтны код ПД-12-т хамаарахгүй',r===null,JSON.stringify(r));

/* ── 9. ПД-11 руу буцаж ПД-ээр ── */
await logout(page);await loginRaw(page,'ПД-11');
g=await gate(page);
ok('ПД-11-д зөвхөн ПД-11-ийн 2 хүн жагсана',g.accs.length===2&&g.accs.some(a=>/ПДБр.*Д\.Дорж/.test(a))&&g.accs.some(a=>/ПД .*Б\.Бат|ПДБ\.Бат|^ПД\s*Б\.Бат/.test(a)),JSON.stringify(g.accs));
g=await useAcc(page,/Б\.Бат/);
ok('Жагсаалтаас сонгоход код асуулгүй орно',!g.open&&g.home&&g.role==='ПД'&&g.sc==='ПД-11',JSON.stringify(g).slice(0,160));
r=await page.evaluate(()=>{const f=(DB.folders||[]).find(x=>x.id==='f11');
  return {ids:(DB.folders||[]).map(x=>x.id),n:f?f.tracks[0].sections[0].sleepers.length:-1}});
ok('ПД-11-ийн ажил бүтэн (3 дэр), ПД-12-ийнх холилдоогүй',r.n===3&&r.ids.indexOf('f12')<0,JSON.stringify(r));

/* ── 10. Тэмдэглэл, үүлэн өгөгдөл холилдохгүй ── */
const L11=await logsOf(page,'ПД-11'),L12=await logsOf(page,'ПД-12');
const who=L=>[...new Set(L.filter(x=>x.r).map(x=>x.r+':'+x.nm))].sort();
ok('ПД-11 тэмдэглэлд зөвхөн ПД-11-ийн хүмүүс',JSON.stringify(who(L11))==='["ПД:Б.Бат","ПДБр:Д.Дорж"]',JSON.stringify(who(L11)));
ok('ПД-12 тэмдэглэлд зөвхөн ПД-12-ийн хүн',JSON.stringify(who(L12))==='["ПД:Г.Гэрэл"]',JSON.stringify(who(L12)));
ok('Бүртгэл эхэлсэн тэмдэглэл зөв хүний нэрээр',L11.some(x=>x.t==='rec'&&x.r==='ПД'&&x.nm==='Б.Бат')&&L12.some(x=>x.t==='rec'&&x.nm==='Г.Гэрэл'),
  JSON.stringify(L11.concat(L12).filter(x=>x.t==='rec').map(x=>x.nm+':'+x.txt)));
const P11=await partsOf(page,'ПД-11'),P12=await partsOf(page,'ПД-12');
ok('Үүлэнд паспорт өөр өөрийн хэсэгт',P11.indexOf('p_f11')>=0&&P11.indexOf('p_f12')<0&&P12.indexOf('p_f12')>=0&&P12.indexOf('p_f11')<0,JSON.stringify({P11,P12}));
r=await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^pu5_daccs_/.test(k)).map(k=>k+':'+JSON.parse(localStorage.getItem(k)).map(a=>a.role).join(',')).sort());
ok('Утсанд хүмүүс хэсэг тус бүрд тусдаа хадгалагдана',JSON.stringify(r)==='["pu5_daccs_ПД-11:ПДБр,ПД","pu5_daccs_ПД-12:ПД"]',JSON.stringify(r));

/* ── 11. Хасах ── */
r=await page.evaluate(async uid=>{window.appConfirm=async()=>true;
  await roleRevoke(uid,true,'ПДБр');await new Promise(r=>setTimeout(r,200));
  return {m:window.__fbStore['sections/ПД-11/members/'+uid],c:window.__fbStore['sections/ПД-11/auth/codes']}},br11);
ok('ПД хасахад гишүүн хасагдаж, тэр албан тушаалын код хоосорно',r.m&&r.m.revoked===true&&r.c['ПДБр']==='',JSON.stringify(r));
// «Мэдээлэл» товч: хаалттай эхэлнэ, дарахад нээгдэнэ, товойсон/өнгөт; дотор нь дарахад хаагдахгүй, гадна дарахад хаагдана
r=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,450));
  const i=document.getElementById('rlInfo'),t=document.getElementById('rlInfoTog'),cs=getComputedStyle(t);
  const st={shadow:cs.boxShadow!=='none',color:cs.color,txt:getComputedStyle(document.querySelector('.rl-r')).color};
  const c0=!i.classList.contains('on')&&i.getBoundingClientRect().height<2;
  t.click();await new Promise(r=>setTimeout(r,400));
  const o=i.classList.contains('on')&&i.getBoundingClientRect().height>40;
  document.querySelector('#rlCodes input').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await new Promise(r=>setTimeout(r,80));
  const stay=i.classList.contains('on');
  document.querySelector('.act-hd').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await new Promise(r=>setTimeout(r,80));
  return {c0,o,stay,c1:!i.classList.contains('on'),st}});
ok('«Мэдээлэл» товч — анх хаалттай, дарахад нээгдэнэ',r.c0&&r.o,JSON.stringify(r));
ok('«Мэдээлэл» дотор (код бичихэд) хаагдахгүй, гадна дарахад хаагдана',r.stay&&r.c1,JSON.stringify(r));
ok('Товч товойсон, үсэг нь энгийн бичвэрээс өөр өнгөтэй',r.st.shadow&&r.st.color!==r.st.txt,JSON.stringify(r.st));
// «Баталгаажсан хүмүүс» товч: хаалттай эхэлнэ, дарахад нээгдэнэ, гадна дарахад хаагдана; хасагдсан хүн, «Сэргээх» алга
r=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,450));
  const l=document.getElementById('rlMembers'),tog=document.getElementById('rlMemTog');
  const closed0=!!tog&&!l.classList.contains('on')&&l.getBoundingClientRect().height<2;
  tog.click();await new Promise(r=>setTimeout(r,400));
  const open=l.classList.contains('on')&&l.getBoundingClientRect().height>20&&tog.getAttribute('aria-expanded')==='true';
  const txt=l.textContent,n=document.getElementById('rlMemN').textContent;
  const restore=[...l.querySelectorAll('button')].some(b=>/Сэргээх/.test(b.textContent));
  document.querySelector('.act-hd').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
  await new Promise(r=>setTimeout(r,100));
  return {closed0,open,txt,n,restore,closed1:!l.classList.contains('on')}});
ok('«Баталгаажсан хүмүүс» товч — анх хаалттай, дарахад нээгдэнэ',r.closed0&&r.open,JSON.stringify(r).slice(0,160));
ok('Хасагдсан хүн жагсаалтад харагдахгүй, «Сэргээх» товч алга',!/Д\.Дорж/.test(r.txt)&&!/хассан/.test(r.txt)&&!r.restore&&r.n==='1',JSON.stringify({txt:r.txt.replace(/\s+/g,' ').slice(0,80),n:r.n,restore:r.restore}));
ok('Өөр газар дарахад жагсаалт нуугдана',r.closed1,JSON.stringify(r).slice(0,80));
await logout(page);await loginRaw(page,'ПД-11');
g=await useAcc(page,/Д\.Дорж/);
ok('Хассан хүн жагсаалтаас орвол ар талын шалгалтаар «хассан» цонх бүтэн дэлгэцээр хаана',g.open&&/хассан/.test(g.txt)&&await page.evaluate(()=>_role===null),g.txt.slice(0,120));
r=await verify(page,'ПДБр','Д.Дорж','111222');
ok('Хассан хүн хуучин кодоор дахин орж чадахгүй',/хассан|код буруу/.test(r.err)&&!r.home,JSON.stringify(r));

/* ── 12. Таах оролдлого: 5 удаа буруу → 10 минут энэ утаснаас ямар ч хаягаар орохгүй ── */
await page.evaluate(()=>localStorage.removeItem('pu5_rgfail'));
for(let i=0;i<3;i++)await verify(page,'ПДБст','Х.Хан','000000');
r=await verify(page,'ПДБст','Х.Хан','000000');
ok('Хаагдахаас өмнө үлдсэн оролдлогыг хэлнэ',/1 оролдлого үлдлээ/.test(r.err),r.err);
r=await verify(page,'ПДБст','Х.Хан','000000');
ok('5 дахь буруу кодоор 10 минут хаагдана',/10 минут хаалттай/.test(r.err),r.err);
r=await page.evaluate(()=>({locked:document.querySelector('#roleGate .rg-card').classList.contains('locked'),red:document.getElementById('rgStage').classList.contains('err')}));
ok('Хаалттай үед оролт идэвхгүй, гэрэл улаан',r.locked&&r.red,JSON.stringify(r));
r=await verify(page,'ПД','Б.Бат','135790');
ok('Хаалттай үед зөв кодоор ч орохгүй',!r.home&&/хаалттай/.test(r.err),JSON.stringify(r));
r=await page.evaluate(async()=>{const a=_devAccs('ПД-11');const i=a.findIndex(x=>_accLive(x));await roleUse(i);await new Promise(r=>setTimeout(r,400));
  return {home:document.getElementById('homeView').classList.contains('active'),msg:document.getElementById('rgErr').textContent}});
ok('Хаалттай үед жагсаалтаас (код асуулгүй) ч орохгүй',!r.home&&/хаалттай/.test(r.msg),JSON.stringify(r));
await logout(page);
await page.fill('#loginCode','ПД-12');await page.fill('#loginPass','test1234');await page.click('#loginBtn');await page.waitForTimeout(1200);
r=await page.evaluate(()=>({err:(document.getElementById('loginErr')||{}).textContent||'',gate:document.getElementById('roleGate').classList.contains('open'),sc:_sectionCode}));
ok('Хаалттай үед өөр хэсгийн хаягаар ч нэвтрэхгүй',/хаалттай/.test(r.err)&&!r.gate,JSON.stringify(r));
// 10 минут өнгөрсний дараа нээгдэнэ
await page.evaluate(()=>{const f=JSON.parse(localStorage.getItem('pu5_rgfail'));f.t=Date.now()-10*60000-1000;localStorage.setItem('pu5_rgfail',JSON.stringify(f))});
await page.evaluate(()=>{const e=document.getElementById('loginErr');if(e)e.style.display='none'});
await loginRaw(page,'ПД-11');
g=await gate(page);
ok('10 минутын дараа дахин нэвтэрч болно',g.open&&!/хаалттай/.test(g.txt),g.txt.slice(0,100));
r=await verify(page,'ПДБст','Х.Хан','000000');
ok('Хаалт дууссаны дараа тоолуур шинээр эхэлнэ',/^Нэвтрэх нэр эсвэл код буруу байна$/.test(r.err),r.err);
await page.evaluate(()=>localStorage.removeItem('pu5_rgfail'));

/* ── 13. Хүснэгт бүтэн ── */
r=await page.evaluate(()=>{const o={},sv=_role;
  ROLES.forEach(x=>{_role=x;o[x]=Object.keys(ROLE_CAN).filter(_can).join(',')});_role=null;o.none=Object.keys(ROLE_CAN).filter(_can).join(',');_role=sv;return o});
ok('ПД — бүх эрх',r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes,export',r['ПД']);
ok('ПДБк — бүртгэл, солилт, төлөвлөх, зам нэмэх (орлого, паспорт, устгах, код үгүй)',r['ПДБк']==='rec,repl,plan,addTrk,export',r['ПДБк']);
ok('ПДБр, ПДБст, ПР-5 — солилт ба Excel (v225: Excel-ийг админ тохируулна)',r['ПДБр']==='repl,export'&&r['ПДБст']==='repl,export'&&r['ПР-5']==='repl,export',JSON.stringify(r));
ok('Баталгаажаагүй — ямар ч эрхгүй',r.none==='',r.none);

/* ── 14. ПДБк ба профайл ── */
g=await useAcc(page,/Б\.Бат/);
await page.evaluate(async()=>{openSyncSheet();await new Promise(r=>setTimeout(r,300));document.getElementById('rlc_ПДБр').value='555666';await roleCodesSave()});
await logout(page);await loginRaw(page,'ПД-11');
r=await verify(page,'ПДБк','Ц.Цэцэг','333444');
ok('ПДБк орж бүртгэнэ, устгахгүй',r.role==='ПДБк'&&r.home&&await page.evaluate(()=>_can('rec')&&!_can('del')),JSON.stringify(r));
r=await page.evaluate(async()=>{openProfSheet();await new Promise(r=>setTimeout(r,300));return (document.getElementById('pfRole')||{}).textContent||''});
ok('Профайлд албан тушаал, нэр',/ПДБк/.test(r)&&/Ц\.Цэцэг/.test(r),r);

/* ── 15. 15 хоногийн хугацаа ── */
// ПДБк одоо нэвтэрсэн. Апп дахин нээгдэхэд (сесс сэргэх) 15 хоног өнгөрсөн бол
const ageAcc=(name,days)=>page.evaluate(([name,days])=>{const k='pu5_daccs_ПД-11',a=JSON.parse(localStorage.getItem(k));
  a.forEach(x=>{if(x.name===name)x.vt=Date.now()-days*864e5});localStorage.setItem(k,JSON.stringify(a))},[name,days]);
await ageAcc('Ц.Цэцэг',16);
await page.evaluate(async()=>{_afterLogin();await new Promise(r=>setTimeout(r,700))});
g=await gate(page);
ok('15 хоног өнгөрсөн бол апп дахин нээгдэхэд код асууна',g.open&&!g.home||g.open,JSON.stringify(g).slice(0,140));
ok('Хүн, албан тушаал бөглөгдсөн хэвээр зөвхөн код асууна',g.chip==='ПДБк'&&g.nm==='Ц.Цэцэг'&&g.codeOn&&/15 хоног/.test(g.txt),JSON.stringify({chip:g.chip,nm:g.nm,codeOn:g.codeOn}));
const bkUid=await page.evaluate(()=>fbAuth.currentUser.uid),mc0=await memCount(page,'ПД-11');
r=await verify(page,'ПДБк','Ц.Цэцэг','333444');
ok('Кодоо дахин оруулахад хуучин бүртгэлээ сэргээнэ (шинэ хүн нэмэгдэхгүй)',r.role==='ПДБк'&&r.home&&r.uid===bkUid&&await memCount(page,'ПД-11')===mc0,JSON.stringify({uid:r.uid,bkUid,mc0}));
await ageAcc('Б.Бат',16);
await logout(page);await loginRaw(page,'ПД-11');
g=await gate(page);
ok('15 хоног дууссан хүн жагсаалтад харагдахгүй',g.accs.every(a=>!/Б\.Бат/.test(a))&&g.accs.some(a=>/Ц\.Цэцэг/.test(a)),JSON.stringify(g.accs));
r=await verify(page,'ПД','Б.Бат','135790');
ok('Дууссан хүн кодоо оруулбал өмнөх бүртгэлээрээ орно',r.role==='ПД'&&r.home&&r.uid===pd11,JSON.stringify({uid:r.uid,pd11}));
r=await page.evaluate(()=>{const a=JSON.parse(localStorage.getItem('pu5_daccs_ПД-11')).find(x=>x.name==='Б.Бат');return Math.round((Date.now()-a.vt)/1000)});
ok('Хугацаа дахин 15 хоногоор шинэчлэгдэнэ',r<60,r+' сек');

/* ── 16. Гарахад цэвэрлэгдэнэ ── */
await logout(page);
r=await page.evaluate(()=>({role:_role,gate:document.getElementById('roleGate').classList.contains('open'),can:_can('repl')}));
ok('Гарахад албан тушаалын төлөв үлдэхгүй',r.role===null&&!r.gate&&!r.can,JSON.stringify(r));
r=await page.evaluate(()=>[_codeFromEmail('pd-11.ab12cd34@railway.mn'),_codeFromEmail('pd-6@railway.mn'),_isDevAcc({email:'pd-6.x@railway.mn'}),_isDevAcc({email:'pd-6@railway.mn'})]);
ok('Хүний бүртгэл ба хэсгийн хаяг хоёулаа зөв хэсэгт',JSON.stringify(r)==='["ПД-11","ПД-6",true,false]',JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|permission|insufficient/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
