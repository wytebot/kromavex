import { getAuth, signInAnonymously } from 'firebase/auth';
import { app } from './firebase';
export async function apiAuthHeaders(){const auth=getAuth(app);const user=auth.currentUser||(await signInAnonymously(auth)).user;return {Authorization:`Bearer ${await user.getIdToken()}`,'Content-Type':'application/json'};}
