import type { RoomType } from '../types/api';

export const ROOM_TYPES: readonly RoomType[] = [
  'Single',
  'Double',
  'Deluxe',
  'Suite',
  'Family',
] as const;

export const SEED_IMAGE_OPTIONS: ReadonlyArray<{ label: string; value: string }> = [
  { label: 'Quiet Atelier Single', value: '/images/room-single-quiet.png' },
  { label: 'Courtyard Study Single', value: '/images/room-single-courtyard.png' },
  { label: 'Classic Heritage Double', value: '/images/room-double-classic.png' },
  { label: 'Botanical Garden Double', value: '/images/room-double-garden.png' },
  { label: 'Brass Terrace Deluxe', value: '/images/room-deluxe-terrace.png' },
  { label: 'Skyline Corner Deluxe', value: '/images/room-deluxe-panoramic.png' },
  { label: 'The Aurelia Signature Suite', value: '/images/room-suite-aurelia.png' },
  { label: 'Grand Family Residence', value: '/images/room-family-residence.png' },
];

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasCents = !Number.isInteger(rounded);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function formatCurrencyExact(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Matches server integer-cents calculation to avoid floating-point drift. */
export function calculateStayTotal(pricePerNight: number, nights: number): number {
  if (nights <= 0 || pricePerNight <= 0) return 0;
  return (Math.round(pricePerNight * 100) * nights) / 100;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
