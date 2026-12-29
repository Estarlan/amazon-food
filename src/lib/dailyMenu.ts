// Created: 12:34 29-Dec-2026
export interface DailyMenuSpecial {
  name: string;
  price: number;
  available: boolean;
}

export interface DailyMenu {
  updatedAt: string;
  isOpen: boolean;
  hours: string;
  notice: string;
  sopa: string;
  principios: string[];
  proteinas: string[];
  acompanamientos: string;
  bebida: string;
  precios: {
    ejecutivo: number;
    bandeja: number;
    extraProteina: number;
    tamal: number;
  };
  especiales: DailyMenuSpecial[];
  tamales: {
    available: boolean;
    note: string;
  };
  whatsapp: string;
  address: string;
}

export const GITHUB_MENU_REPO = 'Estarlan/amazon-food';
export const GITHUB_MENU_BRANCH = 'main';
export const GITHUB_MENU_PATH = 'public/menu-hoy.json';
export const GITHUB_RAW_MENU_URL = `https://raw.githubusercontent.com/${GITHUB_MENU_REPO}/${GITHUB_MENU_BRANCH}/${GITHUB_MENU_PATH}`;

export const DEFAULT_DAILY_MENU: DailyMenu = {
  updatedAt: '2026-12-29',
  isOpen: true,
  hours: '11:30 a. m. – 3:00 p. m.',
  notice: 'Domicilios en el sector · Pide por WhatsApp antes de las 11:30 a. m. para recibir más rápido.',
  sopa: 'Sopa del día (consomé / sancocho casero)',
  principios: ['Frijol', 'Lenteja', 'Arveja'],
  proteinas: ['Pechuga a la plancha', 'Carne asada', 'Cerdo sudado', 'Pescado frito'],
  acompanamientos: 'Arroz blanco, ensalada fresca y tajada de plátano maduro',
  bebida: 'Limonada natural o jugo del día',
  precios: {
    ejecutivo: 15000,
    bandeja: 13000,
    extraProteina: 5000,
    tamal: 10000,
  },
  especiales: [
    { name: 'Especial del día (según disponibilidad)', price: 26000, available: true },
  ],
  tamales: {
    available: true,
    note: 'Tamales frescos ($10.000) bajo pedido y fines de semana.',
  },
  whatsapp: '3112882935',
  address: 'Carrera 14 # 11 H - 57, Barrio La Bocana',
};

export function getBogotaDateStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function formatMenuWhatsAppUrl(
  menu: DailyMenu,
  mesa?: string,
  orderType: 'ejecutivo' | 'bandeja' | 'tamal' | 'especial' = 'ejecutivo',
  extraText = ''
): string {
  const digits = (menu.whatsapp || '3112882935').replace(/\D/g, '');
  const phone = digits.startsWith('57') ? digits : `57${digits}`;
  const label =
    orderType === 'ejecutivo'
      ? `Almuerzo Ejecutivo completo ($${menu.precios.ejecutivo.toLocaleString('es-CO')})`
      : orderType === 'bandeja'
        ? `Bandeja sin sopa ($${menu.precios.bandeja.toLocaleString('es-CO')})`
        : orderType === 'tamal'
          ? `Tamal ($${menu.precios.tamal.toLocaleString('es-CO')})`
          : 'Especial del día';
  const lines = [
    `Hola Amazon Food, quiero pedir: *${label}*`,
    mesa ? `Mesa: ${mesa}` : 'Para: (mesa / recoger / domicilio)',
    `Fecha menú: ${menu.updatedAt}`,
    extraText || 'Proteína y principio que elijo: ',
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function formatDailyMenuBroadcastText(menu: DailyMenu): string {
  const lines = [
    `*MENÚ DEL DÍA · AMAZON FOOD* (${menu.updatedAt})`,
    menu.isOpen ? `Horario: ${menu.hours}` : '*Hoy cerrado temporalmente*',
  ];
  if (menu.isOpen) {
    lines.push(
      `Sopa: ${menu.sopa}`,
      `Principios: ${menu.principios.join(' / ')}`,
      `Proteínas: ${menu.proteinas.join(' / ')}`,
      `Incluye: ${menu.acompanamientos} · ${menu.bebida}`,
      `Ejecutivo con sopa: $${menu.precios.ejecutivo.toLocaleString('es-CO')} | Bandeja sin sopa: $${menu.precios.bandeja.toLocaleString('es-CO')}`,
    );
    const activeSpecs = menu.especiales.filter((e) => e.available && e.name.trim());
    if (activeSpecs.length > 0) {
      lines.push(`Especiales: ${activeSpecs.map((e) => `${e.name} ($${e.price.toLocaleString('es-CO')})`).join(', ')}`);
    }
    if (menu.tamales.available) {
      lines.push(`Tamal: $${menu.precios.tamal.toLocaleString('es-CO')}`);
    }
    lines.push(`Pide aquí: https://wa.me/57${menu.whatsapp.replace(/\D/g, '').replace(/^57/, '')}`);
    lines.push('Carta y menú en vivo: https://estarlan.github.io/amazon-food/');
  } else if (menu.notice) {
    lines.push(menu.notice);
  }
  return lines.join('\n');
}
