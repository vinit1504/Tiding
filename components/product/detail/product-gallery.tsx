"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { HangingOfferRibbon } from "./offer-ribbon";

export interface ProductGalleryProps {
  images: string[];
  productName: string;
  discount: number;
  available: boolean;
}

export function ProductGallery({
  images,
  productName,
  discount,
  available,
}: ProductGalleryProps) {
  const [activeImg, setActiveImg] = useState(0);
  const [imageError, setImageError] = useState(false);

  React.useEffect(() => {
    setActiveImg(0);
    setImageError(false);
  }, [images]);

  const currentImage = images[activeImg];

  const handleSelectImage = (index: number) => {
    setActiveImg(index);
    setImageError(false);
  };

  return (
    <div className="w-full">
      {/* Main Image Frame */}
      <div className="relative mx-auto aspect-square w-full max-w-[480px] overflow-hidden rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50 via-white to-emerald-50/40">
        {/* Hanging Offer Ribbon */}
        <HangingOfferRibbon discount={discount} />

        {currentImage && !imageError ? (
          <Image
            src={currentImage}
            alt={`${productName} - image ${activeImg + 1}`}
            fill
            loading="eager"
            fetchPriority="high"
            unoptimized={currentImage.includes("localhost")}
            sizes="(max-width: 1024px) 100vw, 480px"
            className={`object-contain p-3 transition-opacity duration-200 ${
              available ? "" : "opacity-50 grayscale"
            }`}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70">
              <Package className="h-9 w-9 text-[#318616]/70" />
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-sm font-bold text-slate-700 line-clamp-2">{productName}</p>
              <p className="text-xs font-medium text-slate-400">Product image not available</p>
            </div>
          </div>
        )}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => handleSelectImage(i)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-white transition cursor-pointer ${
                i === activeImg
                  ? "border-[#318616] ring-2 ring-[#318616]/20 shadow-sm"
                  : "border-slate-200 opacity-75 hover:opacity-100"
              }`}
            >
              <Image
                src={src}
                alt={`${productName} view ${i + 1}`}
                fill
                loading="lazy"
                unoptimized={src.includes("localhost")}
                sizes="64px"
                className="object-contain p-1"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
