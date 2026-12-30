const API_URL = "http://127.0.0.1:8003";

let products = [];
let cart = {};

const productGrid = document.querySelector("#product-grid");
const productStatus = document.querySelector("#product-status");
const searchInput = document.querySelector("#search");
const categoryFilter = document.querySelector("#category-filter");
const cartPanel = document.querySelector("#cart-panel");
const overlay = document.querySelector("#overlay");
const chatPanel = document.querySelector("#chat-panel");
const chatMessages = document.querySelector("#chat-messages");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatSend = document.querySelector("#chat-send");

const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

async function loadProducts() {
  try {
    const response = await fetch(`${API_URL}/api/products`);
    if (!response.ok) throw new Error("Product request failed");
    products = await response.json();
    populateCategories();
    renderProducts();
  } catch (error) {
    productStatus.textContent = "We couldn't load products. Please make sure the backend is running.";
  }
}

function populateCategories() {
  const categories = [...new Set(products.map((product) => product.category))].sort();
  categoryFilter.innerHTML = '<option value="">All categories</option>';
  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.append(option);
  });
}

function getVisibleProducts() {
  const search = searchInput.value.trim().toLowerCase();
  const category = categoryFilter.value;
  return products.filter((product) => {
    const matchesSearch = `${product.name} ${product.description} ${product.category}`
      .toLowerCase()
      .includes(search);
    return matchesSearch && (!category || product.category === category);
  });
}

function renderProducts() {
  const visible = getVisibleProducts();
  productStatus.textContent = `${visible.length} product${visible.length === 1 ? "" : "s"} found`;
  productGrid.innerHTML = visible.map((product) => `
    <article class="product-card">
      <img class="product-image" src="${product.image}" alt="${product.name}" loading="lazy">
      <div class="product-body">
        <div class="product-meta"><span>${product.category}</span><span>★ ${product.rating}</span></div>
        <h3>${product.name}</h3>
        <p class="product-description">${product.description}</p>
        <div class="product-bottom">
          <span class="price">${formatPrice(product.price)}</span>
          <button class="add-button" data-id="${product.id}" ${product.stock < 1 ? "disabled" : ""}>
            ${product.stock < 1 ? "Out of stock" : "Add to cart"}
          </button>
        </div>
      </div>
    </article>
  `).join("");
}

function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product || product.stock < 1) return;
  cart[productId] = cart[productId] || { ...product, quantity: 0 };
  if (cart[productId].quantity < product.stock) cart[productId].quantity += 1;
  renderCart();
}

function changeQuantity(productId, delta) {
  if (!cart[productId]) return;
  cart[productId].quantity += delta;
  if (cart[productId].quantity <= 0) delete cart[productId];
  renderCart();
}

function removeFromCart(productId) {
  delete cart[productId];
  renderCart();
}

function renderCart() {
  const entries = Object.values(cart);
  const count = entries.reduce((sum, item) => sum + item.quantity, 0);
  const total = entries.reduce((sum, item) => sum + item.price * item.quantity, 0);
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#cart-total").textContent = formatPrice(total);
  document.querySelector("#cart-items").innerHTML = entries.length
    ? entries.map((item) => `
      <article class="cart-item">
        <img src="${item.image}" alt="${item.name}">
        <div>
          <h4>${item.name}</h4>
          <p>${formatPrice(item.price)} each</p>
          <div class="quantity">
            <button data-action="decrease" data-id="${item.id}" aria-label="Decrease ${item.name} quantity">−</button>
            <span>${item.quantity}</span>
            <button data-action="increase" data-id="${item.id}" aria-label="Increase ${item.name} quantity">+</button>
          </div>
        </div>
        <button class="remove-button" data-action="remove" data-id="${item.id}" aria-label="Remove ${item.name}">×</button>
      </article>
    `).join("")
    : '<p>Your cart is empty.</p>';
}

function openCart() {
  cartPanel.classList.add("open");
  overlay.classList.add("visible");
  cartPanel.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartPanel.classList.remove("open");
  overlay.classList.remove("visible");
  cartPanel.setAttribute("aria-hidden", "true");
}

function appendMessage(text, type = "assistant") {
  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return message;
}

async function sendChat(message) {
  chatSend.disabled = true;
  chatInput.disabled = true;
  const loading = appendMessage("Thinking", "assistant");
  loading.classList.add("typing");
  try {
    const response = await fetch(`${API_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });
    const data = await response.json().catch(() => ({ detail: "" }));
    loading.remove();
    if (!response.ok) {
      const fallback = response.status === 429
        ? "You've reached the request limit. Please wait a minute and try again."
        : response.status === 503
          ? "The assistant service is temporarily unavailable. Please try again later."
          : "The assistant couldn't answer right now. Please try again.";
      appendMessage(data.detail || fallback, "error");
      return;
    }
    appendMessage(data.response || "I don't have enough information in the product catalogue to answer that accurately.", "assistant");
  } catch (error) {
    loading.remove();
    appendMessage("Unable to reach the assistant. Please check that the backend is running.", "error");
  } finally {
    chatSend.disabled = false;
    chatInput.disabled = false;
    chatInput.focus();
  }
}

searchInput.addEventListener("input", renderProducts);
categoryFilter.addEventListener("change", renderProducts);
productGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".add-button");
  if (button) addToCart(button.dataset.id);
});
document.querySelector("#cart-toggle").addEventListener("click", openCart);
document.querySelector("#cart-close").addEventListener("click", closeCart);
document.querySelector("#checkout-button").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);
document.querySelector("#cart-items").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "increase") changeQuantity(button.dataset.id, 1);
  if (button.dataset.action === "decrease") changeQuantity(button.dataset.id, -1);
  if (button.dataset.action === "remove") removeFromCart(button.dataset.id);
});
document.querySelector("#chat-toggle").addEventListener("click", () => {
  chatPanel.classList.toggle("open");
  chatPanel.setAttribute("aria-hidden", !chatPanel.classList.contains("open"));
  if (chatPanel.classList.contains("open")) chatInput.focus();
});
document.querySelector("#chat-close").addEventListener("click", () => {
  chatPanel.classList.remove("open");
  chatPanel.setAttribute("aria-hidden", "true");
});
document.querySelector("#chat-clear").addEventListener("click", () => {
  chatMessages.innerHTML = '<div class="message assistant">Chat cleared. How can I help you shop today?</div>';
});
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  chatInput.value = "";
  appendMessage(message, "user");
  sendChat(message);
});

loadProducts();
