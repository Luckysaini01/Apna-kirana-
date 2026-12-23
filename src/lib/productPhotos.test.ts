import { describe, expect, it } from 'vitest';
import { photoForProduct } from './productPhotos';

describe('product packaging photos', () => {
  it('uses the real Colgate packaging asset', () => {
    expect(photoForProduct('Colgate Strong Teeth 100g', 'Personal Care'))
      .toBe('https://pxmshare.colgatepalmolive.com/PNG_2000/QlnnsEpwJqPnBl4bw-kQu.png');
  });

  it('uses a branded Fortune Atta asset', () => {
    expect(photoForProduct('Fortune Atta 5kg', 'Atta & Flour'))
      .toContain('fortunefoods.com');
  });

  it('uses a product-specific fallback for unknown items', () => {
    const photo = photoForProduct('Unknown Grocery Item', 'Unknown Category');
    expect(photo).toMatch(/^data:image\/svg\+xml/);
  });
});
