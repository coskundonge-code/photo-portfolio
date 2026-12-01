'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import cloudinaryLoader from '@/lib/cloudinaryLoader';

// Photo tipi - projedeki mevcut tip ile uyumlu
interface Photo {
  id: string;
  url: string;
  title?: string;
  [key: string]: any;
}

interface LightboxProps {
  // Yeni API - fotoğraf dizisi ile çalışma
  photos?: Photo[];
  initialIndex?: number;

  // Eski API - tekil fotoğraf ile çalışma (geriye uyumluluk)
  isOpen?: boolean;
  imageUrl?: string;
  title?: string;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;

  // Ortak
  onClose: () => void;
}

export default function Lightbox(props: LightboxProps) {
  const {
    // Yeni API
    photos,
    initialIndex = 0,

    // Eski API
    isOpen: isOpenProp,
    imageUrl: imageUrlProp,
    title: titleProp,
    onPrev: onPrevProp,
    onNext: onNextProp,
    hasPrev: hasPrevProp = false,
    hasNext: hasNextProp = false,

    // Ortak
    onClose
  } = props;

  // Dizi modu mu tekil mod mu?
  const isArrayMode = Boolean(photos && photos.length > 0);

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isPortrait, setIsPortrait] = useState(false);

  // initialIndex değişince güncelle
  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex]);

  // Mevcut fotoğraf bilgileri
  const currentPhoto = isArrayMode ? photos![currentIndex] : null;
  const imageUrl = isArrayMode ? currentPhoto?.url : imageUrlProp;
  const title = isArrayMode ? currentPhoto?.title : titleProp;

  // Navigasyon durumları
  const hasPrev = isArrayMode ? currentIndex > 0 : hasPrevProp;
  const hasNext = isArrayMode ? currentIndex < (photos?.length || 0) - 1 : hasNextProp;

  const goToPrev = useCallback(() => {
    if (isArrayMode && currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else if (onPrevProp) {
      onPrevProp();
    }
  }, [isArrayMode, currentIndex, onPrevProp]);

  const goToNext = useCallback(() => {
    if (isArrayMode && currentIndex < (photos?.length || 0) - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (onNextProp) {
      onNextProp();
    }
  }, [isArrayMode, currentIndex, photos?.length, onNextProp]);

  // Gerçek resim boyutlarını tespit et (veritabanındaki metadata yanlış olabilir)
  useEffect(() => {
    if (!imageUrl) return;
    // Metadata varsa önce onu kullan, yüklenince gerçek boyutla düzelt
    if (currentPhoto?.orientation === 'portrait' || currentPhoto?.orientation === 'landscape') {
      setIsPortrait(currentPhoto.orientation === 'portrait');
    } else if (currentPhoto?.width && currentPhoto?.height) {
      setIsPortrait(currentPhoto.height > currentPhoto.width);
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) setIsPortrait(img.naturalHeight > img.naturalWidth);
    };
    // Yönü anlamak için küçük sürüm yeterli; orijinali (~10 MB) indirmeyelim
    img.src = cloudinaryLoader({ src: imageUrl, width: 64, quality: 40 });
    return () => {
      cancelled = true;
    };
  }, [imageUrl, currentPhoto?.orientation, currentPhoto?.width, currentPhoto?.height]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) goToPrev();
      if (e.key === 'ArrowRight' && hasNext) goToNext();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose, goToPrev, goToNext, hasPrev, hasNext]);

  // Eski API modunda isOpen kontrolü
  if (!isArrayMode && isOpenProp === false) {
    return null;
  }

  // Gösterilecek resim yoksa
  if (!imageUrl) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#f5f5f5] flex items-center justify-center">
      {/* Close Button */}
      <button
        onClick={onClose}
        className="absolute top-6 right-6 p-2 text-neutral-400 hover:text-neutral-800 z-10 transition-colors"
        aria-label="Kapat"
      >
        <X className="w-7 h-7" strokeWidth={1.5} />
      </button>

      {/* Previous Button */}
      {hasPrev && (
        <button
          onClick={goToPrev}
          className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 p-3 text-neutral-400 hover:text-neutral-800 transition-colors"
          aria-label="Önceki"
        >
          <ChevronLeft className="w-10 h-10" strokeWidth={1.5} />
        </button>
      )}

      {/* Framed Image.
          The photo is sized with calc() so that photo + mat + frame always fit the
          viewport on every breakpoint (mobile: 6px frame + 16px mat + 3px groove + 6px inner). */}
      <div className="relative z-40 mx-2 sm:mx-4">
        {/* Frame border - black */}
        <div
          className="border-[6px] sm:border-[10px] border-black"
          style={{
            boxShadow: '6px 6px 20px rgba(0,0,0,0.35), 3px 3px 10px rgba(0,0,0,0.2)'
          }}
        >
          {/* White mat with inner shadow from top-left light */}
          <div
            className="bg-white p-4 sm:p-10 md:p-14"
            style={{
              boxShadow: 'inset 20px 20px 45px rgba(0,0,0,0.18), inset 8px 8px 20px rgba(0,0,0,0.12)'
            }}
          >
            {/* V-groove - realistic bevel with depth */}
            <div
              style={{
                padding: '3px',
                background: 'linear-gradient(145deg, #909090 0%, #b0b0b0 30%, #d0d0d0 70%, #e8e8e8 100%)',
                boxShadow: 'inset 1px 1px 3px rgba(0,0,0,0.4), inset -1px -1px 2px rgba(255,255,255,0.6)'
              }}
            >
              {/* Inner recessed area */}
              <div
                className="p-1.5 sm:p-3"
                style={{
                  background: '#e8e8e8',
                  boxShadow: 'inset 3px 3px 8px rgba(0,0,0,0.15), inset 1px 1px 4px rgba(0,0,0,0.1)'
                }}
              >
                <Image
                  key={imageUrl}
                  loader={cloudinaryLoader}
                  src={imageUrl}
                  alt={title || 'Photo'}
                  width={isPortrait ? 1280 : 1920}
                  height={isPortrait ? 1920 : 1280}
                  quality={90}
                  sizes="100vw"
                  className="block w-auto h-auto object-contain max-w-[calc(100vw-78px)] sm:max-w-[calc(100vw-162px)] md:max-w-[calc(100vw-194px)] max-h-[calc(100vh-162px)] sm:max-h-[calc(100vh-250px)] md:max-h-[calc(100vh-282px)]"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Next Button */}
      {hasNext && (
        <button
          onClick={goToNext}
          className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 p-3 text-neutral-400 hover:text-neutral-800 transition-colors"
          aria-label="Sonraki"
        >
          <ChevronRight className="w-10 h-10" strokeWidth={1.5} />
        </button>
      )}

      {/* Counter */}
      {isArrayMode && photos && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-neutral-400 text-sm tracking-[0.2em] font-light">
          {currentIndex + 1} / {photos.length}
        </div>
      )}

      {/* Click outside to close */}
      <div className="absolute inset-0 -z-10" onClick={onClose} />
    </div>
  );
}
