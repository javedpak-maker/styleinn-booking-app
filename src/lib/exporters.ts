import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { Appointment, Business, Client, Service, Specialist } from '../types';
import { buildWhatsAppUrl, downloadTextFile, formatPKR, formatReadableDate } from './formatters';

/**
 * 1. Mobile WhatsApp Card (HD PNG via html2canvas)
 * Renders a crisp 400px-wide vertical card at 2x retina scale.
 */
export async function exportElementAsPng(element: HTMLElement, filename: string): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#FFFFFF',
    useCORS: true,
    logging: false
  });
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * 1b. Share HD PNG Card Directly to WhatsApp (No Download Needed on Mobile!)
 * - On Android / iOS / PWA: uses Web Share API Level 2 (navigator.share with PNG File)
 *   so user taps WhatsApp directly from the native share sheet.
 * - On Desktop: copies the HD PNG image to clipboard & opens the WhatsApp chat so user
 *   simply presses Ctrl+V (falls back to PNG download if clipboard API is unavailable).
 */
export async function shareElementAsPngOnWhatsApp(params: {
  element: HTMLElement;
  filename: string;
  title: string;
  caption: string;
  phone?: string;
}): Promise<{ mode: 'native_share' | 'clipboard_and_wa' | 'downloaded' | 'cancelled' }> {
  const { element, filename, title, caption, phone = '' } = params;
  const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;

  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#FFFFFF',
    useCORS: true,
    logging: false
  });

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('Could not render PNG image.');
  }

  const file = new File([blob], safeName, { type: 'image/png' });

  // 1. Mobile / PWA Native File Share (Android & iOS -> WhatsApp directly!)
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title,
        text: caption
      });
      return { mode: 'native_share' };
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return { mode: 'cancelled' };
      }
      // Fall through to desktop clipboard + WhatsApp
    }
  }

  // 2. Desktop: Copy PNG directly to clipboard & open WhatsApp chat (just press Ctrl+V)
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      window.open(buildWhatsAppUrl(phone, caption), '_blank', 'noopener,noreferrer');
      return { mode: 'clipboard_and_wa' };
    } catch {
      // Fall through to file download + WhatsApp
    }
  }

  // 3. Fallback: Download PNG and open WhatsApp
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.open(buildWhatsAppUrl(phone, caption), '_blank', 'noopener,noreferrer');
  return { mode: 'downloaded' };
}

/**
 * 2. Official A4 PDF Report (jsPDF)
 * Branded header, date range, KPI strip, zebra-striped tables.
 */
