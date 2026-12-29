// Created: 16:09 09-Dec-2026
// Updated: 12:36 29-Dec-2026
import type { ImgHTMLAttributes } from 'react';
import { assetUrl } from '../lib/assets';

export type StickerName =
  | 'trophy-lunch'
  | 'qr-scan'
  | 'nfc-chip'
  | 'timer-clock'
  | 'caqueta-macaw'
  | 'caqueta-leaf'
  | 'caqueta-tepuy'
  | 'futbol-ball'
  | 'futbol-whistle'
  | 'medal-star'
  | 'voucher-ticket'
  | 'chef-hat'
  | 'loading-bowl'
  | 'spark-fire'
  | 'shield-check'
  | 'table-bell'
  | 'dish-lunch'
  | 'dish-fish'
  | 'dish-ribs'
  | 'dish-burger'
  | 'dish-patacon'
  | 'dish-yuca'
  | 'drink-acai'
  | 'drink-araza'
  | 'drink-copoazu'
  | 'chili-spice'
  | 'cheese-caqueta'
  | 'plantain-maduro'
  | 'menu-book'
  | 'order-bag'
  | 'heart-fav'
  | 'crown-vip'
  | 'fork-spoon-stamp'
  | 'confetti'
  | 'thumbs-up'
  | 'happy-plate'
  | 'map-pin'
  | 'whatsapp-bubble'
  | 'admin-gear'
  | 'speaker-music'
  | 'table-tent'
  | 'ribbon-deal'
  | 'rocket-fast'
  | 'vine-flourish'
  | 'loading-ring'
  | 'gift-box'
  | 'fork-spoon-circle'
  | 'laurel-crest';

const SIZE_MAP = {
  xs: 24,
  sm: 32,
  md: 44,
  lg: 60,
  xl: 84,
} as const;

interface StickerProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  name: StickerName;
  size?: keyof typeof SIZE_MAP | number;
}

export function Sticker({ name, size = 'md', alt = '', className = '', ...rest }: StickerProps) {
  const px = typeof size === 'number' ? size : SIZE_MAP[size];
  return (
    <img
      src={assetUrl(`images/stickers/${name}.png`)}
      alt={alt}
      width={px}
      height={px}
      draggable={false}
      style={{ width: px, height: px }}
      className={`inline-block shrink-0 object-contain select-none ${className}`}
      {...rest}
    />
  );
}
