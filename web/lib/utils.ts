export function formatNumber(n: string | number): string {
  return Number(n).toLocaleString('ko-KR');
}

export function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
}

export const SITE_STATUS_LABEL: Record<string, string> = {
  PLANNING:  '준비중',
  ACTIVE:    '진행중',
  PAUSED:    '일시중지',
  COMPLETED: '완료',
};

export const SITE_STATUS_COLOR: Record<string, string> = {
  PLANNING:  'bg-gray-100 text-gray-600',
  ACTIVE:    'bg-green-100 text-green-700',
  PAUSED:    'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-blue-100 text-blue-700',
};

export const PAYROLL_STATUS_LABEL: Record<string, string> = {
  DRAFT:      '초안',
  CALCULATED: '계산완료',
  CONFIRMED:  '확정',
  PAID:       '지급완료',
};

export const PAYROLL_STATUS_COLOR: Record<string, string> = {
  DRAFT:      'bg-gray-100 text-gray-600',
  CALCULATED: 'bg-yellow-100 text-yellow-700',
  CONFIRMED:  'bg-blue-100 text-blue-700',
  PAID:       'bg-green-100 text-green-700',
};

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
