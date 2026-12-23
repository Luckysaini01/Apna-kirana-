import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';
import { groceryCatalog } from '../../data/groceryCatalog';
import { findOpenFoodFactsPhoto, photoForProduct } from '../../lib/productPhotos';

type Product = {
  id: string;
  name: string;
  category: string;
  unit: 'pcs' | 'kg' | 'g' | 'ltr' | 'ml' | 'pack';
  is_loose: boolean;
  price_per_unit: number;
  cost_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
  image_url: string | null;
};

const emptyProduct: Omit<Product, 'id'> = {
  name: '',
  category: '',
  unit: 'pcs',
  is_loose: false,
  price_per_unit: 0,
  cost_price: 0,
  stock_qty: 0,
  low_stock_threshold: 5,
  is_active: true,
  image_url: null,
};

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyProduct);
  const [saving, setSaving] = useState(false);
  const [addingCatalog, setAddingCatalog] = useState(false);
  const [updatingPhotos, setUpdatingPhotos] = useState(false);
  const [photoPreviews, setPhotoPreviews] = useState<Record<string, string>>({});
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState({ price: '', stock: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkCategory, setBulkCategory] = useState('All');
  const [bulkPercent, setBulkPercent] = useState(0);
  const [bulkStock, setBulkStock] = useState('');
  const [savingBulk, setSavingBulk] = useState(false);
  const [newProductPhoto, setNewProductPhoto] = useState<File | null>(null);
  const [uploadingPhotoId, setUploadingPhotoId] = useState<string | null>(null);

  async function loadProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('shop_id', SHOP_ID)
      .order('name');

    if (error) {
      toast.error(error.message);
      return;
    }

    setProducts((data ?? []) as Product[]);
  }

  function chunk<T>(items: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let index = 0; index < items.length; index += size) {
      chunks.push(items.slice(index, index + size));
    }
    return chunks;
  }

  async function addGroceryCatalog() {
    setAddingCatalog(true);

    try {
      const { data: existing, error: existingError } = await supabase
        .from('products')
        .select('id, name, category, image_url')
        .eq('shop_id', SHOP_ID);

      if (existingError) throw existingError;

      const existingNames = new Set(
        (existing ?? []).map((product) => product.name.trim().toLowerCase()),
      );
      const missingItems = groceryCatalog
        .filter((product) => !existingNames.has(product.name.trim().toLowerCase()))
        .map((product) => ({
          ...product,
          low_stock_threshold: Number.isFinite(product.low_stock_threshold)
            ? product.low_stock_threshold
            : 5,
          image_url: photoForProduct(product.name, product.category),
          shop_id: SHOP_ID,
          is_active: true,
        }));

      if (missingItems.length > 0) {
        for (const batch of chunk(missingItems, 25)) {
          const { error } = await supabase.from('products').insert(batch);
          if (error) {
            throw new Error(`Catalog insert failed: ${error.message}`);
          }
        }
      }

      const catalogByName = new Map(
        groceryCatalog.map((product) => [product.name.trim().toLowerCase(), product]),
      );
      const productsToUpdate = (existing ?? []).filter((product) =>
        catalogByName.has(product.name.trim().toLowerCase()),
      );

      for (const batch of chunk(productsToUpdate, 25)) {
        const catalogUpdates = await Promise.all(batch.map((product) => {
          const catalogItem = catalogByName.get(product.name.trim().toLowerCase());
          if (!catalogItem) return Promise.resolve({ error: null });
          return supabase
            .from('products')
            .update({
              category: catalogItem.category,
              unit: catalogItem.unit,
              is_loose: catalogItem.is_loose,
              price_per_unit: catalogItem.price_per_unit,
              cost_price: catalogItem.cost_price,
              stock_qty: catalogItem.stock_qty,
              low_stock_threshold: Number.isFinite(catalogItem.low_stock_threshold)
                ? catalogItem.low_stock_threshold
                : 5,
              image_url: photoForProduct(catalogItem.name, catalogItem.category),
            })
            .eq('shop_id', SHOP_ID)
            .eq('id', product.id);
        }));
        const failedCatalogUpdate = catalogUpdates.find((result) => result.error);
        if (failedCatalogUpdate?.error) {
          throw new Error(`Catalog photo update failed: ${failedCatalogUpdate.error.message}`);
        }
      }

      await loadProducts();
      if (missingItems.length === 0 && productsToUpdate.length === 0) {
        toast.success('All grocery items are already added and have photos');
      } else {
        toast.success(
          `${missingItems.length} grocery items added; matching photos set for ${productsToUpdate.length} existing items`,
        );
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not add grocery items or photos');
    } finally {
      setAddingCatalog(false);
    }
  }

  async function updateProductPhotos() {
    setUpdatingPhotos(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, category, image_url')
        .eq('shop_id', SHOP_ID);
      if (error) throw error;

      const previews: Record<string, string> = {};
      for (const product of data ?? []) {
        try {
          const imageUrl = await findOpenFoodFactsPhoto(product.name);
          previews[product.id] = imageUrl ?? photoForProduct(product.name, product.category);
        } catch {
          previews[product.id] = photoForProduct(product.name, product.category);
        }
      }
      setPhotoPreviews(previews);
      toast.success(`Found photo previews for ${Object.keys(previews).length} products. Review them, then apply.`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not find product photos');
    } finally {
      setUpdatingPhotos(false);
    }
  }

  async function applyPhotoPreviews() {
    try {
      let updated = 0;
      for (const [id, image_url] of Object.entries(photoPreviews)) {
        const { error } = await supabase.from('products').update({ image_url })
          .eq('shop_id', SHOP_ID).eq('id', id);
        if (error) throw error;
        updated += 1;
      }
      await loadProducts();
      setPhotoPreviews({});
      toast.success(`Applied ${updated} reviewed product photos`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update product photos');
    } finally {
      setUpdatingPhotos(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function fetchProducts() {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('shop_id', SHOP_ID)
        .order('name');

      if (!active) return;
      if (error) {
        toast.error(error.message);
        return;
      }
      setProducts((data ?? []) as Product[]);
    }

    fetchProducts();
    return () => {
      active = false;
    };
  }, []);

  async function uploadPackagingPhoto(productId: string, file: File): Promise<string> {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please select a valid image file');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image size must be 5 MB or less');
    }

    const extension = file.name.toLowerCase().endsWith('.png')
      ? 'png'
      : file.name.toLowerCase().endsWith('.webp')
        ? 'webp'
        : 'jpg';
    const path = `${SHOP_ID}/${productId}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(path, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type,
      });
    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from('product-images')
      .getPublicUrl(path);
    const imageUrl = data.publicUrl;
    const { error: updateError } = await supabase
      .from('products')
      .update({ image_url: imageUrl })
      .eq('id', productId)
      .eq('shop_id', SHOP_ID);
    if (updateError) throw updateError;
    return imageUrl;
  }

  async function replaceProductPhoto(product: Product, file: File) {
    setUploadingPhotoId(product.id);
    try {
      await uploadPackagingPhoto(product.id, file);
      toast.success(`Real packaging photo updated for ${product.name}`);
      await loadProducts();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not upload photo');
    } finally {
      setUploadingPhotoId(null);
    }
  }

  async function saveProduct(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);

    try {
      const { data: created, error } = await supabase
        .from('products')
        .insert({
          ...form,
          image_url: photoForProduct(form.name, form.category),
          shop_id: SHOP_ID,
        })
        .select('id')
        .single();

      if (error) throw error;
      if (newProductPhoto && created?.id) {
        await uploadPackagingPhoto(created.id, newProductPhoto);
      }
      toast.success('Product added');
      setForm(emptyProduct);
      setNewProductPhoto(null);
      await loadProducts();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not save product');
    } finally {
      setSaving(false);
    }
  }

  async function toggleProduct(product: Product) {
    const action = product.is_active ? 'disable' : 'enable';
    if (!window.confirm(`Are you sure you want to ${action} ${product.name}?`)) return;

    const { error } = await supabase
      .from('products')
      .update({ is_active: !product.is_active })
      .eq('id', product.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await loadProducts();
  }

  function startEditing(product: Product) {
    setEditingProductId(product.id);
    setEditValues({
      price: String(product.price_per_unit),
      stock: String(product.stock_qty),
    });
  }

  async function saveProductEdits(product: Product) {
    const price = Number(editValues.price);
    const stock = Number(editValues.stock);

    if (
      editValues.price.trim() === '' ||
      editValues.stock.trim() === '' ||
      !Number.isFinite(price) ||
      !Number.isFinite(stock) ||
      price < 0 ||
      stock < 0
    ) {
      toast.error('Price and quantity must be valid non-negative numbers');
      return;
    }

    setSavingEdit(true);
    try {
      const { error } = await supabase
        .from('products')
        .update({ price_per_unit: price, stock_qty: stock })
        .eq('id', product.id)
        .eq('shop_id', SHOP_ID);

      if (error) throw error;

      toast.success(`${product.name} updated`);
      setEditingProductId(null);
      await loadProducts();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update product');
    } finally {
      setSavingEdit(false);
    }
  }

  async function saveBulkEdits() {
    const percent = Number(bulkPercent);
    const stock = bulkStock.trim() === '' ? null : Number(bulkStock);
    if (!Number.isFinite(percent) || (stock !== null && (!Number.isFinite(stock) || stock < 0))) {
      toast.error('Enter a valid percentage and stock quantity');
      return;
    }

    const selected = bulkCategory === 'All'
      ? products
      : products.filter((product) => product.category === bulkCategory);
    if (selected.length === 0) {
      toast.error('No products found in this category');
      return;
    }

    setSavingBulk(true);
    try {
      const updates = selected.map((product) => {
        const nextPrice = Math.max(
          0,
          Math.round(product.price_per_unit * (1 + percent / 100) * 100) / 100,
        );
        return supabase
          .from('products')
          .update({
            price_per_unit: nextPrice,
            ...(stock !== null ? { stock_qty: stock } : {}),
          })
          .eq('id', product.id)
          .eq('shop_id', SHOP_ID);
      });
      const results = await Promise.all(updates);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;

      toast.success(`${selected.length} products updated`);
      setBulkEditing(false);
      await loadProducts();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update products');
    } finally {
      setSavingBulk(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold">Products</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={updateProductPhotos}
            disabled={updatingPhotos}
            className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50"
          >
            {updatingPhotos ? 'Finding packaging photos...' : 'Find Photo Updates'}
          </button>
          {Object.keys(photoPreviews).length > 0 && <button type="button" onClick={applyPhotoPreviews} className="bg-emerald-700 text-white px-4 py-2 rounded-lg font-semibold">Apply Reviewed Photos</button>}
          <button
            type="button"
            onClick={() => setBulkEditing((current) => !current)}
            className="bg-orange-100 text-orange-700 px-4 py-2 rounded-lg font-semibold"
          >
            Bulk Edit
          </button>
          <button
            type="button"
            onClick={addGroceryCatalog}
            disabled={addingCatalog}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50"
          >
            {addingCatalog ? 'Editing & adding all items...' : 'Edit All + Add Complete Catalog'}
          </button>
        </div>
      </div>

      {bulkEditing && (
        <div className="bg-orange-50 border border-orange-200 p-4 rounded-xl mb-6 grid gap-3 md:grid-cols-4">
          <select
            value={bulkCategory}
            onChange={(event) => setBulkCategory(event.target.value)}
            className="border p-3 rounded-lg"
          >
            <option value="All">All categories</option>
            {Array.from(new Set(products.map((product) => product.category))).sort().map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          <input
            type="number"
            step="0.1"
            value={bulkPercent}
            onChange={(event) => setBulkPercent(Number(event.target.value))}
            placeholder="Price change % (+/-)"
            className="border p-3 rounded-lg"
          />
          <input
            type="number"
            min="0"
            step="0.001"
            value={bulkStock}
            onChange={(event) => setBulkStock(event.target.value)}
            placeholder="Set stock (leave empty)"
            className="border p-3 rounded-lg"
          />
          <button
            type="button"
            onClick={saveBulkEdits}
            disabled={savingBulk}
            className="bg-orange-600 text-white rounded-lg p-3 font-semibold disabled:opacity-50"
          >
            {savingBulk ? 'Updating...' : 'Apply to Products'}
          </button>
        </div>
      )}

      <form onSubmit={saveProduct} className="bg-white p-4 rounded-xl mb-6 grid gap-3 md:grid-cols-2">
        <input
          placeholder="Product name"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          className="border p-3 rounded-lg"
          required
        />
        <input
          placeholder="Category"
          value={form.category}
          onChange={(event) => setForm({ ...form, category: event.target.value })}
          className="border p-3 rounded-lg"
          required
        />
        <select
          value={form.unit}
          onChange={(event) =>
            setForm({ ...form, unit: event.target.value as Product['unit'] })
          }
          className="border p-3 rounded-lg"
        >
          <option value="pcs">pcs</option>
          <option value="kg">kg</option>
          <option value="g">g</option>
          <option value="ltr">ltr</option>
          <option value="ml">ml</option>
          <option value="pack">pack</option>
        </select>
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Selling price"
          value={form.price_per_unit}
          onChange={(event) =>
            setForm({ ...form, price_per_unit: Number(event.target.value) })
          }
          className="border p-3 rounded-lg"
          required
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Cost price"
          value={form.cost_price}
          onChange={(event) =>
            setForm({ ...form, cost_price: Number(event.target.value) })
          }
          className="border p-3 rounded-lg"
        />
        <input
          type="number"
          min="0"
          step="0.001"
          placeholder="Stock quantity"
          value={form.stock_qty}
          onChange={(event) =>
            setForm({ ...form, stock_qty: Number(event.target.value) })
          }
          className="border p-3 rounded-lg"
        />
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.is_loose}
            onChange={(event) =>
              setForm({ ...form, is_loose: event.target.checked })
            }
          />
          Loose item
        </label>
        <label className="rounded-lg border p-3 text-sm text-gray-600">
          Real packaging photo (JPG/PNG/WebP, max 5 MB)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setNewProductPhoto(event.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-sm"
          />
        </label>
        <button
          disabled={saving}
          className="bg-green-600 text-white rounded-lg p-3 font-semibold disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Add Product'}
        </button>
      </form>

      <div className="space-y-2">
        {products.map((product) => (
          <div key={product.id} className="bg-white p-4 rounded-xl flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            <div className="flex items-center gap-3 min-w-0">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="h-14 w-14 rounded object-cover bg-gray-100"
                />
              ) : (
                <div className="h-14 w-14 rounded bg-gray-100 flex items-center justify-center text-2xl">
                  🛒
                </div>
              )}
              <div className="min-w-0">
                <p className="font-semibold">{product.name}</p>
                <p className="text-sm text-gray-500">
                  {product.category} · ₹{product.price_per_unit}/{product.unit} · Stock {product.stock_qty}
                </p>
                <span className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-semibold ${product.image_url?.includes('openfoodfacts.org') ? 'bg-blue-100 text-blue-700' : product.image_url?.includes('supabase') ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-800'}`}>
                  {product.image_url?.includes('openfoodfacts.org') ? 'Online match' : product.image_url?.includes('supabase') ? 'Owner uploaded' : 'Fallback photo'}
                </span>
                {photoPreviews[product.id] && <div className="mt-2 flex items-center gap-2 rounded border bg-gray-50 p-2"><img src={photoPreviews[product.id]} alt={`Suggested photo for ${product.name}`} className="h-16 w-16 rounded object-contain bg-white"/><span className="text-xs text-gray-600">Suggested photo — review before applying</span></div>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {editingProductId === product.id ? (
                <>
                  <label className="text-sm">
                    Price (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={editValues.price}
                      onChange={(event) =>
                        setEditValues({ ...editValues, price: event.target.value })
                      }
                      className="ml-1 w-24 border p-2 rounded"
                    />
                  </label>
                  <label className="text-sm">
                    Quantity
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      required
                      value={editValues.stock}
                      onChange={(event) =>
                        setEditValues({ ...editValues, stock: event.target.value })
                      }
                      className="ml-1 w-24 border p-2 rounded"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => saveProductEdits(product)}
                    disabled={savingEdit}
                    className="px-3 py-2 rounded bg-green-600 text-white disabled:opacity-50"
                  >
                    {savingEdit ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProductId(null)}
                    disabled={savingEdit}
                    className="px-3 py-2 rounded bg-gray-100 text-gray-700 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <label className={`cursor-pointer px-3 py-2 rounded bg-purple-100 text-purple-700 ${uploadingPhotoId === product.id ? 'opacity-50' : ''}`}>
                    {uploadingPhotoId === product.id ? 'Uploading...' : 'Real photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingPhotoId === product.id}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void replaceProductPhoto(product, file);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => startEditing(product)}
                    className="px-3 py-2 rounded bg-blue-100 text-blue-700"
                  >
                    Edit price/quantity
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleProduct(product)}
                    className={`px-3 py-2 rounded ${
                      product.is_active ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                    }`}
                  >
                    {product.is_active ? 'Disable' : 'Enable'}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
