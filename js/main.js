/* =========================================================
   North Star Bakery — main.js
   ---------------------------------------------------------
   One interactive feature: a pre-order basket.

   The basket lets a customer collect breads, pastries, and
   cakes, change quantities, and send the list with the
   contact form. It is saved in localStorage, so it survives
   a page reload and moves between pages.

   Everything is inside one function scope so no variable
   leaks into the global window object.
   ========================================================= */

(function () {
  "use strict";

  /* ---------- Storage keys and limits ---------- */
  var BASKET_KEY = "northstar_basket_v1";
  var CUSTOMER_KEY = "northstar_customer_v1";
  var MAX_QUANTITY = 20;
  var PICKUP_NOTICE_DAYS = 2;
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_PATTERN = /^[0-9+()\s-]{7,20}$/;

  /* ---------- Product catalogue ----------
     One object, keyed by id. The baskets below only store
     an id and a quantity, never a copy of the name or the
     price, so the catalogue stays the only source of truth. */
  var CATALOGUE = {
    "country-sourdough": { name: "Country sourdough", price: 7, unit: "loaf" },
    "whole-wheat": { name: "Whole wheat sandwich loaf", price: 5, unit: "loaf" },
    "rye-caraway": { name: "Rye with caraway", price: 7, unit: "loaf" },
    "baguette": { name: "Baguette", price: 3.5, unit: "baguette" },
    "dinner-rolls": { name: "Dinner rolls, half dozen", price: 5, unit: "pack" },
    "butter-croissant": { name: "Butter croissant", price: 3.75, unit: "piece" },
    "cinnamon-roll": { name: "Cinnamon roll", price: 4.25, unit: "piece" },
    "morning-bun": { name: "Morning bun", price: 4, unit: "piece" },
    "seasonal-danish": { name: "Seasonal danish", price: 4.5, unit: "piece" },
    "cookie-box": { name: "Brown butter cookie box", price: 12, unit: "box" },
    "six-inch-cake": { name: "Six inch cake", price: 28, unit: "cake" },
    "eight-inch-cake": { name: "Eight inch cake", price: 38, unit: "cake" },
    "sheet-cake": { name: "Half sheet cake", price: 55, unit: "cake" }
  };

  /* ---------- Small helpers ---------- */
  function money(amount) {
    return "$" + amount.toFixed(2);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function readStore(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* Private browsing can block storage. The page still works
         for this visit, it just will not remember anything. */
    }
  }

  /* ---------- Dates ----------
     A pickup date has to be at least two days away. Working with
     year, month, and day only avoids timezone surprises. */
  function startOfToday() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(date, days) {
    var copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + days);
    return copy;
  }

  function toInputDate(date) {
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function fromInputDate(value) {
    var parts = value.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function friendlyDate(date) {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric"
    });
  }

  /* =========================================================
     Basket state
     ========================================================= */

  /* Anything read back from storage is treated as untrusted:
     unknown ids and bad quantities are dropped. */
  function cleanBasket(raw) {
    var clean = [];
    if (!Array.isArray(raw)) {
      return clean;
    }
    raw.forEach(function (entry) {
      if (!entry || !CATALOGUE[entry.id]) {
        return;
      }
      var quantity = Math.floor(Number(entry.quantity));
      if (!quantity || quantity < 1) {
        return;
      }
      clean.push({
        id: entry.id,
        quantity: Math.min(quantity, MAX_QUANTITY)
      });
    });
    return clean;
  }

  var basket = cleanBasket(readStore(BASKET_KEY, []));

  function findEntry(id) {
    for (var i = 0; i < basket.length; i += 1) {
      if (basket[i].id === id) {
        return basket[i];
      }
    }
    return null;
  }

  function itemCount() {
    return basket.reduce(function (total, entry) {
      return total + entry.quantity;
    }, 0);
  }

  function estimatedTotal() {
    return basket.reduce(function (total, entry) {
      return total + CATALOGUE[entry.id].price * entry.quantity;
    }, 0);
  }

  function saveBasket() {
    writeStore(BASKET_KEY, basket);
  }

  function addItem(id) {
    if (!CATALOGUE[id]) {
      return;
    }
    var entry = findEntry(id);
    if (entry) {
      entry.quantity = Math.min(entry.quantity + 1, MAX_QUANTITY);
    } else {
      basket.push({ id: id, quantity: 1 });
    }
    saveBasket();
    render();
  }

  function removeItem(id) {
    basket = basket.filter(function (entry) {
      return entry.id !== id;
    });
    saveBasket();
    render();
  }

  function changeQuantity(id, difference) {
    var entry = findEntry(id);
    if (!entry) {
      return;
    }
    var next = entry.quantity + difference;
    if (next < 1) {
      removeItem(id);
      return;
    }
    entry.quantity = Math.min(next, MAX_QUANTITY);
    saveBasket();
    render();
  }

  function clearBasket() {
    basket = [];
    saveBasket();
    render();
  }

  /* The text that goes into the "Items and quantities" field. */
  function describeBasket() {
    return basket
      .map(function (entry) {
        return entry.quantity + " x " + CATALOGUE[entry.id].name;
      })
      .join("\n");
  }

  /* =========================================================
     Rendering
     ========================================================= */

  function renderCount() {
    var count = itemCount();
    document.querySelectorAll("[data-basket-count]").forEach(function (element) {
      element.textContent = count;
    });
  }

  function renderBasketDialog() {
    var list = document.getElementById("basket-items");
    var total = document.getElementById("basket-total");

    if (list) {
      if (basket.length === 0) {
        list.innerHTML =
          '<p class="basket-empty">Your pre-order is empty. Add a loaf from the list below and it will wait here.</p>';
      } else {
        list.innerHTML = basket
          .map(function (entry) {
            var product = CATALOGUE[entry.id];
            var name = escapeHtml(product.name);
            return (
              '<div class="basket-row">' +
              '<span class="basket-name">' + name + "</span>" +
              '<span class="basket-controls">' +
              '<button type="button" class="qty" data-action="decrease" data-id="' + entry.id + '"' +
              ' aria-label="One less ' + name + '">&minus;</button>' +
              '<span class="qty-value">' + entry.quantity + "</span>" +
              '<button type="button" class="qty" data-action="increase" data-id="' + entry.id + '"' +
              ' aria-label="One more ' + name + '">+</button>' +
              "</span>" +
              '<span class="basket-line">' + money(product.price * entry.quantity) + "</span>" +
              '<button type="button" class="remove" data-action="remove" data-id="' + entry.id + '">' +
              "Remove</button>" +
              "</div>"
            );
          })
          .join("");
      }
    }

    if (total) {
      total.textContent = money(estimatedTotal());
    }
  }

  function renderSummary() {
    var section = document.getElementById("preorder-summary");
    var list = document.getElementById("summary-list");
    var total = document.getElementById("summary-total");

    if (!section || !list || !total) {
      return;
    }

    section.hidden = basket.length === 0;

    if (basket.length === 0) {
      list.innerHTML = "";
      return;
    }

    list.innerHTML = basket
      .map(function (entry) {
        var product = CATALOGUE[entry.id];
        return (
          "<li>" +
          "<span>" + escapeHtml(product.name) + "</span>" +
          '<span class="summary-qty">' + entry.quantity + " &times; " + money(product.price) + "</span>" +
          "</li>"
        );
      })
      .join("");

    total.textContent = money(estimatedTotal());
  }

  function render() {
    renderCount();
    renderBasketDialog();
    renderSummary();
  }

  /* =========================================================
     Basket events
     ========================================================= */

  function flashAdded(button) {
    if (button.disabled) {
      return;
    }
    button.disabled = true;
    button.textContent = "Added";
    window.setTimeout(function () {
      button.disabled = false;
      button.textContent = "Add";
    }, 900);
  }

  document.addEventListener("click", function (event) {
    var addButton = event.target.closest("[data-add]");
    if (addButton) {
      addItem(addButton.getAttribute("data-add"));
      flashAdded(addButton);
      return;
    }

    var actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      var id = actionButton.getAttribute("data-id");
      var action = actionButton.getAttribute("data-action");
      if (action === "increase") {
        changeQuantity(id, 1);
      } else if (action === "decrease") {
        changeQuantity(id, -1);
      } else if (action === "remove") {
        removeItem(id);
      }
      return;
    }

    if (event.target.closest("#open-basket")) {
      openBasket();
      return;
    }

    if (event.target.closest("#close-basket")) {
      closeBasket();
      return;
    }

    if (event.target.closest("#clear-basket")) {
      clearBasket();
    }
  });

  var basketDialog = document.getElementById("basket-dialog");

  function openBasket() {
    if (basketDialog && !basketDialog.open) {
      basketDialog.showModal();
    }
  }

  function closeBasket() {
    if (basketDialog && basketDialog.open) {
      basketDialog.close();
    }
  }

  /* The header link goes to the reviews page. On the products
     page the dialog already exists, so open it instead. */
  var headerLink = document.querySelector(".basket-link");
  if (headerLink && basketDialog) {
    headerLink.addEventListener("click", function (event) {
      event.preventDefault();
      openBasket();
    });
  }

  if (basketDialog) {
    basketDialog.addEventListener("click", function (event) {
      if (event.target === basketDialog) {
        closeBasket();
      }
    });
  }

  /* =========================================================
     Form validation
     ========================================================= */

  function fieldElement(id) {
    if (id === "request-type") {
      return document.querySelector('input[name="request-type"]');
    }
    return document.getElementById(id);
  }

  function showError(id, message) {
    var box = document.getElementById(id + "-error");
    if (box) {
      box.textContent = message;
      box.hidden = false;
    }
    var field = fieldElement(id);
    if (field) {
      field.setAttribute("aria-invalid", "true");
      field.classList.add("is-invalid");
    }
  }

  function clearError(id) {
    var box = document.getElementById(id + "-error");
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
    var field = fieldElement(id);
    if (field) {
      field.removeAttribute("aria-invalid");
      field.classList.remove("is-invalid");
    }
  }

  function clearAllErrors() {
    ["name", "email", "phone", "request-type", "pickup-date", "items"].forEach(clearError);
  }

  function validateForm() {
    var errors = [];

    var name = document.getElementById("name");
    var nameValue = name ? name.value.trim() : "";
    if (nameValue.length === 0) {
      errors.push({ id: "name", message: "Please tell us your name so we know who the order is for." });
    } else if (nameValue.length < 2) {
      errors.push({ id: "name", message: "Your name needs at least two letters." });
    }

    var email = document.getElementById("email");
    var emailValue = email ? email.value.trim() : "";
    if (emailValue.length === 0) {
      errors.push({ id: "email", message: "We need an email address to confirm your pre-order." });
    } else if (!EMAIL_PATTERN.test(emailValue)) {
      errors.push({ id: "email", message: "That email looks incomplete. It should look like name@example.com." });
    }

    var phone = document.getElementById("phone");
    var phoneValue = phone ? phone.value.trim() : "";
    if (phoneValue.length > 0 && !PHONE_PATTERN.test(phoneValue)) {
      errors.push({
        id: "phone",
        message: "Please use 7 to 20 digits, with spaces, brackets, or a dash."
      });
    }

    var requestType = document.querySelector('input[name="request-type"]:checked');
    if (!requestType) {
      errors.push({ id: "request-type", message: "Please choose pre-order, question, or large order." });
    }

    var dateField = document.getElementById("pickup-date");
    var dateValue = dateField ? dateField.value : "";
    var earliest = addDays(startOfToday(), PICKUP_NOTICE_DAYS);
    if (requestType && requestType.value !== "question") {
      if (dateValue.length === 0) {
        errors.push({ id: "pickup-date", message: "Choose a pickup date so we can plan the bake." });
      } else if (fromInputDate(dateValue) < earliest) {
        errors.push({
          id: "pickup-date",
          message: "We need two days notice. The earliest date is " + friendlyDate(earliest) + "."
        });
      }
    }

    var items = document.getElementById("items");
    var itemsValue = items ? items.value.trim() : "";
    if (itemsValue.length === 0) {
      errors.push({ id: "items", message: "Tell us what you would like, even in a few words." });
    } else if (itemsValue.length < 10) {
      errors.push({ id: "items", message: "Please write at least ten characters, with quantities if you can." });
    }

    return errors;
  }

  function showErrors(errors) {
    clearAllErrors();
    errors.forEach(function (error) {
      showError(error.id, error.message);
    });
    if (errors.length > 0) {
      var first = fieldElement(errors[0].id);
      if (first) {
        first.focus();
        first.scrollIntoView({ block: "center" });
      }
    }
  }

  /* =========================================================
     Form: remember the customer, prefill, submit
     ========================================================= */

  var itemsFieldTouched = false;

  function prefillItemsFromBasket() {
    var field = document.getElementById("items");
    if (!field || itemsFieldTouched || basket.length === 0) {
      return;
    }
    field.value = describeBasket();
  }

  function saveCustomer(form) {
    writeStore(CUSTOMER_KEY, {
      name: document.getElementById("name").value.trim(),
      email: document.getElementById("email").value.trim(),
      phone: document.getElementById("phone").value.trim()
    });
  }

  function prefillCustomer() {
    var saved = readStore(CUSTOMER_KEY, null);
    if (!saved) {
      return;
    }
    var name = document.getElementById("name");
    var email = document.getElementById("email");
    var phone = document.getElementById("phone");

    if (name && saved.name) name.value = saved.name;
    if (email && saved.email) email.value = saved.email;
    if (phone && saved.phone) phone.value = saved.phone;

    var note = document.getElementById("remembered-note");
    if (note) {
      note.hidden = false;
    }
  }

  var orderForm = document.getElementById("order-form");

  if (orderForm) {
    prefillCustomer();
    renderSummary();
    prefillItemsFromBasket();

    var dateField = document.getElementById("pickup-date");
    if (dateField) {
      dateField.min = toInputDate(addDays(startOfToday(), PICKUP_NOTICE_DAYS));
    }

    orderForm.addEventListener("input", function (event) {
      if (event.target.id === "items") {
        itemsFieldTouched = true;
      }
      clearError(event.target.id);
    });

    orderForm.addEventListener("change", function (event) {
      if (event.target.name === "request-type") {
        clearError("request-type");
      }
    });

    orderForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var success = document.getElementById("order-success");
      if (success) {
        success.hidden = true;
      }

      var errors = validateForm();
      if (errors.length > 0) {
        showErrors(errors);
        return;
      }

      clearAllErrors();
      saveCustomer(orderForm);

      var firstName = document.getElementById("name").value.trim().split(" ")[0];
      if (success) {
        success.textContent =
          "Thank you, " + firstName + ". Your request is booked in and we will confirm by email " +
          "within one business day. If anything changes, call us on (555) 014-2210.";
        success.hidden = false;
        success.focus();
      }
    });
  }

  /* ---------- Start ---------- */
  render();
})();
