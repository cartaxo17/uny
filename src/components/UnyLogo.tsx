import React from 'react';

interface UnyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
}

export const UnyLogo: React.FC<UnyLogoProps> = ({ size = 'md', onDark = false }) => {
  const heightClass =
    size === 'sm'
      ? 'h-8'
      : size === 'lg'
        ? 'h-12'
        : 'h-10';

  return (
    <img
      src={onDark ? '/uny-logo-dark.png' : '/uny-logo.png'}
      alt="Uny"
      className={`${heightClass} w-auto object-contain select-none pointer-events-none shrink-0`}
    />
  );
};
