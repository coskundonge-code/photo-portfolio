import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ================================================
// TYPES
// ================================================
export interface Settings {
  id: string;
  site_name: string;
  email: string;
  instagram: string;
  linkedin: string;
  about_text: string;
  about_image: string;
  footer_text: string;
  menu_overview: string;
  menu_work: string;
  menu_shop: string;
  menu_about: string;
  menu_contact: string;
  created_at?: string;
  updated_at?: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  description?: string;
  cover_image?: string;
  order_index: number;
  is_visible: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Photo {
  id: string;
  title?: string;
  url: string;
  project_id?: string;
  /** Work sayfasındaki sıra (küçükten büyüğe). */
  order_index: number;
  /** Ana sayfada gösterilsin mi. */
  is_featured: boolean;
  /** Ana sayfadaki sıra. Sütun veritabanında yoksa undefined gelir. */
  home_order?: number | null;
  /** Work sayfasında gösterilsin mi. Sütun yoksa undefined gelir (= göster). */
  show_on_work?: boolean;
  theme?: string | null;
  width?: number;
  height?: number;
  orientation?: string;
  created_at?: string;
  updated_at?: string;
  projects?: Project;
}

export interface Product {
  id: string;
  photo_id?: string;
  title: string;
  description?: string;
  story?: string;
  base_price: number;
  edition_type: 'open' | 'limited';
  edition_total?: number;
  edition_sold?: number;
  is_available: boolean;
  paper_type?: string;
  print_method?: string;
  created_at?: string;
  updated_at?: string;
  photos?: Photo;
}

export interface ProductSize {
  id: string;
  product_id: string;
  name: string;
  dimensions: string;
  price: number;
  order_index: number;
  created_at?: string;
}

export interface FrameOption {
  id: string;
  name: string;
  color: string;
  price: number;
  order_index: number;
  is_active: boolean;
  created_at?: string;
}

export interface Customer {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  is_guest: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Order {
  id: string;
  customer_id?: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  shipping_address?: string;
  total_amount: number;
  status: string;
  payment_method?: string;
  payment_status?: string;
  tracking_number?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id?: string;
  quantity: number;
  size?: string;
  size_name?: string;
  frame_option?: string;
  frame_name?: string;
  style?: string;
  paper_type?: string;
  unit_price: number;
  created_at?: string;
}

export interface CartItem {
  id: string;
  session_id: string;
  customer_id?: string;
  product_id: string;
  size_id: string;
  frame_id?: string;
  style: string;
  quantity: number;
  created_at?: string;
  updated_at?: string;
}

// ================================================
// SETTINGS
// ================================================
export const getSettings = async (): Promise<Settings | null> => {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('id', 'main')
    .single();

  if (error) {
    console.error('Error fetching settings:', error);
    return null;
  }

  return data;
};

export const updateSettings = async (settings: Partial<Settings>): Promise<Settings | null> => {
  const { data, error } = await supabase
    .from('settings')
    .update({ ...settings, updated_at: new Date().toISOString() })
    .eq('id', 'main')
    .select()
    .single();

  if (error) {
    console.error('Error updating settings:', error);
    return null;
  }

  return data;
};

// ================================================
// PROJECTS
// ================================================
export const getProjects = async (): Promise<Project[]> => {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('is_visible', true)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching projects:', error);
    return [];
  }

  return data || [];
};

export const getAllProjects = async (): Promise<Project[]> => {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching all projects:', error);
    return [];
  }

  return data || [];
};

export const getProjectBySlug = async (slug: string): Promise<Project | null> => {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('slug', slug)
    .single();

  if (error) {
    console.error('Error fetching project:', error);
    return null;
  }

  return data;
};

export const createProject = async (project: Partial<Project>): Promise<Project | null> => {
  const { data, error } = await supabase
    .from('projects')
    .insert([project])
    .select()
    .single();

  if (error) {
    console.error('Error creating project:', error);
    return null;
  }

  return data;
};

export const updateProject = async (id: string, project: Partial<Project>): Promise<Project | null> => {
  const { data, error } = await supabase
    .from('projects')
    .update({ ...project, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating project:', error);
    return null;
  }

  return data;
};

export const deleteProject = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting project:', error);
    return false;
  }

  return true;
};

