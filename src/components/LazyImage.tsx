import React, { useState, useEffect, useRef } from 'react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt?: string;
  className?: string;
  placeholderClassName?: string;
  parentClassName?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
}

export function LazyImage({ 
  src, 
  alt, 
  className, 
  placeholderClassName = '', 
  parentClassName = 'w-full h-full',
  ...props 
}: LazyImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHasError(false);
    setIsLoaded(false);
  }, [src]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInView(true);
            if (containerRef.current) {
              observer.unobserve(containerRef.current);
            }
          }
        });
      },
      {
        rootMargin: '150px', // start downloading slightly earlier
      }
    );

    const currentRef = containerRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, []);

  const isSlowMode = (() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('nuvvo_slow_internet_mode') === 'true';
    } catch {
      return false;
    }
  })();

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
          loading="lazy"
          decoding="async"
          fetchPriority={isSlowMode ? 'low' : undefined}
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
