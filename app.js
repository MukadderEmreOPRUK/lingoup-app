/* ============================================================
   LingoUp — Uygulama Mantığı
   ============================================================ */

var LEVEL_META = {
  A1: {name:"Başlangıç", color:"var(--s1)", units:COURSE_A1},
  A2: {name:"Temel",     color:"var(--s2)", units:COURSE_A2},
  B1: {name:"Orta-Alt",  color:"var(--s3)", units:COURSE_B1},
  B2: {name:"Orta-Üst",  color:"var(--s4)", units:COURSE_B2},
  C1: {name:"İleri",     color:"var(--s5)", units:COURSE_C1}
};
var LEVELS = ["A1","A2","B1","B2","C1"];
var LOGO_MARK = '<img src="icons/logo-mark.png" alt="LingoUp" class="logo-img">';
var NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5v8a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  learn: '<svg viewBox="0 0 24 24"><path d="M4 5a3 3 0 0 1 3-3h4v17H7a3 3 0 0 0-3 3V5Z"/><path d="M20 5a3 3 0 0 0-3-3h-4v17h4a3 3 0 0 1 3 3V5Z"/></svg>',
  practice: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" stroke-linejoin="round"/></svg>',
  progress: '<svg viewBox="0 0 24 24"><path d="M4 19V10"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M22 19V3"/></svg>',
  profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/></svg>'
};
var FREE_LEVELS = ["A1","A2","B1"];
var SPEAKING_FREE_LIMIT = 5; // Premium olmayan kullanıcılar için ücretsiz konuşma pratiği deneme hakkı
var GOALS = [
  {id:"travel", label:"Seyahat", icon:"✈️"},
  {id:"career", label:"İş / Kariyer", icon:"💼"},
  {id:"exam", label:"Sınav Hazırlığı", icon:"📝"},
  {id:"general", label:"Genel Gelişim", icon:"🌱"},
  {id:"live", label:"Yurt Dışında Yaşama", icon:"🌍"}
];
var TIMES = [
  {id:5, label:"5 dakika", note:"Rahat tempo"},
  {id:10, label:"10 dakika", note:"Dengeli tempo"},
  {id:15, label:"15 dakika", note:"Hızlı ilerleme"},
  {id:20, label:"20+ dakika", note:"Yoğun tempo"}
];

/* ---------------- STATE ---------------- */
var state = {
  onboarded:false,
  onbStep:0,
  onbLevel:"A1", onbGoal:"general", onbTime:10,
  screen:"onboarding",
  prevScreen:"home",
  practiceLevel:"A1",
  learnLevel:"A1",
  practiceModule:"vocab",
  unitStatus:{},      // "A1#0" -> locked|active|completed
  wordStatus:{},      // "A1#0#3" -> new|learning|known
  quizStats:{},        // "A1" -> {correct,total}
  sentenceStats:{},
  listeningStats:{},
  speakingStats:{},
  xp:0, streak:0, lastStudyDate:null,
  activityLog:{},       // "YYYY-MM-DD" -> xp
  premium:false, premiumPlan:null,
  speakingFreeUsed:0,
  soundOn:true,
  user:null, authTab:'signin', sideMenuOpen:false,
  vocabIndex:{}, vocabFilter:{},
  sentenceIndex:{},
  lesson:null,           // active lesson-flow object
  toast:null
};

function initState(){
  LEVELS.forEach(lv=>{
    const units = LEVEL_META[lv].units;
    units.forEach((u,ui)=>{
      state.unitStatus[lv+'#'+ui] = (ui===0) ? 'active' : 'locked';
      u.words.forEach((w,wi)=>{ state.wordStatus[lv+'#'+ui+'#'+wi] = 'new'; });
    });
    state.quizStats[lv] = {correct:0,total:0};
    state.sentenceStats[lv] = {correct:0,total:0};
    state.listeningStats[lv] = {correct:0,total:0};
    state.speakingStats[lv] = {correct:0,total:0};
    state.vocabIndex[lv] = 0;
    state.vocabFilter[lv] = 'all';
    state.sentenceIndex[lv] = 0;
  });
}
initState();

