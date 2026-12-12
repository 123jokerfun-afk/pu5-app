/* ══════════════════════════════════════════════════════════════
   firestore.rules-ийг ЖИНХЭНЭ Firestore эмулятор дээр шалгана.
   tests/stub.js дүрэм хэрэгжүүлдэггүй тул албан тушаалын эрхийн үүлэн
   талын хамгаалалтыг зөвхөн энэ шалгалт батална.

   Ажиллуулах (Java 11+ хэрэгтэй, интернэт нэг удаа):
     cd tests/rules && npm i --no-save firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10
     npx firebase emulators:exec --only firestore --project demo-pu5 "node rules.js"
   ══════════════════════════════════════════════════════════════ */
const fs=require('fs'),path=require('path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const R=[];
async function t(name,p,want){
  let ok=true,msg='';
  try{await (want?assertSucceeds(p):assertFails(p))}catch(e){ok=false;msg=(e&&e.message||'').split('\n')[0].slice(0,120)}
  R.push(ok);console.log((ok?'  ✓ ':'  ✗ ')+name+(ok?'':'  — '+msg));
}
const yes=(n,p)=>t(n,p,true),no=(n,p)=>t(n,p,false);
const [H,P]=(process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8080').split(':');

(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-pu5',
  firestore:{rules:fs.readFileSync(path.join(__dirname,'../../firestore.rules'),'utf8'),host:H,port:+P}});
const S='ПД-11';
const seed=async(on)=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
    await d.doc('adminCodes/ALL').set({code:'220022'});
    await d.doc(`sections/${S}/auth/codes`).set({'ПДБр':'330033','ПДБк':'440044'});
    await d.doc(`sections/${S}/auth/config`).set({on:!!on});
    await d.doc(`sections/${S}/parts/p_a`).set({x:1});
    await d.doc(`sections/${S}/parts/meta`).set({nm:'x'});
    await d.doc(`sections/${S}`).set({archivedAt:1});
    await d.doc(`sections/${S}/members/pd1`).set({role:'ПД',name:'Б',code:'220022',revoked:false});
    await d.doc(`sections/${S}/members/br1`).set({role:'ПДБр',name:'Д',code:'330033',revoked:false});
    await d.doc(`sections/${S}/members/old1`).set({role:'ПДБк',name:'Х',code:'440044',revoked:true});
    await d.doc('sections/sw-specs').set({a:1});
  })};
const db=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
const shared=()=>db('sh1','pd-11@railway.mn');
const dev=uid=>db(uid,'pd-11.'+uid+'@railway.mn');
const admin=()=>db('adm','admin@railway.mn');
const mem=(role,code,extra)=>Object.assign({role,name:'Н.Нэр',code,dev:'d',dn:'iPhone',at:null,revoked:false},extra||{});
const P_=(d,id)=>d.doc(`sections/${S}/parts/${id}`);
const M_=(d,id)=>d.doc(`sections/${S}/members/${id}`);

console.log('— Горим унтраалттай (хуучин)');
await seed(false);
await yes('Нийтийн хаяг паспорт уншина',P_(shared(),'p_a').get());
await yes('Нийтийн хаяг паспорт засна',P_(shared(),'p_a').set({x:2}));
await yes('Нийтийн хаяг шинэ паспорт үүсгэнэ',P_(shared(),'p_b').set({x:1}));
await yes('Нийтийн хаяг паспорт устгана',P_(shared(),'p_b').delete());
await yes('Нийтийн хаяг тэмдэглэл бичнэ',shared().doc(`sections/${S}/log/a1`).set({t:'login'}));
await no('Нэвтрээгүй хүн уншихгүй',P_(env.unauthenticatedContext().firestore(),'p_a').get());
await no('Өөр хэсгийн хаяг уншихгүй',P_(db('x','pd-6@railway.mn'),'p_a').get());
await no('Баталгаажаагүй утасны бүртгэл уншихгүй',P_(dev('new1'),'p_a').get());
await no('Нийтийн хаяг мастерын кодыг уншихгүй',shared().doc('adminCodes/ALL').get());
await no('Нийтийн хаяг ажилтны кодыг уншихгүй',shared().doc(`sections/${S}/auth/codes`).get());
await no('Нийтийн хаяг горимыг өөрчлөхгүй',shared().doc(`sections/${S}/auth/config`).set({on:false}));
await yes('Нийтийн хаяг горимыг уншина (хаалт харуулахад)',shared().doc(`sections/${S}/auth/config`).get());