// ================================================
// PHOTOS
// ================================================
//
// Hangi fotoğrafın nerede, hangi sırayla görüneceği (yönetim → "Ana Sayfa & Work"):
//   • order_index   → Work sayfasındaki sıra
//   • show_on_work  → Work sayfasında gösterilsin mi (varsayılan: evet)
//   • is_featured   → Ana sayfada gösterilsin mi
//   • home_order    → Ana sayfadaki sıra
// home_order ve show_on_work Aralık 2026'da eklendi; veritabanında henüz yoksa
// okuma tarafı varsayılanlarla çalışır (bkz. lib/gallery.ts), yazma tarafı
// eksik sütunu atlar ve yönetim paneli kurulum SQL'ini gösterir.

type PostgrestErrorLike = { code?: string; message?: string };

/** Hata "böyle bir sütun yok" ise sütunun adını döndürür (PGRST204: yazarken, 42703: okurken). */
const missingColumnOf = (error: PostgrestErrorLike | null | undefined): string | null => {
  if (!error || (error.code !== 'PGRST204' && error.code !== '42703')) return null;
  const message = error.message ?? '';
  return (
    message.match(/'([^']+)' column/)?.[1] ??
    message.match(/column (?:\w+\.)?(\w+) does not exist/)?.[1] ??
    null
  );
};

/**
 * Veritabanında olmayan bir sütun (ör. theme, home_order) yazılmaya çalışılınca PostgREST
 * isteğin tamamını reddeder; başlık, ana sayfa seçimi gibi diğer alanlar da kaydolmaz.
 * Bu yardımcı eksik sütunu yükten çıkarıp isteği tekrarlar.
 */
const writeSkippingMissingColumns = async <T>(
  payload: Record<string, unknown>,
  run: (body: Record<string, unknown>) => PromiseLike<{ data: T | null; error: PostgrestErrorLike | null }>
): Promise<{ data: T | null; error: PostgrestErrorLike | null }> => {
  let body = { ...payload };
  for (;;) {
    const result = await run(body);
    const column = missingColumnOf(result.error);
    if (!column || !(column in body)) return result;
    console.warn(`photos.${column} sütunu veritabanında yok; bu alan kaydedilmeden devam ediliyor.`);
    const { [column]: _skipped, ...rest } = body;
    body = rest;
  }
};

export const getPhotos = async (): Promise<Photo[]> => {
  const { data, error } = await supabase
    .from('photos')
    .select('*, projects(*)')
    .order('order_index', { ascending: true })
    // Aynı sıra numarasına sahip kayıtlar her sorguda farklı sırada gelmesin
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error fetching photos:', error);
    return [];
  }

  return data || [];
};

export const getPhotosByProject = async (projectId: string): Promise<Photo[]> => {
  const { data, error } = await supabase
    .from('photos')
    .select('*, projects(*)')
    .eq('project_id', projectId)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching photos by project:', error);
    return [];
  }

  return data || [];
};

export const createPhoto = async (photo: Partial<Photo>): Promise<Photo | null> => {
  const { data, error } = await writeSkippingMissingColumns<Photo>(photo, (body) =>
    supabase.from('photos').insert([body]).select().single()
  );

  if (error) {
    console.error('Error creating photo:', error);
    return null;
  }

  return data;
};

export const updatePhoto = async (id: string, photo: Partial<Photo>): Promise<Photo | null> => {
  const { data, error } = await writeSkippingMissingColumns<Photo>(
    { ...photo, updated_at: new Date().toISOString() },
    (body) => supabase.from('photos').update(body).eq('id', id).select().single()
  );

  if (error) {
    console.error('Error updating photo:', error);
    return null;
  }

  return data;
};

export const deletePhoto = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('photos')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting photo:', error);
    return false;
  }

  return true;
};

export interface DeletePhotosResult {
  deleted: string[];
  failed: string[];
  error?: string;
}

const DELETE_CHUNK_SIZE = 50;

/**
 * Fotoğrafları siler ve gerçekten silinip silinmediğini doğrular.
 *
 * Supabase'de RLS silmeye izin vermiyorsa hata DÖNMEZ, sadece 0 satır silinir.
 * Bu yüzden `.select('id')` ile silinen satırlar geri okunur; istenen kayıtların
 * hepsi dönmediyse kullanıcıya nedeni söylenir.
 */