/* ---------------- UTIL ---------------- */
function todayStr(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function daysBetween(a,b){ return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000); }
function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function esc(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function touchStudy(xp){
  const today = todayStr();
  if(state.lastStudyDate !== today){
    if(state.lastStudyDate && daysBetween(state.lastStudyDate, today) === 1) state.streak += 1;
    else state.streak = 1;
    state.lastStudyDate = today;
  }
  state.xp += xp;
  state.activityLog[today] = (state.activityLog[today]||0) + xp;
}

function pickBestEnglishVoice(){
  try{
    const voices = window.speechSynthesis.getVoices() || [];
    if(!voices.length) return null;
    const byQuality = v => /Google|Natural|Enhanced|Neural|Premium|Online/i.test(v.name);
    return voices.find(v=>/^en[-_]US/i.test(v.lang) && byQuality(v))
        || voices.find(v=>/^en/i.test(v.lang) && byQuality(v))
        || voices.find(v=>/^en[-_]US/i.test(v.lang))
        || voices.find(v=>/^en/i.test(v.lang))
        || null;
  }catch(e){ return null; }
}

function speakBrowserTTS(text){
  try{
    if(!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.92; u.pitch = 1;
    const voice = pickBestEnglishVoice();
    if(voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  }catch(e){}
}

// Sesin hep ve hemen çalması için tarayıcının kendi (yerleşik) seslendirme
// motorunu doğrudan kullanıyoruz. Daha önce Google Translate'in gayriresmi
// seslendirme adresi denenip başarısız olunca tarayıcı sesine "geri düşülüyordu";
// ama bu geri düşüş çoğu zaman kullanıcı dokunuşunun hemen dışında, asenkron bir
// an içinde gerçekleştiği için iOS Safari sesi engelliyordu (tamamen sessiz
// kalıyordu). speechSynthesis.speak() çağrısını dokunma olayının içinde,
// senkron olarak yapmak bu sorunu ortadan kaldırır.
if('speechSynthesis' in window){
  // Ses listesini erkenden ısıt: bazı tarayıcılarda ilk çağrıda boş döner.
  try{ window.speechSynthesis.getVoices(); }catch(e){}
  if('onvoiceschanged' in window.speechSynthesis){
    try{ window.speechSynthesis.onvoiceschanged = ()=>{ try{ window.speechSynthesis.getVoices(); }catch(e){} }; }catch(e){}
  }
}
function speak(text){
  if(!state.soundOn || !text) return;
  speakBrowserTTS(text);
}

/* ---------------- KALICI DEPOLAMA (cihazda) ---------------- */
var STORAGE_KEY = 'lingoup_progress_v1';
var __memoryStore = {};
var safeStorage = {
  get(key){ try{ return window.localStorage.getItem(key); }catch(e){ return __memoryStore[key]!==undefined?__memoryStore[key]:null; } },
  set(key,val){ try{ window.localStorage.setItem(key,val); }catch(e){ __memoryStore[key]=val; } }
};

function buildSavePayload(){
  return {
    version:2, savedAt:new Date().toISOString(),
    onboarded: state.onboarded, onbLevel: state.onbLevel, onbGoal: state.onbGoal, onbTime: state.onbTime,
    unitStatus: state.unitStatus, wordStatus: state.wordStatus,
    quizStats: state.quizStats, sentenceStats: state.sentenceStats, listeningStats: state.listeningStats, speakingStats: state.speakingStats,
    xp: state.xp, streak: state.streak, lastStudyDate: state.lastStudyDate, activityLog: state.activityLog,
    premium: state.premium, premiumPlan: state.premiumPlan, speakingFreeUsed: state.speakingFreeUsed, soundOn: state.soundOn,
    learnLevel: state.learnLevel, practiceLevel: state.practiceLevel,
    theme: document.documentElement.getAttribute('data-theme') || 'light'
  };
}

function applySavedData(d){
  if(!d || typeof d!=='object') return;
  if(d.unitStatus) state.unitStatus = Object.assign({}, state.unitStatus, d.unitStatus);
  if(d.wordStatus) state.wordStatus = Object.assign({}, state.wordStatus, d.wordStatus);
  if(d.quizStats) state.quizStats = Object.assign({}, state.quizStats, d.quizStats);
  if(d.sentenceStats) state.sentenceStats = Object.assign({}, state.sentenceStats, d.sentenceStats);
  if(d.listeningStats) state.listeningStats = Object.assign({}, state.listeningStats, d.listeningStats);
  if(d.speakingStats) state.speakingStats = Object.assign({}, state.speakingStats, d.speakingStats);
  if(typeof d.xp==='number') state.xp = d.xp;
  if(typeof d.streak==='number') state.streak = d.streak;
  if(d.lastStudyDate) state.lastStudyDate = d.lastStudyDate;
  if(d.activityLog) state.activityLog = Object.assign({}, state.activityLog, d.activityLog);
  if(typeof d.premium==='boolean') state.premium = d.premium;
  if(d.premiumPlan) state.premiumPlan = d.premiumPlan;
  if(typeof d.speakingFreeUsed==='number') state.speakingFreeUsed = d.speakingFreeUsed;
  if(typeof d.soundOn==='boolean') state.soundOn = d.soundOn;
  if(typeof d.onboarded==='boolean') state.onboarded = d.onboarded;
  if(d.onbLevel) state.onbLevel = d.onbLevel;
  if(d.learnLevel) state.learnLevel = d.learnLevel;
  if(d.practiceLevel) state.practiceLevel = d.practiceLevel;
  if(d.theme==='dark' || d.theme==='light') document.documentElement.setAttribute('data-theme', d.theme);
}

function persistLocal(){
  try{ safeStorage.set(STORAGE_KEY, JSON.stringify(buildSavePayload())); }catch(e){}
}
function loadLocal(){
  const raw = safeStorage.get(STORAGE_KEY);
  if(!raw) return false;
  try{ applySavedData(JSON.parse(raw)); return true; }catch(e){ return false; }
}
function schedulePersist(){
  persistLocal();
  if(typeof scheduleCloudSave === 'function') scheduleCloudSave();
}

function showToast(msg){
  state.toast = msg;
  render();
  setTimeout(()=>{ if(state.toast===msg){ state.toast=null; render(); } }, 2200);
}

function isLevelLocked(lv){ return !FREE_LEVELS.includes(lv) && !state.premium; }
// Premium'a kilitli bir seviyede sadece ilk ünite ücretsiz denenebilir; diğer üniteler
// tamamlanmış olsa bile Premium alınmadan açılmaz (deneme-sonra-premium mantığı).
function trialUnits(lv){ return isLevelLocked(lv) ? LEVEL_META[lv].units.slice(0,1) : LEVEL_META[lv].units; }
// Kullanıcı Premium'a geçtiğinde, daha önce tamamlanmış ama bir sonraki ünitesi
// seviye kilidi yüzünden 'locked' kalmış üniteleri açar.
function unlockEligibleUnits(){
  LEVELS.forEach(lv=>{
    LEVEL_META[lv].units.forEach((u,ui)=>{
      if(ui===0) return;
      const prevKey = lv+'#'+(ui-1), key = lv+'#'+ui;
      if(state.unitStatus[prevKey]==='completed' && state.unitStatus[key]==='locked') state.unitStatus[key]='active';
    });
  });
}
// Konuşma pratiği: Premium olmayan kullanıcılar için sınırlı ücretsiz deneme hakkı.
function speakingLocked(){ return !state.premium && state.speakingFreeUsed >= SPEAKING_FREE_LIMIT; }
function speakingRemaining(){ return Math.max(0, SPEAKING_FREE_LIMIT - state.speakingFreeUsed); }

/* ---------------- UNIT / PROGRESS HELPERS ---------------- */
function unitWordCount(lv,ui){ return LEVEL_META[lv].units[ui].words.length; }
function unitKnownCount(lv,ui){
  let c=0; const n=unitWordCount(lv,ui);
  for(let i=0;i<n;i++){ if(state.wordStatus[lv+'#'+ui+'#'+i]==='known') c++; }
  return c;
}
function levelTotalWords(lv){ return LEVEL_META[lv].units.reduce((s,u)=>s+u.words.length,0); }
function levelKnownWords(lv){ let s=0; LEVEL_META[lv].units.forEach((u,ui)=>s+=unitKnownCount(lv,ui)); return s; }
function levelUnitsCompleted(lv){ return LEVEL_META[lv].units.filter((u,ui)=>state.unitStatus[lv+'#'+ui]==='completed').length; }
function totalWordsAll(){ return LEVELS.reduce((s,lv)=>s+levelTotalWords(lv),0); }
function totalKnownAll(){ return LEVELS.reduce((s,lv)=>s+levelKnownWords(lv),0); }
function overallAccuracy(kind){
  let c=0,t=0; LEVELS.forEach(lv=>{ c+=state[kind][lv].correct; t+=state[kind][lv].total; });
  return t? Math.round(c/t*100) : null;
}
function flatWords(lv){
  const out=[];
  LEVEL_META[lv].units.forEach((u,ui)=>{
    if(trialUnits(lv).indexOf(u)===-1) return;
    u.words.forEach((w,wi)=>out.push({unit:ui,idx:wi,en:w[0],tr:w[1],ex:w[2],exTr:w[3]}));
  });
  return out;
}
function nextLessonTarget(){
  for(const lv of LEVELS){
    if(isLevelLocked(lv)) continue;
    const units = LEVEL_META[lv].units;
    for(let ui=0; ui<units.length; ui++){
      const st = state.unitStatus[lv+'#'+ui];
      if(st==='active') return {level:lv, unitIdx:ui};
    }
  }
  return {level:"A1", unitIdx:0};
}
function greetingWord(){
  const h = new Date().getHours();
  if(h<6) return "İyi geceler,";
  if(h<12) return "Günaydın,";
  if(h<18) return "İyi günler,";
  return "İyi akşamlar,";
}

function weeklyActivityData(){
  const days = [];
  for(let i=6;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i);
    const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    days.push({key, xp: state.activityLog[key]||0, label:['Pz','Pt','Sa','Ça','Pe','Cu','Ct'][d.getDay()]});
  }
  return days;
}

function weeklyChartHTML(){
  const days = weeklyActivityData();
  const maxXp = Math.max(10, ...days.map(d=>d.xp));
  const bars = days.map(d=>`<div class="bar" style="height:${Math.max(6,Math.round(d.xp/maxXp*100))}%" title="${d.xp} XP"></div>`).join('');
  const labels = days.map(d=>`<span>${d.label}</span>`).join('');
  return `<div class="chart">${bars}</div><div class="chart-labels">${labels}</div>`;
}

function estimatedHoursLearned(){
  // Doğrudan geçen süreyi ölçmüyoruz; XP'den kabaca bir tahmin çıkarıyoruz (~1 dk / 4 XP).
  const minutes = Math.round(state.xp / 4);
  const h = Math.floor(minutes/60), m = minutes%60;
  return h+'sa ' + String(m).padStart(2,'0')+'dk';
}

function lessonsCompletedAll(){ return LEVELS.reduce((s,lv)=>s+levelUnitsCompleted(lv),0); }

/* ---------------- NAV / ROOT RENDER ---------------- */
function go(screen){ state.screen = screen; render(); window.scrollTo?.(0,0); const sc=document.getElementById('screenContent'); if(sc) sc.scrollTop=0; }

function render(){
  const root = document.getElementById('screenContent');
  const nav = document.getElementById('bottomNav');
  let html = '';
  switch(state.screen){
    case 'onboarding': html = renderOnboarding(); break;
    case 'auth': html = renderAuth(); break;
    case 'home': html = renderHome(); break;
    case 'learn': html = renderLearn(); break;
    case 'lesson': html = renderLesson(); break;
    case 'practice': html = renderPractice(); break;
    case 'progress': html = renderProgressScreen(); break;
    case 'profile': html = renderProfile(); break;
    case 'paywall': html = renderPaywall(); break;
    default: html = renderHome();
  }
  const showNav = !['onboarding','auth','lesson','paywall'].includes(state.screen);
  root.innerHTML = `<section class="page rel ${showNav?'':'no-nav-pad'}">${html}</section>`;
  const toastHost = document.getElementById('toastHost');
  if(toastHost) toastHost.innerHTML = state.toast ? `<div class="toast">${esc(state.toast)}</div>` : '';
  const sideHost = document.getElementById('sideMenuHost');
  if(sideHost) sideHost.innerHTML = state.sideMenuOpen ? renderSideMenu() : '';
  if(typeof bindSideMenuEvents==='function') bindSideMenuEvents();
  nav.style.display = showNav ? 'grid' : 'none';
  if(showNav){
    const items = [
      {id:'home', label:'Home', icon:NAV_ICONS.home},
      {id:'learn', label:'Learn', icon:NAV_ICONS.learn},
      {id:'practice', label:'Practice', icon:NAV_ICONS.practice},
      {id:'profile', label:'Profile', icon:NAV_ICONS.profile}
    ];
    nav.innerHTML = items.map(it=>`<button data-nav="${it.id}" class="nav-item ${state.screen===it.id?'active':''}"><span class="nav-icon">${it.icon}</span><span>${it.label}</span></button>`).join('');
    nav.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>go(b.dataset.nav)));
  }
  bindScreenEvents();
  schedulePersist();
}

