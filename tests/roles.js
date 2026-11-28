/* ══════════════════════════════════════════════════════════════
   АЛБАН ТУШААЛЫН ЭРХ (v214) — CLAUDE.md-ийн хүснэгт

   · Эрхийн горим унтраалттай: хуучнаараа нэвтэрнэ, хүссэн нь урьдчилан
     баталгаажна (Мэдэгдэл → Мэдээлэл)
   · Код буруу бол татгалзана, одоогийн сесс хөндөгдөхгүй, 5 удаа буруу
     бол түр хаана
   · ПД ажилтны код үүсгэнэ, баталгаажсан утсыг харж, хасна
   · Албан тушаал бүр зөвхөн өөрийн эрхтэй (код оруулж нээх боломжгүй)
   · Горим асаалттай: баталгаажаагүй утас аппад огт орохгүй (харах ч үгүй)
   · Хассан утас орохгүй, баталгаажсан утас дахин нэвтрэхэд өөрөө сэргэнэ

   Хуурамч Firebase дүрэм хэрэгжүүлдэггүй тул firestore.rules-ийн
   логикийг доорх RULE-д давтан бичсэн (жинхэнэ дүрмийг tests/rules/
   эмулятороор шалгана).
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const SC='ПД-11';
const RULE=()=>{
  const S=window.__fbStore;
  const lat=s=>s.toLowerCase().replace(/п/g,'p').replace(/д/g,'d');
  window.__fbRule=(op,path,data,u)=>{
    const p=path.split('/');
    const admin=!!u&&u.email==='admin@railway.mn';
    if(p[0]==='adminCodes')return admin;
    if(p[0]!=='sections')return !!u;
    if(p[1]==='sw-specs')return op==='get'?!!u:admin;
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
        if(data.role==='ПД')return !!S['adminCodes/'+s]&&S['adminCodes/'+s].code===data.code;
        const c=S['sections/'+s+'/auth/codes']||{};
        return ['ПДБк','ПДБр','ПДБст','ПР-5'].indexOf(data.role)>=0&&!!c[data.role]&&c[data.role]===data.code}
      return admin||isPD}
    return canUse}};

// Шинэ утас: энэ утасны бүх тэмдгийг арилгана (өөр төхөөрөмж дуурайна)
const newPhone=page=>page.evaluate(()=>{
  Object.keys(localStorage).filter(k=>/^pu5_(dacc|role|rgfail|dev|actlogin)/.test(k)).forEach(k=>localStorage.removeItem(k))});
const logout=page=>page.evaluate(async()=>{_doLogoutCore();await new Promise(r=>setTimeout(r,300))});
async function loginRaw(page){
  await page.waitForSelector('#loginCode',{timeout:10000});
  await page.fill('#loginCode','ПД-11');await page.fill('#loginPass','test1234');
  await page.click('#loginBtn');
  await page.waitForFunction(()=>document.getElementById('roleGate').classList.contains('open')||
    document.getElementById('homeView').classList.contains('active'),{timeout:15000});
  await page.waitForTimeout(600);
}
async function verify(page,role,name,code){
  return page.evaluate(async([role,name,code])=>{
    document.getElementById('rgRole').value=role;
    document.getElementById('rgName').value=name;
    document.getElementById('rgCode').value=code;
    await roleVerify();await new Promise(r=>setTimeout(r,250));
    return {err:(document.getElementById('rgErr')||{}).textContent||'',open:document.getElementById('roleGate').classList.contains('open'),
      role:_role,email:fbAuth.currentUser&&fbAuth.currentUser.email}
  },[role,name,code]);
}
const st=(page,k)=>page.evaluate(k=>window.__fbStore[k]||null,k);

(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await page.evaluate(RULE);
await B.login(page,SC);

/* ── 1. Горим унтраалттай: хуучнаараа ── */
let r=await page.evaluate(async()=>{openSyncSheet();await new Promise(r=>setTimeout(r,350));
  return {role:_role,on:_roleOn,del:_can('del'),btn:!!document.querySelector('#roleBox .rl-btn'),
    txt:(document.getElementById('roleBox')||{}).textContent||''}});
