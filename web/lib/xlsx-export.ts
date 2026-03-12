import XLSXStyle from 'xlsx-js-style';

// ─── 테마 색상 ────────────────────────────────────────────
const C_ORANGE  = 'E8621A';
const C_WHITE   = 'FFFFFF';
const C_GRAY50  = 'F9FAFB';
const C_GRAY    = '6B7280';
const C_BODY    = '111827';
const C_AMBER   = 'FEF3C7';
const C_AMBER_T = '92400E';
const FONT      = '맑은 고딕';

// ─── 셀 스타일 정의 ──────────────────────────────────────
const S = {
  title: {
    fill: { patternType: 'solid', fgColor: { rgb: C_ORANGE } },
    font: { bold: true, color: { rgb: C_WHITE }, sz: 14, name: FONT },
    alignment: { horizontal: 'center', vertical: 'center' },
  },
  info: {
    fill: { patternType: 'solid', fgColor: { rgb: 'F3F4F6' } },
    font: { sz: 9, color: { rgb: C_GRAY }, name: FONT },
    alignment: { horizontal: 'left', vertical: 'center' },
  },
  header: {
    fill: { patternType: 'solid', fgColor: { rgb: C_ORANGE } },
    font: { bold: true, color: { rgb: C_WHITE }, sz: 10, name: FONT },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: C_ORANGE } } },
  },
  odd: {
    font: { name: FONT, sz: 10, color: { rgb: C_BODY } },
    alignment: { horizontal: 'left', vertical: 'center' },
  },
  even: {
    fill: { patternType: 'solid', fgColor: { rgb: C_GRAY50 } },
    font: { name: FONT, sz: 10, color: { rgb: C_BODY } },
    alignment: { horizontal: 'left', vertical: 'center' },
  },
  total: {
    fill: { patternType: 'solid', fgColor: { rgb: C_AMBER } },
    font: { bold: true, color: { rgb: C_AMBER_T }, sz: 10, name: FONT },
    alignment: { horizontal: 'center', vertical: 'center' },
  },
  totalRight: {
    fill: { patternType: 'solid', fgColor: { rgb: C_AMBER } },
    font: { bold: true, color: { rgb: C_AMBER_T }, sz: 10, name: FONT },
    alignment: { horizontal: 'right', vertical: 'center' },
  },
};

// ─── 헬퍼 ────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function styleCell(ws: any, r: number, c: number, style: object, numFmt?: string) {
  const key = XLSXStyle.utils.encode_cell({ r, c });
  if (!ws[key]) ws[key] = { v: '', t: 's' };
  ws[key].s = style;
  if (numFmt) ws[key].z = numFmt;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function styleRow(ws: any, row: number, cols: number, style: object) {
  for (let c = 0; c < cols; c++) styleCell(ws, row, c, style);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function saveXLSX(wb: any, filename: string) {
  const buf = XLSXStyle.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── 출근 기록 XLSX ──────────────────────────────────────
export interface AttendanceExportRow {
  date: string;
  worker: string;
  trade_type: string;
  site: string;
  code: string;
  weight: number;
}

export function downloadAttendanceXLSX(
  filename: string,
  queryDate: string,
  rows: AttendanceExportRow[],
) {
  const COLS = 6;
  const total = rows.reduce((s, r) => s + r.weight, 0);

  const aoa: unknown[][] = [
    ['출근 기록', '', '', '', '', ''],
    [`조회일: ${queryDate}`, '', '', '', '', ''],
    ['', '', '', '', '', ''],
    ['날짜', '작업자', '직종', '현장', '출근코드', '공수(일)'],
    ...rows.map((r) => [r.date, r.worker, r.trade_type, r.site, r.code, r.weight]),
    ['', '', '', '', '합 계', total],
  ];

  const ws = XLSXStyle.utils.aoa_to_sheet(aoa);

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: COLS - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: COLS - 1 } },
  ];
  ws['!rows'] = [{ hpt: 34 }, { hpt: 16 }, { hpt: 6 }, { hpt: 22 }];
  ws['!cols'] = [
    { wch: 13 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 10 },
  ];

  styleRow(ws, 0, COLS, S.title);
  styleRow(ws, 1, COLS, S.info);
  styleRow(ws, 3, COLS, S.header);

  rows.forEach((_, i) => {
    const r = 4 + i;
    const base = i % 2 === 0 ? S.odd : S.even;
    for (let c = 0; c < COLS - 1; c++) styleCell(ws, r, c, base);
    styleCell(ws, r, 5, { ...base, alignment: { horizontal: 'right', vertical: 'center' } }, '0.00');
  });

  const lastRow = aoa.length - 1;
  for (let c = 0; c < COLS; c++) {
    styleCell(ws, lastRow, c, c === 5 ? S.totalRight : S.total, c === 5 ? '0.00' : undefined);
  }

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, '출근기록');
  saveXLSX(wb, filename);
}

// ─── 급여 내역 XLSX ──────────────────────────────────────
export interface PayrollExportRow {
  name: string;
  trade_type: string;
  period: string;
  weight_sum: number;
  daily_wage: number;
  supply_amount: number;
  tax_amount: number;
  net_payment: number;
  bank_name: string;
  bank_account: string;
}

