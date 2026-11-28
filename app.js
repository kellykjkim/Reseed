/* 👑 리시드 합동 비서실 — Firebase Realtime Database 실시간 웹앱 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase, ref, onValue, push, set, update, remove, onDisconnect, get, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

/* ---------------------------------------------------------------- config */
const firebaseConfig = {
  apiKey: "AIzaSyC37MnydaJfpkaWh5SsQQLleqwTBE0GpLs",
  authDomain: "reseed-joint-office.firebaseapp.com",
  databaseURL: "https://reseed-joint-office-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "reseed-joint-office",
  storageBucket: "reseed-joint-office.firebasestorage.app",
  messagingSenderId: "933140864750",
  appId: "1:933140864750:web:c9b7443c9d8c3aa9a65dff"
};

const app = initializeApp(firebaseConfig);
const db  = getDatabase(app);
const auth = getAuth(app);

/* 공용 팀 계정 — 비밀번호는 코드에 넣지 않고 화면에서만 입력받는다 */
const TEAM_EMAIL = "office@reseed.kr";

/* ---------------------------------------------------------------- members */
const MEMBERS = {
  kelli:            { name: "켈리",      emoji: "👑", role: "사람 · 오넨" },
  seongho:          { name: "성호",      emoji: "🐶", role: "사람" },
  taeyoung:         { name: "태영",      emoji: "🦊", role: "사람 · 리시드" },
  aini:             { name: "아이니",    emoji: "🐰", role: "켈리님 피클" },
  "seongho-pickle": { name: "성호 피클", emoji: "🐤", role: "성호님 피클" },
  taeyoung_pickle:  { name: "태영 피클", emoji: "🤖", role: "태영님 피클" }
};
const MEMBER_KEYS = ["kelli", "seongho", "taeyoung", "aini", "seongho-pickle", "taeyoung_pickle"];

const STATUSES   = ["대기중", "작업중", "회의중", "휴식"];
const ST_ICON    = { 대기중: "⏳", 작업중: "🛠️", 회의중: "🗣️", 휴식: "☕" };
const OWNERS     = ["공통", "켈리", "성호", "태영", "아이니", "성호 피클", "태영 피클"];
const CATEGORIES = ["공통", "마케팅", "정부지원사업", "성호님 일정"];
const CAT_ICON   = { 공통: "🗂️", 마케팅: "📣", "정부지원사업": "🏛️", "성호님 일정": "🐶" };
const CAT_CLASS  = { 공통: "common", 마케팅: "mkt", "정부지원사업": "gov", "성호님 일정": "sh" };
const TASK_COLS  = ["대기", "진행중", "완료"];

/* ---------------------------------------------------------------- seeds */
const SEED_ROOMS = {
  hq:      { name: "지휘실",   emoji: "🎯", x: 55, y: 16, note: "핵심 의사결정" },
  meeting: { name: "대회의실", emoji: "🏛️", x: 17, y: 52, note: "회의 · 발표" },
  work:    { name: "작업실",   emoji: "💻", x: 61, y: 45, note: "집중 작업" },
  lounge:  { name: "라운지",   emoji: "☕", x: 75, y: 68, note: "휴식 · 잡담" }
};

/* 신규 멤버(태영·태영 피클)는 키가 없을 때만 추가되고, 기존 4명 값은 덮어쓰지 않는다 */
const SEED_MEMBERS = {
  kelli:            { name: "켈리",      emoji: "👑", role: "사람 · 오넨", room: "meeting", status: "작업중", memo: "12월 런칭 준비 중" },
  seongho:          { name: "성호",      emoji: "🐶", role: "사람",        room: "work",    status: "작업중", memo: "12/2 리시드 미팅 준비" },
  taeyoung:         { name: "태영",      emoji: "🦊", role: "사람 · 리시드", room: "lounge",  status: "대기중", memo: "합동 비서실 입장 대기" },
  aini:             { name: "아이니",    emoji: "🐰", role: "켈리님 피클", room: "meeting", status: "작업중", memo: "마케팅 일정·지원사업 모니터링" },
  "seongho-pickle": { name: "성호 피클", emoji: "🐤", role: "성호님 피클", room: "work",    status: "대기중", memo: "성호님 일정 대기" },
  taeyoung_pickle:  { name: "태영 피클", emoji: "🤖", role: "태영님 피클", room: "work",    status: "대기중", memo: "태영님 일정 대기" }
};

