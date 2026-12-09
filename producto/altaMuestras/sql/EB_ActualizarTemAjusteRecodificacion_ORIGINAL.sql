-- =============================================================================
-- RESPALDO de la versión original de dbo.EB_ActualizarTemAjusteRecodificacion
-- (copiada de la base central el 2026-12-09, antes de la optimización).
-- Para volver atrás: ejecutar este script (CREATE OR ALTER).
-- =============================================================================
CREATE OR ALTER procedure [dbo].[EB_ActualizarTemAjusteRecodificacion] as
begin

declare @tabla table(id int, Estado int, idU int, idA int,resultado varchar(300), cod_ub varchar(300),cod_art varchar(300), cant_Ajuste int, cant_Anterior int, fila int)
insert into @tabla(id , Estado, idU, idA, resultado, cod_ub, cod_art, cant_Ajuste, cant_Anterior, fila)
 select id, Estado, IdUbicacion, IdArticulo, Resultado, CodigoUbicacion, CodigoArticulo, CantidadAjuste, CantidadAnterior, Fila
 from temAjusteRecodificacion

declare @cont int = (select count(*) from @tabla)
declare @fila int = 0

while @cont > 0
begin

declare @idUbicacion int
declare  @idArticulo int
declare @id int
declare @cantAjuste int
declare @AuxDestino int
declare @AuxOrigen int
declare @AuxCantAnterior int
declare @conArt int
declare @CodArt varchar(300)
declare @CodUbic varchar(300)
set @fila = @fila +1
select top(1) @id=id, @cantAjuste=cant_Ajuste, @CodArt=cod_art, @CodUbic=cod_ub from @tabla order by id

 -- if(@cantAjuste >= 0)
 -- begin
  select @idUbicacion =  count(id_Ubicacion) from [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Ubicacion where Cod_Ubicacion = @CodUbic

  if(@idUbicacion > 0)
  begin
   select @idUbicacion =  id_Ubicacion from [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Ubicacion where Cod_Ubicacion = @CodUbic
   SELECT @conArt= count(*) FROM SJ_VIEW_STA11 A INNER JOIN STA11ITC B ON A.COD_ARTICU = B.CODE INNER JOIN STA11FLD C ON B.IDFOLDER = C.IDFOLDER
   WHERE C.DESCRIP NOT LIKE '[_]%' and COD_ARTICU = @CodArt


   if(@conArt > 0)
   begin
    select @idArticulo =  isnull(id_Articulo,0) from [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Articulo  where Cod_Articulo COLLATE Modern_Spanish_CI_AS = (select t.cod_art from @tabla t where t.id  = @id) COLLATE Modern_Spanish_CI_AS
    if(@idArticulo > 0)
    begin
      select @AuxDestino= isnull(sum(Cantidad_Asosciada),0) from [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Movimientos where id_ubicacionDestino=@idUbicacion and id_articulo=@idArticulo
      select @AuxOrigen= isnull(sum(Cantidad_Asosciada),0) from [XL-SALES\SQLEXPRESS].[UbicacionesStockMvc].dbo.Movimientos where id_ubicacionOrigen=@idUbicacion and id_articulo=@idArticulo
      set @AuxCantAnterior = @AuxDestino - @AuxOrigen
      IF((@AuxCantAnterior + @cantAjuste)<0)
      begin
       update temAjusteRecodificacion set estado=1 , resultado='Fila N° ' + CAST(@fila AS VARCHAR(max)) + ':  La Cantidad en stock no es suficiente' where id = @id

      END
      update temAjusteRecodificacion set CantidadAnterior=@AuxCantAnterior, IdUbicacion=@idUbicacion, IdArticulo=@idArticulo, Fila=@fila  where id = @id


    end
    else
    begin
     update temAjusteRecodificacion set estado=1 , resultado='Fila N° ' + CAST(@fila AS VARCHAR(max)) + ':  Código de Artículo ('+ @CodArt +') Inválido  o No Existe en Base de Datos' where id = @id
    end
   end
   else
   begin
    update temAjusteRecodificacion set estado=1 , resultado='Fila N° ' + CAST(@fila AS VARCHAR(max)) + ':  Código de Artículo ('+ @CodArt +') Inválido  o No Existe en Tango' where id = @id
   end
  end
  else
  begin

   update temAjusteRecodificacion set estado=1 , resultado='Fila N° ' + CAST(@fila AS VARCHAR(max)) + ': Código de Ubicacion ('+ @CodUbic +') Inválido o No Existe en Base de Datos' where id = @id

  end

 -- end
 -- else
 -- begin
 --  update temAjusteRecodificacion set estado=1 , resultado='Fila N° ' + CAST(@fila AS VARCHAR(max)) + ':  La Cantidad debe ser Igual o Mayor a 0' where id = @id
 -- end

 delete @tabla where id=@id
 -- set @fila = @fila + 1
 set @cont = (select count(*) from @tabla)
end


select Resultado from temAjusteRecodificacion where Estado > 0
end
