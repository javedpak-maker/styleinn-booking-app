import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  Lock,
  Printer,
  TrendingUp,
  Users,
  Wallet
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatReadableDate,
  getOffsetDateISO,
  getTerminology,
  getTodayISO
} from '../lib/formatters';
import {
  exportAppointmentsCSV,
  exportElementAsPng,
  exportReportAsA4Pdf,
  shareElementAsPngOnWhatsApp
} from '../lib/exporters';

type RangePreset = 'today' | 'week' | 'month' | 'all' | 'custom';

export const ReportsPage: React.FC = () => {
  const { business, appointments, clients, specialists, services, roleMode } = useApp();
  const [preset, setPreset] = useState<RangePreset>('today');
  const [customStart, setCustomStart] = useState(getOffsetDateISO(-7));
  const [customEnd, setCustomEnd] = useState(getTodayISO());
  const [savingPng, setSavingPng] = useState(false);
  const [sharingPng, setSharingPng] = useState(false);
  const [shareHint, setShareHint] = useState('');

  const mobileCardRef = useRef<HTMLDivElement | null>(null);

  const { startDate, endDate, rangeLabel } = useMemo(() => {
    const today = getTodayISO();
    if (preset === 'today') {
      return { startDate: today, endDate: today, rangeLabel: `Today (${formatReadableDate(today)})` };
    }
    if (preset === 'week') {
      const s = getOffsetDateISO(-6);
      const e = getOffsetDateISO(7);
      return { startDate: s, endDate: e, rangeLabel: `This Week (${s} to ${e})` };
    }
    if (preset === 'month') {
      const s = `${today.slice(0, 7)}-01`;
      const e = `${today.slice(0, 7)}-31`;
      return { startDate: s, endDate: e, rangeLabel: `This Month (${s} to ${e})` };
    }
    if (preset === 'all') {
      return { startDate: '2000-01-01', endDate: '2099-12-31', rangeLabel: 'All Time' };
    }
    return {
      startDate: customStart,
      endDate: customEnd,
      rangeLabel: `${customStart} to ${customEnd}`
    };
  }, [preset, customStart, customEnd]);

  const filtered = useMemo(() => {
    return appointments.filter(
      (a) => a.appointment_date >= startDate && a.appointment_date <= endDate
    );
  }, [appointments, startDate, endDate]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((a) => a.status === 'completed').length;
    const cancelledNoShow = filtered.filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    ).length;
    const cancelRate = total > 0 ? Math.round((cancelledNoShow / total) * 100) : 0;
    const collection = filtered.reduce((sum, a) => sum + (Number(a.paid_amount) || 0), 0);
    const activeNonCancelled = filtered.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'no_show'
    );
    const pendingDues = activeNonCancelled.reduce(
      (sum, a) => sum + Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)),
      0
    );
    const pendingCount = activeNonCancelled.filter(
      (a) => Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)) > 0
    ).length;
    return { total, completed, cancelledNoShow, cancelRate, collection, pendingDues, pendingCount };
  }, [filtered]);

  const specialistBreakdown = useMemo(() => {
    return specialists.map((spec) => {
      const list = filtered.filter((a) => a.specialist_id === spec.id);
      const completed = list.filter((a) => a.status === 'completed').length;
      const revenue = list.reduce((sum, a) => sum + (Number(a.paid_amount) || 0), 0);
      return { spec, total: list.length, completed, revenue };
    });
  }, [filtered, specialists]);

  const paymentBreakdown = useMemo(() => {
    const methods = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'] as const;
    return methods.map((method) => {
      const list = filtered.filter((a) => a.payment_method === method && a.paid_amount > 0);
      const total = list.reduce((sum, a) => sum + (Number(a.paid_amount) || 0), 0);
      return { method, count: list.length, total };
    });
  }, [filtered]);

  const terms = getTerminology(business?.business_type);

  const pendingAppointments = useMemo(() => {
    return filtered
      .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
      .map((a) => {
        const due = Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0));
        return { appt: a, due };
      })
      .filter((item) => item.due > 0);
  }, [filtered]);

  if (roleMode === 'receptionist') {
    return (
      <div className="rounded-2xl border border-[#D97706]/30 bg-white p-8 text-center shadow-card">
        <Lock className="mx-auto h-10 w-10 text-[#D97706]" />
        <h2 className="mt-3 font-heading text-lg font-bold text-[#141619]">
          Reports Locked in Receptionist Mode
        </h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          Switch to <strong>Owner Mode</strong> in the top bar and enter your 4-digit Owner PIN to
          view financial totals and export reports.
        </p>
      </div>
    );
  }

  if (!business) return null;

  const ownerSummaryCaption = [
    `*${business.name} — Daily Summary*`,
    `Period: ${rangeLabel}`,
    ``,
    `• Total Bookings: *${stats.total}*`,
    `• Completed: *${stats.completed}*`,
    `• Cancelled / No-Show: *${stats.cancelledNoShow}* (${stats.cancelRate}%)`,
    `• Total Collection: *${formatPKR(stats.collection)}*`,
    `• Pending Dues: *${formatPKR(stats.pendingDues)}* (${stats.pendingCount} unpaid)`,
    ``,
    `*Cash Drawer:*`,
    ...paymentBreakdown.map((p) => `  - ${p.method}: ${formatPKR(p.total)} (${p.count})`),
    ``,
    `Generated via StyleInn Booking`
  ].join('\n');

  const ownerWhatsAppSummaryUrl = buildWhatsAppUrl(business.phone, ownerSummaryCaption);

  const handleShareSummaryPng = async () => {
    if (!mobileCardRef.current) return;
    setSharingPng(true);
    setShareHint('');
    try {
      const res = await shareElementAsPngOnWhatsApp({
        element: mobileCardRef.current,
        filename: `${business.slug}-summary-${startDate}.png`,
        title: `${business.name} — Summary (${rangeLabel})`,
        caption: ownerSummaryCaption,
        phone: business.phone
      });
      if (res.mode === 'clipboard_and_wa') {
        setShareHint('Summary PNG copied! Press Ctrl+V in WhatsApp to send the card.');
      }
    } finally {
      setSharingPng(false);
    }
  };

  const handleDownloadMobilePng = async () => {
    if (!mobileCardRef.current) return;
    setSavingPng(true);
    try {
      await exportElementAsPng(mobileCardRef.current, `${business.slug}-summary-${startDate}.png`);
    } finally {
      setSavingPng(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#141619]">
            Pro Reports &amp; Cash Drawer
          </h1>
          <p className="text-xs text-[#6B7280]">{rangeLabel}</p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <a
            href={ownerWhatsAppSummaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white transition hover:bg-[#0D635C]"
          >
            <MessageCircle className="h-4 w-4" />
            Send Summary on WhatsApp
          </a>
          <button
            type="button"
            onClick={handleDownloadMobilePng}
            disabled={savingPng}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-white px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <ImageIcon className="h-4 w-4 text-[#0F766E]" />
            {savingPng ? 'Saving...' : 'Mobile PNG Card'}
          </button>
          <button
            type="button"
            onClick={() =>
              exportReportAsA4Pdf({
                business,
                dateRangeLabel: rangeLabel,
                appointments: filtered,
                clients,
                specialists,
                services
              })
            }
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-white px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <FileText className="h-4 w-4 text-[#0F766E]" />
            Official A4 PDF
          </button>
          <button
            type="button"
            onClick={() =>
              exportAppointmentsCSV({
                businessSlug: business.slug,
                appointments: filtered,
                clients,
                specialists,
                services
              })
            }
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-white px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <Download className="h-4 w-4 text-[#0F766E]" />
            Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-white px-3 text-xs font-semibold text-[#6B7280] hover:text-[#141619]"
            title="Print A4 Report"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="no-print flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'all', label: 'All Time' },
            { id: 'custom', label: 'Custom' }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreset(tab.id)}
            className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold transition ${
              preset === tab.id
                ? 'border-[#141619] bg-[#141619] text-white'
                : 'border-[#E7E4DD] bg-white text-[#4B5563] hover:bg-[#FAF8F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {preset === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="font-mono-num min-h-[40px] rounded-xl border border-[#E7E4DD] bg-white px-3 text-xs"
            />
            <span className="text-xs text-[#6B7280]">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="font-mono-num min-h-[40px] rounded-xl border border-[#E7E4DD] bg-white px-3 text-xs"
            />
          </div>
        )}
      </div>

      {/* Report 1: Revenue & Appointments KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E7E4DD] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Total Bookings
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#141619]">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-[#0F766E]/25 bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
            Completed
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#0F766E]">
            {stats.completed}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DC2626]/20 bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626]">
            Cancel / No-Show
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#DC2626]">
            {stats.cancelledNoShow}{' '}
            <span className="text-sm font-semibold">({stats.cancelRate}%)</span>
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E4DD] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Total Collection
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#141619]">
            {formatPKR(stats.collection)}
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-[#D97706]/30 bg-white p-4 shadow-card lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
            Pending Dues
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#D97706]">
            {formatPKR(stats.pendingDues)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">{stats.pendingCount} unpaid</p>
        </div>
      </div>

      {/* Report 2 & 3 Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Specialist Performance */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Users className="h-4 w-4 text-[#0F766E]" />
            {terms.specialist} Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E4DD] text-[#6B7280]">
                  <th className="py-2 font-semibold">Specialist</th>
                  <th className="py-2 font-semibold">Bookings</th>
                  <th className="py-2 font-semibold">Done</th>
                  <th className="py-2 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAF8F5]">
                {specialistBreakdown.map(({ spec, total, completed, revenue }) => (
                  <tr key={spec.id} className="hover:bg-[#FAF8F5]/60">
                    <td className="py-2.5">
                      <p className="font-semibold text-[#141619]">{spec.name}</p>
                      <p className="text-[11px] text-[#6B7280]">{spec.role_title}</p>
                    </td>
                    <td className="font-mono-num py-2.5 font-semibold">{total}</td>
                    <td className="font-mono-num py-2.5 text-[#0F766E]">{completed}</td>
                    <td className="font-mono-num py-2.5 text-right font-bold text-[#141619]">
                      {formatPKR(revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Payment Method Breakdown (Galla / Cash Drawer) */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Wallet className="h-4 w-4 text-[#0F766E]" />
            Payment Method Breakdown (Cash Drawer)
          </h2>
          <div className="space-y-3">
            {paymentBreakdown.map((item) => {
              const pct =
                stats.collection > 0 ? Math.round((item.total / stats.collection) * 100) : 0;
              return (
                <div key={item.method} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#141619]">
                      {item.method}{' '}
                      <span className="font-normal text-[#6B7280]">({item.count} txns)</span>
                    </span>
                    <span className="font-mono-num font-bold text-[#141619]">
                      {formatPKR(item.total)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#FAF8F5]">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Pending Dues Breakdown by Patient / Client */}
      {pendingAppointments.length > 0 && (
        <section className="rounded-2xl border border-[#D97706]/30 bg-white p-5 shadow-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[#141619]">
              Pending Dues — {terms.people} List ({pendingAppointments.length})
            </h2>
            <span className="font-mono-num rounded-full bg-[#D97706]/10 px-3 py-1 text-xs font-bold text-[#B45309]">
              Total Pending: {formatPKR(stats.pendingDues)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E4DD] text-[#6B7280]">
                  <th className="py-2 font-semibold">{terms.person}</th>
                  <th className="py-2 font-semibold">Date &amp; Token</th>
                  <th className="py-2 font-semibold">Service</th>
                  <th className="py-2 text-right font-semibold">Pending</th>
                  <th className="no-print py-2 text-right font-semibold">Remind</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAF8F5]">
                {pendingAppointments.map(({ appt, due }) => {
                  const person = clients.find((c) => c.id === appt.client_id);
                  const srv = services.find((s) => s.id === appt.service_id);
                  const remindUrl = buildWhatsAppUrl(
                    person?.phone || '',
                    `Assalam-o-Alaikum *${person?.name || terms.person}*,\nFriendly reminder from *${business.name}*: your pending balance for ${srv?.name || 'your visit'} (${appt.token_number}) is *${formatPKR(due)}*. Thank you!`
                  );
                  return (
                    <tr key={appt.id} className="hover:bg-[#FAF8F5]/60">
                      <td className="py-2.5">
                        <p className="font-semibold text-[#141619]">
                          {person?.name || terms.person}
                        </p>
                        <p className="font-mono-num text-[11px] text-[#6B7280]">
                          {person?.phone || '-'}
                        </p>
                      </td>
                      <td className="font-mono-num py-2.5 text-[#4B5563]">
                        {appt.appointment_date} • {appt.token_number}
                      </td>
                      <td className="py-2.5 text-[#141619]">{srv?.name || 'Service'}</td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-[#D97706]">
                        {formatPKR(due)}
                      </td>
                      <td className="no-print py-2.5 text-right">
                        <a
                          href={remindUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E7E4DD] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-white"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Crisp 400px Mobile WhatsApp Summary Card Preview (Used for HD PNG Export) */}
      <section className="no-print rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
              <TrendingUp className="h-4 w-4 text-[#0F766E]" />
              WhatsApp Mobile Summary Card (400px HD PNG)
            </h2>
            <p className="text-xs text-[#6B7280]">
              Large-font vertical card built for zero pinch-to-zoom sharing on WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleShareSummaryPng}
              disabled={sharingPng}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white hover:bg-[#0D635C] disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              {sharingPng ? 'Preparing...' : 'Share PNG on WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handleDownloadMobilePng}
              disabled={savingPng}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-xs font-semibold text-[#141619] hover:bg-white"
            >
              <ImageIcon className="h-4 w-4 text-[#0F766E]" />
              {savingPng ? 'Exporting...' : 'Save PNG'}
            </button>
          </div>
        </div>

        {shareHint && (
          <p className="mb-3 rounded-xl bg-[#0F766E]/10 px-3 py-2 text-xs font-semibold text-[#0F766E]">
            {shareHint}
          </p>
        )}

        <div className="flex justify-center">
          <div
            ref={mobileCardRef}
            className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-[#E7E4DD] bg-white shadow-card"
          >
            <div className="bg-[#0F766E] px-5 py-4 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Owner Financial Summary
              </p>
              <h3 className="mt-1 font-heading text-lg font-bold">{business.name}</h3>
              <p className="text-xs text-white/85">{rangeLabel}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-[#E7E4DD] bg-[#FAF8F5] p-4">
              <div className="rounded-xl bg-white p-3">
                <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Collection</p>
                <p className="font-mono-num mt-1 text-lg font-extrabold text-[#0F766E]">
                  {formatPKR(stats.collection)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-[10px] font-semibold uppercase text-[#6B7280]">Completed</p>
                <p className="font-mono-num mt-1 text-lg font-extrabold text-[#141619]">
                  {stats.completed} / {stats.total}
                </p>
              </div>
            </div>

            <div className="space-y-2 px-5 py-4 text-xs">
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                Cash Drawer
              </p>
              {paymentBreakdown.map((p) => (
                <div key={p.method} className="flex justify-between">
                  <span className="text-[#4B5563]">{p.method}</span>
                  <span className="font-mono-num font-bold text-[#141619]">
                    {formatPKR(p.total)}
                  </span>
                </div>
              ))}
              {stats.pendingDues > 0 && (
                <div className="flex justify-between border-t border-[#E7E4DD] pt-2">
                  <span className="font-semibold text-[#B45309]">Pending Dues</span>
                  <span className="font-mono-num font-bold text-[#D97706]">
                    {formatPKR(stats.pendingDues)}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-[#E7E4DD] bg-[#FAF8F5] px-5 py-2.5 text-center text-[10px] text-[#6B7280]">
              StyleInn Booking • styleinn.co.uk
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
