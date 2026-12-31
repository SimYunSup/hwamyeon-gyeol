# 화면결 · Gyol

기존 웹 화면을 조사해 **어떤 부분을 함께 관리하고 무엇을 화면에 남길지** 제안하는 에이전트 플러그인입니다. URL과 확인할 동작을 알려 주면 에이전트가 원본을 조사하고, 조작할 수 있는 컴포넌트와 검증 근거를 로컬 보드로 돌려줍니다.

[공개 사례](https://gyol.ethansup.net/) · [2027년 1분기 로드맵](docs/roadmap.md) · [설계 기준](skills/design-change/references/component-criteria.md)

## 시작하기

[Agent Plugins](https://agent-plugins.org/specification)를 지원하고 로컬 파일과 프로세스를 사용할 수 있는 코딩 에이전트에서 **화면결 · Gyol**을 설치합니다. 설치한 뒤에는 터미널에서 화면결 명령을 실행할 필요가 없습니다.

- **Codex:** 플러그인 설정에서 이 저장소를 마켓플레이스로 추가하고 `gyol`을 설치합니다. [설치 방법](https://developers.openai.com/plugins/build/plugins#install-a-local-plugin-manually) · [마켓플레이스](.agents/plugins/marketplace.json)
- **Claude Code:** `/plugin`에서 플러그인 폴더를 마켓플레이스로 추가하고 `gyol`을 설치합니다. 저장소에서 직접 설치할 때는 대화창에서 `/plugin install gyol --marketplace SimYunSup/hwamyeon-gyeol`을 사용하세요. [설치 방법](https://code.claude.com/docs/en/plugins/install) · [마켓플레이스](.claude-plugin/marketplace.json)
- **다른 호스트:** [plugin.json](plugin.json)과 [design-change](skills/design-change/SKILL.md)를 포함한 플러그인 전체를 불러오세요. 스킬 파일만 복사하면 브라우저 실행기가 빠집니다.

플러그인을 선택하고 다음처럼 요청하세요.

> 화면결로 https://www.w3schools.com/howto/howto_js_temperature_converter.asp 를 조사해 줘. 섭씨에 25를 넣었을 때 다른 칸의 값이 원본과 같은지 확인하고 직접 써 볼 수 있는 컴포넌트를 보여 줘.

에이전트가 조사 권한이 있는 공개 화면을 열고, 네트워크를 끊은 뒤 입력을 바꿉니다. 로컬 실행에는 Node.js 22.18 이상이 필요합니다. 처음에는 에이전트가 실행용 의존성과 Chromium을 준비하기 위해 설치 권한을 요청할 수 있습니다. 화면결 전역 설치, 별도 서버나 모델 API 키는 필요하지 않습니다.

## 결과 읽기

| 보드에서 확인할 것 | 온도 변환기에서의 의미 |
| --- | --- |
| 입력 관계 | 섭씨를 바꾸면 화씨와 켈빈이 바뀌고, 반대 방향도 각각 동작하는가? |
| 계산 기능 | 섭씨 25에서 화씨 **77.00**, 켈빈 **298.15**가 표시되는가? 한 칸을 지우면 모두 비워지는가? |
| 사용 근거 | 원본에서 확인한 범위, 환산식, 표시 자릿수와 미검증 조건은 무엇인가? |

세 칸이 모두 25가 되는 예시도 연결 자체는 맞습니다. 그래서 **입력 관계가 일치해도 계산 기능은 미검증이나 불일치일 수 있습니다.** 표준 단위 환산을 별도 시험값으로 검증한 경우에만 보드와 내려받는 모듈에 계산을 넣습니다. 다른 경우에는 실제 계산을 제품에서 연결할 수 있도록 경계와 사용 코드를 보여 줍니다.

![화면결 컴포넌트 보드에서 카드형 입력과 사용 코드, Props를 대조하는 모습](docs/review-preview.png)

## 다른 요청 예시

- “사이트 없이 예제로 보여 줘. 복사를 거절했는데 성공 안내가 표시되는 경우도 찾아 줘.”
- “이 서비스의 여러 화면을 비교해서 실제로 공유하는 컴포넌트와 겉모습만 비슷한 요소를 구분해 줘.”
- “저장한 관찰로 다시 검토해 줘. 원본 사이트는 열지 말고 확인하지 못한 동작도 알려 줘.”

원본 이미지나 문구가 들어간 결과는 로컬에 보관하세요. 로그인 정보나 개인정보가 포함된 화면은 사용하지 마세요. 동작을 확인했다고 공용화가 승인되지는 않습니다. 독립적인 사용처와 반례를 대조해 사람이 결정합니다.

![화면 수집, 컴포넌트 검토, 승인과 선택적 원본 검수 흐름](docs/workflow.svg)

## 개발과 재현

[내부 실행기와 결과 파일](docs/cli.md) · [원본 검수](docs/cli.md#feedback) · [개발 환경](docs/cli.md#checks) · [기본 컴포넌트](system/) · [화면 관찰](src/screen/) · [공개 사례 웹](web/)

소스 코드는 [Apache License 2.0](LICENSE)을 따릅니다. 외부 서비스의 화면·로고·사진·글꼴과 제3자 의존성에는 각 권리자의 이용 조건이 적용됩니다. 사례는 원본 서비스의 공식 디자인 시스템이 아닙니다.