ok('Горим унтраалттай: баталгаажаагүй утас хуучнаараа нэвтэрнэ',r.role===null&&r.on===false&&r.del===true,JSON.stringify(r));
ok('Мэдэгдэл → Мэдээлэлд «Албан тушаал баталгаажуулах» товч',r.btn&&/баталгаажаагүй/.test(r.txt),r.txt.slice(0,90));

/* ── 2. Админ мастерын код үүсгэнэ ── */
r=await page.evaluate(async()=>{
  const sv={a:_isAdmin,u:fbAuth.currentUser,c:window.appConfirm};
  window.appConfirm=async()=>true;_isAdmin=true;fbAuth.currentUser={uid:'adm',email:'admin@railway.mn'};
  await roleAdmCode('ПД-11');await new Promise(r=>setTimeout(r,200));
  await openRoleAdm();await new Promise(r=>setTimeout(r,300));
  const body=(document.getElementById('roleAdmBody')||{}).textContent||'';
  closeModal('roleAdmModal');
  _isAdmin=sv.a;fbAuth.currentUser=sv.u;window.appConfirm=sv.c;
  return {code:(window.__fbStore['adminCodes/ПД-11']||{}).code||'',body}});
const pdCode=r.code;
ok('Админ: мастерын код 8 тэмдэгт, андуурагдах үсэггүй',/^[A-HJ-KMNP-Z2-9]{8}$/.test(pdCode),pdCode);
ok('Админы цонхонд хэсэг, код, горим харагдана',r.body.indexOf('ПД-11')>=0&&r.body.indexOf(pdCode.slice(0,4)+'-'+pdCode.slice(4))>=0&&/Горим унтраалттай/.test(r.body),r.body.slice(0,80));

/* ── 3. ПД урьдчилан баталгаажна (буруу код → татгалзана) ── */
await page.evaluate(()=>roleSelfVerify());
r=await verify(page,'ПД','Б.Бат','ABCD-EFGH');
ok('Буруу код: татгалзана, шалтгааныг хэлнэ',/Код буруу/.test(r.err)&&r.open&&r.role===null,JSON.stringify(r));
ok('Буруу код: одоогийн сесс (нийтийн хаяг) хөндөгдөхгүй',r.email==='pd-11@railway.mn',r.email);
r=await verify(page,'ПДБк','Б.Бат',pdCode);
ok('Мастерын кодоор өөр албан тушаал авч чадахгүй',/Код буруу/.test(r.err)&&r.role===null,JSON.stringify(r));
r=await verify(page,'ПД','Б.Бат',pdCode.slice(0,4)+'-'+pdCode.slice(4).toLowerCase());
ok('Зөв код (зураас, жижиг үсэгтэй ч): ПД баталгаажна',r.role==='ПД'&&!r.open&&r.err==='',JSON.stringify(r));
ok('Утас өөрийн бүртгэл рүү шилжинэ (pd-11.<утас>@)',/^pd-11\.[a-z0-9]+@railway\.mn$/.test(r.email||''),r.email);
const pdUid=await page.evaluate(()=>fbAuth.currentUser.uid);
let m=await st(page,'sections/ПД-11/members/'+pdUid);
ok('Гишүүний баримт: албан тушаал, нэр, төхөөрөмж',m&&m.role==='ПД'&&m.name==='Б.Бат'&&m.revoked===false&&!!m.dev&&!!m.dn,JSON.stringify(m));

/* ── 4. ПД ажилтны код үүсгэнэ ── */
r=await page.evaluate(async()=>{
  window.appConfirm=async()=>true;
  openSyncSheet();await new Promise(r=>setTimeout(r,400));
  await roleNewCode('ПДБр');await roleNewCode('ПДБк');await new Promise(r=>setTimeout(r,300));
  const c=window.__fbStore['sections/ПД-11/auth/codes']||{};
  return {c,codes:(document.getElementById('rlCodes')||{}).textContent||'',mem:(document.getElementById('rlMembers')||{}).textContent||'',
    me:(document.querySelector('#roleBox .rl-me')||{}).textContent||''}});
