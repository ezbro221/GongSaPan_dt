'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { formatNumber, downloadCSV } from '@/lib/utils';
import { usePayrollDetail, type PayrollPreviewItem, type PayrollItem } from '@/hooks/usePayroll';
import ConfirmModal from '@/components/ConfirmModal';

// ─── 상수 ────────────────────────────────────────────────
const STATUS_LABEL: Record<string, string> = { DRAFT: '임시', CALCULATED: '계산완료', CONFIRMED: '확정' };
const STATUS_COLOR: Record<string, string> = {
  DRAFT:      'bg-gray-100 text-gray-700',
  CALCULATED: 'bg-blue-100 text-blue-700',
  CONFIRMED:  'bg-green-100 text-green-700',
};

// ─── 재오픈 모달 ──────────────────────────────────────────
function ReopenModal({
  onConfirm,
  onCancel,
  isPending,
}: {
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
        <h2 className="text-base font-bold text-gray-900 mb-1">급여 기간 재오픈</h2>
        <p className="text-sm text-gray-500 mb-4">
          확정된 급여를 재오픈합니다. 이유를 입력하면 감사 로그에 기록됩니다.
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="재오픈 사유 (선택)"
          rows={3}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
        />
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onCancel}
            disabled={isPending}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50"
          >
            취소
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={isPending}
            className="px-4 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 disabled:opacity-50"
          >
            {isPending ? '처리 중...' : '재오픈'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── 컴포넌트 ─────────────────────────────────────────────
export default function PayrollDetailPage() {
  const { id } = useParams<{ id: string }>();

  // UI 상태
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editWage, setEditWage]           = useState('');
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // 데이터 (훅)
  const {
    period, isLoading, preview,
    generate, confirm: confirmMutation, updateItem, resetItem, reopen,
  } = usePayrollDetail(id);

  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!period)   return <div className="p-6 text-gray-500 text-sm">급여 기간을 찾을 수 없습니다.</div>;

  // 재오픈된 상태 감지: 이전에 확정된 적 있고 현재 CALCULATED
  const isReopened = period.status === 'CALCULATED' && period.confirmed_count > 0;

  const displayItems: (PayrollPreviewItem & { id?: string; is_manual_override?: boolean })[] =
    period.status === 'DRAFT' && preview
      ? preview.items
      : period.payroll_items.map((item) => ({
          ...item,
          worker_name: item.worker.name,
          trade_type:  item.worker.trade_type,
        }));

  const summary = period.status === 'DRAFT' && preview ? preview.summary : {
    worker_count: period.payroll_items.length,
    total_supply: period.total_supply ?? 0,
    total_tax:    period.total_tax ?? 0,
    total_net:    period.total_net ?? 0,
  };

  // 이전 확정 스냅샷 (마지막 CONFIRMED 로그)
  const lastConfirmedLog = period.confirmation_logs?.find((l) => l.action === 'CONFIRMED');

  return (
    <>
      {/* 급여 확정 모달 */}
      <ConfirmModal
        isOpen={showConfirmModal}
        title="급여 확정"
        message={`급여를 확정하면 수정할 수 없습니다.\n확정하시겠습니까?`}
        confirmLabel={isReopened ? '재확정' : '확정'}
        variant="default"
        onConfirm={() => {
          setShowConfirmModal(false);
          confirmMutation.mutate(undefined, { onSuccess: () => toast.success('급여가 확정되었습니다.') });
        }}
        onCancel={() => setShowConfirmModal(false)}
      />

      {/* 재오픈 모달 */}
      {showReopenModal && (
        <ReopenModal
          isPending={reopen.isPending}
          onCancel={() => setShowReopenModal(false)}
          onConfirm={(reason) => {
            reopen.mutate(reason, {
              onSuccess: () => {
                setShowReopenModal(false);
                toast.success('급여 기간이 재오픈되었습니다.');
              },
            });
          }}
        />
      )}

      <div className="p-6">
        <div className="mb-1">
          <Link href="/payroll" className="text-sm text-gray-500 hover:text-gray-700">← 급여 목록</Link>
        </div>

        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              {period.period_start.slice(0, 10)} ~ {period.period_end.slice(0, 10)}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[period.status]}`}>
                {STATUS_LABEL[period.status]}
              </span>
              {period.confirmed_count > 0 && (
                <span className="text-xs text-gray-400">확정 {period.confirmed_count}회</span>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {/* 명세서 인쇄 + CSV 내보내기 — CALCULATED/CONFIRMED 상태에서만 */}
            {(period.status === 'CALCULATED' || period.status === 'CONFIRMED') && period.payroll_items.length > 0 && (
              <>
                <button
                  onClick={() => {
                    const fmt = (n: number) => n.toLocaleString('ko-KR');
                    const items = period.payroll_items;
                    const periodLabel = `${period.period_start.slice(0, 10)} ~ ${period.period_end.slice(0, 10)}`;
                    const totals = items.reduce(
                      (acc, i) => ({
                        weight: acc.weight + Number(i.weight_sum),
                        supply: acc.supply + Number(i.supply_amount),
                        tax: acc.tax + Number(i.tax_amount),
                        net: acc.net + Number(i.net_payment),
                      }),
                      { weight: 0, supply: 0, tax: 0, net: 0 },
                    );
                    downloadCSV(
                      `급여내역_${period.period_start.slice(0, 10)}_${period.period_end.slice(0, 10)}.csv`,
                      ['작업자', '직종', '지급기간', '총공수(일)', '일급(원)', '총지급액(원)', '공제(원)', '실지급액(원)', '은행', '계좌번호'],
                      [
                        ...items.map((item) => [
                          item.worker.name,
                          item.worker.trade_type || '',
                          periodLabel,
                          Number(item.weight_sum).toFixed(2),
                          fmt(Number(item.daily_wage)),
                          fmt(Number(item.supply_amount)),
                          fmt(Number(item.tax_amount)),
                          fmt(Number(item.net_payment)),
                          item.worker.bank_name || '',
                          item.worker.bank_account || '',
                        ]),
                        ['', '', '', '', '', '', '', '', '', ''],
                        ['합계', '', `${items.length}명`, totals.weight.toFixed(2), '', fmt(totals.supply), fmt(totals.tax), fmt(totals.net), '', ''],
                      ],
                    );
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 flex items-center gap-1.5"
                >
                  CSV 내보내기
                </button>
                <Link
                  href={`/payroll/${id}/print`}
                  className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  명세서 인쇄
                </Link>
              </>
            )}
            {/* DRAFT: 계산 실행 */}
            {period.status === 'DRAFT' && (
              <button
                onClick={() => generate.mutate(undefined, { onSuccess: () => toast.success('급여 계산이 완료되었습니다.') })}
                disabled={generate.isPending}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {generate.isPending ? '계산 중...' : '급여 계산 실행'}
              </button>
            )}
            {/* CALCULATED: 재계산(재오픈 후만) + 확정 */}
            {period.status === 'CALCULATED' && (
              <>
                {isReopened && (
                  <button
                    onClick={() => generate.mutate(undefined, { onSuccess: () => toast.success('최신 데이터로 재계산되었습니다.') })}
                    disabled={generate.isPending}
                    className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 disabled:opacity-50"
                  >
                    {generate.isPending ? '재계산 중...' : '최신 데이터로 재계산'}
                  </button>
                )}
                <button
                  onClick={() => setShowConfirmModal(true)}
                  disabled={confirmMutation.isPending}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {confirmMutation.isPending ? '확정 중...' : (isReopened ? '재확정' : '급여 확정')}
                </button>
              </>
            )}
            {/* CONFIRMED: 재오픈 */}
            {period.status === 'CONFIRMED' && (
              <button
                onClick={() => setShowReopenModal(true)}
                className="px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200 text-sm rounded-lg hover:bg-amber-100"
              >
                재오픈
              </button>
            )}
          </div>
        </div>

        {/* 재오픈 상태 배너 */}
        {isReopened && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-start gap-2">
              <span className="text-amber-500 text-base mt-0.5">⚠</span>
              <div>
                <p className="text-sm font-medium text-amber-800">이 기간은 재오픈된 상태입니다</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  이전에 확정된 데이터가 그대로 유지되어 있습니다.
                  최신 출근/일당 데이터를 반영하려면 <strong>최신 데이터로 재계산</strong>을 실행하세요.
                  현재 항목을 수동으로 수정한 뒤 바로 <strong>재확정</strong>도 가능합니다.
                </p>
                {period.reopen_reason && (
                  <p className="text-xs text-amber-600 mt-1">사유: {period.reopen_reason}</p>
                )}
                {lastConfirmedLog && (
                  <p className="text-xs text-amber-600 mt-0.5">
                    이전 확정 실지급 합계: {formatNumber(Number(lastConfirmedLog.snapshot_net))}원
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 일당 계산 규칙 안내 */}
        <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded-lg text-xs text-blue-700 leading-relaxed">
          <strong>일당 계산 방식:</strong> 하루에 여러 현장에 출근한 경우 가중치가 가장 높은 출근 기록 1개만 반영됩니다.
          해당 기록의 현장에 현장별 일당 설정이 있으면 우선 적용되고, 없으면 작업자 기본 일당이 사용됩니다.
          공급가 = Σ(일별 가중치 × 일별 적용 일당)
        </div>

        {/* 요약 카드 */}
        {summary.worker_count > 0 && (
          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: '대상 작업자',     value: summary.worker_count,                       unit: '명'  },
              { label: '공급가합계',       value: formatNumber(Number(summary.total_supply)), unit: '원'  },
              { label: '세금합계 (3.3%)', value: formatNumber(Number(summary.total_tax)),    unit: '원'  },
              { label: '실지급합계',       value: formatNumber(Number(summary.total_net)),    unit: '원', bold: true },
            ].map(({ label, value, unit, bold }) => (
              <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
                <div className="text-xs text-gray-500">{label}</div>
                <div className={`mt-1 text-xl ${bold ? 'font-bold text-blue-600' : 'font-semibold text-gray-900'}`}>
                  {value}<span className="text-sm font-normal text-gray-500 ml-1">{unit}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* DRAFT 안내 */}
        {period.status === 'DRAFT' && !preview && (
          <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
            출근 기록이 있으면 미리보기가 표시됩니다. 급여 계산을 실행하면 확정됩니다.
          </div>
        )}

        {/* 상세 테이블 */}
        {displayItems.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden mb-6">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-800">이름</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-800">직종</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-800">가중치합</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-800">일당</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-800">공급가</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-800">세금(3.3%)</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-800">실지급</th>
                  {period.status === 'CALCULATED' && <th className="px-4 py-3"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {displayItems.map((item) => (
                  <tr key={item.worker_id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-1.5">
                        {item.worker_name}
                        {item.is_manual_override && (
                          <span className="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-medium rounded">
                            수동 조정
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{item.trade_type || '-'}</td>
                    <td className="px-4 py-3 text-right">{Number(item.weight_sum).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right text-gray-700">
                      {editingItemId === item.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={editWage}
                            onChange={(e) => setEditWage(e.target.value)}
                            className="w-28 border border-blue-400 rounded px-2 py-0.5 text-sm text-right focus:outline-none"
                            autoFocus
                          />
                          <button
                            onClick={() =>
                              updateItem.mutate(
                                { itemId: item.id!, dailyWage: editWage },
                                {
                                  onSuccess: () => {
                                    setEditingItemId(null);
                                    setEditWage('');
                                    toast.success('일당이 수정되었습니다.');
                                  },
                                },
                              )
                            }
                            disabled={!editWage || updateItem.isPending}
                            className="text-xs text-blue-600 hover:text-blue-800 disabled:opacity-50"
                          >
                            저장
                          </button>
                          <button
                            onClick={() => { setEditingItemId(null); setEditWage(''); }}
                            className="text-xs text-gray-500 hover:text-gray-700"
                          >
                            취소
                          </button>
                        </div>
                      ) : (
                        formatNumber(Number(item.daily_wage)) + '원'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{formatNumber(Number(item.supply_amount))}원</td>
                    <td className="px-4 py-3 text-right text-red-500">{formatNumber(Number(item.tax_amount))}원</td>
                    <td className="px-4 py-3 text-right font-bold text-blue-600">
                      {formatNumber(Number(item.net_payment))}원
                    </td>
                    {period.status === 'CALCULATED' && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {item.is_manual_override && editingItemId !== item.id && (
                            <button
                              onClick={() =>
                                resetItem.mutate(item.id!, {
                                  onSuccess: () => toast.success('자동 계산값으로 초기화되었습니다.'),
                                })
                              }
                              disabled={resetItem.isPending}
                              className="text-xs text-amber-600 hover:text-amber-800 disabled:opacity-50"
                            >
                              초기화
                            </button>
                          )}
                          {editingItemId !== item.id && (
                            <button
                              onClick={() => {
                                setEditingItemId(item.id!);
                                setEditWage(String(Number(item.daily_wage)));
                              }}
                              className="text-xs text-gray-500 hover:text-gray-800"
                            >
                              수정
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 확정/재오픈 이력 패널 */}
        {period.confirmation_logs && period.confirmation_logs.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <h2 className="text-sm font-semibold text-gray-800 mb-3">확정 이력</h2>
            <div className="space-y-2">
              {period.confirmation_logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 text-xs text-gray-600">
                  <span
                    className={`mt-0.5 px-2 py-0.5 rounded font-medium text-[10px] ${
                      log.action === 'CONFIRMED'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {log.action === 'CONFIRMED' ? '확정' : '재오픈'}
                  </span>
                  <div className="flex-1">
                    <span className="font-medium text-gray-800">{log.performer.name}</span>
                    {' · '}
                    {new Date(log.created_at).toLocaleString('ko-KR', {
                      year: 'numeric', month: '2-digit', day: '2-digit',
                      hour: '2-digit', minute: '2-digit',
                    })}
                    {log.snapshot_net != null && (
                      <span className="ml-2 text-gray-500">
                        실지급 {formatNumber(Number(log.snapshot_net))}원
                      </span>
                    )}
                    {log.reason && (
                      <div className="text-gray-400 mt-0.5">사유: {log.reason}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
