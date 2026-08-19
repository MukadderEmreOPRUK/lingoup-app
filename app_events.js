/* ============================================================
   Event binding, konuşma tanıma, kaydet/yükle, başlatma
   ============================================================ */

function openPaywall(){ state.prevScreen = state.screen; go('paywall'); }

function lessonXp(L, n){ touchStudy(n); L.xpEarned += n; }

function recognizeSpeech(targetText, onDone){
  // ÖNEMLİ: onDone() ne olursa olsun (destek yok / izin reddi / başlatma hatası /
  // sonuç / hata / erken bitiş) MUTLAKA çağrılmalı. Aksi halde çağıran taraf
  // "dinleniyor" durumunu asla sıfırlamaz ve mikrofon butonu kilitli kalır.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    showToast('Bu cihazda konuşma tanıma desteklenmiyor. Chrome tarayıcısını dene.');
    onDone({ok:false, text:'', msg:'Bu cihaz/tarayıcı konuşma tanımayı desteklemiyor.', ratio:0, unsupported:true});
    return null;
  }
  let rec;
  try{ rec = new SR(); }
  catch(e){ onDone({ok:false, text:'', msg:'Mikrofon başlatılamadı.', ratio:0, unsupported:true}); return null; }
  rec.lang = 'en-US'; rec.maxAlternatives = 1; rec.interimResults = false;
  let done = false;
  const finish = (res)=>{ if(done) return; done=true; onDone(res); };
  rec.onresult = (e)=>{
    const text = e.results[0][0].transcript;
    const norm = s => s.toLowerCase().replace(/[.,!?;:'"]/g,'').split(/\s+/).filter(Boolean);
    const targetWords = norm(targetText);
    const saidWords = norm(text);
    let matched = 0;
    const pool = saidWords.slice();
    targetWords.forEach(w=>{ const i = pool.indexOf(w); if(i>-1){ matched++; pool.splice(i,1); } });
    const ratio = targetWords.length ? matched/targetWords.length : 0;
    let ok, msg;
    if(ratio>=0.85){ ok=true; msg='Mükemmel telaffuz! 🎉'; }
    else if(ratio>=0.55){ ok=true; msg='İyi gidiyorsun, biraz daha pratik yap.'; }
    else{ ok=false; msg='Tekrar dene, cümleyi dinleyip taklit etmeyi unutma.'; }
    finish({ok, text, msg, ratio});
  };
  rec.onerror = ()=>{ finish({ok:false, text:'(anlaşılamadı)', msg:'Ses algılanamadı, tekrar dene.', ratio:0}); };
  rec.onend = ()=>{ finish({ok:false, text:'(anlaşılamadı)', msg:'Ses algılanamadı, tekrar dene.', ratio:0}); };
  try{ rec.start(); }
  catch(e){ showToast('Mikrofon başlatılamadı.'); finish({ok:false, text:'', msg:'Mikrofon başlatılamadı.', ratio:0, unsupported:true}); }
  return rec;
}

/* ---------------- SIFIRLA ---------------- */
function resetProgress(){
  const soundOn = state.soundOn;
  const user = state.user;
  state = {
    onboarded:false, onbStep:0, onbLevel:"A1", onbGoal:"general", onbTime:10,
    screen:"onboarding", prevScreen:"home", practiceLevel:"A1", learnLevel:"A1", practiceModule:"vocab",
    unitStatus:{}, wordStatus:{}, quizStats:{}, sentenceStats:{}, listeningStats:{}, speakingStats:{},
    xp:0, streak:0, lastStudyDate:null, activityLog:{}, premium:false, premiumPlan:null, speakingFreeUsed:0, soundOn,
    user, authTab:'signin', sideMenuOpen:false,
    vocabIndex:{}, vocabFilter:{}, sentenceIndex:{}, lesson:null, toast:null
  };
  initState();
  practiceQuiz = {}; practiceSentence = {}; practiceListening = {}; practiceSpeaking = {}; practiceGrammarIdx = {};
  go('onboarding');
}

/* ---------------- LEVEL PILL CLICK HELPERS ---------------- */
function currentPracticeVocabIdxs(lv){
  const all = flatWords(lv);
  const filter = state.vocabFilter[lv];
  const idxs = all.map((w,i)=>i).filter(i=>{
    if(filter==='all') return true;
    const key = lv+'#'+all[i].unit+'#'+all[i].idx;
    return state.wordStatus[key]===filter;
  });
  return {all, idxs: idxs.length?idxs:all.map((_,i)=>i)};
}

/* ---------------- EVENT BINDING ---------------- */
function bindScreenEvents(){
  const root = document.getElementById('screenContent');
  const $ = sel => root.querySelector(sel);
  const $$ = sel => root.querySelectorAll(sel);

  /* ---- ONBOARDING ---- */
  if(state.screen==='onboarding'){
    $('#obStart') && $('#obStart').addEventListener('click', ()=>{ state.onbStep=1; render(); });
    $('#obSkip') && $('#obSkip').addEventListener('click', ()=>{
      state.onboarded=true; state.learnLevel='A1'; state.practiceLevel='A1'; go('home');
    });
    $('#obBack') && $('#obBack').addEventListener('click', ()=>{ state.onbStep--; render(); });
    $$('[data-obl]').forEach(b=>b.addEventListener('click', ()=>{ state.onbLevel=b.dataset.obl; render(); }));
    $('#obNext1') && $('#obNext1').addEventListener('click', ()=>{ state.onbStep=2; render(); });
    $$('[data-obg]').forEach(b=>b.addEventListener('click', ()=>{ state.onbGoal=b.dataset.obg; render(); }));
    $('#obNext2') && $('#obNext2').addEventListener('click', ()=>{ state.onbStep=3; render(); });
    $$('[data-obt]').forEach(b=>b.addEventListener('click', ()=>{ state.onbTime=parseInt(b.dataset.obt,10); render(); }));
    $('#obNext3') && $('#obNext3').addEventListener('click', ()=>{ state.onbStep=4; render(); });
    $('#obFinish') && $('#obFinish').addEventListener('click', ()=>{
      state.onboarded=true; state.learnLevel=state.onbLevel; state.practiceLevel=state.onbLevel; go('home');
    });
  }

  /* ---- HOME ---- */
  if(state.screen==='home'){
    $('#goPaywall') && $('#goPaywall').addEventListener('click', openPaywall);
    $('#continueLearning') && $('#continueLearning').addEventListener('click', ()=>{ const t=nextLessonTarget(); startLesson(t.level,t.unitIdx,'home'); });
    $('#startTodayLesson') && $('#startTodayLesson').addEventListener('click', ()=>{ const t=nextLessonTarget(); startLesson(t.level,t.unitIdx,'home'); });
    $('#startTodayLesson2') && $('#startTodayLesson2').addEventListener('click', ()=>{ const t=nextLessonTarget(); startLesson(t.level,t.unitIdx,'home'); });
    $('#seeAllPractice') && $('#seeAllPractice').addEventListener('click', ()=>go('practice'));
    $('#goProgressBtn') && $('#goProgressBtn').addEventListener('click', ()=>go('progress'));
    $('#goPaywallBtn') && $('#goPaywallBtn').addEventListener('click', openPaywall);
    $('#openSideMenu') && $('#openSideMenu').addEventListener('click', ()=>{ state.sideMenuOpen=true; render(); });
    $('#openSideMenu2') && $('#openSideMenu2').addEventListener('click', ()=>{ state.sideMenuOpen=true; render(); });
    $$('[data-qp]').forEach(b=>b.addEventListener('click', ()=>{
      const mod = b.dataset.qp;
      if(mod==='learn'){ go('learn'); return; }
      if(mod==='practice'){ go('practice'); return; }
      state.practiceModule = mod; go('practice');
    }));
  }

  /* ---- AUTH ---- */
  if(state.screen==='auth'){
    $('#authClose') && $('#authClose').addEventListener('click', ()=>go(state.onboarded ? 'profile' : 'home'));
    $('#authGuestOk') && $('#authGuestOk').addEventListener('click', ()=>go(state.onboarded ? 'profile' : 'home'));
    $('#authSkip') && $('#authSkip').addEventListener('click', ()=>go(state.onboarded ? 'profile' : 'home'));
    $$('[data-atab]').forEach(b=>b.addEventListener('click', ()=>{ state.authTab = b.dataset.atab; render(); }));
    $('#googleSignIn') && $('#googleSignIn').addEventListener('click', signInGoogle);
    $('#authSubmit') && $('#authSubmit').addEventListener('click', ()=>{
      const email = $('#authEmail').value.trim();
      const pass = $('#authPass').value;
      if(!email || !pass){ showToast('E-posta ve şifreni gir.'); return; }
      if(state.authTab==='signin') signInEmail(email, pass); else signUpEmail(email, pass);
    });
    $('#authForgot') && $('#authForgot').addEventListener('click', ()=>{ resetPasswordEmail($('#authEmail').value.trim()); });
  }

  /* ---- LEARN ---- */
  if(state.screen==='learn'){
    $$('[data-learnlv]').forEach(b=>b.addEventListener('click', ()=>{
      state.learnLevel = b.dataset.learnlv; render();
    }));
    $$('[data-unit]').forEach(b=>b.addEventListener('click', ()=>{
      if(b.dataset.premiumlock){ openPaywall(); return; }
      if(b.dataset.locked){ showToast('Önce önceki üniteyi tamamla 🔒'); return; }
      startLesson(state.learnLevel, parseInt(b.dataset.unit,10), 'learn');
    }));
    $('#unlockPremiumBtn') && $('#unlockPremiumBtn').addEventListener('click', openPaywall);
  }

  /* ---- LESSON ---- */
  if(state.screen==='lesson'){
    const L = state.lesson;
    $('#lessonExit').addEventListener('click', ()=>{ const origin=L.origin||'learn'; state.lesson=null; go(origin); });
    const step = L.steps[L.stepIdx];

    if(step==='vocab'){
      $('#lvFlip').addEventListener('click', (e)=>{ if(e.target.closest('.speak-mini')) return; L.vocabFlipped=!L.vocabFlipped; render(); });
      $('#lvSpeak').addEventListener('click', (e)=>{ e.stopPropagation(); speak(L.words[L.vocabPos].en); });
      $('#lvNext').addEventListener('click', ()=>{
        L.vocabFlipped=false;
        if(L.vocabPos < L.words.length-1){ L.vocabPos++; } else { L.stepIdx++; }
        render();
      });
    }
    if(step==='quiz'){
      $('#quizSpk') && null;
      $$('[data-qopt]').forEach(b=>b.addEventListener('click', ()=>{
        if(L.quizAnswered) return;
        const val = b.dataset.qopt;
        L.quizAnswered = true; L.quizSelected = val;
        const w = L.quizPool[L.quizPos];
        const key = L.level+'#'+L.unitIdx+'#'+w.idx;
        state.quizStats[L.level].total++;
        if(val===w.tr){
          state.quizStats[L.level].correct++; L.quizCorrect++;
          if(state.wordStatus[key]==='new') state.wordStatus[key]='learning'; else if(state.wordStatus[key]==='learning') state.wordStatus[key]='known';
          lessonXp(L,5);
        } else { lessonXp(L,1); }
        render();
      }));
      $('#lqNext') && $('#lqNext').addEventListener('click', ()=>{ L.quizPos++; L.quizOptions=null; render(); });
    }
    if(step==='sentence'){
      $$('#lsBank [data-pick]').forEach(el=>el.addEventListener('click', ()=>{
        if(L.sentChecked) return;
        const i = parseInt(el.dataset.pick,10);
        if(L.sentBank[i].used) return;
        L.sentBank[i].used = true; L.sentPick.push(i); render();
      }));
      $$('#lsAnswerBox [data-remove]').forEach(el=>el.addEventListener('click', ()=>{
        if(L.sentChecked) return;
        const i = parseInt(el.dataset.remove,10);
        L.sentBank[i].used=false; L.sentPick = L.sentPick.filter(x=>x!==i); render();
      }));
      $('#lsReset').addEventListener('click', ()=>{ L.sentBank.forEach(t=>t.used=false); L.sentPick=[]; L.sentChecked=false; render(); });
      $('#lsCheck') && $('#lsCheck').addEventListener('click', ()=>{
        L.sentChecked = true;
        const sent = L.unit.sentences[L.sentPos];
        const built = L.sentPick.map(i=>L.sentBank[i].word).join(' ');
        state.sentenceStats[L.level].total++;
        if(built===sent[0].join(' ')){ state.sentenceStats[L.level].correct++; L.sentCorrect++; lessonXp(L,5); } else { lessonXp(L,1); }
        render();
      });
      $('#lsNext') && $('#lsNext').addEventListener('click', ()=>{ L.sentPos++; L.sentBank=[]; render(); });
    }
    if(step==='grammar'){
      $('#lgSpeak').addEventListener('click', ()=>speak(L.unit.grammar.example));
      $('#lgNext').addEventListener('click', ()=>{ L.stepIdx++; render(); });
    }
    if(step==='listening'){
      $('#lnPlay').addEventListener('click', ()=>{ speak(L.listenPool[L.listenPos][0].join(' ')); L.listenPlayed=true; });
      $$('[data-lopt]').forEach(b=>b.addEventListener('click', ()=>{
        if(L.listenAnswered) return;
        const val = b.dataset.lopt;
        L.listenAnswered=true; L.listenSelected=val;
        const sent = L.listenPool[L.listenPos];
        state.listeningStats[L.level].total++;
        if(val===sent[1]){ state.listeningStats[L.level].correct++; L.listenCorrect++; lessonXp(L,5); } else { lessonXp(L,1); }
        render();
      }));
      $('#lnNext') && $('#lnNext').addEventListener('click', ()=>{ L.listenPos++; L.listenOptions=null; render(); });
    }
    if(step==='speaking'){
      if(speakingLocked()){
        $('#lpUnlockBtn') && $('#lpUnlockBtn').addEventListener('click', openPaywall);
        $('#lpSkip') && $('#lpSkip').addEventListener('click', ()=>{ L.stepIdx++; render(); });
      } else {
        $('#lpListenModel').addEventListener('click', ()=>speak(L.speakPool[L.speakPos][0].join(' ')));
        $('#lpMic').addEventListener('click', ()=>{
          if(L.listening) return;
          const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
          if(!SR){ showToast('Bu cihazda konuşma tanıma desteklenmiyor. Chrome tarayıcısını dene.'); return; }
          L.listening = true; render();
          const target = L.speakPool[L.speakPos][0].join(' ');
          recognizeSpeech(target, (res)=>{
            L.listening=false; L.speakResult=res;
            if(!res.unsupported){
              state.speakingStats[L.level].total++;
              if(res.ok){ state.speakingStats[L.level].correct++; L.speakCorrect++; lessonXp(L,5); } else { lessonXp(L,1); }
              if(!state.premium) state.speakingFreeUsed++;
            }
            render();
          });
        });
        $('#lpNext') && $('#lpNext').addEventListener('click', ()=>{ L.speakPos++; L.speakResult=null; render(); });
      }
    }
    if(step==='complete'){
      $('#lessonFinish').addEventListener('click', ()=>{
        const key = L.level+'#'+L.unitIdx;
        state.unitStatus[key] = 'completed';
        const nextKey = L.level+'#'+(L.unitIdx+1);
        // B2/C1 gibi premium'a kilitli seviyelerde sadece ilk ünite ücretsizdir;
        // ücretsiz kullanıcı için tamamlasa bile bir sonraki ünite açılmaz.
        const canUnlockNext = state.premium || !isLevelLocked(L.level);
        if(canUnlockNext && state.unitStatus[nextKey]==='locked') state.unitStatus[nextKey]='active';
        const origin = L.origin||'learn';
        state.lesson=null;
        go(origin);
      });
    }
  }

  /* ---- PRACTICE ---- */
  if(state.screen==='practice'){
    $$('[data-practicelv]').forEach(b=>b.addEventListener('click', ()=>{
      state.practiceLevel = b.dataset.practicelv; render();
    }));
    $$('[data-mod]').forEach(b=>b.addEventListener('click', ()=>{
      state.practiceModule = b.dataset.mod; render();
    }));
    $('#unlockPremiumBtn2') && $('#unlockPremiumBtn2').addEventListener('click', openPaywall);
    $('#unlockPremiumBtn3') && $('#unlockPremiumBtn3').addEventListener('click', openPaywall);

    const lv = state.practiceLevel;
    if(state.practiceModule==='vocab'){
      const {all, idxs} = currentPracticeVocabIdxs(lv);
      let pos = state.vocabIndex[lv]; if(pos>=idxs.length) pos=0;
      const w = all[idxs[pos]];
      $('#pvFlip') && $('#pvFlip').addEventListener('click', (e)=>{ if(e.target.closest('.speak-mini')) return; $('#pvFlip').classList.toggle('flipped'); });
      $('#pvSpeak') && $('#pvSpeak').addEventListener('click', (e)=>{ e.stopPropagation(); speak(w.en); });
      $('#pvKnown') && $('#pvKnown').addEventListener('click', ()=>{
        const key = lv+'#'+w.unit+'#'+w.idx; const was = state.wordStatus[key]==='known';
        state.wordStatus[key]='known'; touchStudy(was?1:10);
        state.vocabIndex[lv] = (pos+1)%idxs.length; render();
      });
      $('#pvLearning') && $('#pvLearning').addEventListener('click', ()=>{
        const key = lv+'#'+w.unit+'#'+w.idx; state.wordStatus[key]='learning'; touchStudy(2);
        state.vocabIndex[lv] = (pos+1)%idxs.length; render();
      });
      $('#pvPrev') && $('#pvPrev').addEventListener('click', ()=>{ state.vocabIndex[lv] = (pos-1+idxs.length)%idxs.length; render(); });
      $('#pvNext') && $('#pvNext').addEventListener('click', ()=>{ state.vocabIndex[lv] = (pos+1)%idxs.length; render(); });
      $$('[data-vfilter]').forEach(b=>b.addEventListener('click', ()=>{ state.vocabFilter[lv]=b.dataset.vfilter; state.vocabIndex[lv]=0; render(); }));
    }
    if(state.practiceModule==='quiz'){
      const Q = practiceQuiz[lv];
      $('#pqSpeak') && $('#pqSpeak').addEventListener('click', ()=>speak(Q.w.en));
      $$('[data-pqopt]').forEach(b=>b.addEventListener('click', ()=>{
        if(Q.answered) return;
        const val = b.dataset.pqopt; Q.answered=true; Q.selected=val;
        const key = lv+'#'+Q.w.unit+'#'+Q.w.idx;
        state.quizStats[lv].total++;
        if(val===Q.w.tr){
          state.quizStats[lv].correct++;
          if(state.wordStatus[key]==='new') state.wordStatus[key]='learning'; else if(state.wordStatus[key]==='learning') state.wordStatus[key]='known';
          touchStudy(5);
        } else { touchStudy(1); }
        render();
      }));
      $('#pqNext') && $('#pqNext').addEventListener('click', ()=>{ practiceQuiz[lv]=null; render(); });
    }
    if(state.practiceModule==='sentence'){
      const P = practiceSentence[lv];
      $$('#psBank [data-ppick]').forEach(el=>el.addEventListener('click', ()=>{
        if(P.checked) return; const i=parseInt(el.dataset.ppick,10); if(P.bank[i].used) return;
        P.bank[i].used=true; P.pick.push(i); render();
      }));
      $$('.answerbox [data-premove]').forEach(el=>el.addEventListener('click', ()=>{
        if(P.checked) return; const i=parseInt(el.dataset.premove,10);
        P.bank[i].used=false; P.pick=P.pick.filter(x=>x!==i); render();
      }));
      $('#psReset') && $('#psReset').addEventListener('click', ()=>{ P.bank.forEach(t=>t.used=false); P.pick=[]; P.checked=false; render(); });
      $('#psCheck') && $('#psCheck').addEventListener('click', ()=>{
        P.checked = true;
        const allSentences = []; trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
        const sent = allSentences[state.sentenceIndex[lv]];
        const built = P.pick.map(i=>P.bank[i].word).join(' ');
        state.sentenceStats[lv].total++;
        if(built===sent[0].join(' ')){ state.sentenceStats[lv].correct++; touchStudy(5); } else { touchStudy(1); }
        render();
      });
      $('#psNext') && $('#psNext').addEventListener('click', ()=>{
        const allSentences = []; trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
        state.sentenceIndex[lv] = (state.sentenceIndex[lv]+1) % allSentences.length;
        render();
      });
    }
    if(state.practiceModule==='listening'){
      const Q = practiceListening[lv];
      $('#plPlay') && $('#plPlay').addEventListener('click', ()=>speak(Q.sent[0].join(' ')));
      $$('[data-plopt]').forEach(b=>b.addEventListener('click', ()=>{
        if(Q.answered) return; const val=b.dataset.plopt; Q.answered=true; Q.selected=val;
        state.listeningStats[lv].total++;
        if(val===Q.sent[1]){ state.listeningStats[lv].correct++; touchStudy(5); } else { touchStudy(1); }
        render();
      }));
      $('#plNext') && $('#plNext').addEventListener('click', ()=>{ practiceListening[lv]=null; render(); });
    }
    if(state.practiceModule==='grammar'){
      $('#pgSpeak') && $('#pgSpeak').addEventListener('click', ()=>speak(trialUnits(lv)[practiceGrammarIdx[lv]||0].grammar.example));
      $('#pgPrev') && $('#pgPrev').addEventListener('click', ()=>{ const n=trialUnits(lv).length; practiceGrammarIdx[lv]=((practiceGrammarIdx[lv]||0)-1+n)%n; render(); });
      $('#pgNext') && $('#pgNext').addEventListener('click', ()=>{ const n=trialUnits(lv).length; practiceGrammarIdx[lv]=((practiceGrammarIdx[lv]||0)+1)%n; render(); });
    }
    if(state.practiceModule==='speaking' && !speakingLocked()){
      const P = practiceSpeaking[lv];
      $('#psModelSpeak') && $('#psModelSpeak').addEventListener('click', ()=>speak(P.sent[0].join(' ')));
      $('#psMic') && $('#psMic').addEventListener('click', ()=>{
        if(P.listening) return;
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if(!SR){ showToast('Bu cihazda konuşma tanıma desteklenmiyor. Chrome tarayıcısını dene.'); return; }
        P.listening=true; render();
        const target = P.sent[0].join(' ');
        recognizeSpeech(target, (res)=>{
          P.listening=false; P.result=res;
          if(!res.unsupported){
            state.speakingStats[lv].total++;
            if(res.ok){ state.speakingStats[lv].correct++; touchStudy(5); } else { touchStudy(1); }
            if(!state.premium) state.speakingFreeUsed++;
          }
          render();
        });
      });
      $('#psSpeakNext') && $('#psSpeakNext').addEventListener('click', ()=>{
        const allSentences = []; trialUnits(lv).forEach(u=>u.sentences.forEach(s=>allSentences.push(s)));
        practiceSpeaking[lv] = {sent: allSentences[Math.floor(Math.random()*allSentences.length)], listening:false, result:null};
        render();
      });
    }
  }

  /* ---- PROFILE ---- */
  if(state.screen==='profile'){
    $('#goPremiumProfile') && $('#goPremiumProfile').addEventListener('click', openPaywall);
    $('#cancelPremiumBtn') && $('#cancelPremiumBtn').addEventListener('click', openPaywall);
    $('#goAuthBtn') && $('#goAuthBtn').addEventListener('click', ()=>go('auth'));
    $('#signOutBtn') && $('#signOutBtn').addEventListener('click', signOutUser);
    $('#themeToggle').addEventListener('click', ()=>{
      const html = document.documentElement;
      const isDark = html.getAttribute('data-theme')==='dark';
      html.setAttribute('data-theme', isDark? 'light':'dark');
      render();
    });
    $('#soundToggle').addEventListener('click', ()=>{ state.soundOn = !state.soundOn; render(); });
    $('#resetProgressBtn').addEventListener('click', resetProgress);
  }

  /* ---- PAYWALL ---- */
  if(state.screen==='paywall'){
    $('#pwClose').addEventListener('click', ()=>go(state.prevScreen));
    $('#planMonthly') && $('#planMonthly').addEventListener('click', ()=>{ paywallPlan='monthly'; render(); });
    $('#planYearly') && $('#planYearly').addEventListener('click', ()=>{ paywallPlan='yearly'; render(); });
    $('#startPremium') && $('#startPremium').addEventListener('click', ()=>{
      state.premium = true; state.premiumPlan = paywallPlan;
      unlockEligibleUnits();
      showToast('Premium aktif! (simülasyon)');
      go(state.prevScreen);
    });
    $('#cancelPremium') && $('#cancelPremium').addEventListener('click', ()=>{
      state.premium=false; state.premiumPlan=null; showToast('Premium iptal edildi.'); render();
    });
  }
}

/* ---------------- SIDE MENU EVENTS ---------------- */
function bindSideMenuEvents(){
  const backdrop = document.getElementById('sideBackdrop');
  if(!backdrop) return;
  backdrop.addEventListener('click', (e)=>{ if(e.target===backdrop){ state.sideMenuOpen=false; render(); } });
  document.querySelectorAll('#sideMenuHost [data-sidenav]').forEach(b=>b.addEventListener('click', ()=>{
    state.sideMenuOpen=false; go(b.dataset.sidenav);
  }));
  const logout = document.getElementById('sideLogout');
  if(logout) logout.addEventListener('click', ()=>{ state.sideMenuOpen=false; signOutUser(); });
  const loginBtn = document.getElementById('sideLoginBtn');
  if(loginBtn) loginBtn.addEventListener('click', ()=>{ state.sideMenuOpen=false; go('auth'); });
  const settings = document.getElementById('sideSettings');
  if(settings) settings.addEventListener('click', ()=>{ state.sideMenuOpen=false; go('profile'); });
  const notifs = document.getElementById('sideNotifs');
  if(notifs) notifs.addEventListener('click', ()=>{ state.sideMenuOpen=false; showToast('Bildirim ayarları yakında! 🔔'); });
  const help = document.getElementById('sideHelp');
  if(help) help.addEventListener('click', ()=>{ state.sideMenuOpen=false; showToast('Yardım için: destek@lingoup.app'); });
}

/* ---------------- INIT ---------------- */
document.addEventListener('DOMContentLoaded', ()=>{
  const restored = loadLocal();
  if(restored && state.onboarded) state.screen = 'home';
  if(typeof initFirebase==='function') initFirebase();
  render();
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
});
