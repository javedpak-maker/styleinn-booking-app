import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  UserCheck,
  MessageCircle,
  Trash2,
  Plus,
  XCircle,
  Lock,
  Globe,
  Store,
  Banknote
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Appointment, AppointmentStatus } from '../types';
import { formatPKR, formatReadableDate, getTerminology, getTodayISO } from '../lib/formatters';
import { CollectFeeModal } from '../components/CollectFeeModal';
import { TokenSlipModal } from '../components/TokenSlipModal';

interface TodayQueuePageProps {
  onOpenNewBooking: () => void;
}

const STATUS_BADGE: Record<AppointmentStatus, { label: string; className: string }> = {
  booked: {
    label: 'Booked',
    className: 'bg-[#141619]/5 text-[#141619] border-[#E7E4DD]'
  },
  checked_in: {
    label: 'Checked-In',
    className: 'bg-[#D97706]/10 text-[#B45309] border-[#D97706]/30'
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/30'
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30'
  },
  no_show: {
    label: 'No-Show',
    className: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30'
  }
};

export const TodayQueuePage: React.FC<TodayQueuePageProps> = ({ onOpenNewBooking }) => {
  const {
    business,
    specialists,
    services,
    clients,
    appointments,
    roleMode,
    updateAppointmentStatus,
    deleteAppointment
  } = useApp();

  const [dateScope, setDateScope] = useState<'date' | 'upcoming' | 'all'>('date');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [specialistFilter, setSpecialistFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [collectModalAppt, setCollectModalAppt] = useState<Appointment | null>(null);
  const [slipAppt, setSlipAppt] = useState<Appointment | null>(null);

  const todayISO = getTodayISO();

  const dayAppointments = useMemo(() => {
    const base =
      dateScope === 'all'
        ? appointments
        : dateScope === 'upcoming'
        ? appointments.filter((a) => a.appointment_date >= todayISO)
        : appointments.filter((a) => a.appointment_date === selectedDate);

    return [...base].sort((a, b) => {
      const d = a.appointment_date.localeCompare(b.appointment_date);
      return d !== 0 ? d : a.token_number.localeCompare(b.token_number);
    });
  }, [appointments, dateScope, selectedDate, todayISO]);

  const otherDatesCount = useMemo(() => {
    if (dateScope !== 'date') return 0;
    return appointments.filter((a) => a.appointment_date !== selectedDate).length;
  }, [appointments, dateScope, selectedDate]);

  const filteredAppointments = useMemo(() => {
    return dayAppointments.filter((a) => {
      if (specialistFilter !== 'all' && a.specialist_id !== specialistFilter) return false;
      if (statusFilter === 'pending_payment') {
        const pending = Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0));
        return a.status !== 'cancelled' && a.status !== 'no_show' && pending > 0;
      }
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      return true;
    });
  }, [dayAppointments, specialistFilter, statusFilter]);

  const kpis = useMemo(() => {
    const active = dayAppointments.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'no_show'
    );
    const total = active.length;
    const waiting = dayAppointments.filter((a) => a.status === 'checked_in').length;
    const completed = dayAppointments.filter((a) => a.status === 'completed').length;
    const collection = dayAppointments.reduce((sum, a) => sum + (Number(a.paid_amount) || 0), 0);
    const pendingDues = active.reduce(
      (sum, a) => sum + Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)),
      0
    );
    const pendingCount = active.filter(
      (a) => Math.max(0, (Number(a.fee_pkr) || 0) - (Number(a.paid_amount) || 0)) > 0
    ).length;
    return { total, waiting, completed, collection, pendingDues, pendingCount };
  }, [dayAppointments]);

  if (!business) return null;

  const terms = getTerminology(business.business_type);

  return (
    <div className="space-y-5">
      {/* Page Title & Date Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#141619]">
            Live Queue &amp; Appointments
          </h1>
          <p className="text-xs text-[#6B7280]">
            {formatReadableDate(selectedDate)} • {business.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#E7E4DD] bg-white p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'date', label: 'By Date' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'all', label: `All (${appointments.length})` }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateScope(opt.id)}
                className={`min-h-[38px] rounded-lg px-2.5 transition ${
                  dateScope === opt.id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#6B7280] hover:text-[#141619]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {dateScope === 'date' && (
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F766E]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="font-mono-num min-h-[44px] rounded-xl border border-[#E7E4DD] bg-white pl-9 pr-3 text-xs font-semibold text-[#141619] outline-none focus:border-[#0F766E]"
              />
            </div>
          )}

          <button
            type="button"
            onClick={onOpenNewBooking}
            className="hidden min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white transition hover:bg-[#0D635C] sm:inline-flex"
          >
            <Plus className="h-4 w-4" />
            Walk-In Book
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E4DD] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Today&apos;s Bookings
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#141619]">{kpis.total}</p>
        </div>

        <div className="rounded-2xl border border-[#D97706]/25 bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
            Waiting / Checked-In
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#D97706]">{kpis.waiting}</p>
        </div>

        <div className="rounded-2xl border border-[#0F766E]/25 bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
            Completed
          </p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#0F766E]">
            {kpis.completed}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E4DD] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Collection / Pending
          </p>
          {roleMode === 'owner' ? (
            <>
              <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#141619]">
                {formatPKR(kpis.collection)}
              </p>
              {kpis.pendingDues > 0 && (
                <p className="font-mono-num mt-0.5 text-[11px] font-semibold text-[#D97706]">
                  Pending: {formatPKR(kpis.pendingDues)}
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
              <Lock className="h-3.5 w-3.5" /> Owner PIN Only
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={specialistFilter}
          onChange={(e) => setSpecialistFilter(e.target.value)}
          className="min-h-[42px] rounded-xl border border-[#E7E4DD] bg-white px-3 text-xs font-semibold text-[#141619] outline-none focus:border-[#0F766E]"
        >
          <option value="all">All {terms.specialists}</option>
          {specialists.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'booked', label: 'Booked' },
            { id: 'checked_in', label: 'Checked-In' },
            { id: 'completed', label: 'Completed' },
            {
              id: 'pending_payment',
              label: `Pending Dues${kpis.pendingCount > 0 ? ` (${kpis.pendingCount})` : ''}`
            },
            { id: 'cancelled', label: 'Cancelled' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition ${
                statusFilter === tab.id
                  ? 'border-[#141619] bg-[#141619] text-white'
                  : 'border-[#E7E4DD] bg-white text-[#4B5563] hover:bg-[#FAF8F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Appointment Queue Cards */}
      {filteredAppointments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6D3CB] bg-white p-10 text-center">
          <p className="font-heading text-base font-bold text-[#141619]">
            No appointments match this filter
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {otherDatesCount > 0
              ? `You have ${otherDatesCount} appointment(s) scheduled on other dates.`
              : 'Tap "+ Book" to issue the next token or switch dates.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {otherDatesCount > 0 && (
              <button
                type="button"
                onClick={() => setDateScope('all')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0F766E] bg-white px-5 text-sm font-semibold text-[#0F766E]"
              >
                View All {appointments.length} Appointments
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewBooking}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> New Walk-In Booking
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAppointments.map((appt) => {
            const client = clients.find((c) => c.id === appt.client_id);
            const specialist = specialists.find((s) => s.id === appt.specialist_id);
            const service = services.find((s) => s.id === appt.service_id);
            const badge = STATUS_BADGE[appt.status];

            return (
              <div
                key={appt.id}
                className="rounded-2xl border border-[#E7E4DD] bg-white p-4 shadow-card transition hover:border-[#D6D3CB]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left: Token + Client + Details */}
                  <div className="flex items-start gap-3.5">
                    <div className="flex min-w-[68px] flex-col items-center justify-center rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-2.5 py-2 text-center">
                      <span className="font-mono-num text-base font-extrabold text-[#141619]">
                        {appt.token_number}
                      </span>
                      <span className="font-mono-num mt-0.5 flex items-center gap-0.5 text-[10px] font-semibold text-[#0F766E]">
                        <Clock className="h-2.5 w-2.5" />
                        {appt.time_slot}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#141619]">
                          {client?.name || 'Walk-in Client'}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#6B7280]">
                          {appt.source === 'online_link' ? (
                            <>
                              <Globe className="h-3 w-3 text-[#0F766E]" /> Online
                            </>
                          ) : (
                            <>
                              <Store className="h-3 w-3" /> Walk-In
                            </>
                          )}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-[#4B5563]">
                        <strong className="font-semibold text-[#141619]">
                          {service?.name || 'Service'}
                        </strong>{' '}
                        • {specialist?.name || 'Specialist'}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280]">
                        {dateScope !== 'date' && (
                          <span className="font-mono-num font-semibold text-[#0F766E]">
                            {formatReadableDate(appt.appointment_date)}
                          </span>
                        )}
                        {client?.phone && (
                          <span className="font-mono-num">{client.phone}</span>
                        )}
                        <span className="font-mono-num font-semibold text-[#141619]">
                          {formatPKR(appt.fee_pkr)}
                        </span>
                        {appt.paid_amount > 0 && (
                          <span className="font-mono-num font-semibold text-[#0F766E]">
                            Paid {formatPKR(appt.paid_amount)} ({appt.payment_method})
                          </span>
                        )}
                        {appt.status !== 'cancelled' &&
                          appt.status !== 'no_show' &&
                          Math.max(0, (Number(appt.fee_pkr) || 0) - (Number(appt.paid_amount) || 0)) >
                            0 && (
                            <span className="font-mono-num rounded-full bg-[#D97706]/10 px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                              Pending:{' '}
                              {formatPKR(
                                Math.max(
                                  0,
                                  (Number(appt.fee_pkr) || 0) - (Number(appt.paid_amount) || 0)
                                )
                              )}
                            </span>
                          )}
                      </div>

                      {appt.notes && (
                        <p className="mt-1 text-[11px] italic text-[#6B7280]">{appt.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Right: 1-Tap Progression Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {appt.status === 'booked' && (
                      <button
                        type="button"
                        onClick={() => void updateAppointmentStatus(appt.id, 'checked_in')}
                        className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 text-xs font-semibold text-white transition hover:bg-[#B45309]"
                      >
                        <UserCheck className="h-4 w-4" />
                        Check In
                      </button>
                    )}

                    {(appt.status === 'booked' || appt.status === 'checked_in') && (
                      <button
                        type="button"
                        onClick={() => setCollectModalAppt(appt)}
                        className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white transition hover:bg-[#0D635C]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Complete &amp; Collect
                      </button>
                    )}

                    {appt.status === 'completed' &&
                      Math.max(0, (Number(appt.fee_pkr) || 0) - (Number(appt.paid_amount) || 0)) >
                        0 && (
                        <button
                          type="button"
                          onClick={() => setCollectModalAppt(appt)}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 text-xs font-semibold text-white transition hover:bg-[#B45309]"
                        >
                          <Banknote className="h-4 w-4" />
                          Collect Balance
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => setSlipAppt(appt)}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#141619] transition hover:bg-white"
                    >
                      <MessageCircle className="h-4 w-4 text-[#0F766E]" />
                      WhatsApp Slip
                    </button>

                    {(appt.status === 'booked' || appt.status === 'checked_in') && (
                      <button
                        type="button"
                        onClick={() => void updateAppointmentStatus(appt.id, 'cancelled')}
                        className="flex min-h-[42px] items-center justify-center rounded-xl border border-[#E7E4DD] px-2.5 text-[#6B7280] hover:border-[#DC2626]/30 hover:text-[#DC2626]"
                        title="Mark Cancelled"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}

                    {roleMode === 'owner' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete token ${appt.token_number}?`)) {
                            void deleteAppointment(appt.id);
                          }
                        }}
                        className="flex min-h-[42px] items-center justify-center rounded-xl border border-[#E7E4DD] px-2.5 text-[#6B7280] hover:border-[#DC2626]/30 hover:text-[#DC2626]"
                        title="Delete Appointment (Owner Only)"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <CollectFeeModal
        appointment={collectModalAppt}
        clientName={
          clients.find((c) => c.id === collectModalAppt?.client_id)?.name || 'Client'
        }
        onClose={() => setCollectModalAppt(null)}
        onConfirm={async (paidAmount, method) => {
          if (!collectModalAppt) return;
          await updateAppointmentStatus(collectModalAppt.id, 'completed', {
            paidAmount,
            paymentMethod: method
          });
        }}
      />

      {slipAppt && (
        <TokenSlipModal
          isOpen={Boolean(slipAppt)}
          onClose={() => setSlipAppt(null)}
          business={business}
          appointment={slipAppt}
          client={clients.find((c) => c.id === slipAppt.client_id)}
          specialist={specialists.find((s) => s.id === slipAppt.specialist_id)}
          service={services.find((s) => s.id === slipAppt.service_id)}
        />
      )}
    </div>
  );
};
