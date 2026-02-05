
import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { Loader2, Sparkles, Lock } from 'lucide-react';
import { auth, db, APP_ID } from './services/firebase';
import { AppRole, UserProfile } from './types';
import CustomerApp from './components/CustomerApp';
import AdminApp from './components/AdminApp';

const App: React.FC = () => {
  const [role, setRole] = useState<AppRole>('user'); 
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [isAdminLocked, setIsAdminLocked] = useState(true);
  const [adminPassInput, setAdminPassInput] = useState('');
  
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (!user?.uid) return;

    const profileRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'customers', user.uid);
    const unsub = onSnapshot(profileRef, (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data() as UserProfile);
      } else {
        setProfile(null);
      }
      setLoading(false);
    }, (err) => {
      console.error("Profile listen error:", err);
      if (err.message?.includes('offline')) setIsOffline(true);
      setLoading(false);
    });

    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err: any) {
        console.warn("Auth fallback active");
        let localUid = localStorage.getItem('soundarya_local_session_id');
        if (!localUid) {
          localUid = 'local_' + Math.random().toString(36).substring(2, 11);
          localStorage.setItem('soundarya_local_session_id', localUid);
        }
        setUser({ uid: localUid, isMock: true });
      }
    };
    initAuth();
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) setUser(currentUser);
    });
    return () => unsubAuth();
  }, []);

  const handleSimpleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !user) return alert("Please fill all details!");
    try {
      const data: UserProfile = { name, phone, joinedAt: new Date().toISOString() };
      const profileRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'customers', user.uid);
      await setDoc(profileRef, data);
    } catch (err: any) { 
      alert(err.message?.includes('offline') ? "Offline. Check internet." : "Login failed.");
    }
  };

  const toggleRole = () => {
    if (role === 'user') {
      setRole('admin');
      setIsAdminLocked(true);
      setAdminPassInput('');
    } else {
      setRole('user');
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-white space-y-12">
        <div className="relative">
          <div className="absolute inset-0 bg-pink-100 rounded-full blur-[90px] animate-pulse scale-150 opacity-40"></div>
          <Loader2 className="animate-spin text-pink-600 relative z-10" size={64} />
        </div>
        <p className="text-[12px] font-black uppercase tracking-[0.5em] text-slate-400 italic animate-pulse">Soundary Store...</p>
      </div>
    );
  }

  if (!profile && user) {
    return (
      <div className="min-h-screen bg-[#FDF9FA] flex items-center justify-center p-6">
        <div className="bg-white p-10 md:p-16 rounded-[4rem] shadow-2xl w-full max-w-lg border-t-8 border-pink-500 text-center animate-slide-up">
           <div className="w-20 h-20 bg-pink-600 rounded-[2.5rem] flex items-center justify-center text-white mx-auto mb-8 shadow-xl">
             <Sparkles size={40}/>
           </div>
           <div className="mb-10">
              <h2 className="text-4xl font-black text-slate-900 italic uppercase tracking-tighter leading-none">Soundary Store</h2>
              <p className="text-[10px] font-bold text-pink-500 uppercase tracking-[0.4em] mt-2 italic">By Svapra</p>
           </div>
           <form onSubmit={handleSimpleLogin} className="space-y-6">
             <input className="w-full p-7 bg-slate-50 border border-slate-100 rounded-[2.5rem] outline-none font-black text-lg text-slate-800" placeholder="Your Name" value={name} onChange={e => setName(e.target.value)} />
             <input className="w-full p-7 bg-slate-50 border border-slate-100 rounded-[2.5rem] outline-none font-black text-lg text-slate-800" placeholder="Mobile Number" value={phone} onChange={e => setPhone(e.target.value)} />
             <button type="submit" className="w-full py-8 bg-pink-600 text-white font-black rounded-[2.5rem] uppercase tracking-[0.5em] text-[12px] italic shadow-lg active:scale-95 transition-all">Unlock</button>
           </form>
           {isOffline && <p className="mt-6 text-[10px] font-black text-amber-600 uppercase italic">Offline Mode</p>}
        </div>
      </div>
    );
  }

  if (role === 'admin' && isAdminLocked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="bg-slate-900 p-16 rounded-[5rem] shadow-2xl w-full max-w-md border border-slate-800 text-center animate-slide-up">
           <div className="w-24 h-24 bg-slate-800 rounded-[2.5rem] flex items-center justify-center text-pink-500 mx-auto mb-12 shadow-2xl">
             <Lock size={60} />
           </div>
           <h2 className="text-4xl font-black text-white italic tracking-tighter uppercase mb-12 leading-none">Management Vault</h2>
           <input type="password" 
             className="w-full bg-slate-950 border border-slate-800 p-10 rounded-[3rem] text-center text-6xl font-black tracking-[1em] text-white outline-none mb-10" 
             placeholder="XXXX" maxLength={4} value={adminPassInput} onChange={e => setAdminPassInput(e.target.value)} 
           />
           <button onClick={() => adminPassInput === '8430' ? setIsAdminLocked(false) : alert("Pin Incorrect!")} className="w-full py-8 bg-pink-600 text-white font-black rounded-[3rem] shadow-xl uppercase tracking-[0.6em] text-[14px]">Authenticate</button>
           <button onClick={() => setRole('user')} className="mt-14 text-[12px] font-black text-slate-700 uppercase tracking-[0.4em] italic opacity-40">Return to Store</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {role === 'user' && profile ? (
        <CustomerApp user={user} profile={profile} onToggleAdmin={toggleRole} />
      ) : (
        <AdminApp user={user} onExitAdmin={() => setRole('user')} />
      )}
    </div>
  );
};

export default App;
