# 실습: 재고 화면 한 곳에서 보존·교체·신설 분리하기

대상은 예제 재고 게시판이다. 공통 탐색과 브라우저 셸은 그대로 두고, 기존 목록은 부족량이 큰 품목부터 정렬하고, 같은 표 렌더러로 발주 요약을 추가한다. 부족량은 `max(0, 발주점 − 현재고)`이다. 초과 재고가 다른 품목의 부족량을 상쇄하지 않는다. 동률이면 SKU 오름차순이다. 실제 서비스 코드, 실재 승인자, Figma 링크를 사용하지 않는다. `fixture-…-role`은 정책 상태를 보여 주는 예시 값이지 서명이 아니다.

| 영역 | 소유 파일 | 근거와 인수 기준 |
|---|---|---|
| preserve: 탐색·셸 | `navigation.py`, `index.html` | BASE의 링크 이름·순서·대상과 공통 렌더러를 보존. `Navigation`이 목적지가 HTML에 있는지도 검사한다. |
| replace: 우선순위 표 | `inventory.py` | 기존 헤더와 셀을 유지하고 부족량 기준으로 행만 재배열. `InventoryOrder`가 동률과 흑자 품목을 포함한 전체 표를 비교한다. |
| create: 발주 요약 | `summary.py` | BASE에 없는 모듈을 신설. 기존 `title/columns/rows` 형식으로 부족 SKU 수와 부족 수량을 반환. `ReorderSummary`가 경계값과 빈 재고를 검사한다. |

## 두 커밋 만들기 (Rocky/Linux, Bash)

`hwamyeon-gyeol`가 PATH에 설치되어 있고 `python3`와 Git이 있어야 한다. **하네스 저장소 루트에서** 다음 블록들을 같은 셸에 실행한다. 새 임시 디렉터리만 사용한다. `example/base/`는 원본 제품과 변경 **전** 확정한 인수 검사를 포함한다. 정렬·요약 인수 검사는 BASE에서 아직 만족하지 않는 요구사항이다. `example/change/`는 계약·검사 파일이 아닌 변경 구현 두 개만 담는다.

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
cp "$fixture/change/inventory.py" "$fixture/change/summary.py" .
git add inventory.py summary.py && git commit -qm 'Prioritize shortages and append reorder summary'
good=$(git rev-parse HEAD)
git tag demo-allowed "$good"
# 기대: 종료 0. 보고서의 base/head를 아래 SHA와 대조한다.
hwamyeon-gyeol verify "$base" "$good" > "$work/allowed.json"
cat "$work/allowed.json"
```

BASE 근거는 생성 시 출력 가능한 **커밋 SHA + 파일 경로**다. 태그는 편의를 위한 이름일 뿐 신뢰 기준이 아니다. `git show "${base}:index.html"`, `git show "${base}:.design/contract.json"`, `git show "${base}:test_board.py"`로 셸·계약·인수 기준을 당시 상태 그대로 읽는다. 출력된 JSON은 외부 임시 디렉터리에 두므로 제품 커밋에 섞이지 않는다.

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

인수자는 **검토된 다른 채널에서** 위 세 SHA와 하네스 버전을 확인한다. 번들과 태그만으로 누가 계약을 승인했는지는 알 수 없다. 출력된 `BASE`, `ALLOWED`, `REJECTED`를 셸 변수로 설정한 뒤, 수신한 번들의 절대 경로를 `BUNDLE`에 지정한다. 제품 검사에서 Python 코드가 실행되므로 자격증명·민감 파일이 없는 격리 환경에서 진행한다. clean checkout 자체는 보안 샌드박스가 아니다.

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

허용 커밋의 체크아웃에서 `python3 -B board.py > board.json` 후 `python3 -m http.server 8000 --bind 127.0.0.1`을 실행하고 `http://127.0.0.1:8000/`을 연다. 첫 행은 TAPE-25, 요약은 부족 SKU 2개·부족 수량 12개여야 한다. `Stock policy`를 누르면 같은 문서의 정책 절로 이동해야 한다. 서버는 Ctrl-C로 종료한다. 생성한 `board.json`은 테스트 산출물이며 커밋하지 않는다. **자동 검사가 보증하는 것은 뷰 모델의 값·순서, 링크 계약 및 경계뿐이다.** 실제 브라우저 렌더링, 시각적 회귀, 키보드 접근성 또는 디자인 시안과의 일치는 검사하지 않는다. 필요하면 뷰포트·브라우저 버전·스크린샷을 별도 리뷰 증거로 남긴다.
