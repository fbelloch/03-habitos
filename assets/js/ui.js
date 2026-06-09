/* ==========================================================================
   ui.js — Capa de presentación. Construye y actualiza el DOM.
   Todo el contenido se crea con document.createElement (nunca innerHTML).
   Expone el namespace global `UI`.

   Recibe "callbacks" de acción desde app.js para no acoplar la UI a la lógica.
   ========================================================================== */

const UI = (() => {
    "use strict";

    // Iconos disponibles al crear/editar un hábito.
    const ICONOS = ["✅", "💧", "🏃", "📚", "🧘", "🥗", "😴", "💪", "🎯", "🌅"];

    // Referencias a nodos del DOM (se rellenan en inicializar()).
    const dom = {};

    // Callbacks de acciones, inyectados desde app.js.
    let acciones = {};

    /* ----------------------------------------------------------------------
       Helpers de creación de elementos
       ---------------------------------------------------------------------- */

    /**
     * Crea un elemento con clases, texto y atributos.
     * @param {string} etiqueta
     * @param {object} [opciones] - { clase, texto, attrs }
     * @returns {HTMLElement}
     */
    const crearEl = (etiqueta, opciones = {}) => {
        const el = document.createElement(etiqueta);
        if (opciones.clase) {
            el.className = opciones.clase;
        }
        if (opciones.texto !== undefined) {
            el.textContent = opciones.texto;
        }
        if (opciones.attrs) {
            Object.keys(opciones.attrs).forEach((nombre) => {
                el.setAttribute(nombre, opciones.attrs[nombre]);
            });
        }
        return el;
    };

    /**
     * Vacía un nodo eliminando todos sus hijos.
     * @param {HTMLElement} nodo
     */
    const vaciar = (nodo) => {
        while (nodo.firstChild) {
            nodo.removeChild(nodo.firstChild);
        }
    };

    /* ----------------------------------------------------------------------
       Inicialización: cachear nodos y construir el selector de iconos
       ---------------------------------------------------------------------- */

    /**
     * Cachea referencias del DOM y guarda los callbacks de acción.
     * @param {object} callbacks - { onCrear, onAlternar, onEditar, onEliminar }
     */
    const inicializar = (callbacks) => {
        acciones = callbacks || {};

        dom.fecha = document.getElementById("fecha-actual");
        dom.mensaje = document.getElementById("mensaje-motivacional");
        dom.resumenProgreso = document.getElementById("resumen-progreso");
        dom.resumenDetalle = document.getElementById("resumen-detalle");
        dom.formCrear = document.getElementById("form-crear");
        dom.inputNombre = document.getElementById("input-nombre");
        dom.errorNombre = document.getElementById("error-nombre");
        dom.selectorIcono = document.getElementById("selector-icono");
        dom.lista = document.getElementById("lista-habitos");
        dom.listaVacia = document.getElementById("lista-vacia");
        dom.toasts = document.getElementById("toasts");
        dom.modal = document.getElementById("modal");
        dom.modalFondo = document.getElementById("modal-fondo");
        dom.modalCaja = document.getElementById("modal-caja");

        // Icono seleccionado en el formulario de creación.
        dom.iconoSeleccionado = ICONOS[0];

        construirSelectorIcono(dom.selectorIcono, ICONOS[0], (icono) => {
            dom.iconoSeleccionado = icono;
        });

        mostrarFecha();
    };

    /**
     * Construye un grupo de iconos seleccionables (role=radiogroup).
     * @param {HTMLElement} contenedor
     * @param {string} seleccionInicial
     * @param {(icono: string) => void} alSeleccionar
     */
    const construirSelectorIcono = (contenedor, seleccionInicial, alSeleccionar) => {
        vaciar(contenedor);

        ICONOS.forEach((icono) => {
            const opcion = crearEl("button", {
                clase: "icono-opcion",
                texto: icono,
                attrs: {
                    type: "button",
                    role: "radio",
                    "aria-checked": icono === seleccionInicial ? "true" : "false",
                    "aria-label": `Icono ${icono}`
                }
            });

            opcion.addEventListener("click", (evento) => {
                evento.preventDefault();
                // Desmarcar todos, marcar el elegido.
                contenedor.querySelectorAll(".icono-opcion").forEach((btn) => {
                    btn.setAttribute("aria-checked", "false");
                });
                opcion.setAttribute("aria-checked", "true");
                alSeleccionar(icono);
            });

            contenedor.appendChild(opcion);
        });
    };

    /* ----------------------------------------------------------------------
       Fecha de cabecera
       ---------------------------------------------------------------------- */

    const mostrarFecha = () => {
        const opciones = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
        const texto = new Date().toLocaleDateString("es-ES", opciones);
        dom.fecha.textContent = texto;
    };

    /* ----------------------------------------------------------------------
       Toasts (feedback visual, nunca alert)
       ---------------------------------------------------------------------- */

    /**
     * Muestra una notificación temporal.
     * @param {string} mensaje
     * @param {"exito"|"error"|"info"} [tipo="exito"]
     */
    const mostrarToast = (mensaje, tipo = "exito") => {
        const iconos = { exito: "✅", error: "⚠️", info: "ℹ️" };
        const toast = crearEl("div", { clase: `toast toast--${tipo}` });

        const icono = crearEl("span", { texto: iconos[tipo] || iconos.exito, attrs: { "aria-hidden": "true" } });
        const texto = crearEl("span", { texto: mensaje });
        toast.appendChild(icono);
        toast.appendChild(texto);

        dom.toasts.appendChild(toast);

        window.setTimeout(() => {
            toast.classList.add("toast--saliendo");
            toast.addEventListener("animationend", () => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            });
        }, 2800);
    };

    /* ----------------------------------------------------------------------
       Errores de formulario
       ---------------------------------------------------------------------- */

    const mostrarErrorNombre = (mensaje) => {
        dom.errorNombre.textContent = mensaje;
        dom.inputNombre.classList.add("campo__input--error");
    };

    const limpiarErrorNombre = () => {
        dom.errorNombre.textContent = "";
        dom.inputNombre.classList.remove("campo__input--error");
    };

    /* ----------------------------------------------------------------------
       Lectura/limpieza del formulario de creación
       ---------------------------------------------------------------------- */

    const leerFormulario = () => ({
        nombre: dom.inputNombre.value,
        icono: dom.iconoSeleccionado
    });

    const limpiarFormulario = () => {
        dom.formCrear.reset();
        limpiarErrorNombre();
        // Restaurar icono por defecto.
        dom.iconoSeleccionado = ICONOS[0];
        dom.selectorIcono.querySelectorAll(".icono-opcion").forEach((btn, indice) => {
            btn.setAttribute("aria-checked", indice === 0 ? "true" : "false");
        });
        dom.inputNombre.focus();
    };

    /* ----------------------------------------------------------------------
       Render de la lista de hábitos
       ---------------------------------------------------------------------- */

    /**
     * Renderiza la lista completa de hábitos y el resumen global.
     */
    const renderizar = () => {
        const habitos = Habitos.listar();
        vaciar(dom.lista);

        if (habitos.length === 0) {
            dom.listaVacia.hidden = false;
        } else {
            dom.listaVacia.hidden = true;
            habitos.forEach((habito) => {
                dom.lista.appendChild(crearTarjeta(habito));
            });
        }

        renderizarResumen();
    };

    /**
     * Crea la tarjeta (article dentro de li) de un hábito.
     * @param {object} habito
     * @returns {HTMLLIElement}
     */
    const crearTarjeta = (habito) => {
        const hecho = Habitos.estaHechoHoy(habito);

        const item = crearEl("li");
        const tarjeta = crearEl("article", {
            clase: `habito${hecho ? " habito--hecho" : ""}`
        });

        tarjeta.appendChild(crearCabeceraTarjeta(habito, hecho));
        tarjeta.appendChild(crearProgresoSemana(habito));
        tarjeta.appendChild(crearHeatmap(habito));

        item.appendChild(tarjeta);
        return item;
    };

    /**
     * Cabecera de la tarjeta: botón de check, info y acciones.
     */
    const crearCabeceraTarjeta = (habito, hecho) => {
        const cabecera = crearEl("div", { clase: "habito__cabecera" });

        // Botón de marcado de hoy.
        const check = crearEl("button", {
            clase: "habito__check",
            texto: hecho ? "✓" : "",
            attrs: {
                type: "button",
                "aria-pressed": hecho ? "true" : "false",
                "aria-label": hecho
                    ? `Desmarcar ${habito.nombre} de hoy`
                    : `Marcar ${habito.nombre} como hecho hoy`
            }
        });
        check.addEventListener("click", (evento) => {
            evento.preventDefault();
            if (acciones.onAlternar) {
                acciones.onAlternar(habito.id);
            }
        });

        // Info: nombre + rachas.
        const info = crearEl("div", { clase: "habito__info" });

        const nombre = crearEl("h3", { clase: "habito__nombre" });
        const icono = crearEl("span", { clase: "habito__icono", texto: habito.icono, attrs: { "aria-hidden": "true" } });
        const textoNombre = crearEl("span", { texto: habito.nombre });
        nombre.appendChild(icono);
        nombre.appendChild(textoNombre);

        const rachas = crearEl("div", { clase: "habito__rachas" });
        rachas.appendChild(crearDatoRacha("🔥 Racha actual:", habito.rachaActual));
        rachas.appendChild(crearDatoRacha("🏆 Mejor racha:", habito.mejorRacha));

        info.appendChild(nombre);
        info.appendChild(rachas);

        // Acciones: editar / eliminar.
        const accionesEl = crearEl("div", { clase: "habito__acciones" });

        const botonEditar = crearEl("button", {
            clase: "habito__accion",
            texto: "✏️",
            attrs: { type: "button", "aria-label": `Editar ${habito.nombre}`, title: "Editar" }
        });
        botonEditar.addEventListener("click", (evento) => {
            evento.preventDefault();
            if (acciones.onEditar) {
                acciones.onEditar(habito.id);
            }
        });

        const botonEliminar = crearEl("button", {
            clase: "habito__accion",
            texto: "🗑️",
            attrs: { type: "button", "aria-label": `Eliminar ${habito.nombre}`, title: "Eliminar" }
        });
        botonEliminar.addEventListener("click", (evento) => {
            evento.preventDefault();
            if (acciones.onEliminar) {
                acciones.onEliminar(habito.id);
            }
        });

        accionesEl.appendChild(botonEditar);
        accionesEl.appendChild(botonEliminar);

        cabecera.appendChild(check);
        cabecera.appendChild(info);
        cabecera.appendChild(accionesEl);
        return cabecera;
    };

    /**
     * Construye una etiqueta "texto + número" para las rachas.
     */
    const crearDatoRacha = (etiqueta, valor) => {
        const contenedor = crearEl("span");
        const texto = crearEl("span", { texto: `${etiqueta} ` });
        const sufijo = valor === 1 ? "día" : "días";
        const num = crearEl("span", { clase: "habito__racha-num", texto: `${valor} ${sufijo}` });
        contenedor.appendChild(texto);
        contenedor.appendChild(num);
        return contenedor;
    };

    /**
     * Barra de progreso de los últimos 7 días.
     */
    const crearProgresoSemana = (habito) => {
        const porcentaje = Habitos.porcentajeSemana(habito);

        const seccion = crearEl("div", { clase: "habito__progreso-semana" });

        const label = crearEl("div", { clase: "habito__progreso-label" });
        label.appendChild(crearEl("span", { texto: "Últimos 7 días" }));
        label.appendChild(crearEl("span", { texto: `${porcentaje}%` }));

        const barra = crearEl("div", {
            clase: "habito__barra",
            attrs: {
                role: "progressbar",
                "aria-valuemin": "0",
                "aria-valuemax": "100",
                "aria-valuenow": String(porcentaje),
                "aria-label": `Cumplimiento de los últimos 7 días: ${porcentaje}%`
            }
        });
        const relleno = crearEl("div", { clase: "habito__barra-relleno" });
        relleno.style.width = `${porcentaje}%`;
        barra.appendChild(relleno);

        seccion.appendChild(label);
        seccion.appendChild(barra);
        return seccion;
    };

    /**
     * Heatmap del mes actual: una celda por día, verde si está completado.
     */
    const crearHeatmap = (habito) => {
        const seccion = crearEl("div", { clase: "heatmap" });

        const ahora = new Date();
        const anio = ahora.getFullYear();
        const mes = ahora.getMonth();
        const nombreMes = ahora.toLocaleDateString("es-ES", { month: "long", year: "numeric" });

        seccion.appendChild(crearEl("p", {
            clase: "heatmap__titulo",
            texto: `Progreso de ${nombreMes}`
        }));

        const grid = crearEl("div", { clase: "heatmap__grid" });

        // Día de la semana del 1 del mes (0=domingo → ajustamos a lunes=0).
        const primerDia = new Date(anio, mes, 1).getDay();
        const desfase = (primerDia + 6) % 7; // lunes como primer día.
        const diasEnMes = new Date(anio, mes + 1, 0).getDate();
        const completados = new Set(habito.historial);
        const claveHoy = Habitos.hoy();

        // Celdas vacías iniciales para alinear el primer día.
        for (let i = 0; i < desfase; i += 1) {
            grid.appendChild(crearEl("div", { clase: "heatmap__dia heatmap__dia--vacio" }));
        }

        for (let dia = 1; dia <= diasEnMes; dia += 1) {
            const fecha = new Date(anio, mes, dia);
            const clave = Habitos.aClave(fecha);
            const clases = ["heatmap__dia"];
            if (completados.has(clave)) {
                clases.push("heatmap__dia--hecho");
            }
            if (clave === claveHoy) {
                clases.push("heatmap__dia--hoy");
            }
            grid.appendChild(crearEl("div", {
                clase: clases.join(" "),
                texto: String(dia),
                attrs: {
                    title: completados.has(clave) ? `${clave}: completado` : clave
                }
            }));
        }

        seccion.appendChild(grid);
        return seccion;
    };

    /* ----------------------------------------------------------------------
       Resumen global y mensaje motivacional
       ---------------------------------------------------------------------- */

    const renderizarResumen = () => {
        const { total, completados } = Habitos.resumenDelDia();
        const porcentaje = total === 0 ? 0 : Math.round((completados / total) * 100);

        dom.resumenProgreso.style.width = `${porcentaje}%`;
        dom.resumenDetalle.textContent =
            `${completados} de ${total} ${total === 1 ? "hábito completado" : "hábitos completados"} hoy`;
        dom.mensaje.textContent = mensajeMotivacional(total, completados);
    };

    /**
     * Devuelve un mensaje motivacional según el progreso del día.
     */
    const mensajeMotivacional = (total, completados) => {
        if (total === 0) {
            return "¡Empieza creando tu primer hábito!";
        }
        if (completados === 0) {
            return "Un nuevo día, una nueva oportunidad. ¡Vamos a por ello! 💪";
        }
        if (completados === total) {
            return "¡Increíble! Has completado todos tus hábitos de hoy. 🎉";
        }
        const restantes = total - completados;
        return `¡Buen trabajo! Te ${restantes === 1 ? "queda 1 hábito" : `quedan ${restantes} hábitos`} para completar el día. 🌟`;
    };

    /* ----------------------------------------------------------------------
       Modales (confirmación y edición) — sin confirm/prompt nativos
       ---------------------------------------------------------------------- */

    let cerrarModalActivo = null;

    /**
     * Abre el modal con el contenido dado y gestiona cierre por fondo y Escape.
     * @param {HTMLElement} contenido
     * @param {() => void} [alCerrar]
     */
    const abrirModal = (contenido, alCerrar) => {
        vaciar(dom.modalCaja);
        dom.modalCaja.appendChild(contenido);
        dom.modal.hidden = false;

        const cerrar = () => {
            dom.modal.hidden = true;
            vaciar(dom.modalCaja);
            dom.modalFondo.removeEventListener("click", cerrar);
            document.removeEventListener("keydown", alPulsarTecla);
            cerrarModalActivo = null;
            if (alCerrar) {
                alCerrar();
            }
        };

        const alPulsarTecla = (evento) => {
            if (evento.key === "Escape") {
                cerrar();
            }
        };

        dom.modalFondo.addEventListener("click", cerrar);
        document.addEventListener("keydown", alPulsarTecla);
        cerrarModalActivo = cerrar;

        // Foco al primer elemento enfocable del modal.
        const enfocable = dom.modalCaja.querySelector("input, button");
        if (enfocable) {
            enfocable.focus();
        }
    };

    const cerrarModal = () => {
        if (cerrarModalActivo) {
            cerrarModalActivo();
        }
    };

    /**
     * Muestra un modal de confirmación de borrado.
     * @param {object} habito
     * @param {() => void} alConfirmar
     */
    const confirmarEliminar = (habito, alConfirmar) => {
        const contenido = crearEl("div");

        const titulo = crearEl("h2", {
            clase: "modal__titulo",
            texto: "Eliminar hábito",
            attrs: { id: "modal-titulo" }
        });

        const texto = crearEl("p", { clase: "modal__texto" });
        texto.appendChild(document.createTextNode("¿Seguro que quieres eliminar "));
        texto.appendChild(crearEl("strong", { texto: `"${habito.nombre}"` }));
        texto.appendChild(document.createTextNode("? Se perderá todo su historial y no se puede deshacer."));

        const accionesEl = crearEl("div", { clase: "modal__acciones" });

        const cancelar = crearEl("button", {
            clase: "boton boton--secundario",
            texto: "Cancelar",
            attrs: { type: "button" }
        });
        cancelar.addEventListener("click", (evento) => {
            evento.preventDefault();
            cerrarModal();
        });

        const eliminar = crearEl("button", {
            clase: "boton boton--peligro",
            texto: "Eliminar",
            attrs: { type: "button" }
        });
        eliminar.addEventListener("click", (evento) => {
            evento.preventDefault();
            cerrarModal();
            alConfirmar();
        });

        accionesEl.appendChild(cancelar);
        accionesEl.appendChild(eliminar);

        contenido.appendChild(titulo);
        contenido.appendChild(texto);
        contenido.appendChild(accionesEl);

        abrirModal(contenido);
    };

    /**
     * Muestra un modal de edición de hábito (nombre + icono).
     * @param {object} habito
     * @param {(nombre: string, icono: string) => void} alGuardar
     */
    const editarHabito = (habito, alGuardar) => {
        const contenido = crearEl("div");

        const titulo = crearEl("h2", {
            clase: "modal__titulo",
            texto: "Editar hábito",
            attrs: { id: "modal-titulo" }
        });

        const form = crearEl("form", { clase: "modal__form" });

        // Campo nombre.
        const campoNombre = crearEl("div", { clase: "campo" });
        const labelNombre = crearEl("label", {
            clase: "campo__label",
            texto: "Nombre del hábito",
            attrs: { for: "input-editar-nombre" }
        });
        const inputNombre = crearEl("input", {
            clase: "campo__input",
            attrs: {
                type: "text",
                id: "input-editar-nombre",
                maxlength: "60",
                autocomplete: "off",
                value: habito.nombre
            }
        });
        const errorEdicion = crearEl("span", { clase: "campo__error", attrs: { role: "alert" } });
        campoNombre.appendChild(labelNombre);
        campoNombre.appendChild(inputNombre);
        campoNombre.appendChild(errorEdicion);

        // Campo icono.
        const campoIcono = crearEl("div", { clase: "campo campo--icono" });
        const labelIcono = crearEl("span", { clase: "campo__label", texto: "Icono" });
        const selector = crearEl("div", { clase: "selector-icono", attrs: { role: "radiogroup" } });
        let iconoElegido = habito.icono;
        construirSelectorIcono(selector, habito.icono, (icono) => {
            iconoElegido = icono;
        });
        campoIcono.appendChild(labelIcono);
        campoIcono.appendChild(selector);

        // Acciones.
        const accionesEl = crearEl("div", { clase: "modal__acciones" });
        const cancelar = crearEl("button", {
            clase: "boton boton--secundario",
            texto: "Cancelar",
            attrs: { type: "button" }
        });
        cancelar.addEventListener("click", (evento) => {
            evento.preventDefault();
            cerrarModal();
        });
        const guardar = crearEl("button", {
            clase: "boton boton--primario",
            texto: "Guardar cambios",
            attrs: { type: "submit" }
        });
        accionesEl.appendChild(cancelar);
        accionesEl.appendChild(guardar);

        form.appendChild(campoNombre);
        form.appendChild(campoIcono);
        form.appendChild(accionesEl);

        form.addEventListener("submit", (evento) => {
            evento.preventDefault();
            const nombre = inputNombre.value.trim();

            if (nombre === "") {
                errorEdicion.textContent = "Escribe un nombre para el hábito.";
                inputNombre.classList.add("campo__input--error");
                return;
            }
            if (Habitos.existeNombre(nombre, habito.id)) {
                errorEdicion.textContent = "Ya existe un hábito con ese nombre.";
                inputNombre.classList.add("campo__input--error");
                return;
            }

            cerrarModal();
            alGuardar(nombre, iconoElegido);
        });

        contenido.appendChild(titulo);
        contenido.appendChild(form);

        abrirModal(contenido);
    };

    return {
        inicializar,
        renderizar,
        mostrarToast,
        mostrarErrorNombre,
        limpiarErrorNombre,
        leerFormulario,
        limpiarFormulario,
        confirmarEliminar,
        editarHabito
    };
})();
