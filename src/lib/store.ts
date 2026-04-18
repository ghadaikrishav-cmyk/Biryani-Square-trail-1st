import { Category, ContactInfo, DeliverySettings, HeroSlide, MenuItem, Order, UserProfile, Coupon } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot,
  addDoc,
  serverTimestamp
} from 'firebase/firestore';

// Initial Menu Data
export const INITIAL_MENU: MenuItem[] = [
  {
    id: '1',
    name: "Kadhai Chicken with Tawa Roti",
    description: "Chicken Curry + 4 Tawa Roti + Salad [Subject to Availability]",
    price: 399,
    category: "Recommended",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/kadhai-chicken/400/300",
    isAvailable: true,
    order: 1
  },
  {
    id: '2',
    name: "Chicken Curry",
    description: "Chicken Gravy + Salad [Subject to Availability]",
    price: 299,
    category: "Recommended",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chicken-curry/400/300",
    isAvailable: true,
    order: 2
  },
  {
    id: '3',
    name: "Chicken Curry with Rice",
    description: "Chicken curry + Rice + Salad [Subject to Availability]",
    price: 399,
    category: "Recommended",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chicken-rice/400/300",
    isAvailable: true,
    order: 3
  },
  {
    id: '4',
    name: "Boneless Chilli Chicken",
    description: "Crispy chicken chunks tossed in tangy and spicy Chinese-style sauce.",
    price: 299,
    category: "Recommended",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chilli-chicken/400/300",
    isAvailable: true,
    order: 4
  },
  {
    id: '5',
    name: "Chicken 65",
    description: "Chicken 65 toasted with curry leaf.",
    price: 299,
    category: "Recommended",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chicken-65/400/300",
    isAvailable: true,
    order: 5
  },
  {
    id: '6',
    name: "Hyderabadi Chicken Dum Biryani",
    description: "Homemade Hyderabadi chicken biryani chicken [1 Piece], leg piece included.",
    price: 329,
    category: "Biryani",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/biryani-1/400/300",
    isAvailable: true,
    order: 6
  },
  {
    id: '7',
    name: "Chicken Biryani with Chicken Pakoda",
    description: "Hyderabadi Chicken Biryani [800 g] + Chicken Pakoda [10 Pieces]",
    price: 519,
    category: "Biryani",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/biryani-combo/400/300",
    isAvailable: true,
    order: 7
  },
  {
    id: '8',
    name: "Boneless Chicken Pakoda",
    description: "Served with homemade green chutney.",
    price: 249,
    category: "Starters",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/pakoda/400/300",
    isAvailable: true,
    order: 8
  },
  {
    id: '9',
    name: "Egg Omelette",
    description: "Freshly made 2-egg omelette.",
    price: 129,
    category: "Starters",
    dietaryType: "egg",
    imageUrl: "https://picsum.photos/seed/omelette/400/300",
    isAvailable: true,
    order: 9
  },
  {
    id: '10',
    name: "Rohu Fish Curry",
    description: "Rohu fish [2 pieces] in a spicy mustard curry inspired by Bengali flavors.",
    price: 299,
    category: "Main Course",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/fish-curry/400/300",
    isAvailable: true,
    order: 10
  },
  {
    id: '11',
    name: "Fish Fry",
    description: "Crispy fish fry.",
    price: 249,
    category: "Main Course",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/fish-fry/400/300",
    isAvailable: true,
    order: 11
  },
  {
    id: '12',
    name: "Tawa Roti",
    description: "Whole wheat flatbread roasted on a traditional tawa.",
    price: 50,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/roti/400/300",
    isAvailable: true,
    order: 12
  },
  {
    id: '13',
    name: "Jeera Rice [1 Plate]",
    description: "Fragrant Jeera rice.",
    price: 119,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/jeera-rice/400/300",
    isAvailable: true,
    order: 13
  },
  {
    id: '14',
    name: "Steamed Rice [1 Plate]",
    description: "Plain steamed rice, fluffy and perfect as a base for any curry.",
    price: 99,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/steamed-rice/400/300",
    isAvailable: true,
    order: 14
  },
  {
    id: '15',
    name: "Egg Curry",
    description: "Delicious Egg curry.",
    price: 279,
    category: "Main Course",
    dietaryType: "egg",
    imageUrl: "https://picsum.photos/seed/egg-curry/400/300",
    isAvailable: true,
    order: 15
  },
  {
    id: '16',
    name: "Boiled Egg",
    description: "Indulge in our protein packed boiled egg, served with a side of salad.",
    price: 200,
    category: "Breakfast",
    dietaryType: "egg",
    imageUrl: "https://picsum.photos/seed/boiled-egg/400/300",
    isAvailable: true,
    order: 16
  },
  {
    id: '17',
    name: "Boneless Chicken Pakoda [Party Pack]",
    description: "Full [20 Pieces] Served with homemade green chutney.",
    price: 479,
    category: "Party Specials",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/party-pakoda/400/300",
    isAvailable: true,
    order: 17
  },
  {
    id: '18',
    name: "Mutton Dum Biryani",
    description: "Traditional Mutton Biryani with tender meat and aromatic spices.",
    price: 499,
    category: "Biryani",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/mutton-biryani/400/300",
    isAvailable: true,
    order: 18
  },
  {
    id: '19',
    name: "Veg Dum Biryani",
    description: "Aromatic basmati rice cooked with fresh vegetables and spices.",
    price: 249,
    category: "Biryani",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/veg-biryani/400/300",
    isAvailable: true,
    order: 19
  },
  {
    id: '20',
    name: "Paneer Tikka",
    description: "Marinated paneer cubes grilled to perfection.",
    price: 229,
    category: "Starters",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/paneer-tikka/400/300",
    isAvailable: true,
    order: 20
  },
  {
    id: '21',
    name: "Chicken Tikka",
    description: "Succulent chicken pieces marinated in yogurt and spices.",
    price: 279,
    category: "Starters",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chicken-tikka/400/300",
    isAvailable: true,
    order: 21
  },
  {
    id: '22',
    name: "Butter Chicken",
    description: "Creamy tomato-based curry with tender chicken pieces.",
    price: 349,
    category: "Main Course",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/butter-chicken/400/300",
    isAvailable: true,
    order: 22
  },
  {
    id: '23',
    name: "Dal Makhani",
    description: "Slow-cooked black lentils with cream and butter.",
    price: 219,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/dal-makhani/400/300",
    isAvailable: true,
    order: 23
  },
  {
    id: '24',
    name: "Garlic Naan",
    description: "Soft leavened bread topped with garlic and butter.",
    price: 60,
    category: "Breads",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/naan/400/300",
    isAvailable: true,
    order: 24
  },
  {
    id: '25',
    name: "Gulab Jamun",
    description: "Sweet milk-based dumplings in sugar syrup.",
    price: 99,
    category: "Desserts",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/gulab-jamun/400/300",
    isAvailable: true,
    order: 25
  },
  {
    id: '26',
    name: "Masala Chai",
    description: "Traditional Indian spiced tea.",
    price: 49,
    category: "Beverages",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/chai/400/300",
    isAvailable: true,
    order: 26
  },
  {
    id: '27',
    name: "Mango Lassi",
    description: "Refreshing yogurt-based mango drink.",
    price: 129,
    category: "Beverages",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/lassi/400/300",
    isAvailable: true,
    order: 27
  },
  {
    id: '28',
    name: "Tandoori Chicken",
    description: "Whole chicken marinated in yogurt and spices, roasted in tandoor.",
    price: 399,
    category: "Starters",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/tandoori-chicken/400/300",
    isAvailable: true,
    order: 28
  },
  {
    id: '29',
    name: "Chicken Lollipop",
    description: "Crispy fried chicken wings served with schezwan sauce.",
    price: 299,
    category: "Starters",
    dietaryType: "non-veg",
    imageUrl: "https://picsum.photos/seed/chicken-lollipop/400/300",
    isAvailable: true,
    order: 29
  },
  {
    id: '30',
    name: "Paneer Butter Masala",
    description: "Rich and creamy paneer curry in a tomato-based gravy.",
    price: 299,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/paneer-butter/400/300",
    isAvailable: true,
    order: 30
  },
  {
    id: '31',
    name: "Mix Veg Curry",
    description: "Assorted vegetables cooked in a flavorful gravy.",
    price: 249,
    category: "Main Course",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/mix-veg/400/300",
    isAvailable: true,
    order: 31
  },
  {
    id: '32',
    name: "Butter Naan",
    description: "Soft and fluffy tandoori bread with butter.",
    price: 50,
    category: "Breads",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/butter-naan/400/300",
    isAvailable: true,
    order: 32
  },
  {
    id: '33',
    name: "Mixed Raita",
    description: "Yogurt with chopped vegetables and spices.",
    price: 79,
    category: "Sides",
    dietaryType: "veg",
    imageUrl: "https://picsum.photos/seed/raita/400/300",
    isAvailable: true,
    order: 33
  }
];