/* ================= SIDE MENU ================= */
function renderSideMenu(){
  const initials = state.user ? (state.user.name||state.user.email||'?').trim().charAt(0).toUpperCase() : 'S';
  const links = [
    {id:'home', icon:'🏠', label:'Ana Sayfa'},
    {id:'learn', icon:'📖', label:'Dersler'},
    {id:'practice', icon:'⚡', label:'Pratik'},
    {id:'progress', icon:'📊', label:'İlerleme'},
    {id:'profile', icon:'👤', label:'Profil'}
  ];
  const linksHTML = links.map(l=>`<button class="side-link ${state.screen===l.id?'active':''}" data-sidenav="${l.id}"><span>${l.icon}</span><b>${l.label}</b></button>`).join('');
  return `<div class="side-menu-backdrop" id="sideBackdrop">
    <div class="side-menu" id="sideMenuPanel">
      <div class="side-profile">
        <div class="avatar" style="width:48px;height:48px;font-size:17px">${initials}</div>
        <div><strong>${state.user? esc(state.user.name) : 'Misafir'}</strong>
        <div class="muted small">${state.user? esc(state.user.email) : 'Giriş yapılmadı'}</div>
        <div class="chip">${state.premium?'⭐ Premium':'Ücretsiz Üye'}</div></div>
      </div>
      <div class="side-links">${linksHTML}</div>
      <div class="side-divider"></div>
      <div class="side-links">
        <button class="side-link" id="sideSettings"><span>⚙️</span><b>Ayarlar</b></button>
        <button class="side-link" id="sideNotifs"><span>🔔</span><b>Bildirimler</b><i class="notif-dot"></i></button>
        <button class="side-link" id="sideHelp"><span>❓</span><b>Yardım</b></button>
      </div>
      <div class="side-divider"></div>
      ${state.user
        ? `<button class="side-logout" id="sideLogout"><span>↪</span>Çıkış Yap</button>`
        : `<button class="side-logout" id="sideLoginBtn" style="color:var(--green)"><span>🔑</span>Giriş Yap / Kayıt Ol</button>`}
    </div>
  </div>`;
}

/* ================= AUTH ================= */
function renderAuth(){
  if(!FIREBASE_READY){
    return `<div class="topbar"><button class="icon-btn" id="authClose">✕</button><span class="chip">Hesap</span></div>
    <div class="onboard" style="padding-top:30px">
      <div class="onboard-art">🔧</div>
      <h1>Hesap sistemi<br>henüz kurulmadı</h1>
      <p class="muted small">Google / e-posta ile gerçek giriş ve bulut senkronizasyonu için geliştiricinin kendi ücretsiz Firebase hesabını bağlaması gerekiyor. Ayrıntılar için <b>FIREBASE_KURULUM.md</b> dosyasına bak.</p>
      <p class="muted small" style="margin-top:8px">Bu sırada ilerlemen bu cihazda otomatik olarak kaydedilmeye devam ediyor.</p>
      <button class="btn btn-primary" id="authGuestOk" style="margin-top:20px">Anladım, devam et</button>
    </div>`;
  }
  const tab = state.authTab;
  return `<div class="topbar"><button class="icon-btn" id="authClose">✕</button><span class="chip">Hesap</span></div>
  <div class="onboard-art" style="height:88px;margin-bottom:14px"><div class="mini-logo" style="width:56px;height:56px;border-radius:16px">${LOGO_MARK}</div></div>
  <h1 style="text-align:center">LingoUp'a<br>Hoş Geldin</h1>
  <p class="muted small" style="text-align:center">İlerlemeni kaydetmek ve cihazlar arasında senkronize etmek için giriş yap.</p>
  <div class="auth-tabs">
    <button class="auth-tab ${tab==='signin'?'active':''}" data-atab="signin">Giriş Yap</button>
    <button class="auth-tab ${tab==='signup'?'active':''}" data-atab="signup">Kayıt Ol</button>
  </div>
  <button class="btn google-btn" id="googleSignIn">🔵 Google ile devam et</button>
  <div class="divider-or">veya e-posta ile</div>
  <div class="field"><label>E-posta</label><input type="email" id="authEmail" placeholder="ornek@mail.com"></div>
  <div class="field"><label>Şifre</label><input type="password" id="authPass" placeholder="En az 6 karakter"></div>
  ${tab==='signin'
    ? `<button class="btn btn-primary" id="authSubmit" style="margin-top:6px">Giriş Yap</button>
       <button class="link-btn" id="authForgot">Şifreni mi unuttun?</button>`
    : `<button class="btn btn-primary" id="authSubmit" style="margin-top:6px">Hesap Oluştur</button>`}
  <button class="link-btn" id="authSkip">Misafir olarak devam et</button>
  <p class="muted small" style="text-align:center;margin-top:6px">Apple ile giriş, iOS uygulama mağazası sürümünde eklenecektir.</p>`;
}

/* ================= ONBOARDING ================= */
function renderOnboarding(){
  const step = state.onbStep;
  if(step===0){
    return `<div class="onboard">
      <div class="onboard-art">🚀</div>
      <h1>LingoUp'a<br>Hoş Geldin</h1>
      <p class="muted small">Başlangıçtan ileri seviyeye, kişiselleştirilmiş bir İngilizce kursu ile öğren.</p>
      <button class="btn btn-primary" id="obStart" style="margin-top:20px">Başla</button>
      <button class="btn btn-light" id="obSkip" style="margin-top:10px">Atla</button>
    </div>`;
  }
  if(step===1){
    return `<div class="topbar"><span class="chip">1 / 3</span></div>
    <h2>İngilizce seviyen nedir?</h2>
    <p class="muted small">Sana en uygun noktadan başlayalım.</p>
    ${LEVELS.map(lv=>`<button class="option ${state.onbLevel===lv?'selected':''}" data-obl="${lv}"><b>${lv} — ${LEVEL_META[lv].name}</b><span>${state.onbLevel===lv?'✓':''}</span></button>`).join('')}
    <div class="dots">${[0,1,2,3].map(i=>`<span class="dot ${i===0?'active':''}"></span>`).join('')}</div>
    <button class="btn btn-primary" id="obNext1">Devam Et</button>`;
  }
  if(step===2){
    return `<div class="topbar"><button class="icon-btn" id="obBack">←</button><span class="chip">2 / 3</span></div>
    <h2>Hedefin nedir?</h2>
    <p class="muted small">İçeriği hedefine göre önereceğiz.</p>
    ${GOALS.map(g=>`<button class="option ${state.onbGoal===g.id?'selected':''}" data-obg="${g.id}"><b>${g.icon} ${g.label}</b><span>${state.onbGoal===g.id?'✓':''}</span></button>`).join('')}
    <div class="dots">${[0,1,2,3].map(i=>`<span class="dot ${i===1?'active':''}"></span>`).join('')}</div>
    <button class="btn btn-primary" id="obNext2">Devam Et</button>`;
  }
  if(step===3){
    return `<div class="topbar"><button class="icon-btn" id="obBack">←</button><span class="chip">3 / 3</span></div>
    <h2>Günde ne kadar zaman ayırabilirsin?</h2>
    <p class="muted small">Günlük hedefini birlikte belirleyelim.</p>
    ${TIMES.map(t=>`<button class="option ${state.onbTime===t.id?'selected':''}" data-obt="${t.id}"><b>${t.label}</b><span class="muted">${t.note}</span></button>`).join('')}
    <div class="dots">${[0,1,2,3].map(i=>`<span class="dot ${i===2?'active':''}"></span>`).join('')}</div>
    <button class="btn btn-primary" id="obNext3">Planımı Oluştur</button>`;
  }
  // step 4: plan summary
  const targetIdx = Math.min(LEVELS.indexOf(state.onbLevel)+1, LEVELS.length-1);
  const target = LEVELS[targetIdx];
  const weekly = state.onbTime>=15 ? 7 : (state.onbTime>=10 ? 5 : 3);
  return `
  <div class="topbar"><span class="chip">Planın hazır</span></div>
  <div class="card plan-card">
    <h1>Kişisel İngilizce planın hazır! ✨</h1>
    <p class="muted small">Seviyene, hedefine ve zamanına göre hazırlandı.</p>
    <div class="grid2" style="margin-top:16px">
      <div class="stat"><span>Mevcut seviye</span><b>${state.onbLevel}</b></div>
      <div class="stat"><span>Hedef seviye</span><b>${target}</b></div>
      <div class="stat"><span>Günlük hedef</span><b>${state.onbTime} dk</b></div>
      <div class="stat"><span>Haftalık hedef</span><b>${weekly} ders</b></div>
    </div>
    <button class="btn btn-primary" id="obFinish" style="margin-top:16px">İlk dersime başla</button>
  </div>`;
}

