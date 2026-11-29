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
        if(typeof data.code!=='string'||data.code.length<6||data.code.length>16)return false;
        if(data.role==='ПД')return !!S['adminCodes/ALL']&&S['adminCodes/ALL'].code===data.code;
        const c=S['sections/'+s+'/auth/codes']||{};
        return ['ПДБк','ПДБр','ПДБст','ПР-5'].indexOf(data.role)>=0&&c[data.role]===data.code}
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
  accs:[...document.querySelectorAll('#roleGate .rg-acc')].map(b=>b.textContent.replace(/\s+/g,' ').trim()),
  role:_role,sc:_sectionCode,email:fbAuth.currentUser&&fbAuth.currentUser.email}));
async function verify(page,role,name,code){
  await page.evaluate(async([role,name,code])=>{
    document.getElementById('rgRole').value=role;
    document.getElementById('rgName').value=name;
    document.getElementById('rgCode').value=code;
    await roleVerify()},[role,name,code]);
  await page.waitForTimeout(900);
  return page.evaluate(()=>({err:(document.getElementById('rgErr')||{}).textContent||'',
    open:document.getElementById('roleGate').classList.contains('open'),
    home:document.getElementById('homeView').classList.contains('active'),
    role:_role,name:_roleName,email:fbAuth.currentUser&&fbAuth.currentUser.email,uid:fbAuth.currentUser&&fbAuth.currentUser.uid}));
}
async function useAcc(page,re){
  const i=await page.evaluate(src=>[...document.querySelectorAll('#roleGate .rg-acc')].findIndex(b=>new RegExp(src).test(b.textContent)),re.source);
  await page.evaluate(i=>roleUse(i),i);await page.waitForTimeout(1500);
  return gate(page);
}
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
  document.getElementById('rlPdIn').value='ab';await roleAdmSave();
  const short=(window.__fbStore['adminCodes/ALL']||{}).code||'';
  document.getElementById('rlPdIn').value='Master-2026';await roleAdmSave();await new Promise(r=>setTimeout(r,200));
  return {has,rnd,short,code:(window.__fbStore['adminCodes/ALL']||{}).code||'',val:(document.getElementById('rlPdIn')||{}).value}});
ok('Админы Мэдэгдэлд ПД-ийн код бичих талбар, санамсаргүй товчгүй',r.has&&!r.rnd,JSON.stringify(r));
ok('Хэт богино код хадгалагдахгүй',r.short==='',JSON.stringify(r));
ok('Админы бичсэн код (бүх хэсэгт нэг) хадгалагдана',r.code==='MASTER2026'&&r.val==='MASTER2026',JSON.stringify(r));

/* ── 2. Хэсгийн хаягаар нэвтэрмэгц албан тушаалын цонх ── */
await loginRaw(page,'ПД-11');
let g=await gate(page);
const fol=await page.evaluate(()=>(DB.folders||[]).length);
ok('Нэвтэрмэгц албан тушаалын цонх гарна',g.open&&/Албан тушаалаар нэвтрэх/.test(g.txt),g.txt.slice(0,80));
ok('Кодгүйгээр Нүүр нээгдэхгүй, өгөгдөл уншихгүй',!g.home&&fol===0&&g.accs.length===0,JSON.stringify({home:g.home,fol,accs:g.accs}));

/* ── 3. Буруу код ── */
r=await verify(page,'ПД','Б.Бат','WRONG123');
ok('Буруу код: татгалзана',/Код буруу/.test(r.err)&&r.open&&!r.role,JSON.stringify(r));
ok('Буруу код: хэсгийн хаягаар үлдэнэ',r.email==='pd-11@railway.mn',r.email);
r=await verify(page,'ПДБк','Б.Бат','MASTER2026');
ok('ПД-ийн кодоор өөр албан тушаал авч чадахгүй',/Код буруу/.test(r.err)&&!r.role,JSON.stringify(r));

/* ── 4. ПД ── */
r=await verify(page,'ПД','Б.Бат','master-2026');
ok('ПД админы кодоор шууд апп руу орно',r.role==='ПД'&&!r.open&&r.home,JSON.stringify(r));
ok('Хүний бүртгэл рүү шилжинэ (pd-11.<утас>@)',/^pd-11\.[a-z0-9]+@railway\.mn$/.test(r.email||''),r.email);
const pd11=r.uid;

/* ── 5. ПД ажилтны кодыг өөрөө бичнэ ── */
r=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,400));
  const ins=ROLES.slice(1).map(x=>!!document.getElementById('rlc_'+x));
  document.getElementById('rlc_ПДБр').value='ab';await roleCodesSave();
  const bad=JSON.stringify(window.__fbStore['sections/ПД-11/auth/codes']||null);
  document.getElementById('rlc_ПДБр').value='brig-01';document.getElementById('rlc_ПДБк').value='Shalga22';
  await roleCodesSave();await new Promise(r=>setTimeout(r,300));
  return {ins,bad,c:window.__fbStore['sections/ПД-11/auth/codes']||{},me:(document.querySelector('#roleBox .rl-me')||{}).textContent||''}});
