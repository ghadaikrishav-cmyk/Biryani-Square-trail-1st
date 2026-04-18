export interface Category {
  id: string;
  name: string;
  isAvailable: boolean;
  parentId?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'customer' | 'admin' | 'customer-care';
  phoneNumber?: string;
  photoURL?: string;
  address?: {
    houseNumber: string;
    societyName: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    pincode: string;
  };
  createdAt?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  packagingCharge?: number;
  category: string;
  subCategory?: string;
  dietaryType?: 'veg' | 'non-veg' | 'egg';
  imageUrl: string;
  isAvailable: boolean;
  order?: number;
}

export interface HeroSlide {
  id: string;
  url: string;
  title: string;
  subtitle: string;
}

export interface CartItem extends MenuItem {
  quantity: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: {
    itemId: string;
    name: string;
    price: number;
    packagingCharge?: number;
    quantity: number;
  }[];
  totalAmount: number;
  gstAmount?: number;
  packagingTotal?: number;
  deliveryFee?: number;
  status: 'pending' | 'accepted' | 'preparing' | 'ready-for-pickup' | 'picked-up' | 'out-for-delivery' | 'delivered' | 'cancelled';
  deliveryType: 'delivery' | 'pickup';
  createdAt: string;
  address: string;
  detailedAddress?: {
    houseNumber: string;
    societyName: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    pincode: string;
  };
  trackingLink?: string;
  statusHistory: {
    status: Order['status'];
    timestamp: string;
  }[];
}

export interface ContactInfo {
  name?: string;
  address: string;
  phone: string;
  email: string;
  whatsapp?: string;
  logoUrl?: string;
}

export interface DeliverySettings {
  threshold: number;
  fee: number;
  gstPercentage?: number;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercentage: number;
  maxDiscountAmount: number;
  minOrderAmount: number;
  targetAudience: 'all' | 'selective';
  selectedUserIds?: string[];
  validDays: string[]; // ['Monday', 'Tuesday', ...]
  isActive: boolean;
  createdAt: string;
}
