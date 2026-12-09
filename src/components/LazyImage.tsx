import React, { useState, useEffect, useRef } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt?: string;
  className?: string;
  placeholderClassName?: string;
  parentClassName?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
}

// Single shared IntersectionObserver across all LazyImage instances (eliminates 50+ per-card observers)
const observerCallbacks = new WeakMap<Element, () => void>();
let sharedObserver: IntersectionObserver | null = null;

function getSharedImageObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return null;
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = observerCallbacks.get(entry.target);
            if (cb) {
              cb();
              observerCallbacks.delete(entry.target);
            }
            sharedObserver?.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '180px' }
    );
  }
  return sharedObserver;
}

// Cached slow-internet-mode flag to avoid synchronous localStorage reads on every card render
let cachedSlowMode: boolean | null = null;
function readSlowInternetMode(): boolean {
  if (cachedSlowMode !== null) return cachedSlowMode;
  try {
    cachedSlowMode =
      typeof window !== 'undefined' &&
      window.localStorage.getItem('nuvvo_slow_internet_mode') === 'true';
  } catch {
    cachedSlowMode = false;
  }
  return cachedSlowMode;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'nuvvo_slow_internet_mode') {
      cachedSlowMode = e.newValue === 'true';
    }
  });
}

function shouldRenderImmediately(src: string | undefined, loadingProp?: 'eager' | 'lazy'): boolean {
  if (loadingProp === 'eager') return true;
  if (!src) return false;
  return src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/assets/');
}

export function LazyImage({
  src,
  alt,
  className,
  placeholderClassName = '',
  parentClassName = 'w-full h-full',
  loading,
  ...props
}: LazyImageProps) {
  const immediate = shouldRenderImmediately(src, loading);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isInView, setIsInView] = useState(immediate);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
    if (shouldRenderImmediately(src, loading)) {
      setIsInView(true);
    }
  }, [src, loading]);

  useEffect(() => {
    if (isInView) return;
    const observer = getSharedImageObserver();
    if (!observer) {
      setIsInView(true);
      return;
    }

    const currentRef = containerRef.current;
    if (!currentRef) return;

    observerCallbacks.set(currentRef, () => setIsInView(true));
    observer.observe(currentRef);

    return () => {
      observerCallbacks.delete(currentRef);
      observer.unobserve(currentRef);
    };
  }, [isInView]);

  const isSlowMode = readSlowInternetMode();

  const optimizedSrc = (() => {
    if (!isSlowMode || !src) return src;
    if (src.includes('images.unsplash.com')) {
      return src.replace(/([?&])w=\d+/g, '$1w=320').replace(/([?&])q=\d+/g, '$1q=45');
    }
    return src;
  })();

  const showFallback = !optimizedSrc || hasError;

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${parentClassName} ${placeholderClassName}`}>
      {/* Transparent or subtle shimmer/Skeleton placeholder */}
      {!isLoaded && !showFallback && (
        <div className="absolute inset-0 bg-slate-100 dark:bg-zinc-800 animate-pulse w-full h-full z-[1]" />
      )}

      {showFallback ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 to-amber-50 dark:from-zinc-800 dark:to-zinc-900 text-orange-400 dark:text-orange-500/70 select-none">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-7 h-7 opacity-80"
          >
            <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
            <path d="M7 2v20" />
            <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
          </svg>
        </div>
      ) : isInView ? (
        <img
          src={optimizedSrc}
          alt={alt}
          loading={loading || 'lazy'}
          decoding="async"
          fetchPriority={isSlowMode ? 'low' : props.fetchPriority}
          onLoad={() => setIsLoaded(true)}
          onError={() => {
            setHasError(true);
            setIsLoaded(true);
          }}
          className={`${className || ''} transition-all duration-300 ${isLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}
          {...props}
        />
      ) : (
        <div className="w-full h-full bg-slate-100 dark:bg-zinc-850" />
      )}
    </div>
  );
}

export default LazyImage;