ok('ПД: 4 албан тушаалд код бичих талбар',r.ins.every(Boolean),JSON.stringify(r.ins));
ok('ПД: буруу урттай код хадгалагдахгүй',r.bad==='null',r.bad);
ok('ПД: бичсэн код яг тэр хэвээр (санамсаргүй биш)',r.c['ПДБр']==='BRIG01'&&r.c['ПДБк']==='SHALGA22'&&r.c['ПР-5']==='',JSON.stringify(r.c));
ok('Мэдээлэлд өөрийн албан тушаал',/ПД/.test(r.me)&&/Б\.Бат/.test(r.me),r.me);

/* ── 6. ПД-11 дээр ажил ── */
let n=await work(page,'f11',3);
ok('ПД-11 ПД: 3 дэр бүртгэв',n===3,n);

/* ── 7. Нэг утсанд ПД-11 ПДБр ── */
await logout(page);await loginRaw(page,'ПД-11');
g=await gate(page);
ok('Дахин нэвтрэхэд энэ утсан дахь хүмүүс жагсана',g.open&&g.accs.length===1&&/ПД.*Б\.Бат/.test(g.accs[0]),JSON.stringify(g.accs));
r=await verify(page,'ПДБр','Д.Дорж','BRIG01');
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
ok('ПДБр-ийн эрх яг хүснэгтээр: зөвхөн солилт',JSON.stringify(r.can)==='["repl"]',JSON.stringify(r.can));
const br11=await page.evaluate(()=>fbAuth.currentUser.uid);

/* ── 8. Нэг утсанд өөр хэсэг (ПД-12) ── */
await logout(page);await loginRaw(page,'ПД-12');
g=await gate(page);
ok('Өөр хэсэгт ПД-11-ийн хүмүүс жагсахгүй',g.open&&g.accs.length===0,JSON.stringify(g.accs));
r=await verify(page,'ПД','Г.Гэрэл','MASTER2026');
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
await logout(page);await loginRaw(page,'ПД-11');
g=await useAcc(page,/Д\.Дорж/);
ok('Хассан хүн жагсаалтаас орох гэвэл «хассан» гэж зогсооно',g.open&&!g.home&&/хассан/.test(g.txt),g.txt.slice(0,120));
r=await verify(page,'ПДБр','Д.Дорж','BRIG01');
ok('Хассан хүн хуучин кодоор шинээр орж чадахгүй',/Код буруу/.test(r.err)&&!r.home,JSON.stringify(r));

/* ── 12. Таах оролдлого ── */
for(let i=0;i<4;i++)await verify(page,'ПДБст','Х.Хан','ZZZZZZZZ');
r=await verify(page,'ПДБст','Х.Хан','ZZZZZZZZ');
ok('5 удаа буруу бол түр хаана',/Олон удаа буруу/.test(r.err),r.err);
await page.evaluate(()=>localStorage.removeItem('pu5_rgfail'));

/* ── 13. Хүснэгт бүтэн ── */
r=await page.evaluate(()=>{const o={},sv=_role;
  ROLES.forEach(x=>{_role=x;o[x]=Object.keys(ROLE_CAN).filter(_can).join(',')});_role=null;o.none=Object.keys(ROLE_CAN).filter(_can).join(',');_role=sv;return o});
ok('ПД — бүх эрх',r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes',r['ПД']);
ok('ПДБк — бүртгэл, солилт, агуулах, төлөвлөх, зам нэмэх',r['ПДБк']==='rec,repl,store,plan,addTrk',r['ПДБк']);
ok('ПДБр, ПДБст, ПР-5 — зөвхөн солилт',r['ПДБр']==='repl'&&r['ПДБст']==='repl'&&r['ПР-5']==='repl',JSON.stringify(r));
ok('Баталгаажаагүй — ямар ч эрхгүй',r.none==='',r.none);

/* ── 14. ПДБк ба профайл ── */
g=await useAcc(page,/Б\.Бат/);
await page.evaluate(async()=>{openSyncSheet();await new Promise(r=>setTimeout(r,300));document.getElementById('rlc_ПДБр').value='BRIG02';await roleCodesSave()});
await logout(page);await loginRaw(page,'ПД-11');
r=await verify(page,'ПДБк','Ц.Цэцэг','SHALGA22');
ok('ПДБк орж бүртгэнэ, устгахгүй',r.role==='ПДБк'&&r.home&&await page.evaluate(()=>_can('rec')&&!_can('del')),JSON.stringify(r));
r=await page.evaluate(async()=>{openProfSheet();await new Promise(r=>setTimeout(r,300));return (document.getElementById('pfRole')||{}).textContent||''});
ok('Профайлд албан тушаал, нэр',/ПДБк/.test(r)&&/Ц\.Цэцэг/.test(r),r);

/* ── 15. Гарахад цэвэрлэгдэнэ ── */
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
