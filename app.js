/* 👑 리시드 합동 비서실 — Firebase Realtime Database 실시간 웹앱 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase, ref, onValue, push, set, update, remove, onDisconnect, get, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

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

/* ---------------------------------------------------------------- seeds */
const MEMBERS = {
  kelli:           { name: "켈리",      emoji: "👑", role: "사람 · 오넨" },
  seongho:         { name: "성호",      emoji: "🐶", role: "사람" },
  aini:            { name: "아이니",    emoji: "🐰", role: "켈리님 피클" },
  "seongho-pickle":{ name: "성호 피클", emoji: "🐤", role: "성호님 피클" }
};
const MEMBER_KEYS = ["kelli", "seongho", "aini", "seongho-pickle"];

const SEED_ROOMS = {
  hq:      { name: "지휘실",   emoji: "🎯", x: 55, y: 16, note: "핵심 의사결정" },
  meeting: { name: "대회의실", emoji: "🏛️", x: 17, y: 52, note: "회의 · 발표" },
  work:    { name: "작업실",   emoji: "💻", x: 61, y: 45, note: "집중 작업" },
  lounge:  { name: "라운지",   emoji: "☕", x: 75, y: 68, note: "휴식 · 잡담" }
};

const SEED_MEMBERS = {
  kelli:            { name: "켈리",      emoji: "👑", role: "사람 · 오넨",     room: "meeting", status: "작업중", memo: "12월 런칭 준비 중" },
  seongho:          { name: "성호",      emoji: "🐶", role: "사람",            room: "work",    status: "작업중", memo: "" },
  aini:             { name: "아이니",    emoji: "🐰", role: "켈리님 피클",     room: "meeting", status: "작업중", memo: "일정·시딩 정리 중" },
  "seongho-pickle": { name: "성호 피클", emoji: "🐤", role: "성호님 피클",     room: "work",    status: "대기중", memo: "" }
};

const seedTasks = () => {
  const now = Date.now();
  return {
    t1: { title: "스타일씨 크림·세럼 신청",  owner: "공통", status: "대기",   due: "11/29~12/5", ts: now - 4 * 60000 },
    t2: { title: "레뷰-크림 5명 모집 시작", owner: "켈리", status: "대기",   due: "12/2",       ts: now - 3 * 60000 },
    t3: { title: "화해 당첨 발표",           owner: "켈리", status: "대기",   due: "12/4",       ts: now - 2 * 60000 },
    t4: { title: "첫 출고 준비",             owner: "공통", status: "진행중", due: "12/8",       ts: now - 1 * 60000 }
  };
};

const STATUSES = ["대기중", "작업중", "회의중", "휴식"];
const ST_ICON  = { 대기중: "⏳", 작업중: "🛠️", 회의중: "🗣️", 휴식: "☕" };
const OWNERS   = ["공통", "켈리", "성호", "아이니", "성호 피클"];
const TASK_COLS = ["대기", "진행중", "완료"];

/* ---------------------------------------------------------------- state */
const state = {
  me: null,
  members: {},
  rooms: {},
  messages: [],
  tasks: {},
  memos: {},
  editingMemo: null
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
    const [m, r, t] = await Promise.all([
      get(ref(db, "members")),
      get(ref(db, "rooms")),
      get(ref(db, "tasks"))
    ]);
    if (!m.exists()) await set(ref(db, "members"), SEED_MEMBERS);
    if (!r.exists()) await set(ref(db, "rooms"), SEED_ROOMS);
    if (!t.exists()) await update(ref(db, "tasks"), seedTasks());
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
    onDisconnect(ref(db, `members/${key}/lastSeen`)).set(serverTimestamp()).catch(noop);
    update(ref(db, `members/${key}`), {
      name: m.name, emoji: m.emoji, role: m.role,
      online: true, lastSeen: serverTimestamp()
    }).catch(noop);
  } catch (err) {
    console.warn("접속 상태 등록 실패:", err && err.message);
  }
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
    update(ref(db, `members/${prev}/online`), { online: false }).catch(noop);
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
  const online = Object.entries(state.members).filter(([, v]) => v && v.online);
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
        ? `<span class="rs-members">${inside.map((p) => `${esc(p.emoji || "")} ${esc(p.name)} <em>(${esc(p.status || "—")})</em>`).join(" · ")}</span>`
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

