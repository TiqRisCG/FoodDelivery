document.addEventListener("DOMContentLoaded", () => {
  const box = document.getElementById("box");
  chrome.storage.local.get(["fdApiKey", "fdRestaurantName"], (res) => {
    if (res.fdApiKey) {
      box.innerHTML = `<div class="ok">✓ Bağlı Dükkan: ${res.fdRestaurantName || "Aktif"}</div><div style="font-size:11px;color:#6b7280;margin-top:4px;">Trendyol ve Yemeksepeti siparişleri doğrudan kuryenize iletilmeye hazır.</div>`;
    } else {
      box.innerHTML = `<div class="warn">⚠ Henüz Dükkan Eşleşmedi</div><div style="font-size:11px;color:#4b5563;margin-top:4px;">Lütfen bir sekmede <b>food-delivery-puce-mu.vercel.app</b> adresinden restoran hesabınızla giriş yapın; otomatik bağlanacaktır.</div>`;
    }
  });
});
