'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatNumber } from '@/lib/utils';
import { usePayrollDetail, type PayrollItem } from '@/hooks/usePayroll';
import { useAuth } from '@/hooks/useAuth';

export default function PayrollPrintPage() {
  const { id } = useParams<{ id: string }>();
  const { period, isLoading } = usePayrollDetail(id);
  const { user } = useAuth();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [initialized, setInitialized] = useState(false);

  // 최초 로드 시 전체 선택
  useEffect(() => {
    if (!initialized && period && period.payroll_items.length > 0) {
      setSelectedIds(new Set(period.payroll_items.map((i) => i.worker_id)));
      setInitialized(true);
    }
  }, [initialized, period]);

  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!period) return <div className="p-6 text-gray-500 text-sm">급여 기간을 찾을 수 없습니다.</div>;

  const items: PayrollItem[] = period.payroll_items;

  const printItems = items.filter((i) => selectedIds.has(i.worker_id));

  const toggleWorker = (workerId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(workerId)) next.delete(workerId);
      else next.add(workerId);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(items.map((i) => i.worker_id)));
  const deselectAll = () => setSelectedIds(new Set());

  const periodLabel = `${period.period_start.slice(0, 10)} ~ ${period.period_end.slice(0, 10)}`;
  const companyName = user?.tenant?.name ?? '회사명';

  return (
    <>
      {/* 인쇄 제어 바 — 화면에서만 보임 */}
      <div className="print:hidden bg-white border-b border-gray-200 px-6 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <Link href={`/payroll/${id}`} className="text-sm text-gray-500 hover:text-gray-700">
              ← 급여 상세로
            </Link>
            <span className="text-gray-300">|</span>
            <span className="text-sm text-gray-700 font-medium">급여 명세서 인쇄</span>
          </div>
          <button
            onClick={() => window.print()}
            disabled={printItems.length === 0}
            className="bg-blue-600 text-white text-sm px-4 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {printItems.length > 0 ? `${printItems.length}명 인쇄 / PDF 저장` : '작업자를 선택하세요'}
          </button>
        </div>

        {/* 작업자 체크박스 목록 */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex gap-2">
            <button onClick={selectAll} className="text-xs text-blue-600 hover:underline">전체 선택</button>
            <span className="text-gray-300">|</span>
            <button onClick={deselectAll} className="text-xs text-gray-500 hover:underline">전체 해제</button>
          </div>
          <div className="flex flex-wrap gap-3">
            {items.map((item) => (
              <label
                key={item.worker_id}
                className="flex items-center gap-1.5 cursor-pointer select-none text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.has(item.worker_id)}
                  onChange={() => toggleWorker(item.worker_id)}
                  className="w-4 h-4 accent-blue-600"
                />
                <span className={selectedIds.has(item.worker_id) ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                  {item.worker.name}
                  {item.worker.trade_type ? ` (${item.worker.trade_type})` : ''}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* 명세서 목록 */}
      <div className="p-6 print:p-0">
        {printItems.length === 0 ? (
          <div className="text-sm text-gray-500 text-center py-12">표시할 급여 항목이 없습니다.</div>
        ) : (
          <div className="space-y-8 print:space-y-0">
            {printItems.map((item, idx) => (
              <div
                key={item.worker_id}
                className={`bg-white border border-gray-200 rounded-xl p-8 max-w-2xl mx-auto print:rounded-none print:border-0 print:border-b print:border-gray-300 print:max-w-none print:mx-0 print:p-8 ${
                  idx < printItems.length - 1 ? 'print:page-break-after-always' : ''
                }`}
                style={{ pageBreakAfter: idx < printItems.length - 1 ? 'always' : undefined }}
              >
                {/* 명세서 헤더 */}
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h1 className="text-xl font-bold text-gray-900">급 여 명 세 서</h1>
                    <p className="text-sm text-gray-500 mt-1">{companyName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">지급 기간</p>
                    <p className="text-sm font-semibold text-gray-800">{periodLabel}</p>
                  </div>
                </div>

                {/* 작업자 정보 */}
                <div className="bg-gray-50 rounded-lg p-4 mb-6 print:bg-gray-50">
                  <div className="flex gap-8">
                    <div>
                      <p className="text-xs text-gray-500">성명</p>
                      <p className="text-base font-bold text-gray-900 mt-0.5">{item.worker.name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">직종</p>
                      <p className="text-base font-medium text-gray-700 mt-0.5">{item.worker.trade_type || '-'}</p>
                    </div>
                  </div>
                </div>

                {/* 급여 상세 테이블 */}
                <table className="w-full text-sm mb-6">
                  <thead>
                    <tr className="border-b-2 border-gray-800">
                      <th className="text-left py-2 text-gray-700 font-semibold">항목</th>
                      <th className="text-right py-2 text-gray-700 font-semibold">금액</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100">
                      <td className="py-2.5 text-gray-700">
                        공급가
                        <span className="text-xs text-gray-400 ml-2">
                          (공수합 {Number(item.weight_sum).toFixed(2)} × 일당 {formatNumber(Number(item.daily_wage))}원)
                        </span>
                      </td>
                      <td className="py-2.5 text-right">{formatNumber(Number(item.supply_amount))}원</td>
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="py-2.5 text-red-600">원천세 (3.3%)</td>
                      <td className="py-2.5 text-right text-red-600">- {formatNumber(Number(item.tax_amount))}원</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-gray-800">
                      <td className="py-3 font-bold text-gray-900">실지급액</td>
                      <td className="py-3 text-right font-bold text-blue-700 text-lg">
                        {formatNumber(Number(item.net_payment))}원
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* 수동 조정 표시 */}
                {item.is_manual_override && (
                  <p className="text-xs text-amber-600 mb-4">* 일당이 수동 조정된 항목입니다.</p>
                )}

                {/* 서명란 */}
                <div className="flex justify-end gap-12 mt-8 pt-6 border-t border-gray-200">
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-6">작업자 확인</p>
                    <div className="border-b border-gray-400 w-24"></div>
                    <p className="text-xs text-gray-500 mt-1">(인)</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-6">지급자</p>
                    <div className="border-b border-gray-400 w-24"></div>
                    <p className="text-xs text-gray-500 mt-1">(인)</p>
                  </div>
                </div>

                <p className="text-xs text-gray-400 text-center mt-4">
                  인쇄일: {new Date().toLocaleDateString('ko-KR')} · {companyName}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
