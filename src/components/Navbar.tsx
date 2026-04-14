import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, User, LogOut, ShieldCheck, UserCircle, Clock, Search } from 'lucide-react';
import { UserProfile, ContactInfo } from '../types';
import { useCart } from '../lib/CartContext';
import { useState, useEffect } from 'react';
import Cart from './Cart';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { store } from '../lib/store';
import { toast } from 'sonner';
import { Order } from '../types';

export default function Navbar({ user }: { user: UserProfile | null }) {
  const navigate = useNavigate();
  const { items, isCartOpen, setIsCartOpen, setIsSearchModalOpen } = useCart();
  const [contactInfo, setContactInfo] = useState<ContactInfo | null>(null);
  const [activeOrderCount, setActiveOrderCount] = useState(0);

  useEffect(() => {
    store.getContact().then(setContactInfo);
    
    if (user) {
      const unsubscribe = store.subscribeUserOrders(user.uid, (orders) => {
        const active = orders.filter(o => 
          !['delivered', 'cancelled', 'picked-up'].includes(o.status)
        );
        setActiveOrderCount(active.length);
      });
      return () => unsubscribe();
    }
  }, [user]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success('Logged out successfully');
      navigate('/');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  return (
    <nav className="bg-white shadow-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center space-x-3 group">
          <div className="w-10 h-10 bg-orange-500 rounded-xl overflow-hidden shadow-lg shadow-orange-100 group-hover:scale-105 transition-transform">
            {contactInfo?.logoUrl ? (
              <img 
                src={contactInfo.logoUrl} 
                alt="Biryani Square Logo" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <img 
                src="https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&q=80&w=100&h=100" 
                alt="Biryani Square Logo" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black text-gray-900 leading-none tracking-tight uppercase">
              {contactInfo?.name?.split(' ')[0] || 'BIRYANI'}
            </span>
            <span className="text-xs font-bold text-orange-500 tracking-[0.2em] leading-none mt-1 uppercase">
              {contactInfo?.name?.split(' ').slice(1).join(' ') || 'SQUARE'}
            </span>
          </div>
        </Link>

        <div className="flex items-center space-x-6">
          {user && (
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => {
                  navigate('/');
                  // Give a small delay for navigation to complete if not on home page
                  setTimeout(() => {
                    const trackingSection = document.getElementById('tracking-section');
                    if (trackingSection) {
                      trackingSection.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      setIsSearchModalOpen(true);
                    }
                  }, 100);
                }}
                className="flex items-center text-gray-600 hover:text-orange-500 transition-colors"
                title="Track Order"
              >
                <Search className="w-5 h-5 mr-1" />
                <span className="hidden lg:inline font-bold">Track</span>
              </button>

              <Link to="/profile" className="flex items-center text-gray-600 hover:text-orange-500 transition-colors relative group">
                <Clock className={`w-5 h-5 mr-1 ${activeOrderCount > 0 ? 'text-orange-500 animate-pulse' : ''}`} />
                <span className="hidden sm:inline font-bold">My Orders</span>
                {activeOrderCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-[8px] font-black rounded-full w-4 h-4 flex items-center justify-center ring-2 ring-white">
                    {activeOrderCount}
                  </span>
                )}
              </Link>
            </div>
          )}

          {(user?.role === 'admin' || user?.role === 'customer-care') && (
            <Link to="/admin" className="flex items-center text-gray-600 hover:text-orange-500 transition-colors">
              <ShieldCheck className="w-5 h-5 mr-1" />
              <span className="hidden sm:inline">{user?.role === 'admin' ? 'Admin' : 'Care'}</span>
            </Link>
          )}

          <button 
            onClick={() => setIsCartOpen(true)}
            className="relative p-2 text-gray-600 hover:text-orange-500 transition-colors"
          >
            <ShoppingCart className="w-6 h-6" />
            {items.length > 0 && (
              <span className="absolute top-0 right-0 bg-orange-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {items.reduce((sum, i) => sum + i.quantity, 0)}
              </span>
            )}
          </button>

          {user ? (
            <div className="flex items-center space-x-4">
              <Link to="/profile" className="hidden sm:flex flex-col items-end hover:text-orange-500 transition-colors group/profile">
                <span className="text-sm font-bold text-gray-900 group-hover/profile:text-orange-500">{user.displayName}</span>
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-widest">{user.role}</span>
              </Link>
              <Link to="/profile" className="p-2 text-orange-500 hover:bg-orange-50 rounded-xl transition-all border border-orange-100 shadow-sm">
                <UserCircle className="w-6 h-6" />
              </Link>
              <button 
                onClick={handleLogout}
                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                title="Logout"
              >
                <LogOut className="w-6 h-6" />
              </button>
            </div>
          ) : (
            <Link 
              to="/login" 
              className="flex items-center space-x-2 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl transition-all shadow-lg shadow-orange-100"
            >
              <User className="w-5 h-5" />
              <span className="font-bold text-sm">Login</span>
            </Link>
          )}
        </div>
      </div>

      {isCartOpen && <Cart isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />}
    </nav>
  );
}
