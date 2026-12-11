/* ══════════════════════════════════════════════════════════════
   МЭДЭГДЭЛ — ҮЙЛ АЖИЛЛАГААНЫ ШҮҮЛТҮҮР (v217)

   · Нэвтрэлт/Бүртгэл таб: сонгосон нь томорч (flex), нөгөө нь шахагдана
   · Бүртгэл табын доор «Бүртгэл хийсэн», «Сольсон дэр» дэд товч;
     аль нь ч сонгоогүй бол хоёулаа холилдоно
   · Дэр, сумын дэр, дүнз сольсон үед «repl» тэмдэглэл бичигдэнэ
   · Шүүлтүүр товч → календарь (гадна дарвал хураагдана)
   · Нэг өдөр; Эхлэх+Дуусах хугацаа; зөвхөн Эхлэх → өнөөдрийг хүртэл;
     идэвхтэй товчийг дахин дарвал цуцлагдана; ✕ шүүлтүүрийг арилгана
   ══════════════════════════════════════════════════════════════ */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const items=page=>page.evaluate(()=>[...document.querySelectorAll('#actList .act-it')].map(e=>e.querySelector('.act-tx').firstChild.textContent.trim()));
(async()=>{
const br=await B.launch();
const {page,errs}=await B.newPage(br,B.DEVICES[1]);
await B.login(page,'ПД-11');

/* ── Сольсон дэрийн тэмдэглэл ── */
await page.evaluate(async()=>{
  const ue=n=>({id:'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-11',tracks:[{id:'t1',num:2,kind:'station',sections:[ue(1)]}]}];
  activeFolderId='f1';DB.tracks=DB.folders[0].tracks;saveDB();
  openTrack('t1');openSection('u1');await new Promise(r=>setTimeout(r,420));
  await record('normal');await record('bad');await record('normal');
  editIdx=1;await saveRepl('normal');await new Promise(r=>setTimeout(r,200));
  DB.sw=[{id:'sf',name:'Зун 2026',season:'зун',year:'2026',date:'2026-06-01',sc:'ПД-11',
    turnouts:[{id:'w1',num:7,station:'Ст',mak:'Р-65',mark:'1/11',proj:'2764',head:2,it:'nbbn'}]}];
  swFolderId='sf';swTurnoutId='w1';saveDB();showView('swRecView');renderSwRec();await new Promise(r=>setTimeout(r,300));
  _swSlIdx=1;saveSwSlRepl('normal');
  _swDzIdx=2;_swDzL=swSlot(swTurnout(),2).len;saveSwDzRepl();await new Promise(r=>setTimeout(r,200));
});
let L=await page.evaluate(()=>Object.keys(window.__fbStore).filter(k=>/\/log\//.test(k)).map(k=>window.__fbStore[k]).filter(x=>x.t==='repl').map(x=>x.txt));
ok('Дэр сольсон үед тэмдэглэл',L.some(t=>/2-р зам · 1-р үе — #2 дэр сольсон/.test(t)),JSON.stringify(L));
ok('Сумын рам замын дэр, дүнз сольсон тэмдэглэл',L.some(t=>/7-р сум — #2 дэр сольсон/.test(t))&&L.some(t=>/7-р сум — #1 дүнз сольсон/.test(t)),JSON.stringify(L));

/* ── Хуучин өдрүүдийн тэмдэглэл нэмнэ ── */
const D=864e5;
await page.evaluate(async D=>{
  const c=fbDb.collection('sections').doc('ПД-11').collection('log'),t0=new Date();t0.setHours(12,0,0,0);
  const add=(id,t,txt,days)=>c.doc(id).set({t,ms:t0.getTime()-days*D,txt,dev:'zz',dn:'Galaxy',r:'ПДБк',nm:'Ц.Цэцэг'});
  await add('o3','rec','3 хоногийн өмнө бүртгэл',3);await add('o3r','repl','3 хоногийн өмнө солилт',3);
  await add('o5','rec','5 хоногийн өмнө бүртгэл',5);await add('o5l','login','5 хоногийн өмнө нэвтэрсэн',5);
  await add('o9','rec','9 хоногийн өмнө бүртгэл',9);
},D);

/* ── Шүүлтүүргүй үед зөвхөн өнөөдрийнх ── */
let r0=await page.evaluate(async()=>{openSyncSheet();await new Promise(r=>setTimeout(r,400));actSetTab('rec');await new Promise(r=>setTimeout(r,300));
  return {it:[...document.querySelectorAll('#actList .act-it')].map(e=>e.textContent),rng:document.getElementById('actRng').textContent}});
ok('Шүүлтүүргүй үед зөвхөн өнөөдрийн тэмдэглэл («Өнөөдөр» шошготой)',r0.it.length>0&&r0.it.every(t=>!/хоногийн өмнө/.test(t))&&/Өнөөдөр/.test(r0.rng),JSON.stringify(r0).slice(0,200));
await page.evaluate(async()=>{actSetTab('login');await new Promise(r=>setTimeout(r,50))});
/* ── Таб, дэд товч ── */
let r=await page.evaluate(async()=>{
  openSyncSheet();await new Promise(r=>setTimeout(r,400));
  const w=()=>[...document.querySelectorAll('.act-tabs button')].map(b=>Math.round(b.getBoundingClientRect().width));
  const a=w();actSetTab('rec');await new Promise(r=>setTimeout(r,600));const b=w();
  const sub=getComputedStyle(document.querySelector('.act-subs')).opacity;
  return {a,b,sub,on:document.getElementById('actBox').classList.contains('sub-on')}});
ok('Сонгосон таб томорч, нөгөө нь шахагдана',r.a[0]>r.a[1]*1.6&&r.b[1]>r.b[0]*1.6,JSON.stringify(r));
ok('Бүртгэл табад «Бүртгэл хийсэн», «Сольсон дэр» гарч ирнэ',r.on&&+r.sub>0.9,JSON.stringify(r));
let it=await items(page);
ok('Дэд товч сонгоогүй бол бүртгэл, солилт холилдоно',it.some(t=>/бүртгэж эхэлсэн|өмнө бүртгэл/.test(t))&&it.some(t=>/сольсон|солилт/.test(t))&&!it.some(t=>/нэвтэрсэн/i.test(t)),JSON.stringify(it));
await page.evaluate(async()=>{actSetSub('repl');await new Promise(r=>setTimeout(r,250))});
it=await items(page);
ok('«Сольсон дэр» — зөвхөн солилт',it.length>0&&it.every(t=>/сольсон|солилт/.test(t)),JSON.stringify(it));
await page.evaluate(async()=>{actSetSub('rec');await new Promise(r=>setTimeout(r,250))});
it=await items(page);
ok('«Бүртгэл хийсэн» — зөвхөн бүртгэл',it.length>0&&it.every(t=>/бүртгэж эхэлсэн|өмнө бүртгэл/.test(t)),JSON.stringify(it));
await page.evaluate(async()=>{actSetSub('rec');await new Promise(r=>setTimeout(r,250))});
r=await page.evaluate(()=>[...document.querySelectorAll('.act-subs button')].map(b=>b.getAttribute('aria-pressed')));
ok('Сонгосон дэд товчийг дахин дарвал цуцлагдана',JSON.stringify(r)==='["false","false"]',JSON.stringify(r));

/* ── Календарь ── */
r=await page.evaluate(async()=>{actCal();await new Promise(r=>setTimeout(r,450));
  const on=document.getElementById('actCal').classList.contains('on');
  const m=[...document.querySelectorAll('.cal-hd b .cal-pk')].map(x=>x.textContent).join(' '),d=new Date();
  document.querySelector('.act-hd span').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
  await new Promise(r=>setTimeout(r,100));
  return {on,m,ok:m===d.getFullYear()+' он '+(d.getMonth()+1)+'-р сар',off:!document.getElementById('actCal').classList.contains('on')}});
ok('Шүүлтүүр товч → тухайн сарын календарь',r.on&&r.ok,JSON.stringify(r));
ok('Гадна дарвал хураагдана',r.off,JSON.stringify(r));
const day=n=>page.evaluate(n=>{const t=new Date();t.setHours(0,0,0,0);return t.getTime()-n*864e5},n);
// Нэг өдөр (3 хоногийн өмнө)
r=await page.evaluate(async ms=>{actCal(true);await new Promise(r=>setTimeout(r,350));
  const c=_calInit();c.y=new Date(ms).getFullYear();c.m=new Date(ms).getMonth();_calDraw();
  calPick(ms);calApply();await new Promise(r=>setTimeout(r,300));
  return {rng:document.getElementById('actRng').textContent,flt:document.getElementById('actFlt').classList.contains('on')}},await day(3));
it=await items(page);
ok('Нэг өдрөөр шүүнэ',it.length===2&&it.every(t=>/3 хоногийн өмнө/.test(t)),JSON.stringify(it));
ok('Шүүлтүүрийн шошго ба товч идэвхтэй',/\d+\/\d+/.test(r.rng)&&r.flt,JSON.stringify(r));
// Эхлэх + Дуусах
r=await page.evaluate(async([a,b])=>{actCal(true);await new Promise(r=>setTimeout(r,350));
  const c=_calInit(),go=ms=>{c.y=new Date(ms).getFullYear();c.m=new Date(ms).getMonth();_calDraw()};
  calArm('start');go(a);calPick(a);
  const st=document.querySelector('.cal-se').classList.contains('set');
  calArm('end');go(b);calPick(b);
  const both=[...document.querySelectorAll('.cal-se')].map(x=>x.classList.contains('set'));
  calApply();await new Promise(r=>setTimeout(r,300));return {st,both}},[await day(9),await day(4)]);
it=await items(page);
ok('Эхлэх өдөр сонгоход товч ногоорно',r.st&&JSON.stringify(r.both)==='[true,true]',JSON.stringify(r));
ok('Эхлэх–Дуусах хугацаагаар шүүнэ (9…4 хоног)',it.length===2&&it.some(t=>/9 хоног/.test(t))&&it.some(t=>/5 хоног/.test(t)),JSON.stringify(it));
// Дуусахыг цуцлахад эхлэхээс өнөөдрийг хүртэл
r=await page.evaluate(async()=>{actCal(true);await new Promise(r=>setTimeout(r,350));
  calArm('end');const both=[...document.querySelectorAll('.cal-se')].map(x=>x.classList.contains('set'));
  calApply();await new Promise(r=>setTimeout(r,300));return both});
it=await items(page);
ok('Идэвхтэй Дуусах товчийг дахин дарвал цуцлагдана',JSON.stringify(r)==='[true,false]',JSON.stringify(r));
ok('Зөвхөн Эхлэх — тэр өдрөөс өнөөдрийг хүртэл',it.some(t=>/9 хоног/.test(t))&&it.some(t=>/бүртгэж эхэлсэн/.test(t))&&it.some(t=>/сольсон/.test(t)),JSON.stringify(it));
r=await page.evaluate(async()=>{actCal(true);await new Promise(r=>setTimeout(r,350));calArm('start');
  const s=[...document.querySelectorAll('.cal-se')].map(x=>x.classList.contains('set'));actCal(false);return s});
ok('Эхлэхийг цуцлахад нэг өдрийн горим руу буцна',JSON.stringify(r)==='[false,false]',JSON.stringify(r));
/* ── Шудралт, он/сар сонгогч (v228); тэмдэглэл эхэлсэн өдрөөс өмнө явахгүй (v229) ── */
r=await page.evaluate(async()=>{
  const tab=()=>document.querySelector('.view.active').id;
  actCal(true);await new Promise(r=>setTimeout(r,350));
  const c=_calInit(),n=new Date(),nk=n.getFullYear()*12+n.getMonth(),lo=_calMinK(),S=new Date(ACT_LOG_START);
  const k=()=>c.y*12+c.m,go=kk=>{c.v='d';c.y=Math.floor(kk/12);c.m=kk%12;_calDraw()};
  const sw=(dx)=>{const g=document.getElementById('calBd'),bx=g.getBoundingClientRect(),x=bx.left+bx.width/2,y=bx.top+20;
    const T=(X)=>new Touch({identifier:1,target:g,clientX:X,clientY:y});
    g.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[T(x)],changedTouches:[T(x)]}));
    g.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[T(x+dx)],changedTouches:[T(x+dx)]}));
    g.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[T(x+dx)]}))};
  const v0=tab();
  go(nk);sw(-120);const fut=k();                         // ирээдүй рүү гарахгүй
  go(lo+1);sw(120);const prev=k();sw(120);const atLo=k();  // эхэлсэн сараас өмнө явахгүй
  const loPrevDis=document.querySelector('.cal-hd>button').disabled;
  sw(-120);const back=k();
  const v1=tab();
  // Эхэлсэн сард түүнээс өмнөх өдрүүд идэвхгүй
  go(lo);const dis=[...document.querySelectorAll('#calG button')].filter(b=>b.disabled&&+b.dataset.d<ACT_LOG_START).length;
  // Он → онууд (эхэлсэн оноос энэ он хүртэл), он сонгоход сарууд, сар сонгоход өдрүүд
  go(nk);document.querySelector('.cal-hd .cal-pk').click();
  const yv=c.v,ys=[...document.querySelectorAll('#calYG button')].map(b=>+b.dataset.y);
  document.querySelector('#calYG button[data-y="'+S.getFullYear()+'"]').click();
  const mv=c.v,mdis=[...document.querySelectorAll('#calMG button:disabled')].map(b=>+b.dataset.m);
  document.querySelector('#calMG button:not(:disabled)').click();
  const dv=c.v,dk=k();
  go(nk);calView('d');actCal(false);
  return {fut,nk,prev,atLo,lo,loPrevDis,back,v0,v1,dis,sd:S.getDate(),yv,ys,sy:S.getFullYear(),ny:n.getFullYear(),mv,mdis,sm:S.getMonth(),nm:n.getMonth(),dv,dk}});