export const deletePhotos = async (ids: string[]): Promise<DeletePhotosResult> => {
  const deleted: string[] = [];
  let error: string | undefined;

  for (let i = 0; i < ids.length; i += DELETE_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + DELETE_CHUNK_SIZE);

    // Mağaza ürünleri fotoğrafa bağlıdır; bağlı ürün varsa önce onlar kaldırılır.
    // (Tablo/yetki yoksa bu adım sessizce atlanır, asıl silme sonucu yine doğrulanır.)
    const { error: productError } = await supabase.from('products').delete().in('photo_id', chunk);
    if (productError) console.warn('Photo products could not be removed:', productError.message);

    const { data, error: deleteError } = await supabase
      .from('photos')
      .delete()
      .in('id', chunk)
      .select('id');

    if (deleteError) {
      console.error('Error deleting photos:', deleteError);
      error = deleteError.code === '23503'
        ? 'Fotoğraf başka kayıtlara (mağaza ürünü veya sipariş) bağlı olduğu için silinemedi.'
        : `Veritabanı hatası: ${deleteError.message}`;
      continue;
    }

    deleted.push(...(data ?? []).map((row: { id: string }) => row.id));
  }

  const failed = ids.filter((id) => !deleted.includes(id));
  if (failed.length > 0 && !error) {
    error =
      'Veritabanı silmeye izin vermedi (Supabase RLS politikalarında yazma izni yok). ' +
      'Supabase → SQL Editor\'de docs/VERITABANI-ONARIM.md içindeki "Adım 1" SQL\'ini çalıştırın.';
  }

  return { deleted, failed, error };
};

/** Bir fotoğrafın ana sayfa / Work yerleşiminde değişen alanları. */
export interface PhotoDisplayPatch {
  id: string;
  order_index?: number;
  show_on_work?: boolean;
  is_featured?: boolean;
  home_order?: number | null;
}

export interface SavePhotoDisplayResult {
  saved: string[];
  failed: string[];
  error?: string;
  /** home_order / show_on_work sütunları veritabanında yok */
  missingColumns?: boolean;
}

const DISPLAY_SAVE_CONCURRENCY = 10;

/**
 * Ana sayfa / Work yerleşimini kaydeder: yalnızca değişen fotoğraflar, 10'arlı paralel
 * isteklerle güncellenir. Supabase'de RLS yazmaya izin vermiyorsa hata DÖNMEZ, 0 satır
 * güncellenir; bu yüzden güncellenen satırlar `.select('id')` ile geri okunup doğrulanır.
 */
export const savePhotoDisplay = async (patches: PhotoDisplayPatch[]): Promise<SavePhotoDisplayResult> => {
  const saved: string[] = [];
  let error: string | undefined;
  let missingColumns = false;

  for (let i = 0; i < patches.length && !missingColumns; i += DISPLAY_SAVE_CONCURRENCY) {
    const chunk = patches.slice(i, i + DISPLAY_SAVE_CONCURRENCY);
    const results = await Promise.all(
      chunk.map(({ id, ...fields }) => supabase.from('photos').update(fields).eq('id', id).select('id'))
    );

    results.forEach((result, index) => {
      if (result.error) {
        console.error('Error saving photo display:', result.error);
        if (missingColumnOf(result.error)) {
          missingColumns = true;
          error = 'Veritabanında ana sayfa sırası ve Work görünürlüğü sütunları henüz yok. Sayfanın üstündeki kurulum SQL\'ini bir kez çalıştırın.';
        } else {
          error = `Veritabanı hatası: ${result.error.message}`;
        }
      } else if (result.data && result.data.length > 0) {
        saved.push(chunk[index].id);
      }
    });
  }

  const savedSet = new Set(saved);
  const failed = patches.map((patch) => patch.id).filter((id) => !savedSet.has(id));
  if (failed.length > 0 && !error) {
    error =
      'Veritabanı kaydetmeye izin vermedi (Supabase RLS politikalarında yazma izni yok). ' +
      'Sayfanın üstündeki kurulum SQL\'ini Supabase SQL Editor\'de bir kez çalıştırın.';
  }

  return { saved, failed, error, missingColumns };
};

// ================================================
// PRODUCTS
// ================================================
//
// Ürünlerin "aktif" bayrağı iki farklı sütun adıyla gelebilir:
//   • is_active    → uygulamanın beklediği sütun
//   • is_available → Nisan 2026'da eski şemayla geri yüklenen veritabanındaki sütun
// Sorgular hiçbir sütun adına bağlı kalmadan tüm satırları çeker ve filtrelemeyi
// burada yapar; yazma işlemlerinde önce is_active denenir, sütun yoksa (42703)
// is_available ile tekrar edilir. Kalıcı çözüm supabase-schema.sql dosyasıdır.

