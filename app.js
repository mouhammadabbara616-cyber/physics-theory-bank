const STORAGE_KEY = 'physics_theory_bank_v2';
const USER_ANSWERS_KEY = 'physics_theory_user_answers_v1';
const THEME_KEY = 'physics_theory_theme_v1';

let state = {
  questions: [],
  userAnswers: {},
  search: '',
  branch: 'all',
  type: 'all',
  difficulty: 'all',
  status: 'all',
  allAnswersVisible: false,
  expandedIds: new Set(),
  deleteTargetId: null,
  fcIndex: 0,
  fcList: [],
  fcRevealed: false
};

function loadQuestions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        state.questions = parsed;
        return;
      }
    }
  } catch (e) {}
  state.questions = JSON.parse(JSON.stringify(INITIAL_QUESTIONS));
}

function saveQuestions() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.questions)); } catch (e) {}
}

function loadUserAnswers() {
  try {
    const raw = localStorage.getItem(USER_ANSWERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') state.userAnswers = parsed;
    }
  } catch (e) {}
}

function saveUserAnswers() {
  try { localStorage.setItem(USER_ANSWERS_KEY, JSON.stringify(state.userAnswers)); } catch (e) {}
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') applyTheme(saved);
  } catch (e) {}
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('btnTheme').textContent = theme === 'dark' ? '☀️' : '🌙';
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBranchPills() {
  const branches = Array.from(new Set(state.questions.map(q => q.branch)));
  const pillsEl = document.getElementById('branchPills');
  pillsEl.innerHTML = `<button class="pill ${state.branch === 'all' ? 'active' : ''}" data-branch="all">كل الدروس</button>` +
    branches.map(b => `<button class="pill ${state.branch === b ? 'active' : ''}" data-branch="${escapeHtml(b)}">${escapeHtml(b)}</button>`).join('');
}

