import React, { useState, useEffect } from 'react';
import { store } from '../lib/store';
import { Order, UserProfile } from '../types';
import { formatPrice } from '../lib/utils';
import { motion } from 'motion/react';
import { ShoppingBag, Clock, MapPin, Phone, User, ChevronRight } from 'lucide-react';

export default function Profile({ user }: { user: UserProfile | null }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setLoading(true);
      const unsubscribe = store.subscribeOrders((allOrders) => {
        const userOrders = allOrders.filter(o => o.customerId === user.uid);
        setOrders(userOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      setLoading(false);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <User className="w-16 h-16 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-900">Please login to view your profile</h2>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* Profile Header */}
      <section className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 flex flex-col md:flex-row items-center gap-8">
        <div className="w-24 h-24 bg-orange-100 rounded-full flex items-center justify-center text-orange-500 border-4 border-orange-50">
          <User className="w-12 h-12" />
        </div>
        <div className="flex-1 text-center md:text-left space-y-2">
          <h1 className="text-3xl font-bold text-gray-900">{user.displayName}</h1>
          <p className="text-gray-500">{user.email}</p>
          <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2">
            <span className="px-4 py-1 bg-orange-50 text-orange-600 rounded-full text-sm font-bold capitalize">
              {user.role}
            </span>
            {user.phoneNumber && (
              <span className="flex items-center text-sm text-gray-500">
                <Phone className="w-4 h-4 mr-1" />
                {user.phoneNumber}
              </span>
            )}
          </div>
          {user.address && (
            <div className="flex items-start justify-center md:justify-start text-sm text-gray-500 mt-2">
              <MapPin className="w-4 h-4 mr-2 mt-0.5 text-orange-500" />
              <span className="text-left">
                {user.address.houseNumber}, {user.address.societyName}, {user.address.addressLine1}
                {user.address.addressLine2 && `, ${user.address.addressLine2}`}
                <br />
                {user.address.city} - {user.address.pincode}
              </span>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4 w-full md:w-auto">
          <div className="bg-orange-50 p-4 rounded-2xl text-center">
            <p className="text-2xl font-black text-orange-600">{orders.length}</p>
            <p className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">Orders</p>
          </div>
          <div className="bg-green-50 p-4 rounded-2xl text-center">
            <p className="text-2xl font-black text-green-600">
              {formatPrice(orders.reduce((sum, o) => sum + o.totalAmount, 0)).replace('₹', '')}
            </p>
            <p className="text-[10px] font-bold text-green-400 uppercase tracking-widest">Spent (₹)</p>
          </div>
        </div>
      </section>

      {/* Order History */}
      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center space-x-2">
          <ShoppingBag className="w-6 h-6 text-orange-500" />
          <span>Your Order History</span>
        </h2>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-32 bg-gray-100 animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white p-12 rounded-3xl text-center border border-dashed border-gray-200">
            <p className="text-gray-500 text-lg">You haven't placed any orders yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <motion.div 
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-3">
                      <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded">#{order.id.slice(-6)}</span>
                      <span className={`text-xs font-bold px-2 py-1 rounded capitalize ${
                        order.status === 'delivered' ? 'bg-green-100 text-green-600' :
                        order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                        'bg-orange-100 text-orange-600'
                      }`}>
                        {order.status.replace(/-/g, ' ')}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-gray-900">
                      {order.items.map(i => `${i.name} x${i.quantity}`).join(', ')}
                    </p>
                    <p className="text-xs text-gray-400">
                      {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Total Paid</p>
                    <p className="text-xl font-bold text-orange-500">{formatPrice(order.totalAmount)}</p>
                  </div>
                </div>

                {/* Tracking Timeline */}
                <div className="py-4 border-t border-gray-50 flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-hide">
                  {['pending', 'accepted', 'preparing', order.deliveryType === 'delivery' ? 'out-for-delivery' : 'ready-for-pickup', order.deliveryType === 'delivery' ? 'delivered' : 'picked-up'].map((status, idx, arr) => {
                    const isCompleted = arr.indexOf(order.status) >= idx && order.status !== 'cancelled';
                    const isCurrent = order.status === status;
                    
                    return (
                      <React.Fragment key={status}>
                        <div className="flex flex-col items-center min-w-[70px]">
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[8px] ${
                            isCompleted ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-400'
                          } ${isCurrent ? 'ring-4 ring-orange-100 animate-pulse' : ''}`}>
                            {isCompleted ? '✓' : idx + 1}
                          </div>
                          <span className={`text-[8px] mt-1 font-bold whitespace-nowrap capitalize ${
                            isCompleted ? 'text-orange-500' : 'text-gray-400'
                          }`}>
                            {status.replace(/-/g, ' ')}
                          </span>
                        </div>
                        {idx < arr.length - 1 && (
                          <div className={`h-[1px] w-6 min-w-[15px] -mt-4 ${
                            arr.indexOf(order.status) > idx ? 'bg-orange-500' : 'bg-gray-100'
                          }`} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-gray-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center text-sm text-gray-500">
                    <MapPin className="w-4 h-4 mr-2 text-gray-400" />
                    <span className="line-clamp-1">{order.address}</span>
                  </div>
                  {order.trackingLink && order.status === 'out-for-delivery' && (
                    <a 
                      href={order.trackingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-orange-500 font-bold flex items-center hover:underline"
                    >
                      Track Delivery <ChevronRight className="w-4 h-4 ml-1" />
                    </a>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
