import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Configuração do Firebase somente via variáveis de ambiente
// (NEXT_PUBLIC_FIREBASE_*, ver `.env.example`). Não há fallback para
// arquivo JSON de configuração no repositório.
const resolvedFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
};

const resolvedDatabaseId = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim();

const app = initializeApp(resolvedFirebaseConfig);
export const db = getFirestore(app, resolvedDatabaseId ?? "(default)");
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
