import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  type Auth
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

// Public Firebase Web SDK config for StyleInn (styleinn-97062).
// Security is enforced via Firebase Auth + Cloud Firestore Security Rules.
// Can be overridden via VITE_FIREBASE_* environment variables.
const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) ||
    'AIzaSyCK4LQIkC03kgGKV8xUugE_eBFp9tOCvWs',
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    'styleinn-97062.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || 'styleinn-97062',
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    'styleinn-97062.firebasestorage.app',
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || '139061119102',
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) ||
    '1:139061119102:web:8008a965546ab7d24d302f'
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.authDomain &&
    !firebaseConfig.apiKey.includes('your-firebase')
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { app, auth, db };

/**
 * Creates a Firebase Auth Email/Password user for a new tenant using a secondary
 * Firebase app instance so the Super Admin's active session is never logged out.
 */
export async function createTenantAuthAccount(
  email: string,
  password: string
): Promise<{ uid?: string; error?: string }> {
  if (!isFirebaseConfigured) {
    return { uid: undefined };
  }
  try {
    const existingSecondary = getApps().find((a) => a.name === 'tenant-provisioner');
    const secondaryApp =
      existingSecondary || initializeApp(firebaseConfig, 'tenant-provisioner');
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    const uid = cred.user.uid;
    await firebaseSignOut(secondaryAuth);
    return { uid };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return {
        error:
          'This email already has a Firebase login account. Leave the password blank to link it by email, or use a different email.'
      };
    }
    if (code === 'auth/weak-password') {
      return { error: 'Password must be at least 6 characters long.' };
    }
    return {
      error: err instanceof Error ? err.message : 'Failed to create client login account.'
    };
  }
}

export const SUPER_ADMIN_EMAIL =
  (import.meta.env.VITE_SUPER_ADMIN_EMAIL as string | undefined)?.trim().toLowerCase() ||
  'javedpak@gmail.com';

export const STYLEINN_WHATSAPP =
  (import.meta.env.VITE_STYLEINN_WHATSAPP as string | undefined)?.replace(/[^\d]/g, '') ||
  '923001234567';
