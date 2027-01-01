// A shared contract needs two different tasks. Rows, viewports and the
// standalone examples are supporting evidence, not additional consumers.
export const boundaries={
  aladin:{
    role:'price',name:'가격',
    tasks:[['books','도서 선택·해제'],['aladin','대여·구매 전환']],
    responsibility:'금액의 이름과 원 단위를 함께 표시합니다. 정가보다 싸게 판매할 때만 할인율과 절약액을 표시합니다.',
    policy:'목록은 종이책 판매가로 선택 합계를 냅니다. 상세는 대여와 구매 중 고른 금액으로 주문 문구를 바꿉니다.',
    counterexample:'90일 대여료 10,000원은 20,000원짜리 전자책을 반값에 사는 것이 아닙니다. 카드 혜택가 8,500원도 대여료를 대신할 수 없습니다.',
  },
  bikeseoul:{
    role:'imageGallery',name:'이미지 갤러리',
    tasks:[['bikepass','이용권 요금과 추가요금'],['bikeguide','안전 수칙 이동']],
    responsibility:'현재 순서가 바뀌면 그 장의 그림과 제목, 설명도 함께 바꿉니다.',
    policy:'결제 안내는 읽던 장을 기억하고 마지막에서 멈춥니다. 안전 수칙은 끝에서 처음으로 돌아가며 이용 전·주행 중·반납 후 분류를 맞춥니다.',
    counterexample:'10번째 안전 수칙 다음은 1번째입니다. 같은 동작을 결제 절차에 적용하면 마지막 안내 다음에 다시 납부를 시작하는 것처럼 보입니다.',
  },
  kamis:{
    role:'comparisonTable',name:'비교표',
    tasks:[['kamisprice','지역·발행호별 가격'],['kamisitem','품목별 유통비용 검색']],
    responsibility:'행의 품목이나 연도를 열 제목과 연결해 수치를 읽을 수 있게 합니다. 소매가격은 원, 유통비용은 비율로 구분합니다.',
    policy:'주간 가격은 지역을 바꾸는 즉시 새 표를 표시합니다. 유통비용은 검색을 실행한 뒤에만 결과를 교체합니다.',
    counterexample:'저장사과를 골라도 검색 전에는 사과의 2024년 결과를 유지합니다. 검색 뒤에는 저장사과의 마지막 조사 연도인 2012년까지만 보여야 합니다.',
  },
} as const;
export type StudySite=keyof typeof boundaries;
export const studySites=Object.keys(boundaries) as StudySite[];
