/* ==========================================================================
   Goldscan.ir — منطق فروشگاه (بدون وابستگی خارجی)
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- DOM helpers ---------- */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const els = {
    header: $("#header"),
    nav: $("#nav"),
    menuBtn: $("#menuBtn"),
    productsGrid: $("#productsGrid"),
    emptyState: $("#emptyState"),
    filters: $("#filters"),
    searchInput: $("#searchInput"),
    cartBadge: $("#cartBadge"),
    openCart: $("#openCart"),
    closeCart: $("#closeCart"),
    cartDrawer: $("#cartDrawer"),
    cartItems: $("#cartItems"),
    cartFoot: $("#cartFoot"),
    cartTotal: $("#cartTotal"),
    checkoutBtn: $("#checkoutBtn"),
    overlay: $("#overlay"),
    productModal: $("#productModal"),
    productModalBody: $("#productModalBody"),
    orderModal: $("#orderModal"),
    orderSummary: $("#orderSummary"),
    orderForm: $("#orderForm"),
    contactForm: $("#contactForm"),
    toast: $("#toast"),
  };

  const state = {
    filter: "همه",
    search: "",
    cart: loadCart(),
    toastTimer: null,
    checkoutItems: [],
  };

  /* ---------- Helpers ---------- */
  function faNum(value) {
    return Number(value).toLocaleString("fa-IR");
  }

  function formatPrice(value) {
    return `${faNum(value)} ${SITE_CONFIG.currency}`;
  }

  function icon(id, className = "") {
    return `<svg class="${className}" aria-hidden="true"><use href="#${id}"></use></svg>`;
  }

  function toEnglishDigits(str) {
    return String(str)
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  }

  function isValidPhone(str) {
    const digits = toEnglishDigits(str).replace(/\D/g, "");
    return /^(0\d{10}|9\d{9}|0\d{2,3}\d{7,8})$/.test(digits) && digits.length >= 10 && digits.length <= 11;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => els.toast.classList.remove("is-show"), 3200);
  }

  /* ---------- Cart persistence ---------- */
  function loadCart() {
    try {
      const raw = localStorage.getItem("goldscan_cart_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && PRODUCTS.some((p) => p.id === item.id))
        .map((item) => ({ id: item.id, qty: Math.max(1, Math.min(99, Number(item.qty) || 1)) }));
    } catch (error) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem("goldscan_cart_v1", JSON.stringify(state.cart));
    } catch (error) {
      /* ذخیره‌سازی در دسترس نیست؛ سبد فقط در همین نشست کار می‌کند */
    }
  }

  function findProduct(id) {
    return PRODUCTS.find((p) => p.id === id);
  }

  function cartCount() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function cartTotal() {
    return state.cart.reduce((sum, item) => {
      const product = findProduct(item.id);
      return sum + (product ? product.price * item.qty : 0);
    }, 0);
  }

  /* ---------- Products rendering ---------- */
  function getFilteredProducts() {
    const query = state.search.trim().toLowerCase();
    return PRODUCTS.filter((product) => {
      const matchCategory = state.filter === "همه" || product.category === state.filter;
      if (!matchCategory) return false;
      if (!query) return true;
      const haystack = `${product.name} ${product.category} ${product.desc}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  function productCardTemplate(product, index) {
    const badge = product.badge
      ? `<span class="product-card__badge ${product.badgeType === "soft" ? "product-card__badge--soft" : ""}">${product.badge}</span>`
      : "";

    return `
      <article class="product-card" style="animation-delay:${Math.min(index * 55, 330)}ms">
        <div class="product-card__media">
          ${badge}
          ${icon(product.icon)}
        </div>
        <div class="product-card__body">
          <span class="product-card__cat">${product.category}</span>
          <h3 class="product-card__title">${product.name}</h3>
          <p class="product-card__desc">${product.desc}</p>
          <div class="product-card__specs">
            ${product.features
              .slice(0, 2)
              .map((feature) => `<span>${feature}</span>`)
              .join("")}
          </div>
          <div class="product-card__footer">
            <div class="product-card__price">
              <small>قیمت:</small>
              <strong>${faNum(product.price)} <small>${SITE_CONFIG.currency}</small></strong>
            </div>
            <div class="product-card__actions">
              <button class="btn btn--gold" data-add="${product.id}">افزودن به سبد</button>
              <button class="product-card__more" data-view="${product.id}" aria-label="مشاهده جزئیات ${product.name}">
                ${icon("i-search")}
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderProducts() {
    const items = getFilteredProducts();
    els.productsGrid.innerHTML = items.map(productCardTemplate).join("");
    els.emptyState.hidden = items.length !== 0;
  }

  /* ---------- Product modal ---------- */
  function openProductModal(id) {
    const product = findProduct(id);
    if (!product) return;

    els.productModalBody.innerHTML = `
      <div class="pm">
        <div class="pm__media">
          ${icon(product.icon, "pm__icon")}
        </div>
        <div class="pm__content">
          <span class="pm__cat">${product.category}</span>
          <h3 id="pmTitle">${product.name}</h3>
          <p class="pm__desc">${product.desc}</p>
          <ul class="pm__features">
            ${product.features.map((feature) => `<li>${icon("i-check")}<span>${feature}</span></li>`).join("")}
          </ul>
          <div class="pm__buy">
            <div class="pm__price">
              <small>قیمت:</small>
              <strong>${faNum(product.price)} <small>${SITE_CONFIG.currency}</small></strong>
            </div>
            <button class="btn btn--gold" data-add="${product.id}">افزودن به سبد خرید</button>
          </div>
        </div>
      </div>
    `;

    openLayer(els.productModal);
  }

  /* ---------- Cart rendering ---------- */
  function renderCart() {
    const count = cartCount();
    els.cartBadge.textContent = faNum(count);
    els.cartBadge.classList.remove("bump");
    // eslint-disable-next-line no-unused-expressions
    els.cartBadge.offsetWidth;
    if (count > 0) els.cartBadge.classList.add("bump");

    if (state.cart.length === 0) {
      els.cartItems.innerHTML = `
        <div class="drawer__empty">
          ${icon("i-cart")}
          <p>سبد خرید شما خالی است.<br>از بین محصولات، دستگاه مناسب خود را انتخاب کنید.</p>
        </div>
      `;
      els.cartFoot.classList.add("is-hidden");
      return;
    }

    els.cartFoot.classList.remove("is-hidden");
    els.cartItems.innerHTML = state.cart
      .map((item) => {
        const product = findProduct(item.id);
        if (!product) return "";
        return `
          <div class="cart-item" data-id="${product.id}">
            <div class="cart-item__thumb">${icon(product.icon)}</div>
            <div class="cart-item__info">
              <strong>${product.name}</strong>
              <span>${faNum(product.price * item.qty)} ${SITE_CONFIG.currency}</span>
            </div>
            <div class="cart-item__side">
              <div class="qty">
                <button data-qty="inc" aria-label="افزایش تعداد">${icon("i-plus")}</button>
                <span>${faNum(item.qty)}</span>
                <button data-qty="dec" aria-label="کاهش تعداد">${icon("i-minus")}</button>
              </div>
              <button class="cart-item__remove" data-qty="remove">حذف</button>
            </div>
          </div>
        `;
      })
      .join("");

    els.cartTotal.textContent = formatPrice(cartTotal());
  }

  function addToCart(id, silent = false) {
    const product = findProduct(id);
    if (!product) return;

    const existing = state.cart.find((item) => item.id === id);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + 1);
    } else {
      state.cart.push({ id, qty: 1 });
    }

    saveCart();
    renderCart();

    if (!silent) {
      showToast(`«${product.name}» به سبد خرید اضافه شد`);
    }
  }

  function changeQty(id, action) {
    const item = state.cart.find((entry) => entry.id === id);
    if (!item) return;

    if (action === "inc") {
      item.qty = Math.min(99, item.qty + 1);
    } else if (action === "dec") {
      item.qty -= 1;
      if (item.qty <= 0) {
        state.cart = state.cart.filter((entry) => entry.id !== id);
      }
    } else if (action === "remove") {
      state.cart = state.cart.filter((entry) => entry.id !== id);
    }

    saveCart();
    renderCart();
  }

  /* ---------- Layers (overlay, drawer, modals) ---------- */
  function syncBodyLock() {
    const anyOpen =
      els.cartDrawer.classList.contains("is-open") ||
      els.productModal.classList.contains("is-open") ||
      els.orderModal.classList.contains("is-open");
    document.body.classList.toggle("no-scroll", anyOpen);
    els.overlay.classList.toggle("is-open", anyOpen);
  }

  function openLayer(layer) {
    layer.classList.add("is-open");
    layer.setAttribute("aria-hidden", "false");
    syncBodyLock();
  }

  function closeAllLayers() {
    [els.cartDrawer, els.productModal, els.orderModal].forEach((layer) => {
      layer.classList.remove("is-open");
      layer.setAttribute("aria-hidden", "true");
    });
    syncBodyLock();
  }

  function openCart() {
    closeAllLayers();
    openLayer(els.cartDrawer);
  }

  /* ---------- Checkout / order ---------- */
  function openOrderModal() {
    if (state.cart.length === 0) {
      showToast("سبد خرید شما خالی است");
      return;
    }

    state.checkoutItems = state.cart.map((item) => ({ ...item }));
    const summary = state.checkoutItems
      .map((item) => {
        const product = findProduct(item.id);
        return `${product.name} × ${faNum(item.qty)}`;
      })
      .join(" | ");

    els.orderSummary.innerHTML = `
      <strong>سفارش شما:</strong><br>
      ${summary}<br>
      <strong>مبلغ کل: ${formatPrice(cartTotal())}</strong>
    `;

    [els.cartDrawer, els.productModal].forEach((layer) => {
      layer.classList.remove("is-open");
      layer.setAttribute("aria-hidden", "true");
    });
    openLayer(els.orderModal);
  }

  function handleOrderSubmit(event) {
    event.preventDefault();
    const nameInput = $("#oName");
    const phoneInput = $("#oPhone");

    let valid = true;
    [nameInput, phoneInput].forEach((input) => input.classList.remove("is-invalid"));

    if (nameInput.value.trim().length < 3) {
      nameInput.classList.add("is-invalid");
      valid = false;
    }

    if (!isValidPhone(phoneInput.value)) {
      phoneInput.classList.add("is-invalid");
      valid = false;
    }

    if (!valid) {
      showToast("لطفاً نام و شماره تماس را درست وارد کنید");
      return;
    }

    // در نسخهٔ نهایی این اطلاعات باید به سرور/سامانهٔ سفارش ارسال شود.
    state.cart = [];
    saveCart();
    renderCart();
    els.orderForm.reset();
    closeAllLayers();
    showToast("سفارش شما ثبت شد؛ به‌زودی با شما تماس می‌گیریم");
  }

  /* ---------- Contact form ---------- */
  function handleContactSubmit(event) {
    event.preventDefault();
    const nameInput = $("#cName");
    const phoneInput = $("#cPhone");

    let valid = true;
    [nameInput, phoneInput].forEach((input) => input.classList.remove("is-invalid"));

    if (nameInput.value.trim().length < 3) {
      nameInput.classList.add("is-invalid");
      valid = false;
    }

    if (!isValidPhone(phoneInput.value)) {
      phoneInput.classList.add("is-invalid");
      valid = false;
    }

    if (!valid) {
      showToast("لطفاً نام و شماره تماس را درست وارد کنید");
      return;
    }

    // در نسخهٔ نهایی این اطلاعات باید به سرور یا سرویس ایمیل/پیامک ارسال شود.
    els.contactForm.reset();
    showToast("درخواست مشاورهٔ شما ثبت شد؛ به‌زودی تماس می‌گیریم");
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    // Products: add to cart / view details (delegated)
    document.addEventListener("click", (event) => {
      const addBtn = event.target.closest("[data-add]");
      if (addBtn) {
        addToCart(addBtn.dataset.add);
        return;
      }

      const viewBtn = event.target.closest("[data-view]");
      if (viewBtn) {
        openProductModal(viewBtn.dataset.view);
        return;
      }

      const qtyBtn = event.target.closest("[data-qty]");
      if (qtyBtn) {
        const id = qtyBtn.closest(".cart-item")?.dataset.id;
        if (id) changeQty(id, qtyBtn.dataset.qty);
        return;
      }

      const closeModalBtn = event.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        closeAllLayers();
      }
    });

    // Filters
    els.filters.addEventListener("click", (event) => {
      const button = event.target.closest(".filter");
      if (!button) return;
      setFilter(button.dataset.filter);
    });

    // Categories
    $$(".category-card").forEach((card) => {
      card.addEventListener("click", () => {
        setFilter(card.dataset.category);
        scrollToProducts();
      });
    });

    // Footer category links
    $$("[data-category-link]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        setFilter(link.dataset.categoryLink);
        scrollToProducts();
      });
    });

    // Search
    let searchTimer = null;
    els.searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = els.searchInput.value;
        renderProducts();
      }, 180);
    });

    // Cart drawer
    els.openCart.addEventListener("click", openCart);
    els.closeCart.addEventListener("click", closeAllLayers);
    els.checkoutBtn.addEventListener("click", openOrderModal);
    els.overlay.addEventListener("click", closeAllLayers);

    // Modal backdrop click
    [els.productModal, els.orderModal].forEach((modal) => {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeAllLayers();
      });
    });

    // Escape key
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAllLayers();
        closeMenu();
      }
    });

    // Forms
    els.orderForm.addEventListener("submit", handleOrderSubmit);
    els.contactForm.addEventListener("submit", handleContactSubmit);

    // Mobile menu
    els.menuBtn.addEventListener("click", () => {
      const isOpen = els.nav.classList.toggle("is-open");
      els.menuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    $$(".nav__link").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    // Header shadow on scroll
    window.addEventListener(
      "scroll",
      () => {
        els.header.classList.toggle("is-scrolled", window.scrollY > 8);
      },
      { passive: true }
    );

    // FAQ accordion: only one open at a time
    $$(".faq__item").forEach((item) => {
      item.addEventListener("toggle", () => {
        if (!item.open) return;
        $$(".faq__item").forEach((other) => {
          if (other !== item) other.open = false;
        });
      });
    });

    // Active nav link based on scroll position
    const sections = ["home", "categories", "products", "why", "faq", "contact"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if ("IntersectionObserver" in window) {
      const navObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.id;
            $$(".nav__link").forEach((link) => {
              link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
            });
          });
        },
        { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
      );
      sections.forEach((section) => navObserver.observe(section));

      // Reveal on scroll
      const revealTargets = $$(".section__head, .why__content, .why__panel, .contact__info, .contact__form");
      revealTargets.forEach((el) => el.classList.add("reveal"));
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealTargets.forEach((el) => revealObserver.observe(el));
    }
  }

  function setFilter(filter) {
    state.filter = filter;
    $$(".filter").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.filter === filter);
    });
    renderProducts();
  }

  function scrollToProducts() {
    const target = document.getElementById("products");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeMenu() {
    els.nav.classList.remove("is-open");
    els.menuBtn.setAttribute("aria-expanded", "false");
  }

  /* ---------- Init ---------- */
  function init() {
    state.cart = loadCart();
    renderProducts();
    renderCart();
    bindEvents();

    const yearEl = $("#year");
    if (yearEl) {
      yearEl.textContent = new Date().toLocaleDateString("fa-IR", { year: "numeric" });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
