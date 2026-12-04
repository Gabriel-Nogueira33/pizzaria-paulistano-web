/**
 * Firebase Admin SDK (somente servidor).
 *
 * Inicialização preguiçosa a partir da conta de serviço cadastrada na
 * Vercel. Formatos aceitos:
 * - FIREBASE_SERVICE_ACCOUNT_JSON: JSON completo da conta de serviço.
 * - FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   (a chave privada pode vir com `\n` literais, convertidos aqui).
 *
 * Sem credencial, `getAdminDb()` retorna `null` e as rotas de API
 * respondem 503 (SERVER_VALIDATION_NOT_CONFIGURED); o cliente usa o
 * modo legado (gravação direta no Firestore) até a conta de serviço
 * ser cadastrada. Veja docs/ADMIN_SETUP.md.
 */
import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let cachedApp: App | null = null;
let attempted = false;

function buildApp(): App | null {
  if (cachedApp) return cachedApp;
  if (attempted) return null;
  attempted = true;

  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  try {
    if (json) {
      const serviceAccount = JSON.parse(json) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      cachedApp =
        getApps()[0] ??
        initializeApp({
          credential: cert({
            projectId: serviceAccount.project_id,
            clientEmail: serviceAccount.client_email,
            privateKey: serviceAccount.private_key?.replace(/\\n/g, '\n'),
          }),
        });
      return cachedApp;
    }
    if (projectId && clientEmail && privateKey) {
      cachedApp =
        getApps()[0] ??
        initializeApp({
          credential: cert({ projectId, clientEmail, privateKey }),
        });
      return cachedApp;
    }
  } catch (err) {
    console.error('[firebase-admin] Não foi possível inicializar o Admin SDK:', err);
  }
  return null;
}

/** Firestore do Admin SDK, ou `null` quando a conta de serviço não está configurada. */
export function getAdminDb(): Firestore | null {
  const app = buildApp();
  return app ? getFirestore(app) : null;
}

/** Project ID do Firebase (da conta de serviço ou da variável pública). */
export function getFirebaseProjectId(): string | null {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (json) {
    try {
      const parsed = JSON.parse(json) as { project_id?: string };
      if (parsed.project_id) return parsed.project_id;
    } catch {
      // ignora e tenta as outras fontes
    }
  }
  return (
    process.env.FIREBASE_PROJECT_ID ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    null
  );
}
