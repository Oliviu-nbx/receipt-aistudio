/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Auth } from './components/Auth';
import { EmployeeDashboard } from './components/EmployeeDashboard';
import { CompanyDashboard } from './components/CompanyDashboard';
import { Loader2 } from 'lucide-react';
import { Toaster } from 'react-hot-toast';

export default function App() {
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists()) {
            setUserData(userDoc.data());
          } else {
            setUserData(null);
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setUserData(null);
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const handleAuthComplete = async () => {
    if (auth.currentUser) {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        setUserData(userDoc.data());
      }
    }
  };

  if (!isAuthReady) {
    return (
      <div className="liquid-screen min-h-screen flex items-center justify-center p-6 transition-colors">
        <div className="glass-panel-strong rounded-[32px] px-8 py-7 flex items-center gap-4">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <div>
            <p className="glass-kicker">Receipt Scanner</p>
            <p className="text-sm text-on-surface">Preparing your workspace</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !userData) {
    return <Auth onAuthComplete={handleAuthComplete} />;
  }

  if (userData.role === 'owner' || userData.role === 'manager') {
    return (
      <>
        <Toaster
          position="top-center"
          toastOptions={{ className: 'glass-toast' }}
        />
        <CompanyDashboard user={user} userData={userData} />
      </>
    );
  }

  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{ className: 'glass-toast' }}
      />
      <EmployeeDashboard user={user} userData={userData} />
    </>
  );
}