ok('Шудралт: зүүн тийш — дараагийн сар (ирээдүй рүү гарахгүй)',r.fut===r.nk,JSON.stringify(r));
ok('Шудралт: баруун тийш — өмнөх сар; тэмдэглэл эхэлсэн сараас өмнө явахгүй',r.prev===r.lo&&r.atLo===r.lo&&r.loPrevDis&&r.back===r.lo+1,JSON.stringify(r));
ok('Календарь дотор шудрахад таб солигдохгүй',r.v0===r.v1,JSON.stringify(r));
ok('Тэмдэглэл эхлэхээс өмнөх өдрүүд идэвхгүй',r.dis===r.sd-1,JSON.stringify(r));
ok('Он дээр дарахад зөвхөн тэмдэглэл эхэлсэн оноос энэ он хүртэл',r.yv==='y'&&r.ys[0]===Math.max(r.sy,r.ny-11)&&r.ys[r.ys.length-1]===r.ny,JSON.stringify(r));
ok('Эхэлсэн онд түүнээс өмнөх (ба ирээдүйн) сар идэвхгүй',r.mv==='m'&&r.mdis.length>0&&r.mdis.every(m=>m<r.sm||(r.sy===r.ny&&m>r.nm))&&r.mdis.filter(m=>m<r.sm).length===r.sm,JSON.stringify(r));
ok('Сар сонгоход тухайн сарын өдрүүд',r.dv==='d'&&r.dk>=r.lo,JSON.stringify(r));
// Нэвтрэлт табыг хугацаагаар
await page.evaluate(async()=>{actSetTab('login');await new Promise(r=>setTimeout(r,300))});
it=await items(page);
ok('Нэвтрэлт таб ч шүүлтүүрээр',it.some(t=>/5 хоногийн өмнө нэвтэрсэн/.test(t)),JSON.stringify(it));
await page.evaluate(async()=>{actClearRange();await new Promise(r=>setTimeout(r,300))});
r=await page.evaluate(()=>({rng:document.getElementById('actRng').textContent,flt:document.getElementById('actFlt').classList.contains('on')}));
it=await items(page);
ok('✕ — шүүлтүүр арилж өнөөдрийн горим руу буцна',r.rng==='Өнөөдөр'&&!r.flt&&it.length>=1&&it.every(t=>!/хоногийн өмнө/.test(t)),JSON.stringify({r,it}));

// Хамгийн доош гүйлгэхэд сүүлийн тэмдэглэл доод табын ард халхлагдахгүй
r=await page.evaluate(async()=>{
  actSetTab('rec');await new Promise(r=>setTimeout(r,300));
  const sc=document.querySelector('#syncView .home-body');sc.scrollTop=sc.scrollHeight;await new Promise(r=>setTimeout(r,200));
  const it=[...document.querySelectorAll('#actList .act-it')].pop(),tb=document.getElementById('tabbar');
  return {last:Math.round(it.getBoundingClientRect().bottom),tab:Math.round(tb.getBoundingClientRect().top)}});
ok('Сүүлийн тэмдэглэл доод табын дээр бүтэн харагдана',r.last<=r.tab,JSON.stringify(r));
const bad=errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|permission/i.test(e));
ok('Консолд алдаа алга',bad.length===0,JSON.stringify(bad.slice(0,3)));
console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await br.close();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
