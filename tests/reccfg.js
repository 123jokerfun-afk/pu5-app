/* «Бүртгэх тохиргоо» (v231) — дэр бүртгэх жойстикийн 3 товчийг дэрийн
   төрлөөр тохируулах. Цонхны урсгал (хүрд, давхардалгүй жагсаалт, шалгах
   загалмай, Болих → буцах), замын төрөл бүрийн өгөгдөл (өртөө, гол км,
   салаалсан гол зам), дундуур өөрчлөх, тохиргоогүй замын хуучин үйлдэл,
   нийт дэр оруулах, эрх, гарын товчлол, дахин ачаалалт, жинхэнэ хулгана/
   хүрэлтийн шудралт, шинэ зам/км/сум нэмэхэд шууд орох, сумын схем
   (ЖБР, Пандрол) — бүгдийг шалгана. Тайлан/ПУ-5 маягтын тоолол хуучин
   4 төрлөөр (n/b/t/x) хийгддэг тул тэр нь зөв гарч байгааг мөн батлана. */
const B=require('./base'),T=require('./touch');
const R=[];function ok(n,c,d){R.push({n,c:!!c});console.log((c?'  ✓ ':'  ✗ ')+n+(d?'  — '+d:''))}
const W=ms=>new Promise(r=>setTimeout(r,ms));

// Хуудас дотор: хүрд тохируулах, жагсаалт унших
const HELP=()=>{
  window.ue=n=>({id:'u'+n,type:'normal',label:n+'-р үе',note:'',date:'2026-05-01',sleepers:[]});
  window.__rcSet=async(k,name)=>{
    const w=document.getElementById('rcW_'+k);
    const L=[...w.querySelectorAll('.rc-wi')].map(e=>e.textContent);
    const i=L.indexOf(name);if(i<0)return'алга:'+name+' ['+L.join('|')+']';
    w.scrollTop=i*40;w.dispatchEvent(new Event('scroll'));
    await new Promise(r=>setTimeout(r,60));return'ok'};
  window.__rcLists=()=>{const o={};['m','s','a'].forEach(k=>{const w=document.getElementById('rcW_'+k);
    o[k]=[...w.querySelectorAll('.rc-wi')].map(e=>e.textContent);
    const s=w.querySelector('.rc-wi.sel');o[k+'Sel']=s?s.textContent:null});return o};
  window.__cross=()=>{const o={};document.querySelectorAll('#rcCross .rc-c[data-k]').forEach(b=>o[b.dataset.k]=b.querySelector('.v').textContent);return o};
};

async function joy(page,dir){
  const b=await page.$('#joyBtn');const bb=await b.boundingBox();
  const x=bb.x+bb.width/2,y=bb.y+bb.height/2;
  const d={c:[0,0],u:[0,-45],d:[0,45],r:[45,0],l:[-45,0]}[dir];
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x+d[0],y+d[1],{steps:4});await page.mouse.up();
  await W(90);
}

