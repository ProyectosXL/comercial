-- =============================================================================
-- dbo.EB_ActualizarTemAjusteRecodificacion  (versión optimizada)
--
-- Valida las filas de temAjusteRecodificacion antes del alta / recodificación.
-- La llama EB_RecodificacionV1.2 (y EB_Recodificacion) con INSERT @Errores EXEC.
--
-- Por qué se reescribió:
--   La versión original validaba fila por fila con ~5 consultas al servidor
--   vinculado XL-SALES por fila (~4 s/fila: 700 filas ≈ 48 min). Además, el
--   COLLATE sobre Articulo.Cod_Articulo impedía usar el índice remoto y traía
--   la tabla Articulo completa en cada fila. La conexión del cliente se cortaba
--   (TCP Provider: Timeout error [258]) y el INSERT…EXEC revertía todo.
--
-- Qué hace ahora (mismo resultado, de una sola vez):
--   1. Trae Ubicacion completa (≈2.400 filas) y sólo los Articulo del lote.
--   2. Valida contra Tango en una sola consulta.
--   3. Pide a XL-SALES las sumas de Movimientos por artículo/ubicación con
--      OPENQUERY, en tandas (la suma se hace del lado remoto: Movimientos tiene
--      ~3 millones de filas). No se usa INSERT…EXEC porque este SP ya se
--      ejecuta dentro de uno y no se pueden anidar.
--   4. Escribe en temAjusteRecodificacion los mismos campos y mensajes que la
--      versión original (los textos se conservan: el PHP busca
--      'La Cantidad en stock no es suficiente').
--
-- Diferencia de comportamiento (corrección de un bug): si un artículo existe en
-- Tango pero no en UbicacionesStockMvc, la versión original reutilizaba el
-- IdArticulo de la fila anterior (variable sin reiniciar dentro del WHILE).
-- Ahora esa fila se marca con 'Inválido  o No Existe en Base de Datos'.
--
-- Respaldo de la versión anterior: EB_ActualizarTemAjusteRecodificacion_ORIGINAL.sql
-- =============================================================================
CREATE OR ALTER PROCEDURE [dbo].[EB_ActualizarTemAjusteRecodificacion]
AS
BEGIN
    SET NOCOUNT ON;

