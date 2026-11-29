// Firebase-ийн хуурамч хувилбар — хуудасны скриптүүдээс өмнө суулгана.
// Дэд бүлэг (sections/<код>/parts/*) болон batch-ийг дэмжинэ — апп
// паспорт бүрийг тусдаа баримтад хадгалдаг болсон тул шаардлагатай.
(function(){
  const store = {};           // зам -> өгөгдөл
  const listeners = {};       // зам эсвэл бүлгийн зам -> дуудагчид
  function tsNow(){const d=Date.now();return {toMillis:()=>d,toDate:()=>new Date(d)}}
  function clone(v){return JSON.parse(JSON.stringify(v))}

  function colSnap(path){
    const pre=path+'/';
    const ids=Object.keys(store).filter(k=>k.indexOf(pre)===0
      && k.slice(pre.length).indexOf('/')<0);
    const docs=ids.map(k=>({id:k.slice(pre.length),data:()=>store[k]}));
    return {empty:docs.length===0,size:docs.length,docs:docs,
      metadata:{hasPendingWrites:false},
      forEach(f){docs.forEach(f)}};
  }
  function fireCol(path){
    (listeners['col:'+path]||[]).forEach(f=>{try{f(colSnap(path))}catch(e){}});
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
      get(){const d=deny('get',path,null,ctx);if(d)return d;return Promise.resolve({exists:!!store[path],id:path.split('/').pop(),
        data:()=>store[path],metadata:{hasPendingWrites:false}})},
      set(v,opt){
        const dn=deny(store[path]?'update':'create',path,v,ctx);if(dn)return dn;
        const cur=(opt&&opt.merge&&store[path])?store[path]:{};
        store[path]=Object.assign({},cur,clone(v));
        store[path].updatedAt=tsNow();
        if(v&&v.u!==undefined)store[path].u=tsNow();
        (listeners[path]||[]).forEach(f=>{try{f({exists:true,data:()=>store[path],
          metadata:{hasPendingWrites:false}})}catch(e){}});
        fireCol(path.split('/').slice(0,-1).join('/'));
        return Promise.resolve()},
      delete(){const dn=deny('delete',path,null,ctx);if(dn)return dn;delete store[path];
        fireCol(path.split('/').slice(0,-1).join('/'));return Promise.resolve()},
      onSnapshot(a,b){listeners[path]=listeners[path]||[];
        listeners[path].push(typeof a==='function'?a:b);return function(){}},
      collection(c){return colRef(path+'/'+c,ctx)}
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
      get(){const d=deny('list',path,null,ctx);if(d)return d;const s=colSnap(path);let docs=s.docs.slice();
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
      get(){const d=deny('list',path,null,ctx);if(d)return d;return Promise.resolve(colSnap(path))},
      onSnapshot(a,b){const k='col:'+path;listeners[k]=listeners[k]||[];
        listeners[k].push(typeof a==='function'?a:b);return function(){}}
    }
  }
  const mkFs=function(ctx){return {
    settings(){},
    enablePersistence(){return Promise.resolve()},
    collection(c){return colRef(c,ctx)},
    batch(){
      const ops=[];
      return {set(ref,v){ops.push(()=>ref.set(v));return this},
              delete(ref){ops.push(()=>ref.delete());return this},
              commit(){return Promise.all(ops.map(f=>f()))}}
    },
    // Жинхэнэ Firestore-ын адил атомик биш (нэг мөрөнд ажилладаг тул
    // шаардлагагүй) — зөвхөн get/set/delete API-ийг дэмжинэ, апп
    // _writeParts()-ын нэгтгэх логикоо шалгахад хангалттай.
    runTransaction(fn){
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
      accounts[e]={uid:'dev-'+(++uidN),p};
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
