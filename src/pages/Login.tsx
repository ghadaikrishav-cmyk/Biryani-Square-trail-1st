import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { store } from '../lib/store';
import { toast } from 'sonner';
import { Phone, ArrowRight, MessageSquare, ShieldCheck, User, MapPin, LogIn, UserPlus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, googleProvider } from '../lib/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup } from 'firebase/auth';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  
  // Signup fields
  const [name, setName] = useState('');

  const navigate = useNavigate();

  const ADMIN_PHONE = '+919099925323';
  const ADMIN_EMAIL = 'ghadaikrishav@gmail.com';
  const CUSTOMER_PASSWORD = 'biryanisquare';

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }

    if (mode === 'signup' && !name) {
      toast.error('Name is compulsory for sign up');
      return;
    }

    const formattedPhone = cleanPhone.startsWith('91') ? `+${cleanPhone}` : `+91${cleanPhone}`;

    if (formattedPhone === ADMIN_PHONE) {
      toast.error('Admin login via phone is disabled for security. Please use Google Login.');
      return;
    }

    setLoading(true);
    try {
      const virtualEmail = `${cleanPhone}@whatsapp.com`;

      if (mode === 'login') {
        try {
          await signInWithEmailAndPassword(auth, virtualEmail, CUSTOMER_PASSWORD);
        } catch (err: any) {
          if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
            toast.info('Number not registered. Please sign up.');
            setMode('signup');
            setLoading(false);
            return;
          }
          throw err;
        }
      } else {
        // Signup mode
        try {
          await createUserWithEmailAndPassword(auth, virtualEmail, CUSTOMER_PASSWORD);
        } catch (err: any) {
          if (err.code === 'auth/email-already-in-use') {
            toast.info('Account already exists. Logging you in...');
            await signInWithEmailAndPassword(auth, virtualEmail, CUSTOMER_PASSWORD);
          } else {
            throw err;
          }
        }
      }

      const firebaseUser = auth.currentUser;
      if (!firebaseUser) throw new Error('Failed to authenticate');

      let userProfile = await store.getUser(firebaseUser.uid);
      
      if (!userProfile) {
        userProfile = {
          uid: firebaseUser.uid,
          email: virtualEmail,
          displayName: mode === 'signup' ? name : `User ${cleanPhone.slice(-4)}`,
          phoneNumber: formattedPhone,
          role: 'customer',
          createdAt: new Date().toISOString()
        };
      } else {
        userProfile.phoneNumber = formattedPhone;
        if (mode === 'signup') {
          userProfile.displayName = name;
        }
        if (userProfile.role === 'admin') userProfile.role = 'customer';
      }

      await store.saveUser(userProfile);
      toast.success(mode === 'login' ? 'Logged in successfully!' : 'Account created successfully!');
      navigate('/');
    } catch (error: any) {
      console.error('Auth Error:', error);
      toast.error(error.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAdminLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;

      if (user.email !== ADMIN_EMAIL) {
        toast.error('Unauthorized. Only the owner can login as admin.');
        await auth.signOut();
        return;
      }

      const userProfile = {
        uid: user.uid,
        email: user.email!,
        displayName: user.displayName || 'Admin',
        role: 'admin' as const,
        createdAt: new Date().toISOString()
      };

      await store.saveUser(userProfile);
      toast.success('Admin logged in successfully!');
      navigate('/admin');
    } catch (error: any) {
      console.error('Admin Login Error:', error);
      const errorMessage = error.message || 'Unknown error';
      if (errorMessage.includes('auth/unauthorized-domain')) {
        toast.error('Domain not authorized in Firebase. Please add your website URL to Firebase Console > Auth > Settings > Authorized Domains.');
      } else {
        toast.error(`Failed to login as admin: ${errorMessage}`);
      }
    } finally {
      setAdminLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8 mb-12 px-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-8 rounded-[2.5rem] shadow-2xl border border-gray-100 text-center"
      >
        <div className="w-20 h-20 bg-orange-500 rounded-3xl flex items-center justify-center text-white mx-auto mb-6 shadow-lg shadow-orange-200">
          <img 
            src="https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&q=80&w=200&h=200" 
            alt="Biryani Square Logo" 
            className="w-full h-full object-cover rounded-3xl"
            referrerPolicy="no-referrer"
          />
        </div>
        
        <h2 className="text-3xl font-black text-gray-900 mb-2">
          {mode === 'login' ? 'Welcome Back' : 'Create Account'}
        </h2>
        <p className="text-gray-500 mb-8 font-medium">
          {mode === 'login' ? 'Login to your account' : 'Join Biryani Square today'}
        </p>

        {/* Mode Toggle */}
        <div className="flex p-1 bg-gray-100 rounded-2xl mb-8">
          <button
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center space-x-2 ${
              mode === 'login' ? 'bg-white text-orange-500 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Login</span>
          </button>
          <button
            onClick={() => setMode('signup')}
            className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center space-x-2 ${
              mode === 'signup' ? 'bg-white text-orange-500 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Sign Up</span>
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-4 text-left">
          <AnimatePresence mode="wait">
            {mode === 'signup' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-4 overflow-hidden"
              >
                <div>
                  <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">Full Name *</label>
                  <div className="relative">
                    <User className="absolute left-4 top-4 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      required={mode === 'signup'}
                      className="w-full pl-12 pr-4 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-orange-500 outline-none transition-all font-bold"
                      placeholder="John Doe"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2 ml-1">WhatsApp Number *</label>
            <div className="relative">
              <Phone className="absolute left-4 top-4 w-5 h-5 text-gray-400" />
              <input
                type="tel"
                required
                className="w-full pl-12 pr-4 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-orange-500 outline-none transition-all font-bold"
                placeholder="90999 25323"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || adminLoading}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black py-4 rounded-2xl transition-all flex items-center justify-center space-x-2 disabled:opacity-50 shadow-xl shadow-orange-200"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              <>
                <span>{mode === 'login' ? 'Continue to Order' : 'Create Account'}</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-gray-100">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Admin Access Only</p>
          <button
            onClick={handleAdminGoogleLogin}
            disabled={loading || adminLoading}
            className="w-full bg-white hover:bg-gray-50 text-gray-700 font-bold py-4 rounded-2xl border border-gray-200 transition-all flex items-center justify-center space-x-3 shadow-sm disabled:opacity-50"
          >
            {adminLoading ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-orange-500"></div>
            ) : (
              <>
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <span>Login as Owner (Google)</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
