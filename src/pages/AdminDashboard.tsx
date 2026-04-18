import React, { useState, useEffect, useRef } from 'react';
import { store, INITIAL_MENU, INITIAL_SLIDES, INITIAL_CATEGORIES } from '../lib/store';
import { Category, ContactInfo, DeliverySettings, HeroSlide, MenuItem, Order, UserProfile, Coupon } from '../types';
import { toast } from 'sonner';
import { Plus, Trash2, Edit3, Package, ClipboardList, CheckCircle, Clock, XCircle, Truck, Image as ImageIcon, Users, BarChart3, TrendingUp, Calendar, Settings, MapPin, Phone, Mail, UtensilsCrossed, Wand2, GripVertical, Bell } from 'lucide-react';
import { formatPrice, compressImage } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { generateItemImage } from '../services/geminiService';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { playSound } from '../lib/notifications';
import { OrderId } from '../components/OrderId';

export default function AdminDashboard({ user }: { user: UserProfile | null }) {
  const [activeTab, setActiveTab] = useState<'inventory' | 'orders' | 'slides' | 'customers' | 'stats' | 'settings' | 'categories'>('orders');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [contactInfo, setContactInfo] = useState<ContactInfo>({
    address: '',
    phone: '',
    email: '',
    whatsapp: ''
  });
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>({
    threshold: 499,
    fee: 50,
    gstPercentage: 5
  });
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isAddingSlide, setIsAddingSlide] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [isAddingCoupon, setIsAddingCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState<Omit<Coupon, 'id' | 'createdAt'>>({
    code: '',
    discountPercentage: 0,
    maxDiscountAmount: 0,
    minOrderAmount: 0,
    targetAudience: 'all',
    selectedUserIds: [],
    validDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    isActive: true
  });
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState<'menu' | 'slides' | 'categories' | null>(null);
  const [orderToDispatch, setOrderToDispatch] = useState<string | null>(null);
  const [trackingLinkInput, setTrackingLinkInput] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryParentId, setNewCategoryParentId] = useState<string>('');
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const prevOrderIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);

  // Form state for new item
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    price: 0,
    packagingCharge: 0,
    category: 'Main Course' as MenuItem['category'],
    dietaryType: 'veg' as MenuItem['dietaryType'],
    imageUrl: 'https://picsum.photos/seed/food/400/300',
    isAvailable: true
  });

  // Form state for new slide
  const [newSlide, setNewSlide] = useState({
    url: '',
    title: '',
    subtitle: ''
  });

  useEffect(() => {
    const unsubscribeMenu = store.subscribeMenu(setMenuItems);
    const unsubscribeOrders = store.subscribeOrders((newOrders) => {
      setOrders(newOrders);
      
      // Check for new orders
      const currentIds = new Set(newOrders.map(o => o.id));
      
      if (!isFirstLoad.current) {
        const newOrderIds = [...currentIds].filter(id => !prevOrderIds.current.has(id));
        if (newOrderIds.length > 0) {
          playSound('NEW_ORDER');
          newOrderIds.forEach(id => {
            const order = newOrders.find(o => o.id === id);
            toast.success(`New Order Received! #${id}`, {
              description: `From ${order?.customerName || 'Customer'}`,
              icon: <Bell className="w-4 h-4 text-orange-500" />,
              duration: 10000,
              action: {
                label: 'View Orders',
                onClick: () => setActiveTab('orders')
              }
            });
          });
        }
      }
      
      prevOrderIds.current = currentIds;
      isFirstLoad.current = false;
    });
    const unsubscribeSlides = store.subscribeHeroSlides(setHeroSlides);
    const unsubscribeCategories = store.subscribeCategories((cats) => {
      setCategories(cats);
      if (cats.length > 0 && !newItem.category) {
        setNewItem(prev => ({ ...prev, category: cats[0].name }));
      }
    });
    const unsubscribeCoupons = store.subscribeCoupons(setCoupons);
    const unsubscribeUsers = store.subscribeUsers(setUsers);

    const loadData = async () => {
      const contact = await store.getContact();
      setContactInfo(contact);
      const delivery = await store.getDeliverySettings();
      setDeliverySettings(delivery);
    };

    loadData();

    return () => {
      unsubscribeMenu();
      unsubscribeOrders();
      unsubscribeSlides();
      unsubscribeCategories();
      unsubscribeCoupons();
      unsubscribeUsers();
    };
  }, []);

  const calculateStats = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const todaySales = orders
      .filter(o => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= today)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const monthlySales = orders
      .filter(o => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= firstDayOfMonth)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const totalOrders = orders.length;
    const pendingOrders = orders.filter(o => o.status === 'pending').length;

    return { todaySales, monthlySales, totalOrders, pendingOrders };
  };

  const stats = calculateStats();

  const exportToExcel = () => {
    try {
      const exportData = orders.map(order => ({
        'Order ID': order.id,
        'Date': new Date(order.createdAt).toLocaleDateString(),
        'Time': new Date(order.createdAt).toLocaleTimeString(),
        'Customer Name': order.customerName,
        'WhatsApp Number': order.customerPhone,
        'Items': order.items.map(i => `${i.name} (x${i.quantity})`).join(', '),
        'Total Amount': order.totalAmount,
        'Status': order.status,
        'Delivery Type': order.deliveryType,
        'Address': order.address,
        'House No': order.detailedAddress?.houseNumber || '',
        'Society': order.detailedAddress?.societyName || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Orders Report");
      
      // Generate Excel file and trigger download
      XLSX.writeFile(workbook, `BiryaniSquare_Orders_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Report downloaded successfully!');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    }
  };

  const exportCustomersToExcel = () => {
    try {
      const exportData = users.map(user => ({
        'Customer Name': user.displayName,
        'Email': user.email,
        'WhatsApp Number': user.phoneNumber || 'N/A',
        'Role': user.role,
        'Total Orders': orders.filter(o => o.customerId === user.uid).length,
        'Account Created': user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Customers List");
      
      XLSX.writeFile(workbook, `BiryaniSquare_Customers_List_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Customer list downloaded successfully!');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export customer list');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    if (categories.some(c => c.name === newCategoryName.trim() && c.parentId === (newCategoryParentId || undefined))) {
      toast.error('Category already exists');
      return;
    }
    await store.saveCategory({ 
      name: newCategoryName.trim(), 
      isAvailable: true, 
      parentId: newCategoryParentId || undefined 
    });
    setNewCategoryName('');
    setNewCategoryParentId('');
    setIsAddingCategory(false);
    toast.success('Category added successfully');
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (categories.some(c => c.parentId === id)) {
      toast.error('Cannot delete category with existing subcategories');
      return;
    }
    if (menuItems.some(item => item.category === name || item.subCategory === name)) {
      toast.error('Cannot delete category with existing items');
      return;
    }
    await store.deleteCategory(id);
    toast.success('Category deleted');
  };

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination) return;

    const items = Array.from(menuItems);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    // Update local state immediately for smooth UI
    const updatedItems = items.map((item, index) => ({
      ...(item as any),
      order: index + 1
    })) as MenuItem[];
    setMenuItems(updatedItems);

    // Update Firestore
    try {
      await Promise.all(
        updatedItems.map(item => store.saveMenuItem(item))
      );
      toast.success('Menu order updated');
    } catch (error) {
      console.error('Failed to update order:', error);
      toast.error('Failed to save menu order');
    }
  };

  const toggleCategoryAvailability = async (category: Category) => {
    const newStatus = !category.isAvailable;
    await store.saveCategory({ ...category, isAvailable: newStatus });
    
    // If it's a parent category, also update all subcategories
    if (!category.parentId) {
      const subCats = categories.filter(c => c.parentId === category.id);
      for (const sub of subCats) {
        await store.saveCategory({ ...sub, isAvailable: newStatus });
      }
    }
    
    toast.success(`Category ${category.name} is now ${newStatus ? 'Available' : 'Out of Stock'}`);
  };

  const handleAIGenerateImage = async (name: string, isEdit: boolean) => {
    if (!name) {
      toast.error('Please enter an item name first');
      return;
    }

    setIsGeneratingImage(true);
    const toastId = toast.loading('Generating AI image...');
    
    try {
      let imageUrl = await generateItemImage(name);
      if (imageUrl) {
        // Compress if it's a base64 string
        if (imageUrl.startsWith('data:image')) {
          imageUrl = await compressImage(imageUrl);
        }
        
        if (isEdit && editingItem) {
          setEditingItem({ ...editingItem, imageUrl });
        } else {
          setNewItem({ ...newItem, imageUrl });
        }
        toast.success('Image generated successfully!', { id: toastId });
      } else {
        toast.error('Failed to generate image', { id: toastId });
      }
    } catch (error) {
      console.error('AI Generation error:', error);
      toast.error('An error occurred during generation', { id: toastId });
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let itemToSave = { ...newItem };
    
    // Check image size if it's base64
    if (itemToSave.imageUrl.startsWith('data:image')) {
      if (itemToSave.imageUrl.length > 800000) { // ~800KB limit to be safe
        const toastId = toast.loading('Compressing large image...');
        try {
          itemToSave.imageUrl = await compressImage(itemToSave.imageUrl);
          toast.success('Image compressed', { id: toastId });
        } catch (error) {
          toast.error('Failed to compress image', { id: toastId });
          return;
        }
      }
    }

    const item: MenuItem = {
      ...itemToSave,
      id: Math.random().toString(36).substring(7)
    };
    await store.saveMenuItem(item);
    toast.success('Item added to menu!');
    setIsAddingItem(false);
    setNewItem({
      name: '',
      description: '',
      price: 0,
      category: categories[0] || '',
      dietaryType: 'veg',
      imageUrl: 'https://picsum.photos/seed/food/400/300',
      isAvailable: true
    });
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let slideToSave = { ...newSlide };
    
    if (slideToSave.url.startsWith('data:image')) {
      if (slideToSave.url.length > 800000) {
        const toastId = toast.loading('Compressing large image...');
        try {
          slideToSave.url = await compressImage(slideToSave.url);
          toast.success('Image compressed', { id: toastId });
        } catch (error) {
          toast.error('Failed to compress image', { id: toastId });
          return;
        }
      }
    }

    const slide: HeroSlide = {
      ...slideToSave,
      id: Math.random().toString(36).substring(7)
    };
    await store.saveHeroSlide(slide);
    toast.success('Hero slide added!');
    setIsAddingSlide(false);
    setNewSlide({ url: '', title: '', subtitle: '' });
  };

  const handleUpdateSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlide) return;
    
    let slideToSave = { ...editingSlide };
    
    if (slideToSave.url.startsWith('data:image')) {
      if (slideToSave.url.length > 800000) {
        const toastId = toast.loading('Compressing large image...');
        try {
          slideToSave.url = await compressImage(slideToSave.url);
          toast.success('Image compressed', { id: toastId });
        } catch (error) {
          toast.error('Failed to compress image', { id: toastId });
          return;
        }
      }
    }
    
    await store.saveHeroSlide(slideToSave);
    toast.success('Hero slide updated!');
    setEditingSlide(null);
  };

  const handleDeleteSlide = async (id: string) => {
    await store.deleteHeroSlide(id);
    toast.success('Slide deleted');
  };

  const handleRestoreSlides = async () => {
    const toastId = toast.loading('Restoring hero slides...');
    try {
      for (const slide of INITIAL_SLIDES) {
        await store.saveHeroSlide(slide);
      }
      toast.success('Hero slides restored successfully!', { id: toastId });
      setShowRestoreConfirm(null);
    } catch (error) {
      console.error('Restore error:', error);
      toast.error('Failed to restore slides', { id: toastId });
    }
  };

  const handleRestoreCategories = async () => {
    const toastId = toast.loading('Restoring categories...');
    try {
      for (const catName of INITIAL_CATEGORIES) {
        await store.saveCategory({ name: catName, isAvailable: true });
      }
      toast.success('Categories restored successfully!', { id: toastId });
      setShowRestoreConfirm(null);
    } catch (error) {
      console.error('Restore error:', error);
      toast.error('Failed to restore categories', { id: toastId });
    }
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    
    let itemToSave = { ...editingItem };
    
    // Check image size if it's base64
    if (itemToSave.imageUrl.startsWith('data:image')) {
      if (itemToSave.imageUrl.length > 800000) {
        const toastId = toast.loading('Compressing large image...');
        try {
          itemToSave.imageUrl = await compressImage(itemToSave.imageUrl);
          toast.success('Image compressed', { id: toastId });
        } catch (error) {
          toast.error('Failed to compress image', { id: toastId });
          return;
        }
      }
    }
    
    await store.saveMenuItem(itemToSave);
    toast.success('Item updated successfully!');
    setEditingItem(null);
  };

  const handleDeleteItem = async (id: string) => {
    await store.deleteMenuItem(id);
    toast.success('Item deleted');
  };

  const updateOrderStatus = async (orderId: string, newStatus: Order['status'], trackingLink?: string) => {
    await store.updateOrderStatus(orderId, newStatus, trackingLink);
    toast.success(`Order status updated to ${newStatus}`);
  };

  const handleRestoreItems = async () => {
    const toastId = toast.loading('Restoring menu items...');
    try {
      for (const item of INITIAL_MENU) {
        await store.saveMenuItem(item);
      }
      toast.success('Menu items restored successfully!', { id: toastId });
      setShowRestoreConfirm(null);
    } catch (error) {
      console.error('Restore error:', error);
      toast.error('Failed to restore items', { id: toastId });
    }
  };

  const handleUpdateUserRole = async (uid: string, newRole: UserProfile['role']) => {
    const userToUpdate = users.find(u => u.uid === uid);
    if (userToUpdate) {
      await store.saveUser({ ...userToUpdate, role: newRole });
      toast.success(`User role updated to ${newRole}`);
      // Refresh users list
      const updatedUsers = await store.getUsers();
      setUsers(updatedUsers);
    }
  };

  const toggleAvailability = async (id: string) => {
    const item = menuItems.find(i => i.id === id);
    if (item) {
      await store.saveMenuItem({ ...item, isAvailable: !item.isAvailable });
    }
  };

  const handleUpdateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    await store.saveContact(contactInfo);
    toast.success('Contact details updated successfully!');
  };

  const handleUpdateDeliverySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await store.saveDeliverySettings(deliverySettings);
    toast.success('Delivery settings updated successfully!');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressed = await compressImage(file);
        setContactInfo({ ...contactInfo, logoUrl: compressed });
        toast.success('Logo uploaded successfully. Click "Update Contact Details" to save.');
      } catch (error) {
        console.error('Logo upload error:', error);
        toast.error('Failed to upload logo. Please try a smaller image.');
      }
    }
  };

  const handleItemImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isEditing: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressed = await compressImage(file);
        if (isEditing && editingItem) {
          setEditingItem({ ...editingItem, imageUrl: compressed });
        } else {
          setNewItem({ ...newItem, imageUrl: compressed });
        }
        toast.success('Image uploaded and compressed successfully.');
      } catch (error) {
        console.error('Image upload error:', error);
        toast.error('Failed to upload image. Please try a smaller file.');
      }
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code.trim()) return;
    await store.saveCoupon(newCoupon);
    setIsAddingCoupon(false);
    setNewCoupon({
      code: '',
      discountPercentage: 0,
      maxDiscountAmount: 0,
      minOrderAmount: 0,
      targetAudience: 'all',
      selectedUserIds: [],
      validDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      isActive: true
    });
    toast.success('Coupon created successfully');
  };

  const handleDeleteCoupon = async (id: string) => {
    await store.deleteCoupon(id);
    toast.success('Coupon deleted');
  };

  const toggleCouponStatus = async (coupon: Coupon) => {
    await store.saveCoupon({ ...coupon, isActive: !coupon.isActive });
    toast.success(`Coupon ${coupon.code} is now ${!coupon.isActive ? 'Active' : 'Inactive'}`);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-bold text-gray-900 tracking-tight">Admin Dashboard</h1>
        <div className="flex bg-white p-1 rounded-xl shadow-sm border border-gray-100">
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
              activeTab === 'orders' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span>Orders</span>
          </button>
          {user?.role === 'admin' && (
            <>
              <button
                onClick={() => setActiveTab('inventory')}
                className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
                  activeTab === 'inventory' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
                }`}
              >
                <UtensilsCrossed className="w-5 h-5" />
                <span>Inventory</span>
              </button>
              <button
                onClick={() => setActiveTab('slides')}
                className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
                  activeTab === 'slides' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
                }`}
              >
                <ImageIcon className="w-5 h-5" />
                <span>Hero Slides</span>
              </button>
            </>
          )}
          <button
            onClick={() => setActiveTab('customers')}
            className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
              activeTab === 'customers' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Customers</span>
          </button>
          {user?.role === 'admin' && (
            <>
              <button
                onClick={() => setActiveTab('stats')}
                className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
                  activeTab === 'stats' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
                }`}
              >
                <BarChart3 className="w-5 h-5" />
                <span>Stats</span>
              </button>
              <button
                onClick={() => setActiveTab('categories')}
                className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
                  activeTab === 'categories' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
                }`}
              >
                <Package className="w-5 h-5" />
                <span>Categories</span>
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`px-6 py-2 rounded-lg font-bold transition-all flex items-center space-x-2 ${
                  activeTab === 'settings' ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' : 'text-gray-500 hover:text-orange-500'
                }`}
              >
                <Settings className="w-5 h-5" />
                <span>Settings</span>
              </button>
            </>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {orderToDispatch && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-8 rounded-3xl max-w-md w-full space-y-4 shadow-2xl">
              <h3 className="text-xl font-bold text-gray-900">Dispatch Order</h3>
              <p className="text-gray-500">Enter delivery tracking link (e.g. Rapido/Uber tracking URL) or leave empty.</p>
              <input
                type="text"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                placeholder="https://tracking-link.com/..."
                value={trackingLinkInput}
                onChange={(e) => setTrackingLinkInput(e.target.value)}
              />
              <div className="flex space-x-4 pt-2">
                <button
                  onClick={() => {
                    setOrderToDispatch(null);
                    setTrackingLinkInput('');
                  }}
                  className="flex-1 px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    updateOrderStatus(orderToDispatch, 'out-for-delivery', trackingLinkInput || undefined);
                    setOrderToDispatch(null);
                    setTrackingLinkInput('');
                  }}
                  className="flex-1 bg-orange-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all"
                >
                  Confirm Dispatch
                </button>
              </div>
            </div>
          </div>
        )}

        {showRestoreConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-8 rounded-3xl max-w-md w-full space-y-4 shadow-2xl">
              <h3 className="text-xl font-bold text-gray-900">Confirm Restore</h3>
              <p className="text-gray-500">
                This will restore all initial {showRestoreConfirm === 'menu' ? 'menu items' : showRestoreConfirm === 'slides' ? 'hero slides' : 'categories'}. 
                Existing items with the same IDs will be overwritten. Continue?
              </p>
              <div className="flex space-x-4 pt-2">
                <button
                  onClick={() => setShowRestoreConfirm(null)}
                  className="flex-1 px-6 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (showRestoreConfirm === 'menu') handleRestoreItems();
                    else if (showRestoreConfirm === 'slides') handleRestoreSlides();
                    else if (showRestoreConfirm === 'categories') handleRestoreCategories();
                  }}
                  className="flex-1 bg-orange-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all"
                >
                  Confirm Restore
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'orders' ? (
          <motion.div
            key="orders"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-6"
          >
            {orders.length === 0 ? (
              <div className="bg-white p-20 rounded-3xl text-center border border-dashed border-gray-200">
                <p className="text-gray-500 text-lg">No orders received yet.</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex justify-end space-x-4">
                  <button
                    onClick={() => {
                      const toastId = toast.loading('Refreshing orders...');
                      store.getOrders().then(newOrders => {
                        setOrders(newOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
                        toast.success('Orders refreshed', { id: toastId });
                      }).catch(() => {
                        toast.error('Failed to refresh orders', { id: toastId });
                      });
                    }}
                    className="bg-white hover:bg-gray-50 text-gray-600 px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 border border-gray-200 shadow-sm"
                  >
                    <Clock className="w-5 h-5" />
                    <span>Refresh Orders</span>
                  </button>
                  <button
                    onClick={exportToExcel}
                    className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 shadow-lg shadow-green-100"
                  >
                    <TrendingUp className="w-5 h-5" />
                    <span>Download Excel Report</span>
                  </button>
                </div>
                <div className="grid gap-6">
                {orders.map((order) => (
                  <div key={order.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-3">
                        <OrderId id={order.id} className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded" />
                        <h3 className="font-bold text-lg">{order.customerName}</h3>
                        <span className={`text-xs font-bold px-2 py-1 rounded capitalize ${
                          ['delivered', 'picked-up'].includes(order.status) ? 'bg-green-100 text-green-600' :
                          order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                          order.status === 'ready-for-pickup' ? 'bg-indigo-100 text-indigo-600' :
                          'bg-orange-100 text-orange-600'
                        }`}>
                          {order.status.replace(/-/g, ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">{order.items.map(i => `${i.name} x${i.quantity}`).join(', ')}</p>
                      <p className="text-xs text-gray-400">{new Date(order.createdAt).toLocaleString()}</p>
                      <div className="text-sm font-medium text-gray-700">
                        <p>📍 {order.address}</p>
                        {order.detailedAddress && (
                          <p className="text-xs text-gray-500 mt-1">
                            (House: {order.detailedAddress.houseNumber}, Society: {order.detailedAddress.societyName})
                          </p>
                        )}
                        <a 
                          href={`https://wa.me/${order.customerPhone.replace(/\D/g, '')}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-green-600 mt-1 font-bold flex items-center hover:underline"
                        >
                          <span className="mr-1">💬</span> WhatsApp: {order.customerPhone}
                        </a>
                      </div>

                      {/* Tracking Timeline */}
                      <div className="pt-4 flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-hide">
                        {['pending', 'accepted', 'preparing', order.deliveryType === 'delivery' ? 'out-for-delivery' : 'ready-for-pickup', order.deliveryType === 'delivery' ? 'delivered' : 'picked-up'].map((status, idx, arr) => {
                          const isCompleted = arr.indexOf(order.status) >= idx && order.status !== 'cancelled';
                          const isCurrent = order.status === status;
                          
                          return (
                            <React.Fragment key={status}>
                              <div className="flex flex-col items-center min-w-[80px]">
                                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${
                                  isCompleted ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-400'
                                } ${isCurrent ? 'ring-4 ring-orange-100 animate-pulse' : ''}`}>
                                  {isCompleted ? '✓' : idx + 1}
                                </div>
                                <span className={`text-[10px] mt-1 font-bold whitespace-nowrap capitalize ${
                                  isCompleted ? 'text-orange-500' : 'text-gray-400'
                                }`}>
                                  {status.replace(/-/g, ' ')}
                                </span>
                              </div>
                              {idx < arr.length - 1 && (
                                <div className={`h-[2px] w-8 min-w-[20px] -mt-4 ${
                                  arr.indexOf(order.status) > idx ? 'bg-orange-500' : 'bg-gray-100'
                                }`} />
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right mr-4 space-y-1">
                        <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Total Amount</p>
                        <div className="text-[10px] text-gray-500 font-medium space-y-0.5">
                          {!!(order.packagingTotal && order.packagingTotal > 0) && (
                            <p>Packaging: {formatPrice(order.packagingTotal)}</p>
                          )}
                          {!!(order.deliveryFee && order.deliveryFee > 0) && (
                            <p>Delivery: {formatPrice(order.deliveryFee)}</p>
                          )}
                          {order.gstAmount !== undefined && order.gstAmount > 0 && (
                            <p>GST: {formatPrice(order.gstAmount)}</p>
                          )}
                        </div>
                        <p className="text-xl font-bold text-orange-500">{formatPrice(order.totalAmount)}</p>
                      </div>
                      
                      {order.status === 'pending' && (
                        <button 
                          onClick={() => updateOrderStatus(order.id, 'accepted')}
                          className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                        >
                          <CheckCircle className="w-5 h-5" />
                          <span>Accept</span>
                        </button>
                      )}
                      
                      {order.status === 'accepted' && (
                        <button 
                          onClick={() => updateOrderStatus(order.id, 'preparing')}
                          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                        >
                          <Clock className="w-5 h-5" />
                          <span>Preparing</span>
                        </button>
                      )}

                      {order.status === 'preparing' && (
                        <div className="flex flex-col space-y-2">
                          {order.deliveryType === 'delivery' ? (
                            <button 
                              onClick={() => setOrderToDispatch(order.id)}
                              className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                            >
                              <Truck className="w-5 h-5" />
                              <span>Dispatch</span>
                            </button>
                          ) : (
                            <button 
                              onClick={() => updateOrderStatus(order.id, 'ready-for-pickup')}
                              className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                            >
                              <CheckCircle className="w-5 h-5" />
                              <span>Food Ready / Ready to Pick Up</span>
                            </button>
                          )}
                        </div>
                      )}

                      {order.status === 'ready-for-pickup' && (
                        <button 
                          onClick={() => updateOrderStatus(order.id, 'picked-up')}
                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                        >
                          <CheckCircle className="w-5 h-5" />
                          <span>Mark as Picked Up</span>
                        </button>
                      )}

                      {order.status === 'out-for-delivery' && (
                        <button 
                          onClick={() => updateOrderStatus(order.id, 'delivered')}
                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                        >
                          <CheckCircle className="w-5 h-5" />
                          <span>Delivered</span>
                        </button>
                      )}

                      {['pending', 'accepted'].includes(order.status) && (
                        <button 
                          onClick={() => updateOrderStatus(order.id, 'cancelled')}
                          className="text-red-500 hover:bg-red-50 px-4 py-2 rounded-xl font-bold transition-all flex items-center space-x-2"
                        >
                          <XCircle className="w-5 h-5" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            )}
          </motion.div>
        ) : activeTab === 'inventory' ? (
          <motion.div
            key="inventory"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center">
              <button
                onClick={() => setShowRestoreConfirm('menu')}
                className="text-gray-500 hover:text-orange-500 font-bold flex items-center space-x-2 transition-colors"
              >
                <TrendingUp className="w-5 h-5" />
                <span>Restore Initial Items</span>
              </button>
              <button
                onClick={() => {
                  setIsAddingItem(!isAddingItem);
                  setEditingItem(null);
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 shadow-lg shadow-orange-200"
              >
                <Plus className="w-5 h-5" />
                <span>Add New Item</span>
              </button>
            </div>

            {isAddingItem && (
              <motion.form
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleAddItem}
                className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-gray-900 mb-4 col-span-full">Add New Menu Item</h3>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Item Name</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                      value={newItem.name}
                      onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Description</label>
                    <textarea
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none h-24"
                      value={newItem.description}
                      onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Price (₹)</label>
                      <input
                        type="number"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={newItem.price}
                        onChange={(e) => setNewItem({ ...newItem, price: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Packaging (₹)</label>
                      <input
                        type="number"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={newItem.packagingCharge}
                        onChange={(e) => setNewItem({ ...newItem, packagingCharge: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Category</label>
                      <select
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={newItem.category}
                        onChange={(e) => {
                          const cat = categories.find(c => c.name === e.target.value);
                          setNewItem({ ...newItem, category: e.target.value, subCategory: '' });
                        }}
                      >
                        {categories.filter(c => !c.parentId).map(cat => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {categories.some(c => c.parentId === categories.find(pc => pc.name === newItem.category)?.id) && (
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">Sub-Category</label>
                        <select
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                          value={newItem.subCategory || ''}
                          onChange={(e) => setNewItem({ ...newItem, subCategory: e.target.value })}
                        >
                          <option value="">None</option>
                          {categories
                            .filter(c => c.parentId === categories.find(pc => pc.name === newItem.category)?.id)
                            .map(sub => (
                              <option key={sub.id} value={sub.name}>{sub.name}</option>
                            ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">Dietary Type</label>
                      <div className="flex space-x-4">
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="dietaryType"
                            value="veg"
                            checked={newItem.dietaryType === 'veg'}
                            onChange={(e) => setNewItem({ ...newItem, dietaryType: e.target.value as 'veg' })}
                            className="w-4 h-4 text-orange-500 focus:ring-orange-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-orange-500 transition-colors">Veg</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="dietaryType"
                            value="non-veg"
                            checked={newItem.dietaryType === 'non-veg'}
                            onChange={(e) => setNewItem({ ...newItem, dietaryType: e.target.value as 'non-veg' })}
                            className="w-4 h-4 text-orange-500 focus:ring-orange-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-orange-500 transition-colors">Non-Veg</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="dietaryType"
                            value="egg"
                            checked={newItem.dietaryType === 'egg'}
                            onChange={(e) => setNewItem({ ...newItem, dietaryType: e.target.value as 'egg' })}
                            className="w-4 h-4 text-orange-500 focus:ring-orange-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-orange-500 transition-colors">Egg</span>
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center justify-between">
                        <span>Image URL</span>
                        <label className="text-xs text-orange-600 hover:text-orange-700 cursor-pointer flex items-center">
                          <ImageIcon className="w-3 h-3 mr-1" />
                          Upload Photo
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={(e) => handleItemImageUpload(e, false)} 
                          />
                        </label>
                      </label>
                      <div className="flex space-x-2">
                        <input
                          type="url"
                          required
                          className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                          value={newItem.imageUrl}
                          onChange={(e) => setNewItem({ ...newItem, imageUrl: e.target.value })}
                        />
                        <button
                          type="button"
                          disabled={isGeneratingImage}
                          onClick={() => handleAIGenerateImage(newItem.name, false)}
                          className="bg-indigo-500 hover:bg-indigo-600 text-white p-3 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center"
                          title="Generate with AI"
                        >
                          {isGeneratingImage ? (
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Wand2 className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">Recommended: 800x600px, Max 2MB</p>
                    </div>
                  </div>
                  <div className="flex items-end justify-end pt-4">
                    <button
                      type="submit"
                      className="bg-orange-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all"
                    >
                      Save Item
                    </button>
                  </div>
                </div>
              </motion.form>
            )}

            {editingItem && (
              <motion.form
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleUpdateItem}
                className="bg-blue-50 p-8 rounded-2xl shadow-xl border border-blue-100 grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="space-y-4">
                  <div className="flex justify-between items-center col-span-full mb-4">
                    <h3 className="text-xl font-bold text-gray-900">Edit Menu Item</h3>
                    <button 
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <XCircle className="w-6 h-6" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Item Name</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                      value={editingItem.name}
                      onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Description</label>
                    <textarea
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none h-24"
                      value={editingItem.description}
                      onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Price (₹)</label>
                      <input
                        type="number"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                        value={editingItem.price}
                        onChange={(e) => setEditingItem({ ...editingItem, price: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Packaging (₹)</label>
                      <input
                        type="number"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                        value={editingItem.packagingCharge || 0}
                        onChange={(e) => setEditingItem({ ...editingItem, packagingCharge: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1">Category</label>
                      <select
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                        value={editingItem.category}
                        onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value, subCategory: '' })}
                      >
                        {categories.filter(c => !c.parentId).map(cat => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {categories.some(c => c.parentId === categories.find(pc => pc.name === editingItem.category)?.id) && (
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">Sub-Category</label>
                        <select
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                          value={editingItem.subCategory || ''}
                          onChange={(e) => setEditingItem({ ...editingItem, subCategory: e.target.value })}
                        >
                          <option value="">None</option>
                          {categories
                            .filter(c => c.parentId === categories.find(pc => pc.name === editingItem.category)?.id)
                            .map(sub => (
                              <option key={sub.id} value={sub.name}>{sub.name}</option>
                            ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">Dietary Type</label>
                      <div className="flex space-x-4">
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="editDietaryType"
                            value="veg"
                            checked={editingItem.dietaryType === 'veg'}
                            onChange={(e) => setEditingItem({ ...editingItem, dietaryType: e.target.value as 'veg' })}
                            className="w-4 h-4 text-blue-500 focus:ring-blue-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-blue-500 transition-colors">Veg</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="editDietaryType"
                            value="non-veg"
                            checked={editingItem.dietaryType === 'non-veg'}
                            onChange={(e) => setEditingItem({ ...editingItem, dietaryType: e.target.value as 'non-veg' })}
                            className="w-4 h-4 text-blue-500 focus:ring-blue-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-blue-500 transition-colors">Non-Veg</span>
                        </label>
                        <label className="flex items-center space-x-2 cursor-pointer group">
                          <input
                            type="radio"
                            name="editDietaryType"
                            value="egg"
                            checked={editingItem.dietaryType === 'egg'}
                            onChange={(e) => setEditingItem({ ...editingItem, dietaryType: e.target.value as 'egg' })}
                            className="w-4 h-4 text-blue-500 focus:ring-blue-500 border-gray-300"
                          />
                          <span className="text-sm font-medium text-gray-700 group-hover:text-blue-500 transition-colors">Egg</span>
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center justify-between">
                        <span>Image URL</span>
                        <label className="text-xs text-blue-600 hover:text-blue-700 cursor-pointer flex items-center">
                          <ImageIcon className="w-3 h-3 mr-1" />
                          Upload Photo
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={(e) => handleItemImageUpload(e, true)} 
                          />
                        </label>
                      </label>
                      <div className="flex space-x-2">
                        <input
                          type="url"
                          required
                          className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                          value={editingItem.imageUrl}
                          onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })}
                        />
                        <button
                          type="button"
                          disabled={isGeneratingImage}
                          onClick={() => handleAIGenerateImage(editingItem.name, true)}
                          className="bg-indigo-500 hover:bg-indigo-600 text-white p-3 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center"
                          title="Generate with AI"
                        >
                          {isGeneratingImage ? (
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Wand2 className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">Recommended: 800x600px, Max 2MB</p>
                    </div>
                  </div>
                  <div className="flex items-end justify-end pt-4 space-x-4">
                    <button
                      type="button"
                      onClick={() => setEditingItem(null)}
                      className="px-8 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-blue-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-600 transition-all"
                    >
                      Update Item
                    </button>
                  </div>
                </div>
              </motion.form>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <DragDropContext onDragEnd={onDragEnd}>
                <table className="w-full text-left">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider w-10"></th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Item</th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Category</th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Price</th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Pkg. Chg</th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <Droppable droppableId="menu-items">
                    {(provided) => (
                      <tbody 
                        {...provided.droppableProps} 
                        ref={provided.innerRef}
                        className="divide-y divide-gray-100"
                      >
                        {menuItems.map((item, index) => (
                          // @ts-ignore
                          <Draggable key={item.id} draggableId={item.id} index={index}>
                            {(provided: any, snapshot: any) => (
                              <tr 
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                className={`hover:bg-gray-50 transition-colors ${snapshot.isDragging ? 'bg-orange-50 shadow-lg' : ''}`}
                              >
                                <td className="px-4 py-4">
                                  <div {...provided.dragHandleProps} className="p-2 text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing">
                                    <GripVertical className="w-5 h-5" />
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center space-x-3">
                                    <img src={item.imageUrl} className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                                    <span className="font-bold text-gray-900">{item.name}</span>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-gray-600">{item.category}</td>
                                <td className="px-6 py-4 font-bold text-orange-500">{formatPrice(item.price)}</td>
                                <td className="px-6 py-4 text-gray-500">{item.packagingCharge ? formatPrice(item.packagingCharge) : '—'}</td>
                                <td className="px-6 py-4">
                                  <button
                                    onClick={() => toggleAvailability(item.id)}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                                      item.isAvailable ? 'bg-orange-500' : 'bg-gray-200'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                        item.isAvailable ? 'translate-x-6' : 'translate-x-1'
                                      }`}
                                    />
                                  </button>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center justify-end space-x-2">
                                    <button 
                                      onClick={() => {
                                        setEditingItem(item);
                                        setIsAddingItem(false);
                                      }}
                                      className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                                    >
                                      <Edit3 className="w-5 h-5" />
                                    </button>
                                    <button 
                                      onClick={() => handleDeleteItem(item.id)}
                                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-5 h-5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </tbody>
                    )}
                  </Droppable>
                </table>
              </DragDropContext>
            </div>
          </motion.div>
        ) : activeTab === 'slides' ? (
          <motion.div
            key="slides"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center">
              <button
                onClick={() => setShowRestoreConfirm('slides')}
                className="text-gray-500 hover:text-orange-500 font-bold flex items-center space-x-2 transition-colors"
              >
                <TrendingUp className="w-5 h-5" />
                <span>Restore Initial Slides</span>
              </button>
              <button
                onClick={() => {
                  setIsAddingSlide(!isAddingSlide);
                  setEditingSlide(null);
                }}
                className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 shadow-lg shadow-orange-200"
              >
                <Plus className="w-5 h-5" />
                <span>Add New Slide</span>
              </button>
            </div>

            {isAddingSlide && (
              <motion.form
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleAddSlide}
                className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-gray-900 mb-4 col-span-full">Add New Hero Slide</h3>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Slide Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Delicious Food, Delivered Fast"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                      value={newSlide.title}
                      onChange={(e) => setNewSlide({ ...newSlide, title: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Subtitle</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Order from the best restaurants..."
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                      value={newSlide.subtitle}
                      onChange={(e) => setNewSlide({ ...newSlide, subtitle: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Image URL</label>
                    <input
                      type="url"
                      required
                      placeholder="https://images.unsplash.com/..."
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                      value={newSlide.url}
                      onChange={(e) => setNewSlide({ ...newSlide, url: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end justify-end pt-4">
                    <button
                      type="submit"
                      className="bg-orange-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all"
                    >
                      Save Slide
                    </button>
                  </div>
                </div>
              </motion.form>
            )}

            {editingSlide && (
              <motion.form
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleUpdateSlide}
                className="bg-blue-50 p-8 rounded-2xl shadow-xl border border-blue-100 grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="space-y-4">
                  <div className="flex justify-between items-center col-span-full mb-4">
                    <h3 className="text-xl font-bold text-gray-900">Edit Hero Slide</h3>
                    <button 
                      type="button"
                      onClick={() => setEditingSlide(null)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <XCircle className="w-6 h-6" />
                    </button>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Slide Title</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                      value={editingSlide.title}
                      onChange={(e) => setEditingSlide({ ...editingSlide, title: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Subtitle</label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                      value={editingSlide.subtitle}
                      onChange={(e) => setEditingSlide({ ...editingSlide, subtitle: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Image URL</label>
                    <input
                      type="url"
                      required
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-blue-500 outline-none"
                      value={editingSlide.url}
                      onChange={(e) => setEditingSlide({ ...editingSlide, url: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end justify-end pt-4 space-x-4">
                    <button
                      type="button"
                      onClick={() => setEditingSlide(null)}
                      className="px-8 py-3 rounded-xl font-bold text-gray-500 hover:bg-gray-100 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-blue-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-600 transition-all"
                    >
                      Update Slide
                    </button>
                  </div>
                </div>
              </motion.form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {heroSlides.length === 0 ? (
                <div className="col-span-full bg-white p-20 rounded-3xl text-center border border-dashed border-gray-200">
                  <p className="text-gray-500 text-lg">No hero slides found. Click "Restore Initial Slides" to add defaults.</p>
                </div>
              ) : (
                heroSlides.map((slide) => (
                  <div key={slide.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden group">
                    <div className="relative h-40">
                      <img src={slide.url} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity space-x-4">
                        <button 
                          onClick={() => {
                            setEditingSlide(slide);
                            setIsAddingSlide(false);
                          }}
                          className="bg-blue-500 text-white p-3 rounded-full hover:bg-blue-600 transition-all"
                        >
                          <Edit3 className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleDeleteSlide(slide.id)}
                          className="bg-red-500 text-white p-3 rounded-full hover:bg-red-600 transition-all"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="p-4">
                      <h4 className="font-bold text-gray-900 line-clamp-1">{slide.title}</h4>
                      <p className="text-sm text-gray-500 line-clamp-1">{slide.subtitle}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        ) : activeTab === 'customers' ? (
          <motion.div
            key="customers"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex justify-end">
              <button
                onClick={exportCustomersToExcel}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 shadow-lg shadow-blue-100"
              >
                <Users className="w-5 h-5" />
                <span>Download Customer List</span>
              </button>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Total Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center text-orange-500 text-xs font-bold">
                            {u.displayName.charAt(0)}
                          </div>
                          <span className="font-bold text-gray-900">{u.displayName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{u.email}</td>
                      <td className="px-6 py-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleUpdateUserRole(u.uid, e.target.value as UserProfile['role'])}
                          className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase border-none outline-none focus:ring-0 cursor-pointer ${
                            u.role === 'admin' ? 'bg-purple-100 text-purple-600' : 
                            u.role === 'customer-care' ? 'bg-indigo-100 text-indigo-600' :
                            'bg-blue-100 text-blue-600'
                          }`}
                        >
                          <option value="customer">Customer</option>
                          <option value="customer-care">Customer Care</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 font-bold text-gray-900">
                        {orders.filter(o => o.customerId === u.uid).length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : activeTab === 'stats' ? (
          <motion.div
            key="stats"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-2">
                <div className="w-12 h-12 bg-green-100 rounded-2xl flex items-center justify-center text-green-600">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <p className="text-sm text-gray-500 font-medium">Today's Sales</p>
                <p className="text-2xl font-black text-gray-900">{formatPrice(stats.todaySales)}</p>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-2">
                <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600">
                  <Calendar className="w-6 h-6" />
                </div>
                <p className="text-sm text-gray-500 font-medium">Monthly Sales</p>
                <p className="text-2xl font-black text-gray-900">{formatPrice(stats.monthlySales)}</p>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-2">
                <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center text-orange-600">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <p className="text-sm text-gray-500 font-medium">Total Orders</p>
                <p className="text-2xl font-black text-gray-900">{stats.totalOrders}</p>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-2">
                <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center text-red-600">
                  <Clock className="w-6 h-6" />
                </div>
                <p className="text-sm text-gray-500 font-medium">Pending Orders</p>
                <p className="text-2xl font-black text-gray-900">{stats.pendingOrders}</p>
              </div>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
              <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center space-x-2">
                <BarChart3 className="w-6 h-6 text-orange-500" />
                <span>Sales Performance</span>
              </h3>
              <div className="h-64 flex items-end justify-between gap-2">
                {/* Simple bar chart representation */}
                {Array.from({ length: 7 }).map((_, i) => {
                  const day = new Date();
                  day.setDate(day.getDate() - (6 - i));
                  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
                  const dayEnd = dayStart + 86400000;
                  const daySales = orders
                    .filter(o => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= dayStart && new Date(o.createdAt).getTime() < dayEnd)
                    .reduce((sum, o) => sum + o.totalAmount, 0);
                  
                  const maxSales = Math.max(...Array.from({ length: 7 }).map((_, j) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (6 - j));
                    const ds = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
                    const de = ds + 86400000;
                    return orders
                      .filter(o => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= ds && new Date(o.createdAt).getTime() < de)
                      .reduce((sum, o) => sum + o.totalAmount, 0);
                  }), 1000);

                  const height = (daySales / maxSales) * 100;

                  return (
                    <div key={i} className="flex-1 flex flex-col items-center group">
                      <div className="relative w-full flex justify-center">
                        <div 
                          className="w-full max-w-[40px] bg-orange-100 group-hover:bg-orange-500 transition-all rounded-t-lg"
                          style={{ height: `${Math.max(height, 5)}%` }}
                        />
                        <div className="absolute -top-8 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 text-white text-[10px] px-2 py-1 rounded font-bold whitespace-nowrap">
                          {formatPrice(daySales)}
                        </div>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 font-bold uppercase">
                        {day.toLocaleDateString('en-US', { weekday: 'short' })}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : activeTab === 'categories' ? (
          <motion.div
            key="categories"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center">
              <button
                onClick={() => setShowRestoreConfirm('categories')}
                className="text-gray-500 hover:text-orange-500 font-bold flex items-center space-x-2 transition-colors"
              >
                <TrendingUp className="w-5 h-5" />
                <span>Restore Initial Categories</span>
              </button>
              <button
                onClick={() => setIsAddingCategory(!isAddingCategory)}
                className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-xl font-bold transition-all flex items-center space-x-2 shadow-lg shadow-orange-200"
              >
                <Plus className="w-5 h-5" />
                <span>Add New Category</span>
              </button>
            </div>

            {isAddingCategory && (
              <motion.form
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleAddCategory}
                className="bg-white p-8 rounded-2xl shadow-xl border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
              >
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Parent Category (Optional)</label>
                  <select
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                    value={newCategoryParentId}
                    onChange={(e) => setNewCategoryParentId(e.target.value)}
                  >
                    <option value="">None (Top Level)</option>
                    {categories.filter(c => !c.parentId).map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Category Name</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Chinese, Italian, etc."
                  />
                </div>
                <button
                  type="submit"
                  className="bg-orange-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all"
                >
                  Add Category
                </button>
              </motion.form>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Category Name</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Items Count</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider">Availability</th>
                    <th className="px-6 py-4 text-sm font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-20 text-center text-gray-500">
                        No categories found. Click "Restore Initial Categories" to add defaults.
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => (
                      <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-900">{cat.name}</div>
                          {cat.parentId && (
                            <div className="text-xs text-gray-400 flex items-center">
                              <span className="mr-1">Parent:</span>
                              <span className="bg-gray-100 px-1.5 py-0.5 rounded">{categories.find(c => c.id === cat.parentId)?.name}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {cat.parentId 
                            ? menuItems.filter(item => item.subCategory === cat.name).length
                            : menuItems.filter(item => item.category === cat.name).length
                          } items
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleCategoryAvailability(cat)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                              cat.isAvailable ? 'bg-orange-500' : 'bg-gray-200'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                cat.isAvailable ? 'translate-x-6' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button 
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Category"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="settings"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center space-x-2">
                  <Settings className="w-6 h-6 text-orange-500" />
                  <span>Branding & Contact</span>
                </h3>
                <form onSubmit={handleUpdateContact} className="space-y-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">Header Logo</label>
                      <div className="flex items-center space-x-4">
                        <div className="w-16 h-16 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 flex items-center justify-center overflow-hidden">
                          {contactInfo.logoUrl ? (
                            <img src={contactInfo.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                          ) : (
                            <ImageIcon className="w-6 h-6 text-gray-300" />
                          )}
                        </div>
                        <label className="cursor-pointer bg-orange-50 text-orange-600 px-4 py-2 rounded-lg font-bold hover:bg-orange-100 transition-colors">
                          <span>Upload Logo</span>
                          <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                        </label>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2">Recommended: Square (512x512px) or Horizontal (1024x256px), Max 2MB</p>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <MapPin className="w-4 h-4 mr-2 text-orange-500" />
                        Location Address
                      </label>
                      <textarea
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none h-24"
                        value={contactInfo.address}
                        onChange={(e) => setContactInfo({ ...contactInfo, address: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <UtensilsCrossed className="w-4 h-4 mr-2 text-orange-500" />
                        Restaurant Name
                      </label>
                      <input
                        type="text"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={contactInfo.name || ''}
                        onChange={(e) => setContactInfo({ ...contactInfo, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <Phone className="w-4 h-4 mr-2 text-orange-500" />
                        Phone Number
                      </label>
                      <input
                        type="text"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={contactInfo.phone}
                        onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <Mail className="w-4 h-4 mr-2 text-orange-500" />
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={contactInfo.email}
                        onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-1 flex items-center">
                        <span className="mr-2">💬</span>
                        WhatsApp Number (for links)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 919876543210"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                        value={contactInfo.whatsapp}
                        onChange={(e) => setContactInfo({ ...contactInfo, whatsapp: e.target.value })}
                      />
                      <p className="text-xs text-gray-400 mt-1">Include country code without + or spaces (e.g. 91 for India)</p>
                    </div>
                  </div>
                  <div className="pt-4">
                    <button
                      type="submit"
                      className="w-full bg-orange-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all shadow-lg shadow-orange-100"
                    >
                      Update Contact Details
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-8">
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center space-x-2">
                    <Truck className="w-6 h-6 text-orange-500" />
                    <span>Delivery Settings</span>
                  </h3>
                  <form onSubmit={handleUpdateDeliverySettings} className="space-y-6">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">
                          Free Delivery Threshold (₹)
                        </label>
                        <input
                          type="number"
                          required
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                          value={deliverySettings.threshold}
                          onChange={(e) => setDeliverySettings({ ...deliverySettings, threshold: Number(e.target.value) })}
                        />
                        <p className="text-xs text-gray-400 mt-1">Orders above this amount will have 0 delivery charge.</p>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">
                          Delivery Fee (₹)
                        </label>
                        <input
                          type="number"
                          required
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                          value={deliverySettings.fee}
                          onChange={(e) => setDeliverySettings({ ...deliverySettings, fee: Number(e.target.value) })}
                        />
                        <p className="text-xs text-gray-400 mt-1">Fee applied if order total is less than the threshold.</p>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">
                          GST Percentage (%)
                        </label>
                        <input
                          type="number"
                          required
                          step="0.1"
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-500 outline-none"
                          value={deliverySettings.gstPercentage || 0}
                          onChange={(e) => setDeliverySettings({ ...deliverySettings, gstPercentage: Number(e.target.value) })}
                        />
                        <p className="text-xs text-gray-400 mt-1">GST applied on final total amount.</p>
                      </div>
                    </div>
                    <div className="pt-4">
                      <button
                        type="submit"
                        className="w-full bg-orange-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-orange-600 transition-all shadow-lg shadow-orange-100"
                      >
                        Update Delivery Settings
                      </button>
                    </div>
                  </form>
                </div>

                <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-gray-900 flex items-center space-x-2">
                      <TrendingUp className="w-6 h-6 text-orange-500" />
                      <span>Coupon Management</span>
                    </h3>
                    <button
                      onClick={() => setIsAddingCoupon(!isAddingCoupon)}
                      className="text-orange-500 font-bold text-sm hover:underline"
                    >
                      {isAddingCoupon ? 'Cancel' : '+ Add Coupon'}
                    </button>
                  </div>

                  {isAddingCoupon && (
                    <form onSubmit={handleAddCoupon} className="space-y-4 mb-8 p-4 bg-orange-50 rounded-2xl border border-orange-100">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Coupon Code</label>
                          <input
                            type="text"
                            required
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:border-orange-500 uppercase"
                            value={newCoupon.code}
                            onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                            placeholder="SAVE50"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Discount (%)</label>
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:border-orange-500"
                            value={newCoupon.discountPercentage}
                            onChange={(e) => setNewCoupon({ ...newCoupon, discountPercentage: Number(e.target.value) })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Max Discount (₹)</label>
                          <input
                            type="number"
                            required
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:border-orange-500"
                            value={newCoupon.maxDiscountAmount}
                            onChange={(e) => setNewCoupon({ ...newCoupon, maxDiscountAmount: Number(e.target.value) })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Min Order (₹)</label>
                          <input
                            type="number"
                            required
                            className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:border-orange-500"
                            value={newCoupon.minOrderAmount}
                            onChange={(e) => setNewCoupon({ ...newCoupon, minOrderAmount: Number(e.target.value) })}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Target Audience</label>
                        <select
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 outline-none focus:border-orange-500"
                          value={newCoupon.targetAudience}
                          onChange={(e) => setNewCoupon({ ...newCoupon, targetAudience: e.target.value as 'all' | 'selective' })}
                        >
                          <option value="all">All Customers</option>
                          <option value="selective">Selective Registered Customers</option>
                        </select>
                      </div>
                      {newCoupon.targetAudience === 'selective' && (
                        <div>
                          <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Select Customers</label>
                          <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-2 bg-white">
                            {users.filter(u => u.role === 'customer').map(u => (
                              <label key={u.uid} className="flex items-center space-x-2 py-1 hover:bg-gray-50 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={newCoupon.selectedUserIds?.includes(u.uid)}
                                  onChange={(e) => {
                                    const ids = newCoupon.selectedUserIds || [];
                                    if (e.target.checked) {
                                      setNewCoupon({ ...newCoupon, selectedUserIds: [...ids, u.uid] });
                                    } else {
                                      setNewCoupon({ ...newCoupon, selectedUserIds: ids.filter(id => id !== u.uid) });
                                    }
                                  }}
                                  className="rounded text-orange-500"
                                />
                                <span className="text-sm">{u.displayName} ({u.phoneNumber})</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Valid Days</label>
                        <div className="flex flex-wrap gap-2">
                          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                            <button
                              key={day}
                              type="button"
                              onClick={() => {
                                const days = newCoupon.validDays;
                                if (days.includes(day)) {
                                  setNewCoupon({ ...newCoupon, validDays: days.filter(d => d !== day) });
                                } else {
                                  setNewCoupon({ ...newCoupon, validDays: [...days, day] });
                                }
                              }}
                              className={`px-3 py-1 rounded-full text-[10px] font-bold transition-colors ${
                                newCoupon.validDays.includes(day)
                                  ? 'bg-orange-500 text-white'
                                  : 'bg-white text-gray-400 border border-gray-200'
                              }`}
                            >
                              {day.slice(0, 3)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-orange-500 text-white py-2 rounded-lg font-bold hover:bg-orange-600 transition-all"
                      >
                        Create Coupon
                      </button>
                    </form>
                  )}

                  <div className="space-y-3">
                    {coupons.length === 0 ? (
                      <p className="text-center text-gray-400 text-sm py-4">No coupons created yet.</p>
                    ) : (
                      coupons.map(coupon => (
                        <div key={coupon.id} className="flex items-center justify-between p-4 rounded-2xl border border-gray-100 hover:border-orange-200 transition-colors">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-black text-gray-900">{coupon.code}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-orange-100 text-orange-600 rounded-full">
                                {coupon.discountPercentage}% OFF
                              </span>
                            </div>
                            <p className="text-[10px] text-gray-400 font-medium mt-1">
                              Max ₹{coupon.maxDiscountAmount} • Min ₹{coupon.minOrderAmount}
                            </p>
                            <div className="flex gap-1 mt-1">
                              {coupon.validDays.length === 7 ? (
                                <span className="text-[9px] text-gray-500 font-bold">EVERYDAY</span>
                              ) : (
                                coupon.validDays.map(d => (
                                  <span key={d} className="text-[9px] text-gray-500 font-bold uppercase">{d.slice(0, 3)}</span>
                                ))
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => toggleCouponStatus(coupon)}
                              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${
                                coupon.isActive ? 'bg-green-500' : 'bg-gray-200'
                              }`}
                            >
                              <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${coupon.isActive ? 'translate-x-5' : 'translate-x-1'}`} />
                            </button>
                            <button
                              onClick={() => handleDeleteCoupon(coupon.id)}
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