function renderBoard() {
  const board = $("board");
  if (!board) return;
  const tasks = Object.entries(state.tasks || {})
    .map(([id, t]) => ({ id, ...(t || {}) }))
    .sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));

  board.innerHTML = TASK_COLS.map((col) => {
    const list = tasks.filter((t) => (t.status || "대기") === col);
    const cards = list.length
      ? list.map((t) => {
          const opts = TASK_COLS.map((c) => `<option value="${c}"${c === col ? " selected" : ""}>${c}</option>`).join("");
          return `
            <div class="task${col === "완료" ? " is-done" : ""}" data-task="${esc(t.id)}">
              <div class="task-title">${esc(t.title || "(제목 없음)")}</div>
              <div class="task-meta">
                <span class="tag owner">${esc(t.owner || "공통")}</span>
                ${t.due ? `<span class="tag due">마감 ${esc(t.due)}</span>` : ""}
                <span>${esc(fmtTime(t.ts))}</span>
              </div>
              <div class="task-ops">
                <select data-status-task="${esc(t.id)}" aria-label="상태 변경">${opts}</select>
                <button type="button" class="btn btn-sm btn-danger" data-del-task="${esc(t.id)}">삭제</button>
              </div>
            </div>`;
        }).join("")
      : `<div class="col-empty">비어 있음</div>`;
    return `
      <div class="col">
        <div class="col-head"><span>${col}</span><span class="count">${list.length}</span></div>
        ${cards}
      </div>`;
  }).join("");
}

function renderMembers() {
  const box = $("memberCards");
  if (!box) return;
  const roomOpts = (sel) => Object.entries(state.rooms).map(([id, r]) =>
    `<option value="${esc(id)}"${id === sel ? " selected" : ""}>${esc(r.emoji || "")} ${esc(r.name)}</option>`
  ).join("");

  box.innerHTML = MEMBER_KEYS.map((k) => {
    const m = MEMBERS[k];
    const live = state.members[k] || {};
    const isMe = state.me === k;
    const status = live.status || "대기중";
    return `
      <div class="member-card${isMe ? " is-me" : ""}" data-member="${k}">
        <div class="mc-head">
          <div class="mc-avatar">${m.emoji}</div>
          <div>
            <div class="mc-name">${esc(m.name)}${isMe ? " · 나" : ""}</div>
            <div class="mc-role">${esc(m.role)}</div>
          </div>
          <div class="mc-live ${live.online ? "on" : "off"}">${live.online ? "🟢 접속" : "⚪ 오프라인"}</div>
        </div>
        <div class="mc-row">
          <label>현재 방</label>
          <select data-room-member="${k}">${roomOpts(live.room || "hq")}</select>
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
          <textarea data-edit-memo="${esc(m.id)}" rows="4">${esc(m.body || "")}</textarea>
          <div class="memo-meta">
            <span>${esc(m.author || "—")}</span><span>${esc(fmtTime(m.ts))}</span>
            <span class="memo-ops">
              <button type="button" class="btn btn-sm btn-primary" data-save-memo="${esc(m.id)}">저장</button>
              <button type="button" class="btn btn-sm btn-ghost" data-cancel-memo="${esc(m.id)}">취소</button>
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
            <button type="button" class="btn btn-sm btn-danger" data-del-memo="${esc(m.id)}">삭제</button>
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

function armDelete(btn, run) {
  if (btn.dataset.armed === "1") {
    btn.dataset.armed = "0";
    run();
    return;
  }
  btn.dataset.armed = "1";
  btn.textContent = "한 번 더!";
  setTimeout(() => {
    if (!btn.isConnected) return;
    btn.dataset.armed = "0";
    btn.textContent = "삭제";
  }, 3000);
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
  if (delTask) {
    armDelete(delTask, () => {
      remove(ref(db, `tasks/${delTask.dataset.delTask}`))
        .then(() => toast("할 일을 지웠습니다"))
        .catch(() => toast("삭제 실패"));
    });
    return;
  }

  const editOpen = e.target.closest("[data-edit-open]");
  if (editOpen) { state.editingMemo = editOpen.dataset.editOpen; renderMemos(); return; }

  const cancelMemo = e.target.closest("[data-cancel-memo]");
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
  if (delMemo) {
    armDelete(delMemo, () => {
      remove(ref(db, `memos/${delMemo.dataset.delMemo}`))
        .then(() => toast("메모를 지웠습니다"))
        .catch(() => toast("삭제 실패"));
    });
    return;
  }

  const memoCard = e.target.closest(".memo");
  if (memoCard && !e.target.closest("button") && !e.target.closest("textarea")) { /* no-op */ }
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
  try {
    await push(ref(db, "tasks"), {
      title,
      owner: $("taskOwner").value,
      status: $("taskStatus").value,
      due: $("taskDue").value.trim(),
      ts: Date.now(),
      by: MEMBERS[state.me].name
    });
    $("taskTitle").value = "";
    $("taskDue").value = "";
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

boot();
