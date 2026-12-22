import React, { useState } from "react";
import { Sprout } from "lucide-react";

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  label?: string;
}

export function ResilientImage({ src, alt, className = "", label }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE4D3] to-[#D8DFD4] text-[#1B4332] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Sprout className="w-8 h-8 mb-2 opacity-75" />
        <span className="text-xs font-medium tracking-wide px-3 text-center opacity-80">
          {label || alt}
        </span>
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
