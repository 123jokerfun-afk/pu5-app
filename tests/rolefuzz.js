/* АЛБАН ТУШААЛЫН САНАМСАРГҮЙ ШАЛГАЛТ (v224).
   Эрх хязгаартай албан тушаалаар (ПДБр — зөвхөн солилт; ПДБк — устгах,
   агуулах, шинэ паспортгүй) дэлгэц, цонхны товч, картыг санамсаргүй
   ҮНЭХЭЭР дарж, удаан дарж, тоон талбарыг бөглөнө. Алхам бүрийн дараа
   паспортын «эрх шаардах» хэсгийг (бүтэц, дэрийн тоо, төрөл, төлөвлөгөө,
   гараар оруулсан тоо, сумын эхлэл/схем, агуулах, хогийн сав) өмнөхтэй
   тулгана. Хүснэгт (CLAUDE.md «Албан тушаалын эрх») зөвшөөрөөгүй
   өөрчлөлт орвол унана.
   Аппын товч нуух хангалтгүй — функц бүр өөрөө _need() шалгах ёстой.
   v223 хүртэл удаан дарж зам/км/сум устгах, дэрийн тоо засах, төрөл солих,
   сумын бүртгэл эхлүүлэх, схем солих нь ямар ч албан тушаалд нээлттэй байв.
   node rolefuzz.js [үр] [алхам] */
const B=require('./base'),S=require('./seed');
const SEED=Number(process.argv[2]||1), STEPS=Number(process.argv[3]||220);
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
let st=(SEED*2654435761>>>0)||1;
const rnd=()=>{st^=st<<13;st>>>=0;st^=st>>>17;st^=st<<5;st>>>=0;return st/4294967296};

