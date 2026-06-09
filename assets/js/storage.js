/* ==========================================================================
   storage.js — Capa de persistencia en localStorage.
   Expone el namespace global `Almacenamiento` con cargar() y guardar().
   ========================================================================== */

const Almacenamiento = (() => {
    "use strict";

    const CLAVE = "habitos_app_v1";

    /**
     * Estado inicial vacío, usado cuando no hay datos guardados.
     */
    const estadoInicial = () => ({
        habitos: [],
        ultimoDia: null
    });

    /**
     * Indica si localStorage está disponible en este navegador/contexto.
     * @returns {boolean}
     */
    const disponible = () => {
        try {
            const prueba = "__prueba_habitos__";
            window.localStorage.setItem(prueba, "1");
            window.localStorage.removeItem(prueba);
            return true;
        } catch (error) {
            return false;
        }
    };

    /**
     * Carga el estado desde localStorage. Si no existe o está corrupto,
     * devuelve un estado inicial vacío.
     * @returns {{habitos: Array, ultimoDia: (string|null)}}
     */
    const cargar = () => {
        if (!disponible()) {
            return estadoInicial();
        }

        try {
            const crudo = window.localStorage.getItem(CLAVE);
            if (!crudo) {
                return estadoInicial();
            }

            const datos = JSON.parse(crudo);

            // Validación mínima del esquema.
            if (!datos || !Array.isArray(datos.habitos)) {
                return estadoInicial();
            }

            return {
                habitos: datos.habitos,
                ultimoDia: typeof datos.ultimoDia === "string" ? datos.ultimoDia : null
            };
        } catch (error) {
            // Datos corruptos: empezamos de cero sin romper la app.
            return estadoInicial();
        }
    };

    /**
     * Guarda el estado en localStorage.
     * @param {{habitos: Array, ultimoDia: (string|null)}} estado
     * @returns {boolean} true si se guardó correctamente.
     */
    const guardar = (estado) => {
        if (!disponible()) {
            return false;
        }

        try {
            window.localStorage.setItem(CLAVE, JSON.stringify(estado));
            return true;
        } catch (error) {
            return false;
        }
    };

    return {
        cargar,
        guardar,
        disponible,
        estadoInicial
    };
})();
