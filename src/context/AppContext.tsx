import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type {
  Appointment,
  AppointmentStatus,
  Business,
  Client,
  FullBackupSnapshot,
  PaymentMethod,
  Service,
  Specialist,
  StaffRoleMode
} from '../types';
import { createDemoSeedData } from '../lib/demoData';
import { supabase, isSupabaseConfigured, SUPER_ADMIN_EMAIL } from '../lib/supabase';
import { cacheBusinessData, enqueueSync, offlineDb } from '../lib/offlineDb';
import { useOfflineSync, type SyncStatus } from '../lib/useOfflineSync';
import { generateId, getNextTokenNumber } from '../lib/formatters';

const DEMO_STORAGE_KEY = 'styleinn_booking_demo_v1';
const DEMO_MODE_FLAG = 'styleinn_is_demo_mode';

interface DemoStoreShape {
  business: Business;
  specialists: Specialist[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  tenants: Business[];
}

interface AuthUser {
  id: string;
  email: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  // Auth & Mode
  loading: boolean;
  isDemoMode: boolean;
  user: AuthUser | null;
  isSuperAdmin: boolean;
  isSuspended: boolean;
  roleMode: StaffRoleMode;
  setRoleMode: (mode: StaffRoleMode) => void;
  verifyOwnerPin: (pin: string) => boolean;

  // Actions: Auth
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signInWithMagicLink: (email: string) => Promise<{ error?: string }>;
  signInWithPassword: (email: string, password: string) => Promise<{ error?: string }>;
  sendPasswordResetEmail: (email: string) => Promise<{ error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;

  // Data
  business: Business | null;
  specialists: Specialist[];
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  tenants: Business[];

  // Offline Sync & PWA
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  canInstallPwa: boolean;
  triggerInstallPwa: () => Promise<void>;

  // CRUD Operations
  createAppointment: (input: {
    clientName: string;
    clientPhone: string;
    clientNotes?: string;
    specialistId: string;
    serviceId: string;
    appointmentDate: string;
    timeSlot: string;
    feePkr: number;
    paidAmount?: number;
    paymentMethod?: PaymentMethod;
    source?: 'walk_in' | 'online_link';
    notes?: string;
    businessIdOverride?: string;
  }) => Promise<{ appointment?: Appointment; error?: string }>;
  updateAppointmentStatus: (
    id: string,
    status: AppointmentStatus,
    paymentUpdate?: { paidAmount: number; paymentMethod: PaymentMethod }
  ) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;
  upsertClient: (client: Omit<Client, 'id' | 'created_at'> & { id?: string }) => Promise<Client>;
  upsertSpecialist: (spec: Omit<Specialist, 'id'> & { id?: string }) => Promise<void>;
  deleteSpecialist: (id: string) => Promise<void>;
  upsertService: (srv: Omit<Service, 'id'> & { id?: string }) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  updateBusinessSettings: (patch: Partial<Business>) => Promise<void>;

  // Backup & Restore
  getFullSnapshot: () => FullBackupSnapshot | null;
  restoreSnapshot: (snapshot: FullBackupSnapshot) => Promise<void>;
  resetDemoData: () => void;

  // Super Admin
  createTenantBusiness: (input: {
    name: string;
    slug: string;
    business_type: 'clinic' | 'salon';
    owner_name: string;
    phone: string;
    city: string;
    address: string;
    is_active: boolean;
  }) => Promise<{ error?: string }>;
  toggleTenantActive: (tenantId: string, isActive: boolean) => Promise<void>;
  refreshTenants: () => Promise<void>;

  // Public Booking helpers
  loadPublicBusinessBySlug: (slug: string) => Promise<{
    business: Business | null;
    specialists: Specialist[];
    services: Service[];
    bookedSlots: Array<{ specialist_id: string; appointment_date: string; time_slot: string }>;
    error?: string;
  }>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function loadDemoFromStorage(): DemoStoreShape {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreShape;
      if (parsed?.business && Array.isArray(parsed.appointments)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse error and re-seed
  }
  const seed = createDemoSeedData();
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore quota errors
  }
  return seed;
}

function saveDemoToStorage(data: DemoStoreShape) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === 'true') return true;
    return localStorage.getItem(DEMO_MODE_FLAG) === 'true';
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [roleMode, setRoleModeState] = useState<StaffRoleMode>('owner');