--<<CALCULO  (desde acá hasta CALCULO>> sólo lee y llena tablas temporales)
    -- 1. Filas del lote, numeradas igual que la versión original (orden por id)
    CREATE TABLE #filas (
        id            INT PRIMARY KEY,
        fila          INT NOT NULL,
        cod_ub        VARCHAR(300) COLLATE Modern_Spanish_CI_AS NULL,
        cod_art       VARCHAR(300) COLLATE Modern_Spanish_CI_AS NULL,
        cant_ajuste   INT NULL,
        idU           INT NULL,
        idA           INT NULL,
        en_tango      BIT NOT NULL DEFAULT 0,
        cant_anterior INT NULL,
        valida        BIT NOT NULL DEFAULT 0,
        -- Misma collation que temAjusteRecodificacion.Resultado (si no, toma la de tempdb y
        -- el CASE del paso 7 falla por conflicto CI_AI / CI_AS).
        resultado     VARCHAR(300) COLLATE DATABASE_DEFAULT NULL
    );

    INSERT INTO #filas (id, fila, cod_ub, cod_art, cant_ajuste)
    SELECT id, ROW_NUMBER() OVER (ORDER BY id), CodigoUbicacion, CodigoArticulo, CantidadAjuste
    FROM temAjusteRecodificacion;

    -- 2. Ubicaciones (tabla chica: se trae completa en una sola consulta)
    CREATE TABLE #ubic (cod VARCHAR(300) COLLATE Modern_Spanish_CI_AS PRIMARY KEY, id_ubicacion INT);
    INSERT INTO #ubic (cod, id_ubicacion)
    SELECT Cod_Ubicacion, MAX(id_Ubicacion)
    FROM [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Ubicacion
    WHERE Cod_Ubicacion IS NOT NULL
    GROUP BY Cod_Ubicacion;

    UPDATE f SET idU = u.id_ubicacion
    FROM #filas f JOIN #ubic u ON u.cod = f.cod_ub;

    -- 3. Artículos válidos en Tango (misma condición que la versión original)
    CREATE TABLE #tango (cod VARCHAR(300) COLLATE Modern_Spanish_CI_AS PRIMARY KEY);
    INSERT INTO #tango (cod)
    SELECT DISTINCT A.COD_ARTICU
    FROM SJ_VIEW_STA11 A
    INNER JOIN STA11ITC B ON A.COD_ARTICU = B.CODE
    INNER JOIN STA11FLD C ON B.IDFOLDER = C.IDFOLDER
    WHERE C.DESCRIP NOT LIKE '[_]%'
      AND A.COD_ARTICU IN (SELECT cod_art COLLATE DATABASE_DEFAULT FROM #filas WHERE cod_art IS NOT NULL);

    UPDATE f SET en_tango = 1
    FROM #filas f JOIN #tango t ON t.cod = f.cod_art;

    -- 4. Artículos en UbicacionesStockMvc: sólo los códigos del lote
    CREATE TABLE #art (cod VARCHAR(300) COLLATE Modern_Spanish_CI_AS PRIMARY KEY, id_articulo INT);
    INSERT INTO #art (cod, id_articulo)
    SELECT a.Cod_Articulo, MAX(ISNULL(a.id_Articulo, 0))
    FROM [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Articulo a
    WHERE a.Cod_Articulo IN (SELECT cod_art FROM #filas WHERE idU IS NOT NULL AND en_tango = 1)
    GROUP BY a.Cod_Articulo;

    UPDATE f SET idA = a.id_articulo
    FROM #filas f JOIN #art a ON a.cod = f.cod_art;

    UPDATE #filas SET valida = 1
    WHERE idU IS NOT NULL AND en_tango = 1 AND ISNULL(idA, 0) > 0;

    -- 5. Stock anterior: sumas de Movimientos calculadas en XL-SALES, en tandas
    --    (OPENQUERY admite hasta 8 KB de texto de consulta).
    CREATE TABLE #mov (id_articulo INT, id_ubicacion INT, cant BIGINT);
    CREATE TABLE #ids (n INT IDENTITY(1,1) PRIMARY KEY, id_articulo INT);
    INSERT INTO #ids (id_articulo)
    SELECT DISTINCT idA FROM #filas WHERE valida = 1;

    DECLARE @tanda INT = 300,
            @desde INT = 1,
            @hasta INT = (SELECT ISNULL(MAX(n), 0) FROM #ids),
            @lista NVARCHAR(MAX),
            @remota NVARCHAR(MAX),
            @sql NVARCHAR(MAX);

    WHILE @desde <= @hasta
    BEGIN
        SET @lista = STUFF((
            SELECT ',' + CAST(id_articulo AS VARCHAR(12))
            FROM #ids WHERE n BETWEEN @desde AND @desde + @tanda - 1
            ORDER BY n
            FOR XML PATH('')), 1, 1, '');

        SET @remota =
              N'SELECT id_Articulo, ub, SUM(c) AS cant FROM ('
            + N'SELECT id_Articulo, id_ubicacionDestino AS ub, CAST(Cantidad_Asosciada AS BIGINT) AS c '
            + N'FROM [UbicacionesStockMvc].dbo.Movimientos WHERE id_Articulo IN (' + @lista + N') '
            + N'UNION ALL '
            + N'SELECT id_Articulo, id_ubicacionOrigen, -CAST(Cantidad_Asosciada AS BIGINT) '
            + N'FROM [UbicacionesStockMvc].dbo.Movimientos WHERE id_Articulo IN (' + @lista + N')'
            + N') x WHERE ub IS NOT NULL GROUP BY id_Articulo, ub';

        SET @sql = N'INSERT INTO #mov (id_articulo, id_ubicacion, cant) '
                 + N'SELECT id_Articulo, ub, cant FROM OPENQUERY([XL-SALES\SQLEXPRESS], N'''
                 + REPLACE(@remota, N'''', N'''''') + N''')';
        EXEC (@sql);

        SET @desde = @desde + @tanda;
    END

    UPDATE f SET cant_anterior = CAST(ISNULL(m.cant, 0) AS INT)
    FROM #filas f
    OUTER APPLY (SELECT SUM(cant) AS cant FROM #mov m
                 WHERE m.id_articulo = f.idA AND m.id_ubicacion = f.idU) m
    WHERE f.valida = 1;

    -- 6. Mensajes: mismos textos y prioridad que la versión original
    UPDATE #filas SET resultado = LEFT(
        CASE
            WHEN idU IS NULL
                THEN 'Fila N° ' + CAST(fila AS VARCHAR(10)) + ': Código de Ubicacion (' + cod_ub + ') Inválido o No Existe en Base de Datos'
            WHEN en_tango = 0
                THEN 'Fila N° ' + CAST(fila AS VARCHAR(10)) + ':  Código de Artículo (' + cod_art + ') Inválido  o No Existe en Tango'
            WHEN ISNULL(idA, 0) <= 0
                THEN 'Fila N° ' + CAST(fila AS VARCHAR(10)) + ':  Código de Artículo (' + cod_art + ') Inválido  o No Existe en Base de Datos'
            WHEN cant_anterior + cant_ajuste < 0
                THEN 'Fila N° ' + CAST(fila AS VARCHAR(10)) + ':  La Cantidad en stock no es suficiente'
        END, 300);
--CALCULO>>

    -- 7. Escribir en la tabla del proceso (igual que la versión original:
    --    las filas válidas reciben IdUbicacion/IdArticulo/CantidadAnterior/Fila,
    --    incluso si tienen stock insuficiente).
    UPDATE t SET
        Estado           = CASE WHEN f.resultado IS NOT NULL THEN 1 ELSE t.Estado END,
        Resultado        = CASE WHEN f.resultado IS NOT NULL THEN f.resultado COLLATE DATABASE_DEFAULT ELSE t.Resultado END,
        CantidadAnterior = CASE WHEN f.valida = 1 THEN f.cant_anterior ELSE t.CantidadAnterior END,
        IdUbicacion      = CASE WHEN f.valida = 1 THEN f.idU ELSE t.IdUbicacion END,
        IdArticulo       = CASE WHEN f.valida = 1 THEN f.idA ELSE t.IdArticulo END,
        Fila             = CASE WHEN f.valida = 1 THEN f.fila ELSE t.Fila END
    FROM temAjusteRecodificacion t
    JOIN #filas f ON f.id = t.id;

    SELECT Resultado FROM temAjusteRecodificacion WHERE Estado > 0;
END
