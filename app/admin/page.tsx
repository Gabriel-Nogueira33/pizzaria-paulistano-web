'use client';

import { useState } from 'react';
import { auth } from '@/lib/firebase';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { LayoutDashboard, LogIn, Mail, Lock, UserPlus } from 'lucide-react';
import Image from 'next/image';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const router = useRouter();

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      router.push('/admin/dashboard');
    } catch (err: any) {
      if (err.code === 'auth/popup-blocked') {
        setError('O popup foi bloqueado. Por favor, autorize popups ou abra em uma nova aba.');
      } else if (err.code === 'auth/cancelled-by-user') {
        setError('Login cancelado.');
      } else {
        setError('Falha na autenticação via Google.');
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      router.push('/admin/dashboard');
    } catch (err: any) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('E-mail ou senha incorretos.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('Este e-mail já está em uso.');
      } else if (err.code === 'auth/weak-password') {
        setError('A senha deve ter pelo menos 6 caracteres.');
      } else if (err.code === 'auth/invalid-email') {
        setError('E-mail inválido.');
      } else {
        setError('Ocorreu um erro. Verifique se o provedor E-mail/Senha está ativo no Firebase.');
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-950">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-zinc-900 border border-zinc-800 p-8 rounded-[32px]"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[#0091FF] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-blue-900/20">
            <LayoutDashboard className="text-white w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Painel do Parceiro</h1>
          <p className="text-zinc-500 text-sm">
            {isRegistering ? 'Crie sua conta administrativa' : 'Acesse para gerenciar seus pedidos'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs rounded-xl text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="space-y-4 mb-8">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-400 ml-1">E-mail</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-zinc-800/50 border border-zinc-700 text-white pl-11 pr-4 py-3 rounded-xl focus:ring-2 focus:ring-[#0091FF] focus:outline-none transition-all"
                placeholder="exemplo@email.com"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-400 ml-1">Senha</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-zinc-800/50 border border-zinc-700 text-white pl-11 pr-4 py-3 rounded-xl focus:ring-2 focus:ring-[#0091FF] focus:outline-none transition-all"
                placeholder="******"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-[#0091FF] text-white font-bold rounded-2xl hover:bg-blue-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? 'Aguarde...' : isRegistering ? <><UserPlus className="w-5 h-5" /> Criar Conta</> : <><LogIn className="w-5 h-5" /> Entrar</>}
          </button>
        </form>

        <div className="relative mb-8">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-800"></div></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-zinc-900 px-2 text-zinc-500">Ou continue com</span></div>
        </div>

        <button 
          onClick={handleGoogleLogin}
          type="button"
          disabled={loading}
          className="w-full py-4 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-zinc-100 transition-colors disabled:opacity-50"
        >
          <Image src="https://picsum.photos/seed/google-logo/40/40" alt="G" width={20} height={20} className="w-5 h-5 rounded-full" /> Google
        </button>

        <p className="mt-8 text-center text-zinc-500 text-sm">
          {isRegistering ? 'Já tem uma conta?' : 'Não tem uma conta?'} {' '}
          <button 
            onClick={() => setIsRegistering(!isRegistering)}
            className="text-[#0091FF] font-bold hover:underline"
          >
            {isRegistering ? 'Fazer Login' : 'Cadastre-se'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
