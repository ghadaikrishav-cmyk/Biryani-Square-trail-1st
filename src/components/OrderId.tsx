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
  highlightClass = "text-orange-500",
  showHash = true
}) => {
  // If the ID is a short random string (old format), just show it normally
  if (!id.startsWith('BS') || id.length < 4) {
    return <span className={cn("font-mono", className)}>{showHash && "#"}{id.toUpperCase()}</span>;
  }

  const prefix = id.slice(0, -4);
  const lastFour = id.slice(-4);

  return (
    <span className={cn("font-mono inline-flex items-center", className)}>
      {showHash && "#"}
      <span>{prefix}</span>
      <span className={cn("font-bold", highlightClass)}>{lastFour}</span>
    </span>
  );
};
