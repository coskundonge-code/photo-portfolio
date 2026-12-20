// Bilgisayardan seçilen fotoğrafın küçültülmüş kopyası: EXIF, GPS ve makine seri numarası taşımaz. Canlı sitede
// buluta (Cloudinary) yüklenir, yerel önizlemede yalnız bu tarayıcıda veri adresi olarak kalır.
export async function derivative(file: File, local: boolean) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const max = local ? 960 : 2560,
    scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height)),
    can = document.createElement('canvas');
  can.width = Math.max(1, Math.round(bitmap.width * scale));
  can.height = Math.max(1, Math.round(bitmap.height * scale));
  can.getContext('2d')!.drawImage(bitmap, 0, 0, can.width, can.height);
  bitmap.close();
  if (local) return can.toDataURL('image/jpeg', 0.74);
  const blob = await new Promise<Blob>((ok, no) =>
    can.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/jpeg', 0.9),
  );
  const { smartUploadToCloudinary } = await import('@/lib/cloudinary');
  const url = await smartUploadToCloudinary(new File([blob], 'atlas.jpg', { type: 'image/jpeg' }));
  if (!url) throw new Error('upload');
  return url;
}
