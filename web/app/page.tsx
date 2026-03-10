import Link from 'next/link';

const values = [
  {
    icon: '⚡',
    title: '입력 최소화',
    desc: '현장 흐름에 맞춘 초간단 입력으로 기록 부담을 제거합니다.',
  },
  {
    icon: '🧮',
    title: '자동 정산·계산',
    desc: '노무 가중치·수당·공제, 자재 공급가액·세액·총액을 자동 산정해 월말 업무를 단축합니다.',
  },
  {
    icon: '📊',
    title: '현장 단위 통합 원가',
    desc: '노무비와 자재비를 현장(공사) 단위로 묶어 원가 구조를 한 화면에서 확인합니다.',
  },
  {
    icon: '📈',
    title: '단가 이력·변동 분석',
    desc: '공급사·자재별 단가 이력을 축적하고 변동을 분석해 구매 의사결정을 데이터 기반으로 전환합니다.',
  },
  {
    icon: '🔍',
    title: '근거 기반 운영',
    desc: '누가 언제 무엇을 입력·수정했는지 남겨 정산 분쟁과 감사 대응력을 높입니다.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="flex items-center justify-between px-8 py-4 border-b border-gray-100">
        <span className="text-xl font-black text-[#1B2B4D]">공사판</span>
        <div className="flex items-center gap-3">
          <Link href="/login" className="px-4 py-2 text-sm font-semibold text-[#1B2B4D] hover:text-[#E8621A] transition-colors">
            로그인
          </Link>
          <Link href="/register" className="px-4 py-2 text-sm font-semibold bg-[#E8621A] text-white rounded-lg hover:bg-[#d0561a] transition-colors">
            무료 시작
          </Link>
        </div>
      </header>

      <section className="flex flex-col items-center text-center px-6 pt-20 pb-24 bg-gradient-to-b from-[#f8f9fc] to-white">
        <h1 className="text-5xl font-black text-[#1B2B4D] mb-4 tracking-tight">공사판</h1>
        <p className="text-xl font-bold text-[#E8621A] mb-6">현장 정산의 새로운 판</p>
        <p className="max-w-xl text-base text-gray-700 leading-relaxed mb-10">
          건설 현장의 노무와 자재 기록을 <strong>즉시 정산 가능한 데이터</strong>로 바꾸어,
          비용 통제와 의사결정을 누구나 쉽게 할 수 있도록 만듭니다.
        </p>
        <div className="flex gap-4">
          <Link href="/register" className="px-8 py-3.5 bg-[#E8621A] text-white font-bold rounded-xl hover:bg-[#d0561a] transition-colors text-base shadow-md">
            무료로 시작하기
          </Link>
          <Link href="/login" className="px-8 py-3.5 border-2 border-[#1B2B4D] text-[#1B2B4D] font-bold rounded-xl hover:bg-[#1B2B4D] hover:text-white transition-colors text-base">
            로그인
          </Link>
        </div>
      </section>

      <section className="bg-[#1B2B4D] text-white text-center px-6 py-12">
        <p className="max-w-2xl mx-auto text-lg font-semibold leading-relaxed opacity-90">
          중소 건설사의 현장 운영에서 비용 데이터의 표준이 되어,<br/>
          현장별 원가를 실시간에 가깝게 파악하고 통제하는<br/>
          <span className="text-[#E8621A] font-black text-xl">"현장 원가 운영 OS"</span>로 자리 잡습니다.
        </p>
      </section>

      <section className="px-6 py-20 max-w-5xl mx-auto">
        <h2 className="text-2xl font-black text-[#1B2B4D] text-center mb-12">핵심 가치 제안</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {values.map((v) => (
            <div key={v.title} className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="text-3xl mb-3">{v.icon}</div>
              <h3 className="text-base font-black text-[#1B2B4D] mb-2">{v.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-gray-50 text-center px-6 py-16">
        <h2 className="text-2xl font-black text-[#1B2B4D] mb-3">지금 바로 시작하세요</h2>
        <p className="text-gray-600 mb-8">회원가입 후 즉시 현장 등록부터 급여 정산까지 사용할 수 있습니다.</p>
        <Link href="/register" className="inline-block px-10 py-4 bg-[#E8621A] text-white font-bold rounded-xl hover:bg-[#d0561a] transition-colors text-base shadow-md">
          무료로 시작하기
        </Link>
      </section>

      <footer className="text-center py-6 text-sm text-gray-400 border-t border-gray-100">
        © 2026 공사판. All rights reserved.
      </footer>
    </div>
  );
}
