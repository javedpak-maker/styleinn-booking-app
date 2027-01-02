import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  getRedirectResult,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updatePassword as firebaseUpdatePassword
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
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
import { createDemoSeedData, DEMO_BUSINESS_ID } from '../lib/demoData';
import {
  auth,
  createTenantAuthAccount,
  db,
  googleProvider,
  isFirebaseConfigured,
  SUPER_ADMIN_EMAIL
} from '../lib/firebase';
import { cacheBusinessData, enqueueSync, offlineDb } from '../lib/offlineDb';
import { useOfflineSync, type SyncStatus } from '../lib/useOfflineSync';
import { generateId, getNextTokenNumber } from '../lib/formatters';

const DEMO_STORAGE_KEY = 'styleinn_booking_demo_v1';
const DEMO_MODE_FLAG = 'styleinn_is_demo_mode';
const MAGIC_EMAIL_STORAGE_KEY = 'styleinn_magic_link_email';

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
    owner_email: string;
    initial_password?: string;
    phone: string;
    city: string;
    address: string;
    is_active: boolean;
  }) => Promise<{ error?: string; tenant?: Business }>;
  assignTenantLogin: (
    tenantId: string,
    email: string,
    password?: string
  ) => Promise<{ error?: string }>;
  openTenantDashboard: (tenant: Business) => Promise<void>;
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
    // Re-seed if storage corrupted
  }
  const seed = createDemoSeedData();
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // Ignore storage quota errors
  }
  return seed;
}

