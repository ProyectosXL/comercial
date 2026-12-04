<?php
header('Content-Type: application/json; charset=utf-8');
require_once 'conexion.php';
require_once 'orden_locales_helper.php';

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($metodo === 'GET') {
    // Obtener locales habilitados ordenados según configuración actual en BD
    $connLocales = getConexionLocales();
    $sqlHab = "SELECT NRO_SUCURSAL FROM SUCURSALES_LAKERS WHERE HABILITADO = 1";
    $stmtHab = sqlsrv_query($connLocales, $sqlHab);

    $habilitados = [];
    if ($stmtHab) {
        while ($row = sqlsrv_fetch_array($stmtHab, SQLSRV_FETCH_ASSOC)) {
            $habilitados[] = intval($row['NRO_SUCURSAL']);
        }
        sqlsrv_free_stmt($stmtHab);
    }
    sqlsrv_close($connLocales);

    $connCorp = getConexionCorp();
    $sql = "SELECT ID_DEPARTAMENTO, DESC_DEPARTAMENTO, COD_DEPARTAMENTO FROM DEPARTAMENTO ORDER BY DESC_DEPARTAMENTO ASC";
    $stmt = sqlsrv_query($connCorp, $sql);

    $excluidos = ['LOGISTICA', 'COMERCIALIZACION', 'ADMINISTRACION', 'FABRICA', 'AREAS TRANSVERSALES', 'SUPPLY CHAIN'];
    $sucursales = [];

    if ($stmt) {
        while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            $nombre = trim($row['DESC_DEPARTAMENTO']);
            if (in_array($nombre, $excluidos)) {
                continue;
            }
            $codigo = $row['COD_DEPARTAMENTO'];
            $nroReal = intval(str_ireplace('LOC', '', $codigo));
            if (stripos($nombre, 'UNICENTER') !== false) {
                $nroReal = 2;
            }
            if (in_array($nroReal, $habilitados)) {
                $descUtf8 = mb_detect_encoding($nombre, 'UTF-8', true) ? $nombre : utf8_encode($nombre);
                $sucursales[] = [
                    'NRO_SUCURSAL' => intval($row['ID_DEPARTAMENTO']),
                    'DESC_SUCURSAL' => $descUtf8
                ];
            }
        }
        sqlsrv_free_stmt($stmt);
    }
    sqlsrv_close($connCorp);

    ordenarListaSucursales($sucursales, 'NRO_SUCURSAL', 'DESC_SUCURSAL', false);

    // Adjuntar posición 1..N
    foreach ($sucursales as $idx => &$suc) {
        $suc['ORDEN'] = $idx + 1;
    }
    unset($suc);

    echo json_encode([
        'status' => 'ok',
        'locales' => $sucursales
    ]);
    exit;
}

if ($metodo === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Datos JSON inválidos.']);
        exit;
    }

    $accion = $input['accion'] ?? 'guardar_orden_locales';
    if ($accion !== 'guardar_orden_locales') {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Acción no reconocida.']);
        exit;
    }

    $ordenLista = $input['orden'] ?? [];
    if (!is_array($ordenLista) || empty($ordenLista)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'La lista de orden de locales está vacía.']);
        exit;
    }

    // Deduplicar y sanitizar IDs
    $idsLimpios = [];
    foreach ($ordenLista as $rawId) {
        $id = intval($rawId);
        if ($id > 0 && !in_array($id, $idsLimpios, true)) {
            $idsLimpios[] = $id;
        }
    }

    if (empty($idsLimpios)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'No se recibieron sucursales válidas.']);
        exit;
    }

    $conn = getConexionSistemas();
    if ($conn === false) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'No se pudo conectar a la base de datos de Sistemas.']);
        exit;
    }

    if (sqlsrv_begin_transaction($conn) === false) {
        sqlsrv_close($conn);
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Error al iniciar la transacción.']);
        exit;
    }

    try {
        $stmtDel = sqlsrv_query($conn, "DELETE FROM dbo.FP_HORARIOS_ORDEN_LOCALES");
        if ($stmtDel === false) {
            throw new Exception('Error al limpiar el orden anterior: ' . print_r(sqlsrv_errors(), true));
        }

        $sqlIns = "INSERT INTO dbo.FP_HORARIOS_ORDEN_LOCALES (NRO_SUCURSAL, ORDEN, MODIFICADO_POR, FECHA_MODIFICACION) VALUES (?, ?, ?, GETDATE())";
        $posicion = 1;
        foreach ($idsLimpios as $idSuc) {
            $stmtIns = sqlsrv_query($conn, $sqlIns, [$idSuc, $posicion, 'CONFIG_UI']);
            if ($stmtIns === false) {
                throw new Exception('Error al guardar el local ' . $idSuc . ': ' . print_r(sqlsrv_errors(), true));
            }
            $posicion++;
        }

        sqlsrv_commit($conn);
        sqlsrv_close($conn);

        echo json_encode([
            'status' => 'ok',
            'message' => 'Orden de locales guardado correctamente. Ya aplica en todos los desplegables del sistema.',
            'total' => count($idsLimpios)
        ]);
    } catch (Exception $e) {
        sqlsrv_rollback($conn);
        sqlsrv_close($conn);
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}

http_response_code(405);
echo json_encode(['status' => 'error', 'message' => 'Método no permitido.']);
?>
