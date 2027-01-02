import React, { useRef, useState } from 'react';
import { Download, MessageCircle, Printer, Share2, X, CheckCircle2, MapPin, Calendar, Clock, User } from 'lucide-react';
import type { Appointment, Business, Client, Service, Specialist } from '../types';
import {
  buildAppointmentWhatsAppMessage,
  buildWhatsAppUrl,
  formatPKR,
  formatReadableDate
} from '../lib/formatters';
import { exportElementAsPng, printThermalSlip, shareElementAsPngOnWhatsApp } from '../lib/exporters';

interface TokenSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  business: Business;
  appointment: Appointment;
  client?: Client;
  specialist?: Specialist;
  service?: Service;
}

export const TokenSlipModal: React.FC<TokenSlipModalProps> = ({
  isOpen,
  onClose,
  business,
  appointment,
  client,
  specialist,
  service
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareHint, setShareHint] = useState('');

  if (!isOpen) return null;

  const clientName = client?.name || appointment.client_name || 'Valued Client';
  const clientPhone = client?.phone || appointment.client_phone || '';
  const specialistName = specialist?.name || appointment.specialist_name || 'Specialist';
  const serviceName = service?.name || appointment.service_name || 'Appointment';

  const whatsappMessage = buildAppointmentWhatsAppMessage({
    business,
    appointment,
    client,
    specialist,
    service
  });
  const whatsappUrl = buildWhatsAppUrl(clientPhone, whatsappMessage);

  const handleSharePngWhatsApp = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    setShareHint('');
    try {
      const res = await shareElementAsPngOnWhatsApp({
        element: cardRef.current,
        filename: `${business.slug}-${appointment.token_number.replace('#', '')}.png`,
        title: `${business.name} — Token ${appointment.token_number}`,
        caption: whatsappMessage,
        phone: clientPhone
      });
      if (res.mode === 'clipboard_and_wa') {
        setShareHint('PNG copied! Press Ctrl+V in WhatsApp to send the card.');
      }
    } finally {
      setSharing(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      await exportElementAsPng(
        cardRef.current,
        `${business.slug}-${appointment.token_number.replace('#', '')}.png`
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#141619]/60 p-4 backdrop-blur-xs">
      <div className="my-auto w-full max-w-[440px] rounded-2xl border border-[#E7E4DD] bg-[#FAF8F5] p-4 shadow-editorial">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-heading text-base font-bold text-[#141619]">
            Digital Token Card &amp; Slip
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#6B7280] hover:bg-white"
            aria-label="Close slip"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Crisp 400px Mobile WhatsApp Card for HD PNG Export */}
        <div className="flex justify-center">
          <div
            ref={cardRef}
            className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-[#E7E4DD] bg-white shadow-card"
          >
            {/* Editorial Emerald Header */}
            <div className="bg-[#0F766E] px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                  {business.business_type === 'clinic' ? 'Clinic Token' : 'Salon Appointment'}
                </span>
                <span className="flex items-center gap-1 text-xs font-medium text-white/90">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
                </span>
              </div>
              <h4 className="mt-2 font-heading text-xl font-bold leading-snug">{business.name}</h4>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/85">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{business.address}</span>
              </p>
            </div>

            {/* Token Highlight */}
            <div className="border-b border-dashed border-[#E7E4DD] bg-[#FAF8F5] px-5 py-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B7280]">
                Appointment Token
              </p>
              <p className="font-mono-num mt-1 text-4xl font-bold tracking-tight text-[#141619]">
                {appointment.token_number}
              </p>
              <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#E7E4DD] bg-white px-3 py-1 text-xs font-medium text-[#141619]">
                <Calendar className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>{formatReadableDate(appointment.appointment_date)}</span>
                <span className="text-[#D6D3CB]">|</span>
                <Clock className="h-3.5 w-3.5 text-[#0F766E]" />
                <span className="font-mono-num font-semibold">{appointment.time_slot}</span>
              </div>
            </div>

            {/* Details */}
            <div className="space-y-3 px-5 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">Client</span>
                <span className="font-semibold text-[#141619]">{clientName}</span>
              </div>
              {clientPhone && (
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">WhatsApp</span>
                  <span className="font-mono-num text-xs font-medium text-[#141619]">
                    {clientPhone}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">Service</span>
                <span className="font-medium text-[#141619]">{serviceName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[#6B7280]">
                  <User className="h-3.5 w-3.5" /> Specialist
                </span>
                <span className="font-medium text-[#141619]">{specialistName}</span>
              </div>

              <div className="border-t border-[#E7E4DD] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Service Fee</span>
                  <span className="font-mono-num text-base font-bold text-[#141619]">
                    {formatPKR(appointment.fee_pkr)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-[#6B7280]">Payment Status</span>
                  <span
                    className={`font-mono-num font-semibold ${
                      appointment.paid_amount > 0 ? 'text-[#0F766E]' : 'text-[#D97706]'
                    }`}
                  >
                    {appointment.paid_amount > 0
                      ? `Paid ${formatPKR(appointment.paid_amount)} (${appointment.payment_method})`
                      : 'Pay at Reception'}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E7E4DD] bg-[#FAF8F5] px-5 py-2.5 text-center text-[11px] text-[#6B7280]">
              Please arrive 10 mins early • {business.phone}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleSharePngWhatsApp}
            disabled={sharing}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D635C] disabled:opacity-60 sm:col-span-2"
          >
            <Share2 className="h-4 w-4" />
            {sharing ? 'Preparing PNG Card...' : 'Share PNG Card on WhatsApp'}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-white px-4 py-2 text-xs font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/5 sm:col-span-2"
          >
            <MessageCircle className="h-4 w-4" />
            Send Text Only on WhatsApp
          </a>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-3 py-2 text-xs font-semibold text-[#141619] transition hover:bg-[#FAF8F5]"
          >
            <Download className="h-4 w-4 text-[#0F766E]" />
            {downloading ? 'Saving PNG...' : 'Save PNG'}
          </button>
          <button
            type="button"
            onClick={() =>
              printThermalSlip({ business, appointment, client, specialist, service })
            }
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E7E4DD] bg-white px-3 py-2 text-xs font-semibold text-[#141619] transition hover:bg-[#FAF8F5]"
          >
            <Printer className="h-4 w-4 text-[#0F766E]" />
            80mm Thermal Slip
          </button>
        </div>

        {shareHint && (
          <p className="mt-2.5 rounded-xl bg-[#0F766E]/10 px-3 py-2 text-center text-xs font-semibold text-[#0F766E]">
            {shareHint}
          </p>
        )}
      </div>
    </div>
  );
};
