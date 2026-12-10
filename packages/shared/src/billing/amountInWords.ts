const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n] ?? '';
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one === 0 ? (TENS[ten] ?? '') : `${TENS[ten]} ${ONES[one]}`;
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return '';
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

function indianIntegerToWords(num: number): string {
  if (num === 0) return 'Zero';
  if (num < 0) return `Minus ${indianIntegerToWords(Math.abs(num))}`;

  const crore = Math.floor(num / 10_000_000);
  const lakh = Math.floor((num % 10_000_000) / 100_000);
  const thousand = Math.floor((num % 100_000) / 1_000);
  const remainder = num % 1_000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${indianIntegerToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (remainder > 0) parts.push(threeDigitsToWords(remainder));
  return parts.join(' ').trim();
}

/**
 * Converts integer paise into Indian Rupee words (Lakh/Crore system).
 */
export function amountInWords(paise: number): string {
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const rupeeWords = indianIntegerToWords(rupees);
  if (remPaise === 0) {
    return `Rupees ${rupeeWords} Only`;
  }
  const paiseWords = twoDigitsToWords(remPaise);
  return `Rupees ${rupeeWords} and ${paiseWords} Paise Only`;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInrNumber(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  return `${sign}${inrFormatter.format(Math.abs(paise) / 100)}`;
}

export function formatInr(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  return `${sign}₹${inrFormatter.format(Math.abs(paise) / 100)}`;
}
