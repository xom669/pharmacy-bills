import { sanitizeInvoiceNumberForFile, type PrintFormat } from '@medpulse/shared';

export interface PrintJobConfig {
  element: HTMLElement;
  format: PrintFormat;
  invoiceNo: string;
  thermalWidthMm: 80 | 58;
  copies: number;
}

/**
 * Prints the exact rendered React component via an isolated hidden iframe,
 * measuring dynamic thermal receipt height and injecting format-specific @page rules.
 */
export async function printViaIsolatedIframe(config: PrintJobConfig): Promise<void> {
  await document.fonts.ready;

  const { element, format, invoiceNo, thermalWidthMm, copies } = config;
  const safeTitle = sanitizeInvoiceNumberForFile(invoiceNo);

  let pageRule = '';
  if (format === 'THERMAL_80') {
    const pxHeight = element.scrollHeight || element.getBoundingClientRect().height || 400;
    const heightMm = Math.max(60, Math.ceil(pxHeight / 3.7795) + 8);
    pageRule = `@page { size: ${thermalWidthMm}mm ${heightMm}mm; margin: 0; }`;
  } else if (format === 'A5_LANDSCAPE') {
    pageRule = `@page { size: A5 landscape; margin: 8mm; }`;
  } else {
    pageRule = `@page { size: A4 portrait; margin: 12mm; }`;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }

  // Clone stylesheets from parent document so bundled Tailwind & Fontsource CSS apply identically.
  // Use resolved `link.href` to avoid relative-path failures inside about:blank iframes.
  const styleNodes = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => {
      if (node.tagName === 'LINK') {
        const link = node as HTMLLinkElement;
        return `<link rel="stylesheet" href="${link.href}" />`;
      }
      return node.outerHTML;
    })
    .join('\n');

  const colorAdjust =
    format === 'THERMAL_80'
      ? ''
      : '* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }';

  const copyHtml = Array.from({ length: Math.max(1, copies) })
    .map(
      (_, idx) =>
        `<div class="${idx < copies - 1 ? 'break-after-page' : ''}">${element.outerHTML}</div>`
    )
    .join('\n');

  doc.open();
  doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    ${styleNodes}
    <style>
      ${pageRule}
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      ${colorAdjust}
      [data-print-doc] {
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
      }
      [data-print-doc] img[data-print-logo] {
        width: 10mm !important;
        height: 10mm !important;
        max-width: 10mm !important;
        max-height: 10mm !important;
        object-fit: contain !important;
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
    </style>
  </head>
  <body>
    ${copyHtml}
  </body>
</html>`);
  doc.close();

  await new Promise<void>((resolve) => {
    let triggered = false;
    const finish = async () => {
      if (triggered) return;
      triggered = true;
      try {
        await doc.fonts.ready;
      } catch {
        // ignore
      }
      // Wait for cloned stylesheets and all images (especially uploaded logos & QR) to decode
      const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
      await Promise.all(
        links.map(
          (link) =>
            new Promise<void>((res) => {
              if (link.sheet) {
                res();
                return;
              }
              link.addEventListener('load', () => res(), { once: true });
              link.addEventListener('error', () => res(), { once: true });
              setTimeout(res, 1500);
            })
        )
      );
      const imgs = Array.from(doc.querySelectorAll<HTMLImageElement>('img'));
      await Promise.all(
        imgs.map(async (img) => {
          if (!img.complete) {
            await new Promise<void>((res) => {
              img.addEventListener('load', () => res(), { once: true });
              img.addEventListener('error', () => res(), { once: true });
              setTimeout(res, 1500);
            });
          }
          try {
            if (typeof img.decode === 'function') {
              await img.decode();
            }
          } catch {
            // ignore decode failures on fallback SVGs
          }
        })
      );
      setTimeout(() => {
        win.focus();
        win.print();
        setTimeout(() => {
          iframe.remove();
          resolve();
        }, 500);
      }, 150);
    };

    if (doc.readyState === 'complete') {
      void finish();
    } else {
      iframe.onload = () => void finish();
    }
  });
}
