// The app wears the colours of Bail Pola, the day farmers dress their bullocks. Each colour has one job:
// blue is the top of a page, leaf is the bottom bar, sun is the main button, gulal is only for edges and joy.
export const POLA = { blue: '#1746B8', blueDark: '#123A9C', leaf: '#0E5230', sun: '#FFC71F', amount: '#FFD43B', gulal: '#D6156C', marigold: '#FF8A00' };

export const C = {
  ink: '#15203A', soft: '#47526E', line: '#BFCAE3', white: '#FFFFFF',
  due: '#A62A04', paid: '#0B6B2C',
};

// Same for every farmer.
const PAGE = { primary: POLA.blue, bg: '#F3F6FF', chartBought: '#1746B8', chartPaid: '#0B8A3C' };

// The crop decides the hills, the field and the fruit. A ripe fruit means paid and a green one means still to pay.
export const CROP_THEMES = {
  grape: {
    ...PAGE, soil: '#4A2C20', soilDark: '#371F16', far: '#2C74AE', near: '#1D7C5A', field: '#1C8A3C', row: '#14702E',
    ripe: ['#8E1FB0', '#A92BC9', '#74158F'], unripe: ['#BBD35C', '#C9DE74', '#A9C348'], leaf: '#31AA48', leafDark: '#1A8036',
  },
  onion: {
    ...PAGE, soil: '#5C2E1C', soilDark: '#452012', far: '#7D4B9C', near: '#A03B66', field: '#9A4E29', row: '#4F9A3A',
    ripe: ['#CC2470', '#E0408A', '#A81458'], unripe: ['#EEF0CF', '#F5F6DF', '#CBD08F'], leaf: '#4FAE3E', leafDark: '#2F8430',
  },
  pomegranate: {
    ...PAGE, soil: '#54301F', soilDark: '#3E2115', far: '#2A7D92', near: '#1F7A66', field: '#2F9150', row: '#1F7038',
    ripe: ['#D3182A', '#EA3343', '#A90F1E'], unripe: ['#F7E3CF', '#FBEEDF', '#EFD2B5'], leaf: '#2F9E50', leafDark: '#1C7A3A',
  },
  sugarcane: {
    ...PAGE, soil: '#4F3420', soilDark: '#3A2514', far: '#2A76B4', near: '#1C8068', field: '#3A9A45', row: '#237A34',
    ripe: ['#D07F0A', '#E59A22', '#A9640A'], unripe: ['#A9D06B', '#B9DB82', '#96C155'], leaf: '#45B04A', leafDark: '#268A38',
  },
};

// Any crop without its own picture, such as tomato or cotton. Only a farm can use this look.
CROP_THEMES.other = {
  ...PAGE, soil: '#4A3420', soilDark: '#362515', far: '#2C74AE', near: '#2F7F4E', field: '#8A5228', row: '#4F9A3A',
  ripe: ['#31AA48', '#4DBB5E', '#1A8036'], unripe: ['#BBD35C', '#C9DE74', '#A9C348'], leaf: '#4DB548', leafDark: '#2A8A35',
};

/** The look of a crop. A crop that an admin added has no picture of its own and uses the plant. */
export const cropLook = (crop) => (CROP_THEMES[crop] ? crop : 'other');

// One colour for each crop in reports. All five can be told apart, also by people who see few colours.
export const CROP_CHART = { grape: '#8E1FB0', onion: '#E0408A', pomegranate: '#97101C', sugarcane: '#C07800', other: '#0F7A55' };

// The carbon-copy colours of an Indian shop's bill book.
export const PAPER = { UNPAID: '#F9CDD5', PARTIAL: '#FCE7A2', PAID: '#D5EDC6', CANCELLED: '#DDE0DA' };

export const F = { regular: 'Mukta_400Regular', semi: 'Mukta_600SemiBold', bold: 'Mukta_800ExtraBold', display: 'YatraOne_400Regular' };
