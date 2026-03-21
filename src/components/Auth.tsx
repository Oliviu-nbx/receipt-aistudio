import React, { useState } from 'react';
import { auth, db } from '../firebase';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { Building, User, Loader2, LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from '../i18n';

interface AuthProps {
  onAuthComplete: () => void;
}

const COUNTRIES = [
  { code: 'US', name: 'United States', taxRate: 0, language: 'English' },
  { code: 'UK', name: 'United Kingdom', taxRate: 20, language: 'English' },
  { code: 'DE', name: 'Germany', taxRate: 19, language: 'German' },
  { code: 'FR', name: 'France', taxRate: 20, language: 'French' },
  { code: 'RO', name: 'Romania', taxRate: 19, language: 'Romanian' },
  { code: 'CA', name: 'Canada', taxRate: 5, language: 'English' },
  { code: 'AU', name: 'Australia', taxRate: 10, language: 'English' },
];

export function Auth({ onAuthComplete }: AuthProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'login' | 'setup'>('login');
  const [isLoginMode, setIsLoginMode] = useState(true);
  
  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // Setup Form State
  const [companyName, setCompanyName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0].code);

  const handleAuthSuccess = async (user: any, isNewUser: boolean) => {
    // Check if user exists in Firestore
    const userDocRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
      // User exists, proceed to app
      onAuthComplete();
    } else {
      // Check if they have a pending invitation
      const invitationsRef = collection(db, 'invitations');
      const q = query(invitationsRef, where('email', '==', user.email));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        // Found an invitation, enroll as employee
        const inviteDoc = querySnapshot.docs[0];
        const inviteData = inviteDoc.data();

        await setDoc(userDocRef, {
          uid: user.uid,
          email: user.email,
          name: user.displayName || name || 'Employee',
          role: 'employee',
          companyId: inviteData.companyId,
          createdAt: new Date().toISOString()
        });
        
        // Delete the invitation
        await deleteDoc(inviteDoc.ref);
        
        onAuthComplete();
      } else {
        // No invitation, ask to create a company
        setStep('setup');
      }
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    if (!isLoginMode && !name) return;

    setIsLoading(true);
    setError(null);
    try {
      if (isLoginMode) {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await handleAuthSuccess(result.user, false);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await handleAuthSuccess(result.user, true);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      setError(err.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await handleAuthSuccess(result.user, false);
    } catch (err: any) {
      console.error('Auth error:', err);
      setError(err.message || 'Failed to sign in');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !auth.currentUser) return;

    setIsLoading(true);
    setError(null);
    try {
      const user = auth.currentUser;
      const companyId = Math.random().toString(36).substring(2, 15);
      const countryData = COUNTRIES.find(c => c.code === selectedCountry) || COUNTRIES[0];

      // Create company
      await setDoc(doc(db, 'companies', companyId), {
        id: companyId,
        name: companyName,
        ownerId: user.uid,
        country: countryData.name,
        taxRate: countryData.taxRate,
        language: countryData.language,
        createdAt: new Date().toISOString()
      });

      // Create user profile
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: user.email,
        name: user.displayName || name || 'Owner',
        role: 'owner',
        companyId: companyId,
        createdAt: new Date().toISOString()
      });

      onAuthComplete();
    } catch (err: any) {
      console.error('Setup error:', err);
      setError(err.message || 'Failed to create company');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="liquid-screen min-h-screen flex items-center justify-center p-4 sm:p-8 transition-colors">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-modal rounded-[32px] p-8 sm:p-10 w-full max-w-md"
      >
        <div className="text-center mb-8">
          <span className="glass-chip px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-primary mb-5">
            Liquid Workspace
          </span>
          <div className="w-[4.5rem] h-[4.5rem] glass-panel rounded-[28px] text-primary flex items-center justify-center mx-auto mb-4 shadow-none">
            <Building className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-headline font-extrabold text-on-surface">{t('app.title')}</h1>
          <p className="glass-muted mt-2">{t('app.subtitle')}</p>
        </div>

        {error && (
          <div className="glass-alert glass-alert-danger mb-6 p-4 text-sm">
            {error}
          </div>
        )}

        {step === 'login' ? (
          <div className="space-y-6">
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {!isLoginMode && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('auth.fullName')}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="glass-input px-4 py-3"
                    placeholder="John Doe"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('auth.email')}</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="glass-input px-4 py-3"
                    placeholder="you@example.com"
                  />
                </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('auth.password')}</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="glass-input px-4 py-3"
                    placeholder="••••••••"
                  />
                </div>
              <button
                type="submit"
                disabled={isLoading}
                className="glass-button-primary w-full px-6 py-3.5 disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLoginMode ? t('auth.signIn') : t('auth.createAccount'))}
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/40 dark:border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-3 py-1 glass-chip text-xs font-medium text-on-surface-variant">{t('auth.orContinueWith')}</span>
              </div>
            </div>

            <button
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="glass-button w-full px-6 py-3.5 disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Google
            </button>

            <p className="text-center text-sm text-gray-600 dark:text-gray-400">
              {isLoginMode ? t('auth.noAccount') : t('auth.hasAccount')}
              <button 
                onClick={() => setIsLoginMode(!isLoginMode)}
                className="ml-1 text-primary font-semibold hover:opacity-80"
              >
                {isLoginMode ? t('auth.signUp') : t('auth.logIn')}
              </button>
            </p>
          </div>
        ) : (
          <form onSubmit={handleCreateCompany} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('auth.companyName')}
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="glass-input px-4 py-3"
                placeholder="Acme Corp"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('auth.country')}
              </label>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="glass-select px-4 py-3"
              >
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {t('auth.taxHint')}
              </p>
            </div>
            <button
              type="submit"
              disabled={isLoading || !companyName.trim()}
              className="glass-button-primary w-full px-6 py-3.5 disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : t('auth.createCompany')}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