/* ================= HOME ================= */
function renderHome(){
  const target = nextLessonTarget();
  const unit = LEVEL_META[target.level].units[target.unitIdx];
  const dailyGoalXp = state.onbTime*4;
  const today = todayStr();
  const todayXp = state.activityLog[today] || 0;
  const pct = Math.min(100, Math.round(todayXp/Math.max(1,dailyGoalXp)*100));
  const initials = state.user ? (state.user.name||state.user.email||'?').trim().charAt(0).toUpperCase() : 'S';
  const quick = [
    {id:'learn', label:'Dersler', icon:'📖', cls:'green'},
    {id:'practice', label:'Pratik', icon:'⚡', cls:'yellow'},
    {id:'listening', label:'Dinleme', icon:'🎧', cls:'blue'},
    {id:'speaking', label:'Konuşma', icon:'🎤', cls:'purple', locked: speakingLocked()},
    {id:'vocab', label:'Kelimeler', icon:'📚', cls:'pink'},
    {id:'grammar', label:'Gramer', icon:'▤', cls:'cyan'}
  ];
  const quickHTML = quick.map(q=>`<button class="quick-action" data-qp="${q.id}"><span class="quick-icon ${q.cls} ${q.locked?'locked':''}">${q.locked?'🔒':q.icon}</span>${q.label}</button>`).join('');
  const name = state.user ? esc(state.user.name) : 'Sen';
  return `
  <div class="app-topbar">
    <div class="top-logo"><span>Lingoup</span></div>
    <div class="mini-avatar" id="openSideMenu2">${initials}</div>
  </div>
  <div class="home-greeting section">
    <h1 style="margin-bottom:2px">${greetingWord()}<br>${name} 👋</h1>
    <p class="muted small">Serini korumaya devam et!</p>
  </div>
  <div class="card continue-card section">
    <div class="row" style="align-items:flex-start">
      <div>
        <div class="muted small">Devam Eden Ders</div>
        <div class="muted small" style="margin-top:6px">Ünite ${target.unitIdx+1}</div>
        <h2 style="margin-top:2px">${unit.icon} ${unit.title}</h2>
      </div>
      <div class="ring" style="--pct:${pct}%"><b>${pct}%</b></div>
    </div>
    <button class="btn btn-primary" id="continueLearning" style="margin-top:14px">Devam Et</button>
  </div>
  <div class="grid2 section">
    <div class="stat-card">
      <div class="muted small">Günlük Hedef</div>
      <b style="font-size:17px;display:block;margin:4px 0">${todayXp} / ${dailyGoalXp} dk</b>
      <div class="progress" style="height:6px"><span style="width:${pct}%"></span></div>
    </div>
    <div class="stat-card">
      <div class="muted small">Seri</div>
      <b style="font-size:17px;display:block;margin:4px 0">🔥 ${state.streak} gün</b>
      <div class="muted small">Seriyi bozma!</div>
    </div>
  </div>
  <div class="card section"><h2>Bu Hafta</h2>${weeklyChartHTML()}</div>
  <div class="section"><div class="row"><h2>Hızlı erişim</h2><span class="chip" id="seeAllPractice" style="cursor:pointer">Tümünü gör</span></div>
  <div class="quick-actions">${quickHTML}</div></div>
  <div class="section"><h2>Hızlı işlemler</h2>
  <div class="action-buttons">
    <button class="action-button primary" id="startTodayLesson2"><span>▶</span>Derse Başla</button>
    <button class="action-button secondary" data-qp="practice"><span>⚡</span>Hızlı Pratik</button>
    <button class="action-button secondary" id="goProgressBtn"><span>📊</span>İlerlemeyi Gör</button>
    ${state.premium? '' : `<button class="action-button premium" id="goPaywallBtn"><span>⭐</span>Premium'a Geç</button>`}
  </div></div>`;
}

/* ================= LEARN ================= */
function levelScrollerHTML(activeGetter, dataAttr){
  return `<div class="level-scroller">${LEVELS.map(lv=>{
    const locked = isLevelLocked(lv);
    const active = activeGetter()===lv;
    return `<button class="level-pill ${active?'active':''} ${locked?'locked':''}" style="--lc:${LEVEL_META[lv].color}" data-${dataAttr}="${lv}">
      <span class="dot2"></span>${lv}${locked?'<span class="lock-badge">🔒</span>':''}
    </button>`;
  }).join('')}</div>`;
}

function renderLearn(){
  const lv = state.learnLevel;
  const units = LEVEL_META[lv].units;
  const completed = levelUnitsCompleted(lv);
  const pct = Math.round(completed/units.length*100);
  const locked = isLevelLocked(lv);
  const list = units.map((u,ui)=>{
    const st = state.unitStatus[lv+'#'+ui];
    const known = unitKnownCount(lv,ui);
    const premiumGated = locked && st==='locked';
    const cls = st==='locked' ? 'locked' : (st==='active' ? 'active' : '');
    const iconContent = st==='completed' ? '✓' : (ui+1);
    const rightMark = st==='completed' ? '✓' : (st==='active' ? '›' : '🔒');
    const iconBg = st==='locked' ? 'var(--muted)' : 'var(--primary)';
    const lockAttr = st==='locked' ? (premiumGated ? 'data-premiumlock="1"' : 'data-locked="1"') : '';
    return `<button class="list-row lesson-item ${cls}" data-unit="${ui}" ${lockAttr}>
      <div class="list-icon" style="background:${iconBg}">${iconContent}</div>
      <div style="flex:1"><b>${u.icon} ${u.title}</b><div class="muted small">${u.words.length} kelime • ${known}/${u.words.length} öğrenildi</div></div>
      <span class="list-chevron">${rightMark}</span>
    </button>`;
  }).join('');
  const trialBanner = locked ? `<div class="card section" style="background:var(--primary-light);border-color:transparent;display:flex;align-items:center;gap:12px">
      <div style="font-size:24px">🔓</div>
      <div style="flex:1"><b>${lv} seviyesini ücretsiz dene</b><div class="muted small">İlk üniteyi tamamen ücretsiz kullanabilirsin. Devamı için Premium'a geç.</div></div>
    </div>` : '';
  return `
  <div class="topbar"><h1 style="margin:0;font-size:22px">Öğren</h1><span class="chip">${lv}</span></div>
  ${levelScrollerHTML(()=>state.learnLevel,'learnlv')}
  ${trialBanner}
  <div class="card level-card"><div class="level-badge">${lv}</div>
  <div style="flex:1"><div class="muted small">Seviyen</div><h2 style="margin:2px 0 6px">${LEVEL_META[lv].name}</h2>
  <div class="progress" style="height:6px"><span style="width:${pct}%"></span></div></div>
  <b style="font-size:15px">${pct}%</b></div>
  <div class="section"><h2>Öğrenme yolu</h2><div class="lesson-list">${list}</div></div>
  `;
}

/* ================= LESSON FLOW ================= */
function buildLesson(level, unitIdx){
  const unit = LEVEL_META[level].units[unitIdx];
  const words = unit.words.map((w,wi)=>({idx:wi,en:w[0],tr:w[1],ex:w[2],exTr:w[3]}));
  const quizPool = shuffle(words).slice(0, Math.min(5, words.length));
  const steps = ['vocab','quiz','sentence','grammar','listening','speaking','complete'];
  return {
    level, unitIdx, unit, words, steps, stepIdx:0,
    vocabPos:0, vocabFlipped:false,
    quizPool, quizPos:0, quizCorrect:0, quizOptions:null, quizAnswered:false, quizSelected:null,
    sentPos:0, sentPick:[], sentBank:[], sentChecked:false, sentCorrect:0,
    gramSeen:false,
    listenPool: shuffle(unit.sentences).slice(0,3), listenPos:0, listenOptions:null, listenAnswered:false, listenSelected:null, listenCorrect:0, listenPlayed:false,
    speakPool: shuffle(unit.sentences).slice(0,2), speakPos:0, speakResult:null, speakCorrect:0, listening:false,
    xpEarned:0
  };
}

function startLesson(level, unitIdx){
  state.lesson = buildLesson(level, unitIdx);
  go('lesson');
}

function lessonProgressPct(){
  const L = state.lesson; if(!L) return 0;
  return Math.round(L.stepIdx/(L.steps.length-1)*100);
}

function renderLesson(){
  const L = state.lesson;
  if(!L) return `<p>Ders bulunamadı.</p>`;
  // Tükenmiş adımları otomatik atla (sonsuz döngüye karşı sınır ile)
  for(let guard=0; guard<10; guard++){
    const s = L.steps[L.stepIdx];
    if(s==='quiz' && L.quizPos>=L.quizPool.length){ L.stepIdx++; continue; }
    if(s==='sentence' && L.sentPos>=L.unit.sentences.length){ L.stepIdx++; continue; }
    if(s==='listening' && L.listenPos>=L.listenPool.length){ L.stepIdx++; continue; }
    if(s==='speaking' && L.speakPos>=L.speakPool.length){ L.stepIdx++; continue; }
    break;
  }
  const step = L.steps[L.stepIdx];
  const dots = L.steps.map((s,i)=>`<i class="${i<=L.stepIdx?'done':''}"></i>`).join('');
  let body = '';
  if(step==='vocab') body = lessonVocabHTML(L);
  else if(step==='quiz') body = lessonQuizHTML(L);
  else if(step==='sentence') body = lessonSentenceHTML(L);
  else if(step==='grammar') body = lessonGrammarHTML(L);
  else if(step==='listening') body = lessonListeningHTML(L);
  else if(step==='speaking') body = lessonSpeakingHTML(L);
  else if(step==='complete') body = lessonCompleteHTML(L);
  return `<div class="topbar"><button class="icon-btn" id="lessonExit">✕</button><div class="step-dots">${dots}</div><span class="small muted">${L.stepIdx+1}/${L.steps.length}</span></div>${body}`;
}

function lessonVocabHTML(L){
  const w = L.words[L.vocabPos];
  return `<div class="vocab-topline"><span class="vocab-progress-pill">${L.unit.icon} ${L.unit.title} • ${L.vocabPos+1}/${L.words.length}</span></div>
  <div class="flip-card ${L.vocabFlipped?'flipped':''}" id="lvFlip">
    <div class="flip-inner">
      <div class="flip-face front"><div class="vocab-emoji">${L.unit.icon}</div><div class="word">${w.en}</div><button class="speak-mini" id="lvSpeak" style="margin-top:10px">🔊</button><div class="muted small" style="margin-top:10px">Çevirmek için dokun</div></div>
      <div class="flip-face back"><div class="word" style="font-size:20px;color:var(--green)">${w.tr}</div><div class="vocab-example-box" style="background:var(--bg);border-radius:14px;padding:12px 14px;margin-top:14px;text-align:left;width:100%"><p class="small" style="margin:0">"${w.ex}"</p><p class="muted small" style="margin:6px 0 0">${w.exTr}</p></div></div>
    </div>
  </div>
  <div class="center-col" style="margin-top:16px">
    <button class="btn btn-primary" id="lvNext">${L.vocabPos===L.words.length-1?'Devam Et →':'Sonraki Kelime →'}</button>
  </div>`;
}

function lessonQuizHTML(L){
  if(!L.quizOptions){
    const w = L.quizPool[L.quizPos];
    const others = shuffle(L.words.filter(x=>x.idx!==w.idx)).slice(0,3).map(x=>x.tr);
    L.quizOptions = shuffle([w.tr, ...others]);
    L.quizAnswered = false; L.quizSelected=null;
  }
  const w = L.quizPool[L.quizPos];
  const opts = L.quizOptions.map(o=>{
    let cls=''; if(L.quizAnswered){ if(o===w.tr) cls='correct'; else if(o===L.quizSelected) cls='wrong'; }
    return `<button class="answer ${cls}" data-qopt="${esc(o)}" ${L.quizAnswered?'disabled':''}><span class="letter">${cls==='correct'?'✓':(cls==='wrong'?'×':'')}</span><span style="flex:1">${o}</span></button>`;
  }).join('');
  return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Soru ${L.quizPos+1}/${L.quizPool.length}</div>
  <h2 style="margin-top:10px">"${w.en}" ne demek?</h2>
  ${opts}
  ${L.quizAnswered? `<button class="btn btn-dark" id="lqNext" style="margin-top:14px">Devam Et →</button>`:''}`;
}

