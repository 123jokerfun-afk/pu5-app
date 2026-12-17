// Firebase-ийн хуурамч хувилбар — хуудасны скриптүүдээс өмнө суулгана.
// Дэд бүлэг (sections/<код>/parts/*) болон batch-ийг дэмжинэ — апп
// паспорт бүрийг тусдаа баримтад хадгалдаг болсон тул шаардлагатай.
(function(){
  const store = {};           // зам -> өгөгдөл
  const listeners = {};       // зам эсвэл бүлгийн зам -> дуудагчид
  function tsNow(){const d=Date.now();return {toMillis:()=>d,toDate:()=>new Date(d)}}
  function clone(v){return JSON.parse(JSON.stringify(v))}
  /* Хуваалцсан сервэрийн горим (tests/concur.js). Тест window.__fbSrv-ийг
     (Node талын нэг «сервэр») тавьбал бүх унших/бичих тэр рүү очно: олон
     утас (тусдаа хөтөч, тусдаа localStorage) нэг өгөгдлийг хуваалцаж,
     транзакц жинхэнэ Firestore-ын адил хувилбараар шалгагдаж давхцвал
     дахин оролдоно. Тавиагүй бол хуучнаараа — бусад тест хөндөгдөхгүй. */
  const SRV=()=>window.__fbSrv||null;
  function enc(v){
    if(Array.isArray(v))return v.map(enc);
    if(v&&typeof v==='object'){
      if(typeof v.toMillis==='function')return {__ts:v.toMillis()};
      const o={};for(const k in v)if(v[k]!==undefined)o[k]=enc(v[k]);return o}
    return v
  }
  function dec(v){
    if(Array.isArray(v))return v.map(dec);
    if(v&&typeof v==='object'){
      if(typeof v.__ts==='number'){const d=v.__ts;return {toMillis:()=>d,toDate:()=>new Date(d)}}
      const o={};for(const k in v)o[k]=dec(v[k]);return o}
    return v
  }
  // Сервэрээс ирсэн өөрчлөлт: толин хуулбарт тавиад сонсогчдыг дуудна
  window.__fbPush=function(chg){
    const cols={};
    chg.forEach(c=>{
      if(c.data==null)delete store[c.path];else store[c.path]=dec(c.data);
      if(c.data!=null)(listeners[c.path]||[]).slice().forEach(f=>{try{f({exists:true,data:()=>cloneOut(store[c.path]),
        metadata:{hasPendingWrites:false}})}catch(e){}});
      cols[c.path.split('/').slice(0,-1).join('/')]=1});
    Object.keys(cols).forEach(fireCol)
  };
  const srvGet=path=>SRV()('get',{path}).then(r=>{if(r.exists)store[path]=dec(r.data);else delete store[path];return r});
  const srvList=path=>SRV()('list',{path}).then(r=>{const pre=path+'/';
    Object.keys(store).forEach(k=>{if(k.indexOf(pre)===0&&k.slice(pre.length).indexOf('/')<0)delete store[k]});
    r.forEach(d=>{store[d.path]=dec(d.data)})});
  // Жинхэнэ Firestore-ын адил data() бүр ШИНЭ хуулбар буцаана. Өмнө нь
  // хадгалсан объектыг өөрийг нь буцаадаг байсан тул апп хүлээн авсан
  // өгөгдлийг _unpackDB-ээр байранд нь задлахад «сервэр» утасны DB-тэй
  // нэг объект болж, илгээгдээгүй бүртгэл сервэрт аль хэдийн харагддаг
  // байв — илгээлт, хүлээн авалтын алдааг тестээс нууж байв
  // (tests/holdremote.js 5). Timestamp-ийг (toMillis) хэвээр нь өгнө.
  function cloneOut(v){
    if(Array.isArray(v))return v.map(cloneOut);
    if(v&&typeof v==='object'){
      if(typeof v.toMillis==='function')return v;
      const o={};for(const k in v)o[k]=cloneOut(v[k]);return o}
    return v
  }
  // Жинхэнэ Firestore-ын адил буцаасан функц нь сонсогчийг ҮНЭХЭЭР хасна.
  // Өмнө нь хоосон функц байсан тул гарсны дараа (эсвэл дахин нэвтэрсний
  // дараа) хуучин сонсогч ажилласаар, аппын _unpackDB хадгалсан өгөгдлийг
  // байранд нь задалж эвдэх боломжтой байв (tests/kmconc.js илрүүлэв).
  function listen(k,a,b){const f=typeof a==='function'?a:b;
    (listeners[k]=listeners[k]||[]).push(f);
    return function(){const l=listeners[k]||[],i=l.indexOf(f);if(i>=0)l.splice(i,1)}}

  function colSnap(path){
    const pre=path+'/';
    const ids=Object.keys(store).filter(k=>k.indexOf(pre)===0
      && k.slice(pre.length).indexOf('/')<0);
    const docs=ids.map(k=>({id:k.slice(pre.length),data:()=>cloneOut(store[k])}));
    return {empty:docs.length===0,size:docs.length,docs:docs,
      metadata:{hasPendingWrites:false},
      forEach(f){docs.forEach(f)}};
  }
  function fireCol(path){
    (listeners['col:'+path]||[]).slice().forEach(f=>{try{f(colSnap(path))}catch(e){}});
  }
  // Дүрмийн дуурайлт (заавал биш): тест window.__fbRule(op,path,data,user)
  // тавьбал false буцаасан үйлдэл permission-denied-ээр татгалзагдана
  function deny(op,path,data,ctx){
    const f=window.__fbRule;if(!f)return null;
    let ok=true;try{ok=f(op,path,data,ctx&&ctx.user?ctx.user():null)}catch(e){ok=false}
    return ok?null:Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'),{code:'permission-denied'}))
  }
  function docRef(path,ctx){
    return {
      get(){const d=deny('get',path,null,ctx);if(d)return d;
        const out=()=>({exists:!!store[path],id:path.split('/').pop(),data:()=>cloneOut(store[path]),metadata:{hasPendingWrites:false}});
        if(SRV())return srvGet(path).then(out);
        return Promise.resolve(out())},
      set(v,opt){
        const dn=deny(store[path]?'update':'create',path,v,ctx);if(dn)return dn;
        if(SRV())return SRV()('batch',{ops:[{op:'set',path,v:enc(v),merge:!!(opt&&opt.merge)}]}).then(()=>{});
        const cur=(opt&&opt.merge&&store[path])?store[path]:{};
        store[path]=Object.assign({},cur,clone(v));
        store[path].updatedAt=tsNow();
        if(v&&v.u!==undefined)store[path].u=tsNow();
        (listeners[path]||[]).slice().forEach(f=>{try{f({exists:true,data:()=>cloneOut(store[path]),
          metadata:{hasPendingWrites:false}})}catch(e){}});
        fireCol(path.split('/').slice(0,-1).join('/'));
        return Promise.resolve()},
      delete(){const dn=deny('delete',path,null,ctx);if(dn)return dn;
        if(SRV())return SRV()('batch',{ops:[{op:'delete',path}]}).then(()=>{});
        delete store[path];
        fireCol(path.split('/').slice(0,-1).join('/'));return Promise.resolve()},
      onSnapshot(a,b){return listen(path,a,b)},
      collection(c){return colRef(path+'/'+c,ctx)},
      // Багцын урьдчилсан шалгалтад (дүрэм татгалзах эсэх) — доорх batch()
      __deny(op,v){return deny(op==='delete'?'delete':(store[path]?'update':'create'),path,v,ctx)},
      __path:path
    }
  }
  function colRef(path,ctx){
    // orderBy/limit — үйл ажиллагааны тэмдэглэл (sections/<код>/log) сүүлийн
    // бичлэгүүдээс эхэлж уншдаг тул хангалттай хэмжээгээр дуурайна
    // where — тэмдэглэлийг огноогоор (ms) шүүхэд
    const OPS={'>=':(a,b)=>a>=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b};
    const q=(field,dir,lim,fl)=>({
      where(f,op,v){return q(field,dir,lim,(fl||[]).concat([[f,op,v]]))},
      orderBy(f,d){return q(f,d,lim,fl)},
      limit(n){return q(field,dir,n,fl)},
      get(){const d=deny('list',path,null,ctx);if(d)return d;
        if(SRV())return srvList(path).then(()=>this.__get());return this.__get()},
      __get(){const s=colSnap(path);let docs=s.docs.slice();
        (fl||[]).forEach(([f,op,v])=>{docs=docs.filter(x=>OPS[op](x.data()[f],v))});
        if(field)docs.sort((a,b)=>{const x=a.data()[field],y=b.data()[field];return (x>y?1:x<y?-1:0)*(dir==='desc'?-1:1)});
        if(lim)docs=docs.slice(0,lim);
        return Promise.resolve({empty:!docs.length,size:docs.length,docs,metadata:s.metadata,forEach(f){docs.forEach(f)}})}
    });
    return {
      doc(id){return docRef(path+'/'+id,ctx)},
      where(f,op,v){return q(null,null,0,[[f,op,v]])},
      orderBy(f,d){return q(f,d,0)},
      limit(n){return q(null,null,n)},
      get(){const d=deny('list',path,null,ctx);if(d)return d;
        if(SRV())return srvList(path).then(()=>colSnap(path));return Promise.resolve(colSnap(path))},
      onSnapshot(a,b){return listen('col:'+path,a,b)}
    }
  }
  const mkFs=function(ctx){return {
    settings(){},
    enablePersistence(){return Promise.resolve()},
    collection(c){return colRef(c,ctx)},
    // Жинхэнэ Firestore-ын адил АТОМИК: нэг үйлдлийг дүрэм татгалзвал
    // аль нь ч бичигдэхгүй. Өмнө нь бусад нь бичигдээд зөвхөн татгалзсан
    // нь алгасагддаг байсан тул «багц бүхэлдээ унах» алдааг тест харахгүй байв.
    batch(){
      const ops=[];
      return {set(ref,v){ops.push({ref,op:'set',v});return this},
              delete(ref){ops.push({ref,op:'delete'});return this},
              commit(){
                for(const o of ops){const d=o.ref.__deny&&o.ref.__deny(o.op,o.v);if(d)return d}
                if(SRV())return SRV()('batch',{ops:ops.map(o=>({op:o.op,path:o.ref.__path,v:o.op==='set'?enc(o.v):undefined}))}).then(()=>{});
                return Promise.all(ops.map(o=>o.op==='set'?o.ref.set(o.v):o.ref.delete()))}}
    },
    // Жинхэнэ Firestore-ын адил атомик биш (нэг мөрөнд ажилладаг тул
    // шаардлагагүй) — зөвхөн get/set/delete API-ийг дэмжинэ, апп
    // _writeParts()-ын нэгтгэх логикоо шалгахад хангалттай.
    runTransaction(fn){
      if(SRV()){
        // Жинхэнэ Firestore: уншсан баримтын хувилбар бичих үед өөрчлөгдсөн
        // бол бүх функцийг дахин ажиллуулна (5 хүртэл удаа). Оролдлогын
        // хооронд хүлээнэ (SDK-ийн ExponentialBackoff: 1 с-ээс эхэлж ×1.5,
        // ±50% санамсаргүй) — хүлээлтгүй бол олон утас нэг баримт руу
        // бичихэд 5 оролдлого бүгд давхцаж, жинхэнэд ховор «aborted»
        // байнга гардаг байв. window.__fbTxBackoff-оор богиносгоно.
        let base=0;
        const run=async n=>{
          if(base){const b=window.__fbTxBackoff!=null?window.__fbTxBackoff:1000;
            await new Promise(r=>setTimeout(r,(base*b/1000)*(0.5+Math.random())))}
          base=base?base*1.5:1000;
          const reads={},writes=[];
          const tx={async get(ref){const r=await srvGet(ref.__path);reads[ref.__path]=r.ver;
              return {exists:r.exists,id:ref.__path.split('/').pop(),data:()=>cloneOut(store[ref.__path])}},
            set(ref,v){writes.push({op:'set',path:ref.__path,v:enc(v)});return tx},
            delete(ref){writes.push({op:'delete',path:ref.__path});return tx}};
          const res=await fn(tx);
          const ok=await SRV()('commit',{reads,writes});
          if(ok)return res;
          if(n>=5)throw Object.assign(new Error('aborted'),{code:'aborted'});
          return run(n+1)};
        return run(1)
      }
      const tx={get(ref){return ref.get()},set(ref,v){return ref.set(v)},
                delete(ref){return ref.delete()}};
      return Promise.resolve().then(()=>fn(tx))
    }
  }};
  // Бүртгэлүүд: createUserWithEmailAndPassword-ээр үүссэн нь өөрийн uid,
  // нууц үгтэй. Бусад (хэсгийн нийтийн хаяг) хуучнаараа дурын нууц үгээр
  // 'test-uid' болж нэвтэрнэ — өмнөх тестүүд үүнээс хамаардаг.
  const accounts={};let uidN=0;
  let authCbs=[];
  const authErr=(code)=>Promise.reject(Object.assign(new Error(code),{code}));
  function mkAuth(isDef){return {
    currentUser:null,
    signInWithEmailAndPassword(e,p){
      const a=accounts[e];
      if(a&&a.p!==p)return authErr('auth/wrong-password');
      const u={uid:a?a.uid:'test-uid',email:e};
      this.currentUser=u;if(isDef)window.__fakeUser=u;
      return Promise.resolve({user:u})
    },
    createUserWithEmailAndPassword(e,p){
      if(window.__fbNoSignup)return authErr('auth/operation-not-allowed');
      if(accounts[e])return authErr('auth/email-already-in-use');
      accounts[e]={uid:'dev-'+(SRV()?Math.random().toString(36).slice(2,8)+'-':'')+(++uidN),p};
      return this.signInWithEmailAndPassword(e,p)
    },
    signOut(){this.currentUser=null;return Promise.resolve()},
    onAuthStateChanged(cb){if(isDef)authCbs.push(cb);setTimeout(()=>cb(null),0);return function(){}}
  }}
  const defAuth=mkAuth(true);
  const fs=function(){return mkFs({user:()=>defAuth.currentUser})};
  fs.FieldValue={serverTimestamp:tsNow};
  const auth=function(){return defAuth};
  const apps={};
  function mkApp(name){
    if(name==='[DEFAULT]')return {name,auth:()=>defAuth,firestore:fs};
    const a=mkAuth(false);
    return {name,auth:()=>a,firestore:()=>mkFs({user:()=>a.currentUser})}
  }
  window.firebase={
    initializeApp(cfg,name){name=name||'[DEFAULT]';if(!apps[name])apps[name]=mkApp(name);return apps[name]},
    app(name){name=name||'[DEFAULT]';
      if(!apps[name]){if(name!=='[DEFAULT]')throw new Error('no app '+name);apps[name]=mkApp(name)}
      return apps[name]},
    auth:auth,
    firestore:fs
  };
  window.__fbAccounts=accounts;
  window.__fbStore=store;
})();
