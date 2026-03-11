'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { formatNumber } from '@/lib/utils';
import type { Site, MaterialEntry, PayrollPeriod } from '@/types';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';

const STATUS_LABEL: Record<string, string> = { PLANNING: '준비중', ACTIVE: '진행중', COMPLETED: '완료', PAUSED: '보류' };
const STATUS_COLOR: Record<string, string> = {
  PLANNING: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-gray-100 text-gray-600',
  PAUSED: 'bg-red-100 text-red-600',
};

function getDefaultRange() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
  return { from, to };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const defaultRange = getDefaultRange();
  const [from, setFrom] = useState(defaultRange.from);
  const [to, setTo] = useState(defaultRange.to);

  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['sites'],
    queryFn: () => api.get('/sites').then((r) => r.data),
  });

  const { data: materials = [] } = useQuery<MaterialEntry[]>({
    queryKey: ['materials-summary', from, to],
    queryFn: () => api.get('/materials', { params: { from, to } }).then((r) => r.data),
    enabled: !!(from && to),
  });

  const { data: payrolls = [] } = useQuery<PayrollPeriod[]>({
    queryKey: ['payrolls'],
    queryFn: () => api.get('/payroll/periods').then((r) => r.data),
  });

  const activeSites = sites.filter((s) => s.status === 'ACTIVE');

  // 준공 임박: ACTIVE이면서 end_date가 오늘~14일 이내
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in14Days = new Date(today);
  in14Days.setDate(in14Days.getDate() + 14);
  const upcomingSites = activeSites.filter((s) => {
    if (!s.end_date) return false;
    const end = new Date(s.end_date);
    return end >= today && end <= in14Days;
  }).sort((a, b) => new Date(a.end_date!).getTime() - new Date(b.end_date!).getTime());

  // 총 자재비
  const totalMaterials = materials.reduce((s, m) => s + Number(m.total_amount), 0);

  // 총 노무비: 선택 기간과 겹치는 payroll period의 total_net 합산
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const totalLabor = payrolls
    .filter((p) => {
      const ps = new Date(p.period_start);
      const pe = new Date(p.period_end);
      return ps <= toDate && pe >= fromDate && p.total_net;
    })
    .reduce((s, p) => s + Number(p.total_net ?? 0), 0);

  const daysLeft = (endDate: string) => {
    const diff = Math.ceil((new Date(endDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  return (
    <div className="p-6 max-w-5xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black text-gray-900">대시보드</h1>
        <p className="text-sm text-gray-500 mt-1">{user?.tenant?.name} 현장 현황</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <Link href="/sites" className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">진행 중인 현장</div>
          <div className="mt-3 flex items-end gap-1">
            <span className="text-3xl font-black" style={{ color: '#E8621A' }}>{activeSites.length}</span>
            <span className="text-sm text-gray-500 mb-1">개</span>
          </div>
        </Link>
        <Link href="/sites" className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">전체 현장</div>
          <div className="mt-3 flex items-end gap-1">
            <span className="text-3xl font-black" style={{ color: 'var(--fg)' }}>{sites.length}</span>
            <span className="text-sm text-gray-500 mb-1">개</span>
          </div>
        </Link>
        <Link href="/sites" className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-md transition-shadow">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">준공 임박 현장 (2주 내)</div>
          <div className="mt-3 flex items-end gap-1">
            <span className="text-3xl font-black" style={{ color: upcomingSites.length > 0 ? '#dc2626' : 'var(--fg)' }}>
              {upcomingSites.length}
            </span>
            <span className="text-sm text-gray-500 mb-1">개</span>
          </div>
        </Link>
      </div>

      {/* 비용 요약 with 날짜 범위 */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="font-bold text-gray-900">기간별 비용 현황</h2>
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
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="text-xs font-semibold text-gray-500 mb-2">총 자재비</div>
            <div className="text-2xl font-black text-gray-900">{formatNumber(totalMaterials)}<span className="text-sm font-normal text-gray-500 ml-1">원</span></div>
            <Link href="/materials" className="text-xs mt-1 block" style={{ color: '#E8621A' }}>자재비 관리 →</Link>
          </div>
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="text-xs font-semibold text-gray-500 mb-2">총 노무비</div>
            <div className="text-2xl font-black text-gray-900">{formatNumber(totalLabor)}<span className="text-sm font-normal text-gray-500 ml-1">원</span></div>
            <Link href="/payroll" className="text-xs mt-1 block" style={{ color: '#E8621A' }}>급여 관리 →</Link>
          </div>
        </div>
      </div>

      {/* 현장 목록 + 준공 임박 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 진행 중인 현장 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900">진행 중인 현장</h2>
            <Link href="/sites" className="text-xs font-semibold" style={{ color: '#E8621A' }}>전체 보기 →</Link>
          </div>
          {activeSites.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-500 mb-3">진행 중인 현장이 없습니다.</p>
              <Link href="/sites" className="inline-block text-xs px-3 py-1.5 rounded-lg text-white font-semibold" style={{ backgroundColor: '#E8621A' }}>
                현장 추가하기
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {activeSites.slice(0, 5).map((site) => (
                <li key={site.id}>
                  <Link href={`/sites/${site.id}`} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 group">
                    <span className="text-sm font-medium text-gray-800 group-hover:text-[#E8621A] transition-colors">{site.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[site.status]}`}>
                      {STATUS_LABEL[site.status]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 준공 임박 현장 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-900">준공 임박 현장</h2>
            <span className="text-xs text-gray-400">14일 이내</span>
          </div>
          {upcomingSites.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-gray-500">준공 임박 현장이 없습니다.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {upcomingSites.slice(0, 5).map((site) => {
                const days = daysLeft(site.end_date!);
                return (
                  <li key={site.id}>
                    <Link href={`/sites/${site.id}`} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0 group">
                      <span className="text-sm font-medium text-gray-800 group-hover:text-[#E8621A] transition-colors">{site.name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${days <= 7 ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-700'}`}>
                        D-{days}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
