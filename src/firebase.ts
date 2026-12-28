/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirebaseError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  let detailSuffix = '';
  let effectiveRaw = raw;

  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error) {
      effectiveRaw = parsed.error;
      if (parsed.operationType || parsed.path) {
        const cleanPath = parsed.path ? parsed.path.replace(/^users\/[^/]+/, 'users/…') : '';
        detailSuffix = ` (${[parsed.operationType, cleanPath].filter(Boolean).join(' en ')})`;
      }
    }
  } catch {
    // Plain message
  }

  if (effectiveRaw.includes('Quota exceeded')) {
    return 'Se alcanzó la cuota diaria gratuita de Firestore. La cuota se restablece al día siguiente.';
  }
  if (
    effectiveRaw.includes('permission-denied') ||
    effectiveRaw.includes('Missing or insufficient permissions')
  ) {
    return `No tienes permisos para guardar en la nube${detailSuffix}. Verifica tu sesión de Google con correo verificado.`;
  }
  if (effectiveRaw.includes('popup-closed-by-user')) {
    return 'Cerraste la ventana de inicio de sesión antes de completar el acceso.';
  }
  if (effectiveRaw.includes('popup-blocked')) {
    return 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes e intenta de nuevo.';
  }
  if (effectiveRaw.includes('the client is offline') || effectiveRaw.includes('network-request-failed')) {
    return 'Sin conexión con Firebase. Verifica tu internet e intenta nuevamente.';
  }
  return effectiveRaw || 'Ocurrió un error inesperado al comunicarse con Firebase.';
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();