function lessonSentenceHTML(L){
  if(!L.sentBank.length || L.sentBank.__pos!==L.sentPos){
    const sent = L.unit.sentences[L.sentPos];
    L.sentBank = shuffle(sent[0].map((w,i)=>({word:w,used:false})));
    L.sentBank.__pos = L.sentPos;
    L.sentPick = []; L.sentChecked = false;
  }
  const sent = L.unit.sentences[L.sentPos];
  const answer = L.sentPick.map(i=>`<span class="token" data-remove="${i}">${L.sentBank[i].word}</span>`).join('');
  const bank = L.sentBank.map((t,i)=>`<span class="token ${t.used?'placed':''}" data-pick="${i}">${t.word}</span>`).join('');
  let boxCls='', fb='';
  if(L.sentChecked){
    const built = L.sentPick.map(i=>L.sentBank[i].word).join(' ');
    const correct = sent[0].join(' ');
    if(built===correct){ boxCls='correct'; fb=`<div class="feedback-box ok">✅ Doğru! +5 XP</div>`; }
    else{ boxCls='wrong'; fb=`<div class="feedback-box bad">❌ Doğru cümle: "${correct}"</div>`; }
  }
  return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Cümle ${L.sentPos+1}/${L.unit.sentences.length}</div>
  <h2>Kelimeleri sırala</h2>
  <div class="card small" style="margin-bottom:12px;background:var(--bg)">🇹🇷 ${sent[1]}</div>
  <div class="answerbox ${boxCls}" id="lsAnswerBox">${answer}</div>
  <div class="tokenrow" id="lsBank">${bank}</div>
  ${fb}
  <div class="row" style="margin-top:14px">
    <button class="btn btn-light" id="lsReset" style="width:auto;flex:1">↺ Sıfırla</button>
    ${L.sentChecked? `<button class="btn btn-dark" id="lsNext" style="width:auto;flex:1">Devam →</button>` : `<button class="btn btn-primary" id="lsCheck" style="width:auto;flex:1" ${L.sentPick.length===0?'disabled':''}>Kontrol Et</button>`}
  </div>`;
}

function lessonGrammarHTML(L){
  const g = L.unit.grammar;
  return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Gramer Notu</div>
  <div class="card">
    <div class="chip" style="margin-bottom:10px">📘 Gramer</div>
    <h2>${g.title}</h2>
    <p class="small">${g.explain}</p>
    <div class="card" style="background:var(--bg);margin-top:10px">
      <b>${g.example}</b> <button class="speak-mini" id="lgSpeak">🔊</button>
      <p class="muted small" style="margin-top:6px">${g.exampleTr}</p>
    </div>
  </div>
  <button class="btn btn-primary" id="lgNext" style="margin-top:14px">Anladım, devam et</button>`;
}

