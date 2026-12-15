import { DEFAULT_TEMPLATE_KEY } from '../constants/menu-templates';
import type { DesignSettings, HomeBlock, IntroCardConfig, PaletteConfig } from '../services/design.service';

export function colorLuminance(hex: string): number {
  const value = hex.slice(1);
  const rgb = value.length === 3 ? value.split('').map(c => c + c).join('') : value;
  const channels = [0, 2, 4].map(i => {
    const channel = parseInt(rgb.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

/** Escolhe o maior contraste mínimo, inclusive nos dois extremos de um gradiente. */
export function contrastTextColor(...backgrounds: string[]): '#000000' | '#FFFFFF' {
  const values = backgrounds.map(colorLuminance);
  const blackContrast = (Math.min(...values) + 0.05) / 0.05;
  const whiteContrast = 1.05 / (Math.max(...values) + 0.05);
  return blackContrast >= whiteContrast ? '#000000' : '#FFFFFF';
}

export interface FontPairPreset {
  key: string;
  name: string;
  heading: string;
  body: string;
  idealFor: string;
}

export const DEFAULT_MENU_PALETTE: PaletteConfig = {
  key: 'neutral',
  name: 'Neutra',
  colors: {
    primary: '#292929',
    secondary: '#595959',
    accent: '#303030',
    background: '#FAFAFA',
    surface: '#FFFFFF',
    textPrimary: '#202020',
    textSecondary: '#575757'
  }
};

export const AVAILABLE_FONT_PAIRS: FontPairPreset[] = [
  { key: 'izakaya_mincho', name: 'Izakaya & Mincho', heading: 'Shippori Mincho', body: 'Source Sans 3', idealFor: 'Izakayas, bares japoneses e cardápios de inspiração oriental' },
  { key: 'pixel_arcade', name: 'Pixel & Arcade', heading: 'Silkscreen', body: 'Pixelify Sans', idealFor: 'Combina com o template Pixel e cardápios com visual retrô' },
  { key: 'modern_clean', name: 'Moderna & Clean', heading: 'Outfit', body: 'Inter', idealFor: 'Cafés, açaí, poké e contemporâneo' },
  { key: 'fine_dining', name: 'Fine Dining & Luxo', heading: 'Playfair Display', body: 'Lora', idealFor: 'Restaurantes requintados e cartas de vinho' },
  { key: 'imperial_luxury', name: 'Imperial Steakhouse', heading: 'Cinzel', body: 'DM Sans', idealFor: 'Carnes nobres, churrascarias e adegas' },
  { key: 'artisan_bistro', name: 'Bistrô Artesanal', heading: 'DM Serif Display', body: 'Nunito', idealFor: 'Padarias artesanais e cantinas italianas' },
  { key: 'urban_burger', name: 'Urban Burger & Pub', heading: 'Bebas Neue', body: 'Inter', idealFor: 'Hamburguerias artesanais e chopeiras' },
  { key: 'retro_vibe', name: 'Retrô & Descontraído', heading: 'Righteous', body: 'Quicksand', idealFor: 'Docerias, sorveterias e lanches' },
  { key: 'avant_garde', name: 'Vanguarda & Autoral', heading: 'Syne', body: 'Plus Jakarta Sans', idealFor: 'Lounge bars e gastronomia autoral' },
  { key: 'urban_fresh', name: 'Urbana & Fresca', heading: 'Montserrat', body: 'Manrope', idealFor: 'Pokés, saladas e restaurantes contemporâneos' },
  { key: 'bold_street', name: 'Impacto & Street Food', heading: 'Oswald', body: 'Source Sans 3', idealFor: 'Hamburguerias, food trucks e grelhados' },
  { key: 'classic_table', name: 'Clássica & Refinada', heading: 'Cormorant Garamond', body: 'Open Sans', idealFor: 'Bistrôs, adegas e alta gastronomia' },
  { key: 'farm_table', name: 'Orgânica & Artesanal', heading: 'Fraunces', body: 'Libre Baskerville', idealFor: 'Cafés, padarias e cozinha de origem' },
  { key: 'sweet_round', name: 'Doce & Acolhedora', heading: 'Fredoka', body: 'Nunito', idealFor: 'Confeitarias, sorveterias e cardápios infantis' }
];

// ── 4. Blocos da Página Inicial ──

export const DEFAULT_HOME_BLOCKS: HomeBlock[] = [
  { id: 'block_hero', type: 'hero', label: 'Hero / Capa', enabled: true, position: 0 },
  { id: 'block_categories', type: 'categories', label: 'Categorias', enabled: true, position: 1 },
  { id: 'block_promotion', type: 'promotion', label: 'Promoções & Ofertas', enabled: true, position: 2 },
  { id: 'block_most_liked', type: 'most_liked', label: 'Mais Curtidos', enabled: true, position: 3 },
  { id: 'block_featured', type: 'featured_product', label: 'Pratos do Chef', enabled: true, position: 4 },
  { id: 'block_combos', type: 'combo', label: 'Combos Especiais', enabled: true, position: 5 },
  { id: 'block_best_sellers', type: 'best_seller', label: 'Mais Vendidos', enabled: true, position: 6 }
];

export const DEFAULT_HERO_BANNERS: string[] = [];

export const DEFAULT_INTRO_CARD: IntroCardConfig = { enabled: false, title: '', description: '' };

export function createDefaultMenuDesign(): DesignSettings {
  return {
    templateKey: DEFAULT_TEMPLATE_KEY,
    palette: DEFAULT_MENU_PALETTE,
    fontHeading: 'Outfit',
    fontBody: 'Inter',
    fontPair: 'modern_clean',
    categoryStyle: 'icon_name',
    homeBlocks: [...DEFAULT_HOME_BLOCKS],
    heroBanners: [...DEFAULT_HERO_BANNERS],
    heroScope: 'all',
    introCard: { ...DEFAULT_INTRO_CARD }
  };
}