(async()=>{
const br=await B.launch();

/* ══ 1. Шинэ өртөөний зам: шууд орж, тохиргоо нэг удаа асууна ══ */
{
  const {page,errs}=await B.newPage(br,B.DEVICES[1]);
  await B.login(page,'ПД-6');await page.evaluate(HELP);
  await page.evaluate(()=>{
    DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
      tracks:[{id:'t1',num:1,kind:'station',sections:[ue(1)]}]}];
    DB.main=[];activeFolderId='f1';DB.tracks=DB.folders[0].tracks;saveDB();
    try{localStorage.removeItem('pu5_reccfg_ПД-6')}catch(e){}
    goHome();openAddTrack()});
  await W(350);
  await page.evaluate(()=>{document.getElementById('atNum').value='7';addTrack()});
  await W(500);
  let r=await page.evaluate(()=>({view:(document.querySelector('.view.active')||{}).id,
    t:activeTrack()&&activeTrack().num,open:document.getElementById('recCfgModal').classList.contains('open')}));
  ok('Зам нэмэхэд шууд тэр зам руу орно',r.view==='trackView'&&r.t===7,JSON.stringify(r));
  ok('Шинэ зам руу ороход бүртгэх тохиргоо өөрөө нээгдэнэ',r.open);
  let L=await page.evaluate(()=>__rcLists());
  ok('Анхдагч: үндсэн Модон, схем CZ, туслах Хоосон',L.mSel==='Модон дэр'&&L.sSel==='CZ ТБД'&&L.aSel==='Хоосон',`${L.mSel} · ${L.sSel} · ${L.aSel}`);
  ok('Үндсэн дэрийн жагсаалтад CZ харагдахгүй (схемд сонгогдсон)',L.m.join('|')==='Модон дэр|APC ТБД|ЖБР ТБД|Пандрол',L.m.join('|'));
  ok('Схемийн жагсаалтад Модон харагдахгүй',L.s.join('|')==='CZ ТБД|APC ТБД|Пандрол|ЖБР ТБД|Хоосон',L.s.join('|'));
  ok('Туслахын жагсаалтад Модон, CZ хоёул харагдахгүй',L.a.join('|')==='Хоосон|APC ТБД|ЖБР ТБД|Пандрол',L.a.join('|'));
  // Үндсэнийг APC болгоход нөгөө хоёроос шууд алга, Модон буцаж орно
  await page.evaluate(()=>__rcSet('m','APC ТБД'));
  L=await page.evaluate(()=>__rcLists());
  ok('Үндсэн APC → схем, туслахаас APC алга, Модон буцаж орно',
     L.s.indexOf('APC ТБД')<0&&L.a.indexOf('APC ТБД')<0&&L.s.indexOf('Модон дэр')>=0&&L.a.indexOf('Модон дэр')>=0,
     `s:${L.s.join('|')} a:${L.a.join('|')}`);
  // Схемийг Хоосон болгоход CZ бусад хоёрт буцаж харагдана
  await page.evaluate(()=>__rcSet('s','Хоосон'));
  L=await page.evaluate(()=>__rcLists());
  ok('Схем Хоосон → CZ үндсэн, туслахад буцаж харагдана',L.m.indexOf('CZ ТБД')>=0&&L.a.indexOf('CZ ТБД')>=0,`m:${L.m.join('|')} a:${L.a.join('|')}`);
  ok('Хоосон нь хоёр товчид зэрэг байж болно',L.sSel==='Хоосон'&&L.aSel==='Хоосон');
  await page.evaluate(()=>__rcSet('s','CZ ТБД'));
  await page.evaluate(()=>__rcSet('a','ЖБР ТБД'));
  L=await page.evaluate(()=>__rcLists());
  ok('Туслах ЖБР → үндсэн, схемд ЖБР алга',L.m.indexOf('ЖБР ТБД')<0&&L.s.indexOf('ЖБР ТБД')<0,`m:${L.m.join('|')} s:${L.s.join('|')}`);
  // Хүрдийн мөр дээр дарахад тэр мөр рүү гүйлгэнэ
  await page.evaluate(()=>{document.querySelector('#rcW_a .rc-wi[data-i="0"]').click()});
  await W(700);
  L=await page.evaluate(()=>__rcLists());
  ok('Хүрдийн мөр дээр дарахад сонгогдоно',L.aSel==='Хоосон',L.aSel);
  await page.evaluate(()=>__rcSet('a','ЖБР ТБД'));
  // 2-р алхам
  await page.click('#rcOk1');await W(250);
  let X=await page.evaluate(()=>__cross());
  ok('Шалгах загалмай: үндсэн APC (өртөөнд ТБД)',X.c==='Хэвийн APC'&&X.u==='Тэнцэхгүй APC',`${X.c} · ${X.u}`);
  ok('Шалгах загалмай: схем CZ, туслах ЖБР',X.r==='Хэвийн CZ'&&X.l==='Тэнцэхгүй CZ'&&X.d==='Хэвийн ЖБР',JSON.stringify(X));
  await page.click('#rcCross .rc-c[data-k="d"]');
  ok('Товч дээр дарахад бүртгэгдэх дэрийг хэлнэ',/Хэвийн ЖБР/.test(await page.textContent('#rcNote')),await page.textContent('#rcNote'));
  const pos=await page.evaluate(()=>{const a=document.getElementById('rcYes').getBoundingClientRect(),b=document.getElementById('rcNo').getBoundingClientRect();return{a:a.x,b:b.x}});
  ok('Зөвшөөрөх зүүн, Болих баруун талд',pos.a<pos.b,JSON.stringify(pos));
  // Болих → тохиргоо руу буцна, сонголт хэвээр
  await page.click('#rcNo');await W(250);
  L=await page.evaluate(()=>__rcLists());
  r=await page.evaluate(()=>({s1:getComputedStyle(document.getElementById('rcStep1')).display,open:document.getElementById('recCfgModal').classList.contains('open'),
    saved:localStorage.getItem('pu5_reccfg_ПД-6')}));
  ok('Болих → тохируулах цонх руугаа буцна',r.open&&r.s1!=='none');
  ok('Буцахад сонголт хэвээр',L.mSel==='APC ТБД'&&L.sSel==='CZ ТБД'&&L.aSel==='ЖБР ТБД',`${L.mSel} · ${L.sSel} · ${L.aSel}`);
  const tid=await page.evaluate(()=>activeTrackId);
  ok('Болиход хадгалагдаагүй (анхдагч хэвээр)',await page.evaluate(id=>JSON.stringify(JSON.parse(localStorage.getItem('pu5_reccfg_ПД-6'))[id]),tid)==='{"m":"wood","s":"CZ","a":""}');
  await page.click('#rcOk1');await W(200);await page.click('#rcYes');await W(300);
  r=await page.evaluate(id=>({open:document.getElementById('recCfgModal').classList.contains('open'),c:JSON.parse(localStorage.getItem('pu5_reccfg_ПД-6'))[id]}),tid);
  ok('Зөвшөөрөх → хадгалж, цонх хаагдана',!r.open&&r.c.m==='APC'&&r.c.s==='CZ'&&r.c.a==='ЖБР',JSON.stringify(r));
  // Дахин ороход асуухгүй, өөр хуучин зам ч асуухгүй
  await page.evaluate(id=>{goHome();openTrack(id)},tid);await W(300);
  ok('Шинэ замд дахин ороход асуухгүй',!(await page.evaluate(()=>document.getElementById('recCfgModal').classList.contains('open'))));
  await page.evaluate(()=>{goHome();openTrack('t1')});await W(300);
  ok('Өмнө нь байсан зам руу ороход асуухгүй',!(await page.evaluate(()=>document.getElementById('recCfgModal').classList.contains('open'))));

  /* ── 2. Өртөөний зам: жинхэнэ шудралтаар бүртгэх ── */
  await page.evaluate(id=>{openTrack(id);const t=activeTrack();t.sections.push(ue(1));saveDB();openSection('u1')},tid);
  await W(450);
  const btn=await page.evaluate(()=>({txt:document.getElementById('recCfgBtn').textContent,vis:getComputedStyle(document.getElementById('recCfgBtn')).display,
    sec:document.getElementById('secTypeBtn')}));
  ok('Бүртгэлийн дэлгэцэд «Бүртгэх тохиргоо» товч, тохиргооны товчлолтой',btn.vis!=='none'&&/Бүртгэх тохиргоо/.test(btn.txt)&&/APC · CZ · ЖБР/.test(btn.txt),btn.txt);
  ok('Хуучин «Төрөл» товч алга',btn.sec===null);
  const hints=await page.evaluate(()=>['Top','Right','Left','Bot'].map(k=>document.getElementById('joyHint'+k).textContent).join(' | '));
  ok('Жойстикийн заагч тохиргоог харуулна',hints==='↑ Тэнц. APC | CZ → | ← Тэнц. CZ | ↓ ТБД ЖБР',hints);
  for(const d of ['c','u','r','l','d'])await joy(page,d);
  await W(200);
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();
    return{ty:s.sleepers.map(x=>x.type).join(','),lb:s.sleepers.map((x,i)=>sleeperLabel(s,i,t)).join(' | '),a:analyzeSection(s),fm:JSON.stringify(s.fmap||{}),fs:JSON.stringify(s.fseg||[])}});
  ok('Өртөө: 5 чиглэл → ТБД, Тэнц.ТБД, ТБД, Тэнц.ТБД, ТБД',r.ty==='tbd,bad_tbd,tbd,bad_tbd,tbd',r.ty);
  ok('Өртөө: бэхэлгээ зөв (APC, APC, CZ, CZ, ЖБР)',r.lb==='ТБД (APC) | Тэнцэхгүй ТБД (APC) | ТБД (CZ) | Тэнцэхгүй ТБД (CZ) | ТБД (ЖБР)',r.lb);
  ok('Өртөө: тоолол — мод 0, бетон 5, тэнцэхгүй 2',r.a.woodTotal===0&&r.a.concreteTotal===5&&r.a.totalBad===2,JSON.stringify(r.a));
  ok('Үндсэн дэр сегментээр (дэр бүр дээр fmap бичихгүй)',!/"0"|"1"/.test(r.fm)&&/"f":"APC"/.test(r.fs),`fmap ${r.fm} · fseg ${r.fs}`);
  // Тохиргоог модон болгож, дундуур өөрчлөх
  await page.evaluate(()=>{_rcSaveFor(activeTrackId,{m:'wood',s:'CZ',a:''});_rcPaint()});
  for(let i=0;i<8;i++)await joy(page,i%3===1?'u':'c');
  r=await page.evaluate(()=>{const s=activeSec();return{n:s.sleepers.length,ty:s.sleepers.slice(5).map(x=>x.type).join(',')}});
  ok('Модон үндсэн: дарах хэвийн, дээш тэнцэхгүй (13 дэр)',r.n===13&&r.ty==='normal,bad,normal,normal,bad,normal,normal,bad',r.ty);
  // UI-аар 13 дэрийн дараа өөрчлөх
  await page.click('#recCfgBtn');await W(300);
  await page.evaluate(()=>__rcSet('m','Пандрол'));
  await page.click('#rcOk1');await W(200);await page.click('#rcYes');await W(200);
  const toast=await page.evaluate(()=>{const e=document.getElementById('toast')||document.querySelector('.toast');return e?e.textContent:''});
  ok('Дундуур өөрчлөхөд «#14-р дэрээс» гэж хэлнэ',/#14-р дэрээс/.test(toast),toast);
  await joy(page,'c');await joy(page,'u');await joy(page,'c');
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return{lb:s.sleepers.map((x,i)=>sleeperLabel(s,i,t)),n:s.sleepers.length}});
  ok('1–13 дэр өмнөх тохиргоогоор хэвээр',r.lb[12]==='Тэнцэхгүй'&&r.lb[11]==='Хэвийн'&&r.lb[0]==='ТБД (APC)',r.lb.slice(10,13).join(' | '));
  ok('14-өөс шинэ тохиргоогоор (Пандрол)',r.lb[13]==='ТБД (ПАНДРОЛ)'&&r.lb[14]==='Тэнцэхгүй ТБД (ПАНДРОЛ)'&&r.lb[15]==='ТБД (ПАНДРОЛ)',r.lb.slice(13).join(' | '));
  // Хоосон чиглэл юу ч бүртгэхгүй
  const n0=r.n;await joy(page,'d');
  r=await page.evaluate(()=>({n:activeSec().sleepers.length,t:(document.getElementById('toast')||{}).textContent||''}));
  ok('Хоосон (туслах) чиглэлд шудрахад юу ч бүртгэхгүй, сануулна',r.n===n0&&/тохируулаагүй/.test(r.t),JSON.stringify(r));
  // Гарын товчлол
  await page.evaluate(()=>{_rcSaveFor(activeTrackId,{m:'wood',s:'APC',a:'CZ'});_rcPaint()});
  for(const k of ['1','ArrowUp','ArrowRight','ArrowLeft','ArrowDown','5'])await page.keyboard.press(k===''?'Space':k);
  await W(200);
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return s.sleepers.slice(-6).map((x,i,a)=>sleeperLabel(s,s.sleepers.length-6+i,t)).join(' | ')});
  ok('Гарын товчлол тохиргоогоор',r==='Хэвийн | Тэнцэхгүй | ТБД (APC) | Тэнцэхгүй ТБД (APC) | ТБД (CZ) | ТБД (CZ)',r);
  // Хүрэлтийн (touch) шудралт
  const c=await T.center(page,'#joyBtn');const nb=await page.evaluate(()=>activeSec().sleepers.length);
  await T.swipe(page,c.x,c.y,50,0,6);await W(150);await T.swipe(page,c.x,c.y,0,-50,6);await W(150);await T.tap(page,c.x,c.y);await W(250);
  r=await page.evaluate(nb=>{const t=activeTrack(),s=activeSec();return s.sleepers.slice(nb).map((x,i)=>sleeperLabel(s,nb+i,t)).join(' | ')},nb);
  ok('Хүрэлтээр шудрахад тохиргоогоор бүртгэнэ',r==='ТБД (APC) | Тэнцэхгүй | Хэвийн',r);
  // Байгаа дэрийг дарж бичих: курсор #3 дээр, тохиргоо өөр
  await page.evaluate(()=>{renderRecordLog(activeSec(),2)});await W(300);
  const p=page.evaluate(()=>joyTypeInfo('c'));await p;
  await joy(page,'c');await W(300);
  const conf=await page.evaluate(()=>{const o=document.querySelector('.overlay.open');return o?o.textContent:''});
  ok('Бүртгэсэн дэр дээр өөр төрлөөр бүртгэхэд асууна',/#3 дэрийг/.test(conf),conf.slice(0,60));
  await page.evaluate(()=>{const b=[...document.querySelectorAll('.overlay.open button')].find(b=>/Өөрчлөх/.test(b.textContent));b&&b.click()});await W(300);
  r=await page.evaluate(()=>sleeperLabel(activeSec(),2,activeTrack()));
  ok('Зөвшөөрвөл #3 нь Хэвийн (модон) болно',r==='Хэвийн',r);
  // Undo
  const before=await page.evaluate(()=>activeSec().sleepers.length);
  await page.evaluate(()=>undoLast());await W(150);
  ok('Буцаах хэвийн ажиллана',await page.evaluate(()=>activeSec().sleepers.length)===before-1);
  // Нийт дэр оруулах: үндсэн дэрээр
  await page.evaluate(()=>{_rcSaveFor(activeTrackId,{m:'CZ',s:'APC',a:''});const t=activeTrack();t.sections.push(ue(2));saveDB();openSection('u2')});
  await W(400);
  await page.evaluate(()=>openBulkModal());await W(250);
  const bh=await page.textContent('#bulkHint');
  await page.evaluate(()=>{setBulkN(10);applyBulk()});await W(500);
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return{lb:[...new Set(s.sleepers.map((x,i)=>sleeperLabel(s,i,t)))].join(','),n:s.sleepers.length,fm:Object.keys(s.fmap||{}).length}});
  ok('Нийт дэр оруулах: үндсэн дэрээр (ТБД CZ), шошго зөв',r.n===10&&r.lb==='ТБД (CZ)'&&r.fm===0&&/Хэвийн CZ/.test(bh),JSON.stringify(r)+' · '+bh);
  // Дахин ачаалалт
  await page.reload({waitUntil:'load'});await W(900);await B.login(page,'ПД-6');await W(1200);
  r=await page.evaluate(id=>{const t=DB.folders[0].tracks.find(x=>x.id===id);const c=rcOf(t);return c.m+'/'+c.s+'/'+c.a},tid);
  ok('Дахин ачаалсны дараа тохиргоо хадгалагдсан',r==='CZ/APC/',r);
  ok('1-р хэсэгт JS алдаа гараагүй',errs.filter(e=>!/gstatic|net::|Failed to load/.test(e)).length===0,errs.slice(0,3).join(' / '));
  await page.close();
}