function lessonListeningHTML(L){
  const sent = L.listenPool[L.listenPos];
  if(!L.listenOptions){
    const levelPool = [];
    LEVEL_META[L.level].units.forEach(u=>u.sentences.forEach(s=>{ if(s[1]!==sent[1]) levelPool.push(s[1]); }));
    const distractors = shuffle([...new Set(levelPool)]).slice(0,3);
    L.listenOptions = shuffle([sent[1], ...distractors]);
    L.listenAnswered=false; L.listenSelected=null; L.listenPlayed=false;
  }
  const opts = L.listenOptions.map(o=>{
    let cls=''; if(L.listenAnswered){ if(o===sent[1]) cls='correct'; else if(o===L.listenSelected) cls='wrong'; }
    return `<button class="answer ${cls}" data-lopt="${esc(o)}" ${L.listenAnswered?'disabled':''}><span class="letter">${cls==='correct'?'✓':(cls==='wrong'?'×':'')}</span><span style="flex:1">${o}</span></button>`;
  }).join('');
  return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Dinleme ${L.listenPos+1}/${L.listenPool.length}</div>
  <h2>Dinle ve doğru Türkçe anlamı seç</h2>
  <div class="mic-wrap"><button class="mic" id="lnPlay">🔊</button></div>
  <p class="muted small" style="text-align:center;margin-top:-6px">Cümleyi dinlemek için dokun</p>
  ${opts}
  ${L.listenAnswered? `<button class="btn btn-dark" id="lnNext" style="margin-top:14px">Devam Et →</button>`:''}`;
}

function lessonSpeakingHTML(L){
  if(speakingLocked()){
    return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Konuşma</div>
    <div class="card rel" style="min-height:170px">
      <div class="lock-overlay" style="position:static;background:none;color:var(--text)">
        <div style="font-size:34px">🎤</div>
        <b>Ücretsiz konuşma pratiği hakkını kullandın</b>
        <p class="muted small">Sınırsız AI konuşma pratiği için Premium'a geç.</p>
        <button class="btn btn-warning" id="lpUnlockBtn" style="margin-top:6px">Premium'a Geç</button>
      </div>
    </div>
    <button class="btn btn-light" id="lpSkip" style="margin-top:14px">Bu adımı atla →</button>`;
  }
  const sent = L.speakPool[L.speakPos];
  const supported = ('webkitSpeechRecognition' in window) || ('SpeechRecognition' in window);
  const trialNote = !state.premium ? `<p class="muted small" style="text-align:center;margin-top:6px">Ücretsiz deneme: ${state.speakingFreeUsed}/${SPEAKING_FREE_LIMIT}</p>` : '';
  return `<div class="muted small" style="margin-bottom:6px">${L.unit.title} • Konuşma ${L.speakPos+1}/${L.speakPool.length}</div>
  <h2>Bu cümleyi söyle</h2>
  <div class="card" style="text-align:center"><b style="font-size:17px">${sent[0].join(' ')}</b><p class="muted small" style="margin-top:6px">${sent[1]}</p>
    <button class="listen-model-btn" id="lpListenModel" style="margin-top:10px">🔊 Örneği dinle</button></div>
  <div class="mic-wrap"><button class="mic ${L.listening?'listening':''}" id="lpMic">${L.listening?'●':'🎤'}</button></div>
  <p class="muted small" style="text-align:center;margin-top:-6px">${supported? 'Konuşmak için mikrofona dokun' : 'Bu cihazda konuşma tanıma desteklenmiyor (Chrome önerilir)'}</p>
  ${trialNote}
  ${L.speakResult? `<div class="feedback-box ${L.speakResult.ok?'ok':'bad'}">${L.speakResult.ok?'✅':'🔁'} Duyduğum: "${esc(L.speakResult.text)}" — ${L.speakResult.msg}</div>
    <button class="btn btn-dark" id="lpNext" style="margin-top:14px">Devam Et →</button>` : ''}`;
}

function lessonCompleteHTML(L){
  return `<div class="achievement">
    <div class="trophy">🏆</div>
    <h1>Ünite tamamlandı!</h1>
    <p class="muted">${L.unit.icon} ${L.unit.title}</p>
    <div class="grid2" style="margin-top:16px">
      <div class="stat"><span>Kazanılan XP</span><b>+${L.xpEarned}</b></div>
      <div class="stat"><span>Quiz</span><b>${L.quizCorrect}/${L.quizPool.length}</b></div>
    </div>
    <button class="btn btn-primary" id="lessonFinish" style="margin-top:18px">Bitir</button>
  </div>`;
}

/* ================= PRACTICE (serbest pratik) ================= */
function renderPractice(){
  const lv = state.practiceLevel;
  const locked = isLevelLocked(lv);
  const mods = [
    {id:'vocab', label:'📚 Kelimeler'},
    {id:'quiz', label:'❓ Quiz'},
    {id:'sentence', label:'✍️ Cümle'},
    {id:'listening', label:'🎧 Dinleme'},
    {id:'grammar', label:'📘 Gramer'},
    {id:'speaking', label:'🎤 Konuşma' + (speakingLocked()?' 🔒':'')}
  ];
  const pills = mods.map(m=>`<button class="filterpill ${state.practiceModule===m.id?'active':''}" data-mod="${m.id}">${m.label}</button>`).join('');
  let body = '';
  if(state.practiceModule==='speaking' && speakingLocked()){
    body = `<div class="card rel" style="min-height:160px"><div class="lock-overlay" style="position:static;background:none;color:var(--text)">
      <div style="font-size:34px">🎤</div><b>Ücretsiz konuşma hakkını kullandın</b>
      <p class="muted small">Sınırsız AI konuşma pratiği için Premium'a geç.</p>
      <button class="btn btn-warning" id="unlockPremiumBtn3" style="margin-top:8px">Premium'a Geç</button></div></div>`;
  } else if(state.practiceModule==='vocab'){
    body = practiceVocabHTML(lv);
  } else if(state.practiceModule==='quiz'){
    body = practiceQuizHTML(lv);
  } else if(state.practiceModule==='sentence'){
    body = practiceSentenceHTML(lv);
  } else if(state.practiceModule==='listening'){
    body = practiceListeningHTML(lv);
  } else if(state.practiceModule==='grammar'){
    body = practiceGrammarHTML(lv);
  } else if(state.practiceModule==='speaking'){
    body = practiceSpeakingHTML(lv);
  }
  const trialBanner = locked ? `<div class="card section" style="background:var(--primary-light);border-color:transparent;display:flex;align-items:center;gap:12px">
      <div style="font-size:24px">🔓</div>
      <div style="flex:1"><b>${lv} seviyesini ücretsiz dene</b><div class="muted small">İlk ünitenin kelime ve alıştırmaları ücretsiz. Devamı için Premium'a geç.</div></div>
    </div>` : '';
  return `<div class="topbar"><h1 style="margin:0;font-size:22px">Pratik</h1><span class="chip">${lv}</span></div>
  ${trialBanner}
  ${levelScrollerHTML(()=>state.practiceLevel,'practicelv')}
  <div class="pillrow">${pills}</div>
  ${body}`;
}

function practiceVocabHTML(lv){
  const all = flatWords(lv);
  const filter = state.vocabFilter[lv];
  const idxs = all.map((w,i)=>i).filter(i=>{
    if(filter==='all') return true;
    const key = lv+'#'+all[i].unit+'#'+all[i].idx;
    return state.wordStatus[key]===filter;
  });
  const useIdxs = idxs.length? idxs : all.map((_,i)=>i);
  let pos = state.vocabIndex[lv]; if(pos>=useIdxs.length) pos=0;
  const w = all[useIdxs[pos]];
  const key = lv+'#'+w.unit+'#'+w.idx;
  const st = state.wordStatus[key];
  const stLabel = st==='known'?'✅ Biliyorum':(st==='learning'?'🔁 Öğreniliyor':'🆕 Yeni');
  return `
  <div class="filter-row" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
    ${['all','new','learning','known'].map(f=>`<button class="filterpill ${filter===f?'active':''}" data-vfilter="${f}">${f==='all'?'Tümü':(f==='new'?'🆕 Yeni':(f==='learning'?'🔁 Öğreniliyor':'✅ Biliyorum'))}</button>`).join('')}
  </div>
  <div class="vocab-topline"><span class="vocab-progress-pill">Kart ${pos+1}/${useIdxs.length} • ${LEVEL_META[lv].units[w.unit].title}</span><span class="vocab-progress-pill">${stLabel}</span></div>
  <div class="flip-card" id="pvFlip">
    <div class="flip-inner">
      <div class="flip-face front"><div class="vocab-emoji">📖</div><div class="word">${w.en}</div><button class="speak-mini" id="pvSpeak" style="margin-top:10px">🔊</button></div>
      <div class="flip-face back"><div class="word" style="font-size:20px;color:var(--green)">${w.tr}</div><div class="vocab-example-box" style="background:var(--bg);border-radius:14px;padding:12px 14px;margin-top:14px;text-align:left;width:100%"><p class="small" style="margin:0">"${w.ex}"</p><p class="muted small" style="margin:6px 0 0">${w.exTr}</p></div></div>
    </div>
  </div>
  <div class="grid2" style="margin-top:14px">
    <button class="btn btn-light" id="pvLearning">🔁 Tekrar Et</button>
    <button class="btn btn-primary" id="pvKnown">✅ Biliyorum</button>
  </div>
  <div class="row" style="margin-top:10px">
    <button class="btn btn-light" id="pvPrev" style="width:auto;flex:1">← Önceki</button>
    <button class="btn btn-light" id="pvNext" style="width:auto;flex:1">Sonraki →</button>
  </div>`;
}

