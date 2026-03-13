'use client';

import { useState } from 'react';
import AttendanceInputTab from './_components/AttendanceInputTab';
import AttendanceViewTab from './_components/AttendanceViewTab';
import AttendanceCodesTab from './_components/AttendanceCodesTab';

type Tab = 'input' | 'view' | 'codes';

const TABS: [Tab, string][] = [
  ['input', '출근 입력'],
  ['view', '기록 조회'],
  ['codes', '출근 코드 설정'],
];

export default function AttendancePage() {
  const [tab, setTab] = useState<Tab>('input');

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold text-gray-900 mb-6">출근 관리</h1>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'input' && <AttendanceInputTab />}
      {tab === 'view' && <AttendanceViewTab />}
      {tab === 'codes' && <AttendanceCodesTab />}
    </div>
  );
}
