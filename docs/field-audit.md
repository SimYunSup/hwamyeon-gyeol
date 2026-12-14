# 입력 필드 비교: 기본 화면에서 오류 화면으로 무엇이 바뀌는가?

한 줄 입력을 검토할 때 **입력과 구별되는 레이블**과 **해당 필드에 속한 오류 문구**부터 찾는다. `field-audit.ts`는 사람이 지정한 두 Figma 화면에서 이 근거를 비교한다. 화면 전체에 `error`라는 이름이 있거나 다른 입력에 오류가 있다는 이유로 목표 필드에도 오류가 있다고 판단하지 않는다.

## 실행

하네스 루트에서 Node 22.18 이상으로 실행한다. 인터넷, 의존성 설치, Figma 연결, 모델 호출은 필요 없다.

```sh
node src/audit/field-audit.ts tests/fixtures/field-metadata.txt tests/fixtures/field-cases.json
node --test tests/field-audit.test.ts
```

출력은 JSON이다. `cases`는 실제 노드와 비교 결과, `notEvaluated`는 미검증 범위다. `metadataSha256`과 `profileSha256`으로 재실행에 사용한 두 입력을 구분한다. 종료 코드 0은 보고서 생성(차이나 판단 보류도 포함), 2는 잘못된 입력이다. 디자인 승인이나 CI 접근성 게이트가 아니다.

## 사례 지정하기

1. Desktop MCP `get_metadata`의 완전한 `canvas` 텍스트 하나를 로컬 파일로 저장한다. REST API JSON·스크린샷·일반 XML용 파서가 아니다. 파일 키와 리비전은 제품 측에서 원본과 함께 보관한다.
2. `field-cases.json`의 형식으로 `pageId`, `scopeName`(필드 래퍼 **frame**), `inputName`(**instance**), `errorGroupName`(**frame**)을 지정한다. 대소문자·공백을 포함한 원래 이름 그대로 쓴다. 같은 셀렉터를 쓰는 사용처만 한 프로필에 묶는다.
3. `cases`에 사용처별 고유 `consumer`, 서로 다른 `defaultScreen`·`errorScreen` 프레임 ID, `label`(텍스트 레이어 이름), `errorText`를 지정한다. `errorText`가 문자열이면 목표 오류 텍스트 하나를 기대한다. 명시적 `null`이면 **이 대조 사례에서** 두 화면 모두 해당 필드 오류 텍스트가 노출되지 않을 것을 기대한다. 입력 자체가 선택 사항이거나 모든 상황에서 오류가 없다는 뜻은 아니다. 어떤 화면 쌍이 어떤 과업과 오류인지는 프로필 작성자의 선택이며 자동 분류하지 않는다.
4. `node src/audit/field-audit.ts METADATA.txt CASES.json`을 실행한다. 보고서의 `hiddenBy`는 자신 또는 조상 중 숨김 표시가 적용된 노드의 ID(`null`: 표시 없음)다. 숨김 이름도 근거에 남기되 노출된 메시지로 세지 않는다. 여기서 ‘노출’은 **메타데이터에 숨김 표시가 없음**만을 뜻한다.

범위가 없거나 중복되거나 숨겨지지 않은 입력 인스턴스가 하나가 아니면 판정하지 않는다. 오류 그룹이 둘 이상이어도 `errorText: unresolved`다. 레이블이 없거나 중복되면 `independentLabel: review`로 표시한다. 오류는 기본부터 노출(`text-in-default`), 기대 문구 미노출(`not-exposed-in-error`), 다른 문구 또는 여러 문구(`different-text-in-error`), `null`인데 문구 노출(`unexpected-text-in-error`)로 구분한다. 다른 명명 체계의 오류, 의미가 같은 다른 문구, 인스턴스 속에 생략된 텍스트를 추측하지 않는다. `none-exposed-in-either` 역시 이 셀렉터로 찾은 **텍스트**에 한정한다.

레이어 이름은 사용자에게 렌더링된 문자열이나 접근 가능한 이름이 아니다. 실제 제품에서 레이블 연결, 오류가 나타나는 시점과 해제, 포커스 이동·낭독, 대비는 DOM·실행 화면·보조기술로 따로 검증한다. 어떤 결과도 WCAG 적합성 점수가 아니다.