  const [business, setBusiness] = useState<Business | null>(null);
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tenants, setTenants] = useState<Business[]>([]);

  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const { status: syncStatus, pendingCount: pendingSyncCount, refreshPendingCount } =
    useOfflineSync(isDemoMode);

  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const triggerInstallPwa = useCallback(async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  }, [installPromptEvent]);

  // Persist demo state whenever it changes in demo mode
  const syncDemoPersistence = useCallback(
    (next: Partial<DemoStoreShape>) => {
      if (!isDemoMode) return;
      const current = loadDemoFromStorage();
      const merged: DemoStoreShape = {
        business: next.business ?? current.business,
        specialists: next.specialists ?? current.specialists,
        services: next.services ?? current.services,
        clients: next.clients ?? current.clients,
        appointments: next.appointments ?? current.appointments,
        tenants: next.tenants ?? current.tenants
      };
      saveDemoToStorage(merged);
      void cacheBusinessData({
        business: merged.business,
        specialists: merged.specialists,
        services: merged.services,
        clients: merged.clients,
        appointments: merged.appointments
      });
    },
    [isDemoMode]
  );

  const hydrateDemo = useCallback(() => {
    const data = loadDemoFromStorage();
    setBusiness(data.business);
    setSpecialists(data.specialists);
    setServices(data.services);
    setClients(data.clients);
    setAppointments(data.appointments);
    setTenants(data.tenants);
    void cacheBusinessData({
      business: data.business,
      specialists: data.specialists,
      services: data.services,
      clients: data.clients,
      appointments: data.appointments
    });
  }, []);

  const loadSupabaseBusinessData = useCallback(async (userId: string) => {
    if (!supabase) return;
    try {
      const { data: biz, error: bizErr } = await supabase
        .from('booking_businesses')
        .select('*')
        .eq('owner_user_id', userId)
        .maybeSingle();

      if (bizErr || !biz) {
        // Fallback to offline cache if offline
        const cachedBiz = await offlineDb.businesses.where('owner_user_id').equals(userId).first();
        if (cachedBiz) {
          setBusiness(cachedBiz);
          setSpecialists(await offlineDb.specialists.where('business_id').equals(cachedBiz.id).toArray());
          setServices(await offlineDb.services.where('business_id').equals(cachedBiz.id).toArray());
          setClients(await offlineDb.clients.where('business_id').equals(cachedBiz.id).toArray());
          setAppointments(await offlineDb.appointments.where('business_id').equals(cachedBiz.id).toArray());
        } else {
          setBusiness(null);
        }
        return;
      }

      const [specRes, srvRes, cliRes, apptRes] = await Promise.all([
        supabase.from('booking_staff_specialists').select('*').eq('business_id', biz.id).order('name'),
        supabase.from('booking_services').select('*').eq('business_id', biz.id).order('name'),
        supabase.from('booking_clients').select('*').eq('business_id', biz.id).order('created_at', { ascending: false }),
        supabase
          .from('booking_appointments')
          .select('*')
          .eq('business_id', biz.id)
          .order('appointment_date', { ascending: false })
      ]);

      const nextBiz = biz as Business;
      const nextSpecs = (specRes.data || []) as Specialist[];
      const nextSrvs = (srvRes.data || []) as Service[];
      const nextClients = (cliRes.data || []) as Client[];
      const nextAppts = (apptRes.data || []) as Appointment[];

      setBusiness(nextBiz);
      setSpecialists(nextSpecs);
      setServices(nextSrvs);
      setClients(nextClients);
      setAppointments(nextAppts);

      await cacheBusinessData({
        business: nextBiz,
        specialists: nextSpecs,
        services: nextSrvs,
        clients: nextClients,
        appointments: nextAppts
      });
    } catch {
      const cachedBiz = await offlineDb.businesses.where('owner_user_id').equals(userId).first();
      if (cachedBiz) {
        setBusiness(cachedBiz);
        setSpecialists(await offlineDb.specialists.where('business_id').equals(cachedBiz.id).toArray());
        setServices(await offlineDb.services.where('business_id').equals(cachedBiz.id).toArray());
        setClients(await offlineDb.clients.where('business_id').equals(cachedBiz.id).toArray());
        setAppointments(await offlineDb.appointments.where('business_id').equals(cachedBiz.id).toArray());
      }
    }
  }, []);

  const refreshTenants = useCallback(async () => {
    if (isDemoMode || !supabase) {
      const data = loadDemoFromStorage();
      setTenants(data.tenants);
      return;
    }
    const { data } = await supabase
      .from('booking_businesses')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) {
      setTenants(data as Business[]);
    }
  }, [isDemoMode]);

  // Initial bootstrap
  useEffect(() => {
    let active = true;
    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === 'true') {
        localStorage.setItem(DEMO_MODE_FLAG, 'true');
        setIsDemoMode(true);
        hydrateDemo();
        setLoading(false);
        return;
      }

      if (localStorage.getItem(DEMO_MODE_FLAG) === 'true') {
        setIsDemoMode(true);
        hydrateDemo();
        setLoading(false);
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        // Graceful fallback when Supabase env vars are missing: stay ready on login with 1-click demo
        hydrateDemo();
        setLoading(false);
        return;
      }

      const {
        data: { session }
      } = await supabase.auth.getSession();

      if (!active) return;

      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email || '' });
        await loadSupabaseBusinessData(session.user.id);
      }
      setLoading(false);
    };

    void init();

    if (supabase) {
      const {
        data: { subscription }
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          setUser({ id: session.user.id, email: session.user.email || '' });
          void loadSupabaseBusinessData(session.user.id);
        } else {
          setUser(null);
        }
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [hydrateDemo, loadSupabaseBusinessData]);

  const enterDemoMode = useCallback(() => {
    localStorage.setItem(DEMO_MODE_FLAG, 'true');
    setIsDemoMode(true);
    setRoleModeState('owner');
    hydrateDemo();
  }, [hydrateDemo]);

  const exitDemoMode = useCallback(() => {
    localStorage.removeItem(DEMO_MODE_FLAG);
    setIsDemoMode(false);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error:
          'Google Sign-In requires Supabase env keys (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) + Google Provider enabled in Supabase Auth. Use "Try Live Demo" to test right now.'
      };
    }
    localStorage.removeItem(DEMO_MODE_FLAG);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`
      }
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signInWithMagicLink = useCallback(async (email: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error:
          'Supabase Auth is not connected yet. Click "Try Live Demo (No Login Needed)" to explore immediately.'
      };
    }
    localStorage.removeItem(DEMO_MODE_FLAG);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/`
      }
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          error:
            'Supabase is not configured yet. Click "Try Live Demo (No Login Needed)" to explore the full app immediately.'
        };
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      if (data.user) {
        localStorage.removeItem(DEMO_MODE_FLAG);
        setIsDemoMode(false);
        setUser({ id: data.user.id, email: data.user.email || '' });
        await loadSupabaseBusinessData(data.user.id);
      }
      return {};
    },
    [loadSupabaseBusinessData]
  );

  const sendPasswordResetEmail = useCallback(
    async (email: string): Promise<{ error?: string }> => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          error:
            'Supabase Auth is not connected yet. Once your Supabase project is linked, reset emails will be sent automatically. For manual reset, contact Style Inn Support on WhatsApp.'
        };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (error) return { error: error.message };
      return {};
    },
    []
  );

  const updatePassword = useCallback(async (newPassword: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Supabase Auth is not configured in this environment.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(DEMO_MODE_FLAG);
    setIsDemoMode(false);
    setUser(null);
    setBusiness(null);
    setRoleModeState('owner');
    if (supabase) {
      await supabase.auth.signOut();
    }
  }, []);

  const isSuperAdmin = useMemo(() => {
    return Boolean(user?.email && user.email.toLowerCase() === SUPER_ADMIN_EMAIL);
  }, [user]);

  const isSuspended = useMemo(() => {
    if (isDemoMode || isSuperAdmin) return false;
    return Boolean(user && business && !business.is_active);
  }, [isDemoMode, isSuperAdmin, user, business]);

  const verifyOwnerPin = useCallback(
    (pin: string) => {
      const expected = business?.owner_pin || '1234';
      return pin.trim() === expected;
    },
    [business]
  );

  const setRoleMode = useCallback((mode: StaffRoleMode) => {
    setRoleModeState(mode);
  }, []);

  // ---------- CRUD: Appointments ----------
  const createAppointment: AppContextValue['createAppointment'] = useCallback(
    async (input) => {
      const targetBusinessId = input.businessIdOverride || business?.id;
      if (!targetBusinessId) return { error: 'No active business selected.' };

      // Check double booking locally first
      const conflict = appointments.find(
        (a) =>
          a.business_id === targetBusinessId &&
          a.specialist_id === input.specialistId &&
          a.appointment_date === input.appointmentDate &&
          a.time_slot === input.timeSlot &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show'
      );
      if (conflict) {
        return { error: `Slot ${input.timeSlot} is already booked for this specialist.` };
      }

      // Find or create client by phone
      const cleanPhone = input.clientPhone.trim();
      let client = clients.find(
        (c) =>
          c.business_id === targetBusinessId &&
          c.phone.replace(/[^\d]/g, '') === cleanPhone.replace(/[^\d]/g, '')
      );

      let updatedClients = clients;
      if (!client) {
        client = {
          id: generateId('cli'),
          business_id: targetBusinessId,
          name: input.clientName.trim(),
          phone: cleanPhone,
          notes: input.clientNotes?.trim() || '',
          created_at: new Date().toISOString()
        };
        updatedClients = [client, ...clients];
        setClients(updatedClients);
        await offlineDb.clients.put(client);

        if (!isDemoMode && supabase) {
          if (navigator.onLine) {
            await supabase.from('booking_clients').insert(client);
          } else {
            await enqueueSync('booking_clients', 'upsert', client as unknown as Record<string, unknown>);
            await refreshPendingCount();
          }
        }
      }

      const sameDayAppts = appointments.filter(
        (a) => a.business_id === targetBusinessId && a.appointment_date === input.appointmentDate
      );
      const tokenNumber = getNextTokenNumber(sameDayAppts);

      const newAppt: Appointment = {
        id: generateId('appt'),
        business_id: targetBusinessId,
        client_id: client.id,
        specialist_id: input.specialistId,
        service_id: input.serviceId,
        token_number: tokenNumber,
        appointment_date: input.appointmentDate,
        time_slot: input.timeSlot,
        fee_pkr: input.feePkr,
        paid_amount: input.paidAmount ?? 0,
        payment_method: input.paymentMethod ?? 'Unpaid',
        status: 'booked',
        source: input.source ?? 'walk_in',
        notes: input.notes?.trim() || '',
        created_at: new Date().toISOString()
      };

      const nextAppts = [newAppt, ...appointments];
      setAppointments(nextAppts);
      await offlineDb.appointments.put(newAppt);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ clients: updatedClients, appointments: nextAppts });
      } else if (navigator.onLine) {
        const { error } = await supabase.from('booking_appointments').insert(newAppt);
        if (error) {
          await enqueueSync('booking_appointments', 'upsert', newAppt as unknown as Record<string, unknown>);
          await refreshPendingCount();
        }
      } else {
        await enqueueSync('booking_appointments', 'upsert', newAppt as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }

      return { appointment: newAppt };
    },
    [appointments, business, clients, isDemoMode, refreshPendingCount, syncDemoPersistence]
  );

  const updateAppointmentStatus: AppContextValue['updateAppointmentStatus'] = useCallback(
    async (id, status, paymentUpdate) => {
      let updatedItem: Appointment | undefined;
      const nextAppts = appointments.map((a) => {
        if (a.id !== id) return a;
        updatedItem = {
          ...a,
          status,
          ...(paymentUpdate
            ? {
                paid_amount: paymentUpdate.paidAmount,
                payment_method: paymentUpdate.paymentMethod
              }
            : {})
        };
        return updatedItem;
      });
      setAppointments(nextAppts);
      if (!updatedItem) return;

      await offlineDb.appointments.put(updatedItem);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ appointments: nextAppts });
      } else if (navigator.onLine) {
        await supabase.from('booking_appointments').upsert(updatedItem);
      } else {
        await enqueueSync('booking_appointments', 'upsert', updatedItem as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }
    },
    [appointments, isDemoMode, refreshPendingCount, syncDemoPersistence]
  );

  const deleteAppointment = useCallback(
    async (id: string) => {
      const nextAppts = appointments.filter((a) => a.id !== id);
      setAppointments(nextAppts);
      await offlineDb.appointments.delete(id);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ appointments: nextAppts });
      } else if (navigator.onLine) {
        await supabase.from('booking_appointments').delete().eq('id', id);
      } else {
        await enqueueSync('booking_appointments', 'delete', { id });
        await refreshPendingCount();
      }
    },
    [appointments, isDemoMode, refreshPendingCount, syncDemoPersistence]
  );

  // ---------- CRUD: Clients ----------
  const upsertClient: AppContextValue['upsertClient'] = useCallback(
    async (input) => {
      const existing = input.id ? clients.find((c) => c.id === input.id) : undefined;
      const record: Client = existing
        ? { ...existing, ...input }
        : {
            id: generateId('cli'),
            business_id: input.business_id || business?.id || '',
            name: input.name.trim(),
            phone: input.phone.trim(),
            notes: input.notes.trim(),
            created_at: new Date().toISOString()
          };

      const nextClients = existing
        ? clients.map((c) => (c.id === record.id ? record : c))
        : [record, ...clients];
      setClients(nextClients);
      await offlineDb.clients.put(record);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ clients: nextClients });
      } else if (navigator.onLine) {
        await supabase.from('booking_clients').upsert(record);
      } else {
        await enqueueSync('booking_clients', 'upsert', record as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }
      return record;
    },
    [business, clients, isDemoMode, refreshPendingCount, syncDemoPersistence]
  );

  // ---------- CRUD: Specialists ----------
  const upsertSpecialist: AppContextValue['upsertSpecialist'] = useCallback(
    async (input) => {
      const existing = input.id ? specialists.find((s) => s.id === input.id) : undefined;
      const record: Specialist = existing
        ? { ...existing, ...input }
        : {
            id: generateId('spec'),
            business_id: input.business_id || business?.id || '',
            name: input.name.trim(),
            role_title: input.role_title.trim(),
            working_days: input.working_days,
            is_active: input.is_active
          };

      const next = existing
        ? specialists.map((s) => (s.id === record.id ? record : s))
        : [...specialists, record];
      setSpecialists(next);
      await offlineDb.specialists.put(record);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ specialists: next });
      } else if (navigator.onLine) {
        await supabase.from('booking_staff_specialists').upsert(record);
      } else {
        await enqueueSync('booking_staff_specialists', 'upsert', record as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }
    },
    [business, isDemoMode, refreshPendingCount, specialists, syncDemoPersistence]
  );

  const deleteSpecialist = useCallback(
    async (id: string) => {
      const next = specialists.filter((s) => s.id !== id);
      setSpecialists(next);
      await offlineDb.specialists.delete(id);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ specialists: next });
      } else if (navigator.onLine) {
        await supabase.from('booking_staff_specialists').delete().eq('id', id);
      } else {
        await enqueueSync('booking_staff_specialists', 'delete', { id });
        await refreshPendingCount();
      }
    },
    [isDemoMode, refreshPendingCount, specialists, syncDemoPersistence]
  );

  // ---------- CRUD: Services ----------
  const upsertService: AppContextValue['upsertService'] = useCallback(
    async (input) => {
      const existing = input.id ? services.find((s) => s.id === input.id) : undefined;
      const record: Service = existing
        ? { ...existing, ...input }
        : {
            id: generateId('srv'),
            business_id: input.business_id || business?.id || '',
            name: input.name.trim(),
            duration_mins: input.duration_mins,
            fee_pkr: input.fee_pkr,
            is_active: input.is_active
          };

      const next = existing
        ? services.map((s) => (s.id === record.id ? record : s))
        : [...services, record];
      setServices(next);
      await offlineDb.services.put(record);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ services: next });
      } else if (navigator.onLine) {
        await supabase.from('booking_services').upsert(record);
      } else {
        await enqueueSync('booking_services', 'upsert', record as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }
    },
    [business, isDemoMode, refreshPendingCount, services, syncDemoPersistence]
  );

  const deleteService = useCallback(
    async (id: string) => {
      const next = services.filter((s) => s.id !== id);
      setServices(next);
      await offlineDb.services.delete(id);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ services: next });
      } else if (navigator.onLine) {
        await supabase.from('booking_services').delete().eq('id', id);
      } else {
        await enqueueSync('booking_services', 'delete', { id });
        await refreshPendingCount();
      }
    },
    [isDemoMode, refreshPendingCount, services, syncDemoPersistence]
  );

  // ---------- Business Settings ----------
  const updateBusinessSettings = useCallback(
    async (patch: Partial<Business>) => {
      if (!business) return;
      const nextBiz: Business = { ...business, ...patch };
      setBusiness(nextBiz);
      await offlineDb.businesses.put(nextBiz);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ business: nextBiz });
      } else if (navigator.onLine) {
        await supabase.from('booking_businesses').update(patch).eq('id', business.id);
      } else {
        await enqueueSync('booking_businesses', 'upsert', nextBiz as unknown as Record<string, unknown>);
        await refreshPendingCount();
      }
    },
    [business, isDemoMode, refreshPendingCount, syncDemoPersistence]
  );

  // ---------- Backup & Restore ----------
  const getFullSnapshot = useCallback((): FullBackupSnapshot | null => {
    if (!business) return null;
    return {
      version: '1.0',
      exported_at: new Date().toISOString(),
      business,
      specialists,
      services,
      clients,
      appointments
    };
  }, [appointments, business, clients, services, specialists]);

  const restoreSnapshot = useCallback(
    async (snapshot: FullBackupSnapshot) => {
      setBusiness(snapshot.business);
      setSpecialists(snapshot.specialists);
      setServices(snapshot.services);
      setClients(snapshot.clients);
      setAppointments(snapshot.appointments);

      await cacheBusinessData({
        business: snapshot.business,
        specialists: snapshot.specialists,
        services: snapshot.services,
        clients: snapshot.clients,
        appointments: snapshot.appointments
      });

      if (isDemoMode || !supabase) {
        syncDemoPersistence({
          business: snapshot.business,
          specialists: snapshot.specialists,
          services: snapshot.services,
          clients: snapshot.clients,
          appointments: snapshot.appointments
        });
      }
    },
    [isDemoMode, syncDemoPersistence]
  );

  const resetDemoData = useCallback(() => {
    const seed = createDemoSeedData();
    saveDemoToStorage(seed);
    setBusiness(seed.business);
    setSpecialists(seed.specialists);
    setServices(seed.services);
    setClients(seed.clients);
    setAppointments(seed.appointments);
    setTenants(seed.tenants);
  }, []);

  // ---------- Super Admin ----------
  const createTenantBusiness: AppContextValue['createTenantBusiness'] = useCallback(
    async (input) => {
      const slugClean = input.slug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      if (!slugClean) return { error: 'Please provide a valid URL slug.' };

      const newTenant: Business = {
        id: generateId('biz'),
        owner_user_id: null,
        slug: slugClean,
        name: input.name.trim(),
        business_type: input.business_type,
        owner_name: input.owner_name.trim(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        address: input.address.trim() || input.city.trim(),
        logo_url: null,
        open_time: '10:00',
        close_time: '21:00',
        slot_interval_mins: 30,
        owner_pin: '1234',
        is_active: input.is_active,
        created_at: new Date().toISOString()
      };

      if (isDemoMode || !supabase) {
        const nextTenants = [newTenant, ...tenants];
        setTenants(nextTenants);
        syncDemoPersistence({ tenants: nextTenants });
        return {};
      }

      const { error } = await supabase.from('booking_businesses').insert(newTenant);
      if (error) return { error: error.message };
      setTenants((prev) => [newTenant, ...prev]);
      return {};
    },
    [isDemoMode, syncDemoPersistence, tenants]
  );

  const toggleTenantActive = useCallback(
    async (tenantId: string, isActive: boolean) => {
      const nextTenants = tenants.map((t) =>
        t.id === tenantId ? { ...t, is_active: isActive } : t
      );
      setTenants(nextTenants);

      if (isDemoMode || !supabase) {
        syncDemoPersistence({ tenants: nextTenants });
        return;
      }

      await supabase.from('booking_businesses').update({ is_active: isActive }).eq('id', tenantId);
    },
    [isDemoMode, syncDemoPersistence, tenants]
  );

  // ---------- Public Self-Booking Loader ----------
  const loadPublicBusinessBySlug: AppContextValue['loadPublicBusinessBySlug'] = useCallback(
    async (slug) => {
      if (slug === 'demo' || !isSupabaseConfigured || !supabase) {
        const demo = loadDemoFromStorage();
        if (slug !== 'demo' && demo.business.slug !== slug) {
          const matchedTenant = demo.tenants.find((t) => t.slug === slug);
          if (!matchedTenant) {
            return {
              business: null,
              specialists: [],
              services: [],
              bookedSlots: [],
              error: 'Clinic or salon booking page not found.'
            };
          }
          if (!matchedTenant.is_active) {
            return {
              business: matchedTenant,
              specialists: [],
              services: [],
              bookedSlots: [],
              error: 'Online booking is temporarily paused for this studio.'
            };
          }
          return {
            business: matchedTenant,
            specialists: demo.specialists.filter((s) => s.is_active),
            services: demo.services.filter((s) => s.is_active),
            bookedSlots: demo.appointments
              .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
              .map((a) => ({
                specialist_id: a.specialist_id,
                appointment_date: a.appointment_date,
                time_slot: a.time_slot
              }))
          };
        }

        return {
          business: demo.business,
          specialists: demo.specialists.filter((s) => s.is_active),
          services: demo.services.filter((s) => s.is_active),
          bookedSlots: demo.appointments
            .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
            .map((a) => ({
              specialist_id: a.specialist_id,
              appointment_date: a.appointment_date,
              time_slot: a.time_slot
            }))
        };
      }

      const { data: biz, error: bizErr } = await supabase
        .from('booking_businesses')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (bizErr || !biz) {
        return {
          business: null,
          specialists: [],
          services: [],
          bookedSlots: [],
          error: 'Booking page not found or inactive.'
        };
      }

      const [specRes, srvRes, slotRes] = await Promise.all([
        supabase
          .from('booking_staff_specialists')
          .select('*')
          .eq('business_id', biz.id)
          .eq('is_active', true),
        supabase.from('booking_services').select('*').eq('business_id', biz.id).eq('is_active', true),
        supabase
          .from('booking_appointments')
          .select('specialist_id, appointment_date, time_slot, status')
          .eq('business_id', biz.id)
          .in('status', ['booked', 'checked_in', 'completed'])
      ]);

      return {
        business: biz as Business,
        specialists: (specRes.data || []) as Specialist[],
        services: (srvRes.data || []) as Service[],
        bookedSlots: (slotRes.data || []).map((r) => ({
          specialist_id: r.specialist_id as string,
          appointment_date: r.appointment_date as string,
          time_slot: r.time_slot as string
        }))
      };
    },
    []
  );

  const value: AppContextValue = {
    loading,
    isDemoMode,
    user,
    isSuperAdmin,
    isSuspended,
    roleMode,
    setRoleMode,
    verifyOwnerPin,
    enterDemoMode,
    exitDemoMode,
    signInWithGoogle,
    signInWithMagicLink,
    signInWithPassword,
    sendPasswordResetEmail,
    updatePassword,
    signOut,
    business,
    specialists,
    services,
    clients,
    appointments,
    tenants,
    syncStatus,
    pendingSyncCount,
    canInstallPwa: Boolean(installPromptEvent),
    triggerInstallPwa,
    createAppointment,
    updateAppointmentStatus,
    deleteAppointment,
    upsertClient,
    upsertSpecialist,
    deleteSpecialist,
    upsertService,
    deleteService,
    updateBusinessSettings,
    getFullSnapshot,
    restoreSnapshot,
    resetDemoData,
    createTenantBusiness,
    toggleTenantActive,
    refreshTenants,
    loadPublicBusinessBySlug
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