type ProductRow = Record<string, any>;

const isUndefinedColumnError = (error: { code?: string } | null | undefined): boolean =>
  !!error && error.code === '42703';

const isProductActive = (row: ProductRow): boolean => {
  if (typeof row.is_active === 'boolean') return row.is_active;
  if (typeof row.is_available === 'boolean') return row.is_available;
  return true;
};

const normalizeProduct = (row: ProductRow): Product => {
  const active = isProductActive(row);
  const edition_type: Product['edition_type'] = row.edition_type === 'collector' ? 'limited' : (row.edition_type || 'open');
  return { ...row, edition_type, is_available: active, is_active: active } as unknown as Product;
};

const toDbProduct = (product: Partial<Product>, activeColumn: 'is_active' | 'is_available'): ProductRow => {
  const { is_available, photos: _photos, ...rest } = product as Partial<Product> & { photos?: unknown };
  const dbProduct: ProductRow = { ...rest };
  delete dbProduct.is_active;
  if (typeof is_available === 'boolean') {
    dbProduct[activeColumn] = is_available;
  }
  return dbProduct;
};

type ProductWriteResult = { data: ProductRow | null; error: { code?: string; message?: string } | null };

const writeProductWithFallback = async (
  product: Partial<Product>,
  run: (dbProduct: ProductRow) => PromiseLike<ProductWriteResult>
): Promise<ProductWriteResult> => {
  let result = await run(toDbProduct(product, 'is_active'));
  if (result.error && isUndefinedColumnError(result.error) && typeof product.is_available === 'boolean') {
    result = await run(toDbProduct(product, 'is_available'));
  }
  return result;
};

export const getProducts = async (): Promise<Product[]> => {
  const { data, error } = await supabase
    .from('products')
    .select('*, photos(*)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching products:', error);
    return [];
  }

  return (data || []).map(normalizeProduct).filter((p) => p.is_available);
};

export const getAllProducts = async (): Promise<Product[]> => {
  const { data, error } = await supabase
    .from('products')
    .select('*, photos(*)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching all products:', error);
    return [];
  }

  return (data || []).map(normalizeProduct);
};

export const getProductById = async (id: string): Promise<Product | null> => {
  const { data, error } = await supabase
    .from('products')
    .select('*, photos(*)')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching product:', error);
    return null;
  }

  return data ? normalizeProduct(data) : null;
};

export const createProduct = async (product: Partial<Product>): Promise<Product | null> => {
  const { data, error } = await writeProductWithFallback(product, (dbProduct) =>
    supabase
      .from('products')
      .insert([dbProduct])
      .select()
      .single()
  );

  if (error) {
    console.error('Error creating product:', error);
    return null;
  }

  return data ? normalizeProduct(data) : null;
};

export const updateProduct = async (id: string, product: Partial<Product>): Promise<Product | null> => {
  const { data, error } = await writeProductWithFallback(
    { ...product, updated_at: new Date().toISOString() },
    (dbProduct) =>
      supabase
        .from('products')
        .update(dbProduct)
        .eq('id', id)
        .select()
        .single()
  );

  if (error) {
    console.error('Error updating product:', error);
    return null;
  }

  return data ? normalizeProduct(data) : null;
};

export const deleteProduct = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting product:', error);
    return false;
  }

  return true;
};

export const updateProductOrder = async (products: { id: string; order_index: number }[]): Promise<boolean> => {
  try {
    for (const product of products) {
      const { error } = await supabase
        .from('products')
        .update({ order_index: product.order_index })
        .eq('id', product.id);

      if (error) {
        console.error('Error updating product order:', error);
        return false;
      }
    }
    return true;
  } catch (error) {
    console.error('Error updating product order:', error);
    return false;
  }
};

// ================================================
// PRODUCT SIZES
// ================================================
export const getProductSizes = async (productId: string): Promise<ProductSize[]> => {
  const { data, error } = await supabase
    .from('product_sizes')
    .select('*')
    .eq('product_id', productId)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching product sizes:', error);
    return [];
  }

  return data || [];
};

export const createProductSize = async (size: Partial<ProductSize>): Promise<ProductSize | null> => {
  const { data, error } = await supabase
    .from('product_sizes')
    .insert([size])
    .select()
    .single();

  if (error) {
    console.error('Error creating product size:', error);
    return null;
  }

  return data;
};

