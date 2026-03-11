'use client';

import { useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { MaterialEntry, Supplier } from '@/types';

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const [from, setFrom] = useState(searchParams.get('from') || '');
  const [to, setTo] = useState(searchParams.get('to') || '');

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers').then((r) => r.data),
  });
  const supplier = suppliers.find((s) => s.id === id);

  const { data: materials = [], isLoading } = useQuery<MaterialEntry[]>({
    queryKey: ['materials-supplier', id, from, to],
    queryFn: () =>
      api.get('/materials', {
        params: {
          supplier_id: id,
          ...(from && { from }),
          ...(to && { to }),
        },
      }).then((r) => r.data),
  });

  // 현장별 그룹핑
  const bySite = materials.reduce<Record<string, { siteName: string; items: MaterialEntry[]; total: number }>>((acc, m) => {
    const key = m.site?.id || '__none__';
    const name = m.site?.name || '(현장 미지정)';
    if (!acc[key]) acc[key] = { siteName: name, items: [], total: 0 };
    acc[key].items.push(m);
    acc[key].total += Number(m.total_amount);
    return acc;
  }, {});
  const siteGroups = Object.values(bySite).sort((a, b) => b.total - a.total);

  const grandSupply = materials.reduce((s, m) => s + Number(m.supply_amount), 0);
  const grandTax    = materials.reduce((s, m) => s + Number(m.tax_amount), 0);
  const grandTotal  = materials.reduce((s, m) => s + Number(m.total_amount), 0);

  return (
    <div className="p-6 max-w-5xl">
      <div className="mb-1">
        <Link href="/materials?tab=supplier-costs" className="text-sm text-gray-500 hover:text-gray-700">
          ← 공급업체별 비용
        </Link>
      </div>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{supplier?.name || '공급업체'}</h1>
          {supplier?.contact_name && (
            <p className="text-sm text-gray-500 mt-0.5">담당자: {supplier.contact_name} {supplier.phone ? `/ ${supplier.phone}` : ''}</p>
          )}
        </div>
        {/* 날짜 필터 */}
        <div className="flex items-center gap-2 text-sm">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
          />
          <span className="text-gray-400">~</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
          />
          {(from || to) && (
            <button
              onClick={() => { setFrom(''); setTo(''); }}
              className="text-xs text-gray-500 hover:text-gray-800 underline"
            >
              초기화
            </button>
          )}
        </div>
      </div>

      {/* 합계 카드 */}
      {materials.length > 0 && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[
            { label: '거래 건수', value: materials.length, unit: '건' },
            { label: '총 공급가', value: formatNumber(grandSupply), unit: '원' },
            { label: '총 부가세', value: formatNumber(grandTax), unit: '원' },
            { label: '총 지출액', value: formatNumber(grandTotal), unit: '원', bold: true },
          ].map(({ label, value, unit, bold }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="text-xs text-gray-500">{label}</div>
              <div className={`mt-1 text-lg ${bold ? 'font-bold text-blue-600' : 'font-semibold text-gray-900'}`}>
                {value}<span className="text-sm font-normal text-gray-500 ml-1">{unit}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
      ) : materials.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <p className="text-gray-500 text-sm">해당 기간에 자재 거래 내역이 없습니다.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {siteGroups.map((group) => (
            <div key={group.siteName} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <h2 className="font-semibold text-gray-800">{group.siteName}</h2>
                <span className="text-sm font-bold text-gray-900">소계: {formatNumber(group.total)}원</span>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-semibold text-gray-700">날짜</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-gray-700">자재명</th>
                    <th className="text-left px-4 py-2.5 font-semibold text-gray-700">단위</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-700">수량</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-700">단가</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-700">공급가</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-700">부가세</th>
                    <th className="text-right px-4 py-2.5 font-semibold text-gray-700">합계</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {group.items.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5 text-gray-600">{m.entry_date.slice(0, 10)}</td>
                      <td className="px-4 py-2.5 font-medium">{m.material_name}</td>
                      <td className="px-4 py-2.5 text-gray-500">{m.unit || '-'}</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{Number(m.quantity).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{formatNumber(Number(m.unit_price))}원</td>
                      <td className="px-4 py-2.5 text-right">{formatNumber(Number(m.supply_amount))}원</td>
                      <td className="px-4 py-2.5 text-right text-gray-500">{formatNumber(Number(m.tax_amount))}원</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(Number(m.total_amount))}원</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 font-semibold">
                    <td colSpan={5} className="px-4 py-2.5 text-right text-gray-600">소계</td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(group.items.reduce((s, m) => s + Number(m.supply_amount), 0))}원</td>
                    <td className="px-4 py-2.5 text-right text-gray-500">{formatNumber(group.items.reduce((s, m) => s + Number(m.tax_amount), 0))}원</td>
                    <td className="px-4 py-2.5 text-right text-blue-600">{formatNumber(group.total)}원</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
