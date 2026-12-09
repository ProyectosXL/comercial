<?php
if (file_exists(__DIR__ . '/../../../../nodo/Class/bootstrap.php')) {
    require_once __DIR__ . '/../../../../nodo/Class/bootstrap.php';
} elseif (isset($_SERVER['DOCUMENT_ROOT']) && file_exists($_SERVER['DOCUMENT_ROOT'] . '/nodo/Class/bootstrap.php')) {
    require_once $_SERVER['DOCUMENT_ROOT'] . '/nodo/Class/bootstrap.php';
} else {
    require_once 'W:/nodo/Class/bootstrap.php';
}

require_once __DIR__ . '/Class/AltaMuestras.php';

Auth::exigir();
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Alta de Muestras de Artículos · XL Extra Large</title>
    <link rel="shortcut icon" href="/sistemas/assets/css/icono.jpg">

    <!-- Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">

    <!-- Bootstrap 5 & Icons -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

    <!-- SweetAlert2 -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.min.css">

    <!-- SheetJS (XLSX reader) -->
    <script src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"></script>

    <style>
        :root {
            --primary: #0066cc;
            --primary-dark: #004d99;
            --secondary: #64748b;
            --border-color: #e2e8f0;
            --bg-light: #f8fafc;
            --card-bg: #ffffff;
            --text-main: #0f172a;
            --text-muted: #64748b;
            --success-color: #10b981;
            --danger-color: #ef4444;
            --warning-color: #f59e0b;
        }

        body {
            font-family: 'DM Sans', sans-serif;
            background-color: var(--bg-light);
            color: var(--text-main);
            min-height: 100vh;
        }

        .main-header {
            background: #ffffff;
            border-bottom: 1px solid var(--border-color);
            padding: 1rem 1.75rem;
            position: sticky;
            top: 0;
            z-index: 100;
            box-shadow: 0 1px 3px rgba(0,0,0,0.04);
        }

        .page-title {
            font-family: 'Sora', sans-serif;
            font-size: 1.35rem;
            font-weight: 700;
            color: var(--text-main);
            margin: 0;
            display: flex;
            align-items: center;
            gap: 0.6rem;
        }

        .app-card {
            background: var(--card-bg);
            border: 1px solid var(--border-color);
            border-radius: 14px;
            padding: 1.5rem;
            box-shadow: 0 1px 3px rgba(0,0,0,0.03);
            margin-bottom: 1.5rem;
        }

        .table-custom {
            font-size: 0.9rem;
        }

        .table-custom th {
            background-color: #f8fafc;
            color: var(--text-muted);
            font-weight: 700;
            font-size: 0.8rem;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }

        .row-invalid {
            background-color: #fef2f2 !important;
            border-left: 4px solid var(--danger-color);
        }
    </style>
