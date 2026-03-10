'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Site, PayrollPeriod } from '@/types';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';

const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', ON_HOLD: '보류' };
const STATUS_COLOR: Record<string, string> = {
  PLANNING: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-600',
  ON_HOLD: 'bg-red-100 text-red-600',
};
const PAYROLL_COLOR: Record<string, string> = {
  CONFIRMED: 'bg-green-100 text-green-700',
  CALCULATED: 'bg-orange-100 text-orange-700',
  DRAFT: 'bg-gray-100 text-gray-600',
};
const PAYROLL_LABEL: Record<string, string> = { CONFIRMED: '확정', CALCULATED: '계산완료', DRAFT: '임시' };

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });
  const { data: payrolls = [] } = useQuery<PayrollPeriod[]>({
    queryKey: ['payrolls'],
    queryFn: () => api.get('/payroll/periods').then((r) => r.data),
  });

  const activeSites = sites.filter((s) => s.status === 'ACTIVE');
  const latestPayroll = payrolls[0];

  const cards = [
    {
      label: '진행 중인 현장',
      value: activeSites.length,
      unit: '개',
      href: '/sites',
      accent: true,
    },
    {
      label: '전체 현장',
      value: sites.length,
      unit: '개',
      href: '/sites',
      accent: false,
    },
    {
      label: '최근 급여 (실지급)',
      value: latestPayroll ? formatNumber(Number(latestPayroll.total_net)) : '-',
      unit: latestPayroll ? '원' : '',
      href: '/payroll',
      accent: false,
    },
  ];

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black text-gray-900">대시보드</h1>
        <p className="text-sm text-gray-500 mt-1">{user?.tenant?.name} 현장 현황</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow group"
          >
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{card.label}</div>
            <div className="mt-3 flex items-end gap-1">
              <span
                className="text-3xl font-black"
                style={{ color: card.accent ? '#E8621A' : 'var(--fg)' }}
              >
                {card.value}
              </span>
              {card.unit && <span className="text-sm text-gray-500 mb-1">{card.unit}</span>}
            </div>
          </Link>
        ))}
      </div>

      {/* Recent content */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 현장 목록 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900">최근 현장</h2>
            <Link href="/sites" className="text-xs font-semibold" style={{ color: '#E8621A' }}>전체 보기 →</Link>
          </div>
          {sites.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-500 mb-3">등록된 현장이 없습니다.</p>
              <Link
                href="/sites"
                className="inline-block text-xs px-3 py-1.5 rounded-lg text-white font-semibold"
                style={{ backgroundColor: '#E8621A' }}
              >
                현장 추가하기
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {sites.slice(0, 5).map((site) => (
                <li key={site.id}>
                  <Link
                    href={`/sites/${site.id}`}
                    className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 group"
                  >
                    <span className="text-sm font-medium text-gray-800 group-hover:text-[#E8621A] transition-colors">{site.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[site.status]}`}>
                      {STATUS_LABEL[site.status] || site.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 급여 기간 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900">최근 급여 기간</h2>
            <Link href="/payroll" className="text-xs font-semibold" style={{ color: '#E8621A' }}>전체 보기 →</Link>
          </div>
          {payrolls.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-500 mb-3">급여 기간이 없습니다.</p>
              <Link
                href="/payroll"
                className="inline-block text-xs px-3 py-1.5 rounded-lg text-white font-semibold"
                style={{ backgroundColor: '#E8621A' }}
              >
                급여 기간 생성
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {payrolls.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/payroll/${p.id}`}
                    className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 group"
                  >
                    <span className="text-sm font-medium text-gray-800 group-hover:text-[#E8621A] transition-colors">
                      {p.period_start.slice(0, 10)} ~ {p.period_end.slice(0, 10)}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PAYROLL_COLOR[p.status] || 'bg-gray-100 text-gray-600'}`}>
                      {PAYROLL_LABEL[p.status] || p.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
