/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Component,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  formatFriendlyFirebaseError,
  googleProvider,
} from '../firebase';
import { ensureUserProfile } from '../utils/templatesCloudStore';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isAuthenticating: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase debe usarse dentro de FirebaseProvider.');
  }
  return ctx;
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && nextUser.emailVerified) {
        try {
          await ensureUserProfile(nextUser);
        } catch (err) {
          console.error('Error asegurando perfil de usuario:', err);
        }
      }
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  async function signInWithGoogle(): Promise<User | null> {
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        setAuthError(
          'Tu cuenta de Google necesita tener el correo verificado para guardar en Firebase.'
        );
      } else {
        await ensureUserProfile(cred.user);
      }
      return cred.user;
    } catch (err) {
      setAuthError(formatFriendlyFirebaseError(err));
      return null;
    } finally {
      setIsAuthenticating(false);
    }
  }

  async function signOutUser(): Promise<void> {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(formatFriendlyFirebaseError(err));
    }
  }

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      isAuthenticating,
      authError,
      clearAuthError: () => setAuthError(null),
      signInWithGoogle,
      signOutUser,
    }),
    [user, authReady, isAuthenticating, authError]
  );

  return (
    <FirebaseContext.Provider value={value}>
      <AppErrorBoundary>{children}</AppErrorBoundary>
    </FirebaseContext.Provider>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: formatFriendlyFirebaseError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error Boundary capturó un error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4 text-center">
            <h1 className="font-display text-lg font-bold text-slate-900">
              Algo salió mal al cargar el estudio
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