export const INITIAL_SLIDES: HeroSlide[] = [
  {
    id: '1',
    url: "https://images.unsplash.com/photo-1563379091339-03b21bc4a4f8?auto=format&fit=crop&q=80&w=1920&h=1080",
    title: "Authentic Hyderabadi Biryani",
    subtitle: "Experience the true taste of tradition at Biryani Square."
  },
  {
    id: '2',
    url: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=1920&h=1080",
    title: "Spicy & Sizzling Starters",
    subtitle: "From Chicken 65 to Chilli Chicken, we have it all."
  },
  {
    id: '3',
    url: "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&q=80&w=1920&h=1080",
    title: "Freshly Prepared Main Course",
    subtitle: "Delicious curries and rice bowls delivered to your doorstep."
  }
];

export const INITIAL_CONTACT: ContactInfo = {
  name: "Biryani Square",
  address: "J2/504 The Meadows, (Inside Meadows Campus) Shantigram, Ahmedabad, 382421",
  phone: "+91 90999 25323",
  email: "contact@biryanisquare.com",
  whatsapp: "9099925323",
  logoUrl: ""
};

export const INITIAL_CATEGORIES = ['Recommended', 'Biryani', 'Starters', 'Main Course', 'Breads', 'Desserts', 'Beverages', 'Sides', 'Breakfast', 'Party Specials'];

