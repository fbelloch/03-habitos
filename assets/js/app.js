/* ==========================================================================
   app.js — Arranque de la aplicación.
   Conecta la lógica de dominio (Habitos) con la presentación (UI):
   inicializa el estado, cablea los eventos y orquesta las acciones.
   ========================================================================== */

(() => {
    "use strict";

    /* ----------------------------------------------------------------------
       Acciones (orquestan dominio + UI)
       ---------------------------------------------------------------------- */

    /**
     * Maneja el envío del formulario de creación.
     * @param {SubmitEvent} evento
     */
    const alCrearHabito = (evento) => {
        evento.preventDefault();

        const { nombre, icono } = UI.leerFormulario();
        const nombreLimpio = nombre.trim();

        if (nombreLimpio === "") {
            UI.mostrarErrorNombre("Escribe un nombre para el hábito.");
            return;
        }
        if (Habitos.existeNombre(nombreLimpio)) {
            UI.mostrarErrorNombre("Ya existe un hábito con ese nombre.");
            return;
        }

        Habitos.crear(nombreLimpio, icono);
        UI.limpiarFormulario();
        UI.renderizar();
        UI.mostrarToast("Hábito creado. ¡A por la primera racha!", "exito");
    };

    /**
     * Alterna el marcado de hoy de un hábito.
     * @param {string} id
     */
    const alAlternar = (id) => {
        const resultado = Habitos.alternarHoy(id);
        UI.renderizar();

        if (resultado === true) {
            const { total, completados } = Habitos.resumenDelDia();
            if (total > 0 && completados === total) {
                UI.mostrarToast("¡Día completado! Has marcado todos tus hábitos. 🎉", "exito");
            } else {
                UI.mostrarToast("¡Bien hecho! Hábito marcado.", "exito");
            }
        } else if (resultado === false) {
            UI.mostrarToast("Hábito desmarcado.", "info");
        }
    };

    /**
     * Abre el modal de edición y aplica los cambios.
     * @param {string} id
     */
    const alEditar = (id) => {
        const habito = Habitos.obtener(id);
        if (!habito) {
            return;
        }
        UI.editarHabito(habito, (nombre, icono) => {
            Habitos.editar(id, nombre, icono);
            UI.renderizar();
            UI.mostrarToast("Hábito actualizado.", "exito");
        });
    };

    /**
     * Abre el modal de confirmación y elimina si se confirma.
     * @param {string} id
     */
    const alEliminar = (id) => {
        const habito = Habitos.obtener(id);
        if (!habito) {
            return;
        }
        UI.confirmarEliminar(habito, () => {
            Habitos.eliminar(id);
            UI.renderizar();
            UI.mostrarToast("Hábito eliminado.", "info");
        });
    };

    /* ----------------------------------------------------------------------
       Cableado de eventos globales
       ---------------------------------------------------------------------- */

    const cablearEventos = () => {
        const formCrear = document.getElementById("form-crear");
        formCrear.addEventListener("submit", alCrearHabito);

        // Limpiar el error en cuanto el usuario escribe.
        const inputNombre = document.getElementById("input-nombre");
        inputNombre.addEventListener("input", () => {
            UI.limpiarErrorNombre();
        });

        // Si el usuario vuelve a la pestaña otro día, comprobamos el reinicio.
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) {
                const cambio = Habitos.procesarCambioDeDia();
                if (cambio) {
                    UI.renderizar();
                }
            }
        });
    };

    /* ----------------------------------------------------------------------
       Inicio
       ---------------------------------------------------------------------- */

    const iniciar = () => {
        const persistencia = Almacenamiento.disponible();

        Habitos.cargarEstado();

        UI.inicializar({
            onAlternar: alAlternar,
            onEditar: alEditar,
            onEliminar: alEliminar
        });

        cablearEventos();
        UI.renderizar();

        if (!persistencia) {
            UI.mostrarToast(
                "Tu navegador no permite guardar datos. Los cambios no se conservarán.",
                "error"
            );
        }
    };

    // Arrancamos cuando el DOM esté listo.
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciar);
    } else {
        iniciar();
    }
})();
