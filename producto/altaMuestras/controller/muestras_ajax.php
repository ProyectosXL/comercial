<?php
header('Content-Type: application/json; charset=utf-8');

// Lotes grandes (cientos de filas) pueden superar el max_execution_time por defecto.
set_time_limit(0);
ignore_user_abort(true);

// Directorio de estado de las ejecuciones en segundo plano.
define('AM_DIR_JOBS', sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'altaMuestras');
define('AM_LOCK_FILE', AM_DIR_JOBS . DIRECTORY_SEPARATOR . 'en_curso.lock');
define('AM_LOCK_VENCE_SEG', 3600); // un lock más viejo que esto se considera abandonado

// Archivo de estado del job en curso (si la ejecución ya pasó a segundo plano).
$GLOBALS['am_job_file'] = null;

// Si PHP muere con un error fatal (memoria, etc.) informar igual el motivo:
// al navegador si todavía está esperando, o en el archivo de estado del job si corre en segundo plano.
register_shutdown_function(function () {
    $e = error_get_last();
    if (!$e || !in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) return;

    $msg = 'Error fatal en el servidor: ' . $e['message'] . ' (' . basename($e['file']) . ':' . $e['line'] . ')';
    if (!empty($GLOBALS['am_job_file'])) {
        am_guardar_estado($GLOBALS['am_job_file'], ['status' => 'error', 'error' => $msg]);
        am_liberar_lock();
    } else {
        if (ob_get_length()) ob_clean();
        echo json_encode(['ok' => false, 'error' => $msg]);
    }
});

function am_job_file($jobId) {
    return AM_DIR_JOBS . DIRECTORY_SEPARATOR . $jobId . '.json';
}

function am_guardar_estado($file, array $estado) {
    $estado['actualizado'] = date('Y-m-d H:i:s');
    file_put_contents($file, json_encode($estado), LOCK_EX);
}

/** Devuelve el jobId en curso, o null si no hay ninguno (o el lock está vencido). */
function am_job_en_curso() {
    if (!file_exists(AM_LOCK_FILE)) return null;
    if (time() - filemtime(AM_LOCK_FILE) > AM_LOCK_VENCE_SEG) {
        @unlink(AM_LOCK_FILE);
        return null;
    }
    return trim((string)@file_get_contents(AM_LOCK_FILE)) ?: null;
}

function am_liberar_lock() {
    @unlink(AM_LOCK_FILE);
}

/** Envía la respuesta al navegador y cierra la conexión, dejando el script corriendo. */
function am_responder_y_seguir(array $respuesta) {
    if (ini_get('zlib.output_compression')) ini_set('zlib.output_compression', 'Off');
    $body = json_encode($respuesta);
    while (ob_get_level() > 0) ob_end_clean();
    header('Content-Type: application/json; charset=utf-8');
    header('Connection: close');
    header('Content-Length: ' . strlen($body));
    ob_start();
    echo $body;
    ob_end_flush();
    flush();
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
}

if (file_exists(__DIR__ . '/../../../../nodo/Class/bootstrap.php')) {
    require_once __DIR__ . '/../../../../nodo/Class/bootstrap.php';
} elseif (isset($_SERVER['DOCUMENT_ROOT']) && file_exists($_SERVER['DOCUMENT_ROOT'] . '/nodo/Class/bootstrap.php')) {
    require_once $_SERVER['DOCUMENT_ROOT'] . '/nodo/Class/bootstrap.php';
} else {
    require_once 'W:/nodo/Class/bootstrap.php';
}

require_once __DIR__ . '/../Class/AltaMuestras.php';

// En un endpoint AJAX no se usa Auth::exigir(): redirige a /sistemas/login.php, el fetch sigue la
// redirección y login.php DESTRUYE la sesión, con lo que todas las consultas siguientes también fallan.
if (!Auth::check()) {
    http_response_code(401);
    echo json_encode([
        'ok'     => false,
        'status' => 'auth',
        'error'  => 'Tu sesión expiró. Iniciá sesión de nuevo y volvé a esta pantalla.'
    ]);
    exit;
}

// Liberar la sesión: si no, las consultas de estado quedan bloqueadas mientras corre el ajuste.
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();

if (!is_dir(AM_DIR_JOBS)) @mkdir(AM_DIR_JOBS, 0777, true);

$accion = $_REQUEST['accion'] ?? '';
$service = new AltaMuestras();

