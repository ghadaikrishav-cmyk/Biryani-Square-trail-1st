import { motion, AnimatePresence } from 'motion/react';
import { X, ShoppingBag, Plus, Minus, Trash2, Copy, Check, MessageCircle, Tag } from 'lucide-react';
import { useCart } from '../lib/CartContext';
import { formatPrice } from '../lib/utils';
import { store } from '../lib/store';
import { toast } from 'sonner';
import React, { useState } from 'react';
import { Order, DeliverySettings, Coupon } from '../types';
import { QRCodeSVG } from 'qrcode.react';

export default function Cart({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { items, total, updateQuantity, removeFromCart, clearCart } = useCart();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>({
    threshold: 499,
    fee: 50
  });
  
  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const UPI_ID = "mahab63709495@barodampay";
  const WHATSAPP_NUMBER = "9099925323";
  
  // Detailed address state
  const [detailedAddress, setDetailedAddress] = useState({
    houseNumber: '',
    societyName: '',
    addressLine1: '',
    addressLine2: '',
    city: 'Ahmedabad',
    pincode: ''
  });
  const [saveAsDefault, setSaveAsDefault] = useState(false);

  // Load default address and delivery settings
  React.useEffect(() => {
    const loadData = async () => {
      const firebaseUser = store.getCurrentUser();
      if (firebaseUser) {
        const profile = await store.getUser(firebaseUser.uid);
        if (profile?.address) {
          setDetailedAddress(profile.address);
        }
        if (profile?.phoneNumber) {
          setPhone(profile.phoneNumber);
        }
      }
      const settings = await store.getDeliverySettings();
      setDeliverySettings(settings);
    };
    if (isOpen) loadData();
  }, [isOpen]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    
    setIsApplyingCoupon(true);
    try {
      const coupons = await store.getCoupons();
      const coupon = coupons.find(c => c.code.toUpperCase() === couponCode.toUpperCase() && c.isActive);
      
      if (!coupon) {
        toast.error('Invalid or inactive coupon code');
        return;
      }

      // Check minimum order amount
      if (total < coupon.minOrderAmount) {
        toast.error(`Minimum order amount for this coupon is ₹${coupon.minOrderAmount}`);
        return;
      }

      // Check valid days
      const today = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
      if (!coupon.validDays.includes(today)) {
        toast.error('This coupon is not valid today');
        return;
      }

      // Check target audience
      if (coupon.targetAudience === 'selective') {
        const currentUser = store.getCurrentUser();
        if (!currentUser || !coupon.selectedUserIds?.includes(currentUser.uid)) {
          toast.error('This coupon is not available for your account');
          return;
        }
      }

      // Calculate discount
      let discount = (total * coupon.discountPercentage) / 100;
      if (coupon.maxDiscountAmount > 0) {
        discount = Math.min(discount, coupon.maxDiscountAmount);
      }

      setAppliedCoupon(coupon);
      setDiscountAmount(discount);
      toast.success('Coupon applied successfully!');
    } catch (error) {
      toast.error('Failed to apply coupon');
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponCode('');
  };

  const deliveryCharge = deliveryType === 'delivery' 
    ? (total < deliverySettings.threshold ? deliverySettings.fee : 0)
    : 0;
  
  const packagingTotal = items.reduce((sum, item) => sum + (item.packagingCharge || 0) * item.quantity, 0);
  const taxableAmount = total + deliveryCharge + packagingTotal - discountAmount;
  const gstAmount = taxableAmount * ((deliverySettings.gstPercentage || 0) / 100);
  const finalTotal = taxableAmount + gstAmount;

  const handleCheckout = async () => {
    const userProfile = await store.getUser(store.getCurrentUser()?.uid || '');
    if (!userProfile) {
      toast.error('Please login to place an order');
      return;
    }

    if (deliveryType === 'delivery') {
      const { houseNumber, societyName } = detailedAddress;
      if (!houseNumber || !societyName) {
        toast.error('Please fill in House/Flat No. and Society Name');
        return;
      }
    }

    if (!phone) {
      toast.error('Please provide a phone number');
      return;
    }

    setIsCheckingOut(true);
    try {
      // Save as default if requested
      if (deliveryType === 'delivery' && saveAsDefault) {
        await store.saveUser({
          ...userProfile,
          address: detailedAddress
        });
      }

      const orderId = Math.random().toString(36).substring(7);
      const orderData: Order = {
        id: orderId,
        customerId: userProfile.uid,
        customerName: userProfile.displayName || 'Customer',
        customerPhone: phone,
        items: items.map(i => ({
          itemId: i.id,
          name: i.name,
          price: i.price,
          packagingCharge: i.packagingCharge,
          quantity: i.quantity
        })),
        totalAmount: finalTotal,
        gstAmount: gstAmount,
        packagingTotal: packagingTotal,
        deliveryFee: deliveryCharge,
        status: 'pending',
        deliveryType: deliveryType,
        createdAt: new Date().toISOString(),
        address: deliveryType === 'delivery' 
          ? `${detailedAddress.houseNumber}, ${detailedAddress.societyName}, ${detailedAddress.addressLine1}${detailedAddress.addressLine2 ? ', ' + detailedAddress.addressLine2 : ''}, ${detailedAddress.city} - ${detailedAddress.pincode}`
          : 'Pick up from Restaurant',
        statusHistory: [
          { status: 'pending', timestamp: new Date().toISOString() }
        ]
      };

      if (deliveryType === 'delivery') {
        orderData.detailedAddress = detailedAddress;
      }

      await store.saveOrder(orderData);
      
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 800));

      // Generate WhatsApp message
      const message = `Hello! I just placed an order on Biryani Square.\n\n*Order ID:* #${orderId.toUpperCase()}\n*Amount:* ${formatPrice(finalTotal)}\n*Items:* ${items.map(i => `${i.name} (x${i.quantity})`).join(', ')}\n\nI am sending the payment screenshot below.`;
      const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      
      window.open(whatsappUrl, '_blank');
      
      toast.success('Order placed! Please share the payment screenshot on WhatsApp.');
      clearCart();
      setShowPayment(false);
      onClose();
    } catch (error: any) {
      toast.error('Failed to place order: ' + error.message);
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(UPI_ID);
    setCopied(true);
    toast.success('UPI ID copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const upiUrl = `upi://pay?pa=${UPI_ID}&pn=Biryani%20Square&am=${finalTotal}&cu=INR`;

  const handleUPIClick = (e: React.MouseEvent) => {
    // Try to open the UPI app using multiple methods for better reliability
    try {
      window.location.assign(upiUrl);
    } catch (err) {
      window.location.href = upiUrl;
    }
    
    // Fallback: If it doesn't open, show a toast with instructions
    setTimeout(() => {
      toast.info("If the UPI app didn't open, please scan the QR code or copy the UPI ID manually.", {
        duration: 5000,
      });
    }, 2500);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-[70] flex flex-col"
          >
            <div className="p-6 border-b flex items-center justify-between">
              <div className="flex items-center space-x-2">
                {showPayment ? (
                  <button 
                    onClick={() => setShowPayment(false)}
                    className="p-2 -ml-2 hover:bg-gray-100 rounded-full transition-colors"
                  >
                    <ArrowLeft className="w-6 h-6" />
                  </button>
                ) : (
                  <ShoppingBag className="w-6 h-6 text-orange-500" />
                )}
                <h2 className="text-xl font-bold">{showPayment ? 'Payment' : 'Your Cart'}</h2>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-500 space-y-4">
                  <ShoppingBag className="w-16 h-16 opacity-20" />
                  <p className="text-lg font-medium">Your cart is empty</p>
                  <button 
                    onClick={onClose}
                    className="text-orange-500 font-bold hover:underline"
                  >
                    Start adding items
                  </button>
                </div>
              ) : showPayment ? (
                <div className="space-y-8 py-4">
                  <div className="text-center space-y-2">
                    <p className="text-gray-500 font-medium">Scan QR to Pay</p>
                    <h3 className="text-3xl font-black text-gray-900">{formatPrice(total)}</h3>
                  </div>

                  <div className="flex justify-center flex-col items-center space-y-4">
                    <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100 relative group">
                      <QRCodeSVG 
                        value={upiUrl} 
                        size={200}
                        level="H"
                        includeMargin={true}
                      />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 backdrop-blur-sm rounded-3xl">
                        <p className="text-xs font-bold text-gray-900 text-center px-4">Use any UPI App to Scan</p>
                      </div>
                    </div>

                    {/* Direct UPI App Button */}
                    <button 
                      onClick={handleUPIClick}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-100 flex items-center justify-center space-x-3 md:hidden animate-pulse"
                    >
                      <span className="text-xl">🚀</span>
                      <span>Open UPI App & Pay</span>
                    </button>
                    <div className="text-center space-y-2 md:hidden">
                      <p className="text-[10px] text-gray-400 font-medium">Click to open GPay, PhonePe, Paytm, or BHIM</p>
                      <div className="p-3 bg-orange-50 rounded-xl border border-orange-100">
                        <p className="text-[10px] text-orange-600 font-bold leading-tight">
                          ⚠️ Note: If the button doesn't open your app, please open this website in a new tab (outside of the preview) or scan the QR code.
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 font-medium hidden md:block">Scan this QR code using any UPI app on your phone</p>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">UPI ID</p>
                      <div className="flex items-center justify-between">
                        <code className="text-sm font-mono font-bold text-gray-700">{UPI_ID}</code>
                        <button 
                          onClick={handleCopyUPI}
                          className="p-2 hover:bg-gray-200 rounded-lg transition-colors text-orange-500"
                        >
                          {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>

                    <div className="bg-orange-50 p-6 rounded-3xl border border-orange-100 space-y-3">
                      <h4 className="font-bold text-orange-900 flex items-center">
                        <span className="mr-2">📝</span> Instructions
                      </h4>
                      <ul className="text-sm text-orange-800 space-y-2 list-disc pl-4">
                        <li>Pay exactly <span className="font-bold">{formatPrice(total)}</span> using the QR or UPI ID.</li>
                        <li>Take a screenshot of the successful payment.</li>
                        <li>Click the button below to share the screenshot on WhatsApp.</li>
                        <li>Your order will be confirmed after verification.</li>
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center space-x-4 bg-gray-50 p-4 rounded-xl">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-16 h-16 rounded-lg object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1">
                          <h3 className="font-bold text-gray-900">{item.name}</h3>
                          <p className="text-sm text-gray-500">{formatPrice(item.price)}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button 
                            onClick={() => updateQuantity(item.id, -1)}
                            className="p-1 hover:bg-gray-200 rounded-md transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="font-bold w-4 text-center">{item.quantity}</span>
                          <button 
                            onClick={() => updateQuantity(item.id, 1)}
                            className="p-1 hover:bg-gray-200 rounded-md transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => removeFromCart(item.id)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded-md transition-colors ml-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-4 pt-6 border-t">
                    <h3 className="font-bold text-lg">Apply Coupon</h3>
                    <div className="flex space-x-2">
                      <div className="relative flex-1">
                        <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Enter coupon code"
                          className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all uppercase font-bold"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          disabled={!!appliedCoupon}
                        />
                      </div>
                      {appliedCoupon ? (
                        <button
                          onClick={removeCoupon}
                          className="px-4 py-3 bg-red-50 text-red-500 rounded-xl font-bold hover:bg-red-100 transition-all"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          onClick={handleApplyCoupon}
                          disabled={isApplyingCoupon || !couponCode.trim()}
                          className="px-6 py-3 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 transition-all disabled:opacity-50"
                        >
                          {isApplyingCoupon ? '...' : 'Apply'}
                        </button>
                      )}
                    </div>
                    {appliedCoupon && (
                      <p className="text-xs text-green-600 font-bold flex items-center">
                        <Check className="w-3 h-3 mr-1" />
                        Coupon {appliedCoupon.code} applied! You saved {formatPrice(discountAmount)}
                      </p>
                    )}

                    <h3 className="font-bold text-lg pt-2">Order Type</h3>
                    <div className="flex space-x-4">
                      <button
                        onClick={() => setDeliveryType('delivery')}
                        className={`flex-1 py-3 rounded-xl font-bold border transition-all ${
                          deliveryType === 'delivery' 
                            ? 'bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-200' 
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-orange-50'
                        }`}
                      >
                        Delivery
                      </button>
                      <button
                        onClick={() => setDeliveryType('pickup')}
                        className={`flex-1 py-3 rounded-xl font-bold border transition-all ${
                          deliveryType === 'pickup' 
                            ? 'bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-200' 
                            : 'bg-white text-gray-600 border-gray-200 hover:bg-orange-50'
                        }`}
                      >
                        Pick up
                      </button>
                    </div>

                    {deliveryType === 'pickup' && (
                      <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                        <p className="text-[10px] text-gray-400 uppercase font-bold">Pickup Location</p>
                        <p className="text-sm text-gray-700 font-bold mt-1">J2/504 The Meadows, (Inside Meadows Campus) Shantigram, Ahmedabad, 382421</p>
                      </div>
                    )}

                    <h3 className="font-bold text-lg pt-2">Contact & Delivery Details</h3>
                    <div className="space-y-3">
                      {deliveryType === 'delivery' && (
                        <div className="space-y-3 p-4 bg-orange-50 rounded-2xl border border-orange-100">
                          <div className="grid grid-cols-2 gap-3">
                            <input
                              type="text"
                              placeholder="House/Flat No."
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                              value={detailedAddress.houseNumber}
                              onChange={(e) => setDetailedAddress({ ...detailedAddress, houseNumber: e.target.value })}
                            />
                            <input
                              type="text"
                              placeholder="Society Name"
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                              value={detailedAddress.societyName}
                              onChange={(e) => setDetailedAddress({ ...detailedAddress, societyName: e.target.value })}
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Address Line 1 (Optional)"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                            value={detailedAddress.addressLine1}
                            onChange={(e) => setDetailedAddress({ ...detailedAddress, addressLine1: e.target.value })}
                          />
                          <input
                            type="text"
                            placeholder="Address Line 2 (Optional)"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                            value={detailedAddress.addressLine2}
                            onChange={(e) => setDetailedAddress({ ...detailedAddress, addressLine2: e.target.value })}
                          />
                          <div className="grid grid-cols-2 gap-3">
                            <input
                              type="text"
                              placeholder="City (Optional)"
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                              value={detailedAddress.city}
                              onChange={(e) => setDetailedAddress({ ...detailedAddress, city: e.target.value })}
                            />
                            <input
                              type="text"
                              placeholder="Pincode (Optional)"
                              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all bg-white"
                              value={detailedAddress.pincode}
                              onChange={(e) => setDetailedAddress({ ...detailedAddress, pincode: e.target.value })}
                            />
                          </div>

                          <label className="flex items-center space-x-3 p-3 bg-white rounded-xl border border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors">
                            <input 
                              type="checkbox" 
                              checked={saveAsDefault}
                              onChange={(e) => setSaveAsDefault(e.target.checked)}
                              className="w-5 h-5 rounded border-gray-300 text-orange-500 focus:ring-orange-500"
                            />
                            <span className="text-sm font-bold text-gray-700">Save as default address</span>
                          </label>
                        </div>
                      )}
                      <input
                        type="tel"
                        placeholder="WhatsApp Number (e.g. +91...)"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none transition-all"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t bg-gray-50 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                  {packagingTotal > 0 && (
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>Packaging Charge</span>
                      <span>{formatPrice(packagingTotal)}</span>
                    </div>
                  )}
                  {deliveryType === 'delivery' && (
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>Delivery Charge</span>
                      <span className={deliveryCharge === 0 ? 'text-green-600 font-bold' : ''}>
                        {deliveryCharge === 0 ? 'FREE' : formatPrice(deliveryCharge)}
                      </span>
                    </div>
                  )}
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-sm text-green-600 font-bold">
                      <span>Coupon Discount</span>
                      <span>-{formatPrice(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <span>GST ({deliverySettings.gstPercentage || 0}%)</span>
                    <span>{formatPrice(gstAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between text-lg font-bold pt-2 border-t">
                    <span>Total Amount</span>
                    <span className="text-orange-500">{formatPrice(finalTotal)}</span>
                  </div>
                  {deliveryType === 'delivery' && deliveryCharge > 0 && (
                    <p className="text-[10px] text-gray-400 text-center">
                      Add {formatPrice(deliverySettings.threshold - total)} more for FREE delivery
                    </p>
                  )}
                </div>
                <button
                  onClick={showPayment ? handleCheckout : () => {
                    const user = store.getCurrentUser();
                    if (!user) {
                      toast.error('Please login to place an order');
                      return;
                    }
                    if (deliveryType === 'delivery') {
                      const { houseNumber, societyName } = detailedAddress;
                      if (!houseNumber || !societyName) {
                        toast.error('Please fill in House/Flat No. and Society Name');
                        return;
                      }
                    }
                    if (!phone) {
                      toast.error('Please provide a phone number');
                      return;
                    }
                    setShowPayment(true);
                  }}
                  disabled={isCheckingOut}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-orange-200 flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  {isCheckingOut ? (
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                  ) : (
                    <>
                      {showPayment ? (
                        <>
                          <MessageCircle className="w-5 h-5" />
                          <span>Confirm & Share on WhatsApp</span>
                        </>
                      ) : (
                        <>
                          <span>Proceed to Payment</span>
                          <ArrowRight className="w-5 h-5" />
                        </>
                      )}
                    </>
                  )}
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ArrowLeft({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>
    </svg>
  );
}

function ArrowRight({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
    </svg>
  );
}