function getFilteredQuestions() {
  const q = state.search.trim().toLowerCase();
  return state.questions.filter(item => {
    if (state.branch !== 'all' && item.branch !== state.branch) return false;
    if (state.type !== 'all' && item.type !== state.type) return false;
    if (state.difficulty !== 'all' && item.difficulty !== state.difficulty) return false;
    if (state.status === 'mastered' && !item.mastered) return false;
    if (state.status === 'unmastered' && item.mastered) return false;
    if (state.status === 'bookmarked' && !item.bookmarked) return false;
    if (q) {
      const hay = (item.question + ' ' + item.answer + ' ' + (item.formula || '') + ' ' + (item.given || '') + ' ' + item.branch + ' ' + item.type).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderStats() {
  const total = state.questions.length;
  const mastered = state.questions.filter(q => q.mastered).length;
  const bookmarked = state.questions.filter(q => q.bookmarked).length;
  const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;

  document.getElementById('statTotal').textContent = total;
  document.getElementById('statMastered').textContent = mastered;
  document.getElementById('statBookmarked').textContent = bookmarked;
  document.getElementById('statPercent').textContent = percent + '%';
  document.getElementById('progressBar').style.width = percent + '%';
}

function diffClass(diff) {
  if (diff === 'سهل') return 'badge-easy';
  if (diff === 'متقدم') return 'badge-hard';
  return 'badge-medium';
}

function renderQuestions() {
  renderStats();
  renderBranchPills();
  const list = getFilteredQuestions();
  const container = document.getElementById('questionsList');
  document.getElementById('resultsCount').textContent = `عرض ${list.length} من أصل ${state.questions.length} سؤال`;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p style="font-size:1.1rem; font-weight:700; margin-bottom:6px;">لا توجد أسئلة مطابقة لخيارات البحث الحالية</p>
        <p style="font-size:0.88rem;">جرّب تغيير الفلاتر أو أضف سؤالاً نظرياً جديداً من الزر بالأعلى.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(item => {
    const isVisible = state.allAnswersVisible || state.expandedIds.has(item.id);
    const userAns = state.userAnswers[item.id] || '';
    return `
      <article class="q-card ${item.mastered ? 'mastered' : ''}" data-id="${escapeHtml(item.id)}">
        <div class="q-meta">
          <div class="badges">
            <span class="badge badge-branch">${escapeHtml(item.branch)}</span>
            <span class="badge badge-type">${escapeHtml(item.type)}</span>
            <span class="badge ${diffClass(item.difficulty)}">${escapeHtml(item.difficulty)}</span>
          </div>
          <div class="card-icons">
            <button class="icon-btn ${item.bookmarked ? 'bookmarked' : ''}" data-action="bookmark" title="حفظ في المفضلة">★</button>
            <button class="icon-btn ${item.mastered ? 'mastered-active' : ''}" data-action="master" title="تمت مراجعته">✓</button>
            <button class="icon-btn" data-action="edit" title="تعديل السؤال">✎</button>
            <button class="icon-btn" data-action="delete" title="حذف السؤال">🗑</button>
          </div>
        </div>

        ${item.given ? `<div class="q-given">${escapeHtml(item.given)}</div>` : ''}
        <div class="q-title">${escapeHtml(item.question)}</div>

        <div class="user-answer-wrap">
          <div class="user-answer-header">
            <span>اكتب إجابتك لتختبر نفسك:</span>
            ${userAns ? `<button type="button" class="clear-answer-btn" data-action="clear-user-answer">مسح</button>` : ''}
          </div>
          <textarea
            class="user-answer-input"
            data-role="user-answer"
            placeholder="اكتب جوابك أو خطوات الاستنتاج هنا ثم قارنها بالإجابة النموذجية..."
          >${escapeHtml(userAns)}</textarea>
        </div>

        <div class="q-answer-box ${isVisible ? 'visible' : ''}">
          <span class="answer-label">الإجابة النموذجية:</span>
          <div>${escapeHtml(item.answer)}</div>
          ${item.formula ? `<div class="q-formula">${escapeHtml(item.formula)}</div>` : ''}
        </div>

        <div class="q-footer">
          <button class="btn btn-sm" data-action="toggle-answer">
            ${isVisible ? 'إخفاء الإجابة' : 'عرض الإجابة والمقارنة'}
          </button>
          <span style="font-size:0.78rem; color: var(--text-muted);">
            ${item.mastered ? 'تمت المراجعة ✓' : 'قيد المراجعة'}
          </span>
        </div>
      </article>
    `;
  }).join('');
}

function openQuestionModal(item = null) {
  document.getElementById('formError').style.display = 'none';
  if (item) {
    document.getElementById('modalTitle').textContent = 'تعديل السؤال النظري';
    document.getElementById('editId').value = item.id;
    document.getElementById('inputQuestion').value = item.question;
    document.getElementById('inputAnswer').value = item.answer;
    document.getElementById('inputBranch').value = item.branch;
    document.getElementById('inputType').value = item.type;
    document.getElementById('inputDifficulty').value = item.difficulty;
    document.getElementById('inputFormula').value = item.formula || '';
  } else {
    document.getElementById('modalTitle').textContent = 'إضافة سؤال نظري جديد';
    document.getElementById('questionForm').reset();
    document.getElementById('editId').value = '';
    if (state.branch !== 'all') {
      document.getElementById('inputBranch').value = state.branch;
    }
  }
  document.getElementById('questionModal').classList.add('open');
  document.getElementById('inputQuestion').focus();
}

function closeQuestionModal() { document.getElementById('questionModal').classList.remove('open'); }
function openDeleteModal(id) { state.deleteTargetId = id; document.getElementById('deleteModal').classList.add('open'); }
function closeDeleteModal() { state.deleteTargetId = null; document.getElementById('deleteModal').classList.remove('open'); }

function openFlashcards() {
  const list = getFilteredQuestions();
  if (list.length === 0) {
    showToast('لا توجد أسئلة متاحة للمراجعة وفق الفلاتر الحالية');
    return;
  }
  state.fcList = list;
  state.fcIndex = 0;
  state.fcRevealed = false;
  renderFlashcard();
  document.getElementById('flashcardModal').classList.add('open');
}

function renderFlashcard() {
  const item = state.fcList[state.fcIndex];
  if (!item) return;
  document.getElementById('fcCounter').textContent = `${state.fcIndex + 1} / ${state.fcList.length}`;
  document.getElementById('fcBadges').innerHTML = `
    <span class="badge badge-branch">${escapeHtml(item.branch)}</span>
    <span class="badge badge-type">${escapeHtml(item.type)}</span>
    <span class="badge ${diffClass(item.difficulty)}">${escapeHtml(item.difficulty)}</span>
  `;
  document.getElementById('fcQuestion').textContent = item.given ? `${item.question}\n\n${item.given}` : item.question;
  document.getElementById('fcUserAnswer').value = state.userAnswers[item.id] || '';
  document.getElementById('fcAnswer').textContent = item.answer;
  const formulaEl = document.getElementById('fcFormula');
  if (item.formula) {
    formulaEl.textContent = item.formula;
    formulaEl.style.display = 'block';
  } else {
    formulaEl.style.display = 'none';
  }
  document.getElementById('fcAnswerWrap').style.display = state.fcRevealed ? 'block' : 'none';
  document.getElementById('btnFcReveal').textContent = state.fcRevealed ? 'إخفاء الإجابة النموذجية' : 'إظهار الإجابة النموذجية للمقارنة';
  document.getElementById('btnFcBookmark').textContent = item.bookmarked ? '★ في المفضلة' : '☆ إضافة للمفضلة';
  document.getElementById('btnFcMaster').textContent = item.mastered ? '✓ تمت المراجعة' : '✓ فهمت السؤال';
}

function closeFlashcards() {
  document.getElementById('flashcardModal').classList.remove('open');
  renderQuestions();
}

document.getElementById('searchInput').addEventListener('input', e => { state.search = e.target.value; renderQuestions(); });
document.getElementById('filterType').addEventListener('change', e => { state.type = e.target.value; renderQuestions(); });
document.getElementById('filterDiff').addEventListener('change', e => { state.difficulty = e.target.value; renderQuestions(); });
document.getElementById('filterStatus').addEventListener('change', e => { state.status = e.target.value; renderQuestions(); });

document.getElementById('branchPills').addEventListener('click', e => {
  const btn = e.target.closest('.pill');
  if (!btn) return;
  state.branch = btn.dataset.branch;
  renderQuestions();
});

document.getElementById('btnToggleAllAnswers').addEventListener('click', () => {
  state.allAnswersVisible = !state.allAnswersVisible;
  if (!state.allAnswersVisible) state.expandedIds.clear();
  document.getElementById('btnToggleAllAnswers').textContent = state.allAnswersVisible ? 'إخفاء جميع الإجابات' : 'إظهار جميع الإجابات';
  renderQuestions();
});

document.getElementById('btnResetFilters').addEventListener('click', () => {
  state.search = '';
  state.branch = 'all';
  state.type = 'all';
  state.difficulty = 'all';
  state.status = 'all';
  document.getElementById('searchInput').value = '';
  document.getElementById('filterType').value = 'all';
  document.getElementById('filterDiff').value = 'all';
  document.getElementById('filterStatus').value = 'all';
  renderQuestions();
});

document.getElementById('questionsList').addEventListener('input', e => {
  if (e.target.dataset.role !== 'user-answer') return;
  const card = e.target.closest('.q-card');
  if (!card) return;
  const id = card.dataset.id;
  const val = e.target.value;
  if (val) state.userAnswers[id] = val;
  else delete state.userAnswers[id];
  saveUserAnswers();
});

document.getElementById('questionsList').addEventListener('click', e => {
  const actionBtn = e.target.closest('[data-action]');
  if (!actionBtn) return;
  const card = actionBtn.closest('.q-card');
  if (!card) return;
  const id = card.dataset.id;
  const item = state.questions.find(q => q.id === id);
  if (!item) return;

  const action = actionBtn.dataset.action;
  if (action === 'toggle-answer') {
    if (state.expandedIds.has(id)) state.expandedIds.delete(id);
    else state.expandedIds.add(id);
    renderQuestions();
  } else if (action === 'clear-user-answer') {
    delete state.userAnswers[id];
    saveUserAnswers();
    renderQuestions();
  } else if (action === 'bookmark') {
    item.bookmarked = !item.bookmarked;
    saveQuestions();
    renderQuestions();
    showToast(item.bookmarked ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة');
  } else if (action === 'master') {
    item.mastered = !item.mastered;
    saveQuestions();
    renderQuestions();
    showToast(item.mastered ? 'أحسنت! تم تحديد السؤال كمُراجَع' : 'تمت إعادة السؤال لقائمة المراجعة');
  } else if (action === 'edit') {
    openQuestionModal(item);
  } else if (action === 'delete') {
    openDeleteModal(id);
  }
});

document.getElementById('btnAddQuestion').addEventListener('click', () => openQuestionModal());
document.getElementById('btnCloseModal').addEventListener('click', closeQuestionModal);
document.getElementById('btnCancelModal').addEventListener('click', closeQuestionModal);

document.getElementById('questionForm').addEventListener('submit', e => {
  e.preventDefault();
  const question = document.getElementById('inputQuestion').value.trim();
  const answer = document.getElementById('inputAnswer').value.trim();
  if (!question || !answer) {
    document.getElementById('formError').style.display = 'block';
    return;
  }

  const editId = document.getElementById('editId').value;
  const payload = {
    question,
    answer,
    branch: document.getElementById('inputBranch').value.trim() || 'درس جديد',
    type: document.getElementById('inputType').value,
    difficulty: document.getElementById('inputDifficulty').value,
    formula: document.getElementById('inputFormula').value.trim()
  };

  if (editId) {
    const idx = state.questions.findIndex(q => q.id === editId);
    if (idx !== -1) {
      state.questions[idx] = { ...state.questions[idx], ...payload };
      showToast('تم تحديث السؤال بنجاح');
    }
  } else {
    state.questions.unshift({
      id: 'q-' + Date.now(),
      ...payload,
      mastered: false,
      bookmarked: false
    });
    showToast('تمت إضافة السؤال إلى البنك بنجاح');
  }

  saveQuestions();
  closeQuestionModal();
  renderQuestions();
});

document.getElementById('btnCloseDelete').addEventListener('click', closeDeleteModal);
document.getElementById('btnCancelDelete').addEventListener('click', closeDeleteModal);
document.getElementById('btnConfirmDelete').addEventListener('click', () => {
  if (state.deleteTargetId) {
    state.questions = state.questions.filter(q => q.id !== state.deleteTargetId);
    delete state.userAnswers[state.deleteTargetId];
    saveQuestions();
    saveUserAnswers();
    renderQuestions();
    showToast('تم حذف السؤال');
  }
  closeDeleteModal();
});

document.getElementById('btnFlashcards').addEventListener('click', openFlashcards);
document.getElementById('btnCloseFc').addEventListener('click', closeFlashcards);
document.getElementById('fcUserAnswer').addEventListener('input', e => {
  const item = state.fcList[state.fcIndex];
  if (!item) return;
  const val = e.target.value;
  if (val) state.userAnswers[item.id] = val;
  else delete state.userAnswers[item.id];
  saveUserAnswers();
});
document.getElementById('btnFcClearAnswer').addEventListener('click', () => {
  const item = state.fcList[state.fcIndex];
  if (!item) return;
  delete state.userAnswers[item.id];
  saveUserAnswers();
  document.getElementById('fcUserAnswer').value = '';
});
document.getElementById('btnFcReveal').addEventListener('click', () => { state.fcRevealed = !state.fcRevealed; renderFlashcard(); });
document.getElementById('btnFcNext').addEventListener('click', () => {
  if (state.fcList.length === 0) return;
  state.fcIndex = (state.fcIndex + 1) % state.fcList.length;
  state.fcRevealed = false;
  renderFlashcard();
});
document.getElementById('btnFcPrev').addEventListener('click', () => {
  if (state.fcList.length === 0) return;
  state.fcIndex = (state.fcIndex - 1 + state.fcList.length) % state.fcList.length;
  state.fcRevealed = false;
  renderFlashcard();
});
document.getElementById('btnFcBookmark').addEventListener('click', () => {
  const item = state.fcList[state.fcIndex];
  if (!item) return;
  item.bookmarked = !item.bookmarked;
  saveQuestions();
  renderFlashcard();
});
document.getElementById('btnFcMaster').addEventListener('click', () => {
  const item = state.fcList[state.fcIndex];
  if (!item) return;
  item.mastered = !item.mastered;
  saveQuestions();
  renderFlashcard();
});

document.getElementById('btnExport').addEventListener('click', () => {
  const dataStr = JSON.stringify(state.questions, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'physics-theory-questions.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('تم تصدير ملف الأسئلة بصيغة JSON');
});

document.getElementById('btnImport').addEventListener('click', () => document.getElementById('fileImport').click());

document.getElementById('fileImport').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (!Array.isArray(imported)) throw new Error('Invalid');
      const valid = imported.filter(x => x && x.question && x.answer).map((x, idx) => ({
        id: x.id || ('imp-' + Date.now() + '-' + idx),
        branch: x.branch || 'الدرس الأول: كمية الحركة والدفع',
        type: x.type || 'تعريف',
        difficulty: x.difficulty || 'متوسط',
        given: x.given ? String(x.given) : '',
        question: String(x.question),
        answer: String(x.answer),
        formula: x.formula ? String(x.formula) : '',
        mastered: Boolean(x.mastered),
        bookmarked: Boolean(x.bookmarked)
      }));
      if (valid.length === 0) throw new Error('Empty');
      state.questions = [...valid, ...state.questions];
      saveQuestions();
      renderQuestions();
      showToast(`تم استيراد ${valid.length} سؤال بنجاح`);
    } catch (err) {
      showToast('صيغة الملف غير صالحة، يرجى اختيار ملف JSON صحيح');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

document.getElementById('btnPrint').addEventListener('click', () => window.print());

document.getElementById('btnTheme').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

['questionModal', 'deleteModal', 'flashcardModal'].forEach(id => {
  document.getElementById(id).addEventListener('click', e => {
    if (e.target.id === id) {
      e.target.classList.remove('open');
      if (id === 'flashcardModal') renderQuestions();
    }
  });
});

loadTheme();
loadQuestions();
loadUserAnswers();
renderQuestions();
