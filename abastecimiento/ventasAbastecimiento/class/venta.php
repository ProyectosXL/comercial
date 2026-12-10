
<?php

class Venta
{

    private function parsearItemsFiltro($valor) {
        if (empty($valor) || $valor === '%') {
            return [];
        }
        
        if (is_array($valor)) {
            $items = $valor;
        } else {
            $valorLimpio = trim($valor);
            if ($valorLimpio === '' || $valorLimpio === '%') {
                return [];
            }
            $items = str_getcsv($valorLimpio, ',', "'");
        }
        
        $limpios = [];
        foreach ($items as $item) {
            $item = trim($item, " \t\n\r\0\x0B'\"");
            if ($item !== '' && $item !== '%') {
                $limpios[] = $item;
            }
        }
        
        return $limpios;
    }

    private function formatearParaIn($valor) {
        $items = $this->parsearItemsFiltro($valor);
        if (empty($items)) {
            return '';
        }
        
        $limpios = [];
        foreach ($items as $item) {
            $itemEscaped = str_replace("'", "''", $item);
            $limpios[] = "'$itemEscaped'";
        }
        
        return implode(',', $limpios);
    }

    private function construirFiltroTipoSucursal($valor) {
        $items = $this->parsearItemsFiltro($valor);
        if (empty($items)) {
            return '';
        }

        $canalesSimples = [];
        $condiciones = [];

        foreach ($items as $item) {
            $itemUpper = strtoupper($item);
            if ($itemUpper === 'PROPIOS' || $itemUpper === 'LOCALES PROPIOS') {
                $canalesSimples['LOCALES PROPIOS'] = "'LOCALES PROPIOS'";
            } elseif ($itemUpper === 'FRANQUICIAS' || $itemUpper === 'FRANQUICIA') {
                $canalesSimples['FRANQUICIAS'] = "'FRANQUICIAS'";
            } elseif ($itemUpper === 'FRANQUICIAS_GA' || $itemUpper === 'FRANQUICIAS GA') {
                $canalesSimples['FRANQUICIAS GA'] = "'FRANQUICIAS GA'";
            } elseif ($itemUpper === 'CENTRAL') {
                $canalesSimples['CENTRAL'] = "'CENTRAL'";
            } elseif ($itemUpper === 'CENTRAL_MAYORISTAS' || $itemUpper === 'CENTRAL - MAYORISTAS') {
                $condiciones['CENTRAL_MAYORISTAS'] = "(V.CANAL = 'CENTRAL' AND V.DESC_SUCURSAL = 'MAYORISTAS')";
            } elseif ($itemUpper === 'CENTRAL_FRANQUICIAS' || $itemUpper === 'CENTRAL - FRANQUICIAS') {
                $condiciones['CENTRAL_FRANQUICIAS'] = "(V.CANAL = 'CENTRAL' AND V.DESC_SUCURSAL = 'FRANQUICIAS')";
            } elseif ($itemUpper === 'MAYORISTA' || $itemUpper === 'MAYORISTAS') {
                $canalesSimples['MAYORISTA'] = "'MAYORISTA'";
            } else {
                $itemEscaped = str_replace("'", "''", $item);
                $canalesSimples[$itemUpper] = "'$itemEscaped'";
            }
        }

        $partes = [];
        if (!empty($canalesSimples)) {
            $partes[] = "V.CANAL IN (" . implode(',', array_values($canalesSimples)) . ")";
        }
        foreach ($condiciones as $cond) {
            $partes[] = $cond;
        }

        return empty($partes) ? '' : " AND (" . implode(' OR ', $partes) . ") ";
    }

