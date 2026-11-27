import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { imageSource } from '../utils/images';

export function ProductImage({
  url,
  alt,
  className = '',
  eager = false,
}: {
  url?: string | null;
  alt: string;
  className?: string;
  eager?: boolean;
}) {
  const source = imageSource(url);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [source]);
  return (
    <div className={`product-image ${className}`}>
      {source && !failed ? (
        <img
          src={source}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : 'auto'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="flex h-full min-h-24 flex-col items-center justify-center gap-2 text-muted">
          <ImageOff size={24} aria-hidden="true" />
          <span className="text-xs">Image unavailable</span>
        </div>
      )}
    </div>
  );
}