const brCode=r.c['ПДБр'],bkCode=r.c['ПДБк'];
ok('ПД: «Ажилтны код» жагсаалтад 4 албан тушаал',['ПДБк','ПДБр','ПДБст','ПР-5'].every(x=>r.codes.indexOf(x)>=0),r.codes.slice(0,80));
ok('ПД: ПДБр, ПДБк код үүснэ, өөр өөр',/^[A-Z2-9]{8}$/.test(brCode||'')&&/^[A-Z2-9]{8}$/.test(bkCode||'')&&brCode!==bkCode,JSON.stringify(r.c));
ok('ПД: баталгаажсан утсанд өөрөө «энэ утас»',/Б\.Бат/.test(r.mem)&&/энэ утас/.test(r.mem),r.mem);
ok('Мэдээлэлд өөрийн албан тушаал',/ПД/.test(r.me)&&/Замын мастер/.test(r.me),r.me);

/* ── 5. Хоёр дахь утас — ПДБр ── */
await logout(page);await newPhone(page);
await B.login(page,SC);
await page.evaluate(()=>roleSelfVerify());
r=await verify(page,'ПДБр','Д.Дорж',brCode);
ok('Ажилтан ПД-ийн кодоор баталгаажна (ПДБр)',r.role==='ПДБр'&&!r.open,JSON.stringify(r));
const brUid=await page.evaluate(()=>fbAuth.currentUser.uid);
ok('Утас бүр тусдаа бүртгэлтэй (uid өөр)',brUid!==pdUid,brUid+' / '+pdUid);

