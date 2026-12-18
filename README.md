<div align="center">

<a href="https://gyol.ethansup.net/"><img src="docs/cover.svg" width="100%" alt="화면결. 전자책 상세에서 배지, 가격, 버튼을 찾아 개선하는 예시" /></a>

# 화면결 · Gyol

**실제 웹사이트를 분석해 그 서비스에 맞는 디자인 시스템을 제안합니다.**

[사례 둘러보기](https://gyol.ethansup.net/?page=1)　·　[컴포넌트 탐방](https://gyol.ethansup.net/components/aladin)　·　[분석 신청](https://gyol.ethansup.net/)　·　[공개 분석 기록](https://gyol.ethansup.net/#reports)

[설계 예시](#design)　/　[전후 비교](#comparison)　/　[로컬에서 시작하기](#quickstart)　/　[사례 웹 운영](#web)

</div>

<a id="design" name="design"></a>
## 설계 예시

책 목록에서 본 가격과 주문할 때 내는 금액이 왜 다를까요? 판매가 옆에는 카드 혜택가와 적립액도 표시됩니다. 전자책은 같은 책이라도 대여와 구매 가격이 다릅니다.

알라딘 사례에서는 **상품을 찾을 때부터 주문·배송·반품까지, 어느 화면에서나 같은 기준으로 구매 조건을 확인할 수 있게 하자**는 목표를 세웠습니다. 도서 목록과 전자책 상세에서 가격 표시부터 바꿨습니다.

| 화면 | 제안한 표시 | 구분할 정보 |
| --- | --- | --- |
| [도서 목록](https://gyol.ethansup.net/?case=books&view=live) · 『가호』 | 정가 18,500원 → 판매가 **16,650원** · 10% 할인 | 할인액 1,850원과 적립액 920원은 다릅니다. |
| [전자책 상세](https://gyol.ethansup.net/?case=aladin&view=live) · 『듄』 구매 | 정가 20,000원 → 판매가 **18,000원** · 10% 할인 | 2,000원은 즉시 할인액입니다. 카드 혜택가는 별도로 표시합니다. |
| 같은 책 90일 대여 | **10,000원** · 90일 | 이용 기간이 다른 대여료를 구매 할인가로 표시하지 않습니다. |

[알라딘 컴포넌트](https://gyol.ethansup.net/components/aladin)에서 가격의 여러 형태를 보고, 전자책 미리보기에서 대여와 구매를 바꿔 보세요. 선택에 따라 상품금액과 주문 버튼이 함께 바뀝니다. 실제 주문은 일어나지 않습니다.

### 서비스가 달라지면 설계 기준도 달라집니다

| 디자인 시스템 | 대표 과업에서 확인할 것 |
| --- | --- |
| [KBO](https://gyol.ethansup.net/components/kbo) | 구단 소개의 정식 이름과 순위표의 약칭이 같은 팀을 가리키는지, 기준일을 바꾸면 기록도 바뀌는지 봅니다. |
| [LLM 커뮤니티](https://gyol.ethansup.net/components/llm-community) | 뉴스 게시 시각과 상태 확인 시각을 구분합니다. 지금 정상인 기능도 이력 막대에서 지난 장애를 확인할 수 있습니다. |
| [비밀의 화원](https://gyol.ethansup.net/components/garden) | 지점과 테마를 바꿔도 예약 가능한 시간과 마감된 시간을 구별할 수 있어야 합니다. 키보드는 마감된 회차를 건너뜁니다. |

서비스 검색에서 **모델 비교**를 입력하면 여러 모델이 분석한 사례만 남습니다. 모델 이름이나 버전으로도 찾을 수 있습니다. 분석일은 한국 시각 기준입니다. 카탈로그의 모델 탭에서 구현을 바꾸거나 [전후 비교](https://gyol.ethansup.net/?case=aladin&view=compare)에서 같은 원본에 각 제안을 대조해 보세요.

<a id="comparison" name="comparison"></a>
## 전후 비교

유어마인드는 책의 모양과 표지가 중요한 독립서점입니다. 표지는 원래 비율로 두고, 제목이 두 줄이어도 같은 줄에 놓인 책의 가격은 한눈에 비교할 수 있도록 위치를 맞췄습니다.

<table>
<tr><th width="50%">유어마인드 · 기존 책 목록</th><th width="50%">화면결 · 개선 제안</th></tr>
<tr>
<td><a href="https://gyol.ethansup.net/?case=editions&amp;view=compare"><img src="https://gyol.ethansup.net/media/editions/before.webp" width="100%" alt="원본에서는 제목과 작가 이름의 길이에 따라 가격이 놓이는 높이가 달라집니다." /></a></td>
<td><a href="https://gyol.ethansup.net/?case=editions&amp;view=live"><img src="https://gyol.ethansup.net/media/editions/after.webp" width="100%" alt="개선안에서는 표지 비율을 유지하고 네 권의 가격을 같은 높이에 맞췄습니다." /></a></td>
</tr>
</table>

[손잡이를 끌어 비교하기](https://gyol.ethansup.net/?case=editions&view=compare) · [전시와 색인 바꿔 보기](https://gyol.ethansup.net/?case=editions&view=live) · [변경 근거 읽기](https://gyol.ethansup.net/?case=editions&view=proof) · [책 상세 보기](https://gyol.ethansup.net/?case=edition&view=live)

미리보기는 브라우저에서 직접 조작할 수 있는 Lit 웹 컴포넌트입니다. 데스크톱에서 보면 원본과 같은 배치를 비교하기 좋습니다. 휴대폰에서는 카탈로그의 **데스크톱으로 보기**를 열어 폭을 맞추거나 원본 크기로 확대하세요.

> 각 사례는 화면결이 독립적으로 만든 제안입니다. 원본 서비스의 공식 디자인 시스템이 아닙니다. 원본과 다른 점이나 깨진 화면은 해당 사례의 **피드백 남기기**로 알려 주세요.

## 컴포넌트를 고르는 기준

![서비스 전체의 화면과 상태를 조사하고 독립 사용처의 동작과 반례를 확인한 뒤 공통 부품을 결정하는 과정](docs/workflow.svg)

디자인 시스템을 만들 때는 먼저 라우터·사이트맵·메뉴·하위 링크와 테스트에서 **모든 화면과 상태**를 목록화합니다. 동적 경로의 실제 공개 예시와 예외·로딩·빈 결과·오류·모달·필터·권한 차이도 포함합니다. 관찰한 전체에서 토큰·부품·변형·단일 용례·반례를 도출합니다. 공용성은 같은 구현을 쓰는 **실제 독립 사용처 최소 두 곳**에서 검증합니다. 사례집에는 대표 과업만 골라 실을 수 있습니다.

**한 화면에서 발견한 것과 여러 곳에서 함께 쓸 수 있는 것은 다릅니다.** 목록에 같은 카드가 열 번 나오거나 두 페이지에 똑같은 헤더가 있어도, 서로 다른 작업에서 같은 동작이 필요한지는 따로 확인합니다.

- **버튼**은 복사·공유·닫기처럼 문구가 달라도 한 항목에 모읍니다. 나란히 놓인 ‘보고싶어’와 ‘예매’는 서로 독립된 버튼입니다. `xs`부터 `xl`까지 다섯 크기는 제안이며 원본에서 다섯 크기를 실측했다는 뜻은 아닙니다.
- **배지**는 상태를 읽는 표시입니다. 누르면 조건이 바뀌는 칩과 구분합니다. 원본에 없는 칩이나 장식용 로고를 카탈로그에 채워 넣지 않습니다.
- **캐러셀**은 이전·다음 버튼과 위치 표시가 같은 콘텐츠를 제어할 때 한 단위로 봅니다. 포스터와 좌석 배치도는 원래 화면에 남기고, 그림이라는 이유만으로 별도 부품을 만들지 않습니다.
- **분류 근거**는 두 역할이 헷갈릴 때 실제 차이를 설명합니다. 예를 들어 카드 본문을 눌러도 체크가 바뀌면 체크 카드이고, 표 안의 체크박스만 눌린다면 별도 입력입니다. 내비게이션도 하위 메뉴를 여닫는지에 따라 넣거나 뺀 이유를 표시합니다.
- **공통 토큰**은 색, 글자 크기, 간격 등을 계열별 12단계로 펼쳐 보여 줍니다. 원본에서 측정한 값과 빈 단계를 채운 제안 값을 구분합니다.

[디자인 변경 스킬](skills/design-change/SKILL.md) · [공식 지침과 컴포넌트 판정 기준](skills/design-change/references/component-criteria.md) · [기본 컴포넌트 조사 목록](skills/design-change/references/component-inventory.md) · [부품별 검토 자료](skills/design-change/references/index.md) · [전체 화면 검토 기준](skills/design-change/references/system-review.md)

<a id="quickstart" name="quickstart"></a>
## 로컬에서 시작하기

내 사이트를 검토할 때는 공개 웹 계정이나 사례 저장소 권한이 필요 없습니다. **Node.js 22.18 이상**과 npm을 준비하세요.

```sh
git clone https://github.com/SimYunSup/hwamyeon-gyeol.git
cd hwamyeon-gyeol
npm ci
npx playwright install chromium --only-shell
node src/review/review.ts --url https://example.org/
```

마지막 주소를 조사 권한이 있는 공개 제품의 시작점으로 바꾸세요. 기본값 `--scope site`는 로그인하지 않은 새 브라우저 환경에서 **같은 출처의 명시적 링크**를 하위 분기까지 순차 방문하고 `127.0.0.1`에 보드를 엽니다. 메뉴를 임의로 클릭하거나 인증을 우회하거나 양식을 제출하지 않습니다. 광고로 명시된 영역은 `--hide-ads`로 측정과 캡처에서 함께 제외할 수 있습니다. 공개 분석 신청 워커나 기존 사례를 자동으로 순회하지 않습니다.

```sh
node src/review/review.ts --url "$START_URL" --routes routes.txt --max-screens 100 \
  --screen '빈 결과=evidence/empty.json' --hide-ads --out out/site
node src/review/review.ts out/site/screens.json --out out/site
node src/screen/screen-system.ts out/site/screens.json out/site
```

- `routes.txt`에는 메뉴 밖의 실제 주소를 한 줄에 하나씩 적습니다. `/`로 시작하는 경로나 같은 출처의 URL을 사용하세요. `--url`과 명시 경로를 먼저 방문합니다. `--screen`에는 같은 뷰포트의 비식별 단일 관찰 JSON을 지정합니다.
- 방문 한도는 기본 100개와 지정 주소 수 중 큰 값입니다. 보드의 **관찰 범위**에서 중복·미접근·실패·한도 초과 이유를 확인하고, 미방문 분기를 다음 조사에 넣으세요. 링크만으로 전수 확인할 수 없으므로 최초 목록과 대조해 공백을 재검토합니다.
- 쿼리와 해시 라우트는 구분하되 기록에 쿼리값은 표시하지 않습니다. 화면 조각에는 글자가 보일 수 있습니다. 자격 증명·개인정보·민감한 쿼리값이 보이는 경로나 기록은 입력하지 마세요. 위 명령은 차례로 수집·저장, 보드 다시 열기, 정적 산출물 생성입니다. 서버는 `Ctrl+C`로 종료합니다.

![저장소의 기본 컴포넌트 예제를 수집한 로컬 검토 보드. 구성 목록에서 배지, 평점, 카드와 아이콘의 원본을 확인할 수 있습니다.](docs/review-preview.png)

**구성 목록**에서 원본 조각과 변형을 찾고 **후보 검토**에서 동작을 확인합니다. 공유 창을 닫은 뒤 초점이 원래 버튼에 돌아오는지처럼 이미지로 판단할 수 없는 항목은 근거가 생길 때까지 보류합니다. 결정은 `review.json`에, 승인한 스타일은 `approved.css`에 저장합니다. 로컬 기록은 공개 웹으로 전송되지 않습니다.

### 화면을 다시 구성할 때

보드의 **UX 근거**에서 화면별로 관찰된 구성과 관련 연구를 대조합니다. 예를 들어 입력과 표가 함께 있으면 한 조건만 고쳐 결과를 비교할 수 있는지 묻습니다. 구성 이름을 누르면 해당 화면의 원본 표본으로 돌아갑니다.

```sh
node src/review/review.ts out/site/screens.json research
```

출력은 연구 결과와 실제 제품의 사용 예를 구분합니다. 예를 들어 텍스트 변환에서는 원문과 결과를 대조하고, 노선도에서는 출발·도착을 바꿔 이동 구간이 함께 바뀌는지 확인합니다. 다른 도구의 배치가 이 서비스에도 맞는다는 뜻은 아닙니다.

[작업 중인 화면 검토 기준](skills/design-change/references/system-review.md#작업-중인-화면)에 따라 시안을 버려야 할 조건을 먼저 정하세요. 빈칸, 긴 값, 수정 중인 결과, 오류 복구와 작업 전환을 확인합니다. 같은 조작은 같은 부품을 쓰되, 간단한 계산과 긴 명세 검산을 같은 틀에 끼워 맞추지 않습니다. 출처와 검증 한계는 미리보기 밖에 기록합니다.

### 같은 서비스의 여러 화면 비교하기

일부 화면만 대조할 때는 `--scope listed`로 링크 탐색을 끄고 `--url`을 필요한 만큼 지정합니다.

```sh
node src/review/review.ts --scope listed --url "$LIST_URL" --url "$DETAIL_URL" --hide-ads
```

나중에 같은 자료로 다시 검토하려면 관찰 기록을 저장합니다. 프로젝트와 화면 크기가 같은 기록끼리 비교하세요.

```sh
node src/screen/capture-screen.ts "$LIST_URL" evidence/list.json --project 서점
node src/screen/capture-screen.ts "$DETAIL_URL" evidence/detail.json --project 서점
node src/screen/screen-system.ts --combine out/compare 목록=evidence/list.json 상세=evidence/detail.json
node src/review/review.ts out/compare/screens.json --out out/compare
```

| `out/compare/` | 내용 |
| --- | --- |
| `screens.json` · `current.json` | 수집한 화면과 현행 디자인 시스템의 관찰값 |
| `inventory.json` · `index.html` | 역할별 구성 목록과 브라우저에서 열 수 있는 정적 검토 보드 |
| `system.json` · `system.css` | 승인 전 후보, 토큰과 제안 스타일 |
| `review.json` · `approved.css` | 검토를 저장한 뒤 생기는 결정 기록과 승인한 CSS |

터미널에서도 후보를 검토할 수 있습니다. `list`에 나온 번호를 `show`나 `discuss`에 넘기세요. `discuss`는 캡처와 원문을 뺀 구조 요약을 출력합니다. 관찰 JSON에는 화면 이미지가 포함될 수 있으니 공유하기 전에 내용을 확인하세요.

```sh
node src/review/review.ts out/compare/screens.json --out out/compare list
node src/review/review.ts out/compare/screens.json --out out/compare discuss 1
```

저장소 루트에서 `npm run typecheck`로 타입을 검사하고 `npm test`로 테스트를 실행합니다. Bun이 설치되어 있으면 `npm run build` 후 [기본 컴포넌트 예제](system/index.html)를 로컬 브라우저에서 열어 색상과 크기를 바꿔 볼 수 있습니다.

<a id="web" name="web"></a>
## 사례 웹 운영

공개 웹은 Cloudflare Workers에서 HTML을 렌더링합니다. 방문자가 제출한 공개 HTTPS 주소는 운영자가 승인해야 분석을 시작합니다. 결과 공개는 별도 단계입니다. 신청 메모와 사례 피드백은 공개 목록에 표시하지 않습니다.

화면결 본문에는 문화체육관광부·한국출판인회의의 [KoPub 2.0 돋움 Medium](https://www.kopus.org/biz-electronic-font2-2/)을 사용합니다. 제목은 Paperlogy, 숫자·UI와 본문 대체 글꼴은 SUITE입니다. [라이선스](https://www.kopus.org/wp-content/uploads/2021/04/서체_라이선스.pdf)와 공식 안내에 따라 사용 등록 및 서버 탑재 별도 승인 전에는 설치된 글꼴만 참조합니다. 승인 후에만 공식 배포본의 `KoPub Dotum Medium.ttf`를 변환 없이 `web/public/fonts/KoPubDotum-Medium.ttf`에 놓고 `bun run bundle`을 실행하세요. 글꼴 파일은 저장소에 포함하지 않습니다.

```mermaid
flowchart LR
  A[공개 URL 신청] --> B[(D1 신청 기록)]
  B -->|운영자 승인| C[브라우저 분석]
  C -->|검토 후 공개| D[공개 분석 기록]
  E[비공개 사례 소스와 데이터] --> F[Lit 컴포넌트 빌드]
  F --> G[실행 가능한 미리보기]
  G --> H[원본과 같은 크기로 캡처]
  H --> I[(R2 공개 비교 이미지)]
  G --> J[사례 페이지]
  I --> J
  D -->|구현한 사례가 있을 때| J
```

**아래 단계는 사례 웹을 운영할 때만 필요합니다.** 저장소 루트의 의존성을 설치한 뒤 Bun과 비공개 R2 자료를 읽을 수 있는 Wrangler 인증을 준비하세요.

```sh
cd web
bun install --frozen-lockfile
bun run build
bun run typecheck
bunx wrangler d1 execute gyol-requests --local --file=schema.sql
bun run upload:cases
bunx wrangler dev --local --port 8791
```

다른 터미널에서 `web/`으로 이동해 검사합니다. `check:cases`는 실제 렌더링과 비교 이미지의 크기·색상 차이, 부품의 줄바꿈과 화면 넘침을 확인합니다. `check:studies`는 로컬 Worker에서 카탈로그, 모델 전환, 전후 비교와 확대 보기를 조작합니다.

```sh
bun run check:cases aladin
bun run check:cases --catalog-only aladin kbo llm-community
bun run check:studies
```

서비스별 소스·수집 데이터·이미지는 Git에 넣지 않습니다. `build`는 [복원 목록](web/cases/assets.json)에 따라 비공개 R2에서 누락된 자료를 받고 SHA-256을 확인합니다. 작업 중인 파일은 덮어쓰지 않습니다. CI에도 읽기 권한이 필요합니다.

- **백업**: 표지·포스터 등 미리보기에 쓰는 이미지는 사례 데이터에 포함합니다. 시간표와 좌석 배치도 등 원본 파일은 `dist/<화면 ID>/originals/`에 따로 보관합니다. `bun run assets:push`로 변경된 묶음을 저장하고 `bun run assets:verify`로 원격 자료를 대조합니다. Git에는 공통 도구와 복원 목록만 남깁니다.
- **이전 이미지 복구**: 원하는 버전의 `web/cases/assets.json`에서 `images` 해시를 찾아 `node example-assets.ts recover-images <SHA256>`을 실행합니다. `dist/recovery/<SHA256>/`에 따로 풀기 때문에 현재 이미지는 바뀌지 않습니다.
- **발행**: `bun run upload:cases`의 기본 대상은 로컬 R2입니다. 운영 R2에는 검토를 마친 화면만 `bun run upload:cases --case=editions --remote`처럼 지정해 올립니다. 비공개 백업만으로는 사이트나 비교 이미지가 바뀌지 않습니다.

## 더 읽기

- [입력 필드 검토](docs/field-audit.md) · [대화상자와 키보드 초점](docs/dialog-audit.md) · [동작 근거 예제](tests/fixtures/screen-evidence.ts)
- [변경 범위를 정하고 검증하는 실습](docs/EXAMPLE.md) · [사용처 비교](src/cli/compare-consumers.ts) · [Figma 페이지 대조](src/figma/compare-pages.ts)
- [DaleUI 검토 하네스](https://github.com/SimYunSup/daleui-review-harness)는 구현과 한국어 문서를 함께 검토하는 별도 프로젝트입니다.

## 라이선스

화면결의 소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 제3자 의존성에는 각자의 라이선스가 적용되며, 사례에 등장하는 외부 서비스의 로고, 사진, 글꼴, 화면과 콘텐츠에는 각 권리자의 이용 조건이 적용됩니다.