/* ══ 3. Гол зам (ПД-6): материалыг тусад нь хадгална ══ */
{
  const {page,errs}=await B.newPage(br,B.DEVICES[0]);
  await B.login(page,'ПД-6');await page.evaluate(HELP);
  await page.evaluate(()=>{
    DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',tracks:[]}];
    DB.main=[{id:'k1',num:1,kind:'main',mat:'tbd',fast:'APC',sections:[ue(1),ue(2)]}];
    activeFolderId='f1';DB.tracks=[];saveDB();try{localStorage.removeItem('pu5_reccfg_ПД-6')}catch(e){}
    openTrack('k1');openSection('u1')});
  await W(450);
  // Тохиргоогүй — хуучин жойстикийн яг адил
  let L=await page.evaluate(()=>{const c=rcOf(activeTrack(),activeSec());return c.m+'/'+c.s+'/'+c.a+'/'+c.legacy});
  ok('Тохиргоогүй км: хуучин үйлдэл (APC / APC / доош APC)',L==='APC/APC/APC/1',L);
  for(const d of ['c','u','r','l','d'])await joy(page,d);
  let r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return{ty:s.sleepers.map(x=>x.type).join(','),lb:s.sleepers.map((x,i)=>sleeperLabel(s,i,t)).join(' | '),fm:Object.keys(s.fmap||{}).length}});
  ok('Тохиргоогүй км: хуучин шиг бүртгэнэ',r.ty==='normal,bad,tbd,bad_tbd,tbd'&&r.lb==='Хэвийн APC | Тэнцэхгүй APC | ТБД APC | Тэнцэхгүй ТБД APC | ТБД APC'&&r.fm===0,`${r.ty} · ${r.lb} · fmap ${r.fm}`);
  // Цонх нээхэд давхардал арилна (үндсэн давуу)
  await page.click('#recCfgBtn');await W(300);
  L=await page.evaluate(()=>__rcLists());
  ok('Давхардсан анхдагч → үндсэн APC, схем CZ, туслах Хоосон',L.mSel==='APC ТБД'&&L.sSel==='CZ ТБД'&&L.aSel==='Хоосон',`${L.mSel} · ${L.sSel} · ${L.aSel}`);
  await page.evaluate(()=>__rcSet('s','Модон дэр'));
  await page.evaluate(()=>__rcSet('a','ЖБР ТБД'));
  await page.click('#rcOk1');await W(200);
  let X=await page.evaluate(()=>__cross());
  ok('Км загалмай: APC, модон, ЖБР',X.c==='Хэвийн APC'&&X.u==='Тэнцэхгүй APC'&&X.r==='Хэвийн мод'&&X.l==='Тэнцэхгүй мод'&&X.d==='Хэвийн ЖБР',JSON.stringify(X));
  await page.click('#rcYes');await W(250);
  await page.evaluate(()=>openSection('u2'));await W(400);
  for(const d of ['c','u','r','l','d','c'])await joy(page,d);
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();const m=analyzeMainSection(s,t);
    return{ty:s.sleepers.map(x=>x.type).join(','),mat:s.sleepers.map((x,i)=>matOf(s,i,t)).join(','),
      f:s.sleepers.map((x,i)=>fastOf(s,i,t)).join(','),m,fm:JSON.stringify(s.fmap||{})}});
  ok('Км: төрөл (үндсэн → хэвийн/тэнцэхгүй, модон → хэвийн/тэнцэхгүй, ЖБР → ТБД)',r.ty==='normal,bad,normal,bad,tbd,normal',r.ty);
  ok('Км: материал (ТБД, ТБД, мод, мод, ТБД, ТБД)',r.mat==='tbd,tbd,wood,wood,tbd,tbd',r.mat);
  ok('Км: ЖБР-ын бэхэлгээ',r.f.split(',')[4]==='ЖБР',r.f);
  ok('Км: тоолол — Хэвийн ТБД 3, Тэнц.ТБД 1, Хэвийн мод 1, Тэнц.мод 1',r.m.nTbd===3&&r.m.bTbd===1&&r.m.nWood===1&&r.m.bWood===1,JSON.stringify(r.m));
  ok('Км: fmap зөвхөн үндсэн биш дэр дээр (3)',Object.keys(JSON.parse(r.fm)).length===3,r.fm);
  // Үндсэн модон болгоход сегмент нэг удаа
  await page.evaluate(()=>{_rcSaveFor('k1',{m:'wood',s:'APC',a:''});const t=activeTrack();t.sections.push(ue(3));sortSections(t);saveDB();openSection('u3')});
  await W(400);
  for(let i=0;i<6;i++)await joy(page,'c');
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return{mat:[...new Set(s.sleepers.map((x,i)=>matOf(s,i,t)))].join(','),fs:JSON.stringify(s.fseg),fm:Object.keys(s.fmap||{}).length,
    lb:sleeperLabel(s,0,t)}});
  ok('Км модон үндсэн: 6 дэр бүгд мод, 1 сегмент, fmap 0',r.mat==='wood'&&r.fm===0&&/"m":"wood"/.test(r.fs),JSON.stringify(r));
  // Шахалт → тайлах (үүл, дахин ачаалалт) дараа ч хэвээр
  r=await page.evaluate(()=>{const p=_packDB(DB);const json=JSON.stringify(p);return json.length});
  await page.reload({waitUntil:'load'});await W(900);await B.login(page,'ПД-6');await W(1200);await page.evaluate(HELP);
  r=await page.evaluate(()=>{const t=getTrack('k1'),s=t.sections.find(x=>x.id==='u2');const s3=t.sections.find(x=>x.id==='u3');
    return{mat:s.sleepers.map((x,i)=>matOf(s,i,t)).join(','),f:fastOf(s,4,t),m3:matOf(s3,5,t)}});
  ok('Дахин ачаалсны дараа материал, бэхэлгээ хэвээр',r.mat==='tbd,tbd,wood,wood,tbd,tbd'&&r.f==='ЖБР'&&r.m3==='wood',JSON.stringify(r));
  // Км нэмэхэд шууд орж, км-ийн материалаар асууна
  await page.evaluate(()=>{goHome();openMainKmList();openAddKm()});await W(350);
  await page.evaluate(()=>{document.getElementById('akFrom').value='5';document.getElementById('akTo').value='6';pickAddKmMat('tbd');pickAddKmFast('ЖБР');addKm()});
  await W(600);
  r=await page.evaluate(()=>({v:(document.querySelector('.view.active')||{}).id,t:activeTrack()&&activeTrack().num,open:document.getElementById('recCfgModal').classList.contains('open')}));
  ok('Км нэмэхэд эхний шинэ км руу шууд орно',r.v==='trackView'&&r.t===5,JSON.stringify(r));
  ok('Шинэ км-д тохиргоо асууна',r.open);
  L=await page.evaluate(()=>__rcLists());
  ok('Шинэ км-ийн анхдагч: үндсэн = км-ийн бэхэлгээ (ЖБР)',L.mSel==='ЖБР ТБД'&&L.sSel==='CZ ТБД'&&L.aSel==='Хоосон',`${L.mSel} · ${L.sSel} · ${L.aSel}`);
  await page.evaluate(()=>closeRecCfg());
  await page.evaluate(()=>{goHome();openTrack(DB.main.find(t=>t.num===6).id)});await W(300);
  ok('Хоёр дахь шинэ км-д анх ороход мөн асууна',await page.evaluate(()=>document.getElementById('recCfgModal').classList.contains('open')));
  await page.evaluate(()=>closeRecCfg());
  ok('3-р хэсэгт JS алдаа гараагүй',errs.filter(e=>!/gstatic|net::|Failed to load/.test(e)).length===0,errs.slice(0,3).join(' / '));
  await page.close();
}