    /**
     * Ejecuta la consulta de ventas, opcionalmente desagregada por día y filtrada por búsqueda.
     */
    private function ejecutarConsultaVentas($rubro, $destino, $temporada, $desde, $hasta, $tipoSucursal = '', $porDia = false, $search = '')
    {
        if (session_status() == PHP_SESSION_NONE) {
            session_start();
        }

        $conexionPath = !empty($_SERVER['DOCUMENT_ROOT'])
            ? $_SERVER['DOCUMENT_ROOT'] . '/comercial/Class/Conexion.php'
            : dirname(__DIR__, 3) . '/Class/Conexion.php';
        require_once $conexionPath;

        $conexion = new Conexion();
        $esCentral = (!isset($_SESSION['entorno']) || $_SESSION['entorno'] == 'central');
        $cid_central = $conexion->conectar($esCentral ? 'power' : 'power_uy');

        if ($cid_central === false) {
            throw new Exception("Error al conectar a la base de datos: " . print_r(sqlsrv_errors(), true));
        }

        $maestroTable = $esCentral
            ? '[XL-LAKERBIS].[LOCALES_LAKERS].[dbo].[MAESTRO_DESTINOS]'
            : '[XL-LAKERBIS].[SUCURSALES_URUGUAY].[dbo].[MAESTRO_DESTINOS]';

        $desdeEscaped = str_replace("'", "''", (string)$desde);
        $hastaEscaped = str_replace("'", "''", (string)$hasta);
        $temporadaEscaped = str_replace("'", "''", (string)$temporada);

        $selectFecha = $porDia ? 'CAST(FECHA_VENTA AS DATE) AS FECHA_VENTA, ' : '';
        $groupFecha = $porDia ? 'CAST(FECHA_VENTA AS DATE), ' : '';
        $orderBy = $porDia ? ' ORDER BY CAST(FECHA_VENTA AS DATE) ASC, DESC_SUCURSAL ASC, ARTICULO ASC' : '';

        $sql = "SELECT {$selectFecha}DESC_SUCURSAL, CANAL, ARTICULO, DESCRIPCION, SUM(CANT_VEND) CANT_VEND, RUBRO, CATEGORIA, CATEGORIA_PADRE, TEMPORADA, DESTINO, LIQUIDACION, PRECIO FROM
         (
         SELECT V.FECHA_VENTA, V.DESC_SUCURSAL, V.CANAL, V.ARTICULO, V.DESCRIPCION, V.CANT_VEND, V.RUBRO, V.CATEGORIA, V.CATEGORIA_PADRE, V.TEMPORADA, V.DESTINO, M.LIQUIDACION, V.PRECIO
         FROM dbo.RO_VENTAS_COMERCIAL V
         LEFT JOIN $maestroTable M ON V.ARTICULO COLLATE Latin1_General_BIN = M.COD_ARTICU COLLATE Latin1_General_BIN
         WHERE V.FECHA_VENTA BETWEEN '$desdeEscaped' AND '$hastaEscaped' 
         AND V.TEMPORADA LIKE '%$temporadaEscaped'";

        $destinoIn = $this->formatearParaIn($destino);
        if ($destinoIn !== '') {
            $sql .= " AND V.DESTINO IN ($destinoIn) ";
        }

        $rubroIn = $this->formatearParaIn($rubro);
        if ($rubroIn !== '') {
            $sql .= " AND V.RUBRO IN ($rubroIn) ";
        }

        // Filtro por tipo de sucursal basado en la columna CANAL (y DESC_SUCURSAL para subcanales de CENTRAL)
        $sql .= $this->construirFiltroTipoSucursal($tipoSucursal);

        $searchTrimmed = trim((string)$search);
        if ($searchTrimmed !== '') {
            $searchEscaped = str_replace("'", "''", $searchTrimmed);
            $sql .= " AND (
                V.DESC_SUCURSAL LIKE '%$searchEscaped%'
                OR V.CANAL LIKE '%$searchEscaped%'
                OR V.ARTICULO LIKE '%$searchEscaped%'
                OR V.DESCRIPCION LIKE '%$searchEscaped%'
                OR V.RUBRO LIKE '%$searchEscaped%'
                OR V.CATEGORIA_PADRE LIKE '%$searchEscaped%'
                OR V.CATEGORIA LIKE '%$searchEscaped%'
                OR V.TEMPORADA LIKE '%$searchEscaped%'
                OR V.DESTINO LIKE '%$searchEscaped%'
                OR M.LIQUIDACION LIKE '%$searchEscaped%'
            ) ";
        }

        $sql .= "
                ) A
                GROUP BY {$groupFecha}DESC_SUCURSAL, CANAL, ARTICULO, DESCRIPCION, RUBRO, CATEGORIA, CATEGORIA_PADRE, TEMPORADA, DESTINO, LIQUIDACION, PRECIO{$orderBy}
        ";

        $stmt = sqlsrv_query($cid_central, $sql);

        if ($stmt === false) {
            $errors = sqlsrv_errors();
            error_log("SQL Error: " . print_r($errors, true));
            error_log("SQL Query: " . $sql);
            throw new Exception("Error en la consulta SQL: " . print_r($errors, true));
        }

        $rows = array();

        while ($v = sqlsrv_fetch_array($stmt, SQLSRV_FETCH_ASSOC)) {
            // Renombrar CANAL a TIPO_SUCURSAL para compatibilidad con el frontend
            $v['TIPO_SUCURSAL'] = $v['CANAL'];
            $rows[] = $v;
        }

        sqlsrv_free_stmt($stmt);

        return $rows;
    }

    public function traerVentas($rubro, $destino, $temporada, $desde, $hasta, $tipoSucursal = '')
    {
        return $this->ejecutarConsultaVentas($rubro, $destino, $temporada, $desde, $hasta, $tipoSucursal, false, '');
    }

    /**
     * Trae las ventas agrupadas por día, sucursal y artículo para la exportación Excel Día x Día.
     */
    public function traerVentasPorDia($rubro, $destino, $temporada, $desde, $hasta, $tipoSucursal = '', $search = '')
    {
        return $this->ejecutarConsultaVentas($rubro, $destino, $temporada, $desde, $hasta, $tipoSucursal, true, $search);
    }

}    
