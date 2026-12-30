# 화면결 · Gyol

숫자 입력 세 개가 나란히 있습니다. 셋 다 같은 값을 편집할까요? 두 칸은 서로 변환하고, 나머지 한 칸은 기준만 바꿀 수도 있습니다. 스크린샷만으로는 구분하기 어렵습니다.

화면결은 웹 화면에서 **실제로 함께 바뀌는 부분**을 확인해 조작 가능한 컴포넌트와 사용 코드, Props를 제안합니다. 원본에서 관찰한 사실과 설계안은 따로 보여 줍니다.

[공개 사례](https://gyol.ethansup.net/) · [CLI 안내](docs/cli.md) · [설계 기준](skills/design-change/references/component-criteria.md) · [2027년 1분기 로드맵](docs/roadmap.md)

![화면결 컴포넌트 보드에서 카드형 입력과 사용 코드, Props를 대조하는 모습](docs/review-preview.png)

## 시작하기

Node.js 22.18 이상과 npm이 필요합니다. 저장소 루트에서 실행하세요.

```sh
npm ci
npx playwright install chromium --only-shell
```

아래 URL을 조사 권한이 있는 공개 주소로 바꾸세요. 로그인 정보나 개인정보가 포함된 화면은 사용하지 마세요.

### 입력을 바꿔 설계안 만들기

```sh
npm run gyol -- probe https://example.org/editor --out out/probe
```

`out/probe/index.html`에서 **설계안**을 엽니다. 입력을 직접 바꾸고 **사용 근거**에서 원본을 대조하세요. **컴포넌트 코드 받기**로 서비스에 연결할 모듈을 저장할 수 있습니다.

- **연동 입력**: `1 ↔ 2`, `3 → 1`을 확인했다면 3번을 바꿔도 2번까지 갱신하지 않습니다.
- **공통 결과**: 두 입력이 같은 결과를 바꿔도 서로의 값을 바꾸지 않았다면 각각 편집합니다.
- **편집기**: 한 입력이 생성 코드와 미리보기를 모두 바꿨다면 같은 상태에서 두 결과를 갱신합니다.

하네스는 페이지를 연 뒤 네트워크를 끊고 조작합니다. 원상복구까지 확인한 관계만 사용합니다. 예시 계산은 원본의 공식이 아닙니다. 실제 값과 계산, 결과 표시는 사용하는 서비스가 제공합니다. [검사 범위와 한계](docs/cli.md#probe-inputs)

### 여러 화면을 한 보드에서 검토하기

```sh
npm run gyol -- review --url https://example.org/ --out out/site
```

같은 출처의 링크를 따라가며 로컬 보드를 엽니다. 기본 조사는 입력값을 바꾸지 않습니다. 입력 검사도 하려면 `--probe-inputs`를 추가하세요. [저장한 관찰로 다시 열기](docs/cli.md#review)

![화면 수집, 컴포넌트 검토, 승인과 선택적 원본 검수 흐름](docs/workflow.svg)

**검증한 동작과 공용화 승인은 별개입니다.** 독립적인 사용처와 반례를 대조한 뒤 사람이 승인한 스타일만 내보냅니다. `out/`에는 원본 이미지나 문구가 포함될 수 있습니다. 로컬 보드는 공개 사례 웹에 자동으로 올라가지 않습니다.

## 더 알아보기

- [명령과 결과 파일](docs/cli.md) · [원본 검수와 독립 판정](docs/cli.md#feedback) · [개발과 웹 운영](docs/cli.md#checks)
- [설계 절차](skills/design-change/SKILL.md) · [컴포넌트 조사](skills/design-change/references/component-inventory.md) · [검토 기준](skills/design-change/references/system-review.md)
- [화면 관찰](src/screen/) · [기본 컴포넌트](system/) · [공개 사례 웹](web/)

소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 외부 서비스의 화면·로고·사진·글꼴과 제3자 의존성에는 각 권리자의 이용 조건이 적용됩니다. 사례는 원본 서비스의 공식 디자인 시스템이 아닙니다.
