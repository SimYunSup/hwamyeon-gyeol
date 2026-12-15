<div align="center">

<a href="https://gyol.ethansup.net/"><img src="docs/cover.svg" width="100%" alt="화면결 — 화면을 나누고, 동작을 비교합니다." /></a>

# 화면결 · Gyol

**국내 웹사이트의 원본과 개선안을 비교하고, 같은 동작을 어디까지 하나의 컴포넌트로 만들지 검토합니다.**

[사례 둘러보기](https://gyol.ethansup.net/)　·　[컴포넌트 탐방](https://gyol.ethansup.net/components/kongjak)　·　[공개 분석 기록](https://gyol.ethansup.net/#reports)

[화면 비교](#화면-비교)　 /　 [검토 흐름](#검토-흐름)　 /　 [구조](#구조)　 /　 [빠른 시작](#빠른-시작)　 /　 [개발과 배포](#개발과-배포)

</div>

---

## 화면 비교

**독립서점에서 책을 고를 때, 한 화면에 더 많이 보이는 게 항상 좋을까요?**

유어마인드의 첫 화면에는 표지 위로 큰 여백이 있습니다. 개선안은 그 자리를 서점 이름과 책 세 권으로 꾸몄습니다. 표지를 감상할 때는 **전시**, 작가나 가격을 찾을 때는 **색인**을 선택합니다. 보기를 바꿔도 검색 결과와 순서는 유지됩니다.

<table>
<tr><th width="50%">유어마인드 · 기존 화면</th><th width="50%">화면결 · 수정 제안</th></tr>
<tr><td><a href="https://gyol.ethansup.net/?case=editions"><img src="https://gyol.ethansup.net/media/editions/before.webp" alt="원본 책 목록의 표지와 여백" width="100%" /></a></td><td><a href="https://gyol.ethansup.net/?case=editions&amp;view=live"><img src="https://gyol.ethansup.net/media/editions/after.webp?v=4" alt="표지 전시와 색인 전환이 있는 책 목록" width="100%" /></a></td></tr>
</table>

[손잡이를 끌어 비교하기](https://gyol.ethansup.net/?case=editions) · [직접 검색하기](https://gyol.ethansup.net/?case=editions&view=live) · [변경 근거 읽기](https://gyol.ethansup.net/?case=editions&view=proof)

### 다른 서비스에서는 무엇을 바꿨나요?

<table>
<tr>
<td width="33%"><a href="https://gyol.ethansup.net/?case=typeface"><img width="100%" src="https://gyol.ethansup.net/media/typeface/after.webp" alt="눈누의 굵기 조절과 라이선스 표" /></a></td>
<td width="33%"><a href="https://gyol.ethansup.net/?case=activities"><img width="100%" src="https://gyol.ethansup.net/media/activities/after.webp" alt="제주올레트레일 코스 지도와 거리 비교" /></a></td>
<td width="33%"><a href="https://gyol.ethansup.net/?case=projects"><img width="100%" src="https://gyol.ethansup.net/media/projects/after.webp" alt="kongjak.dev의 두 앱 프로젝트와 화면 갤러리" /></a></td>
</tr>
<tr>
<td valign="top"><b>눈누</b><br/>같은 문구로 굵기를 바꾸면서 사용 범위도 읽습니다.<br/><a href="https://gyol.ethansup.net/components/fonts">폰트 컴포넌트 →</a></td>
<td valign="top"><b>제주올레트레일</b><br/>코스의 거리와 시간을 먼저 비교하고 출발지를 찾습니다.<br/><a href="https://gyol.ethansup.net/components/outdoors">코스 컴포넌트 →</a></td>
<td valign="top"><b>kongjak.dev</b><br/>두 앱의 화면을 따로 넘겨 가며 개발자의 역할을 비교합니다.<br/><a href="https://gyol.ethansup.net/components/kongjak">포트폴리오 컴포넌트 →</a></td>
</tr>
</table>

데스크톱에서 비교하면 원래 배치와 글자 크기를 보기 좋습니다. 휴대폰에서는 컴포넌트 페이지의 **데스크톱으로 보기**를 누르세요. **폭 맞춤**으로 전체 배치를 보고, **원본 크기**로 전환해 개별 부품을 조작할 수 있습니다.

> 화면결의 제안은 원본 서비스와 제휴하지 않은 독립적인 시안입니다. **피드백 남기기**로 의견을 보내면 어떤 화면과 보기를 보고 있었는지 함께 기록됩니다. 의견은 운영자만 확인하며 30일 후 삭제합니다.

## 검토 흐름

![두 화면을 수집하고 동작과 반례를 비교한 뒤 재사용, 조합, 추출, 개별 유지 또는 보류를 결정하는 흐름](docs/workflow.svg)

화면결에는 두 가지 사용 방법이 있습니다. **공개 웹**에서는 검토한 사례를 직접 조작합니다. **로컬 하네스**에서는 내 제품의 목록과 상세 화면을 수집하고, 어떤 구현을 공유할지 결정합니다. 로컬 검토 기록은 공개 웹에 자동으로 올라가지 않습니다.

| 관찰한 것 | 카탈로그에서 다루는 방식 |
| --- | --- |
| 한 화면에만 있는 난이도 표시 | 실제 도형과 척도를 보존합니다. 다른 제품의 별점으로 바꾸지 않습니다. |
| 나란히 놓인 ‘보고싶어’와 ‘예매’ | 독립된 동작입니다. 두 버튼을 하나의 공통 부품으로 묶지 않습니다. |
| 이전·다음 버튼과 위치 표시 | 같은 사진 위치를 함께 제어한다면 캐러셀 단위로 검토합니다. |
| 관찰하지 못한 크기나 형태 | 라이브러리가 지원하더라도 해당 서비스의 예시에는 넣지 않습니다. |

한 번 관찰한 부품도 기록할 수 있지만, **반복 횟수만으로 공용 구현을 결정하지 않습니다.** 같은 목록의 행 열 개는 독립된 사용처 열 곳이 아닙니다.

<details>
<summary><b>예시로 보기 — 똑같이 생긴 공유 버튼을 함께 써도 될까요?</b></summary>

![공유 버튼의 두 사용처를 비교하고 근거에 따라 재사용·개별 유지·보류를 판단하는 예](docs/pattern-discovery.svg)

어느 창이 열리는지, Esc로 닫히는지, 닫은 뒤 초점이 어느 버튼으로 돌아오는지 확인합니다. 정적 캡처로는 이 동작을 증명할 수 없습니다. [동작 근거 예제](tests/fixtures/screen-evidence.ts)에서 확인한 상태와 반례를 기록하는 형식을 볼 수 있습니다.

| 결정 | 필요한 근거 |
| --- | --- |
| `reuse` | 기존 구현 하나로 필요한 동작을 지원합니다. |
| `compose` | 기존 부품을 조합하면 충분합니다. |
| `extract` | 서로 다른 과업에서 같은 동작이 필요하고 기존 조합에는 한계가 있습니다. |
| `local` | 해당 화면에만 필요한 정책이나 동작입니다. |
| `hold` | 판단에 필요한 근거가 부족합니다. |

</details>

## 구조

```mermaid
flowchart LR
  subgraph Local[로컬 검토]
    A[원본 화면] --> B[Playwright 수집]
    B --> C[관찰 JSON]
    C --> D[검토 보드]
    D --> E[검토 결정과 승인 CSS]
  end
  subgraph Web[공개 웹]
    F[사례별 Lit 컴포넌트] --> G[브라우저 미리보기]
    G --> H[수정 제안 캡처]
    H --> I[(R2 비교 자료)]
    I --> J[화면결 웹]
    G --> J
  end
  D -. 사람이 검토하고 구현 .-> F
```

**신청과 공개는 별개입니다.** URL을 신청하면 접수 번호가 발급됩니다. 운영자가 승인해야 분석을 시작하며, 결과를 검토한 다음 별도로 공개합니다. 신청 메모와 피드백은 공개 목록에 표시하지 않습니다.

```mermaid
sequenceDiagram
  participant U as 신청자
  participant W as Cloudflare Worker
  participant DB as D1
  participant R as 운영자
  U->>W: 공개 HTTPS 주소 제출
  W->>DB: 신청과 알림 대기 기록 저장
  W-->>U: 접수 번호
  W-->>R: Discord 알림
  R->>W: 분석 승인
  W->>DB: 브라우저 분석 결과 저장
  R->>W: 결과 검토 후 공개
  W-->>U: 공개 분석 기록에서 사례 탐방
```

## 빠른 시작

설치 없이 보려면 [화면결 웹](https://gyol.ethansup.net/)을 엽니다. 직접 관찰하려면 **Node.js 22.18 이상**과 npm을 준비하세요.

```sh
git clone https://github.com/SimYunSup/hwamyeon-gyeol.git
cd hwamyeon-gyeol
npm ci
npx playwright install chromium --only-shell
node src/review/review.ts --url https://example.org/
```

마지막 주소를 살펴볼 공개 페이지로 바꾸세요. 로컬 서버는 `127.0.0.1`에서만 열립니다. 설치된 Chrome을 사용하려면 `--channel chrome`을 붙이세요. 저장한 JSON은 `npm run review`에서 다시 열 수 있습니다.

<details>
<summary><b>목록과 상세 화면을 같은 조건에서 비교하기</b></summary>

```sh
node src/screen/capture-screen.ts "$LIST_URL" evidence/list.json --project "문서함"
node src/screen/capture-screen.ts "$DETAIL_URL" evidence/detail.json --project "문서함"
node src/review/review.ts --screen 목록=evidence/list.json --screen 상세=evidence/detail.json
```

`LIST_URL`, `DETAIL_URL`은 같은 서비스의 실제 주소로 지정하세요. 뷰포트 크기와 프로젝트가 같은 관찰 기록을 사용합니다. 캡처나 `--labels`로 저장한 문구에 개인정보가 없는지 확인한 뒤 공유하세요.

```sh
node src/screen/screen-system.ts --combine out/compare 목록=evidence/list.json 상세=evidence/detail.json
node src/review/review.ts out/compare/screens.json
```

`index.html`은 정적 보드, `screens.json`은 관찰 기록, `system.json`과 `system.css`는 승인 전 전체 후보입니다. 로컬 검토 서버의 `review.json`은 결정 기록이고 `approved.css`에는 승인한 항목만 들어갑니다. `--out`으로 저장 위치를 지정할 수 있습니다.

</details>

<details>
<summary><b>동작을 판정하고 변경을 검증하기</b></summary>

```sh
node src/review/review.ts evidence/list.json list
node src/review/review.ts evidence/list.json show 1
node src/review/review.ts evidence/list.json discuss 1
```

`list`에서 실제 번호를 찾으세요. `discuss`는 캡처와 원문을 제외한 구조 요약을 출력합니다. 승인할 수 없는 항목은 어떤 동작이 미확인인지 먼저 확인하세요.

- [디자인 변경 스킬](skills/design-change/SKILL.md) · [사용처 비교](src/cli/compare-consumers.ts) · [Figma 페이지 대조](src/figma/compare-pages.ts)
- [입력 필드 검토](docs/field-audit.md) · [모달 키보드 검사](docs/dialog-audit.md) · [변경 계약 실습](docs/EXAMPLE.md)
- [DaleUI 검토 하네스](https://github.com/SimYunSup/daleui-review-harness)는 구현과 한국어 문서를 따로 검토합니다.

변경 계약 검사는 기준 커밋의 허용 범위와 필수 명령을 사용합니다. Git worktree는 샌드박스가 아닙니다. 신뢰하지 않는 코드는 자격 증명과 배포 권한이 없는 격리 환경에서만 실행하세요.

</details>

## 개발과 배포

| 위치 | 역할 |
| --- | --- |
| [src/screen](src/screen) · [src/review](src/review) | 화면 수집, 후보 추출, 검토 보드 |
| [system](system) | 브라우저에서 쓰는 공통 DOM 컴포넌트와 테마 |
| [web/cases](web/cases) | 사이트별 미리보기, 원본 수집기, 변경 근거 |
| [web/worker.ts](web/worker.ts) | HTML 렌더링, 신청·검토·피드백 API, R2 자료 제공 |

저장소 루트에서는 `npm run typecheck`, `npm test`를 사용합니다. 웹 개발에는 Bun이 추가로 필요합니다.

```sh
cd web
bun install --frozen-lockfile
bun run build
bun run typecheck
bunx wrangler d1 execute gyol-requests --local --file=schema.sql
bunx wrangler dev --local
```

`build`는 [예시 파일 목록](web/cases/assets.json)에 기록한 SHA-256으로 이미지·폰트가 포함된 데이터와 공유 이미지를 R2에서 복원하고 브라우저 번들을 만듭니다. **비교 이미지**는 별도입니다. 로컬 R2에 비교할 화면을 넣으려면 아래 절차를 따르세요.

<details>
<summary><b>한 사이트의 수정 제안 캡처와 배포</b></summary>

유어마인드 책 목록의 예입니다. 저장소 루트에서 Playwright를 설치한 뒤 `web/`에서 실행하세요.

```sh
node cases/your-mind/capture-your-mind.ts --after-only
curl -fL https://gyol.ethansup.net/media/editions/before.webp -o dist/editions/before.webp
bun run check:cases editions
bun run upload:cases --case=editions
```

원본과 수정안의 크기를 확인하고, 실제 브라우저 렌더링과 수정안의 색상 차이, 이미지 디코딩, 화면 폭과 카탈로그 표시를 검사합니다. 비교가 특정 부품에 국한된 경우 범위를 명시합니다. 자동 검사 뒤에는 휴대폰과 데스크톱에서 화면을 직접 확인하세요.

운영 배포자는 새 예시 데이터를 생성한 뒤 `bun run bundle`, `bun run prepare:og`, `bun run assets:push` 순으로 실행합니다. 이전과 다른 파일만 업로드하고 해시를 검증합니다. 전후 이미지는 `bun run upload:cases --case=editions --remote`처럼 대상 화면을 지정해 발행합니다. `main`에 반영되면 Cloudflare Workers Builds가 웹을 빌드하고 배포합니다.

</details>

## 라이선스

화면결의 자체 소스 코드는 [Mozilla Public License 2.0](LICENSE)을 따릅니다. 사례에 등장하는 외부 서비스의 로고·사진·글꼴·화면과 콘텐츠에는 각 권리자의 조건이 적용됩니다.