console.log('— Кодоор баталгаажих');
await no('Буруу кодоор ПД болохгүй',M_(dev('n1'),'n1').set(mem('ПД','111111')));
await no('Ажилтны кодоор ПД болохгүй',M_(dev('n1'),'n1').set(mem('ПД','330033')));
await no('ПДБр-ийн кодоор ПДБк болохгүй',M_(dev('n1'),'n1').set(mem('ПДБк','330033')));
await no('Код тогтоогоогүй албан тушаал (ПР-5) болохгүй',M_(dev('n1'),'n1').set(mem('ПР-5','')));
await no('Өөр хүний uid-аар бүртгэхгүй',M_(dev('n1'),'n2').set(mem('ПДБр','330033')));
await no('Илүү талбартай (эрх нэмэх оролдлого) болохгүй',M_(dev('n1'),'n1').set(mem('ПДБр','330033',{admin:true})));
await no('Хассан төлөвтэй өөрийгөө бүртгэхгүй',M_(dev('n1'),'n1').set(mem('ПДБр','330033',{revoked:true})));
await no('Байхгүй албан тушаал болохгүй',M_(dev('n1'),'n1').set(mem('ADMIN','330033')));
await yes('Мастерын кодоор ПД баталгаажна',M_(dev('n3'),'n3').set(mem('ПД','220022')));
await no('Тоон бус код болохгүй',M_(dev('n8'),'n8').set(mem('ПДБр','33OO33')));
await no('6-аас богино код болохгүй',M_(dev('n7'),'n7').set(mem('ПДБр','330')));
await yes('Өөр хэсгийн ПД ч админы НЭГ кодоор баталгаажна',db('m12','pd-12.m12@railway.mn').doc('sections/ПД-12/members/m12').set(mem('ПД','220022')));
await no('Өөр хэсгийн ажилтан ПД-11-ийн ажилтны кодоор болохгүй',db('m13','pd-12.m13@railway.mn').doc('sections/ПД-12/members/m13').set(mem('ПДБр','330033')));
await yes('ПДБр кодоор ПДБр баталгаажна',M_(dev('n1'),'n1').set(mem('ПДБр','330033')));
await yes('Баталгаажсан утас өөрийн баримтаа уншина',M_(dev('n1'),'n1').get());

console.log('— Ажилтан (ПДБр)');
const br=dev('br1');
await yes('ПДБр паспорт уншина',P_(br,'p_a').get());
await yes('ПДБр паспорт засна (солилт)',P_(br,'p_a').set({x:3}));
await no('ПДБр шинэ паспорт үүсгэхгүй',P_(br,'p_c').set({x:1}));
await no('ПДБр паспорт устгахгүй',P_(br,'p_a').delete());
await no('ПДБр ажилтны код уншихгүй',br.doc(`sections/${S}/auth/codes`).get());
await no('ПДБр код тогтоохгүй',br.doc(`sections/${S}/auth/codes`).set({'ПР-5':'777888'}));
await no('ПДБр бусдын жагсаалт уншихгүй',br.collection(`sections/${S}/members`).get());
await yes('ПДБр 15 хоногийн дараа өөрийгөө кодоор сэргээнэ',M_(br,'br1').set({code:'330033',at:null,dev:'d2',dn:'iPhone'},{merge:true}));
await no('Буруу кодоор өөрийгөө сэргээхгүй',M_(br,'br1').set({code:'123123',dev:'d3'},{merge:true}));
await no('Сэргээхдээ нэрээ өөрчлөхгүй',M_(br,'br1').set({code:'330033',name:'Өөр'},{merge:true}));
await no('Бусдын баримтыг сэргээхгүй',M_(br,'pd1').set({code:'220022'},{merge:true}));
await no('ПДБр өөрийн албан тушаалыг өөрчлөхгүй',M_(br,'br1').set({role:'ПД'},{merge:true}));
await no('ПДБр өөр хэсэгт хандахгүй',br.doc('sections/ПД-6/parts/p_a').get());
// v223: гол зам км бүрээр тусдаа баримт — ажлын явцад хэн ч үүсгэнэ
await yes('ПДБр гол замын км-ийн баримт үүсгэнэ (m_)',P_(br,'m_k1').set({mk:{id:'k1'}}));
await yes('ПДБр хуучин нэгдсэн гол замыг (main) устгана — шилжүүлэлт',
  (async()=>{await env.withSecurityRulesDisabled(c=>c.firestore().doc(`sections/${S}/parts/main`).set({main:[]}));
    return P_(br,'main').delete()})());