function saveDemoToStorage(data: DemoStoreShape) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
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

  const loadFirestoreBusinessData = useCallback(async (userId: string, userEmail?: string) => {
    if (!db) return;
    try {
      let bizSnap = await getDocs(
        query(collection(db, 'businesses'), where('owner_user_id', '==', userId))
      );

      if (bizSnap.empty && userEmail) {
        bizSnap = await getDocs(
          query(collection(db, 'businesses'), where('owner_email', '==', userEmail.toLowerCase()))
        );
      }

      if (bizSnap.empty) {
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

      const bizDoc = bizSnap.docs[0];
      const nextBiz = { id: bizDoc.id, ...(bizDoc.data() as Omit<Business, 'id'>) } as Business;

      const [specSnap, srvSnap, cliSnap, apptSnap] = await Promise.all([
        getDocs(query(collection(db, 'staff_specialists'), where('business_id', '==', nextBiz.id))),
        getDocs(query(collection(db, 'services'), where('business_id', '==', nextBiz.id))),
        getDocs(query(collection(db, 'clients'), where('business_id', '==', nextBiz.id))),
        getDocs(query(collection(db, 'appointments'), where('business_id', '==', nextBiz.id)))
      ]);

      const nextSpecs = specSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Specialist, 'id'>) }) as Specialist)
        .sort((a, b) => a.name.localeCompare(b.name));
      const nextSrvs = srvSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Service, 'id'>) }) as Service)
        .sort((a, b) => a.name.localeCompare(b.name));
      const nextClients = cliSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }) as Client)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      const nextAppts = apptSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }) as Appointment)
        .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date));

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
    if (isDemoMode || !db) {
      const data = loadDemoFromStorage();
      setTenants(data.tenants);
      return;
    }
    try {
      const snap = await getDocs(collection(db, 'businesses'));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Business, 'id'>) }) as Business)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      setTenants(list);
    } catch {
      // Ignore permission errors if non-admin
    }
  }, [isDemoMode]);

  // Initial bootstrap + Firebase Auth listener + Email Link completion
  useEffect(() => {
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

    if (!isFirebaseConfigured || !auth) {
      hydrateDemo();
      setLoading(false);
      return;
    }

    // Complete Google redirect sign-in if returning from mobile/popup-blocked redirect
    void getRedirectResult(auth).catch(() => {
      // Handled by auth state listener
    });

    // Complete passwordless Email Link sign-in if returning from Gmail magic link
    if (isSignInWithEmailLink(auth, window.location.href)) {
      let storedEmail = localStorage.getItem(MAGIC_EMAIL_STORAGE_KEY) || '';
      if (!storedEmail) {
        storedEmail = window.prompt('Please confirm your email address to complete sign-in:') || '';
      }
      if (storedEmail) {
        void signInWithEmailLink(auth, storedEmail, window.location.href)
          .then(() => {
            localStorage.removeItem(MAGIC_EMAIL_STORAGE_KEY);
            window.history.replaceState({}, document.title, window.location.pathname);
          })
          .catch(() => {
            // Handled via auth state
          });
      }
    }

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        localStorage.removeItem(DEMO_MODE_FLAG);
        setIsDemoMode(false);
        setUser({ id: fbUser.uid, email: fbUser.email || '' });
        void loadFirestoreBusinessData(fbUser.uid, fbUser.email || undefined).finally(() =>
          setLoading(false)
        );
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [hydrateDemo, loadFirestoreBusinessData]);

  // Real-time Firestore sync whenever a live (non-demo) business is active
  // Ensures bookings from /book/:slug appear instantly in Today Queue, Clients & Reports
  useEffect(() => {
    if (isDemoMode || !db || !business?.id || business.id === DEMO_BUSINESS_ID) {
      return;
    }
    const bizId = business.id;

    const unsubSpecs = onSnapshot(
      query(collection(db, 'staff_specialists'), where('business_id', '==', bizId)),
      (snap) => {
        setSpecialists(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Specialist, 'id'>) }) as Specialist)
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      }
    );

    const unsubSrvs = onSnapshot(
      query(collection(db, 'services'), where('business_id', '==', bizId)),
      (snap) => {
        setServices(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Service, 'id'>) }) as Service)
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      }
    );

    const unsubClients = onSnapshot(
      query(collection(db, 'clients'), where('business_id', '==', bizId)),
      (snap) => {
        setClients(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }) as Client)
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
        );
      }
    );

    const unsubAppts = onSnapshot(
      query(collection(db, 'appointments'), where('business_id', '==', bizId)),
      (snap) => {
        setAppointments(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }) as Appointment)
            .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date))
        );
      }
    );

    return () => {
      unsubSpecs();
      unsubSrvs();
      unsubClients();
      unsubAppts();
    };
  }, [isDemoMode, business?.id]);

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
    if (!isFirebaseConfigured || !auth) {
      return {
        error:
          'Firebase is not configured yet. Click "Try Live Demo (No Login Needed)" to explore immediately.'
      };
    }
    try {
      localStorage.removeItem(DEMO_MODE_FLAG);
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setIsDemoMode(false);
        setUser({ id: cred.user.uid, email: cred.user.email || '' });
        await loadFirestoreBusinessData(cred.user.uid, cred.user.email || undefined);
      }
      return {};
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return {};
        } catch (redirectErr) {
          return {
            error:
              redirectErr instanceof Error ? redirectErr.message : 'Google redirect sign-in failed.'
          };
        }
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          error: `Domain "${window.location.hostname}" is not authorized in Firebase. Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`
        };
      }
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      return { error: msg };
    }
  }, [loadFirestoreBusinessData]);

  const signInWithMagicLink = useCallback(async (email: string): Promise<{ error?: string }> => {
    if (!isFirebaseConfigured || !auth) {
      return {
        error:
          'Firebase is not configured yet. Click "Try Live Demo (No Login Needed)" to explore immediately.'
      };
    }
    try {
      localStorage.removeItem(DEMO_MODE_FLAG);
      await sendSignInLinkToEmail(auth, email, {
        url: `${window.location.origin}/`,
        handleCodeInApp: true
      });
      localStorage.setItem(MAGIC_EMAIL_STORAGE_KEY, email);
      return {};
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
        return {
          error: `Domain "${window.location.hostname}" is not authorized in Firebase. Add "${window.location.hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`
        };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          error:
            'Email Link (passwordless) is disabled in Firebase. Open Firebase Console → Authentication → Sign-in method → Email/Password → enable "Email link (passwordless sign-in)".'
        };
      }
      const msg = err instanceof Error ? err.message : 'Could not send login link.';
      return { error: msg };
    }
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!isFirebaseConfigured || !auth) {
        return {
          error:
            'Firebase is not configured yet. Click "Try Live Demo (No Login Needed)" to explore immediately.'
        };
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        if (cred.user) {
          localStorage.removeItem(DEMO_MODE_FLAG);
          setIsDemoMode(false);
          setUser({ id: cred.user.uid, email: cred.user.email || '' });
          await loadFirestoreBusinessData(cred.user.uid, cred.user.email || undefined);
        }
        return {};
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid email or password.';
        return { error: msg };
      }
    },
    [loadFirestoreBusinessData]
  );

  const sendPasswordResetEmail = useCallback(
    async (email: string): Promise<{ error?: string }> => {
      if (!isFirebaseConfigured || !auth) {
        return {
          error:
            'Firebase Auth is not connected yet. For manual reset, contact Style Inn Support on WhatsApp.'
        };
      }
      try {
        await firebaseSendPasswordResetEmail(auth, email, {
          url: `${window.location.origin}/login`
        });
        return {};
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not send reset email.';
        return { error: msg };
      }
    },
    []
  );

  const updatePassword = useCallback(async (newPassword: string): Promise<{ error?: string }> => {
    if (!isFirebaseConfigured || !auth || !auth.currentUser) {
      return { error: 'Please sign in first or use the reset link sent to your email.' };
    }
    try {
      await firebaseUpdatePassword(auth.currentUser, newPassword);
      return {};
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update password.';
      return { error: msg };
    }
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(DEMO_MODE_FLAG);
    setIsDemoMode(false);
    setUser(null);
    setBusiness(null);
    setRoleModeState('owner');
    if (auth) {
      await firebaseSignOut(auth);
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

      const isRemoteFirestoreTarget = Boolean(
        db && targetBusinessId !== DEMO_BUSINESS_ID && (!isDemoMode || Boolean(input.businessIdOverride))
      );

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

        if (isRemoteFirestoreTarget && db) {
          if (navigator.onLine) {
            try {
              await setDoc(doc(db, 'clients', client.id), client);
            } catch (err) {
              console.error('Failed to save client to Firestore:', err);
              await enqueueSync('clients', 'upsert', client as unknown as Record<string, unknown>);
              await refreshPendingCount();
            }
          } else {
            await enqueueSync('clients', 'upsert', client as unknown as Record<string, unknown>);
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

      if (!isRemoteFirestoreTarget || !db) {
        syncDemoPersistence({ clients: updatedClients, appointments: nextAppts });
      } else if (navigator.onLine) {
        try {
          await setDoc(doc(db, 'appointments', newAppt.id), newAppt);
        } catch (err) {
          console.error('Failed to save appointment to Firestore:', err);
          await enqueueSync('appointments', 'upsert', newAppt as unknown as Record<string, unknown>);
          await refreshPendingCount();
        }
      } else {
        await enqueueSync('appointments', 'upsert', newAppt as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ appointments: nextAppts });
      } else if (navigator.onLine) {
        await setDoc(doc(db, 'appointments', updatedItem.id), updatedItem, { merge: true });
      } else {
        await enqueueSync('appointments', 'upsert', updatedItem as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ appointments: nextAppts });
      } else if (navigator.onLine) {
        await deleteDoc(doc(db, 'appointments', id));
      } else {
        await enqueueSync('appointments', 'delete', { id });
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ clients: nextClients });
      } else if (navigator.onLine) {
        await setDoc(doc(db, 'clients', record.id), record, { merge: true });
      } else {
        await enqueueSync('clients', 'upsert', record as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ specialists: next });
      } else if (navigator.onLine) {
        await setDoc(doc(db, 'staff_specialists', record.id), record, { merge: true });
      } else {
        await enqueueSync('staff_specialists', 'upsert', record as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ specialists: next });
      } else if (navigator.onLine) {
        await deleteDoc(doc(db, 'staff_specialists', id));
      } else {
        await enqueueSync('staff_specialists', 'delete', { id });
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ services: next });
      } else if (navigator.onLine) {
        await setDoc(doc(db, 'services', record.id), record, { merge: true });
      } else {
        await enqueueSync('services', 'upsert', record as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ services: next });
      } else if (navigator.onLine) {
        await deleteDoc(doc(db, 'services', id));
      } else {
        await enqueueSync('services', 'delete', { id });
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

      if (isDemoMode || !db) {
        syncDemoPersistence({ business: nextBiz });
      } else if (navigator.onLine) {
        await updateDoc(doc(db, 'businesses', business.id), patch as Record<string, unknown>);
      } else {
        await enqueueSync('businesses', 'upsert', nextBiz as unknown as Record<string, unknown>);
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

      if (isDemoMode || !db) {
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

      const emailClean = input.owner_email.trim().toLowerCase();
      let provisionedUid: string | null = null;

      if (!isDemoMode && db && emailClean && input.initial_password?.trim()) {
        const authRes = await createTenantAuthAccount(emailClean, input.initial_password.trim());
        if (authRes.error) {
          return { error: authRes.error };
        }
        provisionedUid = authRes.uid || null;
      }

      const newTenant: Business = {
        id: generateId('biz'),
        owner_user_id: provisionedUid,
        slug: slugClean,
        name: input.name.trim(),
        business_type: input.business_type,
        owner_name: input.owner_name.trim(),
        owner_email: emailClean || undefined,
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

      if (isDemoMode || !db) {
        const nextTenants = [newTenant, ...tenants];
        setTenants(nextTenants);
        syncDemoPersistence({ tenants: nextTenants });
        return { tenant: newTenant };
      }

      try {
        await setDoc(doc(db, 'businesses', newTenant.id), newTenant);

        // Auto-seed 1 starter Specialist and 1 starter Service so /book/:slug works immediately
        const starterSpec: Specialist = {
          id: generateId('spec'),
          business_id: newTenant.id,
          name: newTenant.owner_name || 'Lead Specialist',
          role_title:
            newTenant.business_type === 'clinic' ? 'Consultant' : 'Senior Specialist',
          working_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          is_active: true
        };
        const starterSrv: Service = {
          id: generateId('srv'),
          business_id: newTenant.id,
          name:
            newTenant.business_type === 'clinic'
              ? 'General Consultation'
              : 'Standard Appointment',
          duration_mins: 30,
          fee_pkr: 1500,
          is_active: true
        };
        await Promise.all([
          setDoc(doc(db, 'staff_specialists', starterSpec.id), starterSpec),
          setDoc(doc(db, 'services', starterSrv.id), starterSrv)
        ]);

        setTenants((prev) => [newTenant, ...prev]);
        return { tenant: newTenant };
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Failed to create tenant.' };
      }
    },
    [isDemoMode, syncDemoPersistence, tenants]
  );

  const toggleTenantActive = useCallback(
    async (tenantId: string, isActive: boolean) => {
      const nextTenants = tenants.map((t) =>
        t.id === tenantId ? { ...t, is_active: isActive } : t
      );
      setTenants(nextTenants);

      if (isDemoMode || !db) {
        syncDemoPersistence({ tenants: nextTenants });
        return;
      }

      await updateDoc(doc(db, 'businesses', tenantId), { is_active: isActive });
    },
    [isDemoMode, syncDemoPersistence, tenants]
  );

  const assignTenantLogin: AppContextValue['assignTenantLogin'] = useCallback(
    async (tenantId, email, password) => {
      const emailClean = email.trim().toLowerCase();
      if (!emailClean) return { error: 'Please enter a valid client email.' };

      let provisionedUid: string | undefined;
      if (!isDemoMode && db && password?.trim()) {
        const authRes = await createTenantAuthAccount(emailClean, password.trim());
        if (authRes.error) return { error: authRes.error };
        provisionedUid = authRes.uid;
      }

      const patch: Partial<Business> = {
        owner_email: emailClean,
        ...(provisionedUid ? { owner_user_id: provisionedUid } : {})
      };

      const nextTenants = tenants.map((t) => (t.id === tenantId ? { ...t, ...patch } : t));
      setTenants(nextTenants);

      if (isDemoMode || !db) {
        syncDemoPersistence({ tenants: nextTenants });
        return {};
      }

      try {
        await updateDoc(doc(db, 'businesses', tenantId), patch as Record<string, unknown>);
        return {};
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Failed to update client login.' };
      }
    },
    [isDemoMode, syncDemoPersistence, tenants]
  );

  const openTenantDashboard = useCallback(
    async (tenant: Business) => {
      setBusiness(tenant);
      if (isDemoMode || !db) return;
      try {
        const [specSnap, srvSnap, cliSnap, apptSnap] = await Promise.all([
          getDocs(query(collection(db, 'staff_specialists'), where('business_id', '==', tenant.id))),
          getDocs(query(collection(db, 'services'), where('business_id', '==', tenant.id))),
          getDocs(query(collection(db, 'clients'), where('business_id', '==', tenant.id))),
          getDocs(query(collection(db, 'appointments'), where('business_id', '==', tenant.id)))
        ]);

        const nextSpecs = specSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Specialist, 'id'>) }) as Specialist)
          .sort((a, b) => a.name.localeCompare(b.name));
        const nextSrvs = srvSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Service, 'id'>) }) as Service)
          .sort((a, b) => a.name.localeCompare(b.name));
        const nextClients = cliSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }) as Client)
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
        const nextAppts = apptSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }) as Appointment)
          .sort((a, b) => b.appointment_date.localeCompare(a.appointment_date));

        setSpecialists(nextSpecs);
        setServices(nextSrvs);
        setClients(nextClients);
        setAppointments(nextAppts);
      } catch {
        setSpecialists([]);
        setServices([]);
        setClients([]);
        setAppointments([]);
      }
    },
    [isDemoMode]
  );

  // ---------- Public Self-Booking Loader ----------
  const loadPublicBusinessBySlug: AppContextValue['loadPublicBusinessBySlug'] = useCallback(
    async (slug) => {
      if (slug === 'demo' || !isFirebaseConfigured || !db) {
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

      const bizSnap = await getDocs(
        query(
          collection(db, 'businesses'),
          where('slug', '==', slug),
          where('is_active', '==', true)
        )
      );

      if (bizSnap.empty) {
        return {
          business: null,
          specialists: [],
          services: [],
          bookedSlots: [],
          error: 'Booking page not found or inactive.'
        };
      }

      const bizDoc = bizSnap.docs[0];
      const biz = { id: bizDoc.id, ...(bizDoc.data() as Omit<Business, 'id'>) } as Business;

      const [specSnap, srvSnap, slotSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'staff_specialists'),
            where('business_id', '==', biz.id),
            where('is_active', '==', true)
          )
        ),
        getDocs(
          query(
            collection(db, 'services'),
            where('business_id', '==', biz.id),
            where('is_active', '==', true)
          )
        ),
        getDocs(query(collection(db, 'appointments'), where('business_id', '==', biz.id)))
      ]);

      return {
        business: biz,
        specialists: specSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<Specialist, 'id'>) }) as Specialist
        ),
        services: srvSnap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as Omit<Service, 'id'>) }) as Service
        ),
        bookedSlots: slotSnap.docs
          .map((d) => d.data() as Appointment)
          .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
          .map((a) => ({
            specialist_id: a.specialist_id,
            appointment_date: a.appointment_date,
            time_slot: a.time_slot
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
    assignTenantLogin,
    openTenantDashboard,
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