export const INITIAL_DELIVERY_SETTINGS: DeliverySettings = {
  threshold: 499,
  fee: 50,
  gstPercentage: 5
};

export const store = {
  // Menu Items
  getMenu: async (): Promise<MenuItem[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'menu_items'));
      return snapshot.docs
        .map(doc => ({ ...doc.data(), id: doc.id } as MenuItem))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'menu_items');
      return [];
    }
  },
  subscribeMenu: (callback: (items: MenuItem[]) => void) => {
    return onSnapshot(collection(db, 'menu_items'), (snapshot) => {
      const items = snapshot.docs
        .map(doc => ({ ...doc.data(), id: doc.id } as MenuItem))
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      callback(items);
    }, (error) => {
      console.error('Firestore Subscription Error (Menu):', error);
      callback([]);
      try { handleFirestoreError(error, OperationType.LIST, 'menu_items'); } catch (e) {}
    });
  },
  saveMenuItem: async (item: MenuItem) => {
    try {
      const { id, ...data } = item;
      if (id) {
        await setDoc(doc(db, 'menu_items', id), data);
      } else {
        await addDoc(collection(db, 'menu_items'), data);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menu_items');
    }
  },
  deleteMenuItem: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'menu_items', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'menu_items');
    }
  },

  // Categories
  getCategories: async (): Promise<Category[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'categories'));
      return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Category));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'categories');
      return [];
    }
  },
  subscribeCategories: (callback: (categories: Category[]) => void) => {
    return onSnapshot(collection(db, 'categories'), (snapshot) => {
      callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Category)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories');
    });
  },
  saveCategory: async (category: Omit<Category, 'id'> & { id?: string }) => {
    try {
      const { id, ...data } = category;
      if (id) {
        await setDoc(doc(db, 'categories', id), data);
      } else {
        await addDoc(collection(db, 'categories'), data);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories');
    }
  },
  deleteCategory: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'categories');
    }
  },

  // Hero Slides
  getHeroSlides: async (): Promise<HeroSlide[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'hero_slides'));
      return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as HeroSlide));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'hero_slides');
      return [];
    }
  },
  subscribeHeroSlides: (callback: (slides: HeroSlide[]) => void) => {
    return onSnapshot(collection(db, 'hero_slides'), (snapshot) => {
      callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as HeroSlide)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'hero_slides');
    });
  },
  saveHeroSlide: async (slide: HeroSlide) => {
    try {
      const { id, ...data } = slide;
      if (id) {
        await setDoc(doc(db, 'hero_slides', id), data);
      } else {
        await addDoc(collection(db, 'hero_slides'), data);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'hero_slides');
    }
  },
  deleteHeroSlide: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'hero_slides', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'hero_slides');
    }
  },

  // Orders
  getOrders: async (): Promise<Order[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'orders'));
      return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Order));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'orders');
      return [];
    }
  },
  subscribeOrders: (callback: (orders: Order[]) => void) => {
    return onSnapshot(collection(db, 'orders'), (snapshot) => {
      const orders = snapshot.docs
        .map(doc => ({ ...doc.data(), id: doc.id } as Order))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(orders);
    }, (error) => {
      console.error('Firestore Subscription Error (All Orders):', error);
      callback([]);
      try { handleFirestoreError(error, OperationType.LIST, 'orders'); } catch (e) {}
    });
  },
  subscribeUserOrders: (userId: string, callback: (orders: Order[]) => void) => {
    const q = query(collection(db, 'orders'), where('customerId', '==', userId));
    return onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs
        .map(doc => ({ ...doc.data(), id: doc.id } as Order))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(orders);
    }, (error) => {
      console.error('Firestore Subscription Error (User Orders):', error);
      // Call back with empty array so loading states can resolve
      callback([]);
      // Still log the detailed error for debugging
      try {
        handleFirestoreError(error, OperationType.LIST, `orders (user: ${userId})`);
      } catch (e) {
        // Ignore the thrown error from handleFirestoreError as we've already handled it for the UI
      }
    });
  },
  saveOrder: async (order: Omit<Order, 'id'>) => {
    try {
      const docRef = await addDoc(collection(db, 'orders'), {
        ...order,
        createdAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders');
    }
  },
  updateOrderStatus: async (orderId: string, status: Order['status'], trackingLink?: string) => {
    try {
      const orderRef = doc(db, 'orders', orderId);
      const orderDoc = await getDoc(orderRef);
      
      if (!orderDoc.exists()) throw new Error('Order not found');
      
      const orderData = orderDoc.data() as Order;
      const statusHistory = orderData.statusHistory || [];
      
      // Don't add duplicate status if it's already the same
      if (orderData.status !== status) {
        statusHistory.push({
          status,
          timestamp: new Date().toISOString()
        });
      }

      const data: any = { 
        status,
        statusHistory
      };
      if (trackingLink) data.trackingLink = trackingLink;
      
      await updateDoc(orderRef, data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'orders');
    }
  },

  // Users
  getUser: async (uid: string): Promise<UserProfile | null> => {
    try {
      const snapshot = await getDoc(doc(db, 'users', uid));
      return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      return null;
    }
  },
  saveUser: async (user: UserProfile) => {
    try {
      await setDoc(doc(db, 'users', user.uid), user);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  },
  getUsers: async (): Promise<UserProfile[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'users'));
      return snapshot.docs.map(doc => doc.data() as UserProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
      return [];
    }
  },
  getUserByPhone: async (phone: string): Promise<UserProfile | null> => {
    try {
      const q = query(collection(db, 'users'), where('phoneNumber', '==', phone));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return null;
      return snapshot.docs[0].data() as UserProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
      return null;
    }
  },

  // Contact Info
  getContact: async (): Promise<ContactInfo> => {
    try {
      const snapshot = await getDoc(doc(db, 'settings', 'contact'));
      return snapshot.exists() ? (snapshot.data() as ContactInfo) : INITIAL_CONTACT;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'settings/contact');
      return INITIAL_CONTACT;
    }
  },
  saveContact: async (info: ContactInfo) => {
    try {
      await setDoc(doc(db, 'settings', 'contact'), info);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/contact');
    }
  },
  subscribeContactInfo: (callback: (info: ContactInfo) => void) => {
    return onSnapshot(doc(db, 'settings', 'contact'), (snapshot) => {
      callback(snapshot.exists() ? (snapshot.data() as ContactInfo) : INITIAL_CONTACT);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/contact');
    });
  },

  // Delivery Settings
  getDeliverySettings: async (): Promise<DeliverySettings> => {
    try {
      const snapshot = await getDoc(doc(db, 'settings', 'delivery'));
      return snapshot.exists() ? (snapshot.data() as DeliverySettings) : INITIAL_DELIVERY_SETTINGS;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'settings/delivery');
      return INITIAL_DELIVERY_SETTINGS;
    }
  },
  saveDeliverySettings: async (settings: DeliverySettings) => {
    try {
      await setDoc(doc(db, 'settings', 'delivery'), settings);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/delivery');
    }
  },

  // Coupons
  getCoupons: async (): Promise<Coupon[]> => {
    try {
      const snapshot = await getDocs(collection(db, 'coupons'));
      return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Coupon));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'coupons');
      return [];
    }
  },
  subscribeCoupons: (callback: (coupons: Coupon[]) => void) => {
    return onSnapshot(collection(db, 'coupons'), (snapshot) => {
      callback(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Coupon)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'coupons');
    });
  },
  saveCoupon: async (coupon: Omit<Coupon, 'id'> & { id?: string }) => {
    try {
      const { id, ...data } = coupon;
      if (id) {
        await setDoc(doc(db, 'coupons', id), data);
      } else {
        await addDoc(collection(db, 'coupons'), {
          ...data,
          createdAt: new Date().toISOString()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'coupons');
    }
  },
  deleteCoupon: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'coupons', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'coupons');
    }
  },

  subscribeUsers: (callback: (users: UserProfile[]) => void) => {
    return onSnapshot(collection(db, 'users'), (snapshot) => {
      const users = snapshot.docs.map(doc => ({ ...doc.data(), uid: doc.id } as UserProfile));
      callback(users);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });
  },

  // Auth helper
  getCurrentUser: () => auth.currentUser
};