await no('ПДБр км-ийн баримт устгахгүй (зам устгах — ПД)',P_(br,'m_k1').delete());
await no('ПДБр км-ийг meta.mo-оос хассан ч устгахгүй',
  (()=>{const b=br.batch();b.set(P_(br,'meta'),{mo:[]});b.delete(P_(br,'m_k1'));return b.commit()})());
await no('ПДБр «m_» гэсэн хоосон нэртэй баримт үүсгэхгүй',P_(br,'m_').set({x:1}));

console.log('— Мастер (ПД)');
const pd=dev('pd1');
await yes('ПД шинэ паспорт үүсгэнэ',P_(pd,'p_d').set({x:1}));
await yes('ПД паспорт устгана',P_(pd,'p_d').delete());
// v224: км устгахад meta.mo-оос мөн хасна (нэг багцад). Хуучин апп (v222)
// км-ийн баримтыг мэддэггүй тул бүгдийг нь устгах байсныг дүрэм зогсооно.
const asRoot=f=>env.withSecurityRulesDisabled(c=>f(c.firestore()));
await asRoot(d=>d.doc(`sections/${S}/parts/meta`).set({nm:'x',mo:['k1','k2']}));
await no('ПД км-ийг meta.mo-оос хасалгүй устгахгүй (шинэчлэгдээгүй апп)',P_(pd,'m_k1').delete());
await no('ПД mo-гүй meta бичээд км устгахгүй (v222 meta-г mo-гүй бичдэг)',
  (()=>{const b=pd.batch();b.set(P_(pd,'meta'),{nm:'x'});b.delete(P_(pd,'m_k1'));return b.commit()})());
await yes('ПД км устгана — meta.mo-оос нэг багцад хасна',
  (()=>{const b=pd.batch();b.set(P_(pd,'meta'),{nm:'x',mo:['k2']});b.delete(P_(pd,'m_k1'));return b.commit()})());
await yes('ПД өмнө нь mo-оос хасагдсан км-ийг устгана',
  (async()=>{await asRoot(d=>d.doc(`sections/${S}/parts/m_k3`).set({mk:{id:'k3'}}));return P_(pd,'m_k3').delete()})());
await yes('ПД байхгүй км-ийн баримтыг устгахад саадгүй (өөр утас түрүүлж устгасан)',P_(pd,'m_zz').delete());
await yes('ПД км-гүй гажуудсан m_ баримтыг устгана',
  (async()=>{await asRoot(d=>d.doc(`sections/${S}/parts/m_bad`).set({x:1}));return P_(pd,'m_bad').delete()})());
await yes('ПД 30 км-ийг нэг багцад устгана (дүрмийн хандалтын хязгаарт багтана)',
  (async()=>{await asRoot(async d=>{const b=d.batch();
      for(let i=0;i<30;i++)b.set(d.doc(`sections/${S}/parts/m_z${i}`),{mk:{id:'z'+i}});
      b.set(d.doc(`sections/${S}/parts/meta`),{nm:'x',mo:Array.from({length:30},(_,i)=>'z'+i)});await b.commit()});
    const b=pd.batch();b.set(P_(pd,'meta'),{nm:'x',mo:[]});
    for(let i=0;i<30;i++)b.delete(P_(pd,'m_z'+i));return b.commit()})());
