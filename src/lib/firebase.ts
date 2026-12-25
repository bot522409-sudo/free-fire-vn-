import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createResilientAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const firebaseAuth = createResilientAuth();

const STORAGE_OR_INTERNAL_CODES = new Set([
  'auth/web-storage-unsupported',
  'auth/invalid-persistence-type',
  'auth/missing-initial-state',
  'auth/internal-error',
]);

let popupInFlight: Promise<string> | null = null;

function extractAuthCode(err: unknown): string {
  return typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
}

async function runGooglePopup(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    await firebaseAuth.authStateReady();
  } catch {
    // ignore storage readiness failure inside restricted iframes
  }

  let cred;
  try {
    cred = await signInWithPopup(firebaseAuth, provider, browserPopupRedirectResolver);
  } catch (firstErr) {
    const code = extractAuthCode(firstErr);
    // In embedded iframes, third-party storage blocks often cause internal-error / web-storage-unsupported.
    // Switch cleanly to in-memory persistence and retry the popup once.
    if (STORAGE_OR_INTERNAL_CODES.has(code)) {
      await setPersistence(firebaseAuth, inMemoryPersistence).catch(() => {});
      cred = await signInWithPopup(firebaseAuth, provider, browserPopupRedirectResolver);
    } else {
      throw firstErr;
    }
  }

  // Use freshly minted ID token first to avoid a flaky forced network roundtrip right after popup close.
  const token = await cred.user.getIdToken(false);
  if (token) return token;
  return cred.user.getIdToken(true);
}

export function signInWithGoogleIdToken(): Promise<string> {
  if (popupInFlight) return popupInFlight;
  popupInFlight = runGooglePopup().finally(() => {
    popupInFlight = null;
  });
  return popupInFlight;
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore sign-out cleanup errors
  }
}
