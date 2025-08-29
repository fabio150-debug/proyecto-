document.addEventListener('DOMContentLoaded', () => {            // Espera que el HTML cargue para manipular el DOM sin errores.

  // Helpers -----------------------------------------------------
  const $  = (s, p=document) => p.querySelector(s);              // Atajo: selecciona un elemento (CSS selector).
  const $$ = (s, p=document) => [...p.querySelectorAll(s)];      // Atajo: selecciona varios elementos como array.
  const money = (n) => 'S/ ' + (Number(n) || 0).toFixed(2);      // Formatea números a moneda peruana simple.

  // --- Carrito -------------------------------------------------
  let carrito = [];                                              // Estado en memoria del carrito (arreglo de items).
  try {
    carrito = JSON.parse(localStorage.getItem('snackfit_carrito') // Carga carrito persistido (si existe) desde localStorage.
             || '[]');                                           // Si no hay nada, usa arreglo vacío.
    if (!Array.isArray(carrito)) carrito = [];                   // Seguridad: si lo leído no es arreglo, re-inicia.
  } catch { carrito = []; }                                      // Si JSON falla, carrito vacío para no romper la app.

  // Cache de elementos del DOM que se usan seguido --------------
  const els = {
    openBtn: $('#abrir-carrito'),                                // Botón que abre el modal del carrito.
    modal:   $('#carrito-modal'),                                // Modal del carrito (contenedor).
    list:    $('#carrito-lista'),                                // Contenedor donde se listan los productos del carrito.
    total:   $('#carrito-total'),                                // Span que muestra el total en soles.
    badge:   $('#contenido-carrito'),                            // Insignia/contador en el header.
    items:   $('#cart-items'),                                   // Contador dentro del modal (Items: X).
  };

  // Funciones de negocio del carrito ----------------------------
  const saveCart   = () => localStorage.setItem('snackfit_carrito', JSON.stringify(carrito)); // Guarda estado en localStorage.
  const countItems = () => carrito.reduce((a, i) => a + (i.cantidad || 0), 0);                // Suma cantidades.
  const totalCart  = () => carrito.reduce((a, i) => a + (i.cantidad || 0) * (i.precio || 0), 0); // Suma precio*cantidad.

  function renderCart() {                                         // Renderiza la UI del carrito según el estado.
    if (els.badge) els.badge.textContent = countItems();          // Actualiza contador del header.
    if (els.items) els.items.textContent = countItems();          // Actualiza contador en el modal.

    if (!els.list) { saveCart(); return; }                        // En páginas sin lista (por si acaso), solo persiste y sale.
    els.list.innerHTML = '';                                      // Limpia el listado previo.

    carrito.forEach((p, i) => {                                   // Recorre cada producto del carrito...
      const row = document.createElement('div');                  // Crea la fila.
      row.className = 'item';                                     // Clase para estilos.
      row.innerHTML = `                                           // HTML de la fila: nombre, precio, +/- y eliminar.
        <div style="flex:1;min-width:0">
          <strong>${p.nombre}</strong><br>
          <small>${money(p.precio)}</small>
        </div>
        <div class="qty">
          <button type="button" data-i="${i}" data-d="-1" aria-label="Disminuir">-</button>
          <span aria-live="polite">${p.cantidad}</span>
          <button type="button" data-i="${i}" data-d="1" aria-label="Aumentar">+</button>
        </div>
        <button type="button" class="del" data-r="${i}" aria-label="Eliminar">✕</button>
      `;
      els.list.appendChild(row);                                  // Inserta la fila a la lista del modal.
    });

    if (els.total) els.total.textContent = money(totalCart());    // Actualiza el total en soles.
    saveCart();                                                   // Persiste el estado actualizado.
  }

  // Abrir / cerrar modal ----------------------------------------
  els.openBtn && els.openBtn.addEventListener('click', () => {    // Al hacer click en “Carrito”...
    if (!els.modal) return;                                       // Si no hay modal (edge case), no hace nada.
    els.modal.hidden = false;                                     // Muestra el modal (quita atributo hidden).
    els.modal.classList.add('show');                              // Clase para que se vea (display:flex).
    renderCart();                                                 // Renderiza el contenido actualizado.
  }, { passive: true });                                          // Listener pasivo (no previene scroll).

  els.modal && els.modal.addEventListener('click', (e) => {       // Click dentro del modal...
    if (e.target === els.modal || e.target.matches('[data-close]')) { // Click fuera del panel o en boton cerrar...
      els.modal.classList.remove('show');                         // Quita clase visible.
      els.modal.hidden = true;                                    // Oculta modal (atributo hidden).
    }
  });

  document.addEventListener('keydown', (e) => {                   // Atajo teclado: ESC cierra el modal si está abierto.
    if (e.key === 'Escape' && els.modal && !els.modal.hidden) {
      els.modal.classList.remove('show');
      els.modal.hidden = true;
    }
  });

  // Acciones del carrito (delegación de eventos) ----------------
  document.body.addEventListener('click', (e) => {
    // Agregar producto ------------------------------------------
    const addBtn = e.target.closest('.agregar');                  // Si el click viene de un botón “Añadir”...
    if (addBtn) {
      const nombre = addBtn.dataset.nombre                        // Toma nombre/precio desde data-atributos si existen...
                   || addBtn.closest('.card')?.querySelector('h3')?.textContent?.trim()
                   || 'Producto';
      const precio = parseFloat(addBtn.dataset.precio || '0') || 0;// Precio string → número seguro.
      const exist = carrito.find(i => i.nombre === nombre);        // ¿Ya existe un ítem con ese nombre?
      exist ? exist.cantidad++                                     // Sí: solo incrementa cantidad.
            : carrito.push({ nombre, precio, cantidad: 1 });       // No: agrega nuevo objeto al array.
      renderCart();                                                // Re-render UI.
      return;                                                      // Evita seguir evaluando otros bloques.
    }

    // Cambiar cantidad (+/-) ------------------------------------
    const qty = e.target.closest('[data-i][data-d]');             // Boton con índice (data-i) y delta (data-d).
    if (qty) {
      const i = +qty.dataset.i, d = +qty.dataset.d;               // Convierte a número.
      carrito[i].cantidad += d;                                   // Aplica el delta.
      if (carrito[i].cantidad <= 0) carrito.splice(i, 1);         // Si llegó a 0, quita el producto.
      renderCart();                                               // Re-render.
      return;
    }

    // Eliminar producto (X) -------------------------------------
    const del = e.target.closest('[data-r]');                     // Botón X con índice (data-r).
    if (del) { carrito.splice(+del.dataset.r, 1); renderCart(); return; } // Borra y re-renderiza.

    // Vaciar carrito --------------------------------------------
    if (e.target.id === 'btn-vaciar') { carrito = []; renderCart(); } // Limpia todo.

    // Pagar ------------------------------------------------------
    if (e.target.id === 'btn-checkout') {                         // Simula compra.
      if (!carrito.length) return alert('Tu carrito está vacío.'); // Validación: si no hay ítems, avisa.
      alert('¡Gracias por tu compra!');                           // Mensaje de éxito (demo).
      carrito = [];                                               // Limpia carrito tras “compra”.
      renderCart();                                               // Re-render.
      if (els.modal) { els.modal.classList.remove('show'); els.modal.hidden = true; } // Cierra modal.
    }
  });

  renderCart();                                                   // Render inicial (por si había items en localStorage).

  // --- Carrusel (solo en index) --------------------------------
  const carrusel = $('#carrusel');                                // Contenedor del carrusel (solo existe en index).
  const slides   = $$('.banner', carrusel);                       // Todos los slides .banner dentro del carrusel.
  const dotsWrap = $('.controles-carrusel', carrusel);            // Contenedor de puntos (indicadores).
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; // Respeta accesibilidad.
  let idx = 0, timer = null;                                      // Índice del slide actual y referencia del setInterval.

  function paintDots() {                                          // Dibuja los puntos del carrusel
    if (!dotsWrap) return;                                        // Si no hay contenedor, nada que hacer.
    dotsWrap.innerHTML = slides.map((_, k) =>                      // Crea un botón por slide...
      `<button type="button" data-go="${k}" aria-label="Ir a slide ${k + 1}" aria-current="${k === idx}"></button>`
    ).join('');
  }

  function setActive(n, manual = false) {                         // Cambia el slide activo.
    if (!slides.length || n === idx) return;                      // Si no hay slides o es el mismo índice, no hace nada.
    slides[idx]?.classList.remove('activo');                      // Quita clase activo al slide actual.
    slides[idx]?.classList.add('saliendo');                       // Le pone una clase de transición saliente.
    slides[n]?.classList.add('activo');                           // Pone activo al nuevo slide.
    idx = n;                                                      // Actualiza el índice global.

    // Actualiza accesibilidad en los puntos
    dotsWrap && [...dotsWrap.children].forEach((b, i) => b.setAttribute('aria-current', String(i === idx)));

    if (manual) { stop(); start(); }                              // Si el cambio fue manual, reinicia el temporizador.

    setTimeout(() => slides.forEach(s => s.classList.remove('saliendo')), 300); // Limpia la clase saliente tras animación.
  }

  function next()  { setActive((idx + 1) % slides.length); }      // Avanza al siguiente slide (con wrap).
  function start() {                                              // Arranca el autoplay (1.5s) si procede.
    if (!reduceMotion && slides.length > 1 && !timer) timer = setInterval(next, 1500);
  }
  function stop()  { clearInterval(timer); timer = null; }        // Detiene el autoplay.

  if (carrusel && slides.length) {                                // Solo si el carrusel existe y hay slides...
    paintDots();                                                  // Dibuja puntos iniciales.
    dotsWrap?.addEventListener('click', (e) => {                  // Click en puntos: salta a ese slide.
      const go = e.target.closest('[data-go]');
      if (go) setActive(+go.dataset.go, true);
    });
    carrusel.addEventListener('mouseenter', stop, { passive: true }); // Pausa en hover.
    carrusel.addEventListener('mouseleave', start, { passive: true }); // Reanuda al salir del hover.
    document.addEventListener('visibilitychange', () =>           // Pausa si pestaña no visible; reanuda al volver.
      document.hidden ? stop() : start()
    );
    start();                                                      // Inicia autoplay.
  }

  // --- Form contacto (simple) ----------------------------------
  const form = $('#form-contacto');                               // Form existe solo en contactanos.html.
  form && form.addEventListener('submit', (e) => {                 // Si existe, escucha submit.
    e.preventDefault();                                           // Evita recarga de página.
    alert('Gracias por escribirnos. Te contactaremos pronto.');   // Mensaje (demo).
    form.reset();                                                 // Limpia campos.
  });
});
