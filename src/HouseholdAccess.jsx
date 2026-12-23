import React, { useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';

export default function HouseholdAccess({ auth, db, appId, children }) {
  const [account, setAccount] = useState(null);
  const [member, setMember] = useState(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopMembershipWatch;
    const stopAuthWatch = onAuthStateChanged(auth, (user) => {
      stopMembershipWatch?.();
      setMember(null);
      setAccount(user && !user.isAnonymous ? user : null);
      setError('');
      setChecking(Boolean(user && !user.isAnonymous));
      if (!user || user.isAnonymous) return;

      const membership = doc(db, 'artifacts', appId, 'members', user.uid);
      stopMembershipWatch = onSnapshot(membership, { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache) return;
        setMember(snapshot.exists() ? user : null);
        setError(snapshot.exists() ? '' : 'This account does not have household access.');
        setChecking(false);
      }, (watchError) => {
        setMember(null);
        setError(watchError.code === 'permission-denied'
          ? 'This account does not have household access.'
          : 'Household access could not be checked. Try signing in again.');
        setChecking(false);
      });
    });
    return () => {
      stopMembershipWatch?.();
      stopAuthWatch();
    };
  }, [auth, db, appId]);

  async function changeAccount() {
    setBusy(true);
    setError('');
    try {
      if (account) {
        await signOut(auth);
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithPopup(auth, provider);
      }
    } catch (authError) {
      if (authError.code !== 'auth/popup-closed-by-user') {
        setError(account ? 'Sign-out failed. Try again.' : 'Google sign-in failed. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {member && children(member, changeAccount)}
      {(!member || error) && (
        <main className={member ? 'fixed bottom-24 left-4 right-4 z-50' : 'min-h-screen flex items-center justify-center p-6'}>
          <div className="glass-surface glass-card w-full max-w-sm p-6">
            {!member && <h1 className="mb-3 text-xl font-bold">Grocery app</h1>}
            {error && <p role="alert" className="mb-3">{error}</p>}
            {checking && <p role="status">Checking household access…</p>}
            {!member && (!checking || account) && (
              <button type="button" className="glass-primary rounded-xl px-4 py-2" disabled={busy} onClick={changeAccount}>
                {account ? 'Sign out' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </main>
      )}
    </>
  );
}
