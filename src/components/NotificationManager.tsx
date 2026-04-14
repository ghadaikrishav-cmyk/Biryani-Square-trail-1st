import { useEffect, useRef } from 'react';
import { store } from '../lib/store';
import { UserProfile, Order } from '../types';
import { toast } from 'sonner';
import { playSound } from '../lib/notifications';
import { Bell, CheckCircle } from 'lucide-react';

export default function NotificationManager({ user }: { user: UserProfile | null }) {
  const prevStatuses = useRef<Record<string, Order['status']>>({});
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (!user) return;

    const unsubscribe = store.subscribeUserOrders(user.uid, (orders) => {
      if (isFirstLoad.current) {
        // Just populate the initial state
        orders.forEach(order => {
          prevStatuses.current[order.id] = order.status;
        });
        isFirstLoad.current = false;
        return;
      }

      orders.forEach(order => {
        const prevStatus = prevStatuses.current[order.id];
        
        // If status changed to ready-for-pickup
        if (prevStatus && prevStatus !== order.status && order.status === 'ready-for-pickup') {
          playSound('READY_FOR_PICKUP');
          toast.success('Order Ready for Pickup!', {
            description: `Your order #${order.id.slice(-6)} is ready at the restaurant.`,
            icon: <CheckCircle className="w-5 h-5 text-green-500" />,
            duration: 15000,
          });
        }
        
        // Update the ref
        prevStatuses.current[order.id] = order.status;
      });
    });

    return () => unsubscribe();
  }, [user]);

  return null;
}
