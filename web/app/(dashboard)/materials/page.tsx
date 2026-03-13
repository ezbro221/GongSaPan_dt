'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { formatNumber } from '@/lib/utils';
import { useMaterials, useAllMaterials, type MaterialFormState } from '@/hooks/useMaterials';
import { useSuppliers, type SupplierFormState } from '@/hooks/useSuppliers';
import { useSites } from '@/hooks/useSites';
import { SearchableSelect } from '@/components/SearchableSelect';
import type { Supplier } from '@/types';
import ConfirmModal from '@/components/ConfirmModal';

export default function MaterialsPage() {
  // ─── UI 상태 ───────────────────────────────────────────
  const [tab, setTab] = useState<'materials' | 'suppliers' | 'supplier-costs'>('materials');

  /* 자재비 상태 */
  const [showForm, setShowForm] = useState(false);
  const [filterSite, setFilterSite] = useState('');
  const [form, setForm] = useState<MaterialFormState>({
    site_id: '', supplier_id: '', material_name: '', unit: '',
    quantity: '', unit_price: '', entry_date: new Date().toISOString().slice(0, 10), note: '',
  });
  const [nameDropdownOpen, setNameDropdownOpen] = useState(false);
  const nameRef = useRef<HTMLDivElement>(null);

  /* 공급업체별 비용 날짜 범위 */
  const [costFrom, setCostFrom] = useState('');
  const [costTo, setCostTo] = useState('');

  /* 자재 인라인 편집 */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState({ quantity: '', unit_price: '', note: '' });

  /* 공급업체 상태 */
  const [supplierForm, setSupplierForm] = useState<SupplierFormState>({ name: '', contact_name: '', phone: '', business_number: '' });
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [editSupplierForm, setEditSupplierForm] = useState<SupplierFormState>({ name: '', contact_name: '', phone: '', business_number: '' });

  /* 삭제 확인 모달 */
  const [deleteMaterialId, setDeleteMaterialId] = useState<string | null>(null);
  const [deleteSupplierTarget, setDeleteSupplierTarget] = useState<Supplier | null>(null);

  // ─── 데이터 (훅) ──────────────────────────────────────
  const { sites } = useSites();
  const { suppliers, create: createSupplier, update: updateSupplier, remove: deleteSupplier } = useSuppliers();
  const { materials, isLoading, create, update, remove } = useMaterials(filterSite);
  const { allMaterials, materialNames, supplierCostList } = useAllMaterials(costFrom, costTo);

  // 자재명 자동완성 필터
  const filteredNames = form.material_name
    ? materialNames.filter((n) => n.toLowerCase().includes(form.material_name.toLowerCase()) && n !== form.material_name)
    : [];

  // 클릭 외부 감지 → 드롭다운 닫기
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (nameRef.current && !nameRef.current.contains(e.target as Node)) {
        setNameDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // ─── 핸들러 ──────────────────────────────────────────

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(form, {
      onSuccess: () => {
        setShowForm(false);
        setForm({
          site_id: '', supplier_id: '', material_name: '', unit: '',
          quantity: '', unit_price: '', entry_date: new Date().toISOString().slice(0, 10), note: '',
        });
      },
    });
  };

  const openEditRow = (m: { id: string; quantity: string | number; unit_price: string | number; note?: string | null }) => {
    setEditingId(m.id);
    setEditRow({
      quantity: String(m.quantity),
      unit_price: String(m.unit_price),
      note: m.note ?? '',
    });
  };

  const handleSaveRow = (id: string) => {
    update.mutate(
      { id, data: editRow },
      {
        onSuccess: () => {
          setEditingId(null);
          toast.success('자재비 기록이 수정되었습니다.');
        },
      },
    );
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setEditSupplierForm({
      name: s.name,
      contact_name: s.contact_name ?? '',
      phone: s.phone ?? '',
      business_number: s.business_number ?? '',
    });
  };

  const totalSupply = materials.reduce((s, m) => s + Number(m.supply_amount), 0);
  const totalAmount = materials.reduce((s, m) => s + Number(m.total_amount), 0);

  const siteOptions = sites.map((s) => ({ value: s.id, label: s.name }));
  const supplierOptions = suppliers.map((s) => ({ value: s.id, label: s.name }));

  return (
    <div className="p-6">
      <ConfirmModal
        isOpen={!!deleteMaterialId}
        title="자재비 삭제"
        message="자재비 기록을 삭제하시겠습니까?"
        confirmLabel="삭제"
        onConfirm={() => { if (deleteMaterialId) remove.mutate(deleteMaterialId); setDeleteMaterialId(null); }}
        onCancel={() => setDeleteMaterialId(null)}
      />
      <ConfirmModal
        isOpen={!!deleteSupplierTarget}
        title="공급업체 삭제"
        message={`"${deleteSupplierTarget?.name}" 공급업체를 삭제하시겠습니까?`}
        confirmLabel="삭제"
        onConfirm={() => { if (deleteSupplierTarget) deleteSupplier.mutate(deleteSupplierTarget.id); setDeleteSupplierTarget(null); }}
        onCancel={() => setDeleteSupplierTarget(null)}
      />
      <h1 className="text-xl font-bold text-gray-900 mb-6">자재비 관리</h1>

      <div className="flex gap-1 border-b border-gray-200 mb-6">
        {([['materials', '자재비'], ['suppliers', '공급업체'], ['supplier-costs', '공급업체별 비용']] as const).map(([t, label]) => (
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

      {tab === 'materials' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm text-gray-700 whitespace-nowrap">현장 필터:</label>
              <SearchableSelect
                options={siteOptions}
                value={filterSite}
                onChange={setFilterSite}
                placeholder="전체"
                className="w-full sm:w-72"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {materials.length > 0 && (
                <div className="text-sm text-gray-700">
                  공급가 <strong>{formatNumber(totalSupply)}원</strong> / 합계 <strong>{formatNumber(totalAmount)}원</strong>
                </div>
              )}
              <button
                onClick={() => setShowForm(!showForm)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
              >
                + 자재비 등록
              </button>
            </div>
          </div>

          {showForm && (
            <div className="bg-white border border-gray-100 rounded-xl p-5 mb-6">
              <h2 className="font-semibold text-gray-800 mb-4">자재비 등록</h2>
              <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">현장 *</label>
                  <SearchableSelect
                    required
                    options={siteOptions}
                    value={form.site_id}
                    onChange={(v) => setForm({ ...form, site_id: v })}
                    placeholder="현장 선택..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">공급업체</label>
                  <SearchableSelect
                    options={supplierOptions}
                    value={form.supplier_id}
                    onChange={(v) => setForm({ ...form, supplier_id: v })}
                    placeholder="공급업체 선택..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">자재명 *</label>
                  <div ref={nameRef} className="relative">
                    <input
                      required
                      value={form.material_name}
                      onChange={(e) => {
                        setForm({ ...form, material_name: e.target.value });
                        setNameDropdownOpen(true);
                      }}
                      onFocus={() => setNameDropdownOpen(true)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      placeholder="시멘트, 철근 등"
                      autoComplete="off"
                    />
                    {nameDropdownOpen && filteredNames.length > 0 && (
                      <ul className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {filteredNames.map((n) => (
                          <li
                            key={n}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setForm({ ...form, material_name: n });
                              setNameDropdownOpen(false);
                            }}
                            className="px-3 py-2 text-sm hover:bg-gray-100 cursor-pointer"
                          >
                            {n}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">단위</label>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder="포, kg, m3 등"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">수량 *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">단가 *</label>
                  <input
                    required
                    type="number"
                    value={form.unit_price}
                    onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">날짜 *</label>
                  <input
                    required
                    type="date"
                    value={form.entry_date}
                    onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">비고</label>
                  <input
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2 flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={create.isPending}
                    className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {create.isPending ? '저장 중...' : '저장'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {isLoading ? (
            <div className="text-sm text-gray-500 py-8 text-center">로딩 중...</div>
          ) : materials.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
              <p className="text-gray-500 text-sm">자재비 기록이 없습니다.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-sm min-w-[900px]">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">날짜</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">현장</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">자재명</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-800">공급업체</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">수량</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">단가</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">공급가</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">부가세</th>
                    <th className="text-right px-4 py-3 font-semibold text-gray-800">합계</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {materials.map((m) => {
                    const isEditing = editingId === m.id;
                    const previewSupply = isEditing
                      ? Number(editRow.quantity) * Number(editRow.unit_price)
                      : null;
                    const previewTotal = previewSupply !== null ? previewSupply * 1.1 : null;

                    return (
                      <tr key={m.id} className={isEditing ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                        <td className="px-4 py-3 text-gray-700">{m.entry_date.slice(0, 10)}</td>
                        <td className="px-4 py-3 text-gray-700">{m.site?.name || '-'}</td>
                        <td className="px-4 py-3 font-medium">{m.material_name}</td>
                        <td className="px-4 py-3 text-gray-700">{m.supplier?.name || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={editRow.quantity}
                              onChange={(e) => setEditRow({ ...editRow, quantity: e.target.value })}
                              className="w-24 border border-blue-400 rounded px-2 py-0.5 text-sm text-right focus:outline-none"
                              autoFocus
                            />
                          ) : (
                            <span className="text-gray-700">{Number(m.quantity).toFixed(2)} {m.unit}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <input
                              type="number"
                              value={editRow.unit_price}
                              onChange={(e) => setEditRow({ ...editRow, unit_price: e.target.value })}
                              className="w-28 border border-blue-400 rounded px-2 py-0.5 text-sm text-right focus:outline-none"
                            />
                          ) : (
                            <span className="text-gray-700">{formatNumber(Number(m.unit_price))}원</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing && previewSupply !== null
                            ? <span className="text-blue-600 font-medium">{formatNumber(Math.round(previewSupply))}원</span>
                            : <span>{formatNumber(Number(m.supply_amount))}원</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-right text-gray-500">
                          {formatNumber(Number(m.tax_amount))}원
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {isEditing && previewTotal !== null
                            ? <span className="text-blue-600">{formatNumber(Math.round(previewTotal))}원</span>
                            : <span>{formatNumber(Number(m.total_amount))}원</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleSaveRow(m.id)}
                                disabled={update.isPending}
                                className="text-xs font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50"
                              >
                                저장
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="text-xs text-gray-400 hover:text-gray-600"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-3">
                              <button
                                onClick={() => openEditRow(m)}
                                className="text-xs text-gray-500 hover:text-gray-800"
                              >
                                수정
                              </button>
                              <button
                                onClick={() => {
                                  setDeleteMaterialId(m.id);
                                }}
                                className="text-xs text-red-400 hover:text-red-600"
                              >
                                삭제
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 공급업체 목록 */}
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">공급업체 목록</div>
            {suppliers.length === 0 ? (
              <div className="py-6 text-center text-sm text-gray-500">공급업체가 없습니다.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">업체명</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">담당자</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-800">연락처</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      {editingSupplier?.id === s.id ? (
                        <>
                          <td className="px-4 py-2">
                            <input
                              value={editSupplierForm.name}
                              onChange={(e) => setEditSupplierForm({ ...editSupplierForm, name: e.target.value })}
                              className="border border-gray-300 rounded px-2 py-1 text-sm w-full"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              value={editSupplierForm.contact_name}
                              onChange={(e) => setEditSupplierForm({ ...editSupplierForm, contact_name: e.target.value })}
                              className="border border-gray-300 rounded px-2 py-1 text-sm w-full"
                            />
                          </td>
                          <td className="px-4 py-2">
                            <input
                              value={editSupplierForm.phone}
                              onChange={(e) => setEditSupplierForm({ ...editSupplierForm, phone: e.target.value })}
                              className="border border-gray-300 rounded px-2 py-1 text-sm w-full"
                            />
                          </td>
                          <td className="px-4 py-2 text-right whitespace-nowrap">
                            <button
                              onClick={() => updateSupplier.mutate({ id: s.id, data: editSupplierForm }, { onSuccess: () => setEditingSupplier(null) })}
                              disabled={updateSupplier.isPending}
                              className="text-xs font-semibold mr-2"
                              style={{ color: '#E8621A' }}
                            >
                              저장
                            </button>
                            <button
                              onClick={() => setEditingSupplier(null)}
                              className="text-xs text-gray-500"
                            >
                              취소
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-2.5 font-medium">{s.name}</td>
                          <td className="px-4 py-2.5 text-gray-700">{s.contact_name || '-'}</td>
                          <td className="px-4 py-2.5 text-gray-700">{s.phone || '-'}</td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <button
                              onClick={() => openEditSupplier(s)}
                              className="text-xs text-gray-500 hover:text-gray-800 mr-2"
                            >
                              수정
                            </button>
                            <button
                              onClick={() => {
                                setDeleteSupplierTarget(s);
                              }}
                              className="text-xs text-red-400 hover:text-red-600"
                            >
                              삭제
                            </button>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* 공급업체 추가 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5">
            <h2 className="font-semibold text-sm text-gray-800 mb-4">공급업체 추가</h2>
            <form onSubmit={(e) => { e.preventDefault(); createSupplier.mutate(supplierForm, { onSuccess: () => setSupplierForm({ name: '', contact_name: '', phone: '', business_number: '' }) }); }} className="space-y-3">
              {[
                { key: 'name', label: '업체명 *', required: true, placeholder: '(주)자재공급' },
                { key: 'contact_name', label: '담당자', placeholder: '홍길동' },
                { key: 'phone', label: '연락처', placeholder: '02-0000-0000' },
                { key: 'business_number', label: '사업자번호', placeholder: '000-00-00000' },
              ].map(({ key, label, required, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs text-gray-700 mb-1">{label}</label>
                  <input
                    required={required}
                    value={supplierForm[key as keyof typeof supplierForm]}
                    onChange={(e) => setSupplierForm({ ...supplierForm, [key]: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                    placeholder={placeholder}
                  />
                </div>
              ))}
              <button
                type="submit"
                disabled={createSupplier.isPending}
                className="w-full py-2 text-white text-sm rounded-lg font-bold disabled:opacity-50"
                style={{ backgroundColor: '#E8621A' }}
              >
                {createSupplier.isPending ? '추가 중...' : '추가'}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'supplier-costs' && (
        <div>
          {/* 날짜 필터 */}
          <div className="flex items-center gap-3 mb-5">
            <span className="text-sm text-gray-700">기간:</span>
            <input
              type="date"
              value={costFrom}
              onChange={(e) => setCostFrom(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <span className="text-gray-400">~</span>
            <input
              type="date"
              value={costTo}
              onChange={(e) => setCostTo(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
            />
            {(costFrom || costTo) && (
              <button
                onClick={() => { setCostFrom(''); setCostTo(''); }}
                className="text-xs text-gray-500 hover:text-gray-800 underline"
              >
                초기화
              </button>
            )}
          </div>

          {allMaterials.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
              <p className="text-gray-500 text-sm">자재비 기록이 없습니다.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="bg-white rounded-xl border border-gray-100 p-4">
                  <div className="text-xs text-gray-500">총 공급가</div>
                  <div className="mt-1 text-xl font-bold text-gray-900">
                    {formatNumber(allMaterials.reduce((s, m) => s + Number(m.supply_amount), 0))}
                    <span className="text-sm font-normal text-gray-500 ml-1">원</span>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4">
                  <div className="text-xs text-gray-500">총 부가세</div>
                  <div className="mt-1 text-xl font-bold text-gray-900">
                    {formatNumber(allMaterials.reduce((s, m) => s + Number(m.tax_amount), 0))}
                    <span className="text-sm font-normal text-gray-500 ml-1">원</span>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4">
                  <div className="text-xs text-gray-500">총 합계</div>
                  <div className="mt-1 text-xl font-bold text-blue-600">
                    {formatNumber(allMaterials.reduce((s, m) => s + Number(m.total_amount), 0))}
                    <span className="text-sm font-normal text-gray-500 ml-1">원</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
                <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-800">
                  공급업체별 지출 현황
                </div>
                <table className="w-full text-sm min-w-[560px]">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold text-gray-800">공급업체</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">거래 건수</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">공급가 합계</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">부가세 합계</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">총 지출액</th>
                      <th className="text-right px-4 py-3 font-semibold text-gray-800">비율</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(() => {
                      const grandTotal = supplierCostList.reduce((s, c) => s + c.total, 0);
                      return supplierCostList.map((c) => (
                        <tr key={c.name} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium">
                            {c.id ? (
                              <Link
                                href={`/materials/suppliers/${c.id}${costFrom || costTo ? `?from=${costFrom}&to=${costTo}` : ''}`}
                                className="text-blue-600 hover:underline"
                              >
                                {c.name}
                              </Link>
                            ) : (
                              <span className="text-gray-500">{c.name}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-700">{c.count}건</td>
                          <td className="px-4 py-3 text-right text-gray-700">{formatNumber(c.supply)}원</td>
                          <td className="px-4 py-3 text-right text-gray-500">{formatNumber(c.total - c.supply)}원</td>
                          <td className="px-4 py-3 text-right font-bold text-gray-900">{formatNumber(c.total)}원</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-20 bg-gray-100 rounded-full h-1.5">
                                <div
                                  className="h-1.5 rounded-full"
                                  style={{ width: `${grandTotal > 0 ? (c.total / grandTotal) * 100 : 0}%`, backgroundColor: '#E8621A' }}
                                />
                              </div>
                              <span className="text-xs text-gray-500 w-10 text-right">
                                {grandTotal > 0 ? ((c.total / grandTotal) * 100).toFixed(1) : 0}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
