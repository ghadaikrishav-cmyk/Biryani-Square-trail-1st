import React from 'react';
import { Plus, Minus, Trash2 } from 'lucide-react';
import { MenuItem } from '../types';
import { formatPrice } from '../lib/utils';
import { useCart } from '../lib/CartContext';
import { motion, AnimatePresence } from 'motion/react';

const MenuItemCard: React.FC<{ item: MenuItem }> = ({ item }) => {
  const { items, addToCart, updateQuantity, removeFromCart } = useCart();
  const cartItem = items.find(i => i.id === item.id);

  return (
    <motion.div 
      whileHover={{ y: -2 }}
      className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 transition-all"
    >
      <div className="flex items-center space-x-4">
        {/* Image on the left */}
        <div className="relative w-24 h-24 flex-shrink-0">
          <img 
            src={item.imageUrl} 
            alt={item.name}
            className="w-full h-full object-cover rounded-xl"
            referrerPolicy="no-referrer"
          />
          {item.dietaryType && (
            <div className="absolute -top-1 -left-1 bg-white p-0.5 rounded shadow-sm border border-gray-100">
              <div className={`w-2.5 h-2.5 rounded-full border ${
                item.dietaryType === 'veg' ? 'bg-green-500 border-green-600' : 
                item.dietaryType === 'egg' ? 'bg-yellow-500 border-yellow-600' :
                'bg-red-500 border-red-600'
              }`} />
            </div>
          )}
        </div>
        
        {/* Content in the middle */}
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-gray-900 truncate">{item.name}</h3>
          <p className="text-orange-500 font-bold mb-1">{formatPrice(item.price)}</p>
          <p className="text-gray-500 text-xs line-clamp-1">{item.description}</p>
        </div>

        {/* Quantity selector on the right */}
        <div className="flex-shrink-0">
          <AnimatePresence mode="wait">
            {cartItem ? (
              <motion.div 
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="flex items-center space-x-3"
              >
                <button
                  onClick={() => {
                    if (cartItem.quantity === 1) {
                      removeFromCart(item.id);
                    } else {
                      updateQuantity(item.id, -1);
                    }
                  }}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  {cartItem.quantity === 1 ? <Trash2 className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                </button>
                
                <span className="font-black text-gray-900 text-lg min-w-[1.5rem] text-center">
                  {cartItem.quantity}
                </span>
                
                <button
                  onClick={() => updateQuantity(item.id, 1)}
                  className="p-1.5 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </motion.div>
            ) : (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => addToCart(item)}
                disabled={!item.isAvailable}
                className="bg-orange-50 hover:bg-orange-500 hover:text-white text-orange-500 p-2 rounded-xl transition-all disabled:opacity-50"
              >
                <Plus className="w-6 h-6" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};

export default MenuItemCard;