export function downloadPayrollXLSX(
  filename: string,
  periodLabel: string,
  rows: PayrollExportRow[],
) {
  const COLS = 10;
  const totals = rows.reduce(
    (acc, r) => ({
      weight: acc.weight + r.weight_sum,
      supply: acc.supply + r.supply_amount,
      tax:    acc.tax    + r.tax_amount,
      net:    acc.net    + r.net_payment,
    }),
    { weight: 0, supply: 0, tax: 0, net: 0 },
  );

  const blankRow = Array(COLS).fill('');
  const aoa: unknown[][] = [
    ['급여 내역', ...Array(COLS - 1).fill('')],
    [`지급 기간: ${periodLabel}`, ...Array(COLS - 1).fill('')],
    blankRow,
    ['작업자', '직종', '지급기간', '총공수(일)', '일급(원)', '총지급액(원)', '공제(원)', '실지급액(원)', '은행', '계좌번호'],
    ...rows.map((r) => [
      r.name, r.trade_type, r.period,
      r.weight_sum, r.daily_wage, r.supply_amount, r.tax_amount, r.net_payment,
      r.bank_name, r.bank_account,
    ]),
    blankRow,
    ['합 계', '', `${rows.length}명`, totals.weight, '', totals.supply, totals.tax, totals.net, '', ''],
  ];

  const ws = XLSXStyle.utils.aoa_to_sheet(aoa);

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: COLS - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: COLS - 1 } },
  ];
  ws['!rows'] = [{ hpt: 34 }, { hpt: 16 }, { hpt: 6 }, { hpt: 22 }];
  ws['!cols'] = [
    { wch: 12 }, { wch: 10 }, { wch: 26 }, { wch: 11 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 10 }, { wch: 18 },
  ];

  // 숫자 포맷 매핑 (열 인덱스 기준)
  const NUM_FMT: Record<number, string> = {
    3: '0.00',     // 총공수
    4: '#,##0',    // 일급
    5: '#,##0',    // 총지급액
    6: '#,##0',    // 공제
    7: '#,##0',    // 실지급액
  };

  styleRow(ws, 0, COLS, S.title);
  styleRow(ws, 1, COLS, S.info);
  styleRow(ws, 3, COLS, S.header);

  rows.forEach((_, i) => {
    const r = 4 + i;
    const base = i % 2 === 0 ? S.odd : S.even;
    for (let c = 0; c < COLS; c++) {
      const isNum = c in NUM_FMT;
      styleCell(
        ws, r, c,
        { ...base, alignment: { horizontal: isNum ? 'right' : 'left', vertical: 'center' } },
        NUM_FMT[c],
      );
    }
  });

  const totalRow = aoa.length - 1;
  for (let c = 0; c < COLS; c++) {
    const isNum = c in NUM_FMT;
    styleCell(ws, totalRow, c, isNum ? S.totalRight : S.total, NUM_FMT[c]);
  }

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, '급여내역');
  saveXLSX(wb, filename);
}

// ─── 작업자별 출근 기록 XLSX ──────────────────────────────
export interface WorkerAttendanceExportRow {
  date: string;
  site: string;
  code: string;
  weight: number;
  note: string;
}

export function downloadWorkerAttendanceXLSX(
  filename: string,
  workerName: string,
  dateRange: string,
  rows: WorkerAttendanceExportRow[],
) {
  const COLS = 4;
  const total = rows.reduce((s, r) => s + r.weight, 0);

  const aoa: unknown[][] = [
    [workerName + ' 출근 기록', '', '', ''],
    [dateRange, '', '', ''],
    ['', '', '', ''],
    ['날짜', '현장', '출근코드', '공수(일)'],
    ...rows.map((r) => [r.date, r.site, r.code, r.weight]),
    ['', '', '합 계', total],
  ];

  const ws = XLSXStyle.utils.aoa_to_sheet(aoa);

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: COLS - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: COLS - 1 } },
  ];
  ws['!rows'] = [{ hpt: 34 }, { hpt: 16 }, { hpt: 6 }, { hpt: 22 }];
  ws['!cols'] = [{ wch: 13 }, { wch: 20 }, { wch: 10 }, { wch: 10 }];

  styleRow(ws, 0, COLS, S.title);
  styleRow(ws, 1, COLS, S.info);
  styleRow(ws, 3, COLS, S.header);

  rows.forEach((_, i) => {
    const r = 4 + i;
    const base = i % 2 === 0 ? S.odd : S.even;
    for (let c = 0; c < COLS - 1; c++) styleCell(ws, r, c, base);
    styleCell(ws, r, 3, { ...base, alignment: { horizontal: 'right', vertical: 'center' } }, '0.00');
  });

  const lastRow = aoa.length - 1;
  for (let c = 0; c < COLS; c++) {
    styleCell(ws, lastRow, c, c === 3 ? S.totalRight : S.total, c === 3 ? '0.00' : undefined);
  }

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, '출근기록');
  saveXLSX(wb, filename);
}