export const updateProductSize = async (id: string, size: Partial<ProductSize>): Promise<ProductSize | null> => {
  const { data, error } = await supabase
    .from('product_sizes')
    .update(size)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating product size:', error);
    return null;
  }

  return data;
};

export const deleteProductSize = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('product_sizes')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting product size:', error);
    return false;
  }

  return true;
};

// ================================================
// FRAME OPTIONS
// ================================================
export const getFrameOptions = async (): Promise<FrameOption[]> => {
  const { data, error } = await supabase
    .from('frame_options')
    .select('*')
    .eq('is_active', true)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Error fetching frame options:', error);
    return [];
  }

  return data || [];
};

export const createFrameOption = async (frame: Partial<FrameOption>): Promise<FrameOption | null> => {
  const { data, error } = await supabase
    .from('frame_options')
    .insert([frame])
    .select()
    .single();

  if (error) {
    console.error('Error creating frame option:', error);
    return null;
  }

  return data;
};

export const updateFrameOption = async (id: string, frame: Partial<FrameOption>): Promise<FrameOption | null> => {
  const { data, error } = await supabase
    .from('frame_options')
    .update(frame)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating frame option:', error);
    return null;
  }

  return data;
};

// ================================================
// CUSTOMERS
// ================================================
export const createCustomer = async (customer: Partial<Customer>): Promise<Customer | null> => {
  // Önce mevcut müşteriyi kontrol et
  const { data: existing } = await supabase
    .from('customers')
    .select('*')
    .eq('email', customer.email)
    .single();

  if (existing) {
    // Mevcut müşteriyi güncelle
    const { data, error } = await supabase
      .from('customers')
      .update({ ...customer, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating customer:', error);
      return null;
    }
    return data;
  }

  // Yeni müşteri oluştur
  const { data, error } = await supabase
    .from('customers')
    .insert([customer])
    .select()
    .single();

  if (error) {
    console.error('Error creating customer:', error);
    return null;
  }

  return data;
};

export const getCustomerByEmail = async (email: string): Promise<Customer | null> => {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('email', email)
    .single();

  if (error) {
    console.error('Error fetching customer:', error);
    return null;
  }

  return data;
};

// ================================================
// ORDERS
// ================================================
export const getOrders = async (): Promise<Order[]> => {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching orders:', error);
    return [];
  }

  return data || [];
};

export const getOrderById = async (id: string): Promise<Order | null> => {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching order:', error);
    return null;
  }

  return data;
};

export const createOrder = async (order: Partial<Order>): Promise<Order | null> => {
  const { data, error } = await supabase
    .from('orders')
    .insert([order])
    .select()
    .single();

  if (error) {
    console.error('Error creating order:', error);
    return null;
  }

  return data;
};

export const updateOrder = async (id: string, order: Partial<Order>): Promise<Order | null> => {
  const { data, error } = await supabase
    .from('orders')
    .update({ ...order, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating order:', error);
    return null;
  }

  return data;
};

export const updateOrderStatus = async (id: string, status: string): Promise<Order | null> => {
  const { data, error } = await supabase
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating order status:', error);
    return null;
  }

  return data;
};

// ================================================
// ORDER ITEMS
// ================================================
export const getOrderItems = async (orderId: string): Promise<OrderItem[]> => {
  const { data, error } = await supabase
    .from('order_items')
    .select('*, products(*)')
    .eq('order_id', orderId);

  if (error) {
    console.error('Error fetching order items:', error);
    return [];
  }

  return data || [];
};

export const createOrderItem = async (item: Partial<OrderItem>): Promise<OrderItem | null> => {
  const { data, error } = await supabase
    .from('order_items')
    .insert([item])
    .select()
    .single();

  if (error) {
    console.error('Error creating order item:', error);
    return null;
  }

  return data;
};

// ================================================
// CART
// ================================================
export const getCartItems = async (sessionId: string): Promise<CartItem[]> => {
  const { data, error } = await supabase
    .from('cart_items')
    .select('*, products(*), product_sizes(*), frame_options(*)')
    .eq('session_id', sessionId);

  if (error) {
    console.error('Error fetching cart items:', error);
    return [];
  }

  return data || [];
};

export const addToCart = async (item: Partial<CartItem>): Promise<CartItem | null> => {
  const { data, error } = await supabase
    .from('cart_items')
    .insert([item])
    .select()
    .single();

  if (error) {
    console.error('Error adding to cart:', error);
    return null;
  }

  return data;
};

