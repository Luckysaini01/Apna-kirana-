import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';
import { createManualBill } from '../../lib/bills';
import { isValidIndianPhone, isValidPositiveQuantity, isValidNonNegativeAmount } from '../../lib/validation';

type Product = {
  id: string;
  name: string;
  category: string;
  unit: string;
  price_per_unit: number;
  stock_qty: number;
};

type BillLine = {
  product: Product;
  qty: number;
  rate: number;
};

type SpeechResult = {
  0: { transcript: string };
  isFinal: boolean;
};

type SpeechRecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export default function NewBill() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [lines, setLines] = useState<BillLine[]>([]);
  const [creating, setCreating] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    supabase
      .from('products')
      .select('id, name, category, unit, price_per_unit, stock_qty')
      .eq('shop_id', SHOP_ID)
      .eq('is_active', true)
      .order('name')
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setProducts((data ?? []) as Product[]);
      });
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products.slice(0, 20);
    return products
      .filter((product) =>
        `${product.name} ${product.category}`.toLowerCase().includes(query),
      )
      .slice(0, 20);
  }, [products, search]);

  const subtotal = lines.reduce((sum, line) => sum + line.qty * line.rate, 0);
  const total = Math.max(subtotal - discount, 0);

  function addProduct(product: Product, qty = 1, rate = product.price_per_unit) {
    setLines((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) {
        return current.map((line) =>
          line.product.id === product.id
            ? { ...line, qty: line.qty + qty, rate }
            : line,
        );
      }
      return [...current, { product, qty, rate }];
    });
  }

  function updateLine(productId: string, field: 'qty' | 'rate', value: number) {
    setLines((current) =>
      current.map((line) =>
        line.product.id === productId
          ? { ...line, [field]: Math.max(value, 0) }
          : line,
      ),
    );
  }

  function parseQuantity(segment: string, product: Product): number {
    const words: Record<string, number> = {
      ek: 1,
      one: 1,
      aadha: 0.5,
      half: 0.5,
      pauna: 0.75,
      do: 2,
      two: 2,
      teen: 3,
      three: 3,
      char: 4,
      chaar: 4,
      four: 4,
      paanch: 5,
      panch: 5,
      five: 5,
    };
    const numberMatch = segment.match(/(?:^|\D)(\d+(?:\.\d+)?)\s*(kg|gram|g|kilo|kilogram|ltr|liter|litre|l|ml|piece|pcs|pack)?/i);
    let qty = numberMatch ? Number(numberMatch[1]) : 1;
    const wordMatch = Object.entries(words).find(([word]) =>
      new RegExp(`\\b${word}\\b`, 'i').test(segment),
    );
    if (wordMatch) qty = wordMatch[1];

    const unitHint = numberMatch?.[2]?.toLowerCase()?.replace('litre', 'l');
    if ((unitHint === 'g' || unitHint === 'gram') && product.unit === 'kg') qty /= 1000;
    if (unitHint === 'ml' && product.unit === 'ltr') qty /= 1000;
    return qty;
  }

  function parseAndAddVoice(text: string): BillLine[] {
    const normalized = text
      .toLowerCase()
      .replace(/([a-zA-Z]+)(\d)/g, '$1 $2');

    if (/(generate|create|banao|banado|bana do)\s*(the\s*)?(bill|invoice)|bill\s*(generate|banao|banado)/i.test(normalized)) {
      const matchName = normalized.match(/(?:customer|naam|name)\s+(.{2,40})/i);
      if (matchName?.[1]) {
        setCustomerName(matchName[1].trim().replace(/\b\w/g, (letter) => letter.toUpperCase()));
      }
    }

    const segments = normalized
      .split(/\b(?:and|aur|plus|,|aur\s*bhi|फिर)\b|(?:\s*,\s*)/i)
      .filter(Boolean);

    const parsedLines: BillLine[] = [...lines];
    let foundCount = 0;

    for (const segment of segments) {
      const matched = [...products].sort((a, b) => b.name.length - a.name.length).find((product) => {
        const name = product.name.toLowerCase();
        if (segment.includes(name)) return true;
        const aliases = name
          .replace(/\s+\d+(kg|g|l|ltr|ml|pc|pcs|pack)\b.*$/i, '')
          .split(/[\s/&()-]+/)
          .filter((word) => word.length >= 3);
        return aliases.length > 0 && aliases.every((word) => segment.includes(word));
      });

      if (!matched) continue;
      const qty = parseQuantity(segment, matched);
      const existing = parsedLines.find((line) => line.product.id === matched.id);
      if (existing) {
        existing.qty += qty;
      } else {
        parsedLines.push({ product: matched, qty, rate: matched.price_per_unit });
      }
      foundCount += 1;
    }

    setLines(parsedLines);
    if (foundCount > 0) {
      toast.success(`${foundCount} product${foundCount > 1 ? 's' : ''} voice se bill mein add hue`);
    } else {
      toast.error('Product voice mein identify nahi hua');
    }
    return parsedLines;
  }

  function startVoiceEntry() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setListening(false);
      return;
    }

    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      toast.error('Is browser mein voice entry supported nahi hai');
      return;
    }

    const recognition = new Recognition();
    let finalTranscript = '';
    recognition.lang = 'hi-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let finalText = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) finalText += result[0].transcript;
      }
      const transcript = finalText || event.results[event.results.length - 1]?.[0]?.transcript || '';
      finalTranscript = transcript;
      setVoiceText(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    setListening(true);
    recognitionRef.current = recognition;
    recognition.start();

    recognition.onend = () => {
      setListening(false);
      if (!finalTranscript.trim()) return;
      const voiceLines = parseAndAddVoice(finalTranscript);
      const shouldGenerate =
        /\b(bill|invoice)\s*(banao|banado|generate|create)|(?:generate|create)\s*(?:the\s*)?(?:bill|invoice)|bill\s+generate\b/i.test(
          finalTranscript,
        );
      if (shouldGenerate) {
        window.setTimeout(() => {
          const resolvedName =
            customerName.trim() ||
            finalTranscript.match(/(?:customer|naam|name)\s+(.{2,40})/i)?.[1]?.trim() ||
            'Walk-in Customer';
          void createBill(voiceLines, resolvedName);
        }, 150);
      }
    };
  }

  async function createBill(
    billLines: BillLine[] = lines,
    billCustomerName: string = customerName,
  ) {
    if (!billCustomerName.trim()) {
      toast.error('Customer name required hai');
      return;
    }
    if (billLines.length === 0) {
      toast.error('Bill mein kam se kam ek item add karein');
      return;
    }
    if (customerPhone.trim() && !isValidIndianPhone(customerPhone)) {
      toast.error('Enter a valid 10-digit Indian phone number');
      return;
    }
    if (
      !isValidNonNegativeAmount(discount) ||
      billLines.some((line) =>
        !isValidPositiveQuantity(line.qty) || !isValidNonNegativeAmount(line.rate),
      )
    ) {
      toast.error('Please enter valid quantities, prices, and discount');
      return;
    }

    setCreating(true);
    try {
      const bill = await createManualBill(
        SHOP_ID,
        billCustomerName.trim(),
        customerPhone.trim(),
        discount,
        billLines.map((line) => ({
          product_id: line.product.id,
          qty: line.qty,
          rate: line.rate,
        })),
      );
      toast.success(`Bill ${bill.bill_no} created`);
      navigate(`/admin/bills/${bill.id}`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not create bill');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="max-w-5xl">
      <h1 className="mb-6 text-2xl font-bold">Create New Bill</h1>

      <div className="grid gap-4 md:grid-cols-3">
        <input
          value={customerName}
          onChange={(event) => setCustomerName(event.target.value)}
          placeholder="Customer name"
          className="rounded-lg border p-3"
        />
        <input
          value={customerPhone}
          onChange={(event) => setCustomerPhone(event.target.value)}
          placeholder="10 digit phone (optional)"
          inputMode="numeric"
          className="rounded-lg border p-3"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          value={discount}
          onChange={(event) => setDiscount(Number(event.target.value))}
          placeholder="Discount ₹"
          className="rounded-lg border p-3"
        />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <section className="rounded-xl bg-white p-4">
          <div className="mb-3 flex gap-2">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product..."
              className="w-full rounded-lg border p-3"
            />
            <button
              type="button"
              onClick={startVoiceEntry}
              className={`rounded-lg px-4 font-bold text-white ${listening ? 'bg-red-600' : 'bg-purple-600'}`}
            >
              {listening ? '🎙️...' : '🎙️'}
            </button>
          </div>
          {voiceText && (
            <p className="mb-2 rounded bg-purple-50 p-2 text-sm text-purple-700">
              Voice: {voiceText}
            </p>
          )}
          <div className="max-h-[430px] space-y-2 overflow-y-auto">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => addProduct(product)}
                className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left hover:border-green-500"
              >
                <span>
                  <span className="block font-semibold">{product.name}</span>
                  <span className="text-xs text-gray-500">{product.category} · Stock {product.stock_qty}</span>
                </span>
                <span className="font-bold text-green-700">₹{product.price_per_unit}/{product.unit}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white p-4">
          <h2 className="mb-3 font-bold">Bill Items</h2>
          {lines.length === 0 && (
            <p className="py-10 text-center text-gray-500">No items added</p>
          )}
          <div className="space-y-3">
            {lines.map((line) => (
              <div key={line.product.id} className="grid grid-cols-[1fr_80px_90px_28px] items-end gap-2 border-b pb-3">
                <div>
                  <p className="text-sm font-semibold">{line.product.name}</p>
                  <p className="text-xs text-gray-500">{line.product.unit}</p>
                </div>
                <label className="text-xs text-gray-500">
                  Qty
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={line.qty}
                    onChange={(event) => updateLine(line.product.id, 'qty', Number(event.target.value))}
                    className="mt-1 w-full rounded border p-2"
                  />
                </label>
                <label className="text-xs text-gray-500">
                  ₹/{line.product.unit}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.rate}
                    onChange={(event) => updateLine(line.product.id, 'rate', Number(event.target.value))}
                    className="mt-1 w-full rounded border p-2"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLines((current) => current.filter((item) => item.product.id !== line.product.id))}
                  className="mb-2 text-red-600"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {lines.length > 0 && (
            <div className="mt-4 border-t pt-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-red-600"><span>Discount</span><span>-₹{discount}</span></div>
              <div className="mt-2 flex justify-between text-lg font-bold"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void createBill()}
            disabled={creating}
            className="mt-4 w-full rounded-lg bg-green-600 py-3 font-bold text-white disabled:opacity-50"
          >
            {creating ? 'Creating...' : 'Create & Generate Bill'}
          </button>
        </section>
      </div>
    </div>
  );
}
