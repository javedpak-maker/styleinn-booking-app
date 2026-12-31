import type { Appointment, Business, Client, Service, Specialist } from '../types';
import { getOffsetDateISO, getTodayISO } from './formatters';

export const DEMO_BUSINESS_ID = '11111111-1111-4111-8111-111111111111';

export function createDemoSeedData(): {
  business: Business;
  specialists: Specialist[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  tenants: Business[];
} {
  const today = getTodayISO();
  const yesterday = getOffsetDateISO(-1);
  const twoDaysAgo = getOffsetDateISO(-2);

  const business: Business = {
    id: DEMO_BUSINESS_ID,
    owner_user_id: 'demo-owner',
    slug: 'demo',
    name: 'Al-Shifa Dental & Skin Clinic',
    business_type: 'clinic',
    phone: '+92 300 1234567',
    address: 'Plot 42-B, Main Boulevard, Gulberg III, Lahore',
    city: 'Lahore',
    owner_name: 'Dr. Ayesha Tariq',
    logo_url: null,
    open_time: '10:00',
    close_time: '21:00',
    slot_interval_mins: 30,
    owner_pin: '1234',
    is_active: true,
    created_at: new Date().toISOString()
  };

  const specialists: Specialist[] = [
    {
      id: 'spec-1',
      business_id: DEMO_BUSINESS_ID,
      name: 'Dr. Ayesha Tariq',
      role_title: 'Dentist (BDS, FCPS)',
      working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      is_active: true
    },
    {
      id: 'spec-2',
      business_id: DEMO_BUSINESS_ID,
      name: 'Dr. Salman Raza',
      role_title: 'Dermatologist (MBBS, MD)',
      working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      is_active: true
    },
    {
      id: 'spec-3',
      business_id: DEMO_BUSINESS_ID,
      name: 'Sana Malik',
      role_title: 'Senior Aesthetician',
      working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      is_active: true
    }
  ];

  const services: Service[] = [
    {
      id: 'srv-1',
      business_id: DEMO_BUSINESS_ID,
      name: 'Dental Consultation',
      duration_mins: 20,
      fee_pkr: 2000,
      is_active: true
    },
    {
      id: 'srv-2',
      business_id: DEMO_BUSINESS_ID,
      name: 'Scaling & Polishing',
      duration_mins: 40,
      fee_pkr: 5000,
      is_active: true
    },
    {
      id: 'srv-3',
      business_id: DEMO_BUSINESS_ID,
      name: 'Root Canal Assessment',
      duration_mins: 30,
      fee_pkr: 3500,
      is_active: true
    },
    {
      id: 'srv-4',
      business_id: DEMO_BUSINESS_ID,
      name: 'Dermatology Consultation',
      duration_mins: 20,
      fee_pkr: 2500,
      is_active: true
    },
    {
      id: 'srv-5',
      business_id: DEMO_BUSINESS_ID,
      name: 'HydraFacial Signature',
      duration_mins: 45,
      fee_pkr: 6500,
      is_active: true
    },
    {
      id: 'srv-6',
      business_id: DEMO_BUSINESS_ID,
      name: 'Laser Skin Rejuvenation',
      duration_mins: 45,
      fee_pkr: 8500,
      is_active: true
    }
  ];

  const clients: Client[] = [
    {
      id: 'cli-1',
      business_id: DEMO_BUSINESS_ID,
      name: 'Hamza Siddiqui',
      phone: '+92 321 4455667',
      notes: 'Sensitive gums — prefers gentle scaling',
      created_at: `${twoDaysAgo}T09:15:00Z`
    },
    {
      id: 'cli-2',
      business_id: DEMO_BUSINESS_ID,
      name: 'Zainab Farooq',
      phone: '+92 301 7788990',
      notes: 'Monthly HydraFacial package',
      created_at: `${twoDaysAgo}T11:30:00Z`
    },
    {
      id: 'cli-3',
      business_id: DEMO_BUSINESS_ID,
      name: 'Bilal Ahmed Khan',
      phone: '+92 333 9988776',
      notes: 'Follow-up for acne treatment',
      created_at: `${yesterday}T14:00:00Z`
    },
    {
      id: 'cli-4',
      business_id: DEMO_BUSINESS_ID,
      name: 'Maham Nadeem',
      phone: '+92 345 1122334',
      notes: 'Booked via Instagram bio link',
      created_at: `${today}T08:40:00Z`
    },
    {
      id: 'cli-5',
      business_id: DEMO_BUSINESS_ID,
      name: 'Usman Ghani',
      phone: '+92 300 5544332',
      notes: 'Lower molar sensitivity',
      created_at: `${today}T09:05:00Z`
    },
    {
      id: 'cli-6',
      business_id: DEMO_BUSINESS_ID,
      name: 'Hira Qureshi',
      phone: '+92 312 6677889',
      notes: 'Bridal skin prep — 2nd session',
      created_at: `${today}T09:20:00Z`
    }
  ];

  const appointments: Appointment[] = [
    {
      id: 'appt-1',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-1',
      specialist_id: 'spec-1',
      service_id: 'srv-2',
      token_number: '#T-01',
      appointment_date: today,
      time_slot: '10:30 AM',
      fee_pkr: 5000,
      paid_amount: 5000,
      payment_method: 'JazzCash',
      status: 'completed',
      source: 'walk_in',
      notes: 'Completed scaling & fluoride polish',
      created_at: `${today}T09:45:00Z`
    },
    {
      id: 'appt-2',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-2',
      specialist_id: 'spec-3',
      service_id: 'srv-5',
      token_number: '#T-02',
      appointment_date: today,
      time_slot: '11:30 AM',
      fee_pkr: 6500,
      paid_amount: 6500,
      payment_method: 'Bank Transfer',
      status: 'completed',
      source: 'online_link',
      notes: 'Paid via Meezan Bank IBFT',
      created_at: `${today}T10:05:00Z`
    },
    {
      id: 'appt-3',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-3',
      specialist_id: 'spec-2',
      service_id: 'srv-4',
      token_number: '#T-03',
      appointment_date: today,
      time_slot: '12:30 PM',
      fee_pkr: 2500,
      paid_amount: 0,
      payment_method: 'Unpaid',
      status: 'checked_in',
      source: 'walk_in',
      notes: 'Waiting in lounge — reports ready',
      created_at: `${today}T11:20:00Z`
    },
    {
      id: 'appt-4',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-4',
      specialist_id: 'spec-3',
      service_id: 'srv-6',
      token_number: '#T-04',
      appointment_date: today,
      time_slot: '02:00 PM',
      fee_pkr: 8500,
      paid_amount: 0,
      payment_method: 'Unpaid',
      status: 'checked_in',
      source: 'online_link',
      notes: 'Instagram self-booking',
      created_at: `${today}T11:45:00Z`
    },
    {
      id: 'appt-5',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-5',
      specialist_id: 'spec-1',
      service_id: 'srv-3',
      token_number: '#T-05',
      appointment_date: today,
      time_slot: '04:30 PM',
      fee_pkr: 3500,
      paid_amount: 0,
      payment_method: 'Unpaid',
      status: 'booked',
      source: 'walk_in',
      notes: 'X-ray requested prior to consultation',
      created_at: `${today}T12:00:00Z`
    },
    {
      id: 'appt-6',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-6',
      specialist_id: 'spec-3',
      service_id: 'srv-5',
      token_number: '#T-06',
      appointment_date: today,
      time_slot: '06:00 PM',
      fee_pkr: 6500,
      paid_amount: 0,
      payment_method: 'Unpaid',
      status: 'booked',
      source: 'online_link',
      notes: 'Confirmed on WhatsApp',
      created_at: `${today}T12:15:00Z`
    },
    // Recent historical records so weekly/monthly reports have realistic numbers
    {
      id: 'appt-hist-1',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-1',
      specialist_id: 'spec-1',
      service_id: 'srv-1',
      token_number: '#T-01',
      appointment_date: yesterday,
      time_slot: '03:00 PM',
      fee_pkr: 2000,
      paid_amount: 2000,
      payment_method: 'Cash',
      status: 'completed',
      source: 'walk_in',
      notes: 'Initial dental checkup',
      created_at: `${yesterday}T14:00:00Z`
    },
    {
      id: 'appt-hist-2',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-2',
      specialist_id: 'spec-2',
      service_id: 'srv-4',
      token_number: '#T-02',
      appointment_date: yesterday,
      time_slot: '05:00 PM',
      fee_pkr: 2500,
      paid_amount: 2500,
      payment_method: 'EasyPaisa',
      status: 'completed',
      source: 'online_link',
      notes: 'Skin consultation',
      created_at: `${yesterday}T16:00:00Z`
    },
    {
      id: 'appt-hist-3',
      business_id: DEMO_BUSINESS_ID,
      client_id: 'cli-3',
      specialist_id: 'spec-1',
      service_id: 'srv-2',
      token_number: '#T-01',
      appointment_date: twoDaysAgo,
      time_slot: '01:00 PM',
      fee_pkr: 5000,
      paid_amount: 0,
      payment_method: 'Unpaid',
      status: 'cancelled',
      source: 'online_link',
      notes: 'Rescheduled by patient',
      created_at: `${twoDaysAgo}T11:00:00Z`
    }
  ];

  const tenants: Business[] = [
    business,
    {
      id: '22222222-2222-4222-8222-222222222222',
      owner_user_id: null,
      slug: 'noor-bridal-studio',
      name: 'Noor Bridal & Hair Studio',
      business_type: 'salon',
      phone: '+92 321 8899001',
      address: 'DHA Phase 6, Bukhari Commercial, Karachi',
      city: 'Karachi',
      owner_name: 'Noor Fatima',
      logo_url: null,
      open_time: '11:00',
      close_time: '22:00',
      slot_interval_mins: 30,
      owner_pin: '1234',
      is_active: true,
      created_at: `${twoDaysAgo}T10:00:00Z`
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      owner_user_id: null,
      slug: 'capital-ortho-care',
      name: 'Capital Ortho & Dental Care',
      business_type: 'clinic',
      phone: '+92 333 5511223',
      address: 'F-7 Markaz, Jinnah Super, Islamabad',
      city: 'Islamabad',
      owner_name: 'Dr. Kamran Iqbal',
      logo_url: null,
      open_time: '09:00',
      close_time: '20:00',
      slot_interval_mins: 20,
      owner_pin: '1234',
      is_active: false,
      created_at: `${twoDaysAgo}T12:00:00Z`
    }
  ];

  return { business, specialists, services, clients, appointments, tenants };
}