export function exportReportAsA4Pdf(params: {
  business: Business;
  dateRangeLabel: string;
  appointments: Appointment[];
  clients: Client[];
  specialists: Specialist[];
  services: Service[];
}) {
  const { business, dateRangeLabel, appointments, clients, specialists, services } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Brand Header Band
  doc.setFillColor(15, 118, 110); // Studio Emerald #0F766E
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(business.name, margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${business.address}  |  ${business.phone}`, margin, 18);
  doc.text(`Official Report  •  ${dateRangeLabel}`, margin, 23.5);

  doc.setFontSize(8);
  doc.text('Powered by StyleInn Booking (styleinn.co.uk)', pageWidth - margin, 23.5, {
    align: 'right'
  });

  y = 36;

  // KPI Calculations
  const totalBookings = appointments.length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;
  const cancelledNoShow = appointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'no_show'
  ).length;
  const totalCollection = appointments.reduce((sum, a) => sum + (Number(a.paid_amount) || 0), 0);

  const kpis = [
    { label: 'TOTAL BOOKINGS', value: String(totalBookings) },
    { label: 'COMPLETED', value: String(completedCount) },
    { label: 'CANCELLED / NO-SHOW', value: String(cancelledNoShow) },
    { label: 'TOTAL COLLECTION', value: formatPKR(totalCollection) }
  ];

  const boxWidth = (pageWidth - margin * 2 - 9) / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxWidth + 3);
    doc.setFillColor(250, 248, 245);
    doc.setDrawColor(231, 228, 221);
    doc.roundedRect(x, y, boxWidth, 18, 2, 2, 'FD');

    doc.setTextColor(107, 114, 128);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(kpi.label, x + 3, y + 6);

    doc.setTextColor(20, 22, 25);
    doc.setFontSize(11);
    doc.text(kpi.value, x + 3, y + 14);
  });

  y += 26;

  // Specialist Breakdown
  doc.setTextColor(20, 22, 25);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Specialist Performance', margin, y);
  y += 5;

  doc.setFillColor(243, 241, 236);
  doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
  doc.setFontSize(8);
  doc.text('Specialist', margin + 2, y + 4.8);
  doc.text('Role', margin + 62, y + 4.8);
  doc.text('Appointments', margin + 122, y + 4.8);
  doc.text('Collection (PKR)', pageWidth - margin - 2, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  specialists.forEach((spec, idx) => {
    const specAppts = appointments.filter((a) => a.specialist_id === spec.id);
    const specRev = specAppts.reduce((s, a) => s + (Number(a.paid_amount) || 0), 0);
    if (idx % 2 === 1) {
      doc.setFillColor(250, 248, 245);
      doc.rect(margin, y, pageWidth - margin * 2, 6.5, 'F');
    }
    doc.setTextColor(20, 22, 25);
    doc.text(spec.name, margin + 2, y + 4.5);
    doc.setTextColor(107, 114, 128);
    doc.text(spec.role_title, margin + 62, y + 4.5);
    doc.setTextColor(20, 22, 25);
    doc.text(String(specAppts.length), margin + 122, y + 4.5);
    doc.text(formatPKR(specRev), pageWidth - margin - 2, y + 4.5, { align: 'right' });
    y += 6.5;
  });

  y += 8;

  // Payment Method Breakdown (Galla / Cash Drawer)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Payment Method Breakdown (Cash Drawer / Galla)', margin, y);
  y += 5;

  const methods = ['Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa'] as const;
  doc.setFillColor(243, 241, 236);
  doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
  doc.setFontSize(8);
  doc.text('Payment Method', margin + 2, y + 4.8);
  doc.text('Transactions', margin + 90, y + 4.8);
  doc.text('Amount (PKR)', pageWidth - margin - 2, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  methods.forEach((method, idx) => {
    const matched = appointments.filter((a) => a.payment_method === method && a.paid_amount > 0);
    const total = matched.reduce((s, a) => s + Number(a.paid_amount || 0), 0);
    if (idx % 2 === 1) {
      doc.setFillColor(250, 248, 245);
      doc.rect(margin, y, pageWidth - margin * 2, 6.5, 'F');
    }
    doc.text(method, margin + 2, y + 4.5);
    doc.text(String(matched.length), margin + 90, y + 4.5);
    doc.text(formatPKR(total), pageWidth - margin - 2, y + 4.5, { align: 'right' });
    y += 6.5;
  });

  y += 8;

  // Detailed Appointments Log
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Appointments Register', margin, y);
  y += 5;

  doc.setFillColor(243, 241, 236);
  doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
  doc.setFontSize(7.5);
  doc.text('Token', margin + 2, y + 4.8);
  doc.text('Date & Slot', margin + 18, y + 4.8);
  doc.text('Client', margin + 56, y + 4.8);
  doc.text('Service', margin + 96, y + 4.8);
  doc.text('Status', margin + 138, y + 4.8);
  doc.text('Paid', pageWidth - margin - 2, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  appointments.forEach((appt, idx) => {
    if (y > 276) {
      doc.addPage();
      y = 18;
    }
    const client = clients.find((c) => c.id === appt.client_id);
    const service = services.find((s) => s.id === appt.service_id);
    if (idx % 2 === 1) {
      doc.setFillColor(250, 248, 245);
      doc.rect(margin, y, pageWidth - margin * 2, 6.2, 'F');
    }
    doc.setTextColor(20, 22, 25);
    doc.text(appt.token_number, margin + 2, y + 4.3);
    doc.text(`${appt.appointment_date} ${appt.time_slot}`, margin + 18, y + 4.3);
    doc.text((client?.name || 'Guest').slice(0, 20), margin + 56, y + 4.3);
    doc.text((service?.name || 'Service').slice(0, 22), margin + 96, y + 4.3);
    doc.text(appt.status.replace('_', ' '), margin + 138, y + 4.3);
    doc.text(formatPKR(appt.paid_amount), pageWidth - margin - 2, y + 4.3, { align: 'right' });
    y += 6.2;
  });

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Generated on ${new Date().toLocaleString('en-PK')}  •  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      291,
      { align: 'center' }
    );
  }

  doc.save(`${business.slug}-report-${Date.now()}.pdf`);
}

/**
 * 3. 80mm Thermal Token Slip Print
 */
export function printThermalSlip(params: {
  business: Business;
  appointment: Appointment;
  client?: Client;
  specialist?: Specialist;
  service?: Service;
}) {
  const { business, appointment, client, specialist, service } = params;
  const win = window.open('', '_blank', 'width=340,height=600');
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Token ${appointment.token_number}</title>
        <style>
          @page { size: 80mm auto; margin: 3mm; }
          body {
            font-family: 'Courier New', monospace;
            width: 72mm;
            margin: 0 auto;
            color: #111;
            font-size: 12px;
            line-height: 1.4;
          }
          .center { text-align: center; }
          .bold { font-weight: 700; }
          .token { font-size: 26px; font-weight: 800; letter-spacing: 1px; margin: 8px 0; }
          .divider { border-top: 1px dashed #333; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin: 3px 0; }
          .small { font-size: 10px; color: #444; }
        </style>
      </head>
      <body>
        <div class="center">
          <div class="bold" style="font-size:15px;">${business.name}</div>
          <div class="small">${business.address}</div>
          <div class="small">${business.phone}</div>
        </div>
        <div class="divider"></div>
        <div class="center">
          <div class="small">APPOINTMENT TOKEN</div>
          <div class="token">${appointment.token_number}</div>
        </div>
        <div class="divider"></div>
        <div class="row"><span>Client:</span><span class="bold">${client?.name || appointment.client_name || 'Guest'}</span></div>
        <div class="row"><span>Phone:</span><span>${client?.phone || appointment.client_phone || '-'}</span></div>
        <div class="row"><span>Specialist:</span><span>${specialist?.name || appointment.specialist_name || '-'}</span></div>
        <div class="row"><span>Service:</span><span>${service?.name || appointment.service_name || '-'}</span></div>
        <div class="row"><span>Date:</span><span>${formatReadableDate(appointment.appointment_date)}</span></div>
        <div class="row"><span>Time:</span><span class="bold">${appointment.time_slot}</span></div>
        <div class="divider"></div>
        <div class="row"><span>Fee:</span><span class="bold">${formatPKR(appointment.fee_pkr)}</span></div>
        <div class="row"><span>Paid:</span><span>${formatPKR(appointment.paid_amount)} (${appointment.payment_method})</span></div>
        <div class="divider"></div>
        <div class="center small">
          Please arrive 10 mins early.<br/>
          Powered by StyleInn Booking
        </div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 400);
          };
        </script>
      </body>
    </html>
  `);
  win.document.close();
}

