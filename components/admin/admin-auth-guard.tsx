'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { onIdTokenChanged } from 'firebase/auth';
import { ShieldCheck } from 'lucide-react';
import { auth } from '@/lib/firebase';
import {
  getAdminSession,
  refreshAdminSessionCookie,
  signOutAdmin,
  type AdminSession,
} from '@/lib/admin-auth';

interface AdminAuthGuardProps {
  children: (context: {
    session: AdminSession;
    logout: () => Promise<void>;
  }) => ReactNode;
}

export default function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // A sessão legada (só localStorage, sem usuário Firebase) não é mais
    // válida: exige usuário autenticado no Firebase Auth e sessão com o
    // mesmo uid. Renova o cookie HttpOnly quando o ID token é atualizado.
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const storedSession = getAdminSession();
      if (!user || !storedSession || storedSession.uid !== user.uid) {
        await signOutAdmin();
        router.replace(`/admin/login?next=${encodeURIComponent(pathname || '/admin/dashboard')}`);
        return;
      }
      await refreshAdminSessionCookie();
      setSession(storedSession);
      setChecking(false);
    });
    return () => unsubscribe();
  }, [pathname, router]);

  const handleLogout = async () => {
    await signOutAdmin();
    router.replace('/admin/login');
  };

  if (checking || !session) {
    return (
      <div className="min-h-screen bg-[#FFFDFB] flex flex-col items-center justify-center gap-3 text-[#2D1B14]">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#ED1C24] flex items-center justify-center animate-pulse">
          <ShieldCheck size={24} />
        </div>
        <p className="text-xs font-black uppercase tracking-widest text-gray-400">
          Verificando sessão do lojista...
        </p>
      </div>
    );
  }

  return <>{children({ session, logout: handleLogout })}</>;
}
