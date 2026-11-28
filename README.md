# 👑 리시드 합동 비서실 (Reseed Joint Office)

켈리 · 성호 · 두 피클이 함께 쓰는 **실시간 합동 비서실** 웹페이지.
정적 HTML/CSS/JS + Firebase Realtime Database 로 동작하며 GitHub Pages 에 배포됩니다.

- 라이브: https://kellykjkim.github.io/Reseed/
- 저장소: https://github.com/kellykjkim/Reseed

## 무엇이 되나

| 탭 | 내용 | 저장 위치 |
|---|---|---|
| 🗺️ 오피스 맵 | 오피스 일러스트 위 방 배지(지휘실·대회의실·작업실·라운지), 멤버별 현재 방·상태. 방 배지를 누르면 내 위치가 이동 | `rooms/`, `members/` |
| 💬 회의실 | 실시간 채팅 (프로필 선택 후 전송 → 즉시 모두에게 반영) | `messages/` |
| 📋 작업실 | 공동 할 일 보드 (대기/진행중/완료), 담당자·마감, 추가·상태변경·삭제 | `tasks/` |
| 📊 비서현황 | 4명(켈리·성호·아이니·성호 피클)의 방·상태·한 줄 메시지 수정, 접속 표시 | `members/` |
| 📝 메모 | 안건·회의록 공동 메모 작성·수정·삭제 | `memos/` |

상단에는 실시간 연결 배지(🟢 실시간 연결), 현재 활동 인원, 내 프로필 선택 칩이 있습니다.
접속 상태는 `onDisconnect` 로 관리되어 브라우저를 닫으면 자동으로 오프라인 처리됩니다.

## Firebase

- 프로젝트: `reseed-joint-office` (Spark · 무료)
- Realtime Database: `https://reseed-joint-office-default-rtdb.asia-southeast1.firebasedatabase.app` (asia-southeast1 · Singapore)
- 웹앱 이름: `reseed-office-web`
- 보안 규칙 (Rules 탭에 게시된 내용):

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

> ⚠️ 규칙이 열려 있어 URL과 설정을 아는 사람은 누구나 읽고 쓸 수 있습니다.
> 네 명만 쓰는 내부 페이지 전제이며, 외부에 공개할 일이 생기면 Firebase Auth(익명/구글 로그인)와
> `auth != null` 규칙으로 잠그는 것을 권합니다. 30일 후 자동 만료되는 테스트 모드가 아니므로
> 따로 갱신하지 않아도 계속 동작합니다.

## 구조

```
index.html                 화면 뼈대 (헤더·5개 탭·입장 모달)
style.css                  크림·우드·세이지그린 톤 반응형 스타일
app.js                     Firebase modular SDK v11.6.0 연결 + 모든 실시간 로직
assets/reseed-office-map.png   오피스 맵 일러스트
```

초기 데이터(방 4개, 멤버 4명, 12월 핵심 할 일 4건)는 **해당 노드가 비어 있을 때만 1회** 시드됩니다.
이미 데이터가 있으면 건드리지 않습니다.

## 로컬에서 보기

`index.html` 을 그대로 열면 `file://` 에서는 ES 모듈 CDN 로딩이 제한될 수 있으니
간단한 정적 서버로 열어 주세요.

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## 배포

`main` 브랜치 루트가 그대로 GitHub Pages 로 올라갑니다.

```bash
git add -A && git commit -m "..." && git push origin main
```
