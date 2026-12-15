// lib/industries.ts
// The industries a studio can have (API enum IndustryType) with German labels — shared by the
// SuperAdmin "new tenant" wizard and the tenant detail "Branche" tab.
export const INDUSTRIES = [
  { value: 'Hairdresser', label: 'Friseur', emoji: '✂️' },
  { value: 'Beauty', label: 'Beauty / Kosmetik', emoji: '💄' },
  { value: 'Barbershop', label: 'Barbershop', emoji: '🪒' },
  { value: 'Massage', label: 'Massage', emoji: '💆' },
  { value: 'Nail', label: 'Nails / Maniküre', emoji: '💅' },
  { value: 'Physio', label: 'Physiotherapie', emoji: '🏋️' },
  { value: 'Tattoo', label: 'Tattoo / Piercing', emoji: '🎨' },
  { value: 'Other', label: 'Andere Dienstleistung', emoji: '📅' },
] as const;

export const industryLabel = (value: string | null | undefined) =>
  INDUSTRIES.find((i) => i.value === value)?.label ?? value ?? '–';
