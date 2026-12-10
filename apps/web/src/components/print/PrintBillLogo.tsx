import React from 'react';
import { BrandLogo } from '../ui/BrandLogo';

interface PrintBillLogoProps {
  logoDataUrl?: string;
  variant: 'thermal' | 'a5' | 'a4';
  centered?: boolean;
}

/**
 * Fixed 1cm x 1cm (10mm x 10mm) bill logo box so large uploaded pictures
 * always resize cleanly into a small square and never push printing across extra pages.
 */
export const PrintBillLogo: React.FC<PrintBillLogoProps> = ({
  logoDataUrl,
  variant,
  centered = false,
}) => {
  if (logoDataUrl) {
    return (
      <div
        style={{
          width: '10mm',
          height: '10mm',
          maxWidth: '10mm',
          maxHeight: '10mm',
          overflow: 'hidden',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: centered ? '0 auto 4px auto' : undefined,
        }}
      >
        <img
          src={logoDataUrl}
          alt={variant === 'a4' ? 'Pharmacy Logo' : 'Logo'}
          data-print-logo={variant}
          width={38}
          height={38}
          style={{
            width: '100%',
            height: '100%',
            maxWidth: '10mm',
            maxHeight: '10mm',
            objectFit: 'contain',
            display: 'block',
          }}
          className={variant === 'thermal' ? 'grayscale contrast-125' : undefined}
        />
      </div>
    );
  }

  if (logoDataUrl === undefined) {
    return (
      <BrandLogo
        size={36}
        monochrome={variant === 'thermal'}
        className={centered ? 'mx-auto mb-1' : undefined}
      />
    );
  }

  return null;
};
