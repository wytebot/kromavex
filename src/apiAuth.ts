import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, linkWithPopup, signInWithCredential, linkWithCredential, type User, type UserCredential } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { app } from './firebase';

export const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

/** Interactive sign-in is only invoked from a user action (premium feature or checkout). */
export async function signInWithGoogle(): Promise<User> {
  const current = auth.currentUser;
  if (current && !current.isAnonymous) return current;
  try {
    if (Capacitor.isNativePlatform()) {
      const native: any = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
      const idToken = native.credential?.idToken || native.idToken;
      const accessToken = native.credential?.accessToken || native.accessToken;
      if (!idToken && !accessToken) throw new Error('Google did not return a usable sign-in credential. Check the Android OAuth client and SHA fingerprints.');
      const credential = GoogleAuthProvider.credential(idToken || null, accessToken || null);
      const linked = current?.isAnonymous ? await linkWithCredential(current, credential) : await signInWithCredential(auth, credential);
      return linked.user;
    }
    let result: UserCredential;
    if (current?.isAnonymous) {
      try { result = await linkWithPopup(current, provider); }
      catch (linkError: any) {
        if (linkError?.code !== 'auth/credential-already-in-use') throw linkError;
        result = await signInWithPopup(auth, provider);
      }
    } else result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error: any) {
    // Mobile browsers can block popups; use the Firebase redirect flow only for that case.
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(error?.code)) {
      await signInWithRedirect(auth, provider);
      throw new Error('Continue with Google in the sign-in page, then return to KromaVex.');
    }
    throw error;
  }
}

export async function apiAuthHeaders() {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Sign in with Google to use premium features or checkout.');
  return { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'application/json' };
}