</head>
<body>

    <header class="main-header">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
                <nav aria-label="breadcrumb">
                    <ol class="breadcrumb mb-1 small">
                        <li class="breadcrumb-item"><a href="/centralizadores/comer/index.php" class="text-decoration-none text-muted"><i class="bi bi-grid-fill"></i> COMER</a></li>
                        <li class="breadcrumb-item text-muted">Precios, Productos y Auditoría</li>
                        <li class="breadcrumb-item active fw-bold text-primary" aria-current="page">Alta de Muestras de Artículos</li>
                    </ol>
                </nav>
                <h1 class="page-title">
                    <i class="bi bi-flask-fill text-primary"></i> Alta de Muestras de Artículos
                </h1>
            </div>

            <div>
                <button type="button" class="btn btn-outline-info d-flex align-items-center gap-1" data-bs-toggle="modal" data-bs-target="#modalAyuda">
                    <i class="bi bi-question-circle"></i> Ayuda e Instructivo
                </button>
            </div>
        </div>
    </header>

    <div class="container-fluid py-4 px-4">

        <!-- Banner Explicativo -->
        <div class="alert alert-primary border-primary border-opacity-25 bg-primary bg-opacity-10 d-flex align-items-center gap-3 mb-4 rounded-3">
            <i class="bi bi-info-circle-fill text-primary fs-4"></i>
            <div>
                <strong class="text-dark">Herramienta de Carga de Muestras:</strong>
                <span class="text-muted">Permite dar de alta y registrar el stock de muestras que ingresan directamente a una ubicación sin comprobante de depósito previo.</span>
            </div>
        </div>

        <!-- Carga de Datos -->
        <div class="row g-4">
            <!-- Columna Pegado -->
            <div class="col-lg-8">
                <div class="app-card h-100">
                    <div class="d-flex align-items-center justify-content-between mb-3">
                        <h5 class="fw-bold m-0"><i class="bi bi-clipboard-plus text-primary"></i> 1. Pegar Datos desde Excel</h5>
                        <span class="badge bg-light text-muted border">3 Columnas</span>
                    </div>
                    <p class="small text-muted mb-2">Copiá y pegá las 3 columnas sin encabezados: <code>Código de Ubicación</code>, <code>Código de Artículo</code> y <code>Cantidad</code>.</p>
                    <textarea id="datos-pegados" class="form-control font-monospace small mb-3" rows="8" placeholder="R1001A01&#9;X012345&#9;1&#10;P0401001&#9;X098765&#9;2"></textarea>
                    
                    <div class="d-flex gap-2">
                        <button type="button" id="btn-previsualizar" class="btn btn-primary d-flex align-items-center gap-2">
                            <i class="bi bi-eye-fill"></i> Previsualizar Datos
                        </button>
                        <button type="button" class="btn btn-outline-secondary" onclick="document.getElementById('datos-pegados').value = '';">
                            <i class="bi bi-trash"></i> Limpiar
                        </button>
                    </div>
                </div>
            </div>

            <!-- Columna Archivo XLSX -->
            <div class="col-lg-4">
                <div class="app-card h-100 d-flex flex-column justify-content-between">
                    <div>
                        <h5 class="fw-bold mb-3"><i class="bi bi-file-earmark-spreadsheet text-success"></i> 2. Subir Archivo Excel</h5>
                        <p class="small text-muted mb-3">Podés subir directamente un archivo <code>.xlsx</code> con el mismo formato de 3 columnas sin encabezados.</p>
                        <input type="file" id="archivo-xlsx" class="form-control form-control-sm mb-3" accept=".xlsx">
                    </div>

                    <div class="d-flex flex-column gap-2">
                        <button type="button" id="btn-subir-archivo" class="btn btn-outline-primary btn-sm d-flex align-items-center justify-content-center gap-2">
                            <i class="bi bi-upload"></i> Cargar y Previsualizar
                        </button>
                        <a href="assets/PlantillaAltaMuestrasArticulos.xlsx" download="PlantillaAltaMuestrasArticulos.xlsx" class="btn btn-outline-secondary btn-sm d-flex align-items-center justify-content-center gap-2">
                            <i class="bi bi-download"></i> Descargar Plantilla Ejemplo
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <!-- Vista Previa -->
        <div id="seccion-preview" class="app-card mt-4" style="display:none;">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
                <div class="d-flex align-items-center gap-3">
                    <h5 class="fw-bold m-0"><i class="bi bi-table text-primary"></i> Vista Previa de Muestras</h5>
                    <span id="badge-contador" class="badge bg-primary rounded-pill px-3 py-2">0 filas</span>
                    <span id="badge-unidades" class="badge bg-secondary rounded-pill px-3 py-2">0 unidades</span>
                </div>

                <div class="d-flex gap-2">
                    <button type="button" id="btn-importar" class="btn btn-primary fw-bold d-flex align-items-center gap-2 px-3 py-2">
                        <i class="bi bi-box-arrow-in-down fs-5"></i> Confirmar e Importar
                    </button>
                    <button type="button" id="btn-ejecutar" class="btn btn-success fw-bold align-items-center gap-2 px-3 py-2" style="display:none;">
                        <i class="bi bi-play-circle fs-5"></i> Ejecutar Alta de Muestras
                    </button>
                </div>
            </div>

            <div class="table-responsive border rounded-3">
                <table class="table table-hover table-custom align-middle mb-0" id="tabla-preview">
                    <thead>
                        <tr>
                            <th style="width: 50px;">#</th>
                            <th>Código de Ubicación</th>
                            <th>Código de Artículo</th>
                            <th class="text-center" style="width: 150px;">Cantidad</th>
                            <th class="text-center" style="width: 100px;">Estado</th>
                            <th class="text-center" style="width: 60px;">Quitar</th>
                        </tr>
                    </thead>
                    <tbody id="tbody-preview">
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Resultados de Ejecución -->
        <div id="seccion-resultados" class="app-card mt-4" style="display:none;">
            <h5 class="fw-bold mb-3"><i class="bi bi-check2-all text-success"></i> Resultado del Proceso</h5>
            
            <div id="alertas-resultado"></div>

            <!-- Filas Procesadas -->
            <div id="bloque-procesadas" class="mt-4" style="display:none;">
                <h6 class="fw-bold text-success"><i class="bi bi-check-circle-fill"></i> Filas Procesadas con Éxito</h6>
                <div class="table-responsive border rounded-3">
                    <table class="table table-sm table-striped align-middle mb-0" id="tabla-procesadas">
                        <thead class="table-light">
                            <tr>
                                <th>Ubicación</th>
                                <th>Artículo</th>
                                <th class="text-center">Cantidad</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>

            <!-- Filas Omitidas por Falta de Stock -->
            <div id="bloque-omitidas" class="mt-4" style="display:none;">
                <div class="alert alert-warning d-flex align-items-center gap-2 mb-2">
                    <i class="bi bi-exclamation-triangle-fill fs-5"></i>
                    <div>
                        <strong id="contador-omitidas">0</strong> artículos fueron omitidos por no contar con saldo previo para ajuste inverso.
                    </div>
                </div>
                <div class="table-responsive border rounded-3">
                    <table class="table table-sm table-striped align-middle mb-0" id="tabla-omitidas">
                        <thead class="table-light">
                            <tr>
                                <th>Ubicación</th>
                                <th>Artículo</th>
                                <th class="text-center">Cantidad</th>
                                <th>Estado</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>

            <!-- Filas con Error Bloqueante -->
            <div id="bloque-errores" class="mt-4" style="display:none;">
                <h6 class="fw-bold text-danger"><i class="bi bi-x-circle-fill"></i> Errores de Validación</h6>
                <div class="table-responsive border rounded-3">
                    <table class="table table-sm table-striped align-middle mb-0" id="tabla-errores">
                        <thead class="table-light">
                            <tr>
                                <th>Ubicación</th>
                                <th>Artículo</th>
                                <th class="text-center">Cantidad</th>
                                <th>Motivo del Error</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>

    </div>

    <!-- Modal de Ayuda -->
    <div class="modal fade" id="modalAyuda" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title fw-bold"><i class="bi bi-question-circle text-primary"></i> Instructivo: Alta de Muestras de Artículos</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                </div>
                <div class="modal-body">
                    <p>Esta herramienta registra el <strong>alta de muestras de artículos</strong> que llegan sin depósito de origen formal (por ejemplo, muestras aportadas por directivos, compras de prueba o desarrollo): suma esa cantidad como stock en la ubicación indicada.</p>

                    <h6 class="fw-bold mt-3"><i class="bi bi-list-ol text-primary"></i> Pasos para la carga</h6>
                    <ol class="small text-muted">
                        <li>En Excel, armá una lista con 3 columnas <strong>sin encabezados</strong>: <code>Código de Ubicación</code>, <code>Código de Artículo</code> y <code>Cantidad</code>.</li>
                        <li>Copiá esas celdas desde Excel (Ctrl+C).</li>
                        <li>Pegalas en el cuadro de texto y hacé clic en <strong>Previsualizar Datos</strong>.</li>
                        <li>Revisá que no haya filas en rojo. Si todo es correcto, hacé clic en <strong>Confirmar e Importar</strong>.</li>
                        <li>Finalmente hacé clic en <strong>Ejecutar Alta de Muestras</strong> para aplicar el ajuste definitivo de stock en Tango.</li>
                    </ol>

                    <div class="alert alert-warning small mt-3">
                        <i class="bi bi-shield-exclamation"></i>
                        <strong>Importante:</strong> El paso de ejecución mueve stock real. Si algún código de artículo o ubicación no existe en el sistema, la operación no se aplicará para evitar inconsistencias.
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Scripts -->
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>

    <script>
        let filasCargadas = [];
        // true solo cuando las filas que están en pantalla se importaron a la base.
        // Cualquier cambio en la vista previa lo vuelve a false: así no se ejecuta con datos viejos.
        let loteImportado = false;

        function escapeHtml(s) {
            return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }

        // Lee la respuesta como texto y la parsea; si no es JSON (p.ej. error fatal de PHP o timeout)
        // lanza un error con el contenido real para poder mostrarlo.
        async function leerJson(res) {
            // fetch con redirect:'manual' → una redirección (al login) llega como 'opaqueredirect'.
            if (res.type === 'opaqueredirect') {
                const e = new Error('Tu sesión expiró. Iniciá sesión de nuevo y volvé a esta pantalla.');
                e.auth = true;
                throw e;
            }
            const texto = await res.text();
            try {
                return JSON.parse(texto);
            } catch (e) {
                const limpio = texto.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                throw new Error(`Respuesta inválida del servidor (HTTP ${res.status}): ${limpio.substring(0, 500) || 'respuesta vacía'}`);
            }
        }

        // Previsualizar texto pegado
        document.getElementById('btn-previsualizar').addEventListener('click', function() {
            const raw = document.getElementById('datos-pegados').value.trim();
            if (!raw) {
                Swal.fire('Atención', 'Pegá datos desde Excel antes de previsualizar.', 'warning');
                return;
            }

            const lineas = raw.split(/\r?\n/);
            const nuevas = [];

            lineas.forEach(lin => {
                const cols = lin.split('\t').map(c => c.trim());
                if (cols.length < 3) return;

                const ubic = cols[0].toUpperCase();
                const art = cols[1].toUpperCase();
                const cant = parseInt(cols[2]) || 0;

                nuevas.push({ ubic: ubic, art: art, cant: cant, error: (cant <= 0) ? 'Cantidad inválida' : null });
            });

            if (nuevas.length === 0) {
                Swal.fire('Error', 'No se pudieron detectar filas con 3 columnas.', 'error');
                return;
            }

            filasCargadas = nuevas;
            renderTabla();
        });

        // Subir y parsear XLSX
        document.getElementById('btn-subir-archivo').addEventListener('click', function() {
            const fileInput = document.getElementById('archivo-xlsx');
            if (!fileInput.files || fileInput.files.length === 0) {
                Swal.fire('Atención', 'Seleccioná un archivo .xlsx primero.', 'warning');
                return;
            }

            const reader = new FileReader();
            reader.onload = function(e) {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: false });

                const nuevas = [];
                rows.forEach(r => {
                    if (!r || r.length < 3) return;
                    if (r.every(c => !c || String(c).trim() === '')) return;

                    const ubic = String(r[0] || '').trim().toUpperCase();
                    const art = String(r[1] || '').trim().toUpperCase();
                    const cant = parseInt(r[2]) || 0;

                    nuevas.push({ ubic: ubic, art: art, cant: cant, error: (cant <= 0) ? 'Cantidad inválida' : null });
                });

                if (nuevas.length === 0) {
                    Swal.fire('Error', 'No se encontraron filas válidas en el archivo.', 'error');
                    return;
                }

                filasCargadas = nuevas;
                renderTabla();
                Swal.fire('Éxito', `Se cargaron ${nuevas.length} filas desde el archivo.`, 'success');
            };
            reader.readAsArrayBuffer(fileInput.files[0]);
        });

        function renderTabla() {
            const sec = document.getElementById('seccion-preview');
            const tbody = document.getElementById('tbody-preview');
            const badgeCount = document.getElementById('badge-contador');
            const badgeUnits = document.getElementById('badge-unidades');

            if (filasCargadas.length === 0) {
                sec.style.display = 'none';
                return;
            }

            sec.style.display = 'block';
            tbody.innerHTML = '';

            let totalUnidades = 0;

            filasCargadas.forEach((f, idx) => {
                totalUnidades += f.cant;
                const tr = document.createElement('tr');
                if (f.error) tr.className = 'row-invalid';

                tr.innerHTML = `
                    <td class="text-muted fw-bold">${idx + 1}</td>
                    <td class="font-monospace fw-bold">${f.ubic}</td>
                    <td><strong>${f.art}</strong></td>
                    <td class="text-center fw-bold text-success">+${f.cant}</td>
                    <td class="text-center">
                        ${f.error ? `<span class="badge bg-danger">${f.error}</span>` : '<span class="badge bg-success">Listo</span>'}
                    </td>
                    <td class="text-center">
                        <button type="button" class="btn btn-outline-danger btn-sm p-1 px-2" onclick="quitarFila(${idx})">
                            <i class="bi bi-x-lg"></i>
                        </button>
                    </td>`;
                tbody.appendChild(tr);
            });

            badgeCount.textContent = `${filasCargadas.length} filas`;
            badgeUnits.textContent = `${totalUnidades} unidades`;

            loteImportado = false;
            document.getElementById('btn-ejecutar').style.display = 'none';
            document.getElementById('seccion-resultados').style.display = 'none';
        }

        window.quitarFila = function(idx) {
            filasCargadas.splice(idx, 1);
            renderTabla();
        };

        // Confirmar e Importar
        document.getElementById('btn-importar').addEventListener('click', async function() {
            if (filasCargadas.length === 0) return;

            const payloadFilas = filasCargadas.map(f => [f.ubic, f.art, f.cant]);

            Swal.fire({
                title: 'Importando filas...',
                text: 'Cargando datos temporales en el sistema',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            try {
                const res = await fetch('controller/muestras_ajax.php?accion=importar', {
                    method: 'POST',
                    redirect: 'manual',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filas: payloadFilas })
                });
                const data = await leerJson(res);
                Swal.close();

                if (data.ok) {
                    // Lote nuevo: el resultado de una ejecución anterior ya no aplica.
                    localStorage.removeItem('altaMuestras.jobId');
                    loteImportado = true;
                    document.getElementById('seccion-resultados').style.display = 'none';
                    document.getElementById('btn-ejecutar').style.display = 'inline-flex';
                    document.getElementById('btn-ejecutar').disabled = false;
                    Swal.fire('¡Datos Importados!', `Se importaron y verificaron ${data.importadas} filas en la base (${data.hora || ''}). Ahora podés presionar "Ejecutar Alta de Muestras".`, 'success');
                } else {
                    Swal.fire('Error al importar', data.errores ? data.errores.join('<br>') : (data.error || 'Error desconocido'), 'error');
                }
            } catch (err) {
                Swal.fire('Error al importar', escapeHtml(err.message || 'No se pudo conectar con el servidor.'), 'error');
            }
        });

        // Ejecutar Alta de Muestras
        const JOB_KEY = 'altaMuestras.jobId';

        document.getElementById('btn-ejecutar').addEventListener('click', function() {
            if (!loteImportado) {
                Swal.fire('Primero importá los datos',
                    'Lo que ves en la vista previa todavía no está cargado en la base. Presioná "Confirmar e Importar" y después ejecutá.',
                    'warning');
                return;
            }
            Swal.fire({
                title: '¿Confirmar ejecución de alta de muestras?',
                text: 'Esta acción aplicará el ajuste real de stock en el sistema.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, aplicar ajuste',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#10b981'
            }).then(async (result) => {
                if (!result.isConfirmed) return;

                mostrarProcesando('Ejecutando procedimiento de recodificación y ajuste.');

                try {
                    const res = await fetch('controller/muestras_ajax.php?accion=ejecutar', {
                        method: 'POST',
                        redirect: 'manual'
                    });
                    const inicio = await leerJson(res);
                    if (inicio.status === 'auth') {
                        const e = new Error(inicio.error); e.auth = true; throw e;
                    }
                    if (!inicio.jobId) {
                        throw new Error(inicio.error || 'El servidor no devolvió el identificador de la ejecución.');
                    }
                    if (!inicio.ok && inicio.error) {
                        // Ya había una ejecución en curso: seguimos esa.
                        mostrarProcesando(escapeHtml(inicio.error));
                    }
                    await seguirJob(inicio.jobId);
                } catch (err) {
                    mostrarErrorGeneral(err);
                }
            });
        });

        function mostrarProcesando(texto) {
            Swal.fire({
                title: 'Procesando ajuste...',
                html: texto + '<br><small class="text-muted">Con lotes grandes puede tardar varios minutos. No cierres esta pestaña.</small><br><small id="swal-tiempo" class="text-muted"></small>',
                allowOutsideClick: false,
                showConfirmButton: false,
                didOpen: () => Swal.showLoading()
            });
        }

        // Sigue una ejecución en segundo plano hasta que termina y muestra el resultado.
        async function seguirJob(jobId, retomada = false) {
            // Se guarda para poder retomarla si la página se recarga o la sesión expira.
            localStorage.setItem(JOB_KEY, jobId);
            const btnEjec = document.getElementById('btn-ejecutar');
            const btnImp = document.getElementById('btn-importar');
            btnEjec.disabled = true;
            btnImp.disabled = true;

            let data;
            try {
                data = await esperarResultado(jobId);
            } catch (err) {
                btnImp.disabled = false;
                throw err; // el jobId queda guardado: se retoma al volver a la pantalla
            }
            btnImp.disabled = false;
            localStorage.removeItem(JOB_KEY);

            Swal.close();
            // Ya se ejecutó: para volver a ejecutar hay que importar de nuevo (evita duplicar el ajuste).
            loteImportado = false;
            btnEjec.style.display = 'none';
            btnEjec.disabled = false;
            mostrarResultado(data, retomada);
        }

        function mostrarResultado(data, retomada = false) {
            const secRes = document.getElementById('seccion-resultados');
            const alertasDiv = document.getElementById('alertas-resultado');
            secRes.style.display = 'block';
            ['bloque-procesadas', 'bloque-omitidas', 'bloque-errores'].forEach(id => document.getElementById(id).style.display = 'none');

            // Identificar a qué ejecución corresponde el resultado (evita confundirlo con un lote nuevo).
            const hora = data.inicio ? data.inicio.substring(11, 16) : '';
            const cabecera = retomada
                ? `<div class="alert alert-info small mb-2"><i class="bi bi-clock-history"></i> Este es el resultado de una <strong>ejecución anterior</strong>${hora ? ` (iniciada a las ${hora})` : ''}, recuperado al abrir la pantalla. Si corregiste datos, volvé a importarlos.</div>`
                : (hora ? `<div class="text-muted small mb-2"><i class="bi bi-clock"></i> Ejecución iniciada a las ${hora}</div>` : '');

            if (data.ok) {
                alertasDiv.innerHTML = cabecera + `
                    <div class="alert alert-success">
                        <h5 class="fw-bold mb-1"><i class="bi bi-check-circle-fill"></i> ¡Alta de Muestras Ejecutada con Éxito!</h5>
                        <p class="mb-0 small">Los movimientos fueron aplicados correctamente al inventario.</p>
                    </div>`;

                if (data.filas_procesadas && data.filas_procesadas.length > 0) {
                    const tbodyProc = document.querySelector('#tabla-procesadas tbody');
                    tbodyProc.innerHTML = data.filas_procesadas.map(p => `
                        <tr>
                            <td class="font-monospace">${escapeHtml(p.CodigoUbicacion)}</td>
                            <td><strong>${escapeHtml(p.CodigoArticulo)}</strong></td>
                            <td class="text-center text-success fw-bold">+${escapeHtml(p.CantidadAjuste)}</td>
                        </tr>`).join('');
                    document.getElementById('bloque-procesadas').style.display = 'block';
                }

                mostrarOmitidas(data.filas_omitidas);
                Swal.fire('¡Éxito!', 'Ajuste de muestras completado con éxito.', 'success');
                return;
            }

            const motivo = data.error
                ? escapeHtml(data.error)
                : 'Se encontraron errores en los datos que impiden realizar el movimiento.';
            alertasDiv.innerHTML = cabecera + `
                <div class="alert alert-danger">
                    <h5 class="fw-bold mb-1"><i class="bi bi-x-circle-fill"></i> El lote no pudo ser aplicado</h5>
                    <p class="mb-0 small" style="white-space:pre-wrap;">${motivo}</p>
                </div>`;

            mostrarOmitidas(data.filas_omitidas);

            if (data.resultado_filas && data.resultado_filas.length > 0) {
                const tbodyErr = document.querySelector('#tabla-errores tbody');
                tbodyErr.innerHTML = data.resultado_filas.map(e => `
                    <tr>
                        <td class="font-monospace">${escapeHtml(e.CodigoUbicacion)}</td>
                        <td><strong>${escapeHtml(e.CodigoArticulo)}</strong></td>
                        <td class="text-center">${escapeHtml(e.CantidadAjuste)}</td>
                        <td class="text-danger fw-bold">${escapeHtml(e.Resultado)}</td>
                    </tr>`).join('');
                document.getElementById('bloque-errores').style.display = 'block';
            }

            Swal.fire('Errores detectados', motivo, 'error');
        }

        function mostrarErrorGeneral(err) {
            const titulo = err.auth ? 'Sesión expirada' : 'Ocurrió un error al procesar el alta';
            let detalle = err.message || 'Error desconocido.';
            if (err.auth && localStorage.getItem(JOB_KEY)) {
                detalle += ' El ajuste sigue corriendo en el servidor: cuando vuelvas a entrar a esta pantalla se mostrará su resultado. No lo ejecutes de nuevo.';
            }
            document.getElementById('seccion-resultados').style.display = 'block';
            document.getElementById('alertas-resultado').innerHTML = `
                <div class="alert ${err.auth ? 'alert-warning' : 'alert-danger'}">
                    <h5 class="fw-bold mb-1"><i class="bi bi-x-circle-fill"></i> ${titulo}</h5>
                    <p class="mb-0 small" style="white-space:pre-wrap;">${escapeHtml(detalle)}</p>
                </div>`;
            Swal.fire({
                title: titulo,
                text: detalle,
                icon: err.auth ? 'warning' : 'error',
                confirmButtonText: err.auth ? 'Ir a iniciar sesión' : 'Aceptar'
            }).then(r => {
                if (err.auth && r.isConfirmed) {
                    window.location.href = '/sistemas/login.php?next=' + encodeURIComponent(window.location.pathname);
                }
            });
        }

        // Consulta el estado de la ejecución en segundo plano hasta que termine.
        async function esperarResultado(jobId) {
            const desde = Date.now();
            let fallosSeguidos = 0;
            while (true) {
                await new Promise(r => setTimeout(r, 4000));
                const seg = Math.round((Date.now() - desde) / 1000);
                const lbl = document.getElementById('swal-tiempo');
                if (lbl) lbl.textContent = `Tiempo transcurrido: ${Math.floor(seg / 60)}m ${seg % 60}s`;

                let estado;
                try {
                    const res = await fetch(`controller/muestras_ajax.php?accion=estado&jobId=${encodeURIComponent(jobId)}`,
                        { cache: 'no-store', redirect: 'manual' });
                    estado = await leerJson(res);
                    fallosSeguidos = 0;
                } catch (e) {
                    if (e.auth) throw e; // sesión expirada: reintentar no sirve
                    // Un corte puntual (504, red) no significa que el ajuste falló: seguimos preguntando.
                    if (++fallosSeguidos >= 10) {
                        throw new Error('Se perdió la comunicación con el servidor mientras se ejecutaba el ajuste. ' +
                            'El proceso puede haber terminado igual: recargá esta pantalla para ver el resultado antes de reintentar. Detalle: ' + e.message);
                    }
                    continue;
                }

                if (estado.status === 'auth') {
                    const e = new Error(estado.error); e.auth = true; throw e;
                }
                if (estado.status === 'complete') return { ...estado.resultado, inicio: estado.inicio };
                if (estado.status === 'error') return { ok: false, error: estado.error, inicio: estado.inicio };
            }
        }

        // Al abrir la pantalla: si quedó una ejecución sin ver su resultado, retomarla.
        (async function retomarJobPendiente() {
            const jobId = localStorage.getItem(JOB_KEY);
            if (!jobId) return;
            mostrarProcesando('Retomando la última ejecución del alta de muestras.');
            try {
                await seguirJob(jobId, true);
            } catch (err) {
                // El jobId queda guardado: si el servidor ya no conoce la ejecución, el estado vuelve
                // como 'error' (no como excepción) y seguirJob lo borra.
                mostrarErrorGeneral(err);
            }
        })();

        function mostrarOmitidas(filas) {
            if (!filas || filas.length === 0) return;
            const bOmit = document.getElementById('bloque-omitidas');
            document.getElementById('contador-omitidas').textContent = filas.length;
            const tbodyOmit = document.querySelector('#tabla-omitidas tbody');
            tbodyOmit.innerHTML = '';
            filas.forEach(o => {
                tbodyOmit.innerHTML += `
                    <tr>
                        <td class="font-monospace">${escapeHtml(o.CodigoUbicacion)}</td>
                        <td><strong>${escapeHtml(o.CodigoArticulo)}</strong></td>
                        <td class="text-center">${escapeHtml(o.CantidadAjuste)}</td>
                        <td><span class="badge bg-warning text-dark">${escapeHtml(o.Resultado)}</span></td>
                    </tr>`;
            });
            bOmit.style.display = 'block';
        }
    </script>
</body>
</html>
