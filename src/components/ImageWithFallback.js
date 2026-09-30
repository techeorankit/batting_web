// components/ImageWithFallback.tsx
"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { DEFAULT_IMAGE_URL } from '@/lib/api';

const ImageWithFallback = ({ 
  src, 
  fallbackSrc = DEFAULT_IMAGE_URL,
  alt, 
  ...rest 
}) => {
  const [imgSrc, setImgSrc] = useState(src);
  const [error, setError] = useState(false);

  // Reset error state if the main source (src) changes
  useEffect(() => {
    setImgSrc(src);
    setError(false);
  }, [src]);

  return (
    <Image
      {...rest}
      src={imgSrc}
      alt={alt}
      // onError={handleError}
      // Optional: use onLoadingComplete to catch naturalWidth === 0 for some errors
      // onLoad={(result) => {
      //   if (result.naturalWidth === 0) {
      //     handleError();
      //   }
      // }}
    />
  );
};

export default ImageWithFallback;
