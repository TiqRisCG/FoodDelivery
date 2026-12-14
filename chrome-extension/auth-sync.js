(() => {
  const API_BASE = "https://fooddelivery-api-e24a.onrender.com";

  async function syncIntegrationKey() {
    const token = localStorage.getItem("accessToken");
    if (!token) return;

    try {
      const res = await fetch(`${API_BASE}/api/integrations/my-key`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;

      const data = await res.json();
      if (data && data.apiKey) {
        await chrome.storage.local.set({
          fdApiKey: data.apiKey,
          fdRestaurantName: data.restaurantName || "Restoran"
        });
      }
    } catch {}
  }

  syncIntegrationKey();
  setInterval(syncIntegrationKey, 15000);
})();
