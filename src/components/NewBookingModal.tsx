import React, { useEffect, useMemo, useState } from 'react';
import { X, Calendar, Clock, UserPlus, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Appointment, Client, PaymentMethod } from '../types';
import {
  formatPKR,
  generateTimeSlots,
  getNextTokenNumber,
  getTerminology,
  getTodayISO
} from '../lib/formatters';

interface NewBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefillClient?: Client | null;
  onCreated?: (appt: Appointment) => void;
}

export const NewBookingModal: React.FC<NewBookingModalProps> = ({
  isOpen,
  onClose,
  prefillClient,
  onCreated
}) => {
  const { business, specialists, services, clients, appointments, createAppointment } = useApp();

  const activeSpecs = useMemo(() => specialists.filter((s) => s.is_active), [specialists]);
  const activeSrvs = useMemo(() => services.filter((s) => s.is_active), [services]);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [specialistId, setSpecialistId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState('');
  const [feePkr, setFeePkr] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Unpaid');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setDate(getTodayISO());
    setPaymentMethod('Unpaid');
    setPaidAmount(0);
    setNotes('');
    setTimeSlot('');
    if (prefillClient) {
      setClientName(prefillClient.name);
      setClientPhone(prefillClient.phone);
    } else {
      setClientName('');
      setClientPhone('');
    }
    if (activeSpecs[0]) setSpecialistId(activeSpecs[0].id);
    if (activeSrvs[0]) {
      setServiceId(activeSrvs[0].id);
      setFeePkr(activeSrvs[0].fee_pkr);
    }
  }, [isOpen, prefillClient, activeSpecs, activeSrvs]);

  const nextToken = useMemo(() => {
    const sameDay = appointments.filter((a) => a.appointment_date === date);
    return getNextTokenNumber(sameDay);
  }, [appointments, date]);

  const availableSlots = useMemo(() => {
    if (!business || !specialistId) return [];
    const allSlots = generateTimeSlots(
      business.open_time,
      business.close_time,
      business.slot_interval_mins
    );
    const bookedSet = new Set(
      appointments
        .filter(
          (a) =>
            a.specialist_id === specialistId &&
            a.appointment_date === date &&
            a.status !== 'cancelled' &&
            a.status !== 'no_show'
        )
        .map((a) => a.time_slot)
    );
    return allSlots.filter((s) => !bookedSet.has(s));
  }, [appointments, business, date, specialistId]);

  useEffect(() => {
    if (isOpen && availableSlots.length > 0 && !availableSlots.includes(timeSlot)) {
      setTimeSlot(availableSlots[0]);
    }
  }, [availableSlots, isOpen, timeSlot]);

  if (!isOpen || !business) return null;

  const terms = getTerminology(business.business_type);

  const handleSelectExistingClient = (clientId: string) => {
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setClientName(found.name);
      setClientPhone(found.phone);
    }
  };

  const handleServiceChange = (id: string) => {
    setServiceId(id);
    const srv = services.find((s) => s.id === id);
    if (srv) {
      setFeePkr(srv.fee_pkr);
      if (paymentMethod !== 'Unpaid') {
        setPaidAmount(srv.fee_pkr);
      }
    }
  };

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === 'Unpaid') {
      setPaidAmount(0);
    } else {
      setPaidAmount(feePkr);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientPhone.trim()) {
      setError('Client name and WhatsApp number are required.');
      return;
    }
    if (!specialistId || !serviceId || !timeSlot) {
      setError('Please select a service, specialist, and available time slot.');
      return;
    }

    setError('');
    setSaving(true);
    const res = await createAppointment({
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      specialistId,
      serviceId,
      appointmentDate: date,
      timeSlot,
      feePkr: Number(feePkr) || 0,
      paidAmount: paymentMethod === 'Unpaid' ? 0 : Number(paidAmount) || 0,
      paymentMethod,
      source: 'walk_in',
      notes: notes.trim()
    });
    setSaving(false);

    if (res.error || !res.appointment) {
      setError(res.error || 'Could not create appointment.');
      return;
    }

    onCreated?.(res.appointment);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#141619]/55 p-4 backdrop-blur-xs">
      <div className="my-auto w-full max-w-lg rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-editorial sm:p-6">
        <div className="flex items-start justify-between gap-2 border-b border-[#E7E4DD] pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-num rounded-lg bg-[#0F766E]/10 px-2.5 py-0.5 text-xs font-bold text-[#0F766E]">
                Next Token: {nextToken}
              </span>
            </div>
            <h2 className="mt-1.5 font-heading text-lg font-bold text-[#141619]">
              Fast Walk-In / Phone Booking
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#FAF8F5]"
            aria-label="Close booking modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Quick Existing Client Picker */}
          {clients.length > 0 && !prefillClient && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#6B7280]">
                Quick-Fill Existing {terms.person} (Optional)
              </label>
              <select
                defaultValue=""
                onChange={(e) => handleSelectExistingClient(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-xs text-[#141619] outline-none focus:border-[#0F766E]"
              >
                <option value="">
                  -- New {terms.person} or Select Returning {terms.person} --
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                {terms.person} Name *
              </label>
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Bilal Ahmed"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                WhatsApp Number *
              </label>
              <input
                required
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="0300 1234567"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Service *</label>
              <select
                required
                value={serviceId}
                onChange={(e) => handleServiceChange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              >
                {activeSrvs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {formatPKR(s.fee_pkr)} ({s.duration_mins}m)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                {terms.specialist} *
              </label>
              <select
                required
                value={specialistId}
                onChange={(e) => setSpecialistId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              >
                {activeSpecs.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} ({sp.role_title})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#374151]">
                <Calendar className="h-3.5 w-3.5 text-[#0F766E]" /> Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#374151]">
                <Clock className="h-3.5 w-3.5 text-[#0F766E]" /> Available Slot *
              </label>
              <select
                required
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              >
                {availableSlots.length === 0 ? (
                  <option value="">No slots free</option>
                ) : (
                  availableSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Fee (PKR)</label>
              <input
                type="number"
                min={0}
                value={feePkr}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setFeePkr(val);
                  if (paymentMethod !== 'Unpaid') setPaidAmount(val);
                }}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Payment Status
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              >
                <option value="Unpaid">Unpaid (Collect Later)</option>
                <option value="Cash">Paid — Cash</option>
                <option value="JazzCash">Paid — JazzCash</option>
                <option value="EasyPaisa">Paid — EasyPaisa</option>
                <option value="Bank Transfer">Paid — Bank Transfer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#374151]">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Symptoms, stylist preference, or walk-in note..."
              className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[#DC2626]/5 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E7E4DD] px-4 text-sm font-semibold text-[#6B7280] hover:bg-[#FAF8F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || availableSlots.length === 0}
              className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white transition hover:bg-[#0D635C] disabled:opacity-50"
            >
              {saving ? (
                'Booking...'
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm &amp; Issue {nextToken}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