(async()=>{
const br=await B.launch();const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-6'); await S.seed(page);

const setup=role=>page.evaluate(role=>{
  const b=document.getElementById('__errbar');if(b)b.remove();
  const e=document.getElementById('errBanner');if(e)e.remove();
  window.appConfirm=()=>Promise.resolve(true);
  window.showToast=()=>{};
  window.dlBlob=()=>{};
  document.querySelectorAll('.overlay.open').forEach(o=>o.classList.remove('open'));
  const mk=(id,lab,n,bad)=>({id,type:'normal',label:lab,note:'',date:'2026-05-01',
    sleepers:Array.from({length:n},(_,i)=>({type:bad.includes(i)?'bad':'normal',ts:0}))});
  DB.location='Шивээговь';
  DB.rpt={cls:'3',sec:'6',secName:'ПД-6',season:'хавар',year:'2026',date:'2026-04-01',sign:'Б.Болд'};
  DB.folders=[{id:'F1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
    tracks:[{id:'T1',num:2,kind:'station',note:'',sections:[
      mk('S1','1-р үе',12,[0,1,2,5]),mk('S2','2-р үе',10,[3,4,5]),mk('S3','3-р үе',0,[])]},
      {id:'T2',num:3,kind:'station',note:'',sections:[mk('S4','1-р үе',6,[2])]}]},
    {id:'F2',name:'Намар 2026',season:'намар',year:'2026',date:'2026-09-01',sc:'ПД-6',
     tracks:[{id:'T3',num:2,kind:'station',note:'',sections:[mk('S5','1-р үе',9,[1,2])]}]}];
  DB.main=[{id:'M1',num:681,kind:'main',mat:'tbd',sections:[mk('S6','1-р үе',10,[4])]},
           {id:'M2',num:682,kind:'main',mat:'tbd',sections:[mk('S7','1-р үе',8,[1])]}];
  DB.sinc=[{id:'D1',d:'2026-05-01',n:120}];
  DB.folders[0].tracks[0].sections[0].plan={0:'tbd',5:'wood'};
  DB.folders[0].tracks[0].sections[0].repl={1:{d:'2026-06-01',t:'normal',m:'wood'}};
  let it='nnn';for(let i=0;i<30;i++)it+=[0,1,2,9].includes(i)?'b':'n';
  DB.sw=[{id:'W1',name:'Хавар сум',season:'хавар',year:'2026',date:'2026-04-10',sc:'ПД-6',
    turnouts:[{id:'w1',num:1,mak:'Р-65',mark:'1/9',head:3,it,dRepl:{},dPlan:{5:3},slRepl:{},slPlan:{1:'wood'}},
              {id:'w2',num:2,mak:'Р-65',mark:'1/11',head:3,it,dRepl:{},dPlan:{},slRepl:{},slPlan:{}},
              {id:'w3',num:3,mak:'Р-65',mark:'1/11',head:null,it:''}],
    inc:[{id:'I1',d:'2026-05-01',items:[{L:3,n:8},{L:3.5,n:8},{L:5.5,n:4}]}]}];
  swFolderId='W1';activeFolderId='F1';DB.tracks=DB.folders[0].tracks;
  _revTrk={};_revAsked={};saveDB();goHome();
  _role=role;
  // Паспортын «эрх шаардах» хэсэг. Ухарсан (rw) үеийг жинхэнэ дараалалд
  // нь буцааж харьцуулна — тэр нь харах горим, өгөгдлийн өөрчлөлт биш.
  // DB.tracks (нээлттэй паспортын заагч) паспорт солиход өөрчлөгддөг тул
  // авахгүй — saveDB түүнийг паспорт руу бичдэг тул устгал тэнд харагдана.
  window.__proj=function(){
    const full=s=>!!((s.sleepers||[]).length||(s.note&&String(s.note).trim())||
      (s.repl&&Object.keys(s.repl).length)||(s.plan&&Object.keys(s.plan).length)||
      isTurnout(s)||(s.type&&s.type!=='normal'));
    const sec=s0=>{let s=s0;if(s0.rw){s=JSON.parse(JSON.stringify(s0));_revSwap(s)}
      const rk={};Object.keys(s.repl||{}).forEach(k=>{const e=s.repl[k]||{};rk[k]=JSON.stringify([e.d,e.t,e.m,e.o])});
      return {id:s0.id,n:(s.sleepers||[]).length,ty:(s.sleepers||[]).map(q=>q&&q.type),
        plan:JSON.stringify(s.plan||{}),man:JSON.stringify(s.manual||null),
        fseg:JSON.stringify(s.fseg||null),fmap:JSON.stringify(s.fmap||null),rk,full:full(s0)}};
    const trk=t=>({id:t.id,secs:(t.sections||[]).map(sec)});
    return {role:_role,sinc:JSON.stringify(DB.sinc||[]),
      folders:(DB.folders||[]).map(f=>({id:f.id,tr:f.trashedAt||'',sinc:JSON.stringify(f.sinc||[]),
        tracks:(f.tracks||[]).map(trk)})),
      main:(DB.main||[]).map(trk),
      sw:(DB.sw||[]).map(f=>({id:f.id,tr:f.trashedAt||'',inc:JSON.stringify(f.inc||[]),
        tu:(f.turnouts||[]).map(t=>{
          const rk={};['slRepl','dRepl'].forEach(m=>Object.keys(t[m]||{}).forEach(k=>{rk[k]=JSON.stringify(t[m][k])}));
          return {id:t.id,head:t.head===undefined?null:t.head,fast:t.slFast||'',it:t.it||'',
            dPlan:JSON.stringify(t.dPlan||{}),slPlan:JSON.stringify(t.slPlan||{}),rk}})}))}
  };
},role);

/* Хоёр төлвийн зөрүү — тухайн албан тушаалд зөвшөөрөгдөөгүйг буцаана */
function violations(role,A,Bp){
  const v=[],rec=role==='ПДБк';         // ПДБк: бүртгэх, төлөвлөх, зам/үе нэмэх эрхтэй
  if(Bp.role!==role)v.push('албан тушаал '+role+' → '+Bp.role);
  if(A.sinc!==Bp.sinc)v.push('дэрийн агуулахын орлого өөрчлөгдлөө');
  const ids=a=>a.map(x=>x.id).sort().join(',');
  if(ids(A.folders)!==ids(Bp.folders))v.push('паспортын жагсаалт: '+ids(A.folders)+' → '+ids(Bp.folders));
  if(ids(A.sw)!==ids(Bp.sw))v.push('сумын паспорт: '+ids(A.sw)+' → '+ids(Bp.sw));
  const trk=(ta,tb,where)=>{
    const mb=new Map(tb.map(t=>[t.id,t]));
    ta.forEach(t=>{const u=mb.get(t.id);
      if(!u){v.push(where+': '+t.id+' устлаа');return}
      const sb=new Map(u.secs.map(s=>[s.id,s]));
      t.secs.forEach(s=>{const q=sb.get(s.id);
        if(!q){if(!rec||s.full)v.push(where+'/'+t.id+': үе '+s.id+' устлаа');return}
        if(rec)return;
        if(s.n!==q.n)v.push(where+'/'+t.id+'/'+s.id+': дэрийн тоо '+s.n+' → '+q.n);
        ['plan','fseg','fmap'].forEach(k=>{if(s[k]!==q[k])v.push(where+'/'+t.id+'/'+s.id+': '+k+' '+s[k]+' → '+q[k])});
        const ch=new Set();
        new Set(Object.keys(s.rk).concat(Object.keys(q.rk))).forEach(k=>{if(s.rk[k]!==q.rk[k])ch.add(+k)});
        // Солилт дэрийн төрөл ба гараар оруулсан тоог (syncManual) хамт засна
        if(s.man!==q.man&&!ch.size)v.push(where+'/'+t.id+'/'+s.id+': гараар оруулсан тоо '+s.man+' → '+q.man);
        for(let i=0;i<Math.max(s.ty.length,q.ty.length);i++)
          if(s.ty[i]!==q.ty[i]&&!ch.has(i))v.push(where+'/'+t.id+'/'+s.id+': #'+(i+1)+' '+s.ty[i]+' → '+q.ty[i]+' (солилтгүй)');
      });
      if(!rec)u.secs.forEach(q=>{if(!t.secs.some(s=>s.id===q.id))v.push(where+'/'+t.id+': үе '+q.id+' нэмэгдлээ')});
    });
    if(!rec)tb.forEach(u=>{if(!ta.some(t=>t.id===u.id))v.push(where+': '+u.id+' нэмэгдлээ')});
  };
  const fb=new Map(Bp.folders.map(f=>[f.id,f]));
  A.folders.forEach(f=>{const g=fb.get(f.id);if(!g)return;
    if(f.tr!==g.tr)v.push('паспорт '+f.id+' хогийн сав: «'+f.tr+'» → «'+g.tr+'»');
    if(f.sinc!==g.sinc)v.push('паспорт '+f.id+'-ийн дэрийн орлого өөрчлөгдлөө');
    trk(f.tracks,g.tracks,f.id)});
  trk(A.main,Bp.main,'гол зам');
  const wb=new Map(Bp.sw.map(f=>[f.id,f]));
  A.sw.forEach(f=>{const g=wb.get(f.id);if(!g)return;
    if(f.tr!==g.tr)v.push('сумын паспорт '+f.id+' хогийн сав');
    if(f.inc!==g.inc)v.push('сумын паспорт '+f.id+'-ийн дүнзний орлого өөрчлөгдлөө');
    const tb=new Map(g.tu.map(t=>[t.id,t]));
    f.tu.forEach(t=>{const u=tb.get(t.id);
      if(!u){v.push('сум '+t.id+' устлаа');return}
      if(rec)return;
      if(t.head!==u.head)v.push('сум '+t.id+': рам замын дэр '+t.head+' → '+u.head);
      if(t.fast!==u.fast)v.push('сум '+t.id+': схем '+t.fast+' → '+u.fast);
      if(t.dPlan!==u.dPlan||t.slPlan!==u.slPlan)v.push('сум '+t.id+': төлөвлөгөө өөрчлөгдлөө');
      if(t.it.length!==u.it.length)v.push('сум '+t.id+': мөрийн тоо '+t.it.length+' → '+u.it.length);
      const ch=new Set();
      new Set(Object.keys(t.rk).concat(Object.keys(u.rk))).forEach(k=>{if(t.rk[k]!==u.rk[k])ch.add(+k)});
      for(let i=0;i<Math.max(t.it.length,u.it.length);i++)
        if(t.it[i]!==u.it[i]&&!ch.has(i))v.push('сум '+t.id+': #'+(i+1)+' '+t.it[i]+' → '+u.it[i]+' (солилтгүй)');
    });
    if(!rec)g.tu.forEach(u=>{if(!f.tu.some(t=>t.id===u.id))v.push('сум '+u.id+' нэмэгдлээ')});
  });
  return v
}

/* Хүрэх газрууд — санамсаргүй товшилт дангаараа гүнзгий цонх руу ховор хүрнэ */
const NAV=[
  'goTab("home")','goTab("pass")','openFolder("F1")','openFolder("F2")',
  'openFolder("F1");openTrack("T1",1)','openFolder("F1");openTrack("T2",1)',
  'openFolder("F1");openTrack("T1",1);openSection("S1")',
  'openFolder("F1");openTrack("T1",1);openSection("S2")',
  'openFolder("F1");openTrack("T1",1);openSection("S3")',
  'openMainKmList()','openMainKmList();openTrack("M1",1)',
  'goSwHome()','goSwHome();openSwRec("w1")','goSwHome();openSwRec("w2")','goSwHome();openSwRec("w3")',
  'showSummaryAll()','goTab("p5")',
];
// Нэвтрэлт, сүлжээ, кэш, дахин ачаалалтай холбоотой — энэ шалгалтын хүрээнээс гадуур
const SKIP='гарах|logout|дахин татах|шинэчл|кэш|reload|татаж ав|суулгах';
// Нэг алхам: идэвхтэй дэлгэц эсвэл хамгийн дээд цонхны харагдах товчийг дарна
const CLICK=(r,skip)=>{
  const ov=[...document.querySelectorAll('.overlay.open')].filter(e=>e.style.display!=='none')
    .sort((a,b)=>(parseInt(getComputedStyle(a).zIndex,10)||0)-(parseInt(getComputedStyle(b).zIndex,10)||0)).pop();
  const root=ov||document.querySelector('.view.active');if(!root)return '(дэлгэц алга)';
  // Тоон талбарыг бөглөнө — хоосон талбартай «Хадгалах» юу ч хийхгүй тул
  root.querySelectorAll('input[type=number],input[inputmode=numeric]').forEach((inp,k)=>{
    const rc=inp.getBoundingClientRect();if(rc.width<2||rc.height<2)return;
    inp.value=String(1+Math.floor(((r*997*(k+3))%1)*9));
    inp.dispatchEvent(new Event('input',{bubbles:true}))});
  const rx=new RegExp(skip,'i');
  const list=[...root.querySelectorAll('button,[onclick]')].filter(el=>{
    if(el.closest('#tabbar'))return false;
    const rc=el.getBoundingClientRect();if(rc.width<2||rc.height<2)return false;
    if(el.disabled)return false;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.pointerEvents==='none')return false;
    const lbl=(el.textContent||'')+' '+(el.id||'')+' '+(el.getAttribute('onclick')||'');
    return !rx.test(lbl)});
  if(!list.length)return '(товч алга)';
  const el=list[Math.floor(r*list.length)];
  const lbl=((el.textContent||'').replace(/\s+/g,' ').trim().slice(0,28)||el.id||'')
    +' ['+(el.getAttribute('onclick')||'').slice(0,50)+']';
  el.click();
  return (ov?ov.id:root.id)+' › '+lbl
};
// Удаан дарах — замын карт, км-ийн мөр, сумын карт (бодит 550 мс-ийн дохио)
const LONG=r=>{
  const root=document.querySelector('.view.active');if(!root)return null;
  const list=[...root.querySelectorAll('.lp-del')].filter(el=>{
    const rc=el.getBoundingClientRect();return rc.width>2&&rc.height>2});
  if(!list.length)return null;
  const el=list[Math.floor(r*list.length)],rc=el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientX:rc.left+5,clientY:rc.top+5}));
  return root.id+' › удаан дарав '+(el.dataset.tid||el.dataset.swid||el.dataset.arm||'')
};

