// The paint tubes on the table. Hex values approximate common artist pigments.
export interface Paint { id: string; name: string; hex: string; }

export const PAINTS: Paint[] = [
  { id: 'lemon', name: 'Lemon Yellow', hex: '#F6D200' },
  { id: 'cadmium', name: 'Cadmium Yellow', hex: '#FEB500' },
  { id: 'vermilion', name: 'Vermilion', hex: '#E5401F' },
  { id: 'crimson', name: 'Alizarin Crimson', hex: '#A3182D' },
  { id: 'magenta', name: 'Quinacridone Magenta', hex: '#B3226D' },
  { id: 'ultramarine', name: 'Ultramarine', hex: '#232C9C' },
  { id: 'phthalo', name: 'Phthalo Blue', hex: '#0B4A8A' },
  { id: 'cerulean', name: 'Cerulean', hex: '#2A8FC7' },
  { id: 'viridian', name: 'Viridian', hex: '#007A5E' },
  { id: 'sap', name: 'Sap Green', hex: '#4E7A27' },
  { id: 'ochre', name: 'Yellow Ochre', hex: '#C8912F' },
  { id: 'sienna', name: 'Burnt Sienna', hex: '#8A3E1F' },
  { id: 'umber', name: 'Raw Umber', hex: '#5B4531' },
  { id: 'white', name: 'Titanium White', hex: '#F7F5EF' },
  { id: 'black', name: 'Ivory Black', hex: '#1E1C1B' }
];

export const MAX_IN_BOWL = 5;

/** Gentle starting recipes for Drift mode and the random button. */
export const HARMONIES: string[][] = [
  ['cerulean', 'white', 'lemon'], ['vermilion', 'cadmium', 'white'], ['ultramarine', 'magenta', 'white'],
  ['viridian', 'lemon', 'white'], ['sienna', 'ochre', 'white'], ['phthalo', 'sap', 'lemon'],
  ['crimson', 'ultramarine', 'white'], ['magenta', 'cadmium', 'white'], ['ultramarine', 'sienna', 'white'],
  ['cerulean', 'magenta', 'lemon']
];