/* ══ 4. Салаалсан гол зам (ПД-11): ТБД бүгд CZ ══ */
{
  const {page,errs}=await B.newPage(br,B.DEVICES[4]);
  await B.login(page,'ПД-11');await page.evaluate(HELP);
  await page.evaluate(()=>{
    DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-11',tracks:[]}];
    DB.main=[{id:'k1',num:1,kind:'main',mat:'tbd',fast:'APC',sections:[ue(1)]}];
    activeFolderId='f1';DB.tracks=[];saveDB();try{localStorage.removeItem('pu5_reccfg_ПД-11')}catch(e){}
    openTrack('k1');openSection('u1')});
  await W(450);
  let r=await page.evaluate(()=>{const d=x=>getComputedStyle(document.getElementById(x)).display;return{row:d('recTypeRow'),bulk:d('recBulkBtn'),cfg:d('recCfgBtn'),bot:d('joyHintBot')}});
  ok('Салаалсан: тохиргоо товч харагдана, нийт дэр оруулах үгүй',r.row!=='none'&&r.cfg!=='none'&&r.bulk==='none',JSON.stringify(r));
  ok('Салаалсан: тохиргоогүй үед доод заагч алга (хуучин шиг)',r.bot==='none',r.bot);
  await page.click('#recCfgBtn');await W(300);
  let L=await page.evaluate(()=>__rcLists());
  ok('Салаалсан: жагсаалтад зөвхөн Модон, CZ, Хоосон',L.m.concat(L.s,L.a).every(v=>/Модон|CZ|Хоосон/.test(v))&&L.mSel==='Модон дэр'&&L.sSel==='CZ ТБД',JSON.stringify(L));
  // Модон/CZ-г солихын тулд схемийг түр Хоосон болгоно (давхардалгүй дүрэм)
  ok('Салаалсан: CZ схемд байхад үндсэнд харагдахгүй',L.m.join('|')==='Модон дэр',L.m.join('|'));
  await page.evaluate(()=>__rcSet('s','Хоосон'));
  await page.evaluate(()=>__rcSet('m','CZ ТБД'));
  await page.evaluate(()=>__rcSet('s','Модон дэр'));
  L=await page.evaluate(()=>__rcLists());
  ok('Салаалсан: үндсэн CZ, схем Модон болж солигдоно',L.mSel==='CZ ТБД'&&L.sSel==='Модон дэр'&&L.s.indexOf('CZ ТБД')<0,JSON.stringify(L));
  await page.click('#rcOk1');await W(200);await page.click('#rcYes');await W(250);
  for(const d of ['c','u','r','l','d'])await joy(page,d);
  r=await page.evaluate(()=>{const t=activeTrack(),s=activeSec();return{lb:s.sleepers.map((x,i)=>sleeperLabel(s,i,t)).join(' | '),n:s.sleepers.length,m:analyzeMainSection(s,t)}});
  ok('Салаалсан: CZ үндсэн → ТБД (CZ), модон схем → хэвийн/тэнцэхгүй, доош юу ч үгүй',r.lb==='ТБД (CZ) | Тэнцэхгүй ТБД (CZ) | Хэвийн | Тэнцэхгүй'&&r.n===4,r.lb);
  ok('Салаалсан: тоолол (ТБД 2, мод 2)',r.m.tbd===2&&r.m.wood===2,JSON.stringify(r.m));
  // Гараар APC бичсэн ч CZ болно
  r=await page.evaluate(()=>{_rcSaveFor('k1',{m:'APC',s:'',a:''});const c=rcOf(activeTrack());return c.m});
  ok('Салаалсан: хадгалсан APC-г CZ гэж уншина',r==='CZ',r);
  ok('4-р хэсэгт JS алдаа гараагүй',errs.filter(e=>!/gstatic|net::|Failed to load/.test(e)).length===0,errs.slice(0,3).join(' / '));
  await page.close();
}

