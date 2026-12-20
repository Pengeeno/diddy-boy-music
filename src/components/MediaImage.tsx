import { useState, type ReactNode } from 'react';
import { Disc3 } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  accentColor?: string;
  className?: string;
  fallbackLabel?: string;
  fallbackIcon?: ReactNode;
}

export function MediaImage({
  src,
  alt,
  accentColor = '#D49B4B',
  className = 'w-full h-full object-cover',
  fallbackLabel,
  fallbackIcon,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
        style={{
          background: `radial-gradient(circle at 28% 24%, ${accentColor}38, #141418 72%)`,
        }}
        role="img"
        aria-label={alt}
      >
        {fallbackIcon || <Disc3 className="w-8 h-8 text-white/40 mb-2" />}
        {fallbackLabel && (
          <span className="font-display text-xs font-medium text-white/60 line-clamp-2 max-w-[90%]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
