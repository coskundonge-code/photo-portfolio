/** Yönetim panelindeki bir değişiklikten sonra herkese açık sayfaların önbelleğini yeniler. */
export const refreshPublicSite = (): void => {
  fetch('/api/revalidate', { method: 'POST' }).catch(() => {
    // Önbellek yenilenemezse sayfalar en geç 60 sn içinde kendiliğinden güncellenir.
  });
};
