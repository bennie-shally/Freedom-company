/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot, getDocFromServer } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/errorHandlers';
import { CountryCode, UserData } from '../types';
import { CountryInfo, getCountryInfo } from '../lib/countries';

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'settings', 'global'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

interface AuthContextType {
  user: FirebaseUser | null;
  userData: UserData | null;
  loading: boolean;
  isAdmin: boolean;
  userCountry: CountryCode;
  countryInfo: CountryInfo;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  userData: null,
  loading: true,
  isAdmin: false,
  userCountry: 'PH',
  countryInfo: getCountryInfo('PH'),
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    testConnection();
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setUserData(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!user) return;

    const userPath = `users/${user.uid}`;
    const unsubscribeUserDoc = onSnapshot(
      doc(db, 'users', user.uid),
      (docSnap) => {
        setLoading(false);
        if (docSnap.exists()) {
          setUserData(docSnap.data() as UserData);
        } else {
          console.warn('User document not found in database.');
          setUserData(null);
        }
      },
      (error) => {
        console.error('Database connection error:', error);
        handleFirestoreError(error, OperationType.GET, userPath);
        setLoading(false);
      }
    );

    return () => unsubscribeUserDoc();
  }, [user]);

  const isAdmin =
    userData?.role === 'admin' ||
    user?.email?.toLowerCase() === 'btechtools.ng@gmail.com';
  const countryInfo = getCountryInfo(userData?.country || userData?.currency || 'PH');
  const userCountry = countryInfo.code;

  return (
    <AuthContext.Provider value={{ user, userData, loading, isAdmin, userCountry, countryInfo }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
