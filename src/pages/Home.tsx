import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { store } from '../lib/store';
import { Category, HeroSlide, MenuItem, UserProfile, Order } from '../types';
import MenuItemCard from '../components/MenuItemCard';
import { Search, Filter, Clock, CheckCircle, Truck, ExternalLink, ChevronDown, ChevronUp, MapPin, UtensilsCrossed, XCircle, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatPrice } from '../lib/utils';
import { toast } from 'sonner';
import { OrderId } from '../components/OrderId';

import { useCart } from '../lib/CartContext';

export default function Home({ user }: { user: UserProfile | null }) {
  const navigate = useNavigate();
  const { isCartOpen: isCartGlobalOpen, isSearchModalOpen, setIsSearchModalOpen } = useCart();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'non-veg' | 'egg'>('all');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [contactInfo, setContactInfo] = useState<any>(null);

  const handleTrackOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!trackOrderId.trim()) return;

    const orders = await store.getOrders();
    const order = orders.find(o => 
      o.id.toLowerCase() === trackOrderId.toLowerCase() || 
      o.id.slice(-4).toLowerCase() === trackOrderId.toLowerCase() ||
      o.id.slice(-6).toLowerCase() === trackOrderId.toLowerCase()
    );
    
    if (order) {
      setTrackedOrder(order);
      setIsTrackModalOpen(true);
    } else {
      toast.error('Order not found. Please check the ID.');
    }
  };

  useEffect(() => {
    setLoading(true);

    // Subscribe to Menu Items
    const unsubscribeMenu = store.subscribeMenu((items) => {
      setMenuItems(items);
      setLoading(false);
    });

    // Subscribe to Hero Slides
    const unsubscribeSlides = store.subscribeHeroSlides((slides) => {
      setHeroSlides(slides);
    });

    // Subscribe to Categories
    const unsubscribeCategories = store.subscribeCategories((cats) => {
      setCategories(cats);
    });

    // Subscribe to Contact Info
    const unsubscribeContact = store.subscribeContactInfo((contact) => {
      setContactInfo(contact);
    });

    // Subscribe to Orders if user is logged in
    let unsubscribeOrders: (() => void) | undefined;
    if (user) {
      unsubscribeOrders = store.subscribeUserOrders(user.uid, (userOrders) => {
        setMyOrders(userOrders);
      });
    }

    return () => {
      unsubscribeMenu();
      unsubscribeSlides();
      unsubscribeCategories();
      unsubscribeContact();
      if (unsubscribeOrders) unsubscribeOrders();
    };
  }, [user]);

  useEffect(() => {
    if (heroSlides.length > 0) {
      const timer = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % heroSlides.length);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [heroSlides]);

  const filteredItems = menuItems.filter(item => {
    // Check if the item's category is available
    const categoryObj = categories.find(c => c.name === item.category && !c.parentId);
    const isCategoryAvailable = categoryObj ? categoryObj.isAvailable : true;

    // Check if the item's subcategory is available (if applicable)
    let isSubCategoryAvailable = true;
    if (item.subCategory) {
      const subCatObj = categories.find(c => c.name === item.subCategory && c.parentId === categoryObj?.id);
      if (subCatObj) isSubCategoryAvailable = subCatObj.isAvailable;
    }

    // Item must be available AND its category must be available AND its subcategory must be available
    if (!item.isAvailable || !isCategoryAvailable || !isSubCategoryAvailable) return false;

    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDietary = dietaryFilter === 'all' || item.dietaryType === dietaryFilter;
    return matchesCategory && matchesSearch && matchesDietary;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Track Order Modal */}
      <AnimatePresence>
        {isTrackModalOpen && trackedOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTrackModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b flex items-center justify-between bg-orange-500 text-white">
                <div className="flex items-center space-x-3">
                  <Clock className="w-6 h-6" />
                  <h3 className="text-xl font-bold flex items-center">
                    Track Order <span className="ml-2"><OrderId id={trackedOrder.id} highlightClass="text-orange-200" /></span>
                  </h3>
                </div>
                <button onClick={() => setIsTrackModalOpen(false)} className="p-2 hover:bg-white/20 rounded-full transition-colors">
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              
              <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Status</p>
                    <p className="text-lg font-black text-orange-500 capitalize">{trackedOrder.status.replace(/-/g, ' ')}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Total Amount</p>
                    <p className="text-lg font-black text-gray-900">{formatPrice(trackedOrder.totalAmount)}</p>
                  </div>
                </div>

                {/* Horizontal Tracking Path */}
                <div className="py-4">
                  <div className="flex items-center justify-between relative">
                    <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-gray-100 rounded-full" />
                    {(trackedOrder.deliveryType === 'delivery' ? [
                      { status: 'pending', label: 'Pending' },
                      { status: 'accepted', label: 'Accepted' },
                      { status: 'preparing', label: 'Preparing' },
                      { status: 'out-for-delivery', label: 'On Way' },
                      { status: 'delivered', label: 'Delivered' }
                    ] : [
                      { status: 'pending', label: 'Pending' },
                      { status: 'accepted', label: 'Accepted' },
                      { status: 'preparing', label: 'Preparing' },
                      { status: 'ready-for-pickup', label: 'Ready' },
                      { status: 'picked-up', label: 'Picked' }
                    ]).map((step, idx, arr) => {
                      const isCompleted = arr.findIndex(s => s.status === trackedOrder.status) >= idx;
                      const isCurrent = trackedOrder.status === step.status;
                      
                      return (
                        <div key={step.status} className="relative z-10 flex flex-col items-center">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 ${
                            isCompleted ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'bg-white text-gray-300 border-2 border-gray-100'
                          } ${isCurrent ? 'ring-4 ring-orange-100 scale-110' : ''}`}>
                            {isCompleted ? <CheckCircle className="w-5 h-5" /> : <span className="text-xs font-bold">{idx + 1}</span>}
                          </div>
                          <span className={`text-[8px] mt-2 font-black uppercase tracking-tighter whitespace-nowrap ${
                            isCompleted ? 'text-orange-600' : 'text-gray-400'
                          }`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                    <div 
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-orange-500 rounded-full transition-all duration-1000"
                      style={{ 
                        width: `${(Math.max(0, (trackedOrder.deliveryType === 'delivery' ? 
                          ['pending', 'accepted', 'preparing', 'out-for-delivery', 'delivered'] : 
                          ['pending', 'accepted', 'preparing', 'ready-for-pickup', 'picked-up']
                        ).indexOf(trackedOrder.status))) / 4 * 100}%` 
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-100">
                  <div className="flex items-start text-sm text-gray-600">
                    <MapPin className="w-4 h-4 mr-2 text-orange-500 mt-1 shrink-0" />
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase font-bold">
                        {trackedOrder.deliveryType === 'pickup' && ['ready-for-pickup', 'picked-up'].includes(trackedOrder.status) 
                          ? 'Pickup Address' 
                          : trackedOrder.deliveryType === 'pickup' ? 'Restaurant Address' : 'Delivery Address'}
                      </p>
                      <p className="font-medium">
                        {trackedOrder.deliveryType === 'pickup' 
                          ? (contactInfo?.address || 'J2/504 The Meadows, (Inside Meadows Campus) Shantigram, Ahmedabad, 382421')
                          : trackedOrder.address}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Order Items</p>
                    {trackedOrder.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="text-gray-700">{item.name} x{item.quantity}</span>
                        <span className="font-bold">{formatPrice(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {trackedOrder.trackingLink && trackedOrder.status === 'out-for-delivery' && (
                  <a 
                    href={trackedOrder.trackingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full bg-orange-500 text-white py-4 rounded-2xl font-bold flex items-center justify-center space-x-2 hover:bg-orange-600 transition-all shadow-lg shadow-orange-100"
                  >
                    <Truck className="w-5 h-5" />
                    <span>Track on Live Map</span>
                  </a>
                )}
              </div>
              
              <div className="p-6 bg-gray-50 border-t">
                <button 
                  onClick={() => setIsTrackModalOpen(false)}
                  className="w-full py-3 text-gray-500 font-bold hover:text-gray-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Active Orders Tracking Section */}
      {user && myOrders.some(o => !['delivered', 'cancelled', 'picked-up'].includes(o.status)) && (
        <section id="tracking-section" className="space-y-6 scroll-mt-24">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900 flex items-center space-x-2">
              <Clock className="w-6 h-6 text-orange-500" />
              <span>{myOrders.some(o => !['delivered', 'cancelled', 'picked-up'].includes(o.status)) ? 'Track Your Orders' : 'Your Orders'}</span>
            </h2>
            <div className="flex items-center space-x-4">
              <form onSubmit={handleTrackOrder} className="hidden md:flex items-center bg-white border border-gray-200 rounded-xl px-3 py-1 focus-within:border-orange-500 transition-all">
                <Search className="w-4 h-4 text-gray-400 mr-2" />
                <input 
                  type="text" 
                  placeholder="Track by Order ID..." 
                  className="text-xs outline-none w-32"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                />
                <button type="submit" className="text-[10px] font-bold text-orange-500 hover:text-orange-600 ml-2">Track</button>
              </form>
              {myOrders.length > 0 && (
                <button 
                  onClick={() => navigate('/profile')}
                  className="text-sm font-bold text-orange-500 hover:underline flex items-center"
                >
                  View History <ChevronRight className="w-4 h-4 ml-1" />
                </button>
              )}
            </div>
          </div>
          
          {myOrders.length === 0 ? (
            <div className="bg-white p-8 rounded-3xl text-center border border-dashed border-gray-200 space-y-4">
              <p className="text-gray-500">You haven't placed any orders yet.</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button 
                  onClick={() => {
                    const element = document.getElementById('menu-grid');
                    if (element) element.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-orange-500 font-bold hover:underline"
                >
                  Order something delicious!
                </button>
                <div className="h-4 w-[1px] bg-gray-200 hidden sm:block" />
                <form onSubmit={handleTrackOrder} className="flex items-center bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 focus-within:border-orange-500 transition-all">
                  <input 
                    type="text" 
                    placeholder="Track by Order ID" 
                    className="text-sm outline-none bg-transparent w-40"
                    value={trackOrderId}
                    onChange={(e) => setTrackOrderId(e.target.value)}
                  />
                  <button type="submit" className="text-sm font-bold text-orange-500 ml-2">Track</button>
                </form>
              </div>
            </div>
          ) : myOrders.filter(o => !['delivered', 'cancelled', 'picked-up'].includes(o.status)).length === 0 ? (
            <div className="bg-white p-8 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-6 border border-gray-100 shadow-sm">
              <div className="flex items-center space-x-4">
                <div className="p-3 bg-green-50 text-green-600 rounded-xl">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">No active orders</p>
                  <p className="text-xs text-gray-500">Your last order was delivered successfully.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <form onSubmit={handleTrackOrder} className="flex items-center bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 focus-within:border-orange-500 transition-all">
                  <input 
                    type="text" 
                    placeholder="Track by Order ID" 
                    className="text-xs outline-none bg-transparent w-32"
                    value={trackOrderId}
                    onChange={(e) => setTrackOrderId(e.target.value)}
                  />
                  <button type="submit" className="text-xs font-bold text-orange-500 ml-2">Track</button>
                </form>
                <button 
                  onClick={() => navigate('/profile')}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                >
                  View All Orders
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4">
              {myOrders.filter(o => !['delivered', 'cancelled', 'picked-up'].includes(o.status)).map((order) => (
                <div key={order.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div 
                    className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors"
                    onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                  >
                    <div className="flex items-center space-x-4">
                      <div className={`p-3 rounded-xl ${
                        order.status === 'pending' ? 'bg-orange-100 text-orange-600' :
                        order.status === 'accepted' ? 'bg-green-100 text-green-600' :
                        order.status === 'preparing' ? 'bg-blue-100 text-blue-600' :
                        order.status === 'ready-for-pickup' ? 'bg-indigo-100 text-indigo-600' :
                        'bg-purple-100 text-purple-600'
                      }`}>
                        {order.status === 'pending' && <Clock className="w-6 h-6" />}
                        {order.status === 'accepted' && <CheckCircle className="w-6 h-6" />}
                        {order.status === 'preparing' && <Clock className="w-6 h-6" />}
                        {order.status === 'ready-for-pickup' && <CheckCircle className="w-6 h-6" />}
                        {order.status === 'out-for-delivery' && <Truck className="w-6 h-6" />}
                        {order.status === 'picked-up' && <CheckCircle className="w-6 h-6" />}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-900 capitalize">Order {order.status.replace(/-/g, ' ')}</p>
                        <p className="text-xs text-gray-500"><OrderId id={order.id} className="inline" /> • {order.items.length} items • {formatPrice(order.totalAmount)}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      {order.trackingLink && order.status === 'out-for-delivery' && (
                        <a 
                          href={order.trackingLink} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="bg-orange-500 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center space-x-2 hover:bg-orange-600 transition-all"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Track Delivery</span>
                        </a>
                      )}
                      {expandedOrder === order.id ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                    </div>
                  </div>

                  <AnimatePresence>
                    {expandedOrder === order.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-gray-50 bg-gray-50/50 p-6"
                      >
                        {/* Horizontal Tracking Path */}
                        <div className="mb-8 px-4">
                          <div className="flex items-center justify-between relative">
                            {/* Background Line */}
                            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-gray-100 rounded-full" />
                            
                            {(order.deliveryType === 'delivery' ? [
                              { status: 'pending', label: 'Pending' },
                              { status: 'accepted', label: 'Accepted' },
                              { status: 'preparing', label: 'Preparing' },
                              { status: 'out-for-delivery', label: 'On Way' },
                              { status: 'delivered', label: 'Delivered' }
                            ] : [
                              { status: 'pending', label: 'Pending' },
                              { status: 'accepted', label: 'Accepted' },
                              { status: 'preparing', label: 'Preparing' },
                              { status: 'ready-for-pickup', label: 'Ready' },
                              { status: 'picked-up', label: 'Picked' }
                            ]).map((step, idx, arr) => {
                              const isCompleted = arr.findIndex(s => s.status === order.status) >= idx;
                              const isCurrent = order.status === step.status;
                              
                              return (
                                <div key={step.status} className="relative z-10 flex flex-col items-center">
                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 ${
                                    isCompleted ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'bg-white text-gray-300 border-2 border-gray-100'
                                  } ${isCurrent ? 'ring-4 ring-orange-100 scale-110' : ''}`}>
                                    {isCompleted ? (
                                      <CheckCircle className="w-6 h-6" />
                                    ) : (
                                      <span className="text-sm font-bold">{idx + 1}</span>
                                    )}
                                  </div>
                                  <span className={`text-[10px] mt-2 font-black uppercase tracking-tighter whitespace-nowrap ${
                                    isCompleted ? 'text-orange-600' : 'text-gray-400'
                                  }`}>
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}

                            {/* Progress Fill Line */}
                            <div 
                              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-orange-500 rounded-full transition-all duration-1000"
                              style={{ 
                                width: `${(Math.max(0, (order.deliveryType === 'delivery' ? 
                                  ['pending', 'accepted', 'preparing', 'out-for-delivery', 'delivered'] : 
                                  ['pending', 'accepted', 'preparing', 'ready-for-pickup', 'picked-up']
                                ).indexOf(order.status))) / 4 * 100}%` 
                              }}
                            />
                          </div>
                        </div>

                        <div className="relative">
                          <div className="space-y-4">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-500">Order Items</span>
                              <span className="font-bold text-gray-900">{order.items.length} Items</span>
                            </div>
                            <div className="space-y-2">
                              {order.items.map((item, i) => (
                                <div key={i} className="flex justify-between text-xs">
                                  <span className="text-gray-600">{item.name} x{item.quantity}</span>
                                  <span className="font-medium">{formatPrice(item.price * item.quantity)}</span>
                                </div>
                              ))}
                            </div>
                            <div className="pt-4 border-t border-gray-100 flex justify-between items-start">
                              <div className="flex-1 mr-4">
                                <p className="text-[10px] text-gray-400 uppercase font-bold">
                                  {order.deliveryType === 'pickup' && ['ready-for-pickup', 'picked-up'].includes(order.status) 
                                    ? 'Pickup Address' 
                                    : order.deliveryType === 'pickup' ? 'Restaurant Address' : 'Delivery Address'}
                                </p>
                                <p className="text-xs text-gray-600 mt-1 font-medium">
                                  {order.deliveryType === 'pickup' 
                                    ? (contactInfo?.address || 'J2/504 The Meadows, (Inside Meadows Campus) Shantigram, Ahmedabad, 382421')
                                    : order.address}
                                </p>
                                {order.deliveryType === 'pickup' && order.status === 'ready-for-pickup' && (
                                  <div className="mt-2 p-2 bg-green-50 rounded-lg border border-green-100">
                                    <p className="text-[10px] text-green-700 font-bold">Your order is ready! Please visit the restaurant for pickup.</p>
                                  </div>
                                )}
                              </div>
                              <div className="text-right shrink-0 space-y-1">
                                <p className="text-[10px] text-gray-400 uppercase font-bold">Total Amount</p>
                                <div className="text-[10px] text-gray-500 font-medium space-y-0.5">
                                  {order.packagingTotal && order.packagingTotal > 0 && (
                                    <p>Packaging: {formatPrice(order.packagingTotal)}</p>
                                  )}
                                  {order.deliveryFee && order.deliveryFee > 0 && (
                                    <p>Delivery: {formatPrice(order.deliveryFee)}</p>
                                  )}
                                  {order.gstAmount !== undefined && (
                                    <p>GST: {formatPrice(order.gstAmount)}</p>
                                  )}
                                </div>
                                <p className="text-sm font-black text-orange-500">{formatPrice(order.totalAmount)}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Hero Slider Section */}
      {heroSlides.length > 0 && (
        <section className="relative h-[500px] rounded-[40px] overflow-hidden flex items-center justify-center text-center px-6 shadow-2xl">
          <motion.div 
            key={currentSlide}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            className="absolute inset-0 w-full h-full"
          >
            <img 
              src={heroSlides[currentSlide].url} 
              alt="Hero Slide"
              className="w-full h-full object-cover brightness-[0.4]"
              referrerPolicy="no-referrer"
            />
          </motion.div>

          <div className="relative z-10 max-w-3xl space-y-8">
            <motion.div
              key={`content-${currentSlide}`}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="text-5xl md:text-7xl font-black text-white tracking-tight leading-tight">
                {heroSlides[currentSlide].title.split(',').map((part, i) => (
                  <span key={i} className={i === 1 ? "text-orange-500" : ""}>
                    {part}{i === 0 && ","}
                  </span>
                ))}
              </h1>
              <p className="text-xl text-gray-200 mt-4 font-medium">
                {heroSlides[currentSlide].subtitle}
              </p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="space-y-6"
            >
              <div className="flex items-center bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-2 shadow-2xl max-w-xl mx-auto">
                <Search className="w-6 h-6 text-white/60 ml-4" />
                <input 
                  type="text" 
                  placeholder="Search for your favorite dishes..."
                  className="flex-1 px-4 py-4 outline-none bg-transparent text-white placeholder:text-white/60 text-lg"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <div className="flex flex-wrap justify-center gap-4">
                <button 
                  onClick={() => {
                    const element = document.getElementById('menu-grid');
                    if (element) element.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-xl shadow-orange-200 flex items-center space-x-2"
                >
                  <UtensilsCrossed className="w-5 h-5" />
                  <span>Order Now</span>
                </button>
                <button 
                  onClick={() => {
                    if (myOrders.some(o => !['delivered', 'cancelled', 'picked-up'].includes(o.status))) {
                      const element = document.getElementById('tracking-section');
                      if (element) element.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      setIsSearchModalOpen(true);
                    }
                  }}
                  className="bg-white/20 hover:bg-white/30 backdrop-blur-md text-white border border-white/30 px-8 py-3 rounded-2xl font-bold transition-all flex items-center space-x-2"
                >
                  <Clock className="w-5 h-5" />
                  <span>Track Order</span>
                </button>
              </div>
            </motion.div>

            <div className="flex justify-center space-x-2">
              {heroSlides.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentSlide(i)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    currentSlide === i ? 'w-8 bg-orange-500' : 'w-2 bg-white/40'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Explore Categories</h2>
          <div className="flex items-center text-gray-500 text-sm">
            <Filter className="w-4 h-4 mr-1" />
            <span>Filter</span>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center space-x-4 overflow-x-auto pb-4 md:pb-0 scrollbar-hide">
            <button
              onClick={() => setSelectedCategory('All')}
              className={`px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
                selectedCategory === 'All' 
                  ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' 
                  : 'bg-white text-gray-600 hover:bg-orange-50 border border-gray-100'
              }`}
            >
              All
            </button>
            {categories.filter(c => c.isAvailable).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap ${
                  selectedCategory === cat.name 
                    ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' 
                    : 'bg-white text-gray-600 hover:bg-orange-50 border border-gray-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-white p-1 rounded-2xl border border-gray-100 shadow-sm self-start md:self-auto">
            <button
              onClick={() => setDietaryFilter('all')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                dietaryFilter === 'all' ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setDietaryFilter('veg')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center space-x-2 ${
                dietaryFilter === 'veg' ? 'bg-green-50 text-green-600' : 'text-gray-500 hover:text-green-600'
              }`}
            >
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span>Veg</span>
            </button>
            <button
              onClick={() => setDietaryFilter('non-veg')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center space-x-2 ${
                dietaryFilter === 'non-veg' ? 'bg-red-50 text-red-600' : 'text-gray-500 hover:text-red-600'
              }`}
            >
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span>Non-Veg</span>
            </button>
            <button
              onClick={() => setDietaryFilter('egg')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center space-x-2 ${
                dietaryFilter === 'egg' ? 'bg-yellow-50 text-yellow-600' : 'text-gray-500 hover:text-yellow-600'
              }`}
            >
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <span>Egg</span>
            </button>
          </div>
        </div>
      </section>

      {/* Menu Grid */}
      <section id="menu-grid" className="space-y-8">
        <h2 className="text-3xl font-bold text-gray-900">
          {selectedCategory === 'All' ? 'Our Best Sellers' : selectedCategory}
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-200 animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="space-y-12">
            {/* Group by subcategory */}
            {Array.from(new Set(filteredItems.map(item => item.subCategory || ''))).sort((a: string, b: string) => {
              if (a === '') return -1;
              if (b === '') return 1;
              return a.localeCompare(b);
            }).map(subCat => {
              const subCatItems = filteredItems.filter(item => (item.subCategory || '') === subCat);
              if (subCatItems.length === 0) return null;
              
              return (
                <div key={subCat || 'general'} className="space-y-6">
                  {subCat && (
                    <h3 className="text-xl font-bold text-gray-800 border-l-4 border-orange-500 pl-4">
                      {subCat}
                    </h3>
                  )}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {subCatItems.map((item) => (
                      <MenuItemCard key={item.id} item={item} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
            <p className="text-gray-500 text-lg">No items found in this category.</p>
          </div>
        )}
      </section>

      {/* Floating Category Menu */}
      <div className="fixed bottom-8 right-8 z-50">
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="absolute bottom-20 right-0 w-72 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
            >
              <div className="p-6 space-y-6">
                <div className="flex items-center justify-between border-b border-gray-50 pb-4">
                  <h3 className="text-lg font-black text-gray-900">Your Menu</h3>
                  <span className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full text-xs font-black">
                    {menuItems.filter(i => i.isAvailable).length} Items
                  </span>
                </div>
                
                <div className="space-y-1 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
                  <button
                    onClick={() => {
                      setSelectedCategory('All');
                      setIsMenuOpen(false);
                      const element = document.getElementById('menu-grid');
                      if (element) {
                        const offset = 100;
                        const bodyRect = document.body.getBoundingClientRect().top;
                        const elementRect = element.getBoundingClientRect().top;
                        const elementPosition = elementRect - bodyRect;
                        const offsetPosition = elementPosition - offset;
                        window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
                      }
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl transition-all group ${
                      selectedCategory === 'All' ? 'bg-orange-50' : 'hover:bg-gray-50'
                    }`}
                  >
                    <span className={`text-sm font-bold ${selectedCategory === 'All' ? 'text-orange-600' : 'text-gray-700'}`}>
                      All Items
                    </span>
                    <span className="text-xs text-gray-400 font-bold">{menuItems.filter(i => i.isAvailable).length}</span>
                  </button>

                  {categories.filter(c => c.isAvailable).map((cat) => {
                    const itemCount = menuItems.filter(i => i.category === cat.name && i.isAvailable).length;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          setSelectedCategory(cat.name);
                          setIsMenuOpen(false);
                          const element = document.getElementById('menu-grid');
                          if (element) {
                            const offset = 100;
                            const bodyRect = document.body.getBoundingClientRect().top;
                            const elementRect = element.getBoundingClientRect().top;
                            const elementPosition = elementRect - bodyRect;
                            const offsetPosition = elementPosition - offset;
                            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
                          }
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl transition-all group ${
                          selectedCategory === cat.name ? 'bg-orange-50' : 'hover:bg-gray-50'
                        }`}
                      >
                        <span className={`text-sm font-bold ${selectedCategory === cat.name ? 'text-orange-600' : 'text-gray-700'}`}>
                          {cat.name}
                        </span>
                        <span className="text-xs text-gray-400 font-bold">{itemCount}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Track Order Search Modal */}
        <AnimatePresence>
          {isSearchModalOpen && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsSearchModalOpen(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              />
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="relative bg-white w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl"
              >
                <div className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-gray-900">Track Your Order</h3>
                    <button 
                      onClick={() => setIsSearchModalOpen(false)}
                      className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                    >
                      <XCircle className="w-6 h-6 text-gray-400" />
                    </button>
                  </div>
                  
                  <p className="text-sm text-gray-500 mb-6">
                    Enter your Order ID to see the live status of your meal.
                  </p>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    handleTrackOrder();
                    setIsSearchModalOpen(false);
                  }} className="space-y-4">
                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input 
                        type="text" 
                        placeholder="Order ID (e.g. #123456)" 
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:border-orange-500 transition-all font-medium"
                        value={trackOrderId}
                        onChange={(e) => setTrackOrderId(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-orange-500 text-white py-4 rounded-2xl font-bold hover:bg-orange-600 transition-all shadow-lg shadow-orange-100"
                    >
                      Track Now
                    </button>
                  </form>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {!isCartGlobalOpen && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className={`flex items-center space-x-2 px-6 py-4 rounded-2xl font-bold shadow-2xl transition-all ${
                isMenuOpen 
                  ? 'bg-gray-800 text-white' 
                  : 'bg-gray-800 text-white hover:bg-gray-900'
              }`}
            >
              {isMenuOpen ? (
                <>
                  <XCircle className="w-5 h-5" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <UtensilsCrossed className="w-5 h-5" />
                  <span>Menu</span>
                </>
              )}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
