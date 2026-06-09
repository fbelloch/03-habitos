/* ==========================================================================
   habits.js — Lógica de dominio de los hábitos.
   Gestiona el estado en memoria, el CRUD, el cálculo de rachas y el
   reinicio automático de día. Expone el namespace global `Habitos`.

   No toca el DOM: solo datos. La capa de UI (ui.js) y el arranque (app.js)
   consumen estas funciones.
   ========================================================================== */

const Habitos = (() => {
    "use strict";

    // Estado en memoria. Se inicializa en cargarEstado().
    let estado = Almacenamiento.estadoInicial();

    /* ----------------------------------------------------------------------
       Utilidades de fecha (todas en hora local, formato YYYY-MM-DD)
       ---------------------------------------------------------------------- */

    /**
     * Devuelve una fecha en formato YYYY-MM-DD (hora local).
     * @param {Date} fecha
     * @returns {string}
     */
    const aClave = (fecha) => {
        const anio = fecha.getFullYear();
        const mes = String(fecha.getMonth() + 1).padStart(2, "0");
        const dia = String(fecha.getDate()).padStart(2, "0");
        return `${anio}-${mes}-${dia}`;
    };

    /**
     * Clave de fecha de hoy.
     * @returns {string}
     */
    const hoy = () => aClave(new Date());

    /**
     * Convierte una clave YYYY-MM-DD en un objeto Date (a medianoche local).
     * @param {string} clave
     * @returns {Date}
     */
    const desdeClave = (clave) => {
        const [anio, mes, dia] = clave.split("-").map(Number);
        return new Date(anio, mes - 1, dia);
    };

    /**
     * Devuelve la clave del día anterior a la fecha dada.
     * @param {string} clave
     * @returns {string}
     */
    const diaAnterior = (clave) => {
        const fecha = desdeClave(clave);
        fecha.setDate(fecha.getDate() - 1);
        return aClave(fecha);
    };

    /* ----------------------------------------------------------------------
       Cálculo de rachas
       ---------------------------------------------------------------------- */

    /**
     * Calcula la racha actual: número de días consecutivos completados
     * terminando en hoy. Si hoy aún no está completado, no rompe la racha:
     * cuenta desde ayer hacia atrás.
     * @param {string[]} historial
     * @param {string} diaHoy
     * @returns {number}
     */
    const calcularRachaActual = (historial, diaHoy) => {
        const completados = new Set(historial);
        let racha = 0;

        // Si hoy está hecho, empezamos a contar desde hoy; si no, desde ayer.
        let cursor = completados.has(diaHoy) ? diaHoy : diaAnterior(diaHoy);

        while (completados.has(cursor)) {
            racha += 1;
            cursor = diaAnterior(cursor);
        }

        return racha;
    };

    /**
     * Calcula la mejor racha histórica recorriendo todo el historial.
     * @param {string[]} historial
     * @returns {number}
     */
    const calcularMejorRacha = (historial) => {
        if (historial.length === 0) {
            return 0;
        }

        const completados = new Set(historial);
        let mejor = 0;

        completados.forEach((clave) => {
            // Solo iniciamos el conteo en el primer día de una racha
            // (aquel cuyo día anterior no está completado), para no repetir.
            if (!completados.has(diaAnterior(clave))) {
                let longitud = 0;
                let cursor = clave;
                while (completados.has(cursor)) {
                    longitud += 1;
                    cursor = siguienteDia(cursor);
                }
                if (longitud > mejor) {
                    mejor = longitud;
                }
            }
        });

        return mejor;
    };

    /**
     * Devuelve la clave del día siguiente. Auxiliar para calcularMejorRacha.
     * @param {string} clave
     * @returns {string}
     */
    const siguienteDia = (clave) => {
        const fecha = desdeClave(clave);
        fecha.setDate(fecha.getDate() + 1);
        return aClave(fecha);
    };

    /**
     * Recalcula y actualiza rachaActual y mejorRacha de un hábito.
     * @param {object} habito
     */
    const recalcularRachas = (habito) => {
        habito.rachaActual = calcularRachaActual(habito.historial, hoy());
        const mejorHistorica = calcularMejorRacha(habito.historial);
        habito.mejorRacha = Math.max(mejorHistorica, habito.rachaActual);
    };

    /* ----------------------------------------------------------------------
       Reinicio automático de día
       ---------------------------------------------------------------------- */

    /**
     * Comprueba si cambió el día respecto al último guardado. Si cambió,
     * recalcula las rachas de todos los hábitos (las del día no completado
     * se rompen al pasar el tiempo) y actualiza ultimoDia.
     * El "marcado de hoy" se deriva del historial, por lo que el desmarcado
     * visual es automático sin tocar datos.
     * @returns {boolean} true si hubo cambio de día.
     */
    const procesarCambioDeDia = () => {
        const diaHoy = hoy();

        if (estado.ultimoDia === diaHoy) {
            return false;
        }

        // Cambió el día (o es la primera ejecución): recalculamos rachas.
        estado.habitos.forEach(recalcularRachas);
        estado.ultimoDia = diaHoy;
        Almacenamiento.guardar(estado);
        return true;
    };

    /* ----------------------------------------------------------------------
       Inicialización
       ---------------------------------------------------------------------- */

    /**
     * Carga el estado desde almacenamiento y procesa el cambio de día.
     */
    const cargarEstado = () => {
        estado = Almacenamiento.cargar();

        if (!estado.ultimoDia) {
            estado.ultimoDia = hoy();
        }

        // Aseguramos que las rachas estén al día tras la carga.
        estado.habitos.forEach(recalcularRachas);
        procesarCambioDeDia();
        Almacenamiento.guardar(estado);
    };

    /* ----------------------------------------------------------------------
       Consultas
       ---------------------------------------------------------------------- */

    /**
     * Devuelve la lista de hábitos (referencia interna; tratar como solo lectura).
     * @returns {object[]}
     */
    const listar = () => estado.habitos;

    /**
     * Busca un hábito por su id.
     * @param {string} id
     * @returns {object|undefined}
     */
    const obtener = (id) => estado.habitos.find((h) => h.id === id);

    /**
     * Indica si un hábito está completado hoy.
     * @param {object} habito
     * @returns {boolean}
     */
    const estaHechoHoy = (habito) => habito.historial.includes(hoy());

    /**
     * Comprueba si ya existe un hábito con ese nombre (ignorando un id dado,
     * útil al editar). Comparación sin distinguir mayúsculas ni espacios.
     * @param {string} nombre
     * @param {string} [idExcluir]
     * @returns {boolean}
     */
    const existeNombre = (nombre, idExcluir) => {
        const normalizado = nombre.trim().toLowerCase();
        return estado.habitos.some(
            (h) => h.id !== idExcluir && h.nombre.trim().toLowerCase() === normalizado
        );
    };

    /**
     * Estadísticas globales del día de hoy.
     * @returns {{total: number, completados: number}}
     */
    const resumenDelDia = () => {
        const total = estado.habitos.length;
        const completados = estado.habitos.filter(estaHechoHoy).length;
        return { total, completados };
    };

    /**
     * Porcentaje de cumplimiento de los últimos 7 días para un hábito.
     * @param {object} habito
     * @returns {number} 0–100
     */
    const porcentajeSemana = (habito) => {
        const completados = new Set(habito.historial);
        let cuenta = 0;
        let cursor = hoy();
        for (let i = 0; i < 7; i += 1) {
            if (completados.has(cursor)) {
                cuenta += 1;
            }
            cursor = diaAnterior(cursor);
        }
        return Math.round((cuenta / 7) * 100);
    };

    /* ----------------------------------------------------------------------
       Mutaciones (CRUD + marcado)
       ---------------------------------------------------------------------- */

    /**
     * Genera un id único.
     * @returns {string}
     */
    const nuevoId = () => {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }
        // Respaldo simple si randomUUID no está disponible.
        return `h_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    };

    /**
     * Crea un nuevo hábito y lo persiste.
     * @param {string} nombre
     * @param {string} icono
     * @returns {object} el hábito creado.
     */
    const crear = (nombre, icono) => {
        const habito = {
            id: nuevoId(),
            nombre: nombre.trim(),
            icono: icono || "✅",
            creado: hoy(),
            historial: [],
            rachaActual: 0,
            mejorRacha: 0
        };
        estado.habitos.push(habito);
        Almacenamiento.guardar(estado);
        return habito;
    };

    /**
     * Edita el nombre y el icono de un hábito existente.
     * @param {string} id
     * @param {string} nombre
     * @param {string} icono
     * @returns {boolean} true si se editó.
     */
    const editar = (id, nombre, icono) => {
        const habito = obtener(id);
        if (!habito) {
            return false;
        }
        habito.nombre = nombre.trim();
        habito.icono = icono || habito.icono;
        Almacenamiento.guardar(estado);
        return true;
    };

    /**
     * Elimina un hábito por id.
     * @param {string} id
     * @returns {boolean} true si se eliminó.
     */
    const eliminar = (id) => {
        const indice = estado.habitos.findIndex((h) => h.id === id);
        if (indice === -1) {
            return false;
        }
        estado.habitos.splice(indice, 1);
        Almacenamiento.guardar(estado);
        return true;
    };

    /**
     * Alterna el marcado de hoy para un hábito y recalcula sus rachas.
     * @param {string} id
     * @returns {boolean|null} nuevo estado de marcado (true=hecho) o null si no existe.
     */
    const alternarHoy = (id) => {
        const habito = obtener(id);
        if (!habito) {
            return null;
        }

        const diaHoy = hoy();
        const indice = habito.historial.indexOf(diaHoy);

        if (indice === -1) {
            habito.historial.push(diaHoy);
        } else {
            habito.historial.splice(indice, 1);
        }

        recalcularRachas(habito);
        Almacenamiento.guardar(estado);
        return habito.historial.includes(diaHoy);
    };

    return {
        // init
        cargarEstado,
        procesarCambioDeDia,
        // consultas
        listar,
        obtener,
        estaHechoHoy,
        existeNombre,
        resumenDelDia,
        porcentajeSemana,
        // mutaciones
        crear,
        editar,
        eliminar,
        alternarHoy,
        // utilidades de fecha (reutilizadas por la UI)
        hoy,
        aClave,
        desdeClave
    };
})();
