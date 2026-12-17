/* زراعة دمنهور — تطبيق الطالب
   بيانات المنهج من اللائحة الداخلية الرسمية (كلية الزراعة – جامعة دمنهور، 2025). */

const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const LEVELS = { '1': 'الفرقة الأولى', '2': 'الفرقة الثانية', '3': 'الفرقة الثالثة', '4': 'الفرقة الرابعة' };
const DEPTS = [
  { code: '01', name: 'الموارد الطبيعية والهندسة الزراعية' },
  { code: '02', name: 'الاقتصاد والإرشاد الزراعي والتنمية الريفية' },
  { code: '03', name: 'علوم وتكنولوجيا الأغذية والألبان' },
  { code: '04', name: 'أمراض النبات' },
  { code: '05', name: 'الإنتاج الحيواني والداجني' },
  { code: '06', name: 'وقاية النبات' },
  { code: '07', name: 'البساتين' },
  { code: '08', name: 'المحاصيل' }
];
const ROLES = ['أستاذ', 'أستاذ مساعد', 'مدرس', 'مدرس مساعد', 'معيد', 'فني/إداري'];

const KEY = 'zra3a.state.v1';
const DEFAULTS = {
  profile: { level: '1', program: null, termStart: '', termEnd: '', studentNo: '', group: '', bylaw: 'new', onboarded: false },
  sessions: [],
  attendance: {},
  staff: [],
  books: {},
  settings: { reminderMin: 15, notify: false, lastNotified: '' }
};

let S = load();
let CUR = null;
let EX = null;
let TH = null;
let TT = null;
let BK = null;
let CUR_INDEX = new Map();
let ui = { view: 'today', day: todayIdx(), level: '1', sem: '1', program: null, search: '', dept: '', theory: null };

/* ---------------- storage ---------------- */
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    const out = Object.assign(structuredClone(DEFAULTS), parsed, {
      profile: Object.assign({}, DEFAULTS.profile, parsed.profile || {}),
      settings: Object.assign({}, DEFAULTS.settings, parsed.settings || {})
    });
    if (out.profile.group && !validGroup(out.profile.group)) out.profile.group = '';
    return out;
  } catch (e) { return structuredClone(DEFAULTS); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('مش قادر أحفظ على الموبايل'); }
}
function uid() { return Math.random().toString(36).slice(2, 9); }