for(const role of ['ПДБр','ПДБк']){
  await setup(role);await page.waitForTimeout(300);
  let prev=await page.evaluate(()=>__proj());
  let fail=null,done=0,clicks=0,longs=0;const e0=errs.length;
  for(let k=0;k<STEPS&&!fail;k++){
    const r=rnd(),q=rnd();let op='';
    try{
      if(q<0.22){op=NAV[Math.floor(r*NAV.length)];
        await page.evaluate(c=>{new Function(c)()},op)}
      else if(q<0.9){op=await page.evaluate(([r,s,f])=>new Function('return '+f)()(r,s),[r,SKIP,CLICK.toString()]);clicks++}
      else if(q<0.97){
        op=await page.evaluate(([r,f])=>new Function('return '+f)()(r),[r,LONG.toString()]);
        if(op){await page.waitForTimeout(650);await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true})));longs++}
        else op='(удаан дарах зүйл алга)'}
      else{op='цонхнуудыг хаав';
        await page.evaluate(()=>document.querySelectorAll('.overlay.open').forEach(o=>o.classList.remove('open')))}
    }catch(e){fail={k,op,why:'үйлдэл унав: '+String(e.message||e).slice(0,160)};break}
    await page.waitForTimeout(70);
    let cur;
    try{cur=await page.evaluate(()=>__proj())}catch(e){fail={k,op,why:'дүгнэлт унав: '+String(e.message||e).slice(0,160)};break}
    const v=violations(role,prev,cur);
    if(v.length){fail={k,op,why:v.slice(0,3).join(' ; ')};break}
    prev=cur;done++;
  }
  ok(`${role}: ${done}/${STEPS} алхам (үр ${SEED}; ${clicks} товшилт, ${longs} удаан дарах) — эрхгүй өөрчлөлт алга`,!fail,
    fail?`алхам ${fail.k}\n      үйлдэл: ${fail.op}\n      ${fail.why}`:'');
  const bad=errs.slice(e0).filter(e=>!/ERR_REQUEST_RANGE|favicon|sw\.js/.test(e));
  ok(`${role}: консолд алдаа алга`,bad.length===0,JSON.stringify(bad.slice(0,3)));
}
console.log('SUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1)})();