var practiceQuiz = {}; // per level cache
function practiceQuizHTML(lv){
  const all = flatWords(lv);
  if(!practiceQuiz[lv] || practiceQuiz[lv].answered===undefined) practiceQuiz[lv]=null;
  if(!practiceQuiz[lv]){
    const w = all[Math.floor(Math.random()*all.length)];
    const others = shuffle(all.filter(x=>x!==w)).slice(0,3).map(x=>x.tr);
    practiceQuiz[lv] = {w, options: shuffle([w.tr,...others]), answered:false, selected:null};
  }
  const Q = practiceQuiz[lv];
  const opts = Q.options.map(o=>{
    let cls=''; if(Q.answered){ if(o===Q.w.tr) cls='correct'; else if(o===Q.selected) cls='wrong'; }
    return `<button class="answer ${cls}" data-pqopt="${esc(o)}" ${Q.answered?'disabled':''}><span class="letter">${cls==='correct'?'✓':(cls==='wrong'?'×':'')}</span><span style="flex:1">${o}</span></button>`;
  }).join('');
  const st = state.quizStats[lv];
  return `<h2>${Q.w.en} <button class="speak-mini" id="pqSpeak">🔊</button></h2>
  ${opts}
  <p class="muted small" style="margin-top:8px">Bu seviyede: ${st.correct}/${st.total} doğru</p>
  ${Q.answered? `<button class="btn btn-dark" id="pqNext">Sonraki Soru →</button>`:''}`;
}

var practiceSentence = {};
function practiceSentenceHTML(lv){
  const allSentences = [];
  trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
  let idx = state.sentenceIndex[lv]; if(idx>=allSentences.length) idx=0;
  const key = lv+'|'+idx;
  if(!practiceSentence[lv] || practiceSentence[lv].__key!==key){
    const sent = allSentences[idx];
    practiceSentence[lv] = {__key:key, bank: shuffle(sent[0].map(w=>({word:w,used:false}))), pick:[], checked:false};
  }
  const P = practiceSentence[lv];
  const sent = allSentences[idx];
  const answer = P.pick.map(i=>`<span class="token" data-premove="${i}">${P.bank[i].word}</span>`).join('');
  const bank = P.bank.map((t,i)=>`<span class="token ${t.used?'placed':''}" data-ppick="${i}">${t.word}</span>`).join('');
  let boxCls='', fb='';
  if(P.checked){
    const built = P.pick.map(i=>P.bank[i].word).join(' ');
    const correct = sent[0].join(' ');
    if(built===correct){ boxCls='correct'; fb=`<div class="feedback-box ok">✅ Doğru!</div>`; } else{ boxCls='wrong'; fb=`<div class="feedback-box bad">❌ Doğru cümle: "${correct}"</div>`; }
  }
  const st = state.sentenceStats[lv];
  return `<div class="card small" style="margin-bottom:12px;background:var(--bg)">🇹🇷 ${sent[1]}</div>
  <div class="answerbox ${boxCls}">${answer}</div>
  <div class="tokenrow" id="psBank">${bank}</div>
  ${fb}
  <p class="muted small" style="margin-top:8px">Bu seviyede: ${st.correct}/${st.total} doğru</p>
  <div class="row" style="margin-top:10px">
    <button class="btn btn-light" id="psReset" style="width:auto;flex:1">↺ Sıfırla</button>
    ${P.checked? `<button class="btn btn-dark" id="psNext" style="width:auto;flex:1">Sonraki →</button>` : `<button class="btn btn-primary" id="psCheck" style="width:auto;flex:1" ${P.pick.length===0?'disabled':''}>Kontrol Et</button>`}
  </div>`;
}

var practiceListening = {};
function practiceListeningHTML(lv){
  const allSentences = [];
  trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
  if(!practiceListening[lv]){
    const sent = allSentences[Math.floor(Math.random()*allSentences.length)];
    const distractorTexts = [...new Set(allSentences.filter(s=>s[1]!==sent[1]).map(s=>s[1]))];
    const distractors = shuffle(distractorTexts).slice(0,3);
    practiceListening[lv] = {sent, options: shuffle([sent[1],...distractors]), answered:false, selected:null};
  }
  const Q = practiceListening[lv];
  const opts = Q.options.map(o=>{
    let cls=''; if(Q.answered){ if(o===Q.sent[1]) cls='correct'; else if(o===Q.selected) cls='wrong'; }
    return `<button class="answer ${cls}" data-plopt="${esc(o)}" ${Q.answered?'disabled':''}><span class="letter">${cls==='correct'?'✓':(cls==='wrong'?'×':'')}</span><span style="flex:1">${o}</span></button>`;
  }).join('');
  const st = state.listeningStats[lv];
  return `<h2>Dinle ve doğru anlamı seç</h2>
  <div class="mic-wrap"><button class="mic" id="plPlay">🔊</button></div>
  ${opts}
  <p class="muted small">Bu seviyede: ${st.correct}/${st.total} doğru</p>
  ${Q.answered? `<button class="btn btn-dark" id="plNext">Sonraki →</button>`:''}`;
}

var practiceGrammarIdx = {};
function practiceGrammarHTML(lv){
  const units = trialUnits(lv);
  if(practiceGrammarIdx[lv]===undefined) practiceGrammarIdx[lv]=0;
  const idx = practiceGrammarIdx[lv];
  const u = units[idx];
  const g = u.grammar;
  return `<p class="muted small">${idx+1}/${units.length} • ${u.icon} ${u.title}</p>
  <div class="card"><div class="chip" style="margin-bottom:10px">📘 Gramer</div>
  <h2>${g.title}</h2><p class="small">${g.explain}</p>
  <div class="card" style="background:var(--bg);margin-top:10px"><b>${g.example}</b> <button class="speak-mini" id="pgSpeak">🔊</button>
  <p class="muted small" style="margin-top:6px">${g.exampleTr}</p></div></div>
  <div class="row" style="margin-top:12px">
    <button class="btn btn-light" id="pgPrev" style="width:auto;flex:1">← Önceki</button>
    <button class="btn btn-light" id="pgNext" style="width:auto;flex:1">Sonraki →</button>
  </div>`;
}

var practiceSpeaking = {};
function practiceSpeakingHTML(lv){
  const allSentences = [];
  trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
  if(!practiceSpeaking[lv]) practiceSpeaking[lv] = {sent: allSentences[Math.floor(Math.random()*allSentences.length)], listening:false, result:null};
  const P = practiceSpeaking[lv];
  const supported = ('webkitSpeechRecognition' in window) || ('SpeechRecognition' in window);
  const trialNote = !state.premium ? `<p class="muted small" style="text-align:center;margin-top:8px">Ücretsiz deneme: ${state.speakingFreeUsed}/${SPEAKING_FREE_LIMIT}</p>` : '';
  return `<div class="card" style="text-align:center"><b style="font-size:17px">${P.sent[0].join(' ')}</b><p class="muted small" style="margin-top:6px">${P.sent[1]}</p>
    <button class="listen-model-btn" id="psModelSpeak" style="margin-top:10px">🔊 Örneği dinle</button></div>
  <div class="mic-wrap"><button class="mic ${P.listening?'listening':''}" id="psMic">${P.listening?'●':'🎤'}</button></div>
  <p class="muted small" style="text-align:center">${supported? 'Konuşmak için mikrofona dokun' : 'Bu cihazda konuşma tanıma desteklenmiyor (Chrome önerilir)'}</p>
  ${trialNote}
  ${P.result? `<div class="feedback-box ${P.result.ok?'ok':'bad'}">Duyduğum: "${esc(P.result.text)}" — ${P.result.msg}</div>
  <button class="btn btn-dark" id="psSpeakNext" style="margin-top:10px">Yeni Cümle</button>`:''}`;
}

