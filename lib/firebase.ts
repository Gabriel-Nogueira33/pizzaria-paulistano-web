import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseAppletConfig from '../firebase-applet-config.json';

const resolvedFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || firebaseAppletConfig.apiKey,
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || firebaseAppletConfig.authDomain,
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || firebaseAppletConfig.projectId,
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || firebaseAppletConfig.storageBucket,
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    firebaseAppletConfig.messagingSenderId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || firebaseAppletConfig.appId,
};

const resolvedDatabaseId =
  process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() ||
  firebaseAppletConfig.firestoreDatabaseId;

const app = initializeApp(resolvedFirebaseConfig);
export const db = getFirestore(app, resolvedDatabaseId);
export const auth = getAuth(app);

export {
  DEFAULT_TENANT_ID,
  resolveTenantId,
  matchesTenant,
  getDeliverySettingsDocId,
  getHoursSettingsDocId,
  getCouponsSettingsDocId,
  getCategoriesSettingsDocId,
  getLoyaltySettingsDocId,
  getFeedbacksSettingsDocId,
  getFranchisesSettingsDocId,
  getTenantSeoProfile,
  type TenantSeoProfile,
} from './tenant';
