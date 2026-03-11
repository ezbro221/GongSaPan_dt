'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';

interface PreviewItem {
  worker_id: string;
  worker_name: string;
  trade_type: string | null;
  weight_sum: number;
  daily_wage: number;
  supply_amount: number;
  tax_rate: number;
  tax_amount: number;
  net_payment: number;
  weight_detail: Record<string, number>;
}

interface PayrollItem extends PreviewItem {
  id: string;
  worker: { name: string; trade_type: string | null };
}

interface Preview {
  period: { id: string; period_start: string; period_end: string };
  summary: { worker_count: number; total_supply: number; total_tax: number; total_net: number };
  items: PreviewItem[];
}

interface Period {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  total_supply: number | null;
  total_tax: number | null;
  total_net: number | null;
  payroll_items: PayrollItem[];
}

const STATUS_LABEL: Record<string, string> = { DRAFT: '임시', CALCULATED: '계산완료', CONFIRMED: '확정' };
const STATUS_COLOR: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  CALCULATED: 'bg-blue-100 text-blue-700',
  CONFIRMED: 'bg-green-100 text-green-700',
};

export default function PayrollDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editWage, setEditWage] = useState('');

  const { data: period, isLoading } = useQuery<Period>({
    queryKey: ['payroll', id],
    queryFn: () => api.get(`/payroll/periods/${id}`).then((r) => r.data),
  });

  const { data: preview } = useQuery<Preview>({
    queryKey: ['payroll-preview', id],
    queryFn: () => api.post(`/payroll/periods/${id}/preview`).then((r) => r.data),
    enabled: period?.status === 'DRAFT',
  });

  const generate = useMutation({
    mutationFn: () => api.post(`/payroll/periods/${id}/generate`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll', id] }),
  });

  const confirmMutation = useMutation({
    mutationFn: () => api.post(`/payroll/periods/${id}/confirm`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll', id] });
      qc.invalidateQueries({ queryKey: ['payrolls'] });
    },
  });

  const updateItem = useMutation({
    mutationFn: ({ itemId, dailyWage }: { itemId: string; dailyWage: string }) =>
      api.patch(`/payroll/periods/${id}/items/${itemId}`, { daily_wage: dailyWage }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll', id] });
      setEditingItemId(null);
      setEditWage('');
    },
  });

  if (isLoading) return <div className="p-6 text-gray-500 text-sm">로딩 중...</div>;
  if (!period) return <div className="p-6 text-gray-500 text-sm">급여 기간을 찾을 수 없습니다.</div>;

  const displayItems: (PreviewItem & { id?: string })[] = period.status === 'DRAFT' && preview
    ? preview.items
    : period.payroll_items.map((item) => ({
        ...item,
        worker_name: item.worker.name,
        trade_type: item.worker.trade_type,
      }));

  const summary = period.status === 'DRAFT' && preview ? preview.summary : {
    worker_count: period.payroll_items.length,
    total_supply: period.total_supply ?? 0,
    total_tax: period.total_tax ?? 0,
    total_net: period.total_net ?? 0,
  };

  return (
    <div className="p-6">
      <div className="mb-1">
        <Link href="/payroll" className="text-sm text-gray-500 hover:text-gray-700">← 급여 목록</Link>
      </div>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {period.period_start.slice(0, 10)} ~ {period.period_end.slice(0, 10)}
          </h1>
          <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[period.status]}`}>
            {STATUS_LABEL[period.status]}
          </span>
        </div>
        <div className="flex gap-2">
          {period.status === 'DRAFT' && (
            <button
              onClick={() => generate.mutate()}
              disabled={generate.isPending}
              className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {generate.isPending ? '계산 중...' : '급여 계산 실행'}
            </button>
          )}
          {period.status === 'CALCULATED' && (
            <button
              onClick={() => {
                if (window.confirm(`급여를 확정하면 수정할 수 없습니다. 확정하시겠습니까?`)) {
                  confirmMutation.mutate();
                }
              }}
              disabled={confirmMutation.isPending}
              className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {confirmMutation.isPending ? '확정 중...' : '급여 확정'}
            </button>
          )}
        </div>
      </div>

      {/* 요약 카드 */}
      {summary.worker_count > 0 && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[
            { label: '대상 작업자', value: summary.worker_count, unit: '명' },
            { label: '공급가합계', value: formatNumber(Number(summary.total_supply)), unit: '원' },
            { label: '세금합계 (3.3%)', value: formatNumber(Number(summary.total_tax)), unit: '원' },
            { label: '실지급합계', value: formatNumber(Number(summary.total_net)), unit: '원', bold: true },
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

      {/* 상세 테이블 */}
      {period.status === 'DRAFT' && !preview && (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
          출근 기록이 있으면 미리보기가 표시됩니다. 급여 계산을 실행하면 확정됩니다.
        </div>
      )}

      {displayItems.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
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
                  <td className="px-4 py-3 font-medium">{item.worker_name}</td>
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
                          onClick={() => updateItem.mutate({ itemId: item.id!, dailyWage: editWage })}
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
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