/* ---------------- helpers ---------------- */
function validGroup(v) { return ['A', 'B', 'C', 'D', 'E'].includes(String(v || '').toUpperCase()); }
function todayIdx() { return (new Date().getDay() + 1) % 7; }
function iso(d) { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function fmtDate(d) { return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }
function fmtTime(t) {
  const [h, m] = t.split(':').map(Number);
  const ap = h < 12 ? 'ص' : 'م';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`;
}
function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function $(sel, root = document) { return root.querySelector(sel); }
function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, 2400);
}

/* ---------------- curriculum ---------------- */
async function loadCurriculum() {
  let data = null;
  try {
    const res = await fetch('curriculum.json', { cache: 'no-cache' });
    data = await res.json();
    localStorage.setItem('zra3a.curriculum', JSON.stringify(data));
  } catch (e) {
    const cached = localStorage.getItem('zra3a.curriculum');
    if (cached) data = JSON.parse(cached);
  }
  CUR = data;
  CUR_INDEX = new Map();
  if (!CUR) return;
  const all = [];
  ['1', '2'].forEach(lv => ['1', '2', 'elective'].forEach(k => (CUR.shared[lv][k] || []).forEach(c => all.push(Object.assign({ level: lv, sem: k, program: null }, c)))));
  Object.values(CUR.programs).forEach(p => ['3', '4'].forEach(lv => ['1', '2', 'elective'].forEach(k =>
    (p.levels[lv][k] || []).forEach(c => all.push(Object.assign({ level: lv, sem: k, program: p.name }, c))))));
  all.forEach(c => { if (!CUR_INDEX.has(c.code)) CUR_INDEX.set(c.code, c); });
}
async function loadExams() {
  try {
    const res = await fetch('exams.json', { cache: 'no-cache' });
    EX = await res.json();
    localStorage.setItem('zra3a.exams', JSON.stringify(EX));
  } catch (e) {
    const cached = localStorage.getItem('zra3a.exams');
    if (cached) EX = JSON.parse(cached);
  }
}

async function loadTimetable() {
  try {
    const res = await fetch('timetable.json', { cache: 'no-cache' });
    TT = await res.json();
    localStorage.setItem('zra3a.timetable', JSON.stringify(TT));
  } catch (e) {
    const cached = localStorage.getItem('zra3a.timetable');
    if (cached) TT = JSON.parse(cached);
  }
}
async function loadBooks() {
  try {
    const res = await fetch('books.json', { cache: 'no-cache' });
    BK = await res.json();
    localStorage.setItem('zra3a.books', JSON.stringify(BK));
  } catch (e) {
    const cached = localStorage.getItem('zra3a.books');
    if (cached) BK = JSON.parse(cached);
  }
}
/* الكتب مربوطة بالمستوى + كود المادة، عشان كل كتاب ينزل في مكانه الصح */
function allBooks() { return (BK && BK.books) || []; }
function bookCodes(b) {
  const list = ((b.courses || []).map(c => String(c.code)));
  if (b.code) list.push(String(b.code));
  return list;
}
function booksFor(code) { return allBooks().filter(b => bookCodes(b).includes(String(code))); }
function bookLevels(b) {
  const set = new Set();
  if (b.level) set.add(String(b.level));
  (b.courses || []).forEach(c => { if (c && c.level) set.add(String(c.level)); });
  return set;
}
function booksForLevel(level) { return allBooks().filter(b => bookLevels(b).has(String(level))); }
function refGroups(b) { return (b.refs && b.refs.groups) || []; }
function refCount(b) { return refGroups(b).reduce((a, g) => a + ((g.items || []).length), 0); }
function linkify(t) {
  return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
}

function levelTT() {
  if (!TT) return null;
  if (S.profile.level === '2' && TT.level2) {
    return { groups: TT.level2.groups, label: 'المستوى الثاني', note: TT.level2.note, source: (TT.meta2 && TT.meta2.source) || TT.meta.source, allGroups: [] };
  }
  if (S.profile.level === '1') {
    return { groups: TT.groups, label: 'المستوى الأول', note: TT.meta.note, source: TT.meta.source, allGroups: TT.allGroups || [] };
  }
  return null;
}
function groupEntries() {
  const L = levelTT();
  if (!L || !S.profile.group || !L.groups[S.profile.group]) return null;
  return L.groups[S.profile.group];
}
function officialFor(dayName) {
  const g = groupEntries();
  if (!g || !g[dayName]) return [];
  return g[dayName].slice().sort((a, b) => toMin(a.start) - toMin(b.start));
}
function officialNext() {
  const g = groupEntries();
  if (!g) return null;
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < 8; i++) {
    const d = addDays(now, i);
    const name = DAYS[(d.getDay() + 1) % 7];
    const list = (g[name] || []).slice().sort((a, b) => toMin(a.start) - toMin(b.start));
    for (const e of list) {
      if (i === 0 && toMin(e.start) <= nowMin) continue;
      const t = e.subject || '';
      const kind = (t.includes('تطبيقات') && t.includes('نظري')) ? 'mixed' : (t.includes('تطبيقات') ? 'practical' : 'lecture');
      return { session: { title: e.subject, start: e.start, end: e.end, place: e.place, kind, code: e.code, official: true }, date: d };
    }
  }
  return null;
}
function officialPill(subject) {
  const t = String(subject || '');
  if (t.includes('تطبيقات') && t.includes('نظري')) return '<span class="pill lect">نظري + تطبيقات</span>';
  if (t.includes('تطبيقات')) return '<span class="pill prac">عملي</span>';
  return '<span class="pill lect">نظري</span>';
}
function importTimetable() {
  const g = groupEntries();
  if (!g) { toast('اختار مجموعتك الأول من الإعدادات'); return; }
  let n = 0;
  Object.keys(g).forEach(day => {
    const di = DAYS.indexOf(day);
    if (di < 0) return;
    g[day].forEach(e => {
      const dup = S.sessions.some(s => s.code === e.code && Number(s.day) === di && s.start === e.start);
      if (dup) return;
      const t = String(e.subject || '');
      const kind = (t.includes('تطبيقات') && !t.includes('نظري')) ? 'practical' : 'lecture';
      S.sessions.push({ id: uid(), code: e.code || '', title: e.subject, kind, day: String(di), start: e.start, end: e.end, place: e.place, group: S.profile.group });
      n++;
    });
  });
  save(); render(); toast(n ? `اتضافت ${n} محاضرة للجدول` : 'الجدول متسجل بالفعل');
}
function renderOfficialTimetable() {
  const L = levelTT();
  if (!L) {
    return `<div class="empty">
      <b>الجدول الأسبوعي للفرقة دي لسه ماوصلنيش.</b><br>
      التطبيق دلوقتي فيه جداول المستوى الأول والتاني — ابعت صورة جدول فرقتك وأنا أضيفه.
    </div>`;
  }
  const g = groupEntries();
  if (!g) {
    return `<div class="empty">
      <b>الجدول الرسمي ل${esc(L.label)} موجود جوه التطبيق.</b><br>
      اختار مجموعتك (A – E) من الإعدادات وأنا أوريك جدولك بالظبط — وفي زرار يحوله لجدولك الشخصي عشان التنبيهات والغياب يشتغلوا.
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-act="open-settings">اختار مجموعتك</button></div>
    </div>`;
  }
  const rows = Object.keys(g).map(day => {
    const list = g[day].slice().sort((a, b) => a.start.localeCompare(b.start));
    return `<p class="section-title">${esc(day)}</p><div class="stack">` + list.map(e => `<div class="sess">
      <div class="time-col"><b>${esc(fmtTime(e.start))}</b><span>${esc(fmtTime(e.end))}</span></div>
      <div class="sess-body"><h4>${esc(e.subject)}</h4>
        <div class="meta">${officialPill(e.subject)}<span>${esc(e.place)}</span></div>
        ${e.flag ? `<p class="small" style="margin-top:4px">⚠ ${esc(e.flag)}</p>` : ''}
      </div></div>`).join('') + `</div>`;
  }).join('');
  const all = (L.allGroups || []).map(e => `<div class="sess">
      <div class="time-col"><b>${esc(fmtTime(e.start))}</b><span>حتى ${esc(fmtTime(e.end))}</span></div>
      <div class="sess-body"><h4>${esc(e.subject)}</h4>
        <div class="meta"><span class="pill prac">معمل</span><span>${esc(e.place)}</span></div>
        <p class="small" style="margin-top:4px">${esc(e.day)} · ${esc(e.flag || '')}</p>
      </div></div>`).join('');
  return `<div class="card tight" style="margin-bottom:10px">
      <div class="card-head"><div><h3 style="font-size:15.5px">جدولك الرسمي — مجموعة ${esc(S.profile.group)}</h3>
        <p class="sub">${esc(L.label)} · الفصل الأول 2026/2027</p></div>
        <button class="btn soft sm" data-act="import-timetable">استخدمه كجدولي</button></div>
    </div>` + rows + (all ? `<p class="section-title">الثلاثاء (معامل — كل المجموعات)</p><div class="stack">${all}</div>` : '') +
    `<p class="small" style="margin-top:12px">المصدر: ${esc(L.source)}.</p>` +
    (L.note ? `<p class="small" style="margin-top:6px">${esc(L.note)}</p>` : '');
}

async function loadTheory() {
  try {
    const res = await fetch('theory.json', { cache: 'no-cache' });
    TH = await res.json();
    localStorage.setItem('zra3a.theory', JSON.stringify(TH));
  } catch (e) {
    const cached = localStorage.getItem('zra3a.theory');
    if (cached) TH = JSON.parse(cached);
  }
}
function theorySchedules() { return TH && TH.schedules ? TH.schedules : []; }
function theorySelected() {
  const list = theorySchedules();
  if (!list.length) return null;
  if (ui.theory) { const hit = list.find(s => s.id === ui.theory); if (hit) return hit; }
  const pref = `${S.profile.level || '1'}-${S.profile.bylaw || 'new'}`;
  return list.find(s => s.id === pref) || list.find(s => s.level === S.profile.level) || null;
}
function renderTheory() {
  const list = theorySchedules();
  if (!list.length) return '';
  const cur = theorySelected();
  const chips = list.map(s => `<button class="chip" data-act="theory" data-id="${esc(s.id)}" aria-pressed="${cur && s.id === cur.id}">${esc(s.label)}</button>`).join('');
  const rows = (cur ? cur.rows : []).map(r => {
    const dl = daysLeft(r.date);
    const badge = dl < 0 ? '<span class="pill grey">خلص</span>' : dl === 0 ? '<span class="pill bad">النهاردة</span>' : dl === 1 ? '<span class="pill warn">بكرة</span>' : `<span class="pill">بعد ${dl} يوم</span>`;
    return `<div class="sess" style="opacity:${dl < 0 ? .55 : 1}">
      <div class="time-col"><b>${esc(fmtDate(parseISO(r.date)))}</b><span>${esc(r.day)}</span></div>
      <div class="sess-body"><h4>${esc(r.subject)}</h4>
        <div class="meta"><span>${esc(cur.time)}</span>${r.code ? `<span class="pill grey">${esc(r.code)}</span>` : ''}</div>
        ${r.note ? `<p class="small" style="margin-top:4px">${esc(r.note)}</p>` : ''}</div>
      ${badge}</div>`;
  }).join('');
  return `<p class="section-title">جدول الامتحانات النظري</p>
    <div class="chips" style="margin-bottom:8px">${chips}</div>
    <div class="stack">${rows}</div>
    <p class="small" style="margin-top:8px">${esc(TH.meta.source)}</p>`;
}

function daysLeft(dateStr) {
  const d = parseISO(dateStr); const t = new Date();
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
}
function groupOf(no) {
  const n = Number(no);
  if (!n) return null;
  return n <= 1100
    ? { key: 'odd', label: 'الأسبوع الفردي', range: 'الأرقام من 1 إلى 1100' }
    : { key: 'even', label: 'الأسبوع الزوجي', range: 'الأرقام من 1101 لآخر الكشف' };
}
function labSlot(lab, no) {
  const n = Number(no);
  if (!n) return null;
  for (const row of lab.rows) {
    for (let i = 0; i < row.ranges.length; i++) {
      if (n >= row.ranges[i][0] && n <= row.ranges[i][1]) return { time: row.time, place: lab.columns[i] };
    }
  }
  return null;
}
function examsLevelOk() {
  if (!EX) return false;
  const lv = EX.meta && EX.meta.level;
  return !lv || String(lv) === String(S.profile.level || '1');
}
function examsForLevel() { return examsLevelOk() ? (EX.exams || []) : []; }
function upcomingExams() {
  return examsForLevel().filter(e => daysLeft(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
}

function renderExams() {
  if (!EX) { $('#examsTop').innerHTML = '<div class="empty">بجيب بيانات الامتحانات…</div>'; $('#examsList').innerHTML = ''; return; }
  const up = upcomingExams();
  const next = up.length ? up[0] : null;
  const thSel = theorySelected();
  const thUp = thSel ? thSel.rows.filter(r => daysLeft(r.date) >= 0) : [];
  const thNext = thUp.length ? thUp[0] : null;
  let hero;
  if (thNext && (!next || thNext.date < next.date)) {
    const dl = daysLeft(thNext.date);
    const sameDay = thUp.filter(r => r.date === thNext.date);
    const when = dl === 0 ? 'النهاردة' : dl === 1 ? 'بكرة' : dl === 2 ? 'بعد بكرة' : `بعد ${dl} يوم`;
    hero = `<div class="card hero">
      <p class="sub">أقرب امتحان · ${esc(thNext.day)} ${esc(fmtDate(parseISO(thNext.date)))}</p>
      <h2 style="margin-top:4px">${sameDay.map(r => esc(r.subject)).join(' + ')}</h2>
      <p class="sub" style="margin-top:2px">نظري · ${esc(thSel.time)} · ${esc(thSel.label)}</p>
      <div class="big" style="margin-top:10px">${esc(when)}</div>
    </div>`;
  } else if (next) {
    const dl = daysLeft(next.date);
    const sameDay = up.filter(e => e.date === next.date);
    const when = dl === 0 ? 'النهاردة' : dl === 1 ? 'بكرة' : dl === 2 ? 'بعد بكرة' : `بعد ${dl} يوم`;
    hero = `<div class="card hero">
      <p class="sub">أقرب امتحان · ${esc(next.day)} ${esc(fmtDate(parseISO(next.date)))}</p>
      <h2 style="margin-top:4px">${sameDay.map(e => esc(e.subject)).join(' + ')}</h2>
      <p class="sub" style="margin-top:2px">${sameDay.map(e => esc(e.kind) + (e.note ? ' — ' + esc(e.note) : '')).join(' · ')}</p>
      <div class="big" style="margin-top:10px">${esc(when)}</div>
    </div>`;
  } else {
    hero = examsLevelOk()
      ? `<div class="card hero"><h2>مفيش امتحانات جاية مسجلة</h2><p class="sub" style="margin-top:4px">الجدول الحالي بيغطي امتحانات العملي والشفوي من ١٣ إلى ٢٢ ديسمبر.</p></div>`
      : `<div class="card hero"><h2>امتحانات العملي والشفوي لفرقتك لسه ماوصلتش</h2><p class="sub" style="margin-top:4px">القائمة اللي عندي للمستوى الأول. امتحانات النظري تحت — وابعت قائمة العملي بتاعتك وأنا أضيفها.</p></div>`;
  }

  const g = groupOf(S.profile.studentNo);
  const studentCard = `<div class="card" style="margin-top:12px">
    <div class="card-head"><div><h3>رقمك في الكشف</h3>
      <p class="sub">${S.profile.studentNo ? 'رقمك: ' + esc(S.profile.studentNo) + (g ? ' · ' + esc(g.label) : '') : 'ضيف رقمك عشان أعرف مجموعتك (فردي/زوجي) ومعملك.'}</p></div>
      <button class="btn soft sm" data-act="open-settings">${S.profile.studentNo ? 'تعديل' : 'ضيف الرقم'}</button></div>
    ${g ? `<p class="sub" style="margin-top:8px">${esc(g.range)} — يعني امتحان الفيزياء والكيمياء الفيزيائية بيختلف حسب مجموعتك.</p>` : ''}
  </div>`;

  let labs = '';
  if (g && examsLevelOk()) {
    labs = `<p class="section-title">معملك</p><div class="stack">` + EX.labs.map(lab => {
      const slot = labSlot(lab, S.profile.studentNo);
      return `<div class="card tight">
        <div class="card-head"><div><h3 style="font-size:15.5px">${esc(lab.title)}</h3><p class="sub">${esc(lab.when)}</p></div>
        ${slot ? `<span class="pill">${esc(slot.place)}</span>` : `<span class="pill grey">مش في النطاق</span>`}</div>
        ${slot ? `<div class="kv" style="margin-top:8px"><span>الميعاد</span><b>${esc(slot.time)}</b></div>` : `<p class="small" style="margin-top:6px">رقمك مش داخل في الجدول ده (بيغطي نطاقات محددة).</p>`}
      </div>`;
    }).join('') + `</div>`;
  }

  const examRows = examsForLevel().map(e => {
    const dl = daysLeft(e.date);
    const badge = dl < 0 ? '<span class="pill grey">خلص</span>' : dl === 0 ? '<span class="pill bad">النهاردة</span>' : dl === 1 ? '<span class="pill warn">بكرة</span>' : `<span class="pill">بعد ${dl} يوم</span>`;
    return `<div class="sess" style="opacity:${dl < 0 ? .55 : 1}">
      <div class="time-col"><b>${esc(fmtDate(parseISO(e.date)))}</b><span>${esc(e.day)}</span></div>
      <div class="sess-body"><h4>${esc(e.subject)}</h4>
        <div class="meta"><span>${esc(e.kind)}</span>${e.note ? `<span class="pill grey">${esc(e.note)}</span>` : ''}</div></div>
      ${badge}</div>`;
  }).join('');

  const deadlines = EX.deadlines.map(d => {
    const dl = d.due ? daysLeft(d.due) : null;
    const when = dl === null ? '' : dl < 0 ? 'فات' : dl === 0 ? 'النهاردة' : dl === 1 ? 'بكرة' : `بعد ${dl} يوم`;
    return `<div class="card tight" style="border-color:${d.severity === 'critical' ? '#eec4c5' : '#f0dcc0'}">
      <div class="card-head"><div><h3 style="font-size:15px">${esc(d.title)}</h3>
        <p class="sub">${esc(d.note)}</p></div>${when ? `<span class="pill ${d.severity === 'critical' ? 'bad' : 'warn'}">${esc(when)}</span>` : ''}</div>
    </div>`;
  }).join('');

  const notes = EX.notes.map(n => `<div class="card tight"><h3 style="font-size:15px">${esc(n.title)}</h3><p class="sub" style="margin-top:4px">${esc(n.body)}</p></div>`).join('');
  const links = EX.links.map(l => `<a class="course" href="${esc(l.url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><h4>${esc(l.title)}</h4><span class="chev">›</span></a>`).join('');

  $('#examsTop').innerHTML = hero + studentCard;
  $('#examsList').innerHTML =
    labs +
    renderTheory() +
    (examRows ? `<p class="section-title">جدول امتحانات العملي والشفوي</p><div class="stack">${examRows}</div>` +
    `<p class="small" style="margin-top:10px">${esc(EX.examRules.evenWeeks)} · ${esc(EX.examRules.oddWeeks)}</p>` : '') +
    `<p class="section-title">تسليمات مهمة</p><div class="stack">${deadlines}</div>` +
    `<p class="section-title">ملاحظات</p><div class="stack">${notes}</div>` +
    `<p class="section-title">روابط</p><div class="stack">${links}</div>` +
    admissionBlock() +
    `<p class="small" style="margin-top:14px">المصدر: ${esc(EX.meta.source)}. راجع إعلان الكلية قبل أي قرار.</p>`;
}

function admissionBlock() {
  if (!TT || !TT.admission) return '';
  const a = TT.admission, m = a.medical || {};
  return `<p class="section-title">${esc(a.title)}</p>
    <div class="card tight"><ul class="clean">${(a.documents || []).map(d => `<li>${esc(d)}</li>`).join('')}</ul>
    ${a.copiesNote ? `<p class="small" style="margin-top:8px">${esc(a.copiesNote)}</p>` : ''}
    ${a.feesNote ? `<p class="small" style="margin-top:8px">${esc(a.feesNote)}</p>` : ''}</div>
    <div class="card tight" style="margin-top:10px"><h3 style="font-size:15px">الكشف الطبي</h3>
      ${m.place ? `<div class="kv"><span>المكان</span><b>${esc(m.place)}</b></div>` : ''}
      ${m.hours ? `<div class="kv"><span>المواعيد</span><b>${esc(m.hours)}</b></div>` : ''}
      ${m.fee ? `<div class="kv"><span>الرسوم</span><b>${esc(m.fee)}</b></div>` : ''}
      ${(m.steps || []).length ? `<ul class="clean" style="margin-top:8px">${m.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${m.note ? `<p class="small" style="margin-top:8px">${esc(m.note)}</p>` : ''}
    </div>`;
}

function courseTitle(code) {
  const c = CUR_INDEX.get(code);
  return c ? c.title : (S.sessions.find(s => s.code === code) || {}).title || 'مادة';
}

/* ---------------- navigation ---------------- */
function go(view) {
  ui.view = view;
  $$('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
  $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.goto === view)));
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
$$('.tab').forEach(t => t.addEventListener('click', () => go(t.dataset.goto)));

function render() {
  const line = LEVELS[S.profile.level] + (S.profile.program ? ' — ' + S.profile.program : '');
  $('#profileLine').textContent = line + (S.profile.group ? ' · مجموعة ' + S.profile.group : '');
  if (ui.view === 'today') renderToday();
  if (ui.view === 'schedule') renderSchedule();
  if (ui.view === 'attendance') renderAttendance();
  if (ui.view === 'curriculum') renderCurriculum();
  if (ui.view === 'books') renderBooks();
  if (ui.view === 'staff') renderStaff();
  if (ui.view === 'exams') renderExams();
}

/* ---------------- sessions ---------------- */
function sessionsOfDay(day) {
  return S.sessions.filter(s => Number(s.day) === Number(day)).sort((a, b) => toMin(a.start) - toMin(b.start));
}
function attKey(dateISO, sid) { return dateISO + '|' + sid; }
function attOf(dateISO, sid) { return S.attendance[attKey(dateISO, sid)] || ''; }
function setAtt(dateISO, sid, val) {
  const k = attKey(dateISO, sid);
  if (S.attendance[k] === val) delete S.attendance[k]; else S.attendance[k] = val;
  save();
}
function nextSession() {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < 8; i++) {
    const d = addDays(now, i);
    const di = (d.getDay() + 1) % 7;
    const list = sessionsOfDay(di);
    for (const s of list) {
      if (i === 0 && toMin(s.start) <= nowMin) continue;
      return { session: s, date: d };
    }
  }
  return null;
}

/* ---------------- view: today ---------------- */
/* ---------------- install (PWA) ---------------- */
let INSTALL_EVT = null;
function isStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}
function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
function renderInstallCard() {
  const box = document.getElementById('installBox');
  if (!box) return;
  if (isStandalone()) { box.innerHTML = ''; return; }
  let action = '';
  let extra = '';
  if (INSTALL_EVT) {
    action = `<button class="btn block" style="margin-top:12px" data-act="install-app">ثبّت التطبيق</button>`;
  } else if (isIOS()) {
    extra = `<p class="small" style="margin-top:10px">من Safari: اضغط زر المشاركة ⤴ وبعدين «إضافة إلى الشاشة الرئيسية». لو اللينك مفتوح من واتساب، افتحه في Safari الأول.</p>`;
  } else {
    extra = `<p class="small" style="margin-top:10px">من قائمة المتصفح ⋮ اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>`;
  }
  const apk = isIOS() ? '' : `<p class="small" style="margin-top:8px">أو نزّل نسخة أندرويد (APK) وابعتها لصحابك: <a href="leader.apk" download>تنزيل Leader.apk</a></p>`;
  const help = `<p class="small" style="margin-top:8px"><a href="install.html">طريقة التثبيت خطوة بخطوة</a></p>`;
  box.innerHTML = `<div class="card" style="margin-top:12px">
      <div class="card-head"><div><h3 style="font-size:15.5px">خليها تطبيق على شاشتك</h3>
        <p class="sub">Leader بيشتغل من غير شريط العنوان، ويفتح من غير نت بعد أول مرة.</p></div></div>
      ${extra}${apk}${action}${help}
    </div>`;
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); INSTALL_EVT = e; renderInstallCard(); });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; toast('تمام — Leader اتحط على شاشتك'); renderInstallCard(); });

function renderToday() {
  const now = new Date();
  const di = todayIdx();
  const list = sessionsOfDay(di);
  const dateLine = `${DAYS[di]} ${fmtDate(now)}`;

  let hero = '';
  const officialToday = S.sessions.length ? [] : officialFor(DAYS[di]);
  const hasOfficial = !!groupEntries();
  const nx = nextSession() || (hasOfficial ? officialNext() : null);
  if (!S.sessions.length && !hasOfficial) {
    hero = `<div class="card hero">
      <p class="sub">${esc(dateLine)}</p>
      <h2 style="margin-top:6px">أهلاً 👋</h2>
      <p class="sub" style="margin-top:6px">${S.profile.onboarded ? 'لسه مفيش محاضرات في جدولك. أقدر أضيف جدول فرقتك تلقائيًا، أو ضيف محاضراتك بنفسك.' : 'خلينا نظبط التطبيق على مقاسك — ٣ أسئلة وأنا أعرف جدولك ومجموعتك ومواعيد امتحاناتك.'}</p>
      <div class="row" style="margin-top:14px">
        <button class="btn" data-act="onboarding">${S.profile.onboarded ? 'ظبّطني من الأول' : 'يلا نظبطه على مقاسي'}</button>
        <button class="btn ghost" data-act="add-session">ضيف محاضرة</button>
      </div>
    </div>`;
  } else if (nx) {
    const mins = Math.max(0, Math.round((new Date(nx.date.getFullYear(), nx.date.getMonth(), nx.date.getDate(), ...nx.session.start.split(':').map(Number)) - now) / 60000));
    const cd = mins >= 60 ? `${Math.floor(mins / 60)} ساعة${mins % 60 ? ' و' + (mins % 60) + ' دقيقة' : ''}` : `${mins} دقيقة`;
    hero = `<div class="card hero">
      <p class="sub">${esc(dateLine)}${nx.session.official ? ' · الجدول الرسمي — مجموعة ' + esc(S.profile.group || '') : ''}</p>
      <h2 style="margin-top:4px">${esc(nx.session.title)}</h2>
      <p class="sub" style="margin-top:2px">${esc(fmtTime(nx.session.start))} — ${esc(nx.session.end ? fmtTime(nx.session.end) : '')}${nx.session.place ? ' · ' + esc(nx.session.place) : ''}</p>
      <div class="big" style="margin-top:10px">بعد ${esc(cd)}</div>
      <p class="sub" style="margin-top:2px">${DAYS[(nx.date.getDay() + 1) % 7]} ${fmtDate(nx.date)} · ${nx.session.kind === 'practical' ? 'سكشن/عملي' : nx.session.kind === 'mixed' ? 'نظري + تطبيقات' : 'محاضرة'}</p>
    </div>`;
  } else {
    hero = `<div class="card hero"><p class="sub">${esc(dateLine)}</p><h2 style="margin-top:6px">مفيش محاضرات مسجّلة الأسبوع ده</h2><p class="sub" style="margin-top:4px">راجع الجدول أو ضيف محاضرة.</p></div>`;
  }

  let examAlert = '';
  const up = upcomingExams();
  if (up.length && daysLeft(up[0].date) <= 3) {
    const n = up[0]; const dl = daysLeft(n.date);
    const same = up.filter(e => e.date === n.date);
    examAlert = `<div class="note warn" style="margin-top:12px">
      <b>امتحان ${dl === 0 ? 'النهاردة' : dl === 1 ? 'بكرة' : 'بعد بكرة'}:</b> ${esc(same.map(e => e.subject + ' (' + e.kind + ')').join(' + '))}
      — ${esc(n.day)} ${esc(fmtDate(parseISO(n.date)))}.
      <button class="btn soft sm" style="margin-top:8px" data-act="goto" data-view="exams">كل الامتحانات</button>
    </div>`;
  }

  $('#todayTop').innerHTML = hero + examAlert;
  renderInstallCard();

  if (!list.length) {
    if (!S.sessions.length && officialToday.length) {
      $('#todayList').innerHTML = `<p class="section-title">محاضرات النهاردة — من الجدول الرسمي (مجموعة ${esc(S.profile.group || '')})</p>
        <div class="stack">${officialToday.map(e => `<div class="sess">
          <div class="time-col"><b>${esc(fmtTime(e.start))}</b><span>${esc(fmtTime(e.end))}</span></div>
          <div class="sess-body"><h4>${esc(e.subject)}</h4>
            <div class="meta">${officialPill(e.subject)}<span>${esc(e.place || '')}</span></div>
          </div></div>`).join('')}</div>
        <button class="btn soft" style="margin-top:12px" data-act="import-timetable">حوّل الجدول ده لجدولي (غياب وتنبيهات)</button>`;
      return;
    }
    $('#todayList').innerHTML = (S.sessions.length || hasOfficial)
      ? `<div class="empty">مفيش محاضرات النهاردة.<br>استمتع باليوم 🌿</div>`
      : '';
    return;
  }
  const d = iso(now);
  const rows = list.map(s => sessionRow(s, d, true)).join('');
  const marked = list.filter(s => attOf(d, s.id)).length;
  $('#todayList').innerHTML = `<p class="section-title">محاضرات النهاردة (${marked}/${list.length} متسجّل)</p><div class="stack">${rows}</div>`;
}

function sessionRow(s, dateISO, withMark) {
  const st = attOf(dateISO, s.id);
  const kindPill = s.kind === 'practical' ? '<span class="pill prac">عملي</span>' : '<span class="pill lect">نظري</span>';
  const marks = withMark ? `<div class="att-actions">
      <button class="mark ${st === 'present' ? 'on present' : ''}" data-act="mark" data-date="${dateISO}" data-sid="${s.id}" data-val="present" aria-label="حضرت">حضرت</button>
      <button class="mark ${st === 'absent' ? 'on absent' : ''}" data-act="mark" data-date="${dateISO}" data-sid="${s.id}" data-val="absent" aria-label="غبت">غبت</button>
      <button class="mark ${st === 'excused' ? 'on excused' : ''}" data-act="mark" data-date="${dateISO}" data-sid="${s.id}" data-val="excused" aria-label="بعذر">عذر</button>
    </div>` : '';
  return `<div class="sess ${st ? 'done' : ''}">
    <div class="time-col"><b>${esc(fmtTime(s.start))}</b><span>${esc(s.end ? fmtTime(s.end) : '')}</span></div>
    <div class="sess-body">
      <h4>${esc(s.title)}</h4>
      <div class="meta">${kindPill}${s.place ? `<span>${esc(s.place)}</span>` : ''}${s.group ? `<span>· ${esc(s.group)}</span>` : ''}</div>
    </div>
    ${marks}
  </div>`;
}

/* ---------------- view: schedule ---------------- */
function renderSchedule() {
  $('#dayChips').innerHTML = DAYS.map((d, i) =>
    `<button class="chip" data-act="day" data-day="${i}" aria-pressed="${i === ui.day}">${d}</button>`).join('');
  if (!S.sessions.length && TT) {
    $('#scheduleList').innerHTML = `<div class="row" style="margin:6px 0 10px"><button class="btn" data-act="add-session">+ ضيف محاضرة</button></div>` + renderOfficialTimetable();
    return;
  }
  const list = sessionsOfDay(ui.day);
  const head = `<div class="row" style="margin:6px 0 10px">
      <button class="btn" data-act="add-session">+ ضيف محاضرة</button>
      <button class="btn ghost" data-act="export-ics">تنزيل كالندر</button>
    </div>`;
  if (!list.length) {
    $('#scheduleList').innerHTML = head + `<div class="empty">
      مفيش محاضرات في ${DAYS[ui.day]}.<br>
      <b>ضيف محاضراتك</b> أو ابعتلي صورة الجدول وأنا أحوّله لك.</div>`;
    return;
  }
  const today = iso(new Date());
  $('#scheduleList').innerHTML = head + `<div class="stack">` +
    list.map(s => `<div class="sess">
      <div class="time-col"><b>${esc(fmtTime(s.start))}</b><span>${esc(s.end ? fmtTime(s.end) : '')}</span></div>
      <div class="sess-body"><h4>${esc(s.title)}</h4>
        <div class="meta">${s.kind === 'practical' ? '<span class="pill prac">عملي</span>' : '<span class="pill lect">نظري</span>'}${s.place ? `<span>${esc(s.place)}</span>` : ''}</div>
      </div>
      <button class="icon-btn" style="background:#f2f5f3;color:#5b655f" data-act="del-session" data-sid="${s.id}" aria-label="حذف">✕</button>
    </div>`).join('') + `</div>
    <p class="small" style="margin-top:12px">كل المحاضرات بتتكرر أسبوعياً. لو الجدول اتغيّر، عدّل المحاضرة أو امسحها.</p>`;
}

/* ---------------- attendance ---------------- */
function courseStats() {
  const byCode = new Map();
  S.sessions.forEach(s => {
    if (!byCode.has(s.code)) byCode.set(s.code, { code: s.code, title: s.title, sessions: [] });
    byCode.get(s.code).sessions.push(s);
  });
  const out = [];
  byCode.forEach(c => {
    let present = 0, absent = 0, excused = 0;
    const days = new Set();
    Object.keys(S.attendance).forEach(k => {
      const [d, sid] = k.split('|');
      if (!c.sessions.some(s => s.id === sid)) return;
      const v = S.attendance[k];
      if (v === 'present') present++;
      else if (v === 'absent') { absent++; days.add(d); }
      else if (v === 'excused') excused++;
    });
    const marked = present + absent + excused;
    out.push({ code: c.code, title: c.title, present, absent, excused, marked, days: days.size, rate: marked ? absent / marked : 0 });
  });
  return out.sort((a, b) => b.rate - a.rate);
}

function renderAttendance() {
  const stats = courseStats();
  const totalAbsentDays = new Set(Object.keys(S.attendance).filter(k => S.attendance[k] === 'absent').map(k => k.split('|')[0])).size;
  const risk = stats.filter(s => s.rate >= 0.25).length;
  const warn = stats.filter(s => s.rate >= 0.10 && s.rate < 0.25).length;

  $('#attendanceTop').innerHTML = `<div class="card">
    <div class="card-head"><div><h3>غيابك</h3><p class="sub">أيام غيبت فيها: ${totalAbsentDays}</p></div>
      <div style="text-align:left">
        ${risk ? `<span class="pill bad">${risk} مادة في خطر</span>` : warn ? `<span class="pill warn">${warn} إنذار</span>` : `<span class="pill ok">تمام</span>`}
      </div></div>
    <p class="sub" style="margin-top:10px">القاعدة من لائحة الكلية: الحد المسموح ${'٢٥٪'} غياب من ساعات المقرر بدون عذر. أول إنذار بعد ${'١٠٪'}، والتاني بعد ${'٢٥٪'}، وبعدها الحالة تروح لجنة شئون التعليم والطلاب.</p>
  </div>`;

  if (!stats.length) {
    $('#attendanceList').innerHTML = `<div class="empty" style="margin-top:12px">
      لسه مسجلتش حضور. ضيف محاضراتك في الجدول، وبعدها سجّل حاضر/غايب من صفحة <b>النهاردة</b>.
    </div>`;
    return;
  }
  $('#attendanceList').innerHTML = `<p class="section-title">لكل مادة</p><div class="stack">` + stats.map(s => {
    const pct = Math.round((1 - s.rate) * 100);
    const cls = s.rate >= 0.25 ? 'bad' : s.rate >= 0.10 ? 'warn' : '';
    const pill = s.rate >= 0.25 ? `<span class="pill bad">تجاوزت ٢٥٪</span>` : s.rate >= 0.10 ? `<span class="pill warn">إنذار أول</span>` : `<span class="pill ok">تمام</span>`;
    return `<div class="card" data-act="course-att" data-code="${s.code}" style="cursor:pointer">
      <div class="card-head"><div><h3 style="font-size:16px">${esc(s.title)}</h3>
        <p class="sub">حضرت ${s.present}${s.excused ? ` · بعذر ${s.excused}` : ''} · غبت ${s.absent} · إجمالي ${s.marked}</p></div>
        ${pill}</div>
      <div class="bar"><i class="${cls}" style="width:${pct}%"></i></div>
      <div class="kv"><span>نسبة الحضور ${pct}%</span><span>${s.days} يوم غياب</span></div>
    </div>`;
  }).join('') + `</div>`;
}

function openCourseAttendance(code) {
  const sess = S.sessions.filter(s => s.code === code);
  const dates = [];
  Object.keys(S.attendance).forEach(k => {
    const [d, sid] = k.split('|');
    if (sess.some(s => s.id === sid)) dates.push({ d, sid, v: S.attendance[k] });
  });
  dates.sort((a, b) => b.d.localeCompare(a.d));
  const title = sess[0] ? sess[0].title : courseTitle(code);
  const body = dates.length ? `<div class="stack">${dates.map(x => {
    const s = sess.find(y => y.id === x.sid) || {};
    const label = x.v === 'present' ? 'حاضر' : x.v === 'absent' ? 'غايب' : 'بعذر';
    const pill = x.v === 'present' ? 'ok' : x.v === 'absent' ? 'bad' : 'grey';
    return `<div class="sess">
      <div class="time-col"><b>${esc(x.d.slice(8))}/${esc(x.d.slice(5, 7))}</b><span>${esc(DAYS[(parseISO(x.d).getDay() + 1) % 7])}</span></div>
      <div class="sess-body"><h4>${esc(s.kind === 'practical' ? 'عملي' : 'محاضرة')} ${esc(s.start ? fmtTime(s.start) : '')}</h4></div>
      <span class="pill ${pill}">${label}</span>
      <button class="mark" data-act="del-att" data-key="${x.d}|${x.sid}">مسح</button>
    </div>`;
  }).join('')}</div>` : `<div class="empty">مفيش تسجيل حضور للمادة دي لسه.</div>`;
  openSheet(title, body);
}

/* ---------------- curriculum ---------------- */
function renderCurriculum() {
  if (!CUR) {
    $('#curriculumTop').innerHTML = `<div class="empty">بجيب بيانات المنهج…</div>`;
    $('#curriculumList').innerHTML = '';
    return;
  }
  const lv = ui.level;
  let top = `<div class="chips">${Object.keys(LEVELS).map(l =>
    `<button class="chip" data-act="level" data-level="${l}" aria-pressed="${l === lv}">${LEVELS[l]}</button>`).join('')}</div>`;

  if (lv === '3' || lv === '4') {
    const progs = Object.keys(CUR.programs);
    if (!ui.program || !progs.includes(ui.program)) ui.program = S.profile.program && progs.includes(S.profile.program) ? S.profile.program : null;
    top += `<div class="chips" style="margin-top:8px">${progs.map(p =>
      `<button class="chip" data-act="program" data-program="${esc(p)}" aria-pressed="${p === ui.program}">${esc(p)}</button>`).join('')}</div>`;
  }
  top += `<div style="margin-top:10px"><input type="text" id="courseSearch" placeholder="دوّر على مادة أو كود…" value="${esc(ui.search)}"></div>`;
  $('#curriculumTop').innerHTML = top;
  const searchEl = $('#courseSearch');
  searchEl.addEventListener('input', e => { ui.search = e.target.value.trim(); renderCourses(); });

  renderCourses();
}

function currentCourses() {
  const lv = ui.level;
  const sem = ui.sem;
  if (lv === '1' || lv === '2') {
    const base = (CUR.shared[lv][sem] || []);
    const el = (CUR.shared[lv].elective || []);
    return { base, elective: el };
  }
  if (!ui.program) return { base: [], elective: [] };
  const p = CUR.programs[ui.program];
  if (!p) return { base: [], elective: [] };
  return { base: p.levels[lv][sem] || [], elective: p.levels[lv].elective || [] };
}

function renderCourses() {
  const q = ui.search.toLowerCase();
  const box = $('#curriculumList');
  if (q) {
    const hits = [...CUR_INDEX.values()].filter(c => (c.title || '').toLowerCase().includes(q) || (c.code || '').includes(q)).slice(0, 60);
    box.innerHTML = hits.length ? `<p class="section-title">نتائج البحث (${hits.length})</p><div class="stack">${hits.map(courseRow).join('')}</div>`
      : `<div class="empty">مفيش مادة بالاسم ده.</div>`;
    return;
  }
  const { base, elective } = currentCourses();
  if ((ui.level === '3' || ui.level === '4') && !ui.program) {
    box.innerHTML = `<div class="empty">اختار البرنامج الأول عشان أشوف مقررات الفرقة ${ui.level === '3' ? 'التالتة' : 'الرابعة'}.</div>`;
    return;
  }
  const semChips = `<div class="chips" style="margin:12px 0">
    <button class="chip" data-act="sem" data-sem="1" aria-pressed="${ui.sem === '1'}">الفصل الأول</button>
    <button class="chip" data-act="sem" data-sem="2" aria-pressed="${ui.sem === '2'}">الفصل الثاني</button>
  </div>`;
  const sum = base.reduce((a, c) => a + (c.credits || 0), 0);
  let html = semChips + `<p class="section-title">مقررات ${ui.sem === '1' ? 'الفصل الأول' : 'الفصل الثاني'} — ${base.length} مادة · ${sum} ساعة معتمدة</p>`;
  html += base.length ? `<div class="stack">${base.map(courseRow).join('')}</div>` : `<div class="empty">مفيش مقررات مسجلة للفصل ده في اللائحة.</div>`;
  if (elective.length) {
    html += `<p class="section-title">مقررات اختيارية (${elective.length})</p><div class="stack">${elective.map(courseRow).join('')}</div>`;
  }
  const lvBooks = booksForLevel(ui.level);
  html += `<div class="card tight" style="margin-top:14px">
      <div class="card-head"><div><h3 style="font-size:15px">كتب ومراجع ${LEVELS[ui.level] || ''}</h3>
        <p class="sub">${lvBooks.length ? lvBooks.length + ' كتاب متسجل بالغلاف والمراجع' : 'لسه مفيش كتب متسجلة للسنة دي'}</p></div>
        <button class="btn soft sm" data-act="goto" data-view="books">تاب الكتب</button></div>
    </div>`;
  html += `<p class="small" style="margin-top:14px">المصدر: ${esc(CUR.meta.source)}. راجع الصفحة الرسمية قبل أي قرار.</p>`;
  box.innerHTML = html;
}

function renderBooks() {
  const years = [{ k: '1', label: 'سنة أولى' }, { k: '2', label: 'سنة تانية' }];
  const counts = {};
  years.forEach(y => { counts[y.k] = booksForLevel(y.k).length; });
  if (!ui.booksYear || !years.some(y => y.k === ui.booksYear)) ui.booksYear = counts['2'] ? '2' : '1';
  const chips = `<div class="chips" style="margin:4px 0 12px">${years.map(y =>
    `<button class="chip" data-act="books-year" data-year="${y.k}" aria-pressed="${ui.booksYear === y.k}">${y.label}${counts[y.k] ? ' (' + counts[y.k] + ')' : ''}</button>`).join('')}</div>`;
  const list = booksForLevel(ui.booksYear);
  const label = ui.booksYear === '1' ? 'سنة أولى' : 'سنة تانية';
  const top = `<div class="card tight" style="margin-bottom:12px">
      <h3 style="font-size:16px">كتب ومراجع ${label}</h3>
      <p class="sub" style="margin-top:4px">كل كتاب متسجل من صورة غلافه وقائمة مراجعه اللي جوه الكتاب — مش من أي ملخص. اختار السنة اللي انت فيها.</p>
    </div>` + chips;
  const body = list.length
    ? `<p class="section-title">${list.length} كتاب</p><div class="stack">${list.map(bookRow).join('')}</div>`
    : `<div class="empty"><b>لسه مفيش كتب متسجلة لـ${label}.</b><br>الكتب بتتضاف من صور الأغلفة وقوائم المراجع. ابعت صورة الغلاف أو قائمة المراجع وأنا أضيفها هنا.</div>`;
  $('#booksTop').innerHTML = top;
  $('#booksList').innerHTML = body + `<p class="small" style="margin-top:14px">المراجع زي ما هي مطبوعة في كل كتاب، ومفيش أي إضافة من عندي.</p>`;
}

function bookRow(b) {
  const codes = bookCodes(b);
  const n = refCount(b);
  return `<div class="course" data-act="book" data-id="${esc(b.id)}">
    <span class="code">${esc(codes[0] || '—')}</span>
    <h4>${esc(b.title)}</h4>
    <span class="small">${esc(String(b.department || '').replace('قسم ', ''))}${n ? ' · ' + n + ' مرجع' : ' · بدون مراجع'}</span>
    <span class="chev">›</span>
  </div>`;
}

function bookSheet(b) {
  const codes = bookCodes(b);
  const lv = Array.from(bookLevels(b)).sort();
  const lvText = lv.length ? lv.map(x => LEVELS[x] || ('المستوى ' + x)).join(' + ') : 'مش متحدد';
  const rows = [
    ['القسم', b.department],
    ['البرنامج', b.program],
    ['العام الدراسي', b.year],
    ['الفرقة', lvText + (b.levelBasis === 'cover' ? ' (مطبوع على الغلاف)' : '')],
    ['مقررات اللائحة', (b.courses || []).map(c => c.code + ' ' + c.title).join(' · ')],
    ['الغلاف', b.cover ? 'متسجل من صورة الكتاب' : '']
  ].filter(r => r[1]);
  const groups = refGroups(b);
  const refsHtml = groups.length
    ? groups.map(g => `<p class="refhead">${esc(g.label || 'مراجع')}</p><ol class="refs">${(g.items || []).map(t => `<li dir="auto">${linkify(t)}</li>`).join('')}</ol>`).join('')
    : `<div class="empty" style="padding:18px"><b>مفيش مراجع مسجلة للكتاب ده</b><br>${esc(((b.notes || [])[0]) || 'لو عندك صفحة المراجع ابعتها وأنا أضيفها.')}</div>`;
  const body = `
    ${b.cover ? `<img class="bookcover" src="${esc(b.cover)}" alt="غلاف ${esc(b.title)}" loading="lazy">` : ''}
    <div class="card tight" style="margin-bottom:14px">
      ${rows.map((r, i) => `<div class="kv"${i === 0 ? ' style="margin-top:0"' : ''}><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}
    </div>
    <p class="section-title" style="margin-top:0">المراجع${groups.length ? ' (' + refCount(b) + ')' : ''}</p>
    ${refsHtml}
    ${(b.notes || []).length ? `<div class="card tight" style="margin-top:16px">${b.notes.map(n => `<p class="small">${esc(n)}</p>`).join('')}</div>` : ''}
    <p class="small" style="margin-top:12px">المصدر: ${esc(b.source || 'صورة الكتاب')}. الغلاف والمراجع متسجلين من صور الكتاب نفسه، مش من أي ملخص.</p>`;
  openSheet(b.title || 'كتاب', body);
}

function courseRow(c) {
  const hasBook = S.books[c.code] || booksFor(c.code).length;
  return `<div class="course" data-act="course" data-code="${esc(c.code)}">
    <span class="code">${esc(c.code)}</span>
    <h4>${esc(c.title)}${hasBook ? ' 📘' : ''}</h4>
    <span class="small">${c.credits ? c.credits + ' س' : ''}</span>
    <span class="chev">›</span>
  </div>`;
}

function openCourse(code) {
  const c = CUR_INDEX.get(code) || {};
  const book = S.books[code] || { title: '', note: '' };
  const refs = booksFor(code);
  const refHtml = refs.length ? refs.map(b => {
    const groups = refGroups(b);
    const n = refCount(b);
    return `<div class="card tight" style="margin-bottom:12px">
      <div class="row" style="gap:12px;align-items:flex-start">
        ${b.cover ? `<img class="bookthumb" src="${esc(b.cover)}" alt="" loading="lazy">` : ''}
        <div style="flex:1;min-width:0">
          <p class="section-title" style="margin:0 0 4px">الكتاب / المرجع</p>
          <b>${esc(b.title)}</b>
          <p class="small">${esc(String(b.department || '').replace('قسم ', ''))}${b.year ? ' · ' + esc(b.year) : ''}</p>
        </div>
      </div>
      ${n ? `<p class="small" style="margin-top:8px">${groups.map(g => esc(g.label || 'مراجع') + ': ' + ((g.items || []).length)).join(' · ')}</p>
        <button class="btn ghost" style="margin-top:10px;min-height:40px;padding:8px 14px;font-size:14px" data-act="book" data-id="${esc(b.id)}">افتح المرجع كامل (${n})</button>`
        : `<p class="small" style="margin-top:8px">مفيش مراجع مسجلة للكتاب ده.</p>`}
    </div>`;
  }).join('') : '';
  const body = `
    <div class="card tight" style="margin-bottom:12px">
      <div class="kv" style="margin-top:0"><span>الكود</span><b>${esc(c.code || code)}</b></div>
      ${c.credits ? `<div class="kv"><span>الساعات المعتمدة</span><b>${c.credits}</b></div>` : ''}
      ${c.lecture ? `<div class="kv"><span>محاضرة / تطبيقات</span><b>${c.lecture} / ${c.practical || 0}</b></div>` : ''}
      ${c.prereq ? `<div class="kv"><span>المتطلب السابق</span><b>${esc(c.prereq)}</b></div>` : ''}
      ${c.program ? `<div class="kv"><span>البرنامج</span><b>${esc(c.program)}</b></div>` : ''}
      ${c.type ? `<div class="kv"><span>النوع</span><b>${esc(c.type)}</b></div>` : ''}
    </div>
    ${refHtml}
    <div class="field"><label>${refs.length ? 'ملاحظاتك على المرجع' : 'الكتاب / المرجع'}</label>
      <input type="text" id="bookTitle" placeholder="اسم الكتاب أو المذكرة" value="${esc(book.title)}"></div>
    <div class="field"><label>ملاحظات</label>
      <textarea id="bookNote" rows="3" placeholder="صفحات، ملاحظات، لينك…">${esc(book.note)}</textarea></div>
    <div class="row">
      <button class="btn" data-act="save-book" data-code="${esc(code)}">حفظ</button>
      <button class="btn ghost" data-act="add-session-for" data-code="${esc(code)}">ضيف للجدول</button>
    </div>
    <p class="small" style="margin-top:12px">${refs.length ? 'المرجع اللي فوق متسجل من صورة الكتاب اللي اتبعتت. الخانة اللي تحت ليك: اكتب أي ملاحظة أو صفحة أو لينك.' : 'الكتب مش منشورة رسمياً على موقع الكلية، فالمكان ده ليك: اكتب المرجع اللي الدكتور قال عليه.'}</p>`;
  openSheet(c.title || courseTitle(code), body);
}

/* ---------------- staff ---------------- */
function renderStaff() {
  const chips = `<div class="chips">
    <button class="chip" data-act="dept" data-dept="" aria-pressed="${ui.dept === ''}">الكل</button>
    ${DEPTS.map(d => `<button class="chip" data-act="dept" data-dept="${d.code}" aria-pressed="${ui.dept === d.code}">${esc(d.name)}</button>`).join('')}
  </div>`;
  const list = S.staff.filter(x => !ui.dept || x.dept === ui.dept);
  const grouped = {};
  list.forEach(x => { const k = x.dept || 'other'; (grouped[k] = grouped[k] || []).push(x); });

  let html = chips + `<div class="row" style="margin:12px 0">
    <button class="btn" data-act="add-staff">+ ضيف دكتور/معيد</button></div>`;

  if (!list.length) {
    html += `<div class="empty">
      <b>لسه مفيش أسماء دكاترة في التطبيق.</b><br>
      أسماء هيئة التدريس والمعيدين لكل مقرر مش منشورة على موقع الكلية بطريقة أقدر أتأكد منها.
      ضيف اللي تعرفه (الاسم + المادة + رقم لو تحب)، أو ابعتلي صورة منشور الكلية وأنا أرتبهم.
    </div>`;
  } else {
    Object.keys(grouped).forEach(k => {
      const dept = DEPTS.find(d => d.code === k);
      html += `<p class="section-title">${esc(dept ? dept.name : 'أقسام تانية')}</p><div class="stack">` +
        grouped[k].map(x => `<div class="card tight">
          <div class="card-head">
            <div><h3 style="font-size:15.5px">${esc(x.name)}</h3>
              <p class="sub">${esc(x.role)}${x.course ? ' · ' + esc(x.course) : ''}</p>
              ${x.phone ? `<p class="small" dir="ltr" style="text-align:right">${esc(x.phone)}</p>` : ''}
            </div>
            <button class="mark" data-act="del-staff" data-id="${x.id}">مسح</button>
          </div>
          ${x.note ? `<p class="sub" style="margin-top:6px">${esc(x.note)}</p>` : ''}
        </div>`).join('') + `</div>`;
    });
  }
  html += `<p class="small" style="margin-top:14px">أقسام الكلية (٨) من اللائحة الرسمية ٢٠٢٥.</p>`;
  $('#staffTop').innerHTML = html;
  $('#staffList').innerHTML = '';
}

/* ---------------- sheets ---------------- */
function openSheet(title, html) {
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  $('#sheet').hidden = false;
  $('#backdrop').hidden = false;
}
function closeSheet() { $('#sheet').hidden = true; $('#backdrop').hidden = true; }
$('#sheetClose').addEventListener('click', closeSheet);
$('#backdrop').addEventListener('click', closeSheet);

function sessionForm(code) {
  const courses = [...CUR_INDEX.values()];
  const opts = courses.map(c => `<option value="${esc(c.code)}" ${c.code === code ? 'selected' : ''}>${esc(c.title)}</option>`).join('');
  const body = `
    <div class="field"><label>المادة</label>
      <select id="f_code">${code ? '' : '<option value="">— اختار المادة —</option>'}${opts}</select></div>
    <div class="field"><label>النوع</label>
      <select id="f_kind"><option value="lecture">محاضرة (نظري)</option><option value="practical">سكشن / عملي</option></select></div>
    <div class="grid2">
      <div class="field"><label>اليوم</label>
        <select id="f_day">${DAYS.map((d, i) => `<option value="${i}" ${i === ui.day ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>المكان</label><input type="text" id="f_place" placeholder="مدرج / معمل"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>من</label><input type="time" id="f_start" value="08:00"></div>
      <div class="field"><label>لـ</label><input type="time" id="f_end" value="10:00"></div>
    </div>
    <div class="field"><label>المجموعة/الشعبة (اختياري)</label><input type="text" id="f_group" placeholder="مثال: مجموعة ٣"></div>
    <button class="btn block" data-act="save-session">حفظ المحاضرة</button>`;
  openSheet('محاضرة جديدة', body);
}

function staffForm() {
  const body = `
    <div class="field"><label>الاسم</label><input type="text" id="s_name" placeholder="د. …"></div>
    <div class="grid2">
      <div class="field"><label>الدور</label><select id="s_role">${ROLES.map(r => `<option>${r}</option>`).join('')}</select></div>
      <div class="field"><label>القسم</label><select id="s_dept"><option value="">—</option>${DEPTS.map(d => `<option value="${d.code}">${esc(d.name)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>المادة</label><input type="text" id="s_course" placeholder="اسم المادة"></div>
    <div class="field"><label>تليفون/إيميل (اختياري)</label><input type="tel" id="s_phone"></div>
    <div class="field"><label>ملاحظات</label><textarea id="s_note" rows="2"></textarea></div>
    <button class="btn block" data-act="save-staff">حفظ</button>`;
  openSheet('ضيف دكتور/معيد', body);
}

function settingsSheet() {
  const p = S.profile;
  const progs = CUR ? Object.keys(CUR.programs) : [];
  const body = `
    <div class="field"><label>الفرقة</label>
      <select id="p_level">${Object.keys(LEVELS).map(l => `<option value="${l}" ${l === p.level ? 'selected' : ''}>${LEVELS[l]}</option>`).join('')}</select></div>
    <div class="field"><label>البرنامج (للفرقة التالتة والرابعة)</label>
      <select id="p_program"><option value="">—</option>${progs.map(x => `<option ${x === p.program ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
    <div class="field"><label>رقمك في كشف الكلية</label><input type="tel" id="p_no" inputmode="numeric" placeholder="مثال: 1250" value="${esc(p.studentNo || '')}"></div>
    <div class="field"><label>مجموعتك في الجدول الأسبوعي</label>
      <select id="p_group"><option value="">—</option>${['A', 'B', 'C', 'D', 'E', 'اللائحة القديمة'].map(g => `<option value="${esc(g)}" ${g === p.group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
    <div class="field"><label>اللائحة اللي بتمتحن بيها</label>
      <select id="p_bylaw">
        <option value="new" ${p.bylaw !== 'old' ? 'selected' : ''}>اللائحة الجديدة</option>
        <option value="old" ${p.bylaw === 'old' ? 'selected' : ''}>اللائحة القديمة</option>
      </select>
      <p class="small" style="margin-top:4px">المواعيد والمقررات بتختلف بين اللائحتين — اختار اللي مكتوب في كشفك.</p></div>
    <div class="grid2">
      <div class="field"><label>بداية الترم</label><input type="date" id="p_start" value="${esc(p.termStart)}"></div>
      <div class="field"><label>نهاية الترم</label><input type="date" id="p_end" value="${esc(p.termEnd)}"></div>
    </div>
    <div class="field"><label>التنبيه قبل المحاضرة</label>
      <select id="p_rem">${[5, 10, 15, 30, 60].map(m => `<option value="${m}" ${m === S.settings.reminderMin ? 'selected' : ''}>${m} دقيقة</option>`).join('')}</select></div>
    <div class="switch"><span>تنبيهات المتصفح</span><input type="checkbox" id="p_notify" ${S.settings.notify ? 'checked' : ''}></div>
    <p class="small" style="margin:8px 0 14px">تنبيهات المتصفح بتشتغل والتطبيق مفتوح. عشان تتنبه والموبايل مقفول، نزّل المواعيد لكالندر الآيفون (زرار تحت) — الكالندر هو اللي بيرن.</p>
    <button class="btn block" data-act="save-settings">حفظ الإعدادات</button>
    <div class="row" style="margin-top:12px">
      <button class="btn ghost" data-act="export-ics">تنزيل المواعيد لكالندر</button>
      <button class="btn ghost" data-act="backup">نسخة احتياطية</button>
      <button class="btn ghost" data-act="restore">استرجاع</button>
    </div>
    <input type="file" id="restoreFile" accept="application/json" hidden>
    <p class="section-title">أسئلتي ليك</p>
    <p class="small" style="margin-bottom:10px">لو غيّرت فرقتك أو مجموعتك، خلّيني أسألك من الأول وأظبط كل حاجة.</p>
    <button class="btn ghost block" data-act="onboarding" style="margin-bottom:14px">غيّر إجاباتي من الأول</button>
    <p class="section-title">عن التطبيق</p>
    <div class="card tight">
      <div class="kv" style="margin-top:0"><span>الاسم</span><b>Leader</b></div>
      <div class="kv"><span>من إنشاء</span><b>Mustafa Mahmoud Attia</b></div>
      <p class="small" style="margin-top:6px">تطبيق طالب لكلية الزراعة جامعة دمنهور — المستوى الأول والتاني.</p>
    </div>
    <p class="section-title">المصادر</p>
    <div class="card tight">
      <p class="small">المنهج وأكواد المقررات والأقسام: ${esc(CUR ? CUR.meta.source : 'اللائحة الرسمية')} — <a href="${esc(CUR ? CUR.meta.sourceUrl : '#')}" target="_blank" rel="noopener">الملف الرسمي</a>.</p>
      <p class="small" style="margin-top:6px">قاعدة الغياب (١٠٪ إنذار أول، ٢٥٪ إنذار تاني) من المادة ١٣ في نفس اللائحة.</p>
      <p class="small" style="margin-top:6px">الجداول والأسماء: مش منشورة رسمياً بشكل أقدر أتأكد منه، فمفيش بيانات مخترعة جوه التطبيق.</p>
    </div>
    <p class="section-title">إضافة للتطبيق على الآيفون</p>
    <p class="small">Safari → زرار المشاركة → «إضافة إلى الشاشة الرئيسية».</p>
    <p class="section-title">إعادة ضبط</p>
    <button class="btn danger block" data-act="reset">مسح كل البيانات من الموبايل</button>`;
  openSheet('الإعدادات', body);
}

/* ---------------- calendar export ---------------- */
function pad(n) { return String(n).padStart(2, '0'); }
function icsDate(d) { return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T`; }
function exportICS() {
  if (!S.sessions.length) { toast('ضيف محاضرات في الجدول الأول'); return; }
  const now = new Date();
  const start = S.profile.termStart ? parseISO(S.profile.termStart) : now;
  const end = S.profile.termEnd ? parseISO(S.profile.termEnd) : addDays(now, 112);
  const until = icsDate(end) + '235959';
  let out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//zra3a dمنهور//AR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:جدول زراعة دمنهور'];
  S.sessions.forEach(s => {
    let d = new Date(start);
    while (((d.getDay() + 1) % 7) !== Number(s.day)) d = addDays(d, 1);
    const dt = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${s.start.replace(':', '')}00`;
    const dtEnd = s.end ? `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${s.end.replace(':', '')}00` : dt;
    out.push('BEGIN:VEVENT');
    out.push(`UID:${s.id}@zra3a`);
    out.push(`DTSTAMP:${icsDate(now)}${pad(now.getHours())}${pad(now.getMinutes())}00Z`);
    out.push(`DTSTART:${dt}`);
    out.push(`DTEND:${dtEnd}`);
    out.push(`RRULE:FREQ=WEEKLY;UNTIL=${until}`);
    out.push(`SUMMARY:${(s.title || '')} (${s.kind === 'practical' ? 'عملي' : 'محاضرة'})`);
    if (s.place) out.push(`LOCATION:${s.place}`);
    out.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${s.title || ''}`, `TRIGGER:-PT${S.settings.reminderMin}M`, 'END:VALARM');
    out.push('END:VEVENT');
  });
  out.push('END:VCALENDAR');
  const blob = new Blob([out.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'zra3a-schedule.ics';
  document.body.appendChild(a); a.click(); a.remove();
  toast('نزّل الملف وافتحه عشان يضيف المواعيد للكالندر');
}

/* ---------------- notifications ---------------- */
async function askNotify() {
  if (!('Notification' in window)) { toast('المتصفح مش بيدعم التنبيهات'); return false; }
  const perm = await Notification.requestPermission();
  S.settings.notify = perm === 'granted';
  save();
  if (!S.settings.notify) toast('التنبيهات مرفوضة من إعدادات الموبايل');
  return S.settings.notify;
}
async function notifyNow(title, body) {
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar' });
      return;
    }
  } catch (e) { }
  try { new Notification(title, { body, dir: 'rtl', lang: 'ar' }); } catch (e) { }
}
function checkReminders() {
  if (!S.settings.notify || !S.sessions.length) return;
  const now = new Date();
  const di = todayIdx();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  sessionsOfDay(di).forEach(s => {
    const lead = toMin(s.start) - S.settings.reminderMin;
    const k = iso(now) + '|' + s.id;
    if (nowMin >= lead && nowMin < lead + 2 && S.settings.lastNotified !== k) {
      S.settings.lastNotified = k; save();
      notifyNow('بعد ' + S.settings.reminderMin + ' دقيقة', `${s.title} — ${fmtTime(s.start)}${s.place ? ' · ' + s.place : ''}`);
    }
  });
}

/* ---------------- actions ---------------- */
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;

  if (act === 'day') { ui.day = Number(btn.dataset.day); renderSchedule(); }
  if (act === 'level') { ui.level = btn.dataset.level; ui.search = ''; renderCurriculum(); }
  if (act === 'sem') { ui.sem = btn.dataset.sem; renderCurriculum(); }
  if (act === 'program') { ui.program = btn.dataset.program; renderCurriculum(); }
  if (act === 'dept') { ui.dept = btn.dataset.dept; renderStaff(); }

  if (act === 'mark') {
    setAtt(btn.dataset.date, btn.dataset.sid, btn.dataset.val);
    render();
  }
  if (act === 'add-session') sessionForm('');
  if (act === 'add-session-for') { closeSheet(); sessionForm(btn.dataset.code); }
  if (act === 'del-session') {
    S.sessions = S.sessions.filter(s => s.id !== btn.dataset.sid); save(); renderSchedule(); toast('اتمسحت');
  }
  if (act === 'save-session') {
    const code = $('#f_code').value;
    if (!code) { toast('اختار المادة'); return; }
    const c = CUR_INDEX.get(code);
    const s = {
      id: uid(), code, title: c ? c.title : code,
      kind: $('#f_kind').value, day: $('#f_day').value,
      start: $('#f_start').value || '08:00', end: $('#f_end').value || '',
      place: $('#f_place').value.trim(), group: $('#f_group').value.trim()
    };
    S.sessions.push(s); save(); closeSheet(); render(); toast('اتضافت للجدول');
  }
  if (act === 'course') openCourse(btn.dataset.code);
  if (act === 'install-app') {
    if (INSTALL_EVT) { INSTALL_EVT.prompt(); INSTALL_EVT = null; }
    else toast('من قائمة المتصفح اختار «تثبيت التطبيق»');
    return;
  }
  if (act === 'books-year') {
    ui.booksYear = btn.dataset.year;
    renderBooks();
    return;
  }
  if (act === 'book') {
    const b = allBooks().find(x => String(x.id) === btn.dataset.id);
    if (b) bookSheet(b);
  }
  if (act === 'course-att') openCourseAttendance(btn.dataset.code);
  if (act === 'del-att') {
    delete S.attendance[btn.dataset.key]; save(); closeSheet(); renderAttendance(); toast('اتمسح');
  }
  if (act === 'save-book') {
    const code = btn.dataset.code;
    S.books[code] = { title: $('#bookTitle').value.trim(), note: $('#bookNote').value.trim() };
    save(); closeSheet(); render(); toast('اتحفظ');
  }
  if (act === 'add-staff') staffForm();
  if (act === 'save-staff') {
    const name = $('#s_name').value.trim();
    if (!name) { toast('اكتب الاسم'); return; }
    S.staff.push({ id: uid(), name, role: $('#s_role').value, dept: $('#s_dept').value, course: $('#s_course').value.trim(), phone: $('#s_phone').value.trim(), note: $('#s_note').value.trim() });
    save(); closeSheet(); renderStaff(); toast('اتضاف');
  }
  if (act === 'del-staff') {
    S.staff = S.staff.filter(x => x.id !== btn.dataset.id); save(); renderStaff(); toast('اتمسح');
  }
  if (act === 'open-settings') settingsSheet();
  if (act === 'theory') { ui.theory = btn.dataset.id; renderExams(); }
  if (act === 'onboarding') { closeSheet(); wizOpen(); }
  if (act === 'goto') { closeSheet(); go(btn.dataset.view); }
  if (act === 'import-timetable') importTimetable();
  if (act === 'save-settings') {
    S.profile.level = $('#p_level').value;
    S.profile.program = $('#p_program').value || null;
    S.profile.studentNo = ($('#p_no').value || '').replace(/[^0-9]/g, '');
    S.profile.group = $('#p_group') ? $('#p_group').value : '';
    S.profile.bylaw = $('#p_bylaw') ? $('#p_bylaw').value : (S.profile.bylaw || 'new');
    ui.theory = null;
    S.profile.termStart = $('#p_start').value;
    S.profile.termEnd = $('#p_end').value;
    S.settings.reminderMin = Number($('#p_rem').value);
    const want = $('#p_notify').checked;
    if (want && !S.settings.notify) await askNotify(); else S.settings.notify = want;
    save(); ui.level = S.profile.level; closeSheet(); render(); toast('اتحفظت الإعدادات');
  }
  if (act === 'export-ics') exportICS();
  if (act === 'backup') {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'zra3a-backup.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  if (act === 'restore') {
    const f = $('#restoreFile'); if (f) { f.value = ''; f.click(); }
  }
  if (act === 'reset') {
    if (confirm('هتمسح كل بياناتك من الموبايل (الجدول والغياب). متأكد؟')) {
      localStorage.removeItem(KEY); S = structuredClone(DEFAULTS); closeSheet(); render(); toast('اتمسح كله');
    }
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'restoreFile' && e.target.files && e.target.files[0]) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const parsed = JSON.parse(fr.result);
        S = Object.assign(structuredClone(DEFAULTS), parsed);
        save(); closeSheet(); render(); toast('اتسترجع');
      } catch (err) { toast('الملف مش سليم'); }
    };
    fr.readAsText(e.target.files[0]);
  }
});
$('#btnSettings').addEventListener('click', settingsSheet);

/* ---------------- boot ---------------- */
async function boot() {
  await Promise.all([loadCurriculum(), loadExams(), loadTimetable(), loadTheory(), loadBooks()]);
  ui.level = S.profile.level;
  ui.program = S.profile.program;
  render();
  setInterval(() => { if (ui.view === 'today') renderToday(); }, 30000);
  setInterval(checkReminders, 30000);
  checkReminders();
  if (!S.profile.onboarded) wizOpen();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
boot();

/* ================= onboarding wizard ================= */
const WIZ = { step: 0, level: '1', bylaw: 'new', group: '', no: '', auto: true };

function wizOpen() {
  WIZ.step = 0;
  WIZ.level = S.profile.level || '1';
  WIZ.bylaw = S.profile.bylaw || 'new';
  WIZ.group = S.profile.group || '';
  WIZ.no = S.profile.studentNo || '';
  WIZ.auto = true;
  let el = document.getElementById('wizard');
  if (!el) {
    el = document.createElement('div');
    el.id = 'wizard';
    el.className = 'wiz';
    el.innerHTML = '<div class="wiz-card" id="wizCard"></div>';
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-wiz]');
      if (!b) return;
      wizAct(b.dataset.wiz, b.dataset.val);
    });
  }
  el.classList.add('open');
  wizRender();
}
function wizClose() { const el = document.getElementById('wizard'); if (el) el.classList.remove('open'); }
function wizDots(at) {
  return `<div class="wiz-dots">${[0, 1, 2, 3].map(i => `<i class="${i <= at ? 'on' : ''}"></i>`).join('')}</div>`;
}
function wizRender() {
  const card = document.getElementById('wizCard');
  if (!card) return;
  const closeBtn = S.profile.onboarded ? '<button class="wiz-close" data-wiz="close" aria-label="إغلاق">✕</button>' : '';
  let html = '';
  if (WIZ.step === 0) {
    html = `<h2>أهلاً 👋 أنا Leader</h2>
      <p class="lead">٣ أسئلة صغيرة وأنا أظبطلك التطبيق على مقاسك: جدولك، مجموعتك، ومواعيد امتحاناتك. مش هتدور على حاجة بنفسك.</p>
      <div class="opts">
        <div class="opt" aria-pressed="true"><div><div class="t">٣ أسئلة · أقل من دقيقة</div><div class="s">تقدر تغيّر أي إجابة بعدين من الإعدادات</div></div><span class="tick">✓</span></div>
      </div>
      <div class="wiz-actions"><button class="btn block" data-wiz="next">يلا نبدأ</button></div>`;
  } else if (WIZ.step === 1) {
    html = `<h2>أنت في أي فرقة؟</h2><p class="lead">دلوقتي التطبيق فيه المستوى الأول والتاني.</p>
      <div class="opts">
        <button class="opt" data-wiz="level" data-val="1" aria-pressed="${WIZ.level === '1'}"><div><div class="t">الفرقة الأولى</div><div class="s">مستوى أول</div></div><span class="tick">✓</span></button>
        <button class="opt" data-wiz="level" data-val="2" aria-pressed="${WIZ.level === '2'}"><div><div class="t">الفرقة التانية</div><div class="s">مستوى تاني</div></div><span class="tick">✓</span></button>
      </div>
      <div class="wiz-actions"><button class="btn ghost" data-wiz="back">رجوع</button><button class="btn" data-wiz="next">التالي</button></div>`;
  } else if (WIZ.step === 2) {
    html = `<h2>بتمتحن بأنهي لائحة؟</h2><p class="lead">المواعيد والمقررات بتختلف. لو مش متأكد اختار الجديدة — دي لائحة ٢٠٢٥ للمستجدين.</p>
      <div class="opts">
        <button class="opt" data-wiz="bylaw" data-val="new" aria-pressed="${WIZ.bylaw === 'new'}"><div><div class="t">اللائحة الجديدة</div><div class="s">امتحانات ٩:٣٠ – ١١:٣٠ ص</div></div><span class="tick">✓</span></button>
        <button class="opt" data-wiz="bylaw" data-val="old" aria-pressed="${WIZ.bylaw === 'old'}"><div><div class="t">اللائحة القديمة</div><div class="s">امتحانات ١٢ – ٢ ظ</div></div><span class="tick">✓</span></button>
      </div>
      <div class="wiz-actions"><button class="btn ghost" data-wiz="back">رجوع</button><button class="btn" data-wiz="next">التالي</button></div>`;
  } else if (WIZ.step === 3) {
    html = `<h2>مجموعتك إيه؟</h2><p class="lead">مكتوبة في جدول الكلية أو في كشف المجموعات.</p>
      <div class="chips-grid">${['A', 'B', 'C', 'D', 'E'].map(g => `<button class="chip-lg" data-wiz="group" data-val="${g}" aria-pressed="${WIZ.group === g}">${g}</button>`).join('')}</div>
      <div class="switch" style="margin-top:16px"><span>ظبّط جدولي الأسبوعي تلقائيًا</span><input type="checkbox" id="wizAuto" ${WIZ.auto ? 'checked' : ''}></div>
      <div class="wiz-actions"><button class="btn ghost" data-wiz="back">رجوع</button><button class="btn" data-wiz="finish">خلّص وظبّطلي</button></div>`;
  }
  card.innerHTML = `<div class="wiz-top">${wizDots(WIZ.step)}${closeBtn}</div>` + html;
}
function wizAct(act, val) {
  if (act === 'close') return wizClose();
  if (act === 'back') { WIZ.step = Math.max(0, WIZ.step - 1); return wizRender(); }
  if (act === 'level') { WIZ.level = val; return wizRender(); }
  if (act === 'bylaw') { WIZ.bylaw = val; return wizRender(); }
  if (act === 'group') { WIZ.group = val; return wizRender(); }
  if (act === 'next') {
    if (WIZ.step === 3 && !WIZ.group) { toast('اختار مجموعتك الأول'); return; }
    WIZ.step = Math.min(3, WIZ.step + 1);
    return wizRender();
  }
  if (act === 'finish') {
    const autoEl = document.getElementById('wizAuto');
    S.profile.level = WIZ.level;
    S.profile.bylaw = WIZ.bylaw;
    S.profile.group = WIZ.group;
    S.profile.onboarded = true;
    ui.level = S.profile.level;
    ui.theory = null;
    save();
    if (autoEl && autoEl.checked && groupEntries()) importTimetable();
    wizClose();
    go('today');
    render();
    toast('تمام — التطبيق اتظبط على مقاسك');
  }
}
