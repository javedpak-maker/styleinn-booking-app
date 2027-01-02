import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  MapPin,
  Phone,
  Clock,
  CheckCircle2,
  Calendar,
  User,
  Download,
  MessageCircle,
  Share2,
  ArrowLeft,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Appointment, Business, Service, Specialist } from '../types';
import {
  buildAppointmentWhatsAppMessage,
  buildWhatsAppUrl,
  formatPKR,
  formatReadableDate,
  generateTimeSlots,
  getOffsetDateISO,
  getTodayISO
} from '../lib/formatters';
import { exportElementAsPng, shareElementAsPngOnWhatsApp } from '../lib/exporters';

export const PublicBookingPage: React.FC = () => {
  const { slug = 'demo' } = useParams<{ slug: string }>();
  const { loadPublicBusinessBySlug, createAppointment } = useApp();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [biz, setBiz] = useState<Business | null>(null);
  const [specs, setSpecs] = useState<Specialist[]>([]);
  const [srvs, setSrvs] = useState<Service[]>([]);
  const [bookedSlots, setBookedSlots] = useState<
    Array<{ specialist_id: string; appointment_date: string; time_slot: string }>
  >([]);

  // 4-step selection state
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedSpecialistId, setSelectedSpecialistId] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedSlot, setSelectedSlot] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Confirmation Token Card
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [sharingPng, setSharingPng] = useState(false);
  const [shareHint, setShareHint] = useState('');
  const tokenCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      const res = await loadPublicBusinessBySlug(slug);
      if (!mounted) return;
      if (res.error || !res.business) {
        setError(res.error || 'Booking page not found.');
      } else {
        setBiz(res.business);
        setSpecs(res.specialists);
        setSrvs(res.services);
        setBookedSlots(res.bookedSlots);
      }
      setLoading(false);
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [slug, loadPublicBusinessBySlug]);

  const selectedService = srvs.find((s) => s.id === selectedServiceId);
  const selectedSpecialist = specs.find((s) => s.id === selectedSpecialistId);

  const dateOptions = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = getOffsetDateISO(i);
      return {
        iso,
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : formatReadableDate(iso).split(',')[0],
        shortDate: formatReadableDate(iso).split(',').slice(1).join(',').trim()
      };
    });
  }, []);

  const availableSlots = useMemo(() => {
    if (!biz || !selectedSpecialistId) return [];
    const allSlots = generateTimeSlots(biz.open_time, biz.close_time, biz.slot_interval_mins);
    const taken = new Set(
      bookedSlots
        .filter(
          (b) => b.specialist_id === selectedSpecialistId && b.appointment_date === selectedDate
        )
        .map((b) => b.time_slot)
    );
    return allSlots.filter((slot) => !taken.has(slot));
  }, [biz, bookedSlots, selectedDate, selectedSpecialistId]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!biz || !selectedService || !selectedSpecialist || !selectedSlot) return;
    if (!clientName.trim() || !clientPhone.trim()) {
      setSubmitError('Please enter your name and WhatsApp number.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    const res = await createAppointment({
      businessIdOverride: biz.id,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      specialistId: selectedSpecialist.id,
      serviceId: selectedService.id,
      appointmentDate: selectedDate,
      timeSlot: selectedSlot,
      feePkr: selectedService.fee_pkr,
      paidAmount: 0,
      paymentMethod: 'Unpaid',
      source: 'online_link',
      notes: notes.trim()
    });
    setSubmitting(false);

    if (res.error || !res.appointment) {
      setSubmitError(res.error || 'Could not complete booking. Please try another slot.');
      return;
    }

    setBookedSlots((prev) => [
      ...prev,
      {
        specialist_id: selectedSpecialist.id,
        appointment_date: selectedDate,
        time_slot: selectedSlot
      }
    ]);
    setConfirmedAppt({
      ...res.appointment,
      client_name: clientName.trim(),
      client_phone: clientPhone.trim(),
      specialist_name: selectedSpecialist.name,
      service_name: selectedService.name
    });
  };

  const handleDownloadTokenPng = async () => {
    if (!tokenCardRef.current || !biz || !confirmedAppt) return;
    setDownloadingPng(true);
    try {
      await exportElementAsPng(
        tokenCardRef.current,
        `${biz.slug}-${confirmedAppt.token_number.replace('#', '')}.png`
      );
    } finally {
      setDownloadingPng(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-6">
        <div className="text-center text-sm text-[#6B7280]">Loading booking studio...</div>
      </div>
    );
  }

  if (error || !biz) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] p-6">
        <div className="max-w-sm rounded-2xl border border-[#E7E4DD] bg-white p-6 text-center shadow-editorial">
          <h1 className="font-heading text-lg font-bold text-[#141619]">Booking Unavailable</h1>
          <p className="mt-2 text-sm text-[#6B7280]">{error}</p>
          <Link
            to="/login"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white"
          >
            Back to StyleInn Booking
          </Link>
        </div>
      </div>
    );
  }

  // Confirmed Digital Token Card Screen
  if (confirmedAppt) {
    const waText = buildAppointmentWhatsAppMessage({
      business: biz,
      appointment: confirmedAppt,
      specialist: selectedSpecialist,
      service: selectedService
    });
    const waUrl = buildWhatsAppUrl(biz.phone, waText);

    const handleShareTokenPng = async () => {
      if (!tokenCardRef.current) return;
      setSharingPng(true);
      setShareHint('');
      try {
        const res = await shareElementAsPngOnWhatsApp({
          element: tokenCardRef.current,
          filename: `${biz.slug}-${confirmedAppt.token_number.replace('#', '')}.png`,
          title: `${biz.name} — Token ${confirmedAppt.token_number}`,
          caption: waText,
          phone: biz.phone
        });
        if (res.mode === 'clipboard_and_wa') {
          setShareHint('Token PNG copied! Press Ctrl+V in WhatsApp to paste and send.');
        }
      } finally {
        setSharingPng(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#FAF8F5] px-4 py-8">
        <div className="mx-auto max-w-[420px]">
          <div className="mb-4 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-3 py-1 text-xs font-semibold text-[#0F766E]">
              <CheckCircle2 className="h-4 w-4" /> Appointment Confirmed
            </span>
            <h1 className="mt-2 font-heading text-2xl font-extrabold text-[#141619]">
              Your Digital Token
            </h1>
            <p className="text-xs text-[#6B7280]">
              Save this token card or confirm directly on WhatsApp.
            </p>
          </div>

          {/* 400px Mobile PNG Token Card */}
          <div
            ref={tokenCardRef}
            className="overflow-hidden rounded-2xl border border-[#E7E4DD] bg-white shadow-editorial"
          >
            <div className="bg-[#0F766E] px-5 py-4 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                {biz.business_type === 'clinic' ? 'Clinic Appointment' : 'Salon Appointment'}
              </p>
              <h2 className="mt-1 font-heading text-xl font-bold">{biz.name}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/85">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {biz.address}
              </p>
            </div>

            <div className="border-b border-dashed border-[#E7E4DD] bg-[#FAF8F5] px-5 py-5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6B7280]">
                Token Number
              </p>
              <p className="font-mono-num mt-1 text-4xl font-extrabold text-[#141619]">
                {confirmedAppt.token_number}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-[#E7E4DD] bg-white px-3.5 py-1 text-xs font-semibold text-[#141619]">
                <span>{formatReadableDate(confirmedAppt.appointment_date)}</span>
                <span className="text-[#D6D3CB]">•</span>
                <span className="font-mono-num text-[#0F766E]">{confirmedAppt.time_slot}</span>
              </div>
            </div>

            <div className="space-y-3 px-5 py-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Name</span>
                <span className="font-semibold text-[#141619]">{confirmedAppt.client_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Service</span>
                <span className="font-medium text-[#141619]">{selectedService?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Specialist</span>
                <span className="font-medium text-[#141619]">{selectedSpecialist?.name}</span>
              </div>
              <div className="flex justify-between border-t border-[#E7E4DD] pt-3">
                <span className="text-[#6B7280]">Fee (Pay at Desk)</span>
                <span className="font-mono-num text-base font-bold text-[#141619]">
                  {formatPKR(confirmedAppt.fee_pkr)}
                </span>
              </div>
            </div>

            <div className="border-t border-[#E7E4DD] bg-[#FAF8F5] px-5 py-2.5 text-center text-[11px] text-[#6B7280]">
              Please arrive 10 minutes early • {biz.phone}
            </div>
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={handleShareTokenPng}
              disabled={sharingPng}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0D635C] disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              {sharingPng ? 'Preparing Token PNG...' : 'Share Token PNG on WhatsApp'}
            </button>

            {shareHint && (
              <p className="rounded-xl bg-[#0F766E]/10 px-3 py-2 text-center text-xs font-semibold text-[#0F766E]">
                {shareHint}
              </p>
            )}

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/5"
            >
              <MessageCircle className="h-4 w-4" />
              Confirm Text on WhatsApp
            </a>

            <button
              type="button"
              onClick={handleDownloadTokenPng}
              disabled={downloadingPng}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-4 py-2.5 text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
            >
              <Download className="h-4 w-4 text-[#0F766E]" />
              {downloadingPng ? 'Generating PNG...' : 'Download Token Card (PNG)'}
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmedAppt(null);
                setSelectedSlot('');
              }}
              className="flex min-h-[44px] w-full items-center justify-center text-xs font-semibold text-[#6B7280] hover:text-[#141619]"
            >
              Book Another Appointment
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-12">
      {/* Studio Brand Header */}
      <header className="border-b border-[#E7E4DD] bg-white">
        <div className="mx-auto max-w-2xl px-4 py-5">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-[#0F766E]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
              Online Self-Booking
            </span>
            {slug === 'demo' && (
              <Link
                to="/?demo=true"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Demo Dashboard
              </Link>
            )}
          </div>
          <h1 className="mt-3 font-heading text-2xl font-extrabold text-[#141619]">{biz.name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B7280]">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
              {biz.address}
            </span>
            <span className="flex items-center gap-1 font-mono-num">
              <Phone className="h-3.5 w-3.5 text-[#0F766E]" />
              {biz.phone}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 pt-6">
        {/* Step 1: Pick Service */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-[#141619]">
              1. Choose Service
            </h2>
            {selectedService && (
              <span className="text-xs font-semibold text-[#0F766E]">Selected</span>
            )}
          </div>
          {srvs.length === 0 ? (
            <p className="rounded-xl bg-[#FAF8F5] p-3.5 text-xs text-[#6B7280]">
              No services have been added yet. The business owner can add services in{' '}
              <strong>Dashboard → Settings</strong>.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {srvs.map((srv) => {
                const active = selectedServiceId === srv.id;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setSelectedServiceId(srv.id)}
                    className={`flex min-h-[60px] items-center justify-between rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/5 ring-1 ring-[#0F766E]'
                        : 'border-[#E7E4DD] bg-[#FAF8F5]/50 hover:border-[#0F766E]/50 hover:bg-white'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-sm font-semibold text-[#141619]">{srv.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6B7280]">
                        <Clock className="h-3 w-3" /> {srv.duration_mins} min
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 text-sm font-bold text-[#0F766E]">
                      {formatPKR(srv.fee_pkr)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 2: Pick Specialist */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 font-heading text-base font-bold text-[#141619]">
            2. Choose {biz.business_type === 'clinic' ? 'Doctor / Specialist' : 'Stylist / Specialist'}
          </h2>
          {specs.length === 0 ? (
            <p className="rounded-xl bg-[#FAF8F5] p-3.5 text-xs text-[#6B7280]">
              No specialists have been added yet. The business owner can add doctors/staff in{' '}
              <strong>Dashboard → Settings</strong>.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {specs.map((spec) => {
                const active = selectedSpecialistId === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpecialistId(spec.id);
                      setSelectedSlot('');
                    }}
                    className={`flex min-h-[64px] flex-col justify-center rounded-xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/5 ring-1 ring-[#0F766E]'
                        : 'border-[#E7E4DD] bg-[#FAF8F5]/50 hover:border-[#0F766E]/50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-[#0F766E]" />
                      <span className="text-sm font-semibold text-[#141619]">{spec.name}</span>
                    </div>
                    <span className="mt-1 text-xs text-[#6B7280]">{spec.role_title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 3: Pick Date & Available Time Slot */}
        <section className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[#141619]">
            <Calendar className="h-4 w-4 text-[#0F766E]" />
            3. Select Date &amp; Available Slot
          </h2>

          {/* Date Pills */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {dateOptions.map((d) => {
              const active = selectedDate === d.iso;
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.iso);
                    setSelectedSlot('');
                  }}
                  className={`flex min-h-[54px] min-w-[92px] shrink-0 flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs transition ${
                    active
                      ? 'border-[#0F766E] bg-[#0F766E] font-semibold text-white'
                      : 'border-[#E7E4DD] bg-[#FAF8F5] text-[#141619] hover:border-[#0F766E]/50'
                  }`}
                >
                  <span>{d.label}</span>
                  <span className={`mt-0.5 text-[11px] ${active ? 'text-white/85' : 'text-[#6B7280]'}`}>
                    {d.shortDate}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Available Time Slots */}
          <div className="mt-4">
            {!selectedSpecialistId ? (
              <p className="rounded-xl bg-[#FAF8F5] p-3 text-xs text-[#6B7280]">
                Select a specialist above to view live available time slots.
              </p>
            ) : availableSlots.length === 0 ? (
              <p className="rounded-xl bg-[#D97706]/10 p-3 text-xs font-medium text-[#92400E]">
                All slots are booked for this date. Please choose another date or specialist.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {availableSlots.map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`font-mono-num min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-[#E7E4DD] bg-[#FAF8F5] text-[#141619] hover:border-[#0F766E]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Step 4: Client Details */}
        <form
          onSubmit={handleConfirmBooking}
          className="rounded-2xl border border-[#E7E4DD] bg-white p-5 shadow-card"
        >
          <h2 className="mb-3 font-heading text-base font-bold text-[#141619]">
            4. Your Details
          </h2>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">Full Name *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Ayesha Khan"
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="0300 1234567"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Optional Note
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any allergy, preference, or reference..."
                className="min-h-[44px] w-full rounded-xl border border-[#E7E4DD] bg-[#FAF8F5] px-3.5 text-sm outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>
          </div>

          {submitError && (
            <p className="mt-3 rounded-xl bg-[#DC2626]/5 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={
              submitting || !selectedServiceId || !selectedSpecialistId || !selectedSlot
            }
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0D635C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Confirming Slot...' : 'Book Appointment & Get Token'}
            <ChevronRight className="h-4 w-4" />
          </button>

          <p className="mt-3 text-center text-[11px] text-[#9CA3AF]">
            Powered by StyleInn Booking (styleinn.co.uk)
          </p>
        </form>
      </main>
    </div>
  );
};
