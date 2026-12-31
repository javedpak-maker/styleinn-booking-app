export type BusinessType = 'clinic' | 'salon';

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'JazzCash' | 'EasyPaisa' | 'Unpaid';

export type AppointmentStatus = 'booked' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';

export type BookingSource = 'walk_in' | 'online_link';

export type StaffRoleMode = 'owner' | 'receptionist';

export interface Business {
  id: string;
  owner_user_id: string | null;
  slug: string;
  name: string;
  business_type: BusinessType;
  phone: string;
  address: string;
  city?: string;
  owner_name?: string;
  logo_url: string | null;
  open_time: string; // "09:00"
  close_time: string; // "21:00"
  slot_interval_mins: number;
  owner_pin: string;
  is_active: boolean;
  created_at: string;
}

export interface Specialist {
  id: string;
  business_id: string;
  name: string;
  role_title: string;
  working_days: string[]; // ['Mon', 'Tue', ...]
  is_active: boolean;
}

export interface Service {
  id: string;
  business_id: string;
  name: string;
  duration_mins: number;
  fee_pkr: number;
  is_active: boolean;
}

export interface Client {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  notes: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  business_id: string;
  client_id: string;
  specialist_id: string;
  service_id: string;
  token_number: string; // "#T-01"
  appointment_date: string; // "YYYY-MM-DD"
  time_slot: string; // "04:30 PM"
  fee_pkr: number;
  paid_amount: number;
  payment_method: PaymentMethod;
  status: AppointmentStatus;
  source: BookingSource;
  notes: string;
  created_at: string;
  // Denormalized helpers for offline/public convenience
  client_name?: string;
  client_phone?: string;
  specialist_name?: string;
  service_name?: string;
}

export interface SyncQueueItem {
  id?: number;
  table:
    | 'booking_businesses'
    | 'booking_staff_specialists'
    | 'booking_services'
    | 'booking_clients'
    | 'booking_appointments';
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  created_at: string;
}

export interface FullBackupSnapshot {
  version: string;
  exported_at: string;
  business: Business;
  specialists: Specialist[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
}
