/* Автомат шинэчлэлт — апп нээлттэй байхад шинэ хувилбар гарах.

   Эхлэлд шинэ хувилбар байвал шууд сэргээдэг. Ажиллаж байхад зөвхөн
   мэдэгдэл гаргадаг байсан тул мэдэгдлийг хаавал утсанд удаан нээлттэй
   үлдсэн апп хоног, долоо хоногоор ХУУЧИН кодоор ажиллана. v222 нь
   v223-ын км-ийн баримтыг мэддэггүй тул ПД-ийн утаснаас бүгдийг нь устгах
   эрсдэлтэй байсан. v224: 15+ минут ар талд байгаад буцахад шинэ хувилбар
   гарсан бол АЮУЛГҮЙ үед (илгээгдээгүй ажил алга, цонх нээлттэй биш,
   бүртгэлийн дэлгэц биш) шууд сэргээнэ; бусад үед мэдэгдэл дахин гарна. */
const B=require('./base');
const R=[];const ok=(n,c,d)=>{R.push(!!c);console.log((c?'  ✓ ':'  ✗ ')+n+(d!==undefined?'  — '+d:''))};
const NEW='2099.01.01-999';

async function setup(br){
  const {page,errs}=await B.newPage(br,B.DEVICES[1]);
  await B.login(page,'ПД-6');
  const reloads=[];
  page.on('request',r=>{if(/index\.html\?v=/.test(r.url()))reloads.push(r.url())});
  // Шинэ хувилбар гарлаа
  await page.route('**/version.txt*',r=>r.fulfill({status:200,contentType:'text/plain',body:NEW}));
  await page.evaluate(()=>{
    const n=Date.now.bind(Date);window.__off=0;Date.now=()=>n()+window.__off;
    window.__hid=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hid});
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__hid?'hidden':'visible'});
  });
  const away=ms=>page.evaluate(ms=>{
    __hid=true;document.dispatchEvent(new Event('visibilitychange'));
    __off+=ms;
    __hid=false;document.dispatchEvent(new Event('visibilitychange'))},ms);
  const banner=()=>page.evaluate(()=>!!document.getElementById('updBanner'));
  return {page,errs,reloads,away,banner};
}

(async()=>{
const br=await B.launch();

// ── 1. 16 минут ар талд, аюулгүй (Нүүр, илгээгдээгүй ажил алга) → сэргээнэ ──
{const t=await setup(br);
  await t.page.evaluate(()=>localStorage.removeItem(_dirtyKey()));
  await t.away(16*60000);await t.page.waitForTimeout(1500);
  ok('Удаан ар талд байгаад буцахад шинэ хувилбар руу өөрөө сэргээнэ',
    t.reloads.some(u=>u.includes('v='+encodeURIComponent(NEW))),JSON.stringify(t.reloads));
  await t.page.close()}

// ── 2. Илгээгдээгүй ажилтай → сэргээхгүй, мэдэгдэл гарна ──
{const t=await setup(br);
  await t.page.evaluate(()=>localStorage.setItem(_dirtyKey(),String(Date.now())));
  // ар тал руу ороход flushSave оролдоно — хуурамч Firebase-д амжилттай болох
  // тул буцаж ирэх мөчид тэмдгийг дахин тавина
  await t.page.evaluate(()=>{window.flushSave=()=>false});
  await t.away(16*60000);await t.page.waitForTimeout(1200);
  ok('Илгээгдээгүй ажилтай үед өөрөө сэргээхгүй',t.reloads.length===0,JSON.stringify(t.reloads));
  ok('Оронд нь мэдэгдэл гарна',await t.banner());
  await t.page.close()}

// ── 3. Богино хугацаа (2 мин) → сэргээхгүй, мэдэгдэл ──
{const t=await setup(br);
  await t.page.evaluate(()=>localStorage.removeItem(_dirtyKey()));
  await t.away(2*60000);await t.page.waitForTimeout(1200);
  ok('Богино хугацаанд ар талд байсан бол өөрөө сэргээхгүй',t.reloads.length===0,JSON.stringify(t.reloads));
  ok('Мэдэгдэл гарна',await t.banner());
  // Мэдэгдлийг хаагаад удаан ар талд байвал (аюулгүй) — сэргээнэ
  await t.page.evaluate(()=>{const b=document.getElementById('updLaterBtn');if(b)b.click()});
  await t.away(20*60000);await t.page.waitForTimeout(1500);
  ok('Мэдэгдлийг хаасан ч дараа нь удаан ар талд байвал сэргээнэ',t.reloads.length>0,JSON.stringify(t.reloads));
  await t.page.close()}

// ── 4. Цонх нээлттэй → сэргээхгүй, хаасан мэдэгдэл дахин гарна ──
{const t=await setup(br);
  await t.page.evaluate(()=>{localStorage.removeItem(_dirtyKey());openModal('logoutModal')});
  await t.away(16*60000);await t.page.waitForTimeout(1200);
  ok('Цонх нээлттэй үед өөрөө сэргээхгүй',t.reloads.length===0,JSON.stringify(t.reloads));
  ok('Мэдэгдэл гарна',await t.banner());
  await t.page.close()}

// ── 5. Бүртгэлийн дэлгэц дээр → сэргээхгүй ──
{const t=await setup(br);
  const v=await t.page.evaluate(()=>{localStorage.removeItem(_dirtyKey());
    document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));
    document.getElementById('recordView').classList.add('active');
    return document.querySelector('.view.active').id});
  await t.away(16*60000);await t.page.waitForTimeout(1200);
  ok('Бүртгэлийн дэлгэц дээр өөрөө сэргээхгүй',v==='recordView'&&t.reloads.length===0,v+' '+JSON.stringify(t.reloads));
  const bad=t.errs.filter(e=>!/ERR_REQUEST_RANGE|favicon|gstatic/.test(e));
  ok('JS алдаагүй',!bad.length,bad.join(' | '));
  await t.page.close()}

console.log(`SUMMARY ${R.filter(Boolean).length}/${R.length}`);
await br.close();process.exit(R.every(Boolean)?0:1)
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
