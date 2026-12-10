/**
 * Formats invoice number as `<prefix>dd/MM/yy-hh/mm-AM|PM-00001`.
 */
export function formatInvoiceNumber(
  date: Date,
  sequence: number,
  prefix = ''
): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);

  const hours24 = date.getHours();
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hh = String(hours12).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  const seq = String(Math.max(1, sequence)).padStart(5, '0');
  return `${prefix}${dd}/${mm}/${yy}-${hh}/${min}-${ampm}-${seq}`;
}

/**
 * Sanitizes invoice numbers for filenames and URLs (`/` -> `-`).
 */
export function sanitizeInvoiceNumberForFile(invoiceNo: string): string {
  return invoiceNo.replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');
}
