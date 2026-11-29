import { useEffect, useState, type ReactNode } from 'react';
import { useImageAsset } from '../assets/assetManifest';

interface AssetGraphicProps {
  candidates: readonly string[];
  alt: string;
  className?: string;
  fallback: ReactNode;
}

/**
 * Renders a user-supplied .png / .jpg image when present in public/assets/,
 * seamlessly falling back to the built-in SVG / vector graphic otherwise.
 */
export function AssetGraphic({
  candidates,
  alt,
  className = 'w-full h-full object-contain',
  fallback,
}: AssetGraphicProps) {
  const url = useImageAsset(candidates);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [url]);

  if (!url || failedUrl === url) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={url}
      alt={alt}
      draggable={false}
      onError={() => setFailedUrl(url)}
      className={className}
    />
  );
}
