/* Where Lab shoppers and attackers are. Shoppers live in Vietnamese cities
   (the dataset's own cities); attackers come from where such traffic really
   comes from — hosting regions for bots and card checkers, other countries
   for account takeovers and mules. The Lab writes these as the device's
   location, as the edge would for a real browser, so the map, the network
   view and NoosAI's location features all see realistic data. */

export interface Place {
  country: string;
  city: string;
  lat: number;
  lon: number;
}

export const VN_CITIES: Record<string, [number, number]> = {
  'Hà Nội': [21.03, 105.85],
  'TP. Hồ Chí Minh': [10.78, 106.7],
  'Đà Nẵng': [16.05, 108.22],
  'Hải Phòng': [20.86, 106.68],
  'Cần Thơ': [10.03, 105.78],
  Huế: [16.46, 107.59],
  'Nha Trang': [12.24, 109.19],
  'Biên Hòa': [10.95, 106.82],
  'Vũng Tàu': [10.35, 107.08],
  'Buôn Ma Thuột': [12.67, 108.04],
};

const HOSTING: Place[] = [
  { country: 'DE', city: 'Frankfurt', lat: 50.11, lon: 8.68 },
  { country: 'US', city: 'Ashburn', lat: 39.04, lon: -77.49 },
  { country: 'NL', city: 'Amsterdam', lat: 52.37, lon: 4.9 },
  { country: 'SG', city: 'Singapore', lat: 1.35, lon: 103.82 },
];
const ABROAD: Place[] = [
  { country: 'NG', city: 'Lagos', lat: 6.52, lon: 3.38 },
  { country: 'BR', city: 'São Paulo', lat: -23.55, lon: -46.63 },
  { country: 'ID', city: 'Jakarta', lat: -6.2, lon: 106.85 },
  { country: 'TH', city: 'Bangkok', lat: 13.75, lon: 100.5 },
  { country: 'HK', city: 'Hong Kong', lat: 22.32, lon: 114.17 },
];

/** A few hundred metres of spread so one city is not a single pixel. */
const jitter = (seed: number) => ((Math.sin(seed * 12.9898) * 43758.5453) % 1) * 0.04;

export function shopperPlace(city: string | null, seed: number): Place {
  const name = city && VN_CITIES[city] ? city : 'TP. Hồ Chí Minh';
  const [lat, lon] = VN_CITIES[name];
  return { country: 'VN', city: name, lat: lat + jitter(seed), lon: lon + jitter(seed + 1) };
}

export function attackerPlace(kind: 'bot' | 'abroad', seed: number): Place {
  const list = kind === 'bot' ? HOSTING : ABROAD;
  return list[Math.abs(seed) % list.length];
}