/**
 * CSV / Excel Export
 */
function escapeCsv(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAppointmentsCSV(params: {
  businessSlug: string;
  appointments: Appointment[];
  clients: Client[];
  specialists: Specialist[];
  services: Service[];
}) {
  const { businessSlug, appointments, clients, specialists, services } = params;
  const headers = [
    'Token',
    'Date',
    'Time Slot',
    'Client Name',
    'Client Phone',
    'Specialist',
    'Service',
    'Fee (PKR)',
    'Paid (PKR)',
    'Payment Method',
    'Status',
    'Source',
    'Notes'
  ];

  const rows = appointments.map((a) => {
    const client = clients.find((c) => c.id === a.client_id);
    const spec = specialists.find((s) => s.id === a.specialist_id);
    const srv = services.find((s) => s.id === a.service_id);
    return [
      a.token_number,
      a.appointment_date,
      a.time_slot,
      client?.name || '',
      client?.phone || '',
      spec?.name || '',
      srv?.name || '',
      a.fee_pkr,
      a.paid_amount,
      a.payment_method,
      a.status,
      a.source,
      a.notes
    ]
      .map(escapeCsv)
      .join(',');
  });

  // Add UTF-8 BOM so Excel opens cleanly
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  downloadTextFile(`${businessSlug}-appointments-${Date.now()}.csv`, csv, 'text/csv;charset=utf-8');
}
