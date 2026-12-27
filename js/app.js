(function() {
  console.log('ChinaPath JS loaded');
  'use strict';

  const DEGREE_LABEL = { bachelor: 'Бакалавриат', master: 'Магистратура', language: 'Языковой курс' };
  const FIELD_LABEL = { engineering: 'Инженерия', economics: 'Экономика', it: 'IT', language: 'Китайский язык', medicine: 'Медицина', humanities: 'Гуманитарные науки' };
  const LANGUAGE_LABEL = { chinese: 'Китайский', english: 'Английский' };

  var state = {
    profile: JSON.parse(localStorage.getItem('ck_profile') || 'null'),
    checklist: JSON.parse(localStorage.getItem('ck_checklist') || 'null'),
    currentProgramId: null,
    currentScreen: 'home',
    screenStack: [],
    allPrograms: [],
    allUniversities: [],
    allDocuments: [],
    allFaq: [],
    storageAvailable: (function() {
  console.log('ChinaPath JS loaded');
      try { localStorage.setItem('__t','1'); localStorage.removeItem('__t'); return true; } catch(e) { return false; }
    })()
  };

  if (state.checklist && state.checklist.programId) state.currentProgramId = state.checklist.programId;

  function esc(s) { return String(s||'').replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  function storeSet(key, val) { if(state.storageAvailable) localStorage.setItem(key, JSON.stringify(val)); }
  function storeGet(key) { try { return JSON.parse(localStorage.getItem(key)); } catch(e) { return null; } }

  function showToast(msg) {
    var t = document.createElement('div'); t.className='toast'; t.textContent=msg;
    document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 2500);
  }

  function navigate(screen, push) {
    if (push === undefined) push = true;
    if (!document.getElementById('screen-' + screen)) return;
    if (screen === 'detail' && !state.currentProgramId) screen = 'catalog';
    if (state.currentScreen !== screen && push) state.screenStack.push(state.currentScreen);
    state.currentScreen = screen;
    if (screen === 'form') prefillForm();
    renderScreen();
    window.scrollTo(0, 0);
  }

  function goBack() {
    if (state.screenStack.length) state.currentScreen = state.screenStack.pop();
    else state.currentScreen = 'home';
    renderScreen();
    window.scrollTo(0, 0);
  }

  function renderScreen() {
    var screens = ['home','catalog','detail','form','recs','checklist','faq','feedback'];
    screens.forEach(function(id) {
      var el = document.getElementById('screen-' + id);
      if (el) el.classList.toggle('hidden', id !== state.currentScreen);
    });
    var backBtn = document.getElementById('backBtn');
    if (backBtn) backBtn.classList.toggle('hidden', state.currentScreen === 'home');
    if (!state.storageAvailable) document.getElementById('storageBanner').classList.remove('hidden');

    var navMap = { catalog:'catalog', detail:'catalog', form:'form', recs:'form', checklist:'checklist', faq:'faq' };
    var activeNav = navMap[state.currentScreen] || '';
    document.querySelectorAll('.bottom-nav [data-nav]').forEach(function(btn) {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === activeNav);
    });

    if (state.currentScreen === 'catalog') renderCatalog();
    if (state.currentScreen === 'detail') renderDetail();
    if (state.currentScreen === 'recs') renderRecs();
    if (state.currentScreen === 'checklist') renderChecklist();
    if (state.currentScreen === 'faq') renderFaq();
    if (state.currentScreen === 'feedback') renderFeedback();
  }

  function hskText(r) { return r ? 'HSK ' + r : 'HSK не требуется'; }

  function programCard(p, u) {
    return '<article class="card">' +
      '<div class="card-head"><div>' +
        '<h3>' + esc(u ? u.name_ru : 'Вуз') + '</h3>' +
        '<div class="muted">' + esc(DEGREE_LABEL[p.degree]||p.degree) + ' · ' + esc(FIELD_LABEL[p.field]||p.field) + ' · ' + esc(LANGUAGE_LABEL[p.language]||p.language) + ' · ' + esc(u ? u.city : 'Город') + '</div>' +
      '</div><span class="badge badge-demo">Информация с официального источника</span></div>' +
      '<p style="margin-top:8px">' + hskText(p.hsk_required) + ' · ' + (p.scholarship_available ? 'Стипендия: да' : 'Стипендия: нет') +
        (p.deadline ? ' · Срок: ' + esc(p.deadline) : '') +
        (p.cost ? ' · Стоимость: ' + esc(p.cost) : '') + '</p>' +
      '<p class="source">Источник: <a href="' + esc(p.source_url) + '" target="_blank" rel="noopener">' + esc(p.source_url) + '</a></p>' +
      '<div class="status">Не проверено экспертом</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-small" type="button" data-open-program="' + esc(p.id) + '">Подробнее</button>' +
        '<button class="btn btn-small btn-primary" type="button" data-build-checklist="' + esc(p.id) + '">Собрать чек-лист</button></div></article>';
  }


  function renderCatalog() {
    if (!state.allPrograms.length) return;
    var search = (document.getElementById('catalogSearch')||{}).value || '';
    var degree = (document.getElementById('filterDegree')||{}).value || '';
    var field = (document.getElementById('filterField')||{}).value || '';
    var language = (document.getElementById('filterLanguage')||{}).value || '';
    var hsk = (document.getElementById('filterHsk')||{}).value || '';
    var city = (document.getElementById('filterCity')||{}).value || '';
    var scholarship = document.getElementById('filterScholarship') && document.getElementById('filterScholarship').checked;

    var list = state.allPrograms.filter(function(p) {
      var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
      if (!u) return false;
      if (degree && p.degree !== degree) return false;
      if (field && p.field !== field) return false;
      if (language && p.language !== language) return false;
      if (hsk !== '' && String(p.hsk_required) !== hsk) return false;
      if (city && u && u.city !== city) return false;
      if (scholarship && !p.scholarship_available) return false;
      if (search) {
        var hay = (u?u.name_ru:'') + ' ' + (u?u.city:'') + ' ' + p.degree + ' ' + p.field + ' ' + p.language + ' ' + (p.cost||'') + ' ' + (p.deadline||'');
        if (hay.toLowerCase().indexOf(search.toLowerCase()) === -1) return false;
      }
      return true;
    });

    var countEl = document.getElementById('catalogCount');
    if (countEl) countEl.textContent = 'Найдено: ' + list.length;
    var listEl = document.getElementById('catalogList');
    if (!listEl) return;

    if (!list.length) {
      listEl.innerHTML = '<div class="empty"><strong>Ничего не найдено</strong><p>Попробуйте ослабить фильтры.</p><button class="btn btn-primary" type="button" data-action="reset-filters">Сбросить фильтры</button></div>';
      return;
    }
    listEl.innerHTML = list.map(function(p) {
      var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
      return programCard(p, u);
    }).join('');
  }

  function resetCatalogFilters() {
    ['catalogSearch','filterDegree','filterField','filterLanguage','filterHsk','filterCity'].forEach(function(id){
      var el = document.getElementById(id); if(el) el.value = '';
    });
    var sch = document.getElementById('filterScholarship'); if(sch) sch.checked = false;
    renderCatalog();
  }

  function openDetail(id) {
    if (!state.allPrograms.find(function(p){ return p.id === id; })) return;
    state.currentProgramId = id;
    navigate('detail');
  }

  function renderDetail() {
    var container = document.getElementById('detailContent');
    if (!container) return;
    var p = state.allPrograms.find(function(pr){ return pr.id === state.currentProgramId; });
    if (!p) {
      container.innerHTML = '<div class="empty"><strong>Программа не найдена</strong><p>Вернитесь в каталог.</p><button class="btn btn-primary" type="button" data-nav="catalog">В каталог</button></div>';
      return;
    }
    var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
    var docs = (p.document_ids||[]).map(function(did){ return state.allDocuments.find(function(d){ return d.id === did; }); }).filter(Boolean);
    container.innerHTML = '<div class="card">' +
      '<div class="card-head"><div>' +
        '<h2 style="margin-bottom:4px">' + esc(u?u.name_ru:p.university_name) + '</h2>' +
        '<div class="muted">' + esc(DEGREE_LABEL[p.degree]||p.degree) + ' · ' + esc(FIELD_LABEL[p.field]||p.field) + ' · ' + esc(LANGUAGE_LABEL[p.language]||p.language) + '</div>' +
      '</div><span class="badge badge-demo">Информация с официального источника</span></div>' +
      '<div class="details-grid">' +
        '<div class="details-box"><h4>Основное</h4>' +
          '<p>Город: ' + esc(u?u.city:p.university_city) + '</p>' +
          '<p>Требуемый HSK: ' + esc(hskText(p.hsk_required)) + '</p>' +
          '<p>Стипендия: ' + (p.scholarship_available?'доступна':'не указана') + '</p>' +
          (p.deadline?'<p>Срок подачи: '+esc(p.deadline)+'</p>')+'' +
          (p.cost?'<p>Стоимость: '+esc(p.cost)+'</p>')+'' +
          (p.other?'<p>Прочее: '+esc(p.other)+'</p>')+'' +
        '</div>' +
        '<div class="details-box"><h4>Требования</h4>' +
          '<ul>' + (p.requirements||[]).map(function(r){ return '<li>'+esc(r)+'</li>'; }).join('') + '</ul>' +
        '</div>' +
        '<div class="details-box"><h4>Документы</h4>' +
          '<ul>' + docs.map(function(d){ return '<li>'+esc(d.title)+(d.mandatory?' *':'')+'</li>'; }).join('') + '</ul>' +
        '</div>' +
      '</div>' +
      '<p class="source">Источник: <a href="'+esc(p.source_url)+'" target="_blank" rel="noopener">'+esc(p.source_url)+'</a></p>' +
      '<p class="muted">'+esc(u?u.notes:'Данные перенесены с официальной страницы; экспертная проверка не проводилась.')+'</p>' +
      '<div class="status">Не проверено экспертом</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-primary" type="button" data-build-checklist="'+esc(p.id)+'">Собрать чек-лист</button>' +
        '<button class="btn" type="button" data-nav="catalog">В каталог</button>' +
        '<button class="btn" type="button" data-action="go-form">Изменить параметры</button></div></div>';
  }

  function computeRecommendations(profile) {
    if (!profile) return [];
    var userHsk = Number(profile.hsk) || 0;
    return state.allPrograms.filter(function(p) {
      if (profile.degree && p.degree !== profile.degree) return false;
      if (profile.field && p.field !== profile.field) return false;
      if (profile.language && p.language !== profile.language) return false;
      var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
      if (!u) return false;
      if (profile.city && profile.city !== 'any' && u.city !== profile.city) return false;
      if (profile.scholarship && !p.scholarship_available) return false;
      return true;
    }).map(function(p) {
      var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
      var reasons = [];
      var gaps = [];
      reasons.push('Уровень: '+(DEGREE_LABEL[p.degree]||p.degree));
      reasons.push('Направление: '+(FIELD_LABEL[p.field]||p.field));
      reasons.push('Язык: '+(LANGUAGE_LABEL[p.language]||p.language));
      if (profile.city && profile.city !== 'any') reasons.push('Город: '+(u?u.city:''));
      if (profile.scholarship) reasons.push('Стипендия доступна');
      if (p.hsk_required > userHsk) gaps.push('Не хватает HSK '+p.hsk_required+' (у вас '+(userHsk?'HSK '+userHsk:'HSK нет')+')');
      return { p:p, u:u, reasons:reasons, gaps:gaps };
    });
  }

  function recCard(r) {
    var p = r.p, u = r.u;
    return '<article class="card">' +
      '<div class="card-head"><div>' +
        '<h3>' + esc(u?u.name_ru:p.university_name) + '</h3>' +
        '<div class="muted">' + esc(DEGREE_LABEL[p.degree]||p.degree) + ' · ' + esc(FIELD_LABEL[p.field]||p.field) + ' · ' + esc(LANGUAGE_LABEL[p.language]||p.language) + ' · ' + esc(u?u.city:p.university_city) + '</div>' +
      '</div><span class="badge badge-demo">Информация с официального источника</span></div>' +
      '<div class="chips">' + r.reasons.map(function(x){ return '<span class="chip">'+esc(x)+'</span>'; }).join('') + '</div>' +
      (r.gaps.length?'<div class="gaps"><strong>Пробелы:</strong><ul>'+r.gaps.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>':'<p class="muted">Формальных пробелов по HSK не найдено.</p>') +
      '<p class="source">Источник: <a href="'+esc(p.source_url)+'" target="_blank" rel="noopener">'+esc(p.source_url)+'</a></p>' +
      '<div class="status">Не проверено экспертом</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-small" type="button" data-open-program="'+esc(p.id)+'">Подробнее</button>' +
        '<button class="btn btn-small btn-primary" type="button" data-build-checklist="'+esc(p.id)+'">Собрать чек-лист</button></div></article>';
  }

  function renderRecs() {
    var container = document.getElementById('recsContent');
    if (!container) return;
    if (!state.profile) {
      container.innerHTML = '<div class="empty"><strong>Сначала заполните анкету</strong><p>Подбор строится по уровню, направлению, языку и городу.</p><button class="btn btn-primary" type="button" data-action="go-form">Заполнить анкету</button></div>';
      return;
    }
    var recs = computeRecommendations(state.profile);
    var hskLabel = state.profile.hsk ? ('HSK '+state.profile.hsk) : 'HSK нет';
    var summary = '<div class="notice">Профиль: '+esc(DEGREE_LABEL[state.profile.degree]||state.profile.degree)+', '+esc(FIELD_LABEL[state.profile.field]||state.profile.field)+', '+esc(LANGUAGE_LABEL[state.profile.language]||state.profile.language)+', '+esc(hskLabel)+', город: '+esc(state.profile.city==='any'?'любой':state.profile.city)+', стипендия: '+(state.profile.scholarship?'да':'не важна')+'</div>';
    if (!recs.length) {
      container.innerHTML = summary + '<div class="empty"><strong>Точного совпадения нет</strong><p>Попробуйте изменить параметры: другой город, направление или язык обучения.</p><div class="actions" style="justify-content:center"><button class="btn btn-primary" type="button" data-action="edit-profile">Изменить параметры</button><button class="btn" type="button" data-action="show-all">Показать весь каталог</button></div></div>';
      return;
    }
    container.innerHTML = summary + '<p class="muted">Найдено программ: '+recs.length+'. Это формальное совпадение по параметрам, а не экспертная рекомендация.</p><div class="card-list">'+recs.map(recCard).join('')+'</div>';
  }


  function ensureChecklist(programId) {
    var p = state.allPrograms.find(function(pr){ return pr.id === programId; });
    if (!p) return null;
    var cl = state.checklist;
    if (!cl || cl.programId !== programId) {
      cl = { programId: programId, items: (p.document_ids||[]).map(function(did){ return { docId: did, done: false }; }) };
      state.checklist = cl;
      storeSet('ck_checklist', cl);
    } else {
      var map = {};
      (cl.items||[]).forEach(function(it){ map[it.docId] = it; });
      cl.items = (p.document_ids||[]).map(function(did){ return map[did] ? { docId: did, done: !!map[did].done } : { docId: did, done: false }; });
      state.checklist = cl;
      storeSet('ck_checklist', cl);
    }
    return cl;
  }

  function renderChecklist() {
    var container = document.getElementById('checklistContent');
    if (!container) return;
    var programId = (state.checklist && state.checklist.programId) || state.currentProgramId;
    if (!programId || !state.allPrograms.find(function(p){ return p.id === programId; })) {
      container.innerHTML = '<div class="empty"><strong>Чек-лист пока не собран</strong><p>Выберите программу в каталоге или в подборе и нажмите «Собрать чек-лист».</p><div class="actions" style="justify-content:center"><button class="btn btn-primary" type="button" data-nav="catalog">В каталог</button><button class="btn" type="button" data-action="go-form">Подобрать программу</button></div></div>';
      return;
    }
    var cl = ensureChecklist(programId);
    var p = state.allPrograms.find(function(pr){ return pr.id === programId; });
    var u = state.allUniversities.find(function(u){ return u.id === p.university_id; });
    var docs = (p.document_ids||[]).map(function(did){ return state.allDocuments.find(function(d){ return d.id === did; }); }).filter(Boolean);
    var doneCount = (cl.items||[]).filter(function(it){ return it.done; }).length;
    var total = cl.items ? cl.items.length : 0;
    var percent = total ? Math.round(doneCount/total*100) : 0;
    var gaps = [];
    (cl.items||[]).forEach(function(it){ if(!it.done){ var d=state.allDocuments.find(function(dd){return dd.id===it.docId;}); if(d) gaps.push(d.title); } });
    if (state.profile) { var uh = Number(state.profile.hsk)||0; if(p.hsk_required>uh) gaps.push('Не хватает HSK '+p.hsk_required+' (у вас '+(uh?'HSK '+uh:'HSK нет')+')'); }
    var docsHtml = docs.map(function(d) {
      var item = cl.items ? cl.items.find(function(it){ return it.docId===d.id; }) : null;
      var done = item ? item.done : false;
      return '<label class="check-item '+(done?'done':'')+'">' +
        '<input type="checkbox" data-doc-id="'+esc(d.id)+'" '+(done?'checked':'')+'>' +
        '<span><span class="doc-title">'+esc(d.title)+(d.mandatory?' *':'')+'</span><span class="doc-desc">'+esc(d.description)+'</span><span class="source">Источник: <a href="'+esc(d.source_url)+'" target="_blank" rel="noopener">'+esc(d.source_url)+'</a></span></span></label>';
    }).join('');
    container.innerHTML = '<div class="card">' +
      '<div class="card-head"><div>' +
        '<h3>' + esc(u?u.name_ru:p.university_name) + '</h3>' +
        '<div class="muted">' + esc(DEGREE_LABEL[p.degree]||p.degree) + ' · ' + esc(FIELD_LABEL[p.field]||p.field) + ' · ' + esc(LANGUAGE_LABEL[p.language]||p.language) + '</div>' +
      '</div><span class="badge badge-demo">Информация с официального источника</span></div>' +
      '<p style="margin-top:8px">Выполнено: <strong>' + doneCount + ' из ' + total + '</strong></p>' +
      '<div class="progress"><div style="width:'+percent+'%"></div></div>' +
      '<div>' + docsHtml + '</div>' +
      '<div class="gaps"><strong>Чего не хватает:</strong>' +
        (gaps.length?'<ul>'+gaps.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'<p style="margin:6px 0 0">Явных пробелов не найдено. Проверьте требования на официальном сайте.</p>') +
      '</div>' +
      '<p class="source">Источник программы: <a href="'+esc(p.source_url)+'" target="_blank" rel="noopener">'+esc(p.source_url)+'</a></p>' +
      '<div class="status">Не проверено экспертом</div>' +
      '<div class="card-actions">' +
        '<button class="btn" type="button" data-open-program="'+esc(p.id)+'">К программе</button>' +
        '<button class="btn" type="button" data-action="go-catalog">В каталог</button>' +
        '<button class="btn" type="button" data-action="go-form">Изменить параметры</button></div></div>';
  }

  function toggleDoc(docId, done) {
    if (!state.checklist) return;
    var item = state.checklist.items ? state.checklist.items.find(function(it){ return it.docId===docId; }) : null;
    if (!item) return;
    item.done = !!done;
    storeSet('ck_checklist', state.checklist);
    renderChecklist();
  }

  function buildChecklist(id) {
    if (!state.allPrograms.find(function(p){ return p.id===id; })) return;
    state.currentProgramId = id;
    ensureChecklist(id);
    navigate('checklist');
  }

  function renderFaq() {
    var listEl = document.getElementById('faqList');
    var searchEl = document.getElementById('faqSearch');
    if (!listEl) return;
    var q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    var list = state.allFaq.filter(function(item){
      if (!q) return true;
      return (item.question+' '+item.answer).toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) {
      listEl.innerHTML = '<div class="empty"><strong>Ничего не найдено</strong><p>Попробуйте другой запрос.</p><button class="btn btn-primary" type="button" data-action="reset-faq">Сбросить поиск</button></div>';
      return;
    }
    listEl.innerHTML = list.map(function(item){
      return '<details class="faq-item"><summary>'+esc(item.question)+'</summary><p>'+esc(item.answer)+'</p><div class="faq-meta">Источник: <a href="'+esc(item.source_url)+'" target="_blank" rel="noopener">'+esc(item.source_url)+'</a></div></details>';
    }).join('');
  }

  function resetFaqSearch() { var el=document.getElementById('faqSearch'); if(el) el.value=''; renderFaq(); }

  function renderFeedback() {
    var form = document.getElementById('feedbackForm');
    var thanks = document.getElementById('feedbackThanks');
    var err = document.getElementById('fbError');
    if (form) form.classList.remove('hidden');
    if (thanks) thanks.classList.add('hidden');
    if (err) err.textContent = '';
  }


  function openResetModal() { var m=document.getElementById('resetModal'); if(m) m.classList.remove('hidden'); }
  function closeResetModal() { var m=document.getElementById('resetModal'); if(m) m.classList.add('hidden'); }

  function confirmReset() {
    localStorage.removeItem('ck_profile');
    localStorage.removeItem('ck_checklist');
    state.profile = null;
    state.checklist = null;
    state.currentProgramId = null;
    state.screenStack = [];
    closeResetModal();
    state.currentScreen = 'home';
    renderScreen();
    showToast('Данные сброшены');
  }

  function handleAction(action) {
    switch(action) {
      case 'start-form': case 'go-form': case 'edit-profile': navigate('form'); break;
      case 'go-catalog': case 'show-all': navigate('catalog'); break;
      case 'go-faq': navigate('faq'); break;
      case 'go-feedback': navigate('feedback'); break;
      case 'go-home': navigate('home'); break;
      case 'back': goBack(); break;
      case 'reset-filters': resetCatalogFilters(); break;
      case 'reset-faq': resetFaqSearch(); break;
      case 'open-reset': openResetModal(); break;
      case 'cancel-reset': closeResetModal(); break;
      case 'confirm-reset': confirmReset(); break;
    }
  }

  function prefillForm() {
    if (!state.profile) return;
    var p = state.profile;
    var deg=document.getElementById('profileDegree'); if(deg) deg.value=p.degree||'';
    var fld=document.getElementById('profileField'); if(fld) fld.value=p.field||'';
    var lng=document.getElementById('profileLanguage'); if(lng) lng.value=p.language||'';
    var hsk=document.getElementById('profileHsk'); if(hsk) hsk.value=String(p.hsk||0);
    var city=document.getElementById('profileCity'); if(city) city.value=p.city||'any';
    var sch=document.getElementById('profileScholarship'); if(sch) sch.checked=!!p.scholarship;
    var err=document.getElementById('formError'); if(err) err.textContent='';
  }

  document.addEventListener('click', function(e) {
    console.log('Click:', e.target);
    var navEl = e.target.closest('[data-nav]');
    if (navEl) { e.preventDefault(); navigate(navEl.getAttribute('data-nav')); return; }
    var actionEl = e.target.closest('[data-action]');
    if (actionEl) { e.preventDefault(); handleAction(actionEl.getAttribute('data-action')); return; }
    var openEl = e.target.closest('[data-open-program]');
    if (openEl) { e.preventDefault(); openDetail(openEl.getAttribute('data-open-program')); return; }
    var buildEl = e.target.closest('[data-build-checklist]');
    if (buildEl) { e.preventDefault(); buildChecklist(buildEl.getAttribute('data-build-checklist')); return; }
  });

  document.addEventListener('change', function(e) {
    if (e.target && e.target.matches('input[data-doc-id]')) { toggleDoc(e.target.getAttribute('data-doc-id'), e.target.checked); }
  });

  var profileForm = document.getElementById('profileForm');
  if (profileForm) {
    profileForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var degree = document.getElementById('profileDegree').value;
      var field = document.getElementById('profileField').value;
      var language = document.getElementById('profileLanguage').value;
      var hsk = document.getElementById('profileHsk').value;
      var city = document.getElementById('profileCity').value;
      var scholarship = document.getElementById('profileScholarship').checked;
      var err = document.getElementById('formError');
      var errors = [];
      if (!degree) errors.push('Выберите уровень образования.');
      if (!field) errors.push('Выберите направление.');
      if (!language) errors.push('Выберите язык обучения.');
      if (errors.length) { err.innerHTML = errors.join('<br>'); return; }
      err.textContent = '';
      state.profile = { degree:degree, field:field, language:language, hsk:Number(hsk)||0, city:city||'any', scholarship:!!scholarship, createdAt:new Date().toISOString() };
      storeSet('ck_profile', state.profile);
      navigate('recs');
    });
  }

  var feedbackForm = document.getElementById('feedbackForm');
  if (feedbackForm) {
    feedbackForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var usefulness = document.getElementById('fbUsefulness').value;
      var clarity = document.getElementById('fbClarity').value;
      var comment = document.getElementById('fbComment').value.trim();
      var err = document.getElementById('fbError');
      var errors = [];
      if (!usefulness) errors.push('Поставьте оценку полезности.');
      if (!clarity) errors.push('Поставьте оценку понятности.');
      if (errors.length) { err.innerHTML = errors.join('<br>'); return; }
      err.textContent = '';
      // Обратная связь сохраняется локально (без сервера)
          storeSet('ck_feedback', {usefulness:Number(usefulness), clarity:Number(clarity), comment:comment, ts:new Date().toISOString()});
          feedbackForm.classList.add('hidden');
          var thanks = document.getElementById('feedbackThanks');
          if (thanks) thanks.classList.remove('hidden');
    });
  }

  ['catalogSearch','filterDegree','filterField','filterLanguage','filterHsk','filterCity','filterScholarship'].forEach(function(id){
    var el = document.getElementById(id);
    if (el) { el.addEventListener('input', renderCatalog); el.addEventListener('change', renderCatalog); }
  });

  var faqSearch = document.getElementById('faqSearch');
  if (faqSearch) faqSearch.addEventListener('input', renderFaq);

  // Экспорт
  var exportBtn = document.querySelector('[data-action="export-data"]');
  if (exportBtn) {
    exportBtn.addEventListener('click', function() {
      var exportData = {programs:state.allPrograms, universities:state.allUniversities, documents:state.allDocuments, faq:state.allFaq};
      var blob = new Blob([JSON.stringify(exportData, null, 2)], {type:'application/json'});
        var blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href=url; a.download='chinapath_export.json'; a.click();
        URL.revokeObjectURL(url);
        showToast('Данные экспортированы');
      }).catch(function(){ showToast('Ошибка экспорта'); });
    });
  }

  // Импорт
  var importFile = document.getElementById('importFile');
  if (importFile) {
    importFile.addEventListener('change', function(e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function(ev) {
        try {
          var data = JSON.parse(ev.target.result);
          // Импорт для GitHub Pages: просто перезагружаем страницу с новыми данными
            showToast('Для импорта данных замените JSON-файлы в папке data/');
            });
        } catch(err) { showToast('Неверный формат JSON'); }
      };
      reader.readAsText(file);
      importFile.value = '';
    });
  }


  function populateCityFilter() {
    var cities = {};
    state.allUniversities.forEach(function(u) { cities[u.city] = true; });
    var sel = document.getElementById('filterCity');
    var profSel = document.getElementById('profileCity');
    if (!sel) return;
    Object.keys(cities).sort().forEach(function(city) {
      var opt = document.createElement('option'); opt.value = city; opt.textContent = city;
      sel.appendChild(opt);
    });
    if (profSel) {
      Object.keys(cities).sort().forEach(function(city) {
        var opt = document.createElement('option'); opt.value = city; opt.textContent = city;
        profSel.appendChild(opt);
      });
    }
  }

  function loadData() {
    var loadAll = Promise.all([
      fetch('data/programs.json').then(function(r){ return r.json(); }),
      fetch('data/universities.json').then(function(r){ return r.json(); }),
      fetch('data/documents.json').then(function(r){ return r.json(); }),
      fetch('data/faq.json').then(function(r){ return r.json(); })
    ]);
    loadAll.then(function(results) {
      console.log('Data loaded:', results.length);
      state.allPrograms = results[0] || [];
      state.allUniversities = results[1] || [];
      state.allDocuments = results[2] || [];
      state.allFaq = results[3] || [];
      populateCityFilter();
      renderScreen();
    }).catch(function(err) {
      console.error('Ошибка загрузки данных:', err);
      document.getElementById('catalogCount') && (document.getElementById('catalogCount').textContent = 'Ошибка загрузки данных');
    });
  }

  loadData();
})();
