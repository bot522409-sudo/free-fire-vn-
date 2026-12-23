import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

export async function signInWithGoogleIdToken(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(firebaseAuth, provider);
  return cred.user.getIdToken(true);
}

export async function signOutFirebase(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore sign-out cleanup errors
  }
}
