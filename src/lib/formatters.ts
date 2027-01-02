import type { Appointment, Business, BusinessType, Client, Service, Specialist } from '../types';

export function getTerminology(businessType?: BusinessType) {
  const isClinic = businessType !== 'salon';
  return {
    person: isClinic ? 'Patient' : 'Client',
    people: isClinic ? 'Patients' : 'Clients',
    specialist: isClinic ? 'Doctor' : 'Stylist',
    specialists: isClinic ? 'Doctors' : 'Stylists',
    notesLabel: isClinic ? 'Medical / Clinical Notes' : 'Beauty / Service Preferences',
    notesPlaceholder: isClinic
      ? 'Allergies, symptoms, medical history...'
      : 'Hair type, skin sensitivity, bridal preferences...'
  };
}

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-PK')}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateISO(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-PK', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function normalizePakistanPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0092')) return digits.slice(2);
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizePakistanPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildAppointmentWhatsAppMessage(params: {
  business: Business;
  appointment: Appointment;
  client?: Client;
  specialist?: Specialist;
  service?: Service;
}): string {
  const { business, appointment, client, specialist, service } = params;
  const clientName = client?.name || appointment.client_name || 'Valued Guest';
  const specialistName = specialist?.name || appointment.specialist_name || 'Specialist';
  const serviceName = service?.name || appointment.service_name || 'Appointment';

  return [
    `Assalam-o-Alaikum *${clientName}*,`,
    `Your appointment is confirmed at *${business.name}*!`,
    ``,
    `• *Token #:* ${appointment.token_number}`,
    `• *Service:* ${serviceName}`,
    `• *Specialist:* ${specialistName}`,
    `• *Date:* ${formatReadableDate(appointment.appointment_date)}`,
    `• *Time Slot:* ${appointment.time_slot}`,
    `• *Fee:* ${formatPKR(appointment.fee_pkr)}`,
    `• *Location:* ${business.address}`,
    ``,
    `Please arrive 10 minutes before your slot. Thank you!`
  ].join('\n');
}

export function generateTimeSlots(
  openTime: string,
  closeTime: string,
  intervalMins: number
): string[] {
  const [openH, openM] = openTime.split(':').map(Number);
  const [closeH, closeM] = closeTime.split(':').map(Number);
  const startTotal = (openH || 9) * 60 + (openM || 0);
  const endTotal = (closeH || 21) * 60 + (closeM || 0);
  const step = Math.max(10, intervalMins || 20);

  const slots: string[] = [];
  for (let mins = startTotal; mins < endTotal; mins += step) {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    slots.push(`${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`);
  }
  return slots;
}

export function getNextTokenNumber(appointmentsOnDate: Appointment[]): string {
  let maxNum = 0;
  for (const appt of appointmentsOnDate) {
    const match = appt.token_number.match(/(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `#T-${String(maxNum + 1).padStart(2, '0')}`;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
