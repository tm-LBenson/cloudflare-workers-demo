window.AppConfig = {
  accountId: "dcfede6995668caf8cbb0ee865e4ffec",
  modelId: "@cf/meta/llama-3.1-8b-instruct",
  keyEndpoint: "https://proxy-key.onrender.com/",
  corsProxyBase: "https://corsproxy.io/?url=",
};
const { accountId, modelId, keyEndpoint, keyHealthUrl, corsProxyBase } =
  AppConfig;

const messagesContainer = document.getElementById("messages");
const chatFormElement = document.getElementById("chatForm");
const questionInputElement = document.getElementById("questionInput");

const productCatalog = [
  {
    id: "sku-101",
    name: "Echo Sneakers",
    category: "Shoes",
    color: "red",
    price: 79.99,
    stock: 24,
  },
  {
    id: "sku-202",
    name: "Nimbus Hoodie",
    category: "Apparel",
    color: "black",
    price: 59.95,
    stock: 5,
  },
  {
    id: "sku-303",
    name: "Aurora Backpack",
    category: "Bags",
    color: "blue",
    price: 49.5,
    stock: 0,
  },
];

function appendMessage(text, sender) {
  const messageElement = document.createElement("div");
  messageElement.className = "msg " + sender;
  messageElement.textContent = text;
  messagesContainer.appendChild(messageElement);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
  return messageElement;
}

async function handleQuestion(questionText) {
  appendMessage(questionText, "user");

  const loadingElement = appendMessage("Warming up service…", "bot");

  try {
    const healthResponse = await fetch(keyEndpoint, { method: "GET" });
    if (!healthResponse.ok) {
      loadingElement.textContent = "Waking up service " + healthResponse.status;
    } else {
      loadingElement.textContent = "Getting key…";
    }

    const keyResponse = await fetch(keyEndpoint + "get-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!keyResponse.ok) {
      loadingElement.textContent = "Key error " + keyResponse.status;
      return;
    }
    const keyPayload = await keyResponse.json();
    const bearerToken = keyPayload && keyPayload.key;
    if (!bearerToken) {
      loadingElement.textContent = "Key not returned";
      return;
    }

    loadingElement.textContent = "Contacting model…";

    const workersUrl =
      "https://api.cloudflare.com/client/v4/accounts/" +
      accountId +
      "/ai/run/" +
      modelId;
    const proxiedUrl = corsProxyBase + encodeURIComponent(workersUrl);

    const aiResponse = await fetch(proxiedUrl, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + bearerToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt:
          "You are a truthful shopping assistant. Use ONLY the CATALOG provided.\n" +
          'If the answer is not in the catalog, reply exactly: "I don\'t know based on the current catalog."\n' +
          "Mention product names, prices, and stock. Keep answers concise.\n\n" +
          "CATALOG:\n" +
          JSON.stringify(productCatalog, null, 2) +
          "\n\n" +
          "QUESTION:\n" +
          questionText,
      }),
    });

    if (!aiResponse.ok) {
      const bodyText = await aiResponse.text().catch(() => "");
      loadingElement.textContent =
        "AI error " +
        aiResponse.status +
        (bodyText ? " " + bodyText.slice(0, 180) : "");
      return;
    }

    const aiPayload = await aiResponse.json().catch(() => null);
    const answerText =
      aiPayload && aiPayload.result && aiPayload.result.response
        ? aiPayload.result.response
        : "(no response)";

    loadingElement.remove();
    appendMessage(answerText.trim(), "bot");
  } catch (error) {
    loadingElement.textContent = "Error " + error.message;
  }
}

chatFormElement.addEventListener("submit", (submitEvent) => {
  submitEvent.preventDefault();
  const questionText = questionInputElement.value.trim();
  if (!questionText) return;
  questionInputElement.value = "";
  handleQuestion(questionText);
});

appendMessage(
  "Ask about the sample products, for example red sneakers under 100.",
  "bot",
);
