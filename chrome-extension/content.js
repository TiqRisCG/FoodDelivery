(() => {
  const API_BASE = "https://fooddelivery-api-e24a.onrender.com";

  function detectPlatform() {
    const host = window.location.hostname;
    if (host.includes("trendyol")) return "Trendyol Yemek";
    if (host.includes("yemeksepeti")) return "Yemeksepeti";
    return "Dış Platform";
  }

  async function sendToFoodDelivery(payload) {
    const { fdApiKey } = await chrome.storage.local.get(["fdApiKey"]);
    if (!fdApiKey) {
      alert("Dükkan bağlantısı henüz kurulmamış. Lütfen yan sekmede FoodDelivery restoran panelinize giriş yapın (otomatik bağlanacaktır).");
      return false;
    }

    try {
      const res = await fetch(`${API_BASE}/api/integrations/external-order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Integration-Key": fdApiKey
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        alert("Aktarım hatası: " + (data.error || res.status));
        return false;
      }
      return true;
    } catch (err) {
      alert("Sunucuya bağlanılamadı: " + err.message);
      return false;
    }
  }

  function injectFloatingWidget() {
    if (document.getElementById("fd-floating-box")) return;

    const box = document.createElement("div");
    box.id = "fd-floating-box";
    box.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:999999;background:#111827;color:#fff;padding:12px 14px;border-radius:12px;box-shadow:0 10px 25px rgba(0,0,0,.35);font-family:system-ui,sans-serif;width:265px;border:2px solid #ea580c;";

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:12px;font-weight:700;color:#fb923c;">🛵 Kuryeye Gönder</span>
        <span id="fd-shop-badge" style="font-size:10px;color:#34d399;"></span>
      </div>
      <input id="fd-ext-id" placeholder="Sipariş No (Örn: 849201)" style="width:100%;box-sizing:border-box;margin-bottom:5px;padding:5px 7px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;font-size:11px;" />
      <input id="fd-cust-name" placeholder="Müşteri Adı" style="width:100%;box-sizing:border-box;margin-bottom:5px;padding:5px 7px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;font-size:11px;" />
      <input id="fd-cust-addr" placeholder="Teslimat Adresi" style="width:100%;box-sizing:border-box;margin-bottom:5px;padding:5px 7px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;font-size:11px;" />
      <div style="display:flex;gap:5px;margin-bottom:6px;">
        <input id="fd-items" placeholder="Ürünler (2x Döner)" style="flex:2;box-sizing:border-box;padding:5px 7px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;font-size:11px;" />
        <input id="fd-total" type="number" placeholder="Tutar ₺" style="flex:1;box-sizing:border-box;padding:5px 7px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;font-size:11px;" />
      </div>
      <button id="fd-send-btn" style="width:100%;background:#ea580c;color:#fff;border:none;padding:7px;border-radius:6px;font-weight:700;font-size:11px;cursor:pointer;">Kuryeye İlet</button>
      <div id="fd-msg" style="font-size:10px;margin-top:5px;color:#34d399;"></div>
    `;

    document.body.appendChild(box);

    chrome.storage.local.get(["fdRestaurantName"], (res) => {
      if (res.fdRestaurantName) {
        document.getElementById("fd-shop-badge").textContent = "✓ " + res.fdRestaurantName;
      }
    });

    document.getElementById("fd-send-btn").addEventListener("click", async () => {
      const extId = document.getElementById("fd-ext-id").value.trim() || String(Date.now()).slice(-6);
      const customerName = document.getElementById("fd-cust-name").value.trim();
      const fullAddress = document.getElementById("fd-cust-addr").value.trim();
      const itemsSummary = document.getElementById("fd-items").value.trim();
      const subTotal = parseFloat(document.getElementById("fd-total").value) || 0;

      if (!fullAddress) {
        alert("Lütfen teslimat adresini girin.");
        return;
      }

      const ok = await sendToFoodDelivery({
        platform: detectPlatform(),
        externalOrderId: extId,
        customerName,
        fullAddress,
        itemsSummary,
        subTotal
      });

      if (ok) {
        document.getElementById("fd-msg").textContent = `✓ #${extId} kuryeye iletildi!`;
        document.getElementById("fd-ext-id").value = "";
        document.getElementById("fd-cust-name").value = "";
        document.getElementById("fd-cust-addr").value = "";
        document.getElementById("fd-items").value = "";
        document.getElementById("fd-total").value = "";
      }
    });
  }

  injectFloatingWidget();
  setInterval(injectFloatingWidget, 3000);
})();
