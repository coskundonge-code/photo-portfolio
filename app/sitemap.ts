import { MetadataRoute } from 'next'
import {atlas,href,initial,ccList} from '@/lib/atlas/model'
import { getProducts } from '@/lib/supabase'
import { SHOP_ENABLED, TRAVEL_LOG_ENABLED, ATLAS_ENABLED } from '@/lib/features'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.coskundonge.com'

  // Statik sayfalar
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/gallery`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...(SHOP_ENABLED
      ? [{
          url: `${baseUrl}/shop`,
          lastModified: new Date(),
          changeFrequency: 'weekly' as const,
          priority: 0.9,
        }]
      : []),
    ...(TRAVEL_LOG_ENABLED
      ? [{
          url: `${baseUrl}/seyir-defteri`,
          lastModified: new Date(),
          changeFrequency: 'monthly' as const,
          priority: 0.6,
        }]
      : []),
    {
      url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ]

  // Dinamik ürün sayfaları
  let productPages: MetadataRoute.Sitemap = []
  try {
    const products = SHOP_ENABLED ? await getProducts() : []
    productPages = products.map((product) => ({
      url: `${baseUrl}/shop/${product.id}`,
      lastModified: new Date(product.updated_at || product.created_at || new Date()),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }))
  } catch {
    // Supabase hata verirse statik sayfalarla devam et
  }

  const atlasPages = TRAVEL_LOG_ENABLED && ATLAS_ENABLED
    ? [atlas, ...ccList(initial).map(href)].map(path => ({ url: baseUrl + path, changeFrequency:'weekly' as const, priority:0.7 }))
    : []
  return [...staticPages, ...productPages, ...atlasPages]
}
