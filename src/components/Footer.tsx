import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Twitter, Mail, Phone, MapPin } from 'lucide-react';
import { store } from '../lib/store';
import { ContactInfo } from '../types';

export default function Footer() {
  const [contact, setContact] = useState<ContactInfo>(store.getContact());

  useEffect(() => {
    // Poll for changes or use a simple interval to keep it updated if needed
    // In a real app we might use a context or event emitter
    const interval = setInterval(() => {
      setContact(store.getContact());
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <footer className="bg-white border-t border-gray-100 pt-16 pb-8">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Brand Section */}
          <div className="space-y-6">
            <Link to="/" className="flex items-center space-x-3 group">
              <div className="w-10 h-10 bg-orange-500 rounded-xl overflow-hidden shadow-lg shadow-orange-100 group-hover:scale-105 transition-transform">
                <img 
                  src="https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&q=80&w=100&h=100" 
                  alt="Biryani Square Logo" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-black text-gray-900 leading-none tracking-tight">BIRYANI</span>
                <span className="text-xs font-bold text-orange-500 tracking-[0.2em] leading-none mt-1">SQUARE</span>
              </div>
            </Link>
            <p className="text-gray-500 leading-relaxed">
              Welcome to our online food delivery store, where every bite is a celebration of flavor! 
              Indulge in our mouthwatering chicken specialties, including aromatic Chicken Curry, 
              fragrant Chicken Biryani, satisfying Chicken Kathi Roll, crispy Pokhara, and creamy 
              Butter Chicken. Each dish is expertly crafted to satisfy your cravings and elevate 
              your dining experience.
            </p>
            <div className="flex items-center space-x-4">
              <a href="#" className="w-10 h-10 bg-gray-50 rounded-full flex items-center justify-center text-gray-400 hover:bg-orange-500 hover:text-white transition-all">
                <Facebook className="w-5 h-5" />
              </a>
              <a href="#" className="w-10 h-10 bg-gray-50 rounded-full flex items-center justify-center text-gray-400 hover:bg-orange-500 hover:text-white transition-all">
                <Instagram className="w-5 h-5" />
              </a>
              <a href="#" className="w-10 h-10 bg-gray-50 rounded-full flex items-center justify-center text-gray-400 hover:bg-orange-500 hover:text-white transition-all">
                <Twitter className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-lg font-bold text-gray-900 mb-6">Quick Links</h4>
            <ul className="space-y-4">
              <li><Link to="/" className="text-gray-500 hover:text-orange-500 transition-colors">Home</Link></li>
              <li><Link to="/profile" className="text-gray-500 hover:text-orange-500 transition-colors">My Profile</Link></li>
              <li><Link to="/admin" className="text-gray-500 hover:text-orange-500 transition-colors">Admin Dashboard</Link></li>
              <li><a href="#" className="text-gray-500 hover:text-orange-500 transition-colors">Privacy Policy</a></li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-lg font-bold text-gray-900 mb-6">Contact Us</h4>
            <ul className="space-y-4">
              <li className="flex items-start space-x-3 text-gray-500">
                <MapPin className="w-5 h-5 text-orange-500 shrink-0" />
                <span>{contact.address}</span>
              </li>
              <li className="flex items-center space-x-3 text-gray-500">
                <Phone className="w-5 h-5 text-orange-500 shrink-0" />
                <span>{contact.phone}</span>
              </li>
              <li className="flex items-center space-x-3 text-gray-500">
                <Mail className="w-5 h-5 text-orange-500 shrink-0" />
                <span>{contact.email}</span>
              </li>
            </ul>
          </div>

          {/* FSSAI Section */}
          <div className="space-y-6">
            <h4 className="text-lg font-bold text-gray-900 mb-6">Safety & Quality</h4>
            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 flex flex-col items-center text-center space-y-3">
              <img 
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/FSSAI_logo.svg/1200px-FSSAI_logo.svg.png" 
                alt="FSSAI Logo" 
                className="h-12 object-contain"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="text-[10px] uppercase font-bold text-gray-400 tracking-widest">License No.</p>
                <p className="text-sm font-black text-gray-700">20723002000239</p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-gray-100 text-center">
          <p className="text-gray-400 text-sm">
            © {new Date().getFullYear()} BIRYANI SQUARE. All rights reserved. Crafted with love for foodies.
          </p>
        </div>
      </div>
    </footer>
  );
}
