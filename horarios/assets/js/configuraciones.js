$(document).ready(function () {
    const apiConfigURL = 'api/configuracion_handler.php';
    const apiDatosURL = 'api/obtener_datos.php';

    let listaLocales = [];
    let draggedIndex = null;
    let yaCargado = false;

    function mostrarAlertaConfig(tipo, mensaje) {
        const $alerta = $('#cfg_alertaEstado');
        const clase = tipo === 'success' ? 'alert-success' : (tipo === 'warning' ? 'alert-warning' : 'alert-danger');
        const icono = tipo === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill';
        $alerta
            .removeClass('d-none alert-success alert-danger alert-warning')
            .addClass(`alert ${clase} py-2 px-3 d-flex align-items-center justify-content-between`)
            .html(`
                <div><i class="bi ${icono} me-2"></i>${mensaje}</div>
                <button type="button" class="btn-close btn-sm" aria-label="Cerrar"></button>
            `);
        $alerta.find('.btn-close').on('click', function () {
            $alerta.addClass('d-none');
        });
    }

    function escapeHtmlCfg(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function cargarOrdenLocales() {
        $('#cfg_listaLocalesContainer').html(
            '<div class="text-center text-muted py-4"><div class="spinner-border spinner-border-sm text-primary me-2"></div> Cargando locales...</div>'
        );
        $.getJSON(apiConfigURL)
            .done(function (res) {
                if (res && res.status === 'ok' && Array.isArray(res.locales)) {
                    listaLocales = res.locales;
                    yaCargado = true;
                    renderListaLocales();
                } else {
                    $('#cfg_listaLocalesContainer').html(
                        '<div class="alert alert-danger">No se pudo cargar el listado de locales.</div>'
                    );
                }
            })
            .fail(function () {
                $('#cfg_listaLocalesContainer').html(
                    '<div class="alert alert-danger">Error de conexión al consultar la configuración de locales.</div>'
                );
            });
    }

    function renderListaLocales() {
        if (!listaLocales.length) {
            $('#cfg_listaLocalesContainer').html('<div class="text-muted text-center py-4">No hay locales habilitados.</div>');
            return;
        }

        let html = '<ul class="list-group shadow-sm" id="cfg_listaLocales">';
        listaLocales.forEach((loc, idx) => {
            const esPrimero = idx === 0;
            const esUltimo = idx === listaLocales.length - 1;
            html += `
                <li class="list-group-item d-flex align-items-center justify-content-between py-2 px-3 cfg-local-item"
                    draggable="true"
                    data-index="${idx}"
                    data-id="${loc.NRO_SUCURSAL}"
                    style="cursor: grab; transition: background-color 0.15s;">
                    <div class="d-flex align-items-center gap-3">
                        <i class="bi bi-grip-vertical text-muted fs-5" title="Arrastrar para reordenar"></i>
                        <span class="badge bg-primary rounded-pill" style="min-width: 32px;">${idx + 1}</span>
                        <span class="fw-semibold text-dark">${escapeHtmlCfg(loc.DESC_SUCURSAL)}</span>
                    </div>
                    <div class="btn-group btn-group-sm" role="group">
                        <button type="button" class="btn btn-outline-secondary cfg-btn-subir" data-index="${idx}" title="Subir" ${esPrimero ? 'disabled' : ''}>
                            <i class="bi bi-arrow-up"></i>
                        </button>
                        <button type="button" class="btn btn-outline-secondary cfg-btn-bajar" data-index="${idx}" title="Bajar" ${esUltimo ? 'disabled' : ''}>
                            <i class="bi bi-arrow-down"></i>
                        </button>
                    </div>
                </li>
            `;
        });
        html += '</ul>';
        $('#cfg_listaLocalesContainer').html(html);
        bindDragEvents();
    }

    function moverItem(fromIdx, toIdx) {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= listaLocales.length || toIdx >= listaLocales.length) {
            return;
        }
        const [moved] = listaLocales.splice(fromIdx, 1);
        listaLocales.splice(toIdx, 0, moved);
        renderListaLocales();
    }

    function bindDragEvents() {
        const items = document.querySelectorAll('#cfg_listaLocales .cfg-local-item');
        items.forEach(item => {
            item.addEventListener('dragstart', function (e) {
                draggedIndex = parseInt(this.getAttribute('data-index'), 10);
                this.style.opacity = '0.45';
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(draggedIndex));
            });

            item.addEventListener('dragend', function () {
                this.style.opacity = '1';
                items.forEach(el => el.classList.remove('bg-primary-subtle', 'border-primary'));
            });

            item.addEventListener('dragover', function (e) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                this.classList.add('bg-primary-subtle', 'border-primary');
            });

            item.addEventListener('dragleave', function () {
                this.classList.remove('bg-primary-subtle', 'border-primary');
            });

            item.addEventListener('drop', function (e) {
                e.preventDefault();
                this.classList.remove('bg-primary-subtle', 'border-primary');
                const targetIndex = parseInt(this.getAttribute('data-index'), 10);
                if (draggedIndex !== null && !isNaN(targetIndex) && draggedIndex !== targetIndex) {
                    moverItem(draggedIndex, targetIndex);
                }
                draggedIndex = null;
            });
        });
    }

    // Botones subir / bajar
    $('#cfg_listaLocalesContainer').on('click', '.cfg-btn-subir', function () {
        const idx = parseInt($(this).data('index'), 10);
        moverItem(idx, idx - 1);
    });

    $('#cfg_listaLocalesContainer').on('click', '.cfg-btn-bajar', function () {
        const idx = parseInt($(this).data('index'), 10);
        moverItem(idx, idx + 1);
    });

    // Ordenar alfabéticamente (solo vista previa hasta que guarden)
    $('#cfg_btnOrdenAZ').on('click', function () {
        if (!listaLocales.length) return;
        listaLocales.sort((a, b) => (a.DESC_SUCURSAL || '').localeCompare(b.DESC_SUCURSAL || '', 'es', { sensitivity: 'base' }));
        renderListaLocales();
        mostrarAlertaConfig('warning', 'Vista ordenada alfabéticamente. Presioná <strong>Guardar Orden</strong> para aplicar los cambios.');
    });

    // Recargar desde BD
    $('#cfg_btnRecargarOrden').on('click', function () {
        $('#cfg_alertaEstado').addClass('d-none');
        cargarOrdenLocales();
    });

    // Refrescar todos los desplegables de sucursales en la página actual sin perder selección
    function refrescarDesplegablesEnPagina() {
        $.getJSON(`${apiDatosURL}?accion=sucursales`, function (sucursales) {
            const selectores = [
                '#sucursalSelector',
                '#base_sucursalSelector',
                '#indicadoresSucursalSelector',
                '#bancoSucursalSelector'
            ];

            selectores.forEach(selId => {
                const $sel = $(selId);
                if (!$sel.length) return;
                const valorActual = $sel.val();
                const $primera = $sel.find('option[value=""]').first().clone();

                $sel.empty();
                if ($primera.length) {
                    $sel.append($primera);
                }
                sucursales.forEach(s => {
                    $sel.append(`<option value="${s.NRO_SUCURSAL}">${escapeHtmlCfg(s.DESC_SUCURSAL)}</option>`);
                });

                if (valorActual !== null && valorActual !== undefined) {
                    $sel.val(valorActual);
                }
            });
        });
    }

    // Guardar en BD
    $('#cfg_btnGuardarOrden').on('click', function () {
        if (!listaLocales.length) return;
        const $btn = $(this);
        const ordenIds = listaLocales.map(l => parseInt(l.NRO_SUCURSAL, 10));

        $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span> Guardando...');

        $.ajax({
            url: apiConfigURL,
            type: 'POST',
            contentType: 'application/json',
            data: JSON.stringify({
                accion: 'guardar_orden_locales',
                orden: ordenIds
            }),
            success: function (res) {
                if (res && res.status === 'ok') {
                    mostrarAlertaConfig('success', res.message || 'Orden guardado correctamente.');
                    refrescarDesplegablesEnPagina();
                } else {
                    mostrarAlertaConfig('danger', (res && res.message) ? res.message : 'No se pudo guardar el orden.');
                }
            },
            error: function (xhr) {
                let msg = 'Error de conexión al intentar guardar el orden.';
                if (xhr && xhr.responseJSON && xhr.responseJSON.message) {
                    msg = xhr.responseJSON.message;
                }
                mostrarAlertaConfig('danger', msg);
            },
            complete: function () {
                $btn.prop('disabled', false).html('<i class="bi bi-save me-1"></i> Guardar Orden');
            }
        });
    });

    // Cargar automáticamente la primera vez que se abre la solapa Configuraciones
    $('#tab-configuraciones').on('shown.bs.tab', function () {
        if (!yaCargado) {
            cargarOrdenLocales();
        }
    });
});
