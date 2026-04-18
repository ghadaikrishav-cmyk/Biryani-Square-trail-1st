import React from 'react';
import { cn } from '../lib/utils';

interface OrderIdProps {
  id: string;
  className?: string;
  highlightClass?: string;
  showHash?: boolean;
}

export const OrderId: React.FC<OrderIdProps> = ({ 
  id, 
  className, 
  highlightClass = "text-orange-600 font-black",
  showHash = true
}) => {
  // If the ID is a short random string (old format), just show it normally
  const cleanId = id.startsWith('#') ? id.slice(1) : id;
  
  if (!cleanId.toUpperCase().startsWith('BS') || cleanId.length < 6) {
    return <span className={cn("font-mono", className)}>{showHash && "#"}{cleanId.toUpperCase()}</span>;
  }

  const prefix = cleanId.slice(0, -4);
  const lastFour = cleanId.slice(-4);

  return (
    <span className={cn("font-mono inline-flex items-center", className)}>
      {showHash && "#"}
      <span>{prefix.toUpperCase()}</span>
      <span className={cn(highlightClass)}>{lastFour}</span>
    </span>
  );
};