try {
    switch ($accion) {
        case 'importar':
            if (am_job_en_curso()) {
                echo json_encode(['ok' => false, 'errores' => ['Hay un alta de muestras ejecutándose. Esperá a que termine antes de importar otro lote.']]);
                exit;
            }

            $input = json_decode(file_get_contents('php://input'), true);
            $filasCrudas = $input['filas'] ?? [];

            if (empty($filasCrudas)) {
                echo json_encode(['ok' => false, 'errores' => ['No se recibieron filas para importar.']]);
                exit;
            }

            $filasValidas = [];
            $errores = [];

            foreach ($filasCrudas as $indice => $fila) {
                $numFila = $indice + 1;
                if (count($fila) != 3) {
                    $errores[] = "Fila $numFila: se esperaban 3 columnas (Ubicación, Artículo, Cantidad), se recibieron " . count($fila) . ".";
                    continue;
                }

                $ubic = strtoupper(trim((string)$fila[0]));
                $art  = strtoupper(trim((string)$fila[1]));
                $cantStr = trim((string)$fila[2]);

                if ($ubic === '' || $art === '') {
                    $errores[] = "Fila $numFila: Ubicación y Artículo no pueden estar vacíos.";
                    continue;
                }

                if (!is_numeric($cantStr)) {
                    $errores[] = "Fila $numFila: la Cantidad \"$cantStr\" no es un número entero.";
                    continue;
                }

                $cant = (int)$cantStr;
                $filasValidas[] = [$ubic, $art, $cant];
            }

            if (!empty($errores)) {
                echo json_encode(['ok' => false, 'errores' => $errores]);
                exit;
            }

            $service->truncarTablas();
            $service->insertarFilas($filasValidas);

            // Verificar que lo que quedó en la tabla es exactamente lo que se envió.
            $enTabla = $service->contarFilas();
            if ($enTabla !== count($filasValidas)) {
                echo json_encode(['ok' => false, 'errores' => [
                    "La importación no quedó completa: se enviaron " . count($filasValidas) . " filas y en la tabla hay $enTabla. Volvé a importar."
                ]]);
                exit;
            }

            echo json_encode([
                'ok'         => true,
                'importadas' => $enTabla,
                'hora'       => date('H:i:s')
            ]);
            break;

        case 'ejecutar':
            // El SP puede tardar más que el timeout del proxy (nginx → 504), así que se
            // responde enseguida con un jobId y el ajuste sigue en segundo plano.
            $enCurso = am_job_en_curso();
            if ($enCurso) {
                echo json_encode([
                    'ok'    => false,
                    'jobId' => $enCurso,
                    'error' => 'Ya hay un alta de muestras ejecutándose. Se muestra su progreso.'
                ]);
                exit;
            }

            $jobId = 'am_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4));
            $jobFile = am_job_file($jobId);
            file_put_contents(AM_LOCK_FILE, $jobId, LOCK_EX);
            $inicio = date('Y-m-d H:i:s');
            am_guardar_estado($jobFile, ['status' => 'processing', 'inicio' => $inicio]);

            am_responder_y_seguir(['ok' => true, 'jobId' => $jobId]);

            // --- Desde acá corre en segundo plano ---
            $GLOBALS['am_job_file'] = $jobFile;
            try {
                $resultado = $service->ejecutarAjuste();
                am_guardar_estado($jobFile, [
                    'status'    => 'complete',
                    'inicio'    => $inicio,
                    'resultado' => array_merge(['ok' => $resultado['ejecutado']], $resultado)
                ]);
            } catch (Throwable $e) {
                am_guardar_estado($jobFile, ['status' => 'error', 'inicio' => $inicio, 'error' => $e->getMessage()]);
            }
            am_liberar_lock();
            $GLOBALS['am_job_file'] = null;
            exit;

        case 'estado':
            $jobId = $_GET['jobId'] ?? '';
            if (!preg_match('/^am_[0-9_]+_[0-9a-f]{8}$/', $jobId)) {
                echo json_encode(['status' => 'error', 'error' => 'Identificador de ejecución inválido.']);
                exit;
            }
            $jobFile = am_job_file($jobId);
            if (!file_exists($jobFile)) {
                echo json_encode(['status' => 'error', 'error' => 'No se encontró la ejecución solicitada.']);
                exit;
            }
            $estado = json_decode((string)file_get_contents($jobFile), true);
            if (!is_array($estado)) {
                // Archivo a medio escribir: el front vuelve a preguntar.
                echo json_encode(['status' => 'processing']);
                exit;
            }
            echo json_encode($estado);
            break;

        default:
            echo json_encode(['ok' => false, 'error' => 'Acción no especificada']);
            break;
    }
} catch (Throwable $e) {
    echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
}