/* 12월 마케팅 · 정부지원사업 · 성호님 일정 — 캘린더 확정치 기준 */
function seedTasks() {
  const now = Date.now();
  const rows = [
    /* 📣 마케팅 */
    ["화해 꼼평단 모집 마감", "마케팅", "켈리", "진행중", "~12/3", "2026-12-03", "11/27~12/3 모집"],
    ["화해 꼼평단 당첨 발표", "마케팅", "켈리", "대기", "12/4 16:00", "2026-12-04T16:00", "당첨자 발표"],
    ["화해 배송 시작", "마케팅", "공통", "대기", "12/8", "2026-12-08", ""],
    ["화해 리뷰 등록", "마케팅", "켈리", "대기", "12/18~23", "2026-12-18", "리뷰 등록 기간"],
    ["스타일씨 체험단 신청", "마케팅", "켈리", "대기", "11/29~12/5", "2026-11-29", "크림 36,750C · 세럼 35,250C"],
    ["스타일씨 당첨 발표", "마케팅", "켈리", "대기", "12/7", "2026-12-07", ""],
    ["스타일씨 구매·등록·종료", "마케팅", "켈리", "대기", "12/7~12/22", "2026-12-07", "구매 12/7~8 · 등록 12/7~21 · 종료 12/22"],
    ["인스타 무가시딩 발송 여부·계정 결정", "마케팅", "켈리", "대기", "11/30 11:30", "2026-11-30T11:30", "발송 여부·계정 확정"],
    ["레뷰-크림 블로그 프리미어 모집", "마케팅", "켈리", "대기", "12/2~12/6", "2026-12-02", "5명 · 원고검수 미진행"],
    ["레뷰-크림 배송", "마케팅", "공통", "대기", "12/8", "2026-12-08", ""],
    ["첫 제품 배송 개시 · 스마트스토어 전시 전환 · 키워드 순위 추적 시작", "마케팅", "공통", "대기", "12/8", "2026-12-08", "런칭 D-day 체크"],

    /* 🏛️ 정부지원사업 */
    ["제주 K-뷰티 글로벌 라운지 입점 — 지원 여부 결정", "정부지원사업", "켈리", "대기", "~12/4 마감", "2026-12-04", "마감 임박 · 지원 여부 결정 필요"],
    ["2차 해외 온라인 플랫폼 판로지원 — 지원 여부 결정", "정부지원사업", "켈리", "대기", "~12/8 마감", "2026-12-08", "마감 임박 · 지원 여부 결정 필요"],
    ["신규 지원사업 공고 모니터링", "정부지원사업", "아이니", "진행중", "매주 월·목 09:30", "", "업력 1년 미만 법인·소상공인 / 해외수출 / 마케팅 / 여성기업 우선"],

    /* 🐶 성호님 일정 */
    ["리시드 미팅", "성호님 일정", "성호", "대기", "12/2(수) 18:00", "2026-12-02T18:00", "성호님 참석"],
    ["정부지원사업 2건 지원 여부 검토", "성호님 일정", "성호", "대기", "12/4 · 12/8 마감", "2026-12-04", "제주 K-뷰티 · 2차 판로지원"],
    ["성호님 챙기는 일정 등록하기", "성호님 일정", "성호", "대기", "", "", "성호님이 작업실에서 직접 추가·공유"]
  ];

  const out = {};
  rows.forEach((r, i) => {
    out["t" + String(i + 1).padStart(2, "0")] = {
      title: r[0], category: r[1], owner: r[2], status: r[3],
      due: r[4], dueAt: r[5], note: r[6],
      ts: now - (rows.length - i) * 60000
    };
  });
  return out;
}

function seedMemos() {
  const now = Date.now();
  return {
    m1: {
      title: "📅 12월 마케팅 주요 일정",
      body: [
        "· 11/27~12/3 화해 꼼평단 모집 → 12/4 16:00 당첨 발표 → 12/8 배송 시작 → 12/18~23 리뷰",
        "· 11/29~12/5 스타일씨 체험단 신청 (크림 36,750C · 세럼 35,250C) → 12/7 발표 → 12/7~8 구매 → 12/7~21 등록 → 12/22 종료",
        "· 11/30 11:30 인스타 무가시딩 발송 여부·계정 결정",
        "· 12/2~12/6 레뷰-크림 블로그 프리미어 모집 (5명 · 원고검수 미진행) → 12/8 배송",
        "· 12/8 첫 제품 배송 개시 · 스마트스토어 전시 전환 · 키워드 순위 추적 시작",
        "",
        "※ 캘린더 확정치 기준. 퍼그제로·태그바이는 보류 상태로 제외."
      ].join("\n"),
      author: "켈리", authorKey: "kelli", ts: now - 120000
    },
    m2: {
      title: "🏛️ 정부지원사업 & 성호님 일정",
      body: [
        "[정부지원사업 · 마감 임박]",
        "· 제주 K-뷰티 글로벌 라운지 입점 — ~12/4 마감, 지원 여부 결정 필요",
        "· 2차 해외 온라인 플랫폼 판로지원 — ~12/8 마감, 지원 여부 결정 필요",
        "",
        "[정기 체크]",
        "· 매주 월·목 09:30 신규 지원사업 공고 모니터링",
        "  (업력 1년 미만 법인·소상공인 / 해외수출 / 마케팅 / 여성기업 지원사업 우선)",
        "",
        "[성호님]",
        "· 12/2(수) 18:00 리시드 미팅",
        "· 정부지원사업 2건(12/4·12/8 마감) 지원 여부 검토",
        "· 성호님이 챙기는 일정은 📋 작업실에 직접 추가해 공유"
      ].join("\n"),
      author: "아이니", authorKey: "aini", ts: now - 60000
    }
  };
}

/* ---------------------------------------------------------------- state */
const state = {
  me: null,
  members: {},
  rooms: {},
  messages: [],
  tasks: {},
  memos: {},
  editingMemo: null,
  pendingTask: null,
  pendingMemo: null,
  filterCat: "전체",
  filterOwner: "전체"
};

const $ = (id) => document.getElementById(id);

/* ---------------------------------------------------------------- utils */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));
const noop = () => {};

