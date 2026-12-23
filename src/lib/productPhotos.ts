const categoryPhotos: Record<string, string> = {
  'Atta & Flour': 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=700&q=80',
  'Rice & Products': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80',
  'Dal & Pulses': 'https://images.unsplash.com/photo-1515543237350-b3eea1ec8082?auto=format&fit=crop&w=700&q=80',
  'Oil & Ghee': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=700&q=80',
  'Sugar Salt & Jaggery': 'https://images.unsplash.com/photo-1581339459079-2df5e9b37fd9?auto=format&fit=crop&w=700&q=80',
  'Spices & Masala': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=700&q=80',
  'Tea & Coffee': 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=80',
  'Dry Fruits & Nuts': 'https://images.unsplash.com/photo-1596591868231-05e4c3c0c9ad?auto=format&fit=crop&w=700&q=80',
  'Biscuits & Cookies': 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=700&q=80',
  'Chocolates & Candy': 'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=700&q=80',
  'Cold Drinks & Juices': 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=700&q=80',
  'Dairy & Milk Products': 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=700&q=80',
  'Fresh Vegetables': 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=700&q=80',
  'Fresh Fruits': 'https://images.unsplash.com/photo-1619566636858-adf3ef4640b1?auto=format&fit=crop&w=700&q=80',
  Bakery: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80',
  'Namkeen & Snacks': 'https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=700&q=80',
  'Instant Food & Noodles': 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=700&q=80',
  'Sauces & Ketchup': 'https://images.unsplash.com/photo-1472476443507-c7a5948772fc?auto=format&fit=crop&w=700&q=80',
  'Personal Care': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=700&q=80',
  'Detergent & Cleaning': 'https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=700&q=80',
};

const itemPhotos: Array<[RegExp, string]> = [
  [/fortune.*atta|aashirvaad.*atta|pillsbury.*atta|atta.*5kg|atta.*10kg|atta.*1kg/i,
    'https://www.fortunefoods.com/wp-content/uploads/2025/12/Fortune-Chakki-Fresh-Atta-1.webp'],
  [/^colgate/i,
    'https://pxmshare.colgatepalmolive.com/PNG_2000/QlnnsEpwJqPnBl4bw-kQu.png'],
  [/parle-g/i,
    'https://www.parleproducts.com/Uploads/prdsmallimage/100prodsmall_parle-g.png'],
  [/tata salt|rock salt/i,
    'https://www.tataconsumer.com/sites/g/files/gfwrlq316/files/Tata-Salt-Banner_800x783%20%282%29_0.jpg'],
  [/fortune.*sunflower|fortune.*oil|dhara.*oil|saffola|patanjali.*oil|groundnut oil|coconut oil|ghee/i,
    'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=700&q=80'],
  [/india gate.*basmati|kohinoor.*basmati|basmati rice/i,
    'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=700&q=80'],
  [/tata tea|red label|taj mahal|tetley|society tea|wagh bakri|chai patti|nescafe/i,
    'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=80'],
  [/oreo|bourbon|hide & seek|marie gold|britannia marie|dark fantasy|sunfeast bounce/i,
    'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=700&q=80'],
  [/mdh|everest|catch sabzi|maggi magic|sambar powder/i,
    'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=700&q=80'],
  [/maggi|yippee|knorr|maggie|noodle/i,
    'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=700&q=80'],
  [/amul|amul butter|milk|dairy|paneer|curd|cheese/i,
    'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=700&q=80'],
  [/lays|bingo|kurkure|haldiram|chips|namkeen|mad angles/i,
    'https://images.unsplash.com/photo-1599490659213-e2b9527bd087?auto=format&fit=crop&w=700&q=80'],
  [/chocolates|cadbury|dairy milk|kitkat|munch|perk/i,
    'https://images.unsplash.com/photo-1511381939415-e44015466834?auto=format&fit=crop&w=700&q=80'],
  [/coca|pepsi|thumbs up|sprite|maaza|slice|juice|cold drink/i,
    'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=700&q=80'],
  [/detergent|surf|rin |ariel|vim|cleaner|soap|shampoo/i,
    'https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=700&q=80'],
];

export function createProductPackagingImage(name: string, category: string): string {
  const safeName = name.replace(/[<>&"]/g, '').slice(0, 42);
  const safeCategory = category.replace(/[<>&"]/g, '').slice(0, 28);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="700" viewBox="0 0 700 700">
  <rect width="700" height="700" rx="48" fill="#f4f7f5"/>
  <rect x="150" y="70" width="400" height="560" rx="32" fill="#fff" stroke="#16a34a" stroke-width="10"/>
  <rect x="150" y="70" width="400" height="110" rx="32" fill="#16a34a"/>
  <text x="350" y="136" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#fff">${safeCategory}</text>
  <text x="350" y="345" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#166534">
    ${safeName.split(' ').slice(0, 5).join(' ')}
  </text>
  <text x="350" y="405" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#4b5563">
    ${safeName.split(' ').slice(5).join(' ') || 'Grocery Pack'}
  </text>
  <rect x="255" y="520" width="190" height="58" rx="29" fill="#dcfce7"/>
  <text x="350" y="558" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="#166534">LUCKY KIRANA</text>
</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function photoForProduct(name: string, category: string): string {
  const normalizedName = name.trim();
  const branded = itemPhotos.find(([pattern]) => pattern.test(normalizedName));
  if (branded) return branded[1];
  return categoryPhotos[category.trim()] ?? createProductPackagingImage(normalizedName, category);
}

type OpenFoodFactsProduct = { product_name?: string; image_front_url?: string; image_url?: string };

function normalizeProductName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Finds a real packaging image by product name, accepting only close name matches. */
export async function findOpenFoodFactsPhoto(name: string): Promise<string | null> {
  const params = new URLSearchParams({
    search_terms: name,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '8',
    fields: 'product_name,image_front_url,image_url',
  });
  const response = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, {
    headers: { 'User-Agent': 'ApnaKirana/1.0 (product photo lookup)' },
  });
  if (!response.ok) return null;
  const result = await response.json() as { products?: OpenFoodFactsProduct[] };
  const target = normalizeProductName(name);
  const match = (result.products ?? []).find((product) => {
    const candidate = normalizeProductName(product.product_name ?? '');
    return candidate === target || (candidate.length > 0 && (candidate.includes(target) || target.includes(candidate)));
  });
  const image = match?.image_front_url ?? match?.image_url;
  return image?.startsWith('https://') ? image : null;
}
