# 실습: 재고 화면 한 곳에서 보존·교체·신설 분리하기

대상은 예제 재고 게시판이다. 공통 탐색과 브라우저 셸은 그대로 두고, 기존 목록은 부족량이 큰 품목부터 정렬하고, 같은 표 렌더러로 발주 요약을 추가한다. 부족량은 `max(0, 발주점 − 현재고)`이다. 초과 재고가 다른 품목의 부족량을 상쇄하지 않는다. 동률이면 SKU 오름차순이다. 실제 서비스 코드, 실재 승인자, Figma 링크를 사용하지 않는다. `fixture-…-role`은 정책 상태를 보여 주는 예시 값이지 서명이 아니다.

| 영역 | 소유 파일 | 근거와 인수 기준 |
|---|---|---|
| preserve: 탐색·셸 | `navigation.ts`, `index.html` | `Navigation`은 링크 이름과 순서, 목적지가 그대로인지 확인한다. |
| replace: 우선순위 표 | `inventory.ts` | `InventoryOrder`는 헤더와 셀을 보존하면서 부족량순으로 정렬하는지 검사한다. |
| create: 발주 요약 | `summary.ts` | `ReorderSummary`는 부족 품목 수와 수량을 대조한다. 경계값과 빈 재고도 검사한다. |

## 두 커밋 만들기 (Rocky/Linux, Bash)

Node.js 22.18 이상과 Git이 필요하다. 화면결 루트에서 `npm link`로 `hwamyeon-gyeol`을 등록한 뒤 같은 셸에서 실행한다. 실습은 새 임시 디렉터리에서 진행한다. `example/base/`에는 제품 원본과 변경 전에 정한 인수 검사가 있다. 정렬과 요약 검사는 아직 실패한다. `example/change/`에는 이 검사를 통과하는 구현만 담았다.

```bash
set -eu
fixture="$PWD/example"
work=$(mktemp -d)
product="$work/product"
git init -q "$product"
cd "$product"
git config user.name 'Fixture Author'
git config user.email 'fixture@example.invalid'
cp -R "$fixture/base/." .
git add . && git commit -qm 'Agree on stock board regions and acceptance checks'
base=$(git rev-parse HEAD)
git tag demo-base "$base"
# 구현 전에 BASE의 컴포넌트 목록에서 stock-table의 사용·회피 조건을 읽고 원본을 확인한다.
hwamyeon-gyeol search "$base" table
git show "${base}:index.html"
cp "$fixture/change/inventory.ts" "$fixture/change/summary.ts" .
git add inventory.ts summary.ts && git commit -qm 'Prioritize shortages and append reorder summary'
good=$(git rev-parse HEAD)
git tag demo-allowed "$good"
# 기대: 종료 0. 보고서의 base/head를 아래 SHA와 대조한다.
hwamyeon-gyeol verify "$base" "$good" > "$work/allowed.json"
cat "$work/allowed.json"
```

태그 대신 커밋 SHA와 경로로 원본을 확인한다. `git show "${base}:index.html"`, `git show "${base}:.design/contract.json"`, `git show "${base}:board.test.ts"`로 당시 화면, 계약과 검사를 읽을 수 있다. 결과 JSON은 제품 저장소 밖에 저장한다.

## 반례: 정책 링크 대상을 실수로 바꾼 경우

```bash
sed -i 's/id="policy"/id="rules"/' index.html
git add index.html && git commit -qm 'Rename policy section without migrating consumers'
bad=$(git rev-parse HEAD)
git tag demo-rejected "$bad"
if hwamyeon-gyeol verify "$base" "$bad" > "$work/rejected.json"; then
  echo 'ERROR: protected change was accepted' >&2; exit 1
fi
cat "$work/rejected.json"
```

두 번째 비교도 원래 BASE를 사용한다. 변경된 `index.html`은 preserve 경계와 `freeze-browser-shell`의 enforced MUST를 위반한다. 종료 코드만 보지 말고 JSON에서 파일·위반 원인을 확인한다. 오류를 피하려고 후보 커밋에서 계약이나 테스트를 완화하지 않는다.

## 독립 인계

작성자는 다음처럼 세 커밋과 원본 증거를 담아 전달한다. `$work/allowed.json`과 `$work/rejected.json`은 비교 참고용이고, 인수자가 검사를 직접 재실행하는 것을 대체하지 않는다.

```bash
git bundle create "$work/stock-board.bundle" refs/tags/demo-base refs/tags/demo-allowed refs/tags/demo-rejected
printf 'BASE=%s\nALLOWED=%s\nREJECTED=%s\n' "$base" "$good" "$bad"
```

받는 사람은 별도의 신뢰할 수 있는 경로로 세 SHA와 화면결 버전을 확인한다. 번들과 태그만으로는 승인자를 알 수 없다. `BASE`, `ALLOWED`, `REJECTED`를 셸 변수로 설정하고 번들의 절대 경로를 `BUNDLE`에 지정한다. 제품 코드를 실행하므로 자격증명과 민감한 파일이 없는 격리 환경을 사용한다.

```bash
set -eu
review=$(mktemp -d)
git init -q "$review/product"
cd "$review/product"
git fetch -q "$BUNDLE" 'refs/tags/demo-*:refs/tags/demo-*'
test "$(git rev-parse demo-base)" = "$BASE"
test "$(git rev-parse demo-allowed)" = "$ALLOWED"
test "$(git rev-parse demo-rejected)" = "$REJECTED"
git checkout -q --detach "$ALLOWED"
git diff "$BASE" "$ALLOWED" --stat
hwamyeon-gyeol verify "$BASE" "$ALLOWED"
if hwamyeon-gyeol verify "$BASE" "$REJECTED"; then echo 'unexpected acceptance' >&2; exit 1; fi
```

## 브라우저로 따로 확인할 것

허용한 커밋에서 `node board.ts --serve`를 실행하고 `http://127.0.0.1:8000/`을 연다. 첫 행은 TAPE-25, 요약은 부족 품목 2개와 부족 수량 12개여야 한다. `Stock policy`를 누르면 같은 문서의 정책 절로 이동한다. 서버는 Ctrl+C로 종료한다. JSON만 필요하면 `node board.ts`를 실행한다. 자동 검사는 값과 순서, 링크, 변경 범위만 확인한다. 화면 모양과 키보드 접근성은 브라우저에서 따로 확인한다.