/* ================= PROGRESS ================= */
function renderProgressScreen(){
  const rows = LEVELS.map(lv=>{
    const total = levelTotalWords(lv), known = levelKnownWords(lv);
    const pct = Math.round(known/total*100);
    const locked = isLevelLocked(lv);
    return `<div class="skill">
      <div class="row"><span>${lv} ${LEVEL_META[lv].name}${locked?' 🔒':''}</span><b>${pct}%</b></div>
      <div class="progress"><span style="width:${pct}%;background:${LEVEL_META[lv].color}"></span></div>
      <div class="muted small" style="margin-top:3px">${known}/${total} kelime</div>
    </div>`;
  }).join('');
  const badges = [
    {id:'w10', label:'İlk 10 Kelime', icon:'🔟', done: totalKnownAll()>=10},
    {id:'w50', label:'50 Kelime', icon:'🎯', done: totalKnownAll()>=50},
    {id:'w150', label:'150 Kelime', icon:'📚', done: totalKnownAll()>=150},
    {id:'streak3', label:'3 Günlük Seri', icon:'🔥', done: state.streak>=3},
    {id:'unit1', label:'İlk Ünite', icon:'🏆', done: LEVELS.some(lv=>levelUnitsCompleted(lv)>0)},
    {id:'premium', label:'Premium Üye', icon:'⭐', done: state.premium}
  ];
  const badgeHTML = badges.map(b=>`<div class="stat" style="text-align:center;opacity:${b.done?1:.4}"><div style="font-size:22px">${b.icon}</div><div class="small" style="margin-top:4px">${b.label}</div></div>`).join('');
  return `
  <div class="topbar"><h1 style="margin:0;font-size:22px">İlerleme</h1></div>
  <div class="card level-card section"><div class="level-badge">🏆</div>
  <div style="flex:1"><div class="muted small">Genel İlerleme</div><h2 style="margin:2px 0 0">${totalKnownAll()}/${totalWordsAll()} kelime</h2></div>
  </div>
  <div class="grid2 section">
    <div class="stat-card"><div class="muted small">Öğrenilen Kelime</div><b style="font-size:19px;display:block;margin-top:4px">${totalKnownAll()}</b></div>
    <div class="stat-card"><div class="muted small">Tamamlanan Ders</div><b style="font-size:19px;display:block;margin-top:4px">${lessonsCompletedAll()}</b></div>
    <div class="stat-card"><div class="muted small">Seri</div><b style="font-size:19px;display:block;margin-top:4px">🔥 ${state.streak} gün</b></div>
    <div class="stat-card"><div class="muted small">Öğrenilen Süre</div><b style="font-size:19px;display:block;margin-top:4px">${estimatedHoursLearned()}</b></div>
  </div>
  <div class="card section"><h2>Haftalık aktivite</h2>${weeklyChartHTML()}</div>
  <div class="card section"><h2>Seviye ilerlemesi</h2>${rows}</div>
  <div class="section"><h2>Rozetler</h2><div class="grid2">${badgeHTML}</div></div>`;
}

/* ================= PROFILE ================= */
function renderProfile(){
  const initials = state.user ? (state.user.name||state.user.email||'?').trim().charAt(0).toUpperCase() : 'S';
  const accountHTML = state.user
    ? `<div class="card section">
        <div class="switchrow"><span>📧 ${esc(state.user.email||'')}</span><span class="chip">☁️ Senkronize</span></div>
        <div class="switchrow"><span>🔐 Hesap</span><button class="btn btn-light" id="signOutBtn" style="width:auto;padding:6px 12px;color:var(--danger)">Çıkış Yap</button></div>
      </div>`
    : FIREBASE_READY
      ? `<div class="card section"><h3>🔑 Hesabına giriş yap</h3><p class="muted small">İlerlemeni buluta kaydet ve cihazlar arasında senkronize et.</p>
          <button class="btn btn-primary" id="goAuthBtn" style="margin-top:8px">Giriş Yap / Kayıt Ol</button></div>`
      : `<div class="card section"><h3>💾 Yerel kayıt aktif</h3><p class="muted small">İlerlemen bu cihazda otomatik olarak saklanıyor. Google/e-posta ile bulut senkronizasyonu için geliştiricinin Firebase kurulumunu tamamlaması gerekiyor.</p></div>`;
  const isDark = document.documentElement.getAttribute('data-theme')==='dark';
  return `
  <div class="topbar"><h1 style="margin:0;font-size:22px">Profil</h1></div>
  <div class="section" style="text-align:center;padding:6px 0 4px">
    <div class="avatar" style="width:78px;height:78px;font-size:28px;margin:0 auto 10px">${initials}</div>
    <h2 style="margin-bottom:4px">${state.user? esc(state.user.name) : 'Sen'}</h2>
    <span class="chip">${state.premium? '⭐ Premium Üye' : 'Ücretsiz Üye'}</span>
    <div class="chip" style="margin-left:6px">🔥 ${state.streak} gün seri</div>
  </div>
  ${accountHTML}
  ${state.premium? `<div class="card premium section"><h3 style="color:#fff">⭐ Premium Aktif</h3><p class="muted small">Plan: ${state.premiumPlan==='yearly'?'Yıllık':'Aylık'}</p>
    <button class="btn btn-light" id="cancelPremiumBtn" style="margin-top:10px">Premium'u Yönet</button></div>`
  : `<div class="card section premium-teaser"><h3>⭐ Premium'a Geç</h3><p class="muted small">Tüm seviyelerin ve AI konuşma pratiğinin kilidini aç.</p>
    <button class="btn btn-warning" id="goPremiumProfile" style="margin-top:8px">Detayları Gör</button></div>`}
  <div class="section"><h2>Ayarlar</h2>
    <button class="list-row" id="themeToggle"><div class="list-icon" style="background:var(--primary)">🌗</div><div style="flex:1;text-align:left"><b>Koyu tema</b><div class="muted small">${isDark?'Açık':'Koyu'} yapmak için dokun</div></div><span class="list-chevron">›</span></button>
    <button class="list-row" id="soundToggle"><div class="list-icon" style="background:var(--primary)">🔊</div><div style="flex:1;text-align:left"><b>Sesli okuma</b><div class="muted small">${state.soundOn?'Açık':'Kapalı'}</div></div><span class="list-chevron">›</span></button>
  </div>
  <div class="section"><h2>Hesap</h2>
    <div class="list-row"><div class="list-icon" style="background:var(--primary)">☁️</div><div style="flex:1;text-align:left"><b>İlerleme durumu</b><div class="muted small">Otomatik kaydediliyor</div></div></div>
    <button class="list-row" id="resetProgressBtn"><div class="list-icon" style="background:var(--danger)">♻️</div><div style="flex:1;text-align:left"><b style="color:var(--danger)">İlerlemeyi sıfırla</b></div></button>
  </div>
  <p class="muted small" style="text-align:center">LingoUp v1.0 • İngilizce Öğrenme Kursu</p>`;
}

/* ================= PAYWALL ================= */
var paywallPlan = 'yearly';
function renderPaywall(){
  if(state.premium){
    return `<div class="topbar"><button class="close-x" id="pwClose">✕</button><span class="chip">Premium</span></div>
    <div class="card premium"><h1>⭐ Premium Üyesin</h1><p class="muted">Şu anki planın: ${state.premiumPlan==='yearly'?'Yıllık':'Aylık'} (simülasyon)</p></div>
    <button class="btn btn-light" id="cancelPremium" style="margin-top:14px">Premium'u iptal et</button>
    <p class="muted small" style="margin-top:10px;text-align:center">Bu bir gösterim ekranıdır, gerçek ödeme alınmaz.</p>`;
  }
  return `<div class="topbar"><button class="close-x" id="pwClose">✕</button><span class="chip">Premium</span></div>
  <div class="card premium"><h1>Tüm potansiyelini<br>ortaya çıkar</h1><p class="muted small">Akıcı konuşmak için ihtiyacın olan her şey.</p>
  <div class="feature">✓ Sınırsız ders</div><div class="feature">✓ AI konuşma pratiği</div><div class="feature">✓ Kişiselleştirilmiş plan</div>
  <div class="feature">✓ İleri seviye kelimeler (B2-C1)</div><div class="feature">✓ Detaylı ilerleme analizleri</div><div class="feature">✓ Reklamsız deneyim</div><div class="feature">✓ Çevrimdışı erişim</div>
  <div class="grid2" style="margin-top:20px">
    <div class="stat ${paywallPlan==='monthly'?'':''}" id="planMonthly" style="cursor:pointer;${paywallPlan==='monthly'?'border:2px solid #ffbf2f':''}"><span>Aylık</span><b>$9.99</b></div>
    <div class="stat" id="planYearly" style="cursor:pointer;${paywallPlan==='yearly'?'border:2px solid #ffbf2f':''}"><span>Yıllık • En iyi değer</span><b>$59.99</b></div>
  </div>
  <button class="btn btn-warning" id="startPremium" style="margin-top:16px">Premium'a Başla</button></div>
  <p class="muted small" style="margin-top:10px;text-align:center">Bu bir gösterim (demo) ekranıdır, gerçek ödeme alınmaz.</p>`;
}
