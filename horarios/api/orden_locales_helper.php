<?php
require_once __DIR__ . '/conexion.php';

/**
 * Normaliza nombres de sucursales (mayúsculas, sin tildes, sin espacios duplicados).
 */
function normalizarNombreLocalOrden($texto)
{
    $t = strtoupper(trim((string)$texto));
    $t = strtr($t, [
        'Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ñ' => 'N',
        'á' => 'A', 'é' => 'E', 'í' => 'I', 'ó' => 'O', 'ú' => 'U', 'ñ' => 'N'
    ]);
    return preg_replace('/\s+/', ' ', $t);
}

/**
 * Orden por defecto (fallback si la tabla FP_HORARIOS_ORDEN_LOCALES aún no tiene registros).
 */
function obtenerOrdenDefaultLocales()
{
    return [
        'ALTO PALERMO',
        'ABASTO',
        'UNICENTER',
        'SOLEIL',
        'DISTRITO ARCOS',
        'AVELLANEDA',
        'CABALLITO',
        'GURRUCHAGA',
        'DOT',
        'TORTUGAS',
        'TERRAZAS DE MAYO',
        'SOLAR DE LA ABADIA',
        'AL OESTE SHOPPING',
        'OESTE',
        'PARQUE BROWN',
        'SAN JUSTO',
        'ALTO ROSARIO',
        'PASEO DEL SIGLO',
        'PORTAL',
        'PASEO ALDREY',
        'MAR DEL PLATA'
    ];
}

/**
 * Obtiene el mapa [NRO_SUCURSAL => ORDEN] desde dbo.FP_HORARIOS_ORDEN_LOCALES en Sistemas.
 */
function obtenerMapaOrdenLocalesBD()
{
    $mapa = [];
    try {
        $conn = @getConexionSistemas();
        if (!$conn) {
            return $mapa;
        }
        $sql = "SELECT NRO_SUCURSAL, ORDEN FROM dbo.FP_HORARIOS_ORDEN_LOCALES";
        $stmt = @sqlsrv_query($conn, $sql);
        if ($stmt) {
            while ($row = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
                $mapa[intval($row['NRO_SUCURSAL'])] = intval($row['ORDEN']);
            }
            sqlsrv_free_stmt($stmt);
        }
        sqlsrv_close($conn);
    } catch (Exception $e) {
        // Fallback silencioso al orden por defecto si la tabla no existe o falla conexión
    }
    return $mapa;
}

/**
 * Ordena un array de sucursales usando la configuración guardada en BD
 * (y como respaldo el orden oficial por defecto + orden alfabético para locales nuevos).
 */
function ordenarListaSucursales(&$sucursales, $campoId = 'NRO_SUCURSAL', $campoNombre = 'DESC_SUCURSAL', $preservarClaves = false)
{
    if (empty($sucursales) || !is_array($sucursales)) {
        return;
    }

    $mapaBD = obtenerMapaOrdenLocalesBD();
    $tieneBD = !empty($mapaBD);
    $ordenDefault = obtenerOrdenDefaultLocales();

    $prioridadFallback = function ($nombre) use ($ordenDefault) {
        $norm = normalizarNombreLocalOrden($nombre);
        foreach ($ordenDefault as $idx => $clave) {
            if ($norm === $clave) {
                return $idx;
            }
        }
        foreach ($ordenDefault as $idx => $clave) {
            if (strpos($norm, $clave) === 0) {
                return $idx;
            }
        }
        return 9999;
    };

    $comparador = function ($a, $b) use ($mapaBD, $tieneBD, $campoId, $campoNombre, $prioridadFallback) {
        $idA = intval($a[$campoId] ?? 0);
        $idB = intval($b[$campoId] ?? 0);
        $nomA = $a[$campoNombre] ?? '';
        $nomB = $b[$campoNombre] ?? '';

        if ($tieneBD) {
            $pa = isset($mapaBD[$idA]) ? $mapaBD[$idA] : (100000 + $prioridadFallback($nomA));
            $pb = isset($mapaBD[$idB]) ? $mapaBD[$idB] : (100000 + $prioridadFallback($nomB));
        } else {
            $pa = $prioridadFallback($nomA);
            $pb = $prioridadFallback($nomB);
        }

        if ($pa !== $pb) {
            return $pa <=> $pb;
        }
        return strcmp(normalizarNombreLocalOrden($nomA), normalizarNombreLocalOrden($nomB));
    };

    if ($preservarClaves) {
        uasort($sucursales, $comparador);
    } else {
        usort($sucursales, $comparador);
    }
}
?>