export const removeFromCart = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error removing from cart:', error);
    return false;
  }

  return true;
};

export const clearCart = async (sessionId: string): Promise<boolean> => {
  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('session_id', sessionId);

  if (error) {
    console.error('Error clearing cart:', error);
    return false;
  }

  return true;
};

// ================================================
// STORAGE (Image Upload)
// ================================================
export const uploadImage = async (file: File, bucket: string = 'photos'): Promise<string | null> => {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file);

  if (error) {
    console.error('Error uploading image:', error);
    return null;
  }

  const { data: publicUrl } = supabase.storage
    .from(bucket)
    .getPublicUrl(fileName);

  return publicUrl.publicUrl;
};

export const deleteImage = async (url: string, bucket: string = 'photos'): Promise<boolean> => {
  const fileName = url.split('/').pop();
  if (!fileName) return false;

  const { error } = await supabase.storage
    .from(bucket)
    .remove([fileName]);

  if (error) {
    console.error('Error deleting image:', error);
    return false;
  }

  return true;
};

// ================================================
// MEMBERS
// ================================================
export interface Member {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  is_active: boolean;
  role?: 'member' | 'admin';
  membership_type?: string;
  notes?: string;
  last_login?: string;
  created_at?: string;
  updated_at?: string;
}

export const getMembers = async (): Promise<Member[]> => {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching members:', error);
    return [];
  }

  return data || [];
};

export const updateMember = async (id: string, member: Partial<Member>): Promise<Member | null> => {
  const { data, error } = await supabase
    .from('members')
    .update({ ...member, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating member:', error);
    return null;
  }

  return data;
};

export const toggleMemberStatus = async (id: string, is_active: boolean): Promise<Member | null> => {
  const { data, error } = await supabase
    .from('members')
    .update({ is_active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error toggling member status:', error);
    return null;
  }

  return data;
};

export const deleteMember = async (id: string): Promise<boolean> => {
  const { error } = await supabase
    .from('members')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting member:', error);
    return false;
  }

  return true;
};

// ================================================
// AUTHENTICATION (Supabase Auth)
// ================================================

// Sign up with email and password
export const signUp = async (email: string, password: string, name: string) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
      },
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    console.error('Error signing up:', error);
    return { user: null, error: error.message };
  }

  // Also create a member record
  if (data.user) {
    await supabase.from('members').insert([{
      id: data.user.id,
      email: data.user.email,
      name,
      is_active: true,
      role: 'member',
      created_at: new Date().toISOString(),
    }]);
  }

  return { user: data.user, error: null };
};

// Sign in with email and password
export const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    console.error('Error signing in:', error);
    return { user: null, session: null, error: error.message };
  }

  // Update last login
  if (data.user) {
    await supabase.from('members').update({
      last_login: new Date().toISOString(),
    }).eq('id', data.user.id);
  }

  return { user: data.user, session: data.session, error: null };
};

// Sign out
export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Error signing out:', error);
    return { error: error.message };
  }
  return { error: null };
};

// Get current user
export const getCurrentUser = async () => {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    console.error('Error getting user:', error);
    return null;
  }
  return user;
};

// Get current session
export const getSession = async () => {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Error getting session:', error);
    return null;
  }
  return session;
};

// Reset password
export const resetPassword = async (email: string) => {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });

  if (error) {
    console.error('Error resetting password:', error);
    return { error: error.message };
  }

  return { error: null };
};

// Update password
export const updatePassword = async (newPassword: string) => {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    console.error('Error updating password:', error);
    return { error: error.message };
  }

  return { error: null };
};

// Update user profile
export const updateProfile = async (userId: string, profile: { name?: string; phone?: string }) => {
  const { data, error } = await supabase
    .from('members')
    .update({ ...profile, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    console.error('Error updating profile:', error);
    return { data: null, error: error.message };
  }

  return { data, error: null };
};

// Get member profile
export const getMemberProfile = async (userId: string): Promise<Member | null> => {
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Error getting member profile:', error);
    return null;
  }

  return data;
};

// Get user's orders
export const getUserOrders = async (email: string): Promise<Order[]> => {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('customer_email', email)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching user orders:', error);
    return [];
  }

  return data || [];
};

// Listen to auth state changes
export const onAuthStateChange = (callback: (event: string, session: any) => void) => {
  return supabase.auth.onAuthStateChange(callback);
};
