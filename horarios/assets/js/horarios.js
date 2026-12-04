$(document).ready(function () {
    const apiDatosURL = 'api/obtener_datos.php';
    const apiHorariosURL = 'api/horarios_handler.php';
    let isMouseDown = false;
    let modoPintado = 'marcar';
    let fechasSemana = [];
    let modoPintadoHoras = 'normal';

    let sucursalesMap = {};
    // Cargar Sucursales al inicio
    $.getJSON(`${apiDatosURL}?accion=sucursales`, function (data) {
        $('#sucursalSelector').append('<option value="">Seleccione una sucursal...</option>');
        $.each(data, function(key, sucursal) {
            sucursalesMap[sucursal.NRO_SUCURSAL] = sucursal.DESC_SUCURSAL;
            $('#sucursalSelector').append(`<option value="${sucursal.NRO_SUCURSAL}">${sucursal.DESC_SUCURSAL}</option>`);
        });
    });

    $('#tipoHoraSelector input').on('change', function () {
        modoPintadoHoras = $(this).val();
    });

    // ==========================================
    // NUEVA LÓGICA DE CARGA SEPARADA POR PASOS
    // ==========================================
    $('#cargarHorariosBtn').on('click', function () {
        console.log("--- INICIANDO CARGA ---");
        const sucursalId = $('#sucursalSelector').val();
        const semana = $('#semanaSelector').attr('data-week-val') || $('#semanaSelector').val();

        if (!sucursalId || !semana) {
            return alert('Por favor, seleccione una sucursal y una semana.');
        }

        $('#loader').show();
        $('#tablaHorariosContainer').empty();
        $('#accionesContainer').hide();
        $('#observacionesContainer, #guardarHorariosBtn, #agregarRefuerzoBtn').hide();
        $('#observacionesSemana').val('');
        $('#totalSemanalLocal').text('0');

        // PASO 1: Cargar SOLO los vendedores efectivos (base) y dibujar la tabla
        console.log("Paso 1: Buscando vendedores efectivos...");
        $.getJSON(`${apiDatosURL}?accion=vendedores&sucursal=${sucursalId}`)
            .done(function (vendedoresPermanentes) {
                console.log("Paso 1 OK. Vendedores efectivos encontrados:", vendedoresPermanentes.length);

                // Generamos la tabla con los efectivos
                generarTablaHorarios(vendedoresPermanentes, semana);

                // PASO 2: Ejecutar la función separada para buscar datos guardados y refuerzos
                verificarYCargarRefuerzos(sucursalId, semana);
            })
            .fail(function () {
                $('#tablaHorariosContainer').html('<p class="alert alert-danger">Error al cargar los vendedores de la sucursal.</p>');
                $('#loader').hide();
            });
    });

    // --- MOSTRAR MODAL FEEDBACK (SOLO LECTURA) ---
    $('#tablaHorariosContainer').on('click', '.icono-feedback', function () {
        // 1. Extraer datos del icono
        const mensaje = $(this).attr('title');
        const nombre = $(this).closest('tr').find('.text-truncate > div').text();

        // 2. Usar el modal genérico para mostrar el mensaje
        // (Verificamos que no sea el tooltip por defecto)
        if (mensaje && !mensaje.toLowerCase().includes('sin feedback')) {
            // Ponemos el nombre en el título del modal para contexto
            const titulo = `Feedback de Local para ${nombre}`;
            const msgFormateado = mensaje.replace('Feedback del Local: ', '');

            // Usamos una función para mostrar el modal de Bootstrap que ya tienes
            mostrarModalConTitulo(titulo, msgFormateado, 'info');
        }
    });

    // --- FUNCIÓN PARA MOSTRAR MENSAJES LINDOS (CON TÍTULO) ---
    function mostrarModalConTitulo(titulo, mensaje, tipo = 'info') {
        const header = $('#modalMensajeHeader');
        const modalTitulo = $('#modalMensajeTitulo');
        const icono = $('#modalMensajeIcono');
        const texto = $('#modalMensajeTexto');

        header.removeClass('bg-success bg-danger bg-warning bg-info');
        icono.html('');

        let colorClase = 'bg-info';
        let iconoClase = 'bi bi-info-circle-fill text-info';

        if (tipo === 'success') {
            colorClase = 'bg-success';
            iconoClase = 'bi bi-check-circle-fill text-success';
        } else if (tipo === 'error') {
            colorClase = 'bg-danger';
            iconoClase = 'bi bi-x-circle-fill text-danger';
        } else if (tipo === 'warning') {
            colorClase = 'bg-warning text-dark';
            iconoClase = 'bi bi-exclamation-triangle-fill text-warning';
        }

        header.addClass(colorClase);
        modalTitulo.text(titulo);
        icono.html(`<i class="${iconoClase}"></i>`);
        texto.html(mensaje); // Usamos .html() por si el mensaje tiene formato

        new bootstrap.Modal(document.getElementById('modalMensaje')).show();
    }

    /**
     * FUNCIÓN NUEVA: 
     * 1. Descarga los horarios/francos guardados.
     * 2. Compara los IDs guardados contra los que ya están en la tabla.
     * 3. Si faltan IDs (son refuerzos), busca sus nombres y agrega las filas.
     * 4. Finalmente pinta las X y E.
     */
    function verificarYCargarRefuerzos(sucursalId, semana) {
        const [year, weekNum] = semana.split('-W');
        const primerDia = getPrimerDiaDeSemana(year, weekNum);
        let ultimoDia = new Date(primerDia);
        ultimoDia.setDate(primerDia.getDate() + 6);
        const fechaInicio = primerDia.toISOString().split('T')[0];
        const fechaFin = ultimoDia.toISOString().split('T')[0];

        console.log("Paso 2: Buscando datos guardados y refuerzos...");

        $.getJSON(`${apiHorariosURL}?sucursal=${sucursalId}&fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`)
            .done(function (datosGuardados) {
                console.log("Datos guardados recibidos:", datosGuardados);

                // 1. Obtener IDs que tienen actividad (horarios o francos) en la BD
                // Convertimos todo a String para evitar errores de tipo (741 vs "741")
                const idsConActividad = (datosGuardados.vendedoresConActividad || []).map(id => String(id));

                // 2. Obtener IDs que YA están dibujados en la tabla (Filtrado por el contenedor correcto)
                const idsEnTabla = [];
                $('#tablaHorariosContainer tbody tr').each(function () {
                    idsEnTabla.push(String($(this).data('vendedor-id')));
                });

                // 3. Filtrar: ¿Quiénes tienen actividad pero NO están en la tabla? -> Refuerzos Guardados
                const idsRefuerzosFaltantes = idsConActividad.filter(id => !idsEnTabla.includes(id) && id !== '0' && id !== 'null');

                console.log("IDs en tabla:", idsEnTabla);
                console.log("IDs con actividad en BD:", idsConActividad);
                console.log("DETECTADOS REFUERZOS FALTANTES:", idsRefuerzosFaltantes);

                if (idsRefuerzosFaltantes.length > 0) {
                    // Si hay refuerzos guardados que no aparecen, consultamos sus nombres
                    console.log("Recuperando datos de los refuerzos faltantes...");
                    $.ajax({
                        url: `${apiDatosURL}?accion=vendedoresPorLista`,
                        type: 'POST',
                        data: { listaVendedores: JSON.stringify(idsRefuerzosFaltantes) },
                        dataType: 'json',
                        success: function (infoRefuerzos) {
                            // Agregamos las filas a la tabla existente
                            agregarFilasRefuerzos(infoRefuerzos);

                            // AHORA SI: Pintamos los datos en la grilla completa
                            cargarDatosEnGrilla(datosGuardados);
                            finalizarCarga();
                        },
                        error: function (e) {
                            console.error("Error al recuperar nombres de refuerzos", e);
                            // Aun si falla el nombre, intentamos cargar la grilla
                            cargarDatosEnGrilla(datosGuardados);
                            finalizarCarga();
                        }
                    });
                } else {
                    // Si no faltaba nadie, simplemente pintamos
                    console.log("No faltan refuerzos. Pintando grilla directa.");
                    cargarDatosEnGrilla(datosGuardados);
                    finalizarCarga();
                }
            })
            .fail(function () {
                console.error("Error al cargar los datos guardados (horarios).");
                alert("Error al cargar los horarios guardados. Verifique la conexión.");
                $('#loader').hide();
            });
    }

    function agregarFilasRefuerzos(listaVendedores) {
        if (!listaVendedores || listaVendedores.length === 0) return;

        let filasHTML = '';
        listaVendedores.forEach(function (vendedor) {
            const vendedorId = vendedor.COD_VENDED;
            if ($('tr[data-vendedor-id="' + vendedorId + '"]').length === 0) {
                filasHTML += '<tr data-vendedor-id="' + vendedorId + '">';

                // Columna Nombre
                filasHTML += '<td class="fw-bold text-start ps-2">';
                filasHTML += '<div class="d-flex justify-content-between align-items-center">';
                filasHTML += '<div class="text-truncate" style="max-width: 180px;" title="' + vendedor.NOMBRE_VEN + '">';
                filasHTML += '<div>' + vendedor.NOMBRE_VEN + '</div>';
                filasHTML += '<small class="d-block text-muted fw-normal"><span class="badge bg-warning text-dark">Refuerzo</span></small>';
                filasHTML += '</div>';
                filasHTML += '<span class="icono-feedback ms-auto" data-vendedor-id="' + vendedorId + '" title="Sin Feedback" style="cursor:pointer; opacity: 0.2;">';
                filasHTML += '<i class="bi bi-chat-left-dots-fill text-secondary fs-5"></i>';
                filasHTML += '</span>';
                filasHTML += '</div>';
                filasHTML += '</td>';

                // Columna Totales (idéntica al personal titular: H, P, A, D y Saldo)
                filasHTML += '<td class="total-horas-empleado align-middle p-1">';
                filasHTML += '<div class="d-flex flex-column align-items-center" style="font-size: 0.85rem; line-height: 1.1;">';
                filasHTML += '<span class="text-success fw-bold" title="Horas Normales (H: Base + Caja)">H: <span class="total-n">0</span></span>';
                filasHTML += '<span class="text-pink fw-bold" title="Horas de Permiso (P)" style="color: #d63384;">P: <span class="total-p">0</span></span>';
                filasHTML += '<span class="text-primary fw-bold" title="Horas Adicionales (A)">A: <span class="total-e">0</span></span>';
                filasHTML += '<span class="text-warning fw-bold" title="Horas Devuelve (D)">D: <span class="total-d">0</span></span>';
                filasHTML += '<span class="badge bg-light text-secondary border mt-3 total-saldo-container" title="Banco de Horas (Deuda)" style="font-size:0.9em;">';
                filasHTML += 'Saldo: <span class="total-saldo">0</span>';
                filasHTML += '</span>';
                filasHTML += '</div>';
                filasHTML += '</td>';

                // Columnas de Días (CON TURNO POR DÍA)
                const maxHoraRef = getMaxHoraSemana(fechasSemana);
                fechasSemana.forEach(function (fechaISO) {
                    // 1. Horas - 7 a maxHora (24 [00] normal, 28 [04] semana 23/12)
                    for (let h = 7; h <= maxHoraRef; h++) {
                        filasHTML += '<td class="hora-celda" data-fecha="' + fechaISO + '" data-hora="' + h + '"></td>';
                    }

                    // 2. Franco
                    filasHTML += '<td class="dia-franco text-center p-0"><input type="checkbox" class="form-check-input franco-checkbox mt-1" value="' + fechaISO + '" style="transform:scale(0.8)"></td>';

                    // 3. TURNO POR DÍA
                    filasHTML += '<td class="turno-dia text-center align-middle p-0">';
                    filasHTML += '<span class="turno-dia-badge badge bg-light text-dark border" data-fecha="' + fechaISO + '" data-turno-manual="" style="cursor:pointer;" title="Doble clic para editar turno manual">-</span>';
                    filasHTML += '</td>';

                    // 4. NUEVO: SOLICITUD QUICKPASS (S)
                    filasHTML += `<td class="text-center align-middle p-0">`;
                    filasHTML += `<a class="btn-solicitud" data-vendedor="${vendedorId}" data-fecha="${fechaISO}">S</a>`;
                    filasHTML += '</td>';

                    // 5. Nota (FIN DE DÍA CON SEPARADOR)
                    filasHTML += '<td class="text-center p-0 celda-dia-fin"><button class="btn-nota border-0 bg-transparent text-secondary p-0" data-vendedor="' + vendedorId + '" data-fecha="' + fechaISO + '"><i class="bi bi-chat-square"></i></button></td>';
                });
                filasHTML += '</tr>';
            }
        });

        $('#tablaHorariosContainer tbody').append(filasHTML);
    }

    function finalizarCarga() {
        // Mostramos el contenedor de acciones (donde están Guardar y Excel)
        $('#accionesContainer').show();

        // Aseguramos que los botones específicos también se vean
        $('#guardarHorariosBtn').show();
        $('#exportarQuickPassBtn').show();

        // Mostramos el resto de elementos
        $('#agregarRefuerzoBtn').show();
        $('#observacionesContainer').show();
        $('#leyendaContainer').show();

        // Ocultamos el spinner de carga
        $('#loader').hide();
        console.log("--- CARGA FINALIZADA ---");
    }

    // --- LÓGICA DE DESCARGA EXCEL (MODAL) ---

    // 1. Al tocar el botón negro "Excel QP" -> Abrimos el modal
    $('#exportarQuickPassBtn').off('click').on('click', function () {
        const semana = $('#semanaSelector').attr('data-week-val') || $('#semanaSelector').val();

        if (!semana) {
            mostrarModal("Por favor, seleccione una semana para exportar.", "warning");
            return;
        }

        // Abrimos el modal lindo
        new bootstrap.Modal(document.getElementById('modalConfirmarExcel')).show();
    });

    // 2. Al confirmar dentro del modal -> Ejecutamos la descarga
    $('#btnConfirmarDescarga').off('click').on('click', function () {
        const semana = $('#semanaSelector').attr('data-week-val') || $('#semanaSelector').val();
        const [year, weekNum] = semana.split('-W');
        const primerDia = getPrimerDiaDeSemana(year, weekNum);

        let ultimoDia = new Date(primerDia);
        ultimoDia.setDate(primerDia.getDate() + 6);

        const fechaInicio = primerDia.toISOString().split('T')[0];
        const fechaFin = ultimoDia.toISOString().split('T')[0];

        // Cerramos el modal
        bootstrap.Modal.getInstance(document.getElementById('modalConfirmarExcel')).hide();

        // Redirigimos
        window.location.href = `api/exportar_quickpass.php?fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`;
    });

    function esSemanaExtensionNavidad(fechas) {
        if (!fechas || !fechas.length) return false;
        return fechas.some(function (f) {
            return f && f.endsWith('-12-23') && parseInt(f.substring(0, 4), 10) >= 2026;
        });
    }

    function getMaxHoraSemana(fechas) {
        return esSemanaExtensionNavidad(fechas) ? 28 : 24;
    }

    function formatLabelHora(h) {
        return (h >= 24) ? String(h - 24).padStart(2, '0') : h;
    }

    function generarTablaHorarios(vendedores, semana) {
        fechasSemana = [];
        const container = $('#tablaHorariosContainer');

        // Creamos un contenedor (el scroll vertical se maneja por la página, el horizontal por el contenedor si es necesario)
        let tablaHTML = '<div class="table-container" style="position: relative; overflow-x: auto;">';
        tablaHTML += '<table class="table table-bordered table-sm table-horarios">';

        // --- HEADER CON STICKY ---
        let headerHTML = '<thead>';

        // PRIMERA FILA STICKY (Días de la semana)
        headerHTML += '<tr class="align-middle sticky-top-0">';
        headerHTML += '<th class="sticky-left-0 bg-white" style="z-index: 20;">Vendedor</th>';
        headerHTML += '<th class="sticky-left-1 bg-white" style="z-index: 20;">Total Hs</th>';

        const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const [year, weekNum] = semana.split('-W');
        const primerDia = getPrimerDiaDeSemana(year, weekNum);

        for (let i = 0; i < 7; i++) {
            let fechaActual = new Date(primerDia);
            fechaActual.setDate(primerDia.getDate() + i);
            fechasSemana.push(fechaActual.toISOString().split('T')[0]);
        }

        const maxHora = getMaxHoraSemana(fechasSemana);
        const numHoras = maxHora - 7 + 1;
        const colspanDia = numHoras + 4; // horas + F + T + S + N

        for (let i = 0; i < 7; i++) {
            let fechaActual = new Date(primerDia);
            fechaActual.setDate(primerDia.getDate() + i);
            const dia = String(fechaActual.getDate()).padStart(2, '0');
            const mes = String(fechaActual.getMonth() + 1).padStart(2, '0');

            // --- CAMBIO: Añadir clase 'dia-header' para el borde derecho ---
            headerHTML += `<th colspan="${colspanDia}" class="sticky-top-0 bg-light dia-header border-start border-end">` + diasSemana[i] + ' ' + dia + '/' + mes + '</th>';
        }
        headerHTML += '</tr>';

        // SEGUNDA FILA STICKY (Horas)
        headerHTML += '<tr class="align-middle sticky-top-1">';
        headerHTML += '<th class="sticky-left-0 bg-white" style="z-index: 19;"></th>';
        headerHTML += '<th class="sticky-left-1 bg-white" style="z-index: 19;"></th>';

        for (let d = 0; d < 7; d++) {
            for (let h = 7; h <= maxHora; h++) {
                const label = formatLabelHora(h);
                headerHTML += `<th class="sticky-top-1">` + label + '</th>';
            }

            headerHTML += `<th class="sticky-top-1" style="width:30px; background-color:#e9ecef;" title="Franco">F</th>`;
            headerHTML += `<th class="sticky-top-1" style="width:40px; background-color:#f8f9fa;" title="Turno asignado">T</th>`;
            headerHTML += `<th class="sticky-top-1" style="width:30px; background-color:#e0f7fa;" title="Solicitud QuickPass">S</th>`;
            headerHTML += `<th class="sticky-top-1 header-dia-fin" style="width:30px; background-color:#e9ecef;" title="Observación Diaria"><i class="bi bi-chat-square-text"></i></th>`;
        }
        headerHTML += '</tr></thead>';

        // --- BODY ---
        let bodyHTML = '<tbody>';
        vendedores.forEach(function (vendedor) {
            const vendedorId = vendedor.COD_VENDED;

            bodyHTML += '<tr data-vendedor-id="' + vendedorId + '" data-nombre="' + vendedor.NOMBRE_VEN + '" data-saldo-inicial="0">';

            // Columna Nombre
            bodyHTML += '<td class="fw-bold text-start ps-2">';
            bodyHTML += '<div class="d-flex justify-content-between align-items-center">';
            bodyHTML += '<div class="text-truncate" style="max-width: 180px;" title="' + vendedor.NOMBRE_VEN + '">';
            bodyHTML += '<div>' + vendedor.NOMBRE_VEN + '</div>';
            bodyHTML += '</div>';
            bodyHTML += '<span class="icono-feedback ms-auto" data-vendedor-id="' + vendedorId + '" title="Sin Feedback" style="cursor:pointer; opacity: 0.2;">';
            bodyHTML += '<i class="bi bi-chat-left-dots-fill text-secondary fs-5"></i>';
            bodyHTML += '</span>';
            bodyHTML += '</div>';
            bodyHTML += '</td>';

            // Columna Totales
            bodyHTML += '<td class="total-horas-empleado align-middle p-1">';
            bodyHTML += '<div class="d-flex flex-column align-items-center" style="font-size: 0.85rem; line-height: 1.1;">';
            bodyHTML += '<span class="text-success fw-bold" title="Horas Normales (H: Base + Caja)">H: <span class="total-n">0</span></span>';
            bodyHTML += '<span class="text-pink fw-bold" title="Horas de Permiso (P)" style="color: #d63384;">P: <span class="total-p">0</span></span>';
            bodyHTML += '<span class="text-primary fw-bold" title="Horas Adicionales (A)">A: <span class="total-e">0</span></span>';
            bodyHTML += '<span class="text-warning fw-bold" title="Horas Devuelve (D)">D: <span class="total-d">0</span></span>';
            bodyHTML += '<span class="badge bg-light text-secondary border mt-3 total-saldo-container" title="Banco de Horas (Deuda)" style="font-size:0.9em;">';
            bodyHTML += 'Saldo: <span class="total-saldo">0</span>';
            bodyHTML += '</span>';
            bodyHTML += '</div>';
            bodyHTML += '</td>';

            // Columnas Días
            fechasSemana.forEach(function (fechaISO, diaIndex) { // Agregamos diaIndex aquí
                // 1. Celdas de Hora (7 a maxHora)
                for (let h = 7; h <= maxHora; h++) {
                    bodyHTML += `<td class="hora-celda" data-fecha="${fechaISO}" data-hora="${h}"></td>`;
                }

                // 2. Celda Franco
                bodyHTML += `<td class="dia-franco text-center align-middle p-0">`;
                bodyHTML += '<input type="checkbox" class="form-check-input franco-checkbox mt-1" value="' + fechaISO + '" style="transform: scale(0.8);">';
                bodyHTML += '</td>';

                // 3. Celda Turno del día
                bodyHTML += `<td class="turno-dia text-center align-middle p-0">`;
                bodyHTML += '<span class="turno-dia-badge badge bg-light text-dark border" data-fecha="' + fechaISO + '" data-turno-manual="" style="cursor:pointer;" title="Doble clic para editar turno manual">-</span>';
                bodyHTML += '</td>';

                // 3.5 Celda Solicitud QuickPass (S)
                bodyHTML += `<td class="text-center align-middle p-0">`;
                bodyHTML += `<a class="btn-solicitud" data-vendedor="${vendedorId}" data-fecha="${fechaISO}">S</a>`;
                bodyHTML += '</td>';

                // 4. Celda Nota (FIN DE DÍA CON SEPARADOR)
                bodyHTML += `<td class="text-center align-middle p-0 celda-dia-fin">`;
                bodyHTML += '<button class="btn-nota border-0 bg-transparent text-secondary p-0" data-vendedor="' + vendedorId + '" data-fecha="' + fechaISO + '" title="Agregar nota">';
                bodyHTML += '<i class="bi bi-chat-square"></i>';
                bodyHTML += '</button>';
                bodyHTML += '</td>';
            });
            bodyHTML += '</tr>';
        });
        bodyHTML += '</tbody>';

        // --- FOOTER CON STICKY ---
        let footerHTML = '<tfoot>';

        // Fila de Total Hs STICKY BOTTOM
        footerHTML += '<tr class="total-por-hora-row sticky-bottom">';
        footerHTML += '<td class="sticky-left-0 bg-white" style="z-index: 18;"><strong>Total Hs</strong></td>';
        footerHTML += '<td class="sticky-left-1 bg-white" style="z-index: 18;"></td>';

        for (let d = 0; d < 7; d++) {
            for (let h = 7; h <= maxHora; h++) {
                footerHTML += `<td class="total-hora-columna text-center fw-bold" data-hora="${h}" data-dia-index="${d}" style="font-size: 0.85rem; background-color: #e9ecef;">0</td>`;
            }
            footerHTML += `<td></td>`;
            footerHTML += `<td></td>`;
            footerHTML += `<td></td>`;
            footerHTML += `<td class="footer-dia-fin"></td>`;
        }
        footerHTML += '</tr>';

        // Fila Promociones (Bancarias)
        footerHTML += '<tr><td class="text-start ps-2"><strong>Promociones</strong></td><td></td>';
        fechasSemana.forEach(function (fechaISO, diaIndex) { 
            footerHTML += `<td colspan="${colspanDia}" class="promo-cell small text-start align-top p-1 footer-dia-fin" data-fecha="${fechaISO}" style="white-space: normal; min-height: 50px; background-color: #f8f9fa;">-</td>`;
        });
        footerHTML += '</tr>';

        // Fila Promociones Internas
        footerHTML += '<tr><td class="text-start ps-2"><strong>Promociones Internas</strong></td><td></td>';
        fechasSemana.forEach(function (fechaISO, diaIndex) { 
            footerHTML += `<td colspan="${colspanDia}" class="promo-internas-cell small text-start align-top p-1 footer-dia-fin" data-fecha="${fechaISO}" style="white-space: normal; min-height: 50px; background-color: #f8f9fa;">-</td>`;
        });
        footerHTML += '</tr>';

        // Fila Comentarios Base (desde ABM Plantillas Base - Par/Impar)
        footerHTML += '<tr><td class="text-start ps-2"><strong>Comentarios Base</strong></td><td></td>';
        fechasSemana.forEach(function (fechaISO, diaIndex) {
            footerHTML += `<td colspan="${colspanDia}" class="comentario-base-cell small text-start align-top p-1 footer-dia-fin" data-fecha="${fechaISO}" style="white-space: pre-wrap; min-height: 36px; background-color: #fffdf5;">-</td>`;
        });
        footerHTML += '</tr>';

        footerHTML += '</tfoot></table></div>';

        tablaHTML += headerHTML + bodyHTML + footerHTML;
        container.html(tablaHTML);

        let ultimoDia = new Date(primerDia);
        ultimoDia.setDate(primerDia.getDate() + 6);

        // Agregar esta línea para actualizar totales inmediatamente
        setTimeout(function () {
            actualizarSumatorias();
        }, 100);

        return { inicio: primerDia.toISOString().split('T')[0], fin: ultimoDia.toISOString().split('T')[0] };
    }

    function cargarDatosEnGrilla(data) {
        // OPTIMIZACIÓN DE RENDIMIENTO: Ocultamos el contenedor principal antes de aplicar
        // los miles de cambios en las celdas. Esto evita que el navegador recalcule el
        // diseño (reflow/repaint) en cada ciclo del bucle, haciendo la carga casi instantánea.
        const $contenedorGrilla = $('#tablaHorariosContainer');
        $contenedorGrilla.hide();

        if (data.es_plantilla_base) {
            mostrarModal("Se cargaron los horarios de la <b>Plantilla Base</b> (Semana " + (data.tipo_semana || 'Automática') + ").<br>Recuerde guardar para confirmar.", "info");
        }

        // Carga de Horarios (N, C, P, E, D)
        if (data.horarios) {
            data.horarios.forEach(function (h) {
                const celda = $('#tablaHorariosContainer tr[data-vendedor-id="' + h.COD_VENDED + '"] td[data-fecha="' + h.FECHA + '"][data-hora="' + h.HORA + '"]');
                celda.removeClass('marcado hora-extra hora-devuelve hora-permiso hora-caja hora-vacaciones hora-ausencia media-hora');

                let tipoRaw = h.TIPO_HORA.toLowerCase();
                let esMedia = tipoRaw.endsWith('_media');
                let tipo = esMedia ? tipoRaw.replace('_media', '') : tipoRaw;

                if (tipo === 'extra') {
                    celda.addClass('hora-extra').text('A');
                } else if (tipo === 'devuelve') {
                    celda.addClass('hora-devuelve').text('D');
                } else if (tipo === 'permiso') {
                    celda.addClass('hora-permiso').text('P');
                } else if (tipo === 'caja') {
                    celda.addClass('hora-caja').text('C');
                } else if (tipo === 'vacaciones') {
                    celda.addClass('hora-vacaciones').text('V');
                } else if (tipo === 'ausencia') {
                    celda.addClass('hora-ausencia').text('AU');
                } else {
                    celda.addClass('marcado').text('X');
                }

                if (esMedia) {
                    celda.addClass('media-hora');
                    celda.html('<small style="font-size:0.75rem; font-weight: 900;">½</small>');
                }
            });
        }

        // Carga de Horas de madrugada (00 a 04) - Si vienen del servidor como 0..4, las mapeamos a 24..28
        if (data.horarios) {
            data.horarios.forEach(function (h) {
                const hInt = parseInt(h.HORA, 10);
                if (hInt >= 0 && hInt <= 4) {
                    const horaGrid = hInt + 24;
                    const celda = $('#tablaHorariosContainer tr[data-vendedor-id="' + h.COD_VENDED + '"] td[data-fecha="' + h.FECHA + '"][data-hora="' + horaGrid + '"]');
                    if (celda.length) {
                        celda.removeClass('marcado hora-extra hora-devuelve hora-permiso hora-caja hora-vacaciones hora-ausencia media-hora');

                        let tipoRaw = h.TIPO_HORA.toLowerCase();
                        let esMedia = tipoRaw.endsWith('_media');
                        let tipo = esMedia ? tipoRaw.replace('_media', '') : tipoRaw;

                        if (tipo === 'extra') celda.addClass('hora-extra').text('A');
                        else if (tipo === 'devuelve') celda.addClass('hora-devuelve').text('D');
                        else if (tipo === 'permiso') celda.addClass('hora-permiso').text('P');
                        else if (tipo === 'caja') celda.addClass('hora-caja').text('C');
                        else if (tipo === 'vacaciones') celda.addClass('hora-vacaciones').text('V');
                        else if (tipo === 'ausencia') celda.addClass('hora-ausencia').text('AU');
                        else celda.addClass('marcado').text('X');

                        if (esMedia) {
                            celda.addClass('media-hora');
                            celda.html('<small style="font-size:0.75rem; font-weight: 900;">½</small>');
                        }
                    }
                }
            });
        }

        // Carga de Francos
        if (data.francos) {
            data.francos.forEach(franco => {
                // Validación: Si el vendedor ya tiene horas asignadas en otra sucursal en esta fecha, no cargar ni tildar franco
                if (data.bloqueosExternos && data.bloqueosExternos[franco.COD_VENDED] && data.bloqueosExternos[franco.COD_VENDED][franco.FECHA_FRANCO]) {
                    return;
                }

                const fila = $(`#tablaHorariosContainer tr[data-vendedor-id="${franco.COD_VENDED}"]`);
                // Cambiamos el selector a 'franco-checkbox'
                const checkbox = fila.find(`input.franco-checkbox[value="${franco.FECHA_FRANCO}"]`);

                // Si no está tildado, lo tildamos
                if (!checkbox.prop('checked')) {
                    checkbox.click();
                }
            });
        }

        // Guardar agendaBase y turnosManualesSemana en variables para el calculo de columna T
        window.agendaBaseSemanal = data.agendaBase || {};
        window.turnosManualesSemana = data.turnosManualesSemana || {};

        // Carga de Observaciones de Semana (Individual y General)
        if (data.observaciones) {
            $('#observacionesSemana').val(data.observaciones);
        } else {
            $('#observacionesSemana').val('');
        }
        if (data.observacionesGeneral) {
            $('#observacionesSemanaGeneral').val(data.observacionesGeneral);
        } else {
            $('#observacionesSemanaGeneral').val('');
        }

        // Carga de Promociones (Bancarias)
        if (data.promociones) {
            for (const [fecha, listaPromos] of Object.entries(data.promociones)) {
                const cell = $(`.promo-cell[data-fecha="${fecha}"]`);
                if (listaPromos && listaPromos.length > 0) {
                    const badgesHTML = listaPromos.map(textoPromo => `<span class="promo-badge" title="${textoPromo}">${textoPromo}</span>`).join('');
                    cell.html(`<div class="promo-container">${badgesHTML}</div>`);
                } else {
                    cell.html('<span class="text-muted small">-</span>');
                }
            }
        }

        // Carga de Promociones Internas
        if (data.promociones_internas) {
            for (const [fecha, listaInt] of Object.entries(data.promociones_internas)) {
                const cell = $(`.promo-internas-cell[data-fecha="${fecha}"]`);
                if (listaInt && listaInt.length > 0) {
                    const badgesHTML = listaInt.map(texto => `<span class="promo-badge bg-info text-dark border-info" title="${texto}">${texto}</span>`).join('');
                    cell.html(`<div class="promo-container">${badgesHTML}</div>`);
                } else {
                    cell.html('<span class="text-muted small">-</span>');
                }
            }
        }

        // Carga de Comentarios Base (desde ABM Plantillas Base Par/Impar)
        fechasSemana.forEach(function (fecha) {
            const cellCom = $(`.comentario-base-cell[data-fecha="${fecha}"]`);
            const textoCom = (data.comentariosBase && data.comentariosBase[fecha]) ? String(data.comentariosBase[fecha]).trim() : '';
            if (textoCom !== '') {
                const safeTxt = $('<div>').text(textoCom).html();
                cellCom.html(`<span class="text-dark" style="font-size: 0.78rem;">${safeTxt}</span>`);
            } else {
                cellCom.html('<span class="text-muted small">-</span>');
            }
        });

        // Carga de Bloqueos Externos
        if (data.bloqueosExternos) {
            for (const [vendedorId, fechas] of Object.entries(data.bloqueosExternos)) {
                for (const [fecha, horasOcupadas] of Object.entries(fechas)) {
                    const fila = $(`#tablaHorariosContainer tr[data-vendedor-id="${vendedorId}"]`);
                    for (const [hora, infoBloqueo] of Object.entries(horasOcupadas)) {
                        const sucursalIdBloqueo = infoBloqueo.sucursal;
                        const tipoBloqueo = infoBloqueo.tipo;
                        const nombreSucursal = sucursalesMap[sucursalIdBloqueo] || `Sucursal ${sucursalIdBloqueo}`;
                        const hBloqInt = parseInt(hora, 10);
                        const horaGridBloq = (hBloqInt >= 0 && hBloqInt <= 4) ? hBloqInt + 24 : hBloqInt;
                        const celdaHora = fila.find(`.hora-celda[data-fecha="${fecha}"][data-hora="${horaGridBloq}"]`);
                        
                        celdaHora
                            .removeClass('marcado hora-extra hora-devuelve dia-franco')
                            .addClass('bloqueo-externo')
                            .attr('data-tipo-externo', tipoBloqueo) // Guardamos el tipo para el cálculo
                            .attr('title', `Ocupado en ${nombreSucursal} (${tipoBloqueo.toUpperCase()})`)
                            .text('Ø');
                    }

                    // Validación: Si tiene horas asignadas en otra sucursal, no puede tener franco en esta sucursal ese día
                    if (horasOcupadas && Object.keys(horasOcupadas).length > 0) {
                        const chkFranco = fila.find(`input.franco-checkbox[value="${fecha}"]`);
                        chkFranco.prop('checked', false).prop('disabled', true);
                        chkFranco.closest('td').removeClass('franco-activo').attr('title', 'No disponible: tiene horarios asignados en otra sucursal');
                        fila.find(`.hora-celda[data-fecha="${fecha}"]:not(.bloqueo-externo)`).removeClass('dia-franco');
                    }
                }
            }
        }

        // --- CORRECCIÓN AQUÍ: MOVER ESTE BLOQUE AFUERA ---
        // Cargar Feedback (Mostrar Ícono)
        if (data.feedback) {
            for (const [vendedorId, mensaje] of Object.entries(data.feedback)) {
                if (mensaje && mensaje.trim() !== '') {
                    // 1. Buscamos el SPAN
                    const spanIcono = $(`#tablaHorariosContainer span.icono-feedback[data-vendedor-id="${vendedorId}"]`);

                    // 2. Buscamos el ícono <i> DENTRO del span
                    const icono = spanIcono.find('i');

                    // 3. Activamos
                    spanIcono.attr('title', `Feedback: "${mensaje}"`); // Actualizar tooltip
                    spanIcono.css('opacity', 1); // Hacerlo 100% visible
                    icono.removeClass('text-secondary').addClass('text-primary'); // Pintarlo de Azul
                }
            }
        }

        // Cargar Notas Diarias Individuales
        if (data.notasVendedor) {
            for (const [vid, fechas] of Object.entries(data.notasVendedor)) {
                for (const [fecha, texto] of Object.entries(fechas)) {
                    if (texto && texto.trim() !== '') {
                        const btn = $(`#tablaHorariosContainer button.btn-nota[data-vendedor="${vid}"][data-fecha="${fecha}"]`);
                        btn.data('texto', texto);
                        btn.addClass('tiene-nota');
                        btn.html('<i class="bi bi-chat-square-text-fill"></i>');
                    }
                }
            }
        }

        if (data.saldosAnteriores) {
            for (const [vendedorId, saldo] of Object.entries(data.saldosAnteriores)) {
                const fila = $(`#tablaHorariosContainer tr[data-vendedor-id="${vendedorId}"]`);
                // Guardamos el dato en la fila para usarlo en la suma en vivo
                fila.attr('data-saldo-inicial', saldo);
            }
        }

        // Cargar Solicitudes QuickPass
        if (data.solicitudes) {
            for (const [vId, fechas] of Object.entries(data.solicitudes)) {
                for (const [fecha, listaSols] of Object.entries(fechas)) {
                    if (listaSols && listaSols.length > 0) {
                        const btn = $(`#tablaHorariosContainer .btn-solicitud[data-vendedor="${vId}"][data-fecha="${fecha}"]`);
                        btn.addClass('tiene-solicitud');
                        btn.data('info', listaSols); // Guardamos toda la lista de solicitudes del día
                        btn.attr('title', 'Tiene solicitudes aprobadas/pendientes');
                    }
                }
            }
        }

        // Restaurar visibilidad (Optimización)
        $('#tablaHorariosContainer').show();

        actualizarSumatorias();
        $('#btnExportarPDF').prop('disabled', false);
        $('#loader').hide();
    }

    // Modal Solicitudes QuickPass
    $(document).on('click', '.btn-solicitud.tiene-solicitud', function() {
        const info = $(this).data('info');
        if (!info || info.length === 0) return;

        let html = '';
        info.forEach((sol, idx) => {
            const colorEstado = sol.estado.toLowerCase().includes('aprobado') ? 'success' : (sol.estado.toLowerCase().includes('denegado') ? 'danger' : 'warning');
            
            html += `<div class="card mb-3 border-${colorEstado} shadow-sm">
                        <div class="card-header bg-${colorEstado} bg-opacity-10 py-2 d-flex justify-content-between align-items-center">
                            <span class="fw-bold fs-6"><i class="bi bi-tag-fill me-1"></i> ${sol.motivo}</span>
                            <span class="badge bg-${colorEstado} text-uppercase">${sol.estado}</span>
                        </div>
                        <div class="card-body py-3">
                            <div class="row g-3">
                                <div class="col-6">
                                    <small class="text-muted d-block"><i class="bi bi-clock me-1"></i> Desde</small>
                                    <span class="fw-semibold">${sol.desde} ${sol.horaDesde || ''}</span>
                                </div>
                                <div class="col-6">
                                    <small class="text-muted d-block"><i class="bi bi-clock-fill me-1"></i> Hasta</small>
                                    <span class="fw-semibold">${sol.hasta} ${sol.horaHasta || ''}</span>
                                </div>
                                <div class="col-12 mt-2 border-top pt-2">
                                    <small class="text-muted d-block"><i class="bi bi-chat-left-text me-1"></i> Observaciones</small>
                                    <p class="mb-0 small">${sol.comentarios || '<i>Sin comentarios</i>'}</p>
                                </div>
                            </div>
                        </div>
                    </div>`;
        });

        $('#cuerpoSolicitudQP').html(html);
        new bootstrap.Modal(document.getElementById('modalSolicitudQP')).show();
    });

    // Abrir Modal
    $('#tablaHorariosContainer').on('click', '.btn-nota', function () {
        const btn = $(this);
        const vid = btn.data('vendedor');
        const fecha = btn.data('fecha');
        const nombre = btn.closest('tr').find('td:first .text-truncate > div').text();
        const notaActual = btn.data('texto') || '';

        // Pasamos datos al modal
        $('#notaCodVended').val(vid);
        $('#notaFecha').val(fecha);
        $('#notaNombreVendedor').text(nombre);
        $('#notaFechaTexto').text(fecha);
        $('#textoNota').val(notaActual);

        new bootstrap.Modal(document.getElementById('modalNotas')).show();
    });

    // 2. Botón GUARDAR dentro del Modal
    $('#btnGuardarNota').off('click').on('click', function () {
        const vid = $('#notaCodVended').val();
        const fecha = $('#notaFecha').val();
        const texto = $('#textoNota').val().trim();

        const btnGrilla = $(`#tablaHorariosContainer button.btn-nota[data-vendedor="${vid}"][data-fecha="${fecha}"]`);

        // Cerramos el modal de edición primero
        bootstrap.Modal.getInstance(document.getElementById('modalNotas')).hide();

        if (texto.length > 0) {
            btnGrilla.data('texto', texto);
            btnGrilla.addClass('tiene-nota');
            btnGrilla.html('<i class="bi bi-chat-square-text-fill"></i>');

            // USAMOS EL NUEVO MODAL
            mostrarModal("Nota asignada correctamente. Recuerde pulsar 'Guardar' para confirmar.", "success");
        } else {
            btnGrilla.removeData('texto');
            btnGrilla.removeClass('tiene-nota');
            btnGrilla.html('<i class="bi bi-chat-square"></i>');
        }
    });

    // 3. Botón BORRAR dentro del Modal
    $('#btnBorrarNota').off('click').on('click', function () {
        const vid = $('#notaCodVended').val();
        const fecha = $('#notaFecha').val();

        const btnGrilla = $(`#tablaHorariosContainer button.btn-nota[data-vendedor="${vid}"][data-fecha="${fecha}"]`);

        // Limpiamos datos y estilos
        btnGrilla.removeData('texto'); // Borra la memoria
        btnGrilla.removeClass('tiene-nota'); // Quita el color
        btnGrilla.html('<i class="bi bi-chat-square"></i>'); // Vuelve al icono vacío

        // Limpiamos el textarea por si lo vuelve a abrir
        $('#textoNota').val('');

        bootstrap.Modal.getInstance(document.getElementById('modalNotas')).hide();
    });

    let wasChecked = false;
    $('#tablaHorariosContainer').on('mousedown', '.franco-radio', function () {
        wasChecked = $(this).prop('checked');
    });
    $('#tablaHorariosContainer').on('click', '.franco-checkbox', function (e) {
        const fila = $(this).closest('tr');
        const fecha = $(this).val();

        // Validación: Si la persona tiene horas asignadas en otra sucursal para este día, bloquear franco
        if (fila.find(`.hora-celda[data-fecha="${fecha}"].bloqueo-externo`).length > 0) {
            e.preventDefault();
            $(this).prop('checked', false).prop('disabled', true);
            $(this).closest('td').removeClass('franco-activo');
            mostrarModalConTitulo('Operación no permitida', 'No se puede asignar franco a esta persona en este día porque ya tiene horarios asignados en otra sucursal.', 'error');
            return false;
        }

        // Si lo tildo -> Poner franco
        if ($(this).is(':checked')) {
            $(this).closest('td').addClass('franco-activo');
            fila.find(`.hora-celda[data-fecha="${fecha}"]:not(.bloqueo-externo)`)
                .removeClass('marcado hora-extra hora-devuelve hora-permiso hora-caja hora-vacaciones hora-ausencia media-hora')
                .text('')
                .addClass('dia-franco');
        }
        // Si lo destildo -> Quitar franco
        else {
            $(this).closest('td').removeClass('franco-activo');
            fila.find(`.hora-celda[data-fecha="${fecha}"]`).removeClass('dia-franco');
        }

        actualizarSumatorias();
    });

    // --- FUNCIÓN PARA MOSTRAR MENSAJES LINDOS ---
    function mostrarModal(mensaje, tipo = 'success') {
        const modalEl = document.getElementById('modalMensaje');
        const header = $('#modalMensajeHeader');
        const titulo = $('#modalMensajeTitulo');
        const icono = $('#modalMensajeIcono');
        const texto = $('#modalMensajeTexto');

        // Resetear clases
        header.removeClass('bg-success bg-danger bg-warning');
        icono.html('');

        if (tipo === 'success') {
            header.addClass('bg-success');
            titulo.text('¡Excelente!');
            icono.html('<i class="bi bi-check-circle-fill text-success"></i>');
        } else if (tipo === 'error') {
            header.addClass('bg-danger');
            titulo.text('Error');
            icono.html('<i class="bi bi-x-circle-fill text-danger"></i>');
        } else if (tipo === 'warning') {
            header.addClass('bg-warning text-dark');
            titulo.text('Atención');
            icono.html('<i class="bi bi-exclamation-triangle-fill text-warning"></i>');
        }

        texto.html(mensaje); // Usamos .html() para que reconozca <br> y <b>
        new bootstrap.Modal(modalEl).show();
    }

    /**
     * Calcula el turno (TM/TT/FULL) basado en las horas asignadas
     * @param {Array} horasArray - Horas seleccionadas (ej: [7,8,9,10])
     * @returns {String} - 'TM', 'TT', 'FULL', 'MIXTO' o '-'
     */
    function calcularTurno(horasArray) {
        if (!horasArray || horasArray.length === 0) return '-';

        // Convertir a números (normalizando 0..4 a 24..28) y ordenar
        const horas = horasArray.map(function (h) {
            const n = parseInt(h, 10);
            return (n >= 0 && n <= 4) ? n + 24 : n;
        }).sort(function (a, b) { return a - b; });

        const primeraHora = horas[0];
        const ultimaHora = horas[horas.length - 1];

        // TM: 7 a 16 hs (inclusive)
        if (primeraHora >= 7 && ultimaHora <= 15) {
            return 'TM';
        }
        // TT: 13 a 04 hs (inclusive, 28)
        else if (primeraHora >= 13 && ultimaHora <= 28) {
            return 'TT';
        }
        // FULL: 10 a 04 hs (o rango amplio)
        else if (primeraHora >= 10 && ultimaHora <= 28) {
            return 'FULL';
        }
        // Rango mixto o no clasificable
        else if (primeraHora >= 7 && ultimaHora <= 28) {
            // Si tiene horas tanto en TM como TT, es FULL
            const tieneTM = horas.some(function (h) { return h >= 7 && h <= 15; });
            const tieneTT = horas.some(function (h) { return h >= 16 && h <= 28; });
            if (tieneTM && tieneTT) return 'FULL';

            // Si solo tiene parte del rango
            return 'MIXTO';
        }

        return '-';
    }

    function actualizarSumatorias() {
        let granTotalSemanal = 0;
        let totalesDiarios = Array(7).fill(0);

        // Inicializar array para contar horas por columna
        // 7 días, numHoras (18 normal, 22 semana 23/12)
        const numHorasSum = getMaxHoraSemana(fechasSemana) - 7 + 1;
        let totalesPorHora = Array(7).fill().map(function () {
            return Array(numHorasSum).fill(0);
        });

        // Recorremos cada fila de vendedor (Solo de nuestro contenedor)
        $('#tablaHorariosContainer tbody tr').each(function () {
            const fila = $(this);
            const vendedorId = String(fila.data('vendedor-id'));

            // 1. Contar tipos de hora (Soportando 0.5)
            let n = 0, c = 0, p = 0, e = 0, d = 0, au = 0, nExterno = 0;

            fila.find('.hora-celda').each(function () {
                const esMedia = $(this).hasClass('media-hora');
                const valor = esMedia ? 0.5 : 1;

                // Priorizamos los tipos locales (P, D, A, etc) para el conteo de la grilla
                if ($(this).hasClass('hora-extra')) e += valor;
                else if ($(this).hasClass('hora-devuelve')) d += valor;
                else if ($(this).hasClass('hora-permiso')) p += valor;
                else if ($(this).hasClass('hora-caja')) c += valor;
                else if ($(this).hasClass('hora-ausencia')) au += valor;
                else if ($(this).hasClass('marcado')) n += valor;

                // Independientemente, si es un bloqueo externo, lo sumamos para visualización
                if ($(this).hasClass('bloqueo-externo')) {
                    nExterno += valor;
                    // IMPORTANTE: Si es un bloqueo de otra sucursal, sumamos sus P o D al saldo global semanal
                    const tipoExt = $(this).attr('data-tipo-externo') || '';
                    if (tipoExt === 'permiso' || tipoExt === 'permiso_media') p += valor;
                    else if (tipoExt === 'devuelve' || tipoExt === 'devuelve_media') d += valor;
                }
            });

            // 2. Calcular por CADA DÍA
            fechasSemana.forEach(function (fechaISO, diaIndex) {
                let horasDia = [];
                let horasDiaValor = 0;

                fila.find(`.hora-celda[data-fecha="${fechaISO}"]`).each(function () {
                    const esBloqueo = $(this).hasClass('bloqueo-externo');
                    if ($(this).hasClass('marcado') || $(this).hasClass('hora-caja') || $(this).hasClass('hora-permiso') || $(this).hasClass('hora-extra') || $(this).hasClass('hora-devuelve') || $(this).hasClass('hora-ausencia') || esBloqueo) {
                        const hora = $(this).data('hora');
                        const esMedia = $(this).hasClass('media-hora');
                        const valor = esMedia ? 0.5 : 1;

                        horasDia.push(hora);

                        // No sumar al Total Hs del local si la persona está trabajando en otra sucursal
                        if (!esBloqueo) {
                            horasDiaValor += valor;

                            // Contar para total por columna (Fila Total Hs)
                            const horaIndex = hora - 7;
                            if (horaIndex >= 0 && horaIndex < 18) {
                                totalesPorHora[diaIndex][horaIndex] += valor;
                            }
                        }
                    }
                });

                // LA COLUMNA T SOLO LEE DE LA BASE (o Turno Manual) Y NO DE LAS MODIFICACIONES SEMANALES
                const badgeTurno = fila.find('.turno-dia-badge[data-fecha="' + fechaISO + '"]');
                const manualSemanal = (window.turnosManualesSemana && window.turnosManualesSemana[vendedorId]) ? window.turnosManualesSemana[vendedorId][fechaISO] : '';
                const manualAttr = badgeTurno.attr('data-turno-manual') || manualSemanal || '';

                badgeTurno.removeClass('bg-light bg-primary bg-success bg-warning bg-info bg-secondary text-white text-dark border border-2 border-primary');

                if (manualAttr !== '') {
                    badgeTurno.text(manualAttr).addClass('bg-primary text-white border-2 border-primary').attr('title', `Manual: ${manualAttr}`);
                    badgeTurno.attr('data-turno-manual', manualAttr);
                } else {
                    // Obtener de la agenda base
                    let horasBaseDia = [];
                    let esFrancoBase = false;
                    let manualBase = '';
                    if (window.agendaBaseSemanal && window.agendaBaseSemanal[vendedorId]) {
                        const baseVendedor = window.agendaBaseSemanal[vendedorId];
                        if (baseVendedor.turnosManuales && baseVendedor.turnosManuales[fechaISO]) {
                            manualBase = baseVendedor.turnosManuales[fechaISO];
                        }
                        if (baseVendedor.francos && baseVendedor.francos[fechaISO]) {
                            esFrancoBase = true;
                        }
                        if (baseVendedor.horarios && baseVendedor.horarios[fechaISO]) {
                            horasBaseDia = Object.keys(baseVendedor.horarios[fechaISO]).map(Number);
                        }
                    }

                    if (manualBase !== '') {
                        badgeTurno.text(manualBase).addClass('bg-primary text-white border-2 border-primary').attr('title', `Manual de Base: ${manualBase}`);
                    } else if (esFrancoBase) {
                        badgeTurno.addClass('bg-secondary text-white').attr('title', 'Franco en Base').text('F');
                    } else {
                        const turnoDiaBase = calcularTurno(horasBaseDia);
                        badgeTurno.text(turnoDiaBase);
                        switch (turnoDiaBase) {
                            case 'TM': badgeTurno.addClass('bg-primary text-white'); break;
                            case 'TT': badgeTurno.addClass('bg-success text-white'); break;
                            case 'FULL': badgeTurno.addClass('bg-warning text-dark'); break;
                            case 'MIXTO': badgeTurno.addClass('bg-info text-white'); break;
                            default: badgeTurno.addClass('bg-light text-dark border');
                        }
                    }
                }

                totalesDiarios[diaIndex] += horasDiaValor;
            });

            // 3. Resto del cálculo
            const totalH_Visual = n + c + p + au + nExterno;

            // .toFixed(1).replace('.0', '') para mostrar entero si es entero
            const fmt = (num) => (num % 1 === 0 ? num : num.toFixed(1));

            fila.find('.total-n').text(fmt(n + c + au)); // H = Normal + Caja + Ausencia
            fila.find('.total-p').text(fmt(p));     // Permiso (separado)
            fila.find('.total-e').text(fmt(e));
            fila.find('.total-d').text(fmt(d));

            const saldoInicial = parseFloat(fila.attr('data-saldo-inicial')) || 0;
            const saldoActual = saldoInicial + p - d;

            const spanSaldo = fila.find('.total-saldo');
            const badgeSaldo = fila.find('.total-saldo-container');

            spanSaldo.text(fmt(saldoActual));
            badgeSaldo.removeClass('bg-light text-secondary bg-danger text-white bg-success');

            if (saldoActual > 0) {
                badgeSaldo.addClass('bg-danger text-white').attr('title', 'Debe ' + fmt(saldoActual) + ' horas');
            } else if (saldoActual < 0) {
                badgeSaldo.addClass('bg-success text-white').attr('title', 'Saldo a favor: ' + fmt(Math.abs(saldoActual)));
            } else {
                badgeSaldo.addClass('bg-light text-secondary').attr('title', 'Al día');
            }

            granTotalSemanal += (n + c + p + e + d);
        });

        // 4. ACTUALIZAR TOTALES POR COLUMNA
        const fmt = (num) => (num % 1 === 0 ? num : num.toFixed(1));

        for (let diaIndex = 0; diaIndex < 7; diaIndex++) {
            for (let horaIndex = 0; horaIndex < numHorasSum; horaIndex++) {
                const hora = horaIndex + 7;
                const total = totalesPorHora[diaIndex][horaIndex];
                const celdaTotal = $('.total-hora-columna[data-hora="' + hora + '"][data-dia-index="' + diaIndex + '"]');
                celdaTotal.text(fmt(total));

                celdaTotal.removeClass('text-danger text-warning text-success');
                if (total > 0) celdaTotal.addClass('text-success');
                else celdaTotal.addClass('text-muted');
            }
        }

        $('#totalSemanalLocal').text(fmt(granTotalSemanal));
        $('.total-semanal-footer').text(fmt(granTotalSemanal));

        if (granTotalSemanal > 0) $('#totalSemanalLocal').removeClass('bg-primary').addClass('bg-success');
        else $('#totalSemanalLocal').removeClass('bg-success').addClass('bg-primary');

        $('.total-horas-dia').each(function (index) {
            $(this).text(fmt(totalesDiarios[index]));
        });
    }

    // CLICK DERECHO: Alternar Media Hora
    $('#tablaHorariosContainer').on('contextmenu', '.hora-celda', function (e) {
        e.preventDefault();

        if ($(this).hasClass('dia-franco') || $(this).hasClass('bloqueo-externo')) return;

        // Si la celda está vacía, primero la marcamos como X (o el tipo actual)
        if (!$(this).hasClass('marcado') && !$(this).hasClass('hora-extra') && !$(this).hasClass('hora-devuelve') && !$(this).hasClass('hora-permiso') && !$(this).hasClass('hora-caja')) {
            modoPintado = 'marcar'; // Forzamos pintar
            toggleCelda($(this));
        }

        // Alternar clase de media hora
        if ($(this).hasClass('media-hora')) {
            $(this).removeClass('media-hora');
            $(this).html(''); // Limpiar indicador VISUAL
            // Restaurar texto base
            let textobase = 'X';
            if ($(this).hasClass('hora-extra')) textobase = 'A';
            if ($(this).hasClass('hora-devuelve')) textobase = 'D';
            if ($(this).hasClass('hora-permiso')) textobase = 'P';
            if ($(this).hasClass('hora-caja')) textobase = 'C';
            if ($(this).hasClass('hora-ausencia')) textobase = 'AU';
            $(this).text(textobase);
        } else {
            $(this).addClass('media-hora');
            $(this).html('<small style="font-size:0.75rem; font-weight: 900;">½</small>'); // Indicador visual
        }

        actualizarSumatorias();
    });

    $('#tablaHorariosContainer').on('mousedown', '.hora-celda', function (e) {
        e.preventDefault();
        if ($(this).hasClass('dia-franco') || $(this).hasClass('bloqueo-externo')) return;
        if (e.which === 3) return; // Ignorar si es click derecho (ya lo maneja contextmenu)

        isMouseDown = true;
        modoPintado = ($(this).hasClass('marcado') || $(this).hasClass('hora-extra') || $(this).hasClass('hora-devuelve')) ? 'desmarcar' : 'marcar';
        toggleCelda($(this));
    });

    $('#tablaHorariosContainer').on('mouseover', '.hora-celda', function () {
        if ($(this).hasClass('dia-franco') || $(this).hasClass('bloqueo-externo')) return;
        if (isMouseDown) {
            toggleCelda($(this));
        }
    });

    $(document).on('mouseup', function () {
        isMouseDown = false;
    });

    function toggleCelda(celda) {
        if (modoPintado === 'desmarcar') {
            celda.removeClass('marcado hora-extra hora-devuelve hora-permiso hora-caja hora-vacaciones hora-ausencia media-hora').text('');
        } else {
            celda.removeClass('marcado hora-extra hora-devuelve hora-permiso hora-caja hora-vacaciones hora-ausencia');

            // Si ya tenía media hora, mantenemos la clase pero actualizamos el texto/color base
            const esMedia = celda.hasClass('media-hora');

            if (modoPintadoHoras === 'extra') {
                celda.addClass('hora-extra').text('A');
            } else if (modoPintadoHoras === 'devuelve') {
                celda.addClass('hora-devuelve').text('D');
            } else if (modoPintadoHoras === 'permiso') {
                celda.addClass('hora-permiso').text('P');
            } else if (modoPintadoHoras === 'caja') {
                celda.addClass('hora-caja').text('C');
            } else if (modoPintadoHoras === 'vacaciones') {
                celda.addClass('hora-vacaciones').text('V');
            } else if (modoPintadoHoras === 'ausencia') {
                celda.addClass('hora-ausencia').text('AU');
            } else {
                celda.addClass('marcado').text('X');
            }

            if (esMedia) celda.html('<small style="font-size:0.75rem; font-weight: 900;">½</small>');
        }
        actualizarSumatorias();
    }

    function getPrimerDiaDeSemana(year, week) {
        const d = new Date(year, 0, 4);
        const day = d.getDay() || 7;
        d.setDate(d.getDate() - day + 1);
        d.setDate(d.getDate() + ((week - 1) * 7));
        return d;
    }

    function execGuardarHorarios() {
        const sucursalId = $('#sucursalSelector').val();
        const semana = $('#semanaSelector').attr('data-week-val') || $('#semanaSelector').val();
        const [year, weekNum] = semana.split('-W');
        const primerDia = getPrimerDiaDeSemana(year, weekNum);
        let ultimoDia = new Date(primerDia);
        ultimoDia.setDate(primerDia.getDate() + 6);
        const fechaInicio = primerDia.toISOString().split('T')[0];
        const fechaFin = ultimoDia.toISOString().split('T')[0];

        let horarios = [], francos = [], notas = [], vendedoresEnGrilla = [];

        // A. Recolectar Horarios
        $('#tablaHorariosContainer .hora-celda.marcado, #tablaHorariosContainer .hora-celda.hora-extra, #tablaHorariosContainer .hora-celda.hora-devuelve, #tablaHorariosContainer .hora-celda.hora-permiso, #tablaHorariosContainer .hora-celda.hora-caja, #tablaHorariosContainer .hora-celda.hora-vacaciones, #tablaHorariosContainer .hora-celda.hora-ausencia').each(function () {
            const celda = $(this);
            if (celda.hasClass('bloqueo-externo')) return;

            let tipo = 'normal';
            if (celda.hasClass('hora-extra')) tipo = 'extra';
            else if (celda.hasClass('hora-devuelve')) tipo = 'devuelve';
            else if (celda.hasClass('hora-permiso')) tipo = 'permiso';
            else if (celda.hasClass('hora-caja')) tipo = 'caja';
            else if (celda.hasClass('hora-vacaciones')) tipo = 'vacaciones';
            else if (celda.hasClass('hora-ausencia')) tipo = 'ausencia';

            if (celda.hasClass('media-hora')) tipo += '_media';

            horarios.push({
                codVended: String(celda.closest('tr').data('vendedor-id')),
                nombreVendedor: celda.closest('tr').data('nombre'),
                fecha: celda.data('fecha'),
                hora: (parseInt(celda.data('hora'), 10) >= 24) ? (parseInt(celda.data('hora'), 10) - 24) : parseInt(celda.data('hora'), 10),
                tipo: tipo
            });
        });

        // B. Recolectar Francos
        $('#tablaHorariosContainer tbody tr').each(function () {
            const vid = String($(this).data('vendedor-id'));
            let nombreVend = $(this).data('nombre');
            if (!nombreVend || nombreVend === "undefined") {
                nombreVend = $(this).find('td:first .text-truncate > div').first().text().trim();
            }
            vendedoresEnGrilla.push(vid);
            const fila = $(this);
            fila.find('.franco-checkbox:checked').each(function () {
                const fecha = $(this).val();
                if (!$(this).prop('disabled') && fila.find(`.hora-celda[data-fecha="${fecha}"].bloqueo-externo`).length === 0) {
                    francos.push({ codVended: vid, fechaFranco: fecha, nombreVendedor: nombreVend });
                }
            });
        });

        // C. Recolectar Notas
        $('#tablaHorariosContainer .btn-nota').each(function () {
            const t = $(this).data('texto');
            if (t && t.trim() !== '' && !$(this).prop('disabled')) {
                notas.push({
                    codVended: String($(this).data('vendedor')),
                    fecha: $(this).data('fecha'),
                    nota: t
                });
            }
        });

        // D. Recolectar Turnos Manuales
        let turnosManuales = [];
        $('#tablaHorariosContainer .turno-dia-badge').each(function () {
            const tm = $(this).attr('data-turno-manual');
            if (tm && tm.trim() !== '') {
                turnosManuales.push({
                    codVended: String($(this).closest('tr').data('vendedor-id')),
                    fecha: $(this).data('fecha'),
                    turnoManual: tm.trim()
                });
            }
        });

        const payload = {
            nroSucursal: sucursalId,
            fechaInicio: fechaInicio,
            fechaFin: fechaFin,
            horarios: horarios,
            francos: francos,
            notas: notas,
            turnosManuales: turnosManuales,
            vendedoresEnGrilla: vendedoresEnGrilla,
            observaciones: $('#observacionesSemana').val(),
            observacionesGeneral: $('#observacionesSemanaGeneral').val()
        };

        const boton = $('#guardarHorariosBtn');
        boton.prop('disabled', true).html('<span class="spinner-border spinner-border-sm"></span> Guardando...');

        $.ajax({
            url: apiHorariosURL,
            type: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(payload),
            success: (res) => {
                if (res.status === 'ok') {
                    mostrarModalConTitulo('¡Éxito!', '¡Los horarios se guardaron correctamente en el sistema!', 'success');
                    $('#cargarHorariosBtn').click();
                } else {
                    mostrarModalConTitulo('Error', res.message, 'error');
                }
            },
            error: () => mostrarModalConTitulo('Error', 'Error de conexión al intentar guardar.', 'error'),
            complete: () => boton.prop('disabled', false).html('<i class="bi bi-save"></i> Guardar Cambios')
        });
    }

    $('#guardarHorariosBtn').off('click').on('click', function () {
        let advertencias = [];
        let erroresCriticos = [];

        // 1. VALIDACIONES
        $('tbody tr').each(function () {
            let nombre = $(this).data('nombre');
            if (!nombre || nombre === "undefined") {
                nombre = $(this).find('td:first .text-truncate > div').first().text().trim();
            }

            const totalH_Semanal = parseFloat($(this).find('.total-n').text()) || 0;

            // Regla A: Semanal
            if (totalH_Semanal > 0 && ![30, 36, 42, 48].includes(totalH_Semanal)) {
                advertencias.push(`<b>${nombre}</b> suma ${totalH_Semanal} hs normales (H). Sugerido: 30, 36, 42 o 48.`);
            }

            // Regla B: Diario Max 12 (ADVERTENCIA)
            let horasPorDia = {};
            $(this).find('.hora-celda').each(function () {
                if ($(this).hasClass('marcado') || $(this).hasClass('hora-extra') || $(this).hasClass('hora-devuelve') || $(this).hasClass('bloqueo-externo')) {
                    const f = $(this).data('fecha');
                    const val = $(this).hasClass('media-hora') ? 0.5 : 1;
                    horasPorDia[f] = (horasPorDia[f] || 0) + val;
                }
            });

            for (const [dia, cant] of Object.entries(horasPorDia)) {
                if (cant > 12) advertencias.push(`<b>${nombre}</b> excede 12hs el día ${dia} (Acumulado: ${cant} hs).`);
            }

            // Regla C: Validación crítica de Francos vs Horarios en otra sucursal
            const fila = $(this);
            fila.find('.franco-checkbox:checked').each(function () {
                const fecha = $(this).val();
                if (fila.find(`.hora-celda[data-fecha="${fecha}"].bloqueo-externo`).length > 0) {
                    erroresCriticos.push(`<b>${nombre}</b> tiene marcado Franco el día ${fecha}, pero ya tiene horarios asignados en otra sucursal.`);
                }
            });
        });

        // ERROR CRÍTICO: Bloquear
        if (erroresCriticos.length > 0) {
            let listaHtml = erroresCriticos.map(e => `<li>${e}</li>`).join('');
            $('#listaErroresValidacion').html(listaHtml);
            new bootstrap.Modal(document.getElementById('modalValidacion')).show();
            return;
        }

        // ADVERTENCIA: Usar Modal en lugar de Confirm
        if (advertencias.length > 0) {
            let listaHtml = advertencias.map(a => `<li class="mb-1">${a}</li>`).join('');
            $('#listaAdvertenciasGuardado').html(listaHtml);
            new bootstrap.Modal(document.getElementById('modalConfirmarGuardado')).show();
            return;
        }

        execGuardarHorarios();
    });

    // Botón físico dentro del modal de confirmación
    $('#btnConfirmarCargaFinal').off('click').on('click', function() {
        bootstrap.Modal.getInstance(document.getElementById('modalConfirmarGuardado')).hide();
        execGuardarHorarios();
    });

    // Wrapper para mantener compatibilidad si se usa mostrarModal en otras partes por error
    function mostrarModal(mensaje, tipo = 'info') {
        mostrarModalConTitulo("Aviso del Sistema", mensaje, tipo);
    }

    function mostrarAlerta(mensaje, tipo) {
        $('.toast-container').remove();
        const alertaHTML = `<div class="toast-container position-fixed top-0 end-0 p-3"><div class="toast align-items-center text-bg-${tipo} border-0" role="alert" aria-live="assertive" aria-atomic="true"><div class="d-flex"><div class="toast-body">${mensaje}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div></div></div>`;
        $('body').append(alertaHTML);
        new bootstrap.Toast($('.toast').last()).show();
    }

    $('#agregarRefuerzoBtn').on('click', function () {
        const modal = new bootstrap.Modal(document.getElementById('modalRefuerzos'));
        const listaContainer = $('#listaRefuerzosContainer');

        listaContainer.html('<p>Cargando...</p>');
        modal.show();

        $.getJSON(`${apiDatosURL}?accion=refuerzos`, function (refuerzos) {
            if (refuerzos.length > 0) {
                let listaHTML = '<ul class="list-group">';
                refuerzos.forEach(refuerzo => {
                    if ($(`tbody tr[data-vendedor-id="${refuerzo.COD_VENDED}"]`).length === 0) {
                        listaHTML += `<li class="list-group-item"><input class="form-check-input me-2" type="checkbox" value="${refuerzo.COD_VENDED}" id="refuerzo-${refuerzo.COD_VENDED}" data-nombre="${refuerzo.NOMBRE_VEN}" data-tarea="${refuerzo.TAREA_HABITUAL}"><label class="form-check-label" for="refuerzo-${refuerzo.COD_VENDED}">${refuerzo.NOMBRE_VEN}</label></li>`;
                    }
                });
                listaHTML += '</ul>';
                listaContainer.html(listaHTML);
            } else {
                listaContainer.html('<p>No hay refuerzos disponibles.</p>');
            }
        });
    });

    $('#buscadorRefuerzos').on('keyup', function () {
        const texto = $(this).val().toLowerCase();
        $('#listaRefuerzosContainer .list-group-item').filter(function () {
            $(this).toggle($(this).text().toLowerCase().indexOf(texto) > -1);
        });
    });

    $('#btnConfirmarAgregarRefuerzo').on('click', function () {
        const modal = bootstrap.Modal.getInstance(document.getElementById('modalRefuerzos'));
        const listaVendedoresAgregar = [];
        const listaIdsParaChequear = [];

        $('#listaRefuerzosContainer input:checked').each(function () {
            const vid = $(this).val();
            listaVendedoresAgregar.push({
                COD_VENDED: vid,
                NOMBRE_VEN: $(this).data('nombre'),
                TAREA_HABITUAL: $(this).data('tarea')
            });
            listaIdsParaChequear.push(vid);
        });

        if (listaVendedoresAgregar.length > 0) {
            // 1. Dibujar filas
            agregarFilasRefuerzos(listaVendedoresAgregar);

            // 2. VALIDACIÓN EN VIVO: Consultar si estos refuerzos ya trabajan en otro lado
            const sucursalId = $('#sucursalSelector').val();
            const semana = $('#semanaSelector').attr('data-week-val') || $('#semanaSelector').val();
            const [year, weekNum] = semana.split('-W');
            const primerDia = getPrimerDiaDeSemana(year, weekNum);
            let ultimoDia = new Date(primerDia);
            ultimoDia.setDate(primerDia.getDate() + 6);

            const fechaInicio = primerDia.toISOString().split('T')[0];
            const fechaFin = ultimoDia.toISOString().split('T')[0];
            const idsString = listaIdsParaChequear.join(',');

            // 3. SALDO HISTÓRICO: Traer permisos/devoluciones anteriores a esta semana
            $.getJSON(`${apiHorariosURL}?accion=obtener_saldos&ids=${idsString}&fechaInicio=${fechaInicio}`, function (saldos) {
                if (saldos) {
                    for (const [vendedorId, saldo] of Object.entries(saldos)) {
                        const fila = $(`#tablaHorariosContainer tr[data-vendedor-id="${vendedorId}"]`);
                        fila.attr('data-saldo-inicial', saldo);
                    }
                    actualizarSumatorias();
                }
            });

            // 4. BLOQUEOS EXTERNOS: Consultar si trabajan en otro local esta semana
            $.getJSON(`${apiHorariosURL}?accion=verificar_disponibilidad&ids=${idsString}&sucursal=${sucursalId}&fechaInicio=${fechaInicio}&fechaFin=${fechaFin}`, function (bloqueos) {

                // Recorremos los bloqueos recibidos y pintamos la grilla
                if (bloqueos) {
                    for (const [vendedorId, fechas] of Object.entries(bloqueos)) {
                        for (const [fecha, horasOcupadas] of Object.entries(fechas)) {

                            const fila = $(`tr[data-vendedor-id="${vendedorId}"]`);

                            // Iteramos sobre las horas ocupadas (Ej: 7, 8, 9, 10...)
                            for (const [hora, sucursalOrigen] of Object.entries(horasOcupadas)) {

                                // Buscamos SOLO la celda de esa hora
                                const hBloqInt = parseInt(hora, 10);
                        const horaGridBloq = (hBloqInt >= 0 && hBloqInt <= 4) ? hBloqInt + 24 : hBloqInt;
                        const celdaHora = fila.find(`.hora-celda[data-fecha="${fecha}"][data-hora="${horaGridBloq}"]`);

                                // APLICAR BLOQUEO VISUAL
                                celdaHora
                                    .removeClass('marcado hora-extra hora-devuelve dia-franco')
                                    .addClass('bloqueo-externo')
                                    .attr('title', `Ocupado en Sucursal ${sucursalOrigen}`)
                                    .text('Ø');
                            }

                            // Si tiene horas en otra sucursal, no puede tener franco en esta sucursal ese día
                            if (horasOcupadas && Object.keys(horasOcupadas).length > 0) {
                                const chkFranco = fila.find(`input.franco-checkbox[value="${fecha}"]`);
                                chkFranco.prop('checked', false).prop('disabled', true);
                                chkFranco.closest('td').removeClass('franco-activo').attr('title', 'No disponible: tiene horarios asignados en otra sucursal');
                                fila.find(`.hora-celda[data-fecha="${fecha}"]:not(.bloqueo-externo)`).removeClass('dia-franco');
                            }
                        }
                    }
                }
            });
        }

        modal.hide();
    });

    // EVENTO DOBLE CLICK EN COLUMNA T EN PLANIFICACIÓN SEMANAL
    $('#tablaHorariosContainer').on('dblclick', '.turno-dia-badge', function () {
        const badge = $(this);
        const fila = badge.closest('tr');
        const vid = fila.data('vendedor-id');
        const fecha = badge.data('fecha');
        const manualActual = badge.attr('data-turno-manual') || '';

        let horasBaseDia = [];
        if (window.agendaBaseSemanal && window.agendaBaseSemanal[vid] && window.agendaBaseSemanal[vid].horarios && window.agendaBaseSemanal[vid].horarios[fecha]) {
            horasBaseDia = Object.keys(window.agendaBaseSemanal[vid].horarios[fecha]).map(Number);
        }
        const autoBase = calcularTurno(horasBaseDia);

        $('#turnoManualVendedorId').val(vid);
        $('#turnoManualFechaOrDia').val(fecha);
        $('#turnoManualModo').val('semana');
        $('#turnoManualAutoBadge').text(autoBase);
        $('#turnoManualInput').val(manualActual);

        const modal = new bootstrap.Modal(document.getElementById('modalEditarTurnoManual'));
        modal.show();
    });

    // GUARDAR MODAL TURNO MANUAL (TANTO BASE COMO SEMANA)
    $('#btnGuardarTurnoManualModal').on('click', function () {
        const vid = $('#turnoManualVendedorId').val();
        const fechaOrDia = $('#turnoManualFechaOrDia').val();
        const modo = $('#turnoManualModo').val();
        const valInput = $('#turnoManualInput').val().trim().toUpperCase();

        if (modo === 'base') {
            const badge = $(`#base_tablaContainer tr[data-vendedor-id="${vid}"] .turno-dia-base-badge[data-dia="${fechaOrDia}"]`);
            badge.attr('data-turno-manual', valInput);
            if (typeof calcularTotalesBase === 'function') {
                calcularTotalesBase();
            }
        } else {
            const badge = $(`#tablaHorariosContainer tr[data-vendedor-id="${vid}"] .turno-dia-badge[data-fecha="${fechaOrDia}"]`);
            badge.attr('data-turno-manual', valInput);
            const fila = badge.closest('tr');
            if (typeof recalcularFila === 'function') {
                recalcularFila(fila);
            }
        }

        const modalEl = document.getElementById('modalEditarTurnoManual');
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    });
});