/* ══ 5. Эрх: бүртгэх эрхгүй албан тушаал ══ */
{
  const {page}=await B.newPage(br,B.DEVICES[1]);
  await B.login(page,'ПД-6');await page.evaluate(HELP);
  await page.evaluate(()=>{
    DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
      tracks:[{id:'t1',num:1,kind:'station',sections:[ue(1)]}]}];
    DB.main=[];activeFolderId='f1';DB.tracks=DB.folders[0].tracks;saveDB();
    _isAdmin=false;_role='ПДБр';openTrack('t1');openSection('u1')});
  await W(450);
  let r=await page.evaluate(()=>{const n0=activeSec().sleepers.length;openRecCfg();rcApply();
    const open=document.getElementById('recCfgModal').classList.contains('open');
    return{cfg:getComputedStyle(document.getElementById('recCfgBtn')).display,open,n0}});
  ok('ПДБр: тохиргоо товч харагдахгүй, цонх нээгдэхгүй',r.cfg==='none'&&!r.open,JSON.stringify(r));
  await page.keyboard.press('1');await W(150);
  ok('ПДБр: товчлолоор ч дэр бүртгэгдэхгүй',await page.evaluate(()=>activeSec().sleepers.length)===0);
  // Шинэ зам асуух жагсаалтад байсан ч эрхгүй бол асуухгүй
  await page.evaluate(()=>{_rcAsk.add('t1');goHome();openTrack('t1')});await W(300);
  ok('ПДБр: шинэ замд ч тохиргоо асуухгүй',!(await page.evaluate(()=>document.getElementById('recCfgModal').classList.contains('open'))));
  await page.close();
}

