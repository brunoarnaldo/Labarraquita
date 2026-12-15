/* Carrito compartido para páginas estáticas — La Barraquita
 * Sincronizado con js/app.js a través de localStorage ("lb_cart_v1").
 */
(function(){
  "use strict";

  var WA = "59892109806";
  var STORAGE_KEY = "lb_cart_v1";

  function fmt(n){
    return "$ " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function fmtUSD(n){
    return "US$ " + n.toFixed(2).replace(".", ",");
  }
  function fmtP(price, cur){
    if(price === null || price === undefined || price === "") return "Consultar";
    return cur === "USD" ? fmtUSD(Number(price)) : fmt(Number(price));
  }
  function esc(s){
    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  function loadCart(){
    try{
      var raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return {};
      var parsed = JSON.parse(raw);
      if(!parsed || typeof parsed !== "object") return {};
      var clean = {};
      Object.keys(parsed).forEach(function(id){
        var it = parsed[id];
        if(it && typeof it === "object" && it.name && Number(it.qty) > 0){
          clean[id] = {
            id: String(it.id || id),
            name: String(it.name),
            pres: it.pres ? String(it.pres) : "",
            price: (it.price === null || it.price === undefined || it.price === "") ? null : Number(it.price),
            cur: it.cur === "USD" ? "USD" : "UYU",
            img: it.img ? String(it.img) : "",
            cat: it.cat ? String(it.cat) : "",
            qty: Math.max(1, Math.floor(Number(it.qty)))
          };
        }
      });
      return clean;
    }catch(e){
      return {};
    }
  }

  function saveCart(cart){
    try{
      if(Object.keys(cart).length){
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }catch(e){}
  }

  var cart = loadCart();

  function cartCount(){
    var n = 0;
    for(var k in cart) n += cart[k].qty;
    return n;
  }

  function cartTotals(){
    var t = { UYU: 0, USD: 0, consult: 0 };
    for(var k in cart){
      var it = cart[k];
      if(it.price === null || it.price === undefined){
        t.consult += it.qty;
      } else {
        t[it.cur] += it.qty * it.price;
      }
    }
    return t;
  }

  function totalsText(){
    var t = cartTotals();
    var a = [];
    if(t.UYU > 0) a.push(fmt(t.UYU));
    if(t.USD > 0) a.push(fmtUSD(t.USD));
    if(t.consult > 0){
      var label = t.consult + (t.consult === 1 ? " producto a consultar" : " productos a consultar");
      if(a.length) a.push(label);
      else return "Consultar";
    }
    return a.length ? a.join(" + ") : "Consultar";
  }

  function checkoutLink(){
    var lines = Object.keys(cart).map(function(id){
      var p = cart[id], q = p.qty;
      var pres = p.pres ? " (" + p.pres + ")" : "";
      var sub = fmtP(p.price === null ? null : p.price * q, p.cur);
      return "• " + q + "× " + p.name + pres + " — " + sub;
    });
    var msg = "Hola La Barraquita! Quiero hacer este pedido:\n\n" + lines.join("\n") +
      "\n\nTotal: " + totalsText() + "\n\n¿Me confirman disponibilidad y cómo coordinamos la entrega?";
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
  }

  function ga(nombre, params){ if(window.lbTrack) window.lbTrack(nombre, params); }
  function gaEco(lineas){
    if(!window.lbEcommerce) return {};
    return window.lbEcommerce(lineas.map(function(l){
      var p = l[0];
      return [{ id: p.id, name: p.name, pres: p.pres, cat: p.cat, price: p.price, cur: p.cur }, l[1]];
    }));
  }
  function cartLineas(){
    return Object.keys(cart).map(function(id){ return [cart[id], cart[id].qty]; });
  }

  /* ── Construcción del widget (botón flotante + cajón + toast) ── */
  function init(){
    var fab = document.createElement("button");
    fab.type = "button";
    fab.id = "cartBtn";
    fab.className = "lb-cart-fab";
    fab.setAttribute("aria-label", "Ver mi pedido");
    fab.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H3"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>' +
      '<span class="lb-cart-fab-label">Mi pedido</span>' +
      '<span class="lb-cart-badge" id="cartCount">0</span>';

    var overlay = document.createElement("div");
    overlay.className = "lb-overlay";
    overlay.id = "cartOverlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Mi pedido");
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML =
      '<div class="lb-drawer">' +
        '<div class="lb-drawer-head">' +
          '<h3 class="display">Mi pedido</h3>' +
          '<button type="button" class="lb-close-x" data-close aria-label="Cerrar">×</button>' +
        '</div>' +
        '<div class="lb-drawer-items" id="drawerItems"></div>' +
        '<div class="lb-drawer-foot" id="drawerFoot" hidden>' +
          '<div class="lb-drawer-total"><span>Total</span><span id="drawerTotal">$ 0</span></div>' +
          '<a class="btn-checkout" id="checkout" target="_blank" rel="noopener" href="#">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.4 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.6.3.1.2.1.7-.2 1.5z"/></svg>' +
            'Pedir por WhatsApp' +
          '</a>' +
          '<p class="lb-drawer-note">Coordinás pago y entrega directo por WhatsApp. Precios de referencia.</p>' +
        '</div>' +
      '</div>';

    var toastEl = document.createElement("div");
    toastEl.className = "lb-toast";
    toastEl.id = "toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");

    document.body.appendChild(fab);
    document.body.appendChild(overlay);
    document.body.appendChild(toastEl);

    var fabCount = document.getElementById("cartCount");
    var drawerItems = document.getElementById("drawerItems");
    var drawerFoot = document.getElementById("drawerFoot");
    var drawerTotal = document.getElementById("drawerTotal");
    var checkout = document.getElementById("checkout");
    var toastTimer;
    var lastFocused = null;

    function toast(msg){
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function(){ toastEl.classList.remove("show"); }, 1800);
    }

    function bump(){
      fab.classList.remove("bump");
      void fab.offsetWidth;
      fab.classList.add("bump");
    }

    function focusables(root){
      return Array.prototype.slice.call(
        root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter(function(el){ return el.offsetParent !== null; });
    }

    function openDrawer(){
      if(overlay.classList.contains("open")) return;
      lastFocused = document.activeElement;
      overlay.classList.add("open");
      overlay.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      var closeBtn = overlay.querySelector("[data-close]");
      if(closeBtn) closeBtn.focus();
    }

    function closeDrawer(){
      if(!overlay.classList.contains("open")) return;
      overlay.classList.remove("open");
      overlay.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if(lastFocused && typeof lastFocused.focus === "function" && document.contains(lastFocused)){
        lastFocused.focus();
      }
      lastFocused = null;
    }

    function renderDrawer(){
      var ids = Object.keys(cart);
      if(!ids.length){
        drawerItems.innerHTML = '<div class="lb-cart-empty">Tu pedido está vacío.<br>Agregá productos del catálogo y aparecerán acá.</div>';
        drawerFoot.hidden = true;
        return;
      }
      drawerFoot.hidden = false;
      drawerItems.innerHTML = ids.map(function(id){
        var p = cart[id], q = p.qty;
        return '<div class="lb-d-item">' +
          (p.img ? '<img src="' + esc(p.img) + '" alt="">' : '') +
          '<div class="lb-d-item-info">' +
            '<h4>' + esc(p.name) + '</h4>' +
            (p.pres ? '<div class="lb-d-pres">' + esc(p.pres) + '</div>' : '') +
            '<div class="lb-d-item-controls">' +
              '<div class="lb-qty">' +
                '<button type="button" data-dec="' + esc(id) + '" aria-label="Restar uno">−</button>' +
                '<span>' + q + '</span>' +
                '<button type="button" data-inc="' + esc(id) + '" aria-label="Sumar uno">+</button>' +
              '</div>' +
              '<span class="lb-d-line">' + fmtP(p.price === null ? null : p.price * q, p.cur) + '</span>' +
            '</div>' +
            '<button type="button" class="lb-d-remove" data-rm="' + esc(id) + '">Quitar</button>' +
          '</div>' +
        '</div>';
      }).join("");
      drawerTotal.textContent = totalsText();
      checkout.href = checkoutLink();
      var eco = gaEco(cartLineas());
      if(eco.currency){
        checkout.dataset.gaValue = eco.value;
        checkout.dataset.gaCurrency = eco.currency;
      } else {
        delete checkout.dataset.gaValue;
        delete checkout.dataset.gaCurrency;
      }
    }

    function updateUI(skipSave){
      if(!skipSave) saveCart(cart);
      var n = cartCount();
      fabCount.textContent = n;
      fab.classList.toggle("has", n > 0);
      fab.hidden = n === 0;
      renderDrawer();
    }

    function addItem(item, qty){
      var addQty = qty || 1;
      if(cart[item.id]){
        cart[item.id].qty += addQty;
        cart[item.id].name = item.name;
        cart[item.id].pres = item.pres || "";
        cart[item.id].price = item.price;
        cart[item.id].cur = item.cur || "UYU";
        if(item.img) cart[item.id].img = item.img;
        if(item.cat) cart[item.id].cat = item.cat;
      } else {
        cart[item.id] = {
          id: item.id,
          name: item.name,
          pres: item.pres || "",
          price: item.price,
          cur: item.cur || "UYU",
          img: item.img || "",
          cat: item.cat || "",
          qty: addQty
        };
      }
      updateUI();
      ga("add_to_cart", gaEco([[cart[item.id], addQty]]));
    }

    fab.addEventListener("click", openDrawer);

    overlay.addEventListener("click", function(e){
      if(e.target === overlay || e.target.closest("[data-close]")){
        closeDrawer();
      }
    });

    drawerItems.addEventListener("click", function(e){
      var inc = e.target.closest("[data-inc]");
      var dec = e.target.closest("[data-dec]");
      var rm = e.target.closest("[data-rm]");
      if(inc){
        var idInc = inc.getAttribute("data-inc");
        if(cart[idInc]){ cart[idInc].qty++; updateUI(); }
      } else if(dec){
        var idDec = dec.getAttribute("data-dec");
        if(cart[idDec]){
          cart[idDec].qty--;
          if(cart[idDec].qty <= 0) delete cart[idDec];
          updateUI();
        }
      } else if(rm){
        var idRm = rm.getAttribute("data-rm");
        if(cart[idRm]){ delete cart[idRm]; updateUI(); }
      }
    });

    checkout.addEventListener("click", function(){
      ga("begin_checkout", gaEco(cartLineas()));
    });

    document.addEventListener("keydown", function(e){
      if(!overlay.classList.contains("open")) return;
      if(e.key === "Escape"){
        e.preventDefault();
        closeDrawer();
        return;
      }
      if(e.key === "Tab"){
        var list = focusables(overlay);
        if(!list.length) return;
        var first = list[0], last = list[list.length - 1];
        if(e.shiftKey && document.activeElement === first){
          e.preventDefault();
          last.focus();
        } else if(!e.shiftKey && document.activeElement === last){
          e.preventDefault();
          first.focus();
        }
      }
    });

    /* Botón "Agregar al pedido" en fichas estáticas de producto */
    var addBtn = document.querySelector("[data-add-ficha]");
    if(addBtn){
      addBtn.addEventListener("click", function(){
        var ficha = addBtn.closest("[data-item-id]") || document.querySelector("[data-item-id]");
        if(!ficha) return;
        var d = ficha.dataset;
        var item = {
          id: d.itemId,
          name: d.itemName,
          pres: d.itemVariant || "",
          cat: d.itemCategory || "",
          price: (d.itemPrice !== undefined && d.itemPrice !== "") ? Number(d.itemPrice) : null,
          cur: d.itemCurrency || "UYU",
          img: d.itemImg || ""
        };
        addItem(item, 1);
        bump();
        toast("Agregado a tu pedido ✓");
        openDrawer();
      });
    }

    /* Sincronizar cambios desde otras pestañas o al volver con el botón Atrás */
    window.addEventListener("storage", function(e){
      if(e.key === STORAGE_KEY){
        cart = loadCart();
        updateUI(true);
      }
    });
    window.addEventListener("pageshow", function(){
      cart = loadCart();
      updateUI(true);
    });

    updateUI(true);
  }

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
