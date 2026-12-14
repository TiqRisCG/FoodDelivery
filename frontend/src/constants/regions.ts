export const SERVICE_REGIONS = [
  '1. Bölge',
  '2. Bölge',
    '3. Bölge',
    '4. Bölge',
    '5. Bölge',
] as const;

export type ServiceRegion = (typeof SERVICE_REGIONS)[number];