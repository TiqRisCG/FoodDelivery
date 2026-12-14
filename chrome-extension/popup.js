document.addEventListener("DOMContentLoaded", () => {
  const apiUrlInput = document.getElementById("apiUrl");
  const apiKeyInput = document.getElementById("apiKey");
  const statusEl = document.getElementById("status");

  chrome.storage.local.get(["fdApiUrl", "fdApiKey"], (res) => {
    apiUrlInput.value = res.fdApiUrl || "";
    apiKeyInput.value = res.fdApiKey || "";
  });

  document.getElementById("saveBtn").addEventListener("click", () => {
    const fdApiUrl = apiUrlInput.value.trim().replace(/\/+$/, "");
    const fdApiKey = apiKeyInput.value.trim();

    chrome.storage.local.set({ fdApiUrl, fdApiKey }, () => {
      statusEl.textContent = "✓ Kaydedildi! Platform sayfasını yenileyebilirsiniz.";
    });
  });
});
