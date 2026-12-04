import React from 'react';
import { cn } from '@/lib/utils';

interface StorybookCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'interactive' | 'sunken';
  className?: string;
  borderColor?: string;
}

export const StorybookCard: React.FC<StorybookCardProps> = ({
  children,
  variant = 'default',
  className,
  borderColor = 'border-ink',
  ...props
}) => {
  const baseStyles = 'relative rounded-2xl bg-ivory transition-transform duration-150';

  const variants = {
    default: `border-2 ${borderColor} shadow-tactile`,
    elevated: `border-2 ${borderColor} shadow-tactile-lg`,
    interactive: `border-2 ${borderColor} shadow-tactile hover:-translate-y-0.5 active:translate-y-1 active:shadow-tactile-sm cursor-pointer`,
    sunken: 'border-2 border-kraft bg-linen/50',
  };

  return (
    <div className={cn(baseStyles, variants[variant], className)} {...props}>
      {children}
    </div>
  );
};