await yes('ПД ажилтны код уншина',pd.doc(`sections/${S}/auth/codes`).get());
await yes('ПД код тогтооно',pd.doc(`sections/${S}/auth/codes`).set({'ПР-5':'777888'},{merge:true}));
await yes('ПД баталгаажсан утсыг жагсаана',pd.collection(`sections/${S}/members`).get());
await yes('ПД утас хасна',M_(pd,'br1').set({revoked:true},{merge:true}));
await no('ПД мастерын кодыг уншихгүй',pd.doc('adminCodes/ALL').get());
await no('ПД горимыг өөрчлөхгүй',pd.doc(`sections/${S}/auth/config`).set({on:false}));
await no('ПД тэмдэглэл устгахгүй',pd.doc(`sections/${S}/log/a1`).delete());

console.log('— Хассан утас');
await no('Хассан утас (ПДБр) уншихгүй',P_(dev('br1'),'p_a').get());
await no('Хассан хүн кодоор өөрийгөө сэргээхгүй',M_(dev('br1'),'br1').set({code:'330033'},{merge:true}));
await no('Хассан утас дахин өөрийгөө бүртгэхгүй',M_(dev('br1'),'br1').set(mem('ПДБр','330033')));
await no('Хуучин хассан утас (ПДБк) уншихгүй',P_(dev('old1'),'p_a').get());

console.log('— Горим асаалттай');
await seed(true);
await no('Нийтийн хаяг паспорт уншихгүй',P_(shared(),'p_a').get());
await no('Нийтийн хаяг хуучин архив уншихгүй',shared().doc(`sections/${S}`).get());
await no('Нийтийн хаяг бичихгүй',P_(shared(),'p_a').set({x:9}));
await no('Нийтийн хаяг тэмдэглэл бичихгүй',shared().doc(`sections/${S}/log/a2`).set({t:'login'}));
await yes('Нийтийн хаяг горимыг уншина (хаалт харуулахад)',shared().doc(`sections/${S}/auth/config`).get());
await yes('Баталгаажсан ПДБр уншина',P_(dev('br1'),'p_a').get());
await yes('Баталгаажсан ПДБр тэмдэглэл бичнэ',dev('br1').doc(`sections/${S}/log/a3`).set({t:'rec'}));
await no('Тэмдэглэл засахгүй',dev('br1').doc(`sections/${S}/log/a3`).set({t:'x'}));
await yes('Горим асаалттай ч кодоор баталгаажиж болно',M_(dev('n5'),'n5').set(mem('ПДБк','440044')));

console.log('— Админ');
await yes('Админ мастерын код тогтооно',admin().doc('adminCodes/ALL').set({code:'909090'}));
await yes('Админ горим асаана/унтраана',admin().doc(`sections/${S}/auth/config`).set({on:false}));
await yes('Админ хэсэг бүрийг уншина',P_(admin(),'p_a').get());
await yes('Админ тэмдэглэл устгана',admin().doc(`sections/${S}/log/a3`).delete());

