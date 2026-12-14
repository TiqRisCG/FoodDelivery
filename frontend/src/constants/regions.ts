export const SERVICE_REGIONS = [
  'Çaycuma',
  'Safranbolu',
] as const;

export type ServiceRegion = (typeof SERVICE_REGIONS)[number];