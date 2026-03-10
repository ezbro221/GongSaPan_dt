'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Site, PayrollPeriod } from '@/types';
import Link from 'next/link';

export default function DashboardPage() {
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
    { label: '진행 중인 현장', value: activeSites.length, unit: '개', href: '/sites', color: 'blue' },
    { label: '전체 현장', value: sites.length, unit: '개', href: '/sites', color: 'gray' },
    {
      label: '최근 급여 (실지급)',
      value: latestPayroll ? formatNumber(Number(latestPayroll.total_net)) : '-',
      unit: latestPayroll ? '원' : '',
      href: '/payroll',
      color: 'green',
    },
  ];

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-6">대시보드</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow"
          >
            <div className="text-sm text-gray-500">{card.label}</div>
            <div className="mt-2 text-2xl font-bold text-gray-900">
              {card.value}
              <span className="text-base font-normal text-gray-500 ml-1">{card.unit}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 최근 현장 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">최근 현장</h2>
            <Link href="/sites" className="text-xs text-blue-600 hover:underline">전체 보기</Link>
          </div>
          {sites.length === 0 ? (
            <p className="text-sm text-gray-400">현장이 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {sites.slice(0, 5).map((site) => (
                <li key={site.id}>
                  <Link
                    href={`/sites/${site.id}`}
                    className="flex items-center justify-between text-sm hover:text-blue-600"
                  >
                    <span className="text-gray-800">{site.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      site.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                      site.status === 'COMPLETED' ? 'bg-gray-100 text-gray-600' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {site.status === 'ACTIVE' ? '진행' : site.status === 'COMPLETED' ? '완료' : '준비'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 최근 급여 기간 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">최근 급여 기간</h2>
            <Link href="/payroll" className="text-xs text-blue-600 hover:underline">전체 보기</Link>
          </div>
          {payrolls.length === 0 ? (
            <p className="text-sm text-gray-400">급여 기간이 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {payrolls.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/payroll/${p.id}`}
                    className="flex items-center justify-between text-sm hover:text-blue-600"
                  >
                    <span className="text-gray-800">
                      {p.period_start.slice(0, 10)} ~ {p.period_end.slice(0, 10)}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      p.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' :
                      p.status === 'CALCULATED' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {p.status === 'CONFIRMED' ? '확정' : p.status === 'CALCULATED' ? '계산완료' : '임시'}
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