// v225: админы эрхийн хүснэгт (roleCfg/ALL) — бүх хэсэгт нэг
console.log('— Админы эрхийн хүснэгт');
await seed(false);
const CAN={export:['ПД'],rec:['ПД','ПДБк'],repl:['ПД'],plan:['ПД'],addTrk:['ПД'],store:['ПД'],newPass:['ПД','ПДБр'],del:['ПД','ПДБр']};
await yes('Нэвтэрсэн утас эрхийн хүснэгт уншина',dev('br1').doc('roleCfg/ALL').get());
await no('Нэвтрээгүй хүн эрхийн хүснэгт уншихгүй',env.unauthenticatedContext().firestore().doc('roleCfg/ALL').get());
await no('ПД эрхийн хүснэгт бичихгүй',dev('pd1').doc('roleCfg/ALL').set({can:CAN}));
await no('Нийтийн хаяг эрхийн хүснэгт бичихгүй',shared().doc('roleCfg/ALL').set({can:CAN}));
await no('Админ ч ажилтны кодын эрхийг хүснэгтээр өгөхгүй (codes)',admin().doc('roleCfg/ALL').set({can:Object.assign({codes:['ПД','ПДБр']},CAN)}));
await no('Админ илүү талбар бичихгүй',admin().doc('roleCfg/ALL').set({can:CAN,x:1}));
await no('Админ өөр нэртэй баримт бичихгүй',admin().doc('roleCfg/X').set({can:CAN}));
await no('Хүснэгтгүй үед ПДБр шинэ паспорт үүсгэхгүй',P_(dev('br1'),'p_e').set({x:1}));
await yes('Админ эрхийн хүснэгт хадгална',admin().doc('roleCfg/ALL').set({can:CAN,at:1}));
await yes('Хүснэгтээр зөвшөөрсөн ПДБр шинэ паспорт үүсгэнэ',P_(dev('br1'),'p_e').set({x:1}));
await yes('Хүснэгтээр зөвшөөрсөн ПДБр паспорт устгана',P_(dev('br1'),'p_e').delete());
await no('Хүснэгтээр зөвшөөрсөн ч км-ийг meta.mo-оос хасалгүй устгахгүй',
  (async()=>{await asRoot(async d=>{await d.doc(`sections/${S}/parts/meta`).set({nm:'x',mo:['k9']});await d.doc(`sections/${S}/parts/m_k9`).set({mk:{id:'k9'}})});
    return P_(dev('br1'),'m_k9').delete()})());
await no('Хүснэгтээр зөвшөөрөөгүй ПДБк паспорт үүсгэхгүй',
  (async()=>{await asRoot(d=>d.doc(`sections/${S}/members/bk1`).set({role:'ПДБк',name:'Ц',code:'440044',revoked:false}));
    return P_(dev('bk1'),'p_f').set({x:1})})());
await no('Хүснэгтээр зөвшөөрсөн ч ПДБр ажилтны код уншихгүй',dev('br1').doc(`sections/${S}/auth/codes`).get());
await no('Хассан ПДБр хүснэгтийн эрхээр паспорт үүсгэхгүй',
  (async()=>{await asRoot(d=>d.doc(`sections/${S}/members/br1`).set({revoked:true},{merge:true}));
    return P_(dev('br1'),'p_g').set({x:1})})());
await yes('ПД хүснэгтээс үл хамааран паспорт үүсгэнэ',P_(dev('pd1'),'p_h').set({x:1}));

console.log('— Зэрэг бүртгэлийн дохио (presence)');
await seed(false);
const PR=(d,id)=>d.doc(`sections/${S}/presence/${id}`);
const pv={dev:'d1',ms:1,r:'ПДБр',nm:'Д',dn:'iPhone'};
await yes('Баталгаажсан ПДБр дохио бичнэ',PR(dev('br1'),'t1').set(pv));
await yes('ПД дохио уншина',PR(dev('pd1'),'t1').get());
await yes('ПД дохио устгана',PR(dev('pd1'),'t1').delete());
await yes('Нийтийн хаяг (горим унтраалттай) дохио бичнэ',PR(shared(),'t2').set(pv));
await no('Илүү талбартай дохио бичихгүй',PR(dev('br1'),'t3').set(Object.assign({x:1},pv)));
await no('ms тоо биш бол бичихгүй',PR(dev('br1'),'t3').set(Object.assign({},pv,{ms:'1'})));
await no('Баталгаажаагүй утас дохио уншихгүй',PR(dev('new1'),'t2').get());
await no('Хассан утас дохио бичихгүй',PR(dev('old1'),'t4').set(pv));
await no('Өөр хэсгийн хаяг дохио уншихгүй',PR(db('x','pd-6@railway.mn'),'t2').get());

console.log('— Сумын загвар');
await yes('Бүх хэсэг сумын загвар уншина',shared().doc('sections/sw-specs').get());
await no('ПД-11 сумын загвар бичихгүй',shared().doc('sections/sw-specs').set({a:2}));
await yes('ПД-6 сумын загвар бичнэ',db('s6','pd-6@railway.mn').doc('sections/sw-specs').set({a:2}));

console.log('\nSUMMARY '+R.filter(Boolean).length+'/'+R.length);
await env.cleanup();process.exit(R.every(Boolean)?0:1);
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