/* ══ 6. Сум: нэмэхэд шууд орох, схемд ЖБР ба Пандрол ══ */
{
  const {page,errs}=await B.newPage(br,B.DEVICES[1]);
  await B.login(page,'ПД-6');
  await page.evaluate(()=>{
    DB.sw=[{id:'sf1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',turnouts:[]}];saveDB();
    goSwHome();swFolderId='sf1';renderSwHome()});
  await W(400);
  let r=await page.evaluate(async()=>{
    openSwTurnout();
    await new Promise(r=>setTimeout(r,250));
    document.getElementById('swtNum').value='12';addSwTurnout();
    await new Promise(r=>setTimeout(r,400));
    return{head:document.getElementById('swHeadModal').classList.contains('open'),id:swTurnoutId,
      n:(swFolder().turnouts||[]).length}});
  ok('Сум нэмэхэд шууд тэр сум руу орж, рам замын дэрийн тоог асууна',r.head&&r.n===1&&!!r.id,JSON.stringify(r));
  r=await page.evaluate(async()=>{
    const t=swTurnout();t.head=4;saveDB();closeModal('swHeadModal');showView('swRecView');renderSwRec();
    openSwSchemeModal(false);await new Promise(r=>setTimeout(r,200));
    const ids=['CZ','APC','ЖБР','ПАНДРОЛ'].map(f=>!!document.getElementById('swSchB_'+f));
    pickSwScheme('ПАНДРОЛ');await new Promise(r=>setTimeout(r,200));
    const hint=document.getElementById('swJhRight').textContent,hintL=document.getElementById('swJhLeft').textContent;
    const fast=swSlFast(t);
    openSwSchemeModal(false);const sel=document.getElementById('swSchB_ПАНДРОЛ').classList.contains('sel');closeModal('swSchemeModal');
    pickSwScheme('ХОГ');const bad=swSlFast(t);
    pickSwScheme('ЖБР');const j=swSlFast(t);
    return{ids,hint,hintL,fast,sel,bad,j,lbl:swItemStateLbl('t','ПАНДРОЛ')}});
  ok('Схем: CZ, APC, ЖБР, Пандрол дөрвөн товч',r.ids.every(Boolean),JSON.stringify(r.ids));
  ok('Схем Пандрол хадгалагдаж, сонгогдсон харагдана',r.fast==='ПАНДРОЛ'&&r.sel,JSON.stringify(r));
  ok('Жойстикийн заагч товчилсон (Панд.)',r.hint==='Панд. →'&&r.hintL==='← Тэнц.Панд.',r.hint+' / '+r.hintL);
  ok('Мэдэгдэхгүй схем хадгалагдахгүй',r.bad==='ПАНДРОЛ',r.bad);
  ok('Схем ЖБР',r.j==='ЖБР');
  ok('Дэрийн шошго «Тэнцэх ПАНДРОЛ»',r.lbl==='Тэнцэх ПАНДРОЛ',r.lbl);
  ok('6-р хэсэгт JS алдаа гараагүй',errs.filter(e=>!/gstatic|net::|Failed to load/.test(e)).length===0,errs.slice(0,3).join(' / '));
  await page.close();
}