/* ── 6. ПДБр-ийн эрх: зөвхөн солилт ── */
r=await page.evaluate(async()=>{
  const ue=n=>({id:'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[{type:'normal',ts:1},{type:'bad',ts:2}]});
  DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-11',tracks:[{id:'t1',num:2,kind:'station',sections:[ue(1)]}]}];
  activeFolderId='f1';DB.tracks=DB.folders[0].tracks;
  openTrack('t1');openSection('u1');await new Promise(r=>setTimeout(r,420));
  const n0=activeSec().sleepers.length;
  await record('normal');
  const n1=activeSec().sleepers.length;
  const toast=(document.getElementById('toast')||{}).textContent||'';
  const fN=DB.folders.length;
  addFolder();openAddFolder();
  const addOpen=document.getElementById('addFolderModal').classList.contains('open');
  openDerIncAdd();const incOpen=document.getElementById('derIncAddModal').classList.contains('open');
  await deleteFolder('f1',{stopPropagation(){}});
  openEditSleeper(1);await new Promise(r=>setTimeout(r,150));
  const edOpen=document.getElementById('editSleeperModal').classList.contains('open');
  openTypeModal();const tyOpen=document.getElementById('typeModal').classList.contains('open');
  openReplModal();await new Promise(r=>setTimeout(r,150));
  const rpOpen=document.getElementById('replModal').classList.contains('open');
  ['replModal','typeModal','editSleeperModal'].forEach(id=>{try{closeModal(id)}catch(e){}});
  return {n0,n1,toast,fN,f2:DB.folders.length,addOpen,incOpen,edOpen,tyOpen,rpOpen,
    can:Object.keys(ROLE_CAN).filter(_can)}});
ok('ПДБр дэр бүртгэж чадахгүй (бүртгэл нэмэгдэхгүй)',r.n0===2&&r.n1===2,JSON.stringify(r));
ok('Эрхгүй үйлдэлд шалтгааныг хэлнэ',/ПДБр.*«бүртгэх» эрх алга/.test(r.toast),r.toast);
ok('ПДБр паспорт үүсгэх, агуулах, устгах — хаалттай',!r.addOpen&&!r.incOpen&&r.f2===r.fN,JSON.stringify(r));
ok('ПДБр дэрийн цэс нээгдэнэ, төрөл өөрчлөх хаалттай',r.edOpen&&!r.tyOpen,JSON.stringify(r));
ok('ПДБр «Энэ дэрийг сольсон» оруулж чадна',r.rpOpen,JSON.stringify(r));
ok('ПДБр-ийн эрх яг хүснэгтээр: зөвхөн солилт',JSON.stringify(r.can)==='["repl"]',JSON.stringify(r.can));

/* ── 7. Хүснэгт бүтэн (албан тушаал бүрээр) ── */
r=await page.evaluate(()=>{const o={},sv=_role;
  ROLES.forEach(x=>{_role=x;o[x]=Object.keys(ROLE_CAN).filter(_can).join(',')});_role=sv;return o});
ok('ПД — бүх эрх',r['ПД']==='rec,repl,store,plan,addTrk,newPass,del,codes',r['ПД']);
ok('ПДБк — бүртгэл, солилт, агуулах, төлөвлөх, зам нэмэх (паспорт, устгах, код үгүй)',r['ПДБк']==='rec,repl,store,plan,addTrk',r['ПДБк']);
ok('ПДБст, ПР-5 — зөвхөн солилт',r['ПДБст']==='repl'&&r['ПР-5']==='repl',JSON.stringify(r));

/* ── 8. ПДБр код тогтоож чадахгүй ── */
r=await page.evaluate(async()=>{openSyncSheet();await new Promise(r=>setTimeout(r,300));
  const before=JSON.stringify(window.__fbStore['sections/ПД-11/auth/codes']);
  await roleNewCode('ПР-5');
  return {box:!!document.getElementById('rlCodes'),same:before===JSON.stringify(window.__fbStore['sections/ПД-11/auth/codes'])}});
ok('ПДБр-д «Ажилтны код» харагдахгүй, тогтоож чадахгүй',!r.box&&r.same,JSON.stringify(r));

/* ── 9. Тэмдэглэлд албан тушаал, нэр ── */
r=await page.evaluate(async()=>{_actLog('rec','туршилт');await new Promise(r=>setTimeout(r,120));
  const s=await fbDb.collection('sections').doc('ПД-11').collection('log').get();
  return s.docs.map(d=>d.data()).filter(d=>d.txt==='туршилт')[0]||null});
ok('Тэмдэглэлд албан тушаал, нэр бичигдэнэ',r&&r.r==='ПДБр'&&r.nm==='Д.Дорж',JSON.stringify(r));

/* ── 10. Таах оролдлого 5 удаа → түр хаана ── */
await logout(page);await newPhone(page);await B.login(page,SC);
await page.evaluate(()=>roleSelfVerify());
for(let i=0;i<5;i++)await verify(page,'ПДБст','Х.Хан','ZZZZ-ZZZZ');
r=await verify(page,'ПДБст','Х.Хан','ZZZZ-ZZZZ');
ok('5 удаа буруу бол түр хаана',/Олон удаа буруу/.test(r.err),r.err);
await page.evaluate(()=>{_hideRoleGate();localStorage.removeItem('pu5_rgfail_ПД-11')});

/* ── 11. Горим асаалттай: баталгаажаагүй утас огт орохгүй ── */
await logout(page);await newPhone(page);
await page.evaluate(()=>{window.__fbStore['sections/ПД-11/auth/config']={on:true}});
await loginRaw(page);
r=await page.evaluate(()=>({gate:document.getElementById('roleGate').classList.contains('open'),
  home:document.getElementById('homeView').classList.contains('active'),
  folders:(DB.folders||[]).length,on:_roleOn,txt:document.getElementById('roleGate').textContent}));
ok('Горим асаалттай: баталгаажуулах дэлгэц гарна',r.gate&&/Албан тушаал баталгаажуулах/.test(r.txt),JSON.stringify(r).slice(0,120));
ok('Горим асаалттай: Нүүр нээгдэхгүй, өгөгдөл уншихгүй',!r.home&&r.folders===0&&r.on===true,JSON.stringify(r).slice(0,120));
r=await verify(page,'ПДБк','Ц.Цэцэг',bkCode);
await page.waitForTimeout(2200);
r=await page.evaluate(()=>({role:_role,gate:document.getElementById('roleGate').classList.contains('open'),
  home:document.getElementById('homeView').classList.contains('active'),rec:_can('rec'),del:_can('del')}));
ok('Баталгаажмагц апп руу орно (ПДБк)',r.role==='ПДБк'&&!r.gate&&r.home,JSON.stringify(r));
ok('ПДБк бүртгэнэ, устгахгүй',r.rec&&!r.del,JSON.stringify(r));
const bkUid=await page.evaluate(()=>fbAuth.currentUser.uid);

/* ── 12. Хасах ── */
await page.evaluate(async()=>{window.__fbStore['sections/ПД-11/members/'+fbAuth.currentUser.uid].revoked=true;
  _afterLogin();await new Promise(r=>setTimeout(r,500))});
r=await page.evaluate(()=>({gate:document.getElementById('roleGate').classList.contains('open'),txt:document.getElementById('roleGate').textContent,
  form:!!document.getElementById('rgCode')}));
ok('Хассан утас: «эрхийг хассан» дэлгэц, код оруулах талбаргүй',r.gate&&/хассан/.test(r.txt)&&!r.form,r.txt.slice(0,70));
await logout(page);await loginRaw(page);
r=await page.evaluate(()=>({gate:document.getElementById('roleGate').classList.contains('open'),txt:document.getElementById('roleGate').textContent,
  home:document.getElementById('homeView').classList.contains('active'),email:fbAuth.currentUser&&fbAuth.currentUser.email}));
ok('Хассан утас нийтийн нууц үгээр дахин нэвтэрч чадахгүй',r.gate&&/хассан/.test(r.txt)&&!r.home,JSON.stringify(r).slice(0,140));

/* ── 13. Сэргээсэн утас дахин нэвтрэхэд өөрөө таньна ── */
await page.evaluate(()=>{window.__fbStore['sections/ПД-11/members/'+fbAuth.currentUser.uid].revoked=false});
await logout(page);await loginRaw(page);
r=await page.evaluate(()=>({gate:document.getElementById('roleGate').classList.contains('open'),role:_role,name:_roleName,
  home:document.getElementById('homeView').classList.contains('active'),uid:fbAuth.currentUser&&fbAuth.currentUser.uid}));
ok('Баталгаажсан утас гараад орход код дахин асуухгүй',!r.gate&&r.role==='ПДБк'&&r.name==='Ц.Цэцэг'&&r.home&&r.uid===bkUid,JSON.stringify(r));

/* ── 14. Профайл ── */
r=await page.evaluate(async()=>{openProfSheet();await new Promise(r=>setTimeout(r,300));return (document.getElementById('pfRole')||{}).textContent||''});
ok('Профайлд албан тушаал, нэр',/ПДБк/.test(r)&&/Шалгалтын бригад/.test(r)&&/Ц\.Цэцэг/.test(r),r);

/* ── 15. Имэйлээс хэсгийн код ── */
r=await page.evaluate(()=>[_codeFromEmail('pd-11.ab12cd34@railway.mn'),_codeFromEmail('pd-6@railway.mn'),_codeFromEmail('admin@railway.mn'),_isDevAcc({email:'pd-6.x@railway.mn'}),_isDevAcc({email:'pd-6@railway.mn'})]);
ok('Утасны бүртгэл ба нийтийн хаяг хоёулаа зөв хэсэгт',JSON.stringify(r)==='["ПД-11","ПД-6","ADMIN",true,false]',JSON.stringify(r));

/* ── 16. Гарахад төлөв цэвэрлэгдэнэ ── */
await logout(page);
r=await page.evaluate(()=>({role:_role,on:_roleOn,gate:document.getElementById('roleGate').classList.contains('open')}));
ok('Гарахад албан тушаалын төлөв үлдэхгүй',r.role===null&&!r.on&&!r.gate,JSON.stringify(r));

const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|permission|insufficient/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