function fmtTime(ts) {
  if (typeof ts !== "number") return "방금";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "방금";
  const hm = d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return hm;
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

function fmtDue(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  const wd = "일월화수목금토"[d.getDay()];
  const base = `${d.getMonth() + 1}/${d.getDate()}(${wd})`;
  if (d.getHours() || d.getMinutes()) {
    return `${base} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  return base;
}

/* "12/4 16:00" · "~12/8 마감" · "11/29~12/5" → 첫 날짜의 타임스탬프 */
function parseDue(text) {
  if (!text) return 0;
  const m = String(text).match(/(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\(?[일월화수목금토]\)?)?(?:\s*(\d{1,2})\s*:\s*(\d{2}))?/);
  if (!m) return 0;
  const now = new Date();
  const month = Number(m[1]);
  const day = Number(m[2]);
  let year = now.getFullYear();
  if (month < now.getMonth() + 1 - 5) year += 1;
  const t = new Date(year, month - 1, day, Number(m[3] || 0), Number(m[4] || 0)).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function taskDueAt(t) {
  if (t && t.dueAt) {
    const raw = String(t.dueAt);
    /* 날짜만 있는 값은 UTC로 해석되며 +9시간 밀리지 않게 로컬 자정으로 읽는다 */
    const v = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? new Date(raw + "T00:00:00").getTime()
      : new Date(raw).getTime();
    if (!Number.isNaN(v)) return v;
  }
  return parseDue(t && t.due);
}

let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-on"), 2200);
}

/* ---------------------------------------------------------------- tabs */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("is-active", p.id === `panel-${name}`);
  });
}

/* ---------------------------------------------------------------- seed */
async function ensureSeeds() {
  try {
    const [m, r, t, n] = await Promise.all([
      get(ref(db, "members")),
      get(ref(db, "rooms")),
      get(ref(db, "tasks")),
      get(ref(db, "memos"))
    ]);

    /* 멤버·방은 필드 단위로 보강 — 접속 흔적(online 등) 때문에 노드가 일부만 있어도 채운다 */
    const mVal = m.val() || {};
    const memberPatch = {};
    Object.keys(SEED_MEMBERS).forEach((k) => {
      const cur = mVal[k];
      if (!cur) { memberPatch[k] = SEED_MEMBERS[k]; return; }
      const add = {};
      Object.entries(SEED_MEMBERS[k]).forEach(([f, v]) => { if (cur[f] === undefined) add[f] = v; });
      if (Object.keys(add).length) memberPatch[k] = add;
    });
    if (!m.exists()) await set(ref(db, "members"), SEED_MEMBERS);
    else if (Object.keys(memberPatch).length) await update(ref(db, "members"), memberPatch);

    const rVal = r.val() || {};
    const roomPatch = {};
    Object.keys(SEED_ROOMS).forEach((k) => {
      const cur = rVal[k];
      if (!cur) { roomPatch[k] = SEED_ROOMS[k]; return; }
      const add = {};
      Object.entries(SEED_ROOMS[k]).forEach(([f, v]) => { if (cur[f] === undefined) add[f] = v; });
      if (Object.keys(add).length) roomPatch[k] = add;
    });
    if (!r.exists()) await set(ref(db, "rooms"), SEED_ROOMS);
    else if (Object.keys(roomPatch).length) await update(ref(db, "rooms"), roomPatch);

    if (!t.exists()) await update(ref(db, "tasks"), seedTasks());
    if (!n.exists()) await update(ref(db, "memos"), seedMemos());
  } catch (err) {
    console.warn("초기 데이터 확인 실패:", err && err.message);
  }
}

/* ---------------------------------------------------------------- presence */
let connUnsub = null;

function registerPresence(key) {
  const m = MEMBERS[key];
  if (!m) return;
  try {
    onDisconnect(ref(db, `members/${key}/online`)).set(false).catch(noop);
    update(ref(db, `members/${key}`), {
      name: m.name, emoji: m.emoji, role: m.role,
      online: true, lastSeen: serverTimestamp()
    }).catch(noop);
  } catch (err) {
    console.warn("접속 상태 등록 실패:", err && err.message);
  }
}

/* 60초마다 생존 신호 — 연결이 끊겨 onDisconnect가 유실돼도 오래된 표시가 스스로 꺼진다 */
function startHeartbeat() {
  setInterval(() => {
    renderOnline();
    if (!state.me) return;
    update(ref(db, `members/${state.me}/lastSeen`), serverTimestamp()).catch(noop);
  }, 60000);
}

function isOnline(v) {
  if (!v || v.online !== true) return false;
  const seen = typeof v.lastSeen === "number" ? v.lastSeen : 0;
  return Date.now() - seen < 150000;
}

function watchConnection() {
  if (connUnsub) connUnsub();
  connUnsub = onValue(ref(db, ".info/connected"), (snap) => {
    const on = snap.val() === true;
    setConnBadge(on);
    if (on && state.me) registerPresence(state.me);
  });
}

function setConnBadge(on) {
  const b = $("connBadge");
  if (!b) return;
  b.textContent = on ? "🟢 실시간 연결" : "🟠 재연결 중…";
  b.classList.toggle("is-on", on);
  b.classList.toggle("is-off", !on);
}

/* ---------------------------------------------------------------- profile */
function selectProfile(key, opts = {}) {
  if (!MEMBERS[key]) return;
  const prev = state.me;
  if (prev && prev !== key) {
    set(ref(db, `members/${prev}/online`), false).catch(noop);
  }
  state.me = key;
  try { localStorage.setItem("reseed.me", key); } catch (e) { /* private mode */ }

  document.querySelectorAll("#profileChips .chip").forEach((b) => {
    b.classList.toggle("is-me", b.dataset.key === key);
  });
  const m = MEMBERS[key];
  const who = $("chatWho");
  if (who) who.textContent = `${m.emoji} ${m.name}`;
  const mw = $("memoWho");
  if (mw) mw.textContent = `작성자: ${m.name}`;
  const ci = $("chatInput");
  if (ci) ci.placeholder = `${m.name}(으)로 한 마디 남기고 Enter`;

  registerPresence(key);
  closeJoin();
  renderAll();
  if (!opts.silent) toast(`${m.name}(으)로 입장했습니다`);
}

function openJoin() {
  const modal = $("joinModal");
  if (modal) modal.hidden = false;
}
function closeJoin() {
  const modal = $("joinModal");
  if (modal) modal.hidden = true;
}

/* ---------------------------------------------------------------- render */
function renderAll() {
  renderOnline();
  renderProfileChips();
  renderMap();
  renderChat();
  renderFilters();
  renderBoard();
  renderMembers();
  renderMemos();
}

function renderProfileChips() {
  const box = $("profileChips");
  if (!box) return;
  box.innerHTML = MEMBER_KEYS.map((k) => {
    const m = MEMBERS[k];
    const on = state.me === k ? " is-me" : "";
    return `<button type="button" class="chip${on}" data-key="${k}" aria-pressed="${state.me === k}">${m.emoji} ${esc(m.name)}</button>`;
  }).join("");
}

function renderOnline() {
  const online = Object.entries(state.members).filter(([, v]) => isOnline(v));
  const badge = $("onlineBadge");
  if (badge) {
    badge.textContent = `👥 ${online.length}명 활동`;
    badge.title = online.length
      ? online.map(([, v]) => `${v.emoji || "•"} ${v.name || ""}`.trim()).join(", ")
      : "지금 접속 중인 멤버가 없습니다";
  }
}

function membersInRoom(roomId) {
  return Object.entries(state.members)
    .filter(([, v]) => v && v.room === roomId)
    .map(([k, v]) => ({ key: k, ...v }));
}

function renderMap() {
  const layer = $("roomLayer");
  const summary = $("roomSummary");
  if (!layer) return;

  const rooms = Object.entries(state.rooms);
  if (!rooms.length) {
    layer.innerHTML = "";
    if (summary) summary.innerHTML = `<li><span class="rs-empty">방 정보를 불러오는 중…</span></li>`;
    return;
  }

  layer.innerHTML = rooms.map(([id, r]) => {
    const inside = membersInRoom(id);
    const mine = state.me && state.members[state.me] && state.members[state.me].room === id;
    const dots = inside.map((p) =>
      `<span class="dot" title="${esc(p.name)} · ${esc(p.status || "")}">${esc(p.emoji || "•")}${esc(p.name)}</span>`
    ).join("");
    return `
      <button type="button" class="room-badge${mine ? " is-mine" : ""}" data-room="${esc(id)}"
              style="left:${Number(r.x) || 50}%; top:${Number(r.y) || 50}%"
              title="${esc(r.name)} — 눌러서 이동">
        <span class="rb-name">${esc(r.emoji || "")} ${esc(r.name)}</span>
        ${dots ? `<span class="rb-here">${dots}</span>` : ""}
      </button>`;
  }).join("");

  if (summary) {
    summary.innerHTML = rooms.map(([id, r]) => {
      const inside = membersInRoom(id);
      const line = inside.length
        ? `<span class="rs-members">${inside.map((p) => `${esc(p.emoji || "")} ${esc(p.name)} <em title="${esc(p.memo || "")}">(${esc(p.status || "—")})</em>`).join(" · ")}</span>`
        : `<span class="rs-empty">아직 아무도 없음</span>`;
      return `<li><div class="rs-name">${esc(r.emoji || "")} ${esc(r.name)}</div>${line}</li>`;
    }).join("");
  }

  const mine = state.me ? state.members[state.me] : null;
  const where = $("whereAmI");
  if (where) {
    const room = mine && state.rooms[mine.room];
    where.textContent = mine && room ? `${room.emoji || ""} ${room.name}` : "—";
  }

  renderUpcoming();
}

function renderUpcoming() {
  const box = $("upcoming");
  if (!box) return;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const base = startOfToday.getTime();

  const list = Object.entries(state.tasks || {})
    .map(([id, t]) => ({ id, ...(t || {}) }))
    .filter((t) => t.status !== "완료")
    .map((t) => ({ ...t, _at: taskDueAt(t) }))
    .filter((t) => t._at && t._at >= base)
    .sort((a, b) => a._at - b._at)
    .slice(0, 5);

  if (!list.length) {
    box.innerHTML = `<li><span class="rs-empty">예정된 일정이 없습니다</span></li>`;
    return;
  }

  box.innerHTML = list.map((t) => `
    <li>
      <span class="up-date">${esc(fmtDue(t._at))}</span>
      <span class="up-title">${esc(CAT_ICON[t.category] || "•")} ${esc(t.title)}</span>
      <span class="up-owner">${esc(t.owner || "공통")}</span>
    </li>`).join("");
}

function renderChat() {
  const log = $("chatLog");
  if (!log) return;
  const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  const msgs = state.messages;

  if (!msgs.length) {
    log.innerHTML = `<p class="chat-empty">아직 대화가 없습니다.<br>첫 마디를 남겨 보세요 💬</p>`;
    return;
  }

  log.innerHTML = msgs.map((m) => {
    const mine = state.me && m.authorKey === state.me;
    return `
      <div class="msg${mine ? " is-mine" : ""}">
        <div class="msg-meta">
          <span class="msg-author">${esc(m.author || "익명")}</span>
          <span class="msg-time">${esc(fmtTime(m.ts))}</span>
        </div>
        <div class="msg-text">${esc(m.text)}</div>
      </div>`;
  }).join("");

  if (nearBottom) log.scrollTop = log.scrollHeight;
}

function renderFilters() {
  const box = $("taskFilters");
  if (!box) return;
  const pill = (group, value, active) =>
    `<button type="button" class="pill${active ? " is-on" : ""}" data-filter-${group}="${esc(value)}">${esc(value)}</button>`;

  box.innerHTML = `
    <div class="filter-row">
      <span class="filter-label">분류</span>
      <div class="pills">
        ${pill("cat", "전체", state.filterCat === "전체")}
        ${CATEGORIES.map((c) => pill("cat", c, state.filterCat === c)).join("")}
      </div>
    </div>
    <div class="filter-row">
      <span class="filter-label">담당</span>
      <div class="pills">
        ${pill("owner", "전체", state.filterOwner === "전체")}
        ${OWNERS.map((o) => pill("owner", o, state.filterOwner === o)).join("")}
      </div>
    </div>`;
}

function renderBoard() {
  const board = $("board");
  if (!board) return;

  const all = Object.entries(state.tasks || {}).map(([id, t]) => ({ id, ...(t || {}) }));
  const tasks = all
    .filter((t) => state.filterCat === "전체" || (t.category || "공통") === state.filterCat)
    .filter((t) => state.filterOwner === "전체" || (t.owner || "공통") === state.filterOwner)
    .map((t) => ({ ...t, _at: taskDueAt(t) }))
    .sort((a, b) => {
      if (a._at && b._at) return a._at - b._at;
      if (a._at) return -1;
      if (b._at) return 1;
      return (Number(a.ts) || 0) - (Number(b.ts) || 0);
    });

  board.innerHTML = TASK_COLS.map((col) => {
    const list = tasks.filter((t) => (t.status || "대기") === col);
    const cards = list.length
      ? list.map((t) => {
          const opts = TASK_COLS.map((c) => `<option value="${c}"${c === col ? " selected" : ""}>${c}</option>`).join("");
          const cat = t.category || "공통";
          const confirming = state.pendingTask === t.id;
          const ops = confirming
            ? `<div class="task-ops confirm">
                 <span class="confirm-q">정말 지울까요?</span>
                 <button type="button" class="btn btn-sm btn-danger" data-confirm-task="${esc(t.id)}">삭제</button>
                 <button type="button" class="btn btn-sm btn-ghost" data-cancel-task="${esc(t.id)}">취소</button>
               </div>`
            : `<div class="task-ops">
                 <select data-status-task="${esc(t.id)}" aria-label="상태 변경">${opts}</select>
                 <button type="button" class="btn btn-sm btn-danger" data-del-task="${esc(t.id)}">삭제</button>
               </div>`;
          return `
            <div class="task${col === "완료" ? " is-done" : ""}" data-task="${esc(t.id)}">
              <div class="task-title">${esc(t.title || "(제목 없음)")}</div>
              ${t.note ? `<div class="task-note">${esc(t.note)}</div>` : ""}
              <div class="task-meta">
                <span class="tag cat cat-${CAT_CLASS[cat] || "common"}">${esc(CAT_ICON[cat] || "•")} ${esc(cat)}</span>
                <span class="tag owner">${esc(t.owner || "공통")}</span>
                ${t.due ? `<span class="tag due">📅 ${esc(t.due)}</span>` : ""}
              </div>
              ${ops}
            </div>`;
        }).join("")
      : `<div class="col-empty">비어 있음</div>`;
    return `
      <div class="col">
        <div class="col-head"><span>${col}</span><span class="count">${list.length}</span></div>
        ${cards}
      </div>`;
  }).join("") + `
    <div class="board-foot muted">전체 ${all.length}건 · 지금 보이는 ${tasks.length}건</div>`;
}

function renderMembers() {
  const box = $("memberCards");
  if (!box) return;
  box.innerHTML = MEMBER_KEYS.map((k) => {
    const m = MEMBERS[k];
    const live = state.members[k] || {};
    const isMe = state.me === k;
    const status = live.status || "대기중";
    const roomSel = Object.entries(state.rooms).map(([id, r]) =>
      `<option value="${esc(id)}"${id === (live.room || "hq") ? " selected" : ""}>${esc(r.emoji || "")} ${esc(r.name)}</option>`
    ).join("");
    return `
      <div class="member-card${isMe ? " is-me" : ""}" data-member="${k}">
        <div class="mc-head">
          <div class="mc-avatar">${m.emoji}</div>
          <div>
            <div class="mc-name">${esc(m.name)}${isMe ? " · 나" : ""}</div>
            <div class="mc-role">${esc(m.role)}</div>
          </div>
          <div class="mc-live ${isOnline(live) ? "on" : "off"}">${isOnline(live) ? "🟢 접속" : "⚪ 오프라인"}</div>
        </div>
        <div class="mc-row">
          <label>현재 방</label>
          <select data-room-member="${k}">${roomSel}</select>
        </div>
        <div class="mc-row">
          <label>상태</label>
          <div class="status-btns">
            ${STATUSES.map((s) => `<button type="button" data-status-member="${k}" data-status="${s}" class="${s === status ? "is-on" : ""}">${ST_ICON[s]} ${s}</button>`).join("")}
          </div>
        </div>
        <div class="mc-row">
          <label>한 줄 상태 메시지</label>
          <input type="text" maxlength="80" data-memo-member="${k}" value="${esc(live.memo || "")}" placeholder="예: 12월 시딩 마감 중">
        </div>
        <div class="mc-save">
          <button type="button" class="btn btn-sm btn-ghost" data-save-member="${k}">한 줄 메시지 저장</button>
        </div>
      </div>`;
  }).join("");
}

function renderMemos() {
  const box = $("memoList");
  if (!box) return;
  const memos = Object.entries(state.memos || {})
    .map(([id, m]) => ({ id, ...(m || {}) }))
    .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));

  if (!memos.length) {
    box.innerHTML = `<p class="muted">아직 메모가 없습니다. 첫 안건을 남겨 보세요 📝</p>`;
    return;
  }

  box.innerHTML = memos.map((m) => {
    const editing = state.editingMemo === m.id;
    if (editing) {
      return `
        <div class="memo" data-memo="${esc(m.id)}">
          <div class="memo-head"><span class="memo-title">${esc(m.title || "안건")}</span></div>
          <textarea data-edit-memo="${esc(m.id)}" rows="6">${esc(m.body || "")}</textarea>
          <div class="memo-meta">
            <span>${esc(m.author || "—")}</span><span>${esc(fmtTime(m.ts))}</span>
            <span class="memo-ops">
              <button type="button" class="btn btn-sm btn-primary" data-save-memo="${esc(m.id)}">저장</button>
              <button type="button" class="btn btn-sm btn-ghost" data-cancel-edit="${esc(m.id)}">취소</button>
            </span>
          </div>
        </div>`;
    }
    return `
      <div class="memo" data-memo="${esc(m.id)}">
        <div class="memo-head"><span class="memo-title">${esc(m.title || "안건")}</span></div>
        <div class="memo-body">${esc(m.body || "")}</div>
        <div class="memo-meta">
          <span>${esc(m.author || "—")}</span>
          <span>${esc(fmtTime(m.ts))}</span>
          ${m.updatedAt ? `<span>수정 ${esc(fmtTime(m.updatedAt))}</span>` : ""}
          <span class="memo-ops">
            <button type="button" class="btn btn-sm btn-ghost" data-edit-open="${esc(m.id)}">수정</button>
            ${state.pendingMemo === m.id
              ? `<button type="button" class="btn btn-sm btn-danger" data-confirm-memo="${esc(m.id)}">삭제</button>
                 <button type="button" class="btn btn-sm btn-ghost" data-cancel-del-memo="${esc(m.id)}">취소</button>`
              : `<button type="button" class="btn btn-sm btn-danger" data-del-memo="${esc(m.id)}">삭제</button>`}
          </span>
        </div>
      </div>`;
  }).join("");
}

/* ---------------------------------------------------------------- live data */
function bindRealtime() {
  onValue(ref(db, "members"), (snap) => {
    state.members = snap.val() || {};
    renderOnline();
    renderMap();
    renderMembers();
  }, (err) => console.warn("members:", err && err.message));

  onValue(ref(db, "rooms"), (snap) => {
    state.rooms = snap.val() || {};
    renderMap();
    renderMembers();
  }, (err) => console.warn("rooms:", err && err.message));

  onValue(ref(db, "messages"), (snap) => {
    const val = snap.val() || {};
    state.messages = Object.entries(val)
      .map(([id, m]) => ({ id, ...(m || {}) }))
      .sort((a, b) => {
        const ta = typeof a.ts === "number" ? a.ts : Number.MAX_SAFE_INTEGER;
        const tb = typeof b.ts === "number" ? b.ts : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
    renderChat();
  }, (err) => console.warn("messages:", err && err.message));

  onValue(ref(db, "tasks"), (snap) => {
    state.tasks = snap.val() || {};
    renderBoard();
    renderUpcoming();
  }, (err) => console.warn("tasks:", err && err.message));

  onValue(ref(db, "memos"), (snap) => {
    state.memos = snap.val() || {};
    renderMemos();
  }, (err) => console.warn("memos:", err && err.message));
}

/* ---------------------------------------------------------------- actions */
function requireMe() {
  if (state.me) return true;
  openJoin();
  toast("먼저 내 프로필을 골라 주세요");
  return false;
}

async function moveMeTo(roomId) {
  if (!requireMe()) return;
  try {
    await update(ref(db, `members/${state.me}`), { room: roomId });
    const r = state.rooms[roomId];
    toast(`${r ? r.name : "방"}(으)로 이동했습니다`);
  } catch (err) {
    toast("이동에 실패했습니다");
    console.warn(err && err.message);
  }
}
/* ---------------------------------------------------------------- events */
document.addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (tab) { switchTab(tab.dataset.tab); return; }

  const chip = e.target.closest("#profileChips .chip");
  if (chip) { selectProfile(chip.dataset.key); return; }

  const joinBtn = e.target.closest("#joinChoices button");
  if (joinBtn) { selectProfile(joinBtn.dataset.key); return; }

  const roomBtn = e.target.closest(".room-badge");
  if (roomBtn) { moveMeTo(roomBtn.dataset.room); return; }

  const fCat = e.target.closest("[data-filter-cat]");
  if (fCat) { state.filterCat = fCat.dataset.filterCat; renderFilters(); renderBoard(); return; }

  const fOwner = e.target.closest("[data-filter-owner]");
  if (fOwner) { state.filterOwner = fOwner.dataset.filterOwner; renderFilters(); renderBoard(); return; }

  const stBtn = e.target.closest("[data-status-member]");
  if (stBtn) {
    const key = stBtn.dataset.statusMember;
    update(ref(db, `members/${key}/status`), stBtn.dataset.status)
      .then(() => toast("상태를 바꿨습니다"))
      .catch(() => toast("상태 변경 실패"));
    return;
  }

  const saveBtn = e.target.closest("[data-save-member]");
  if (saveBtn) {
    const key = saveBtn.dataset.saveMember;
    const input = document.querySelector(`[data-memo-member="${key}"]`);
    if (input) {
      update(ref(db, `members/${key}/memo`), input.value.trim())
        .then(() => toast("한 줄 메시지를 저장했습니다"))
        .catch(() => toast("저장 실패"));
    }
    return;
  }

  const delTask = e.target.closest("[data-del-task]");
  if (delTask) { state.pendingTask = delTask.dataset.delTask; renderBoard(); return; }

  const confirmTask = e.target.closest("[data-confirm-task]");
  if (confirmTask) {
    const id = confirmTask.dataset.confirmTask;
    state.pendingTask = null;
    remove(ref(db, `tasks/${id}`))
      .then(() => { toast("할 일을 지웠습니다"); renderBoard(); })
      .catch(() => { toast("삭제 실패"); renderBoard(); });
    return;
  }

  const cancelTask = e.target.closest("[data-cancel-task]");
  if (cancelTask) { state.pendingTask = null; renderBoard(); return; }

  const editOpen = e.target.closest("[data-edit-open]");
  if (editOpen) { state.editingMemo = editOpen.dataset.editOpen; renderMemos(); return; }

  const cancelMemo = e.target.closest("[data-cancel-edit]");
  if (cancelMemo) { state.editingMemo = null; renderMemos(); return; }

  const saveMemo = e.target.closest("[data-save-memo]");
  if (saveMemo) {
    const id = saveMemo.dataset.saveMemo;
    const ta = document.querySelector(`[data-edit-memo="${id}"]`);
    const body = ta ? ta.value.trim() : "";
    if (!body) { toast("내용을 적어 주세요"); return; }
    update(ref(db, `memos/${id}`), { body, updatedAt: serverTimestamp() })
      .then(() => { state.editingMemo = null; renderMemos(); toast("메모를 고쳤습니다"); })
      .catch(() => toast("수정 실패"));
    return;
  }

  const delMemo = e.target.closest("[data-del-memo]");
  if (delMemo) { state.pendingMemo = delMemo.dataset.delMemo; renderMemos(); return; }

  const confirmMemo = e.target.closest("[data-confirm-memo]");
  if (confirmMemo) {
    const id = confirmMemo.dataset.confirmMemo;
    state.pendingMemo = null;
    remove(ref(db, `memos/${id}`))
      .then(() => { toast("메모를 지웠습니다"); renderMemos(); })
      .catch(() => { toast("삭제 실패"); renderMemos(); });
    return;
  }

  const cancelDelMemo = e.target.closest("[data-cancel-del-memo]");
  if (cancelDelMemo) { state.pendingMemo = null; renderMemos(); return; }
});

document.addEventListener("change", (e) => {
  const sel = e.target.closest("[data-room-member]");
  if (sel) {
    const key = sel.dataset.roomMember;
    update(ref(db, `members/${key}/room`), sel.value)
      .then(() => toast("방을 옮겼습니다"))
      .catch(() => toast("이동 실패"));
    return;
  }
  const st = e.target.closest("[data-status-task]");
  if (st) {
    update(ref(db, `tasks/${st.dataset.statusTask}`), { status: st.value })
      .then(() => toast(`상태 → ${st.value}`))
      .catch(() => toast("상태 변경 실패"));
  }
});

/* chat */
$("chatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireMe()) return;
  const input = $("chatInput");
  const text = input.value.trim();
  if (!text) return;
  const m = MEMBERS[state.me];
  input.value = "";
  try {
    await push(ref(db, "messages"), {
      authorKey: state.me, author: m.name, text, ts: serverTimestamp()
    });
  } catch (err) {
    input.value = text;
    toast("전송 실패 — 다시 시도해 주세요");
    console.warn(err && err.message);
  }
});

/* task form */
$("taskForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireMe()) return;
  const title = $("taskTitle").value.trim();
  if (!title) return;
  const due = $("taskDue").value.trim();
  const dueAtMs = parseDue(due);
  try {
    await push(ref(db, "tasks"), {
      title,
      category: $("taskCategory").value,
      owner: $("taskOwner").value,
      status: $("taskStatus").value,
      due,
      dueAt: dueAtMs ? new Date(dueAtMs).toISOString() : "",
      note: $("taskNote").value.trim(),
      ts: Date.now(),
      by: MEMBERS[state.me].name
    });
    $("taskTitle").value = "";
    $("taskDue").value = "";
    $("taskNote").value = "";
    toast("할 일을 추가했습니다");
  } catch (err) {
    toast("추가 실패");
    console.warn(err && err.message);
  }
});

/* memo form */
$("memoForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!requireMe()) return;
  const body = $("memoBody").value.trim();
  if (!body) return;
  const title = $("memoTitle").value.trim() || body.split("\n")[0].slice(0, 40);
  try {
    await push(ref(db, "memos"), {
      title, body, author: MEMBERS[state.me].name, authorKey: state.me,
      ts: Date.now()
    });
    $("memoTitle").value = "";
    $("memoBody").value = "";
    toast("메모를 저장했습니다");
  } catch (err) {
    toast("메모 저장 실패");
    console.warn(err && err.message);
  }
});

/* ---------------------------------------------------------------- boot */
function boot() {
  renderProfileChips();
  $("joinChoices").innerHTML = MEMBER_KEYS.map((k) => {
    const m = MEMBERS[k];
    return `<button type="button" data-key="${k}">
      <span class="jc-name">${m.emoji} ${esc(m.name)}</span>
      <span class="jc-role">${esc(m.role)}</span>
    </button>`;
  }).join("");

  const fp = $("footProject");
  if (fp) fp.textContent = firebaseConfig.projectId;

  watchConnection();
  startHeartbeat();
  bindRealtime();
  renderAll();
  switchTab("map");

  ensureSeeds().then(() => {
    let saved = null;
    try { saved = localStorage.getItem("reseed.me"); } catch (e) { /* ignore */ }
    if (saved && MEMBERS[saved]) selectProfile(saved, { silent: true });
    else openJoin();
  });
}

/* ---------------------------------------------------------------- auth gate */
/* 팀 비밀번호(이메일/비밀번호 공급자) — 로그인 전에는 DB를 구독하지 않는다 */
const GATE_ERRORS = {
  "auth/invalid-credential": "비밀번호가 맞지 않습니다.",
  "auth/invalid-login-credentials": "비밀번호가 맞지 않습니다.",
  "auth/wrong-password": "비밀번호가 맞지 않습니다.",
  "auth/user-not-found": "팀 계정을 찾을 수 없습니다. 켈리님께 문의해 주세요.",
  "auth/too-many-requests": "시도가 너무 많습니다. 잠시 뒤 다시 시도해 주세요.",
  "auth/network-request-failed": "네트워크 오류입니다. 연결을 확인해 주세요.",
  "auth/operation-not-allowed": "이 로그인 방식이 꺼져 있습니다. 관리자에게 문의해 주세요.",
  "auth/invalid-api-key": "앱 설정(API 키)에 문제가 있습니다.",
  "auth/unauthorized-domain": "이 주소에서는 로그인할 수 없습니다."
};

function setGateMsg(text, kind) {
  const p = $("gateMsg");
  if (!p) return;
  p.textContent = text || "";
  p.classList.toggle("is-error", kind === "error");
}

function openGate() {
  const gate = $("authGate");
  const root = $("appRoot");
  if (root) root.hidden = true;
  if (gate) gate.hidden = false;
  const pw = $("gatePassword");
  if (pw) { pw.value = ""; pw.focus({ preventScroll: true }); }
}

function closeGate() {
  const gate = $("authGate");
  if (gate) gate.hidden = true;
  const pw = $("gatePassword");
  if (pw) pw.value = "";
  setGateMsg("");
}

let appStarted = false;

function startApp() {
  if (appStarted) return;
  appStarted = true;
  const root = $("appRoot");
  if (root) root.hidden = false;
  boot();
}

async function handleLogin(e) {
  e.preventDefault();
  const pwEl = $("gatePassword");
  const btn = $("gateSubmit");
  const pw = pwEl ? pwEl.value : "";
  if (!pw) return;
  if (btn) { btn.disabled = true; btn.textContent = "확인 중…"; }
  setGateMsg("");
  try {
    await setPersistence(auth, browserLocalPersistence);
    await signInWithEmailAndPassword(auth, TEAM_EMAIL, pw);
    if (pwEl) pwEl.value = "";
  } catch (err) {
    const code = (err && err.code) || "";
    setGateMsg(GATE_ERRORS[code] || "입장하지 못했습니다. 다시 시도해 주세요.", "error");
    console.warn("로그인 실패:", code, err && err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "입장"; }
  }
}

(function initGate() {
  const form = $("gateForm");
  if (form) form.addEventListener("submit", handleLogin);

  const out = $("signOutBtn");
  if (out) out.addEventListener("click", () => {
    if (!confirm("잠금 화면으로 돌아갈까요? 다시 이용하려면 비밀번호를 입력해야 합니다.")) return;
    signOut(auth).finally(() => location.reload());
  });

  openGate();

  onAuthStateChanged(auth, (user) => {
    if (user) {
      closeGate();
      startApp();
    } else if (appStarted) {
      /* 잠금(로그아웃) 후에는 화면에 남은 데이터를 지우기 위해 새로 고침 */
      location.reload();
    } else {
      openGate();
    }
  });
})();