/* ══ 7. Харагдац: жижиг утас, харанхуй загвар — цонх багтана ══ */
for(const [di,theme] of [[4,'light'],[3,'dark'],[6,'light']]){
  const {page}=await B.newPage(br,B.DEVICES[di]);
  await B.login(page,'ПД-6');await page.evaluate(HELP);
  const r=await page.evaluate(async th=>{
    document.documentElement.setAttribute('data-theme',th==='dark'?'dark':'light');
    DB.folders=[{id:'f1',name:'Хавар 2026',season:'хавар',year:'2026',date:'2026-04-01',sc:'ПД-6',
      tracks:[{id:'t1',num:1,kind:'station',sections:[{id:'u1',type:'normal',label:'1-р үе',note:'',sleepers:[]}]}]}];
    DB.main=[];activeFolderId='f1';DB.tracks=DB.folders[0].tracks;saveDB();
    openTrack('t1');openSection('u1');await new Promise(r=>setTimeout(r,400));
    openRecCfg();await new Promise(r=>setTimeout(r,400));
    const sh=document.querySelector('#recCfgModal .sheet').getBoundingClientRect();
    const cols=[...document.querySelectorAll('#recCfgModal .rc-col')].map(e=>e.getBoundingClientRect());
    const sel=document.querySelector('#rcW_m .rc-wi.sel'),sr=sel.getBoundingClientRect(),band=document.querySelector('#rcW_m').parentElement.querySelector('.rc-band').getBoundingClientRect();
    const fits=cols.every(c=>c.left>=sh.left-1&&c.right<=sh.right+1&&c.width>60);
    const wi=[...document.querySelectorAll('.rc-wi')].every(e=>e.scrollWidth<=e.clientWidth+2);
    const col=getComputedStyle(sel).color,bg=getComputedStyle(document.querySelector('#recCfgModal .sheet')).backgroundColor;
    rcCheck();await new Promise(r=>setTimeout(r,200));
    const cr=[...document.querySelectorAll('#rcCross .rc-c[data-k]')].map(e=>e.getBoundingClientRect());
    const cfit=cr.every(c=>c.left>=sh.left-1&&c.right<=sh.right+1);
    const v=[...document.querySelectorAll('#rcCross .v')].every(e=>e.scrollWidth<=e.clientWidth+2);
    closeRecCfg();
    const bb=document.getElementById('recCfgBtn').getBoundingClientRect(),row=document.getElementById('recTypeRow').getBoundingClientRect();
    return{fits,wi,aligned:Math.abs((sr.top+sr.height/2)-(band.top+band.height/2))<3,col,bg,cfit,v,
      btnFit:bb.right<=row.right+1&&document.getElementById('recCfgBtn').scrollWidth<=document.getElementById('recCfgBtn').clientWidth+2,
      pageW:document.documentElement.scrollWidth<=innerWidth}},theme);
  const nm=B.DEVICES[di].name.split(' (')[0]+' '+theme;
  ok(nm+': 3 хүрд цонхонд багтана',r.fits,JSON.stringify(r));
  ok(nm+': хүрдний нэр тасрахгүй',r.wi);
  ok(nm+': сонгосон мөр тодруулгын хүрээн дотор',r.aligned);
  ok(nm+': шалгах загалмай багтана, бичиг тасрахгүй',r.cfit&&r.v);
  ok(nm+': «Бүртгэх тохиргоо» товч мөрөнд багтана',r.btnFit);
  ok(nm+': хуудас хажуу тийш гүйлгэгдэхгүй',r.pageW);
  await page.close();
}

await br.close();
const f=R.filter(x=>!x.c);
console.log(`\nSUMMARY ${R.length-f.length}/${R.length}`+(f.length?'\nFAILED:\n'+f.map(x=>'  - '+x.n).join('\n'):''));
process.exit(f.length?1:0);
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
