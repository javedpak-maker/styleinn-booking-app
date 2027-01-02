import React, { useRef, useState } from 'react';
import {
  Building2,
  Users,
  Stethoscope,
  Download,
  Upload,
  Lock,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Pencil,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FullBackupSnapshot } from '../types';
import { downloadTextFile, formatPKR, getTerminology } from '../lib/formatters';
import { exportAppointmentsCSV } from '../lib/exporters';

export const SettingsPage: React.FC = () => {
  const {
    business,
    specialists,
    services,
    clients,
    appointments,
    roleMode,
    isDemoMode,
    updateBusinessSettings,
    upsertSpecialist,
    deleteSpecialist,
    upsertService,
    deleteService,
    getFullSnapshot,
    restoreSnapshot,
    resetDemoData
  } = useApp();

  const [bizName, setBizName] = useState(business?.name || '');
  const [bizPhone, setBizPhone] = useState(business?.phone || '');
  const [bizAddress, setBizAddress] = useState(business?.address || '');
  const [openTime, setOpenTime] = useState(business?.open_time || '10:00');
  const [closeTime, setCloseTime] = useState(business?.close_time || '21:00');
  const [slotInterval, setSlotInterval] = useState(business?.slot_interval_mins || 30);
  const [ownerPin, setOwnerPin] = useState(business?.owner_pin || '1234');
  const [savedBiz, setSavedBiz] = useState(false);

  // Add Specialist form
  const [specName, setSpecName] = useState('');
  const [specRole, setSpecRole] = useState('');
  const [editingSpecId, setEditingSpecId] = useState<string | null>(null);
  const [editSpecName, setEditSpecName] = useState('');
  const [editSpecRole, setEditSpecRole] = useState('');

  // Add Service form
  const [srvName, setSrvName] = useState('');
  const [srvDuration, setSrvDuration] = useState(30);
  const [srvFee, setSrvFee] = useState(2000);
  const [editingSrvId, setEditingSrvId] = useState<string | null>(null);
  const [editSrvName, setEditSrvName] = useState('');
  const [editSrvFee, setEditSrvFee] = useState(0);
  const [editSrvDuration, setEditSrvDuration] = useState(30);

  const [copiedLink, setCopiedLink] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (roleMode === 'receptionist') {
    return (
      <div className="rounded-2xl border border-[#D97706]/30 bg-white p-8 text-center shadow-card">
        <Lock className="mx-auto h-10 w-10 text-[#D97706]" />
        <h2 className="mt-3 font-heading text-lg font-bold text-[#141619]">
          Settings &amp; Backup Locked
        </h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          Switch to <strong>Owner Mode</strong> using your 4-digit Owner PIN to edit business
          settings, staff, services, or download backups.
        </p>
      </div>
    );
  }

  if (!business) return null;

  const terms = getTerminology(business.business_type);

  const publicUrl = `${window.location.origin}/book/${business.slug}`;

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBusinessSettings({
      name: bizName.trim(),
      phone: bizPhone.trim(),
      address: bizAddress.trim(),
      open_time: openTime,
      close_time: closeTime,
      slot_interval_mins: Number(slotInterval) || 20,
      owner_pin: ownerPin.replace(/[^\d]/g, '').slice(0, 4) || '1234'
    });
    setSavedBiz(true);
    setTimeout(() => setSavedBiz(false), 2000);
  };

  const handleAddSpecialist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specName.trim()) return;
    await upsertSpecialist({
      business_id: business.id,
      name: specName.trim(),
      role_title: specRole.trim() || 'Specialist',
      working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      is_active: true
    });
    setSpecName('');
    setSpecRole('');
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvName.trim()) return;
    await upsertService({
      business_id: business.id,
      name: srvName.trim(),
      duration_mins: Number(srvDuration) || 30,
      fee_pkr: Number(srvFee) || 0,
      is_active: true
    });
    setSrvName('');
  };

  const handleDownloadJsonBackup = () => {
    const snap = getFullSnapshot();
    if (!snap) return;
    downloadTextFile(
      `${business.slug}-backup-${Date.now()}.json`,
      JSON.stringify(snap, null, 2),
      'application/json'
    );
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupSnapshot;
      if (!parsed.business || !Array.isArray(parsed.appointments)) {
        setRestoreMsg('Invalid backup JSON file.');
        return;
      }
      await restoreSnapshot(parsed);
      setRestoreMsg('Backup restored successfully!');
    } catch {
      setRestoreMsg('Could not parse backup file.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#141619]">
          Studio Settings &amp; Data Backup
        </h1>
        <p className="text-xs text-[#6B7280]">
          Configure clinic/salon hours, specialists, services, Owner PIN, and full offline backups.
        </p>
      </div>

      {/* Shareable Public Link */}
      <div className="rounded-2xl border border-[#0F766E]/25 bg-white p-5 shadow-card">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
          Your Instagram Bio &amp; WhatsApp Self-Booking Link
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="font-mono-num flex-1 truncate rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#141619]">
            {publicUrl}
          </code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(publicUrl);
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 2000);
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white hover:bg-[#0D635C]"
          >
            {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedLink ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      </div>

      {/* Business Profile Form */}
      <form
        onSubmit={handleSaveBusiness}
        className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Building2 className="h-4 w-4 text-[#0F766E]" />
            Business Profile &amp; Owner PIN
          </h2>
          {savedBiz && <span className="text-xs font-semibold text-[#0F766E]">Saved!</span>}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Business Name</label>
            <input
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">WhatsApp Phone</label>
            <input
              value={bizPhone}
              onChange={(e) => setBizPhone(e.target.value)}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              4-Digit Owner PIN
            </label>
            <input
              maxLength={4}
              value={ownerPin}
              onChange={(e) => setOwnerPin(e.target.value.replace(/[^\d]/g, ''))}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Full Address</label>
            <input
              value={bizAddress}
              onChange={(e) => setBizAddress(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Open Time</label>
            <input
              type="time"
              value={openTime}
              onChange={(e) => setOpenTime(e.target.value)}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Close Time</label>
            <input
              type="time"
              value={closeTime}
              onChange={(e) => setCloseTime(e.target.value)}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">
              Slot Interval (mins)
            </label>
            <select
              value={slotInterval}
              onChange={(e) => setSlotInterval(Number(e.target.value))}
              className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm"
            >
              <option value={15}>15 mins</option>
              <option value={20}>20 mins</option>
              <option value={30}>30 mins</option>
              <option value={45}>45 mins</option>
              <option value={60}>60 mins</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="mt-4 min-h-[44px] rounded-xl bg-[#141619] px-5 text-xs font-semibold text-white hover:bg-[#272A30]"
        >
          Save Studio Settings
        </button>
      </form>

      {/* Specialists & Services Management */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Specialists */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Users className="h-4 w-4 text-[#0F766E]" />
            {terms.specialists} ({specialists.length})
          </h2>

          <div className="space-y-2">
            {specialists.map((sp) => {
              const isEditing = editingSpecId === sp.id;
              return (
                <div
                  key={sp.id}
                  className="rounded-xl border border-[#E7E4DD] bg-[#FAF8F5]/60 px-3.5 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={editSpecName}
                        onChange={(e) => setEditSpecName(e.target.value)}
                        placeholder="Specialist name"
                        className="min-h-[40px] flex-1 rounded-lg border border-[#0F766E] bg-white px-2.5 text-xs outline-none"
                      />
                      <input
                        value={editSpecRole}
                        onChange={(e) => setEditSpecRole(e.target.value)}
                        placeholder="Role / Title"
                        className="min-h-[40px] flex-1 rounded-lg border border-[#E7E4DD] bg-white px-2.5 text-xs outline-none focus:border-[#0F766E]"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editSpecName.trim()) return;
                            await upsertSpecialist({
                              ...sp,
                              name: editSpecName.trim(),
                              role_title: editSpecRole.trim() || 'Specialist'
                            });
                            setEditingSpecId(null);
                          }}
                          className="flex min-h-[40px] items-center justify-center rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white"
                          title="Save specialist"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSpecId(null)}
                          className="flex min-h-[40px] items-center justify-center rounded-lg border border-[#E7E4DD] bg-white px-2.5 text-xs text-[#6B7280]"
                          title="Cancel"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#141619]">{sp.name}</p>
                        <p className="text-xs text-[#6B7280]">{sp.role_title}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSpecId(sp.id);
                            setEditSpecName(sp.name);
                            setEditSpecRole(sp.role_title);
                          }}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white hover:text-[#0F766E]"
                          title="Edit Specialist"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSpecialist(sp.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white hover:text-[#DC2626]"
                          title="Delete Specialist"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddSpecialist} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              required
              value={specName}
              onChange={(e) => setSpecName(e.target.value)}
              placeholder="Name (e.g. Dr. Hina)"
              className="min-h-[42px] flex-1 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
            />
            <input
              value={specRole}
              onChange={(e) => setSpecRole(e.target.value)}
              placeholder="Role / Title"
              className="min-h-[42px] flex-1 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
            />
            <button
              type="submit"
              className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>
        </section>

        {/* Services */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Stethoscope className="h-4 w-4 text-[#0F766E]" />
            Services &amp; PKR Fees ({services.length})
          </h2>

          <div className="space-y-2">
            {services.map((srv) => {
              const isEditing = editingSrvId === srv.id;
              return (
                <div
                  key={srv.id}
                  className="rounded-xl border border-[#E7E4DD] bg-[#FAF8F5]/60 px-3.5 py-2.5"
                >
                  {isEditing ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        value={editSrvName}
                        onChange={(e) => setEditSrvName(e.target.value)}
                        placeholder="Service name"
                        className="min-h-[40px] rounded-lg border border-[#0F766E] bg-white px-2.5 text-xs outline-none sm:col-span-5"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editSrvFee}
                        onChange={(e) => setEditSrvFee(Number(e.target.value) || 0)}
                        placeholder="Fee PKR"
                        className="font-mono-num min-h-[40px] rounded-lg border border-[#E7E4DD] bg-white px-2.5 text-xs outline-none focus:border-[#0F766E] sm:col-span-3"
                      />
                      <input
                        type="number"
                        min={5}
                        value={editSrvDuration}
                        onChange={(e) => setEditSrvDuration(Number(e.target.value) || 20)}
                        placeholder="Mins"
                        className="font-mono-num min-h-[40px] rounded-lg border border-[#E7E4DD] bg-white px-2.5 text-xs outline-none focus:border-[#0F766E] sm:col-span-2"
                      />
                      <div className="flex gap-1 sm:col-span-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editSrvName.trim()) return;
                            await upsertService({
                              ...srv,
                              name: editSrvName.trim(),
                              fee_pkr: Number(editSrvFee) || 0,
                              duration_mins: Number(editSrvDuration) || 20
                            });
                            setEditingSrvId(null);
                          }}
                          className="flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-[#0F766E] text-white"
                          title="Save service"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSrvId(null)}
                          className="flex min-h-[40px] items-center justify-center rounded-lg border border-[#E7E4DD] bg-white px-2 text-[#6B7280]"
                          title="Cancel"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#141619]">{srv.name}</p>
                        <p className="font-mono-num text-xs text-[#6B7280]">
                          {formatPKR(srv.fee_pkr)} • {srv.duration_mins} min
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSrvId(srv.id);
                            setEditSrvName(srv.name);
                            setEditSrvFee(srv.fee_pkr);
                            setEditSrvDuration(srv.duration_mins);
                          }}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white hover:text-[#0F766E]"
                          title="Edit Service"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteService(srv.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white hover:text-[#DC2626]"
                          title="Delete Service"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddService} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              required
              value={srvName}
              onChange={(e) => setSrvName(e.target.value)}
              placeholder="Service name"
              className="min-h-[42px] rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs outline-none focus:border-[#0F766E] focus:bg-white sm:col-span-5"
            />
            <input
              type="number"
              min={0}
              value={srvFee}
              onChange={(e) => setSrvFee(Number(e.target.value) || 0)}
              placeholder="Fee PKR"
              className="font-mono-num min-h-[42px] rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs sm:col-span-3"
            />
            <input
              type="number"
              min={5}
              value={srvDuration}
              onChange={(e) => setSrvDuration(Number(e.target.value) || 20)}
              placeholder="Mins"
              className="font-mono-num min-h-[42px] rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="flex min-h-[42px] items-center justify-center rounded-xl bg-[#0F766E] text-xs font-semibold text-white sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>

      {/* 1-Click Full Data Backup & Restore */}
      <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
        <h2 className="font-heading text-base font-bold text-[#141619]">
          1-Click Full Data Backup &amp; Restore (Owner Only)
        </h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          Export all appointments as Excel-compatible CSV or save/restore a complete JSON snapshot
          of your studio.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() =>
              exportAppointmentsCSV({
                businessSlug: business.slug,
                appointments,
                clients,
                specialists,
                services
              })
            }
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white hover:bg-[#0D635C]"
          >
            <Download className="h-4 w-4" />
            Export Full CSV / Excel
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-4 text-xs font-semibold text-[#141619] hover:bg-white"
          >
            <Download className="h-4 w-4 text-[#0F766E]" />
            Download JSON Snapshot
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-4 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <Upload className="h-4 w-4 text-[#0F766E]" />
            Restore JSON Snapshot
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => void handleRestoreJson(e)}
          />

          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Reset Al-Shifa Clinic demo data to default?')) {
                  resetDemoData();
                }
              }}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/5 px-4 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Demo Data
            </button>
          )}
        </div>

        {restoreMsg && (
          <p className="mt-3 text-xs font-semibold text-[#0F766E]">{restoreMsg}</p>
        )}
      </section>
    </div>
  );
};
