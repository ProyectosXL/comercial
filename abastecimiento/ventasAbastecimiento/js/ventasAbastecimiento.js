const cambiarEntorno = (t) => {
  
    let entorno = 0;
  
    if (t.getAttribute("data-off") == "ARG") {
      entorno = 0;
    } else {
      entorno = 1;
    }
  
    $.ajax({
      url: "../Controller/maestroDestinosController.php?accion=cambiarEntorno",
      method: "POST",
      data: { entorno: entorno },
      success: function (data) {
        location.reload();
      }
    });
    
}
  
  
  $(document).ready( function () {
        
    document.querySelector(".toggle").style.width="40px"
    document.querySelector(".toggle-on").style.fontSize="0"
    document.querySelector(".toggle-off").style.fontSize="0"


})


let ultimaConsultaFiltros = null;

const obtenerFiltrosConsulta = () => {
  const desde = document.querySelector("#desde").value;
  const hasta = document.querySelector("#hasta").value;
  const temporada = document.querySelector("#temporada").value;

  const rubrosVals = $('#rubro').val() || [];
  const destinosVals = $('#destino').val() || [];
  const tipoSucursalVals = $('#tipoSucursal').val() || [];

  return {
    rubros: rubrosVals.map(v => "'" + v + "'").join(','),
    desde: desde,
    hasta: hasta,
    destino: destinosVals.map(v => "'" + v + "'").join(','),
    temporada: temporada,
    tipoSucursal: tipoSucursalVals.map(v => "'" + v + "'").join(',')
  };
};

const exportarExcelDiaPorDia = (dt) => {
  const spinner = document.querySelector('.boxLoading');
  spinner.classList.add('loading');

  const filtros = ultimaConsultaFiltros || obtenerFiltrosConsulta();
  const formData = new FormData();
  formData.append('desde', filtros.desde);
  formData.append('hasta', filtros.hasta);
  formData.append('destino', filtros.destino);
  formData.append('temporada', filtros.temporada);
  formData.append('rubros', filtros.rubros);
  formData.append('tipoSucursal', filtros.tipoSucursal);
  formData.append('search', dt ? dt.search() : '');

  fetch('Controller/exportarExcelDiaPorDiaController.php', {
    method: 'POST',
    body: formData
  })
    .then(async (response) => {
      if (!response.ok) {
        const msg = await response.text();
        throw new Error(msg || 'Error al exportar Excel Dia x Dia');
      }
      return response.blob();
    })
    .then((blob) => {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Excel Dia x Dia.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    })
    .catch((error) => {
      console.error('Error al exportar Excel Dia x Dia:', error);
      alert('Error al exportar Excel Dia x Dia. Ver consola para detalles.');
    })
    .finally(() => {
      spinner.classList.remove('loading');
    });
};

const buscar = () =>{

  let spinner = document.querySelector('.boxLoading')
  spinner.classList.add('loading')

  const filtros = obtenerFiltrosConsulta();
  ultimaConsultaFiltros = filtros;

  var dt = $('#mytable').DataTable();
  dt.destroy();

  $.ajax({
    url: "Controller/ventasController.php",
    method: "POST",
    data: filtros,
    success: function (data) {
      document.querySelector("#tbody").innerHTML = '';

      let tbody = document.querySelector("#tbody");

      let ventas = JSON.parse(data);
      let sum = 0;

      ventas.forEach(venta => {

        sum += venta.CANT_VEND;

        let tr = document.createElement("tr");

        let tdSucursal = document.createElement("td");
        tdSucursal.setAttribute("onClick", "sweet(this)");
        tdSucursal.innerHTML = venta.DESC_SUCURSAL;
        tr.appendChild(tdSucursal);

        let tdTipo = document.createElement("td");
        tdTipo.setAttribute("onClick", "sweet(this)");
        tdTipo.innerHTML = venta.TIPO_SUCURSAL;
        if (venta.TIPO_SUCURSAL === 'FRANQUICIAS' || venta.TIPO_SUCURSAL === 'Franquicia') {
          tdTipo.style.fontWeight = 'bold';
          tdTipo.style.color = '#0066cc';
        } else if (venta.TIPO_SUCURSAL === 'FRANQUICIAS GA') {
          tdTipo.style.fontWeight = 'bold';
          tdTipo.style.color = '#7952b3';
        } else if (venta.TIPO_SUCURSAL === 'CENTRAL') {
          tdTipo.style.fontWeight = 'bold';
          tdTipo.style.color = '#d97706';
        } else if (venta.TIPO_SUCURSAL === 'MAYORISTA') {
          tdTipo.style.fontWeight = 'bold';
          tdTipo.style.color = '#b45309';
        } else {
          tdTipo.style.fontWeight = 'normal';
          tdTipo.style.color = '#006600';
        }
        tr.appendChild(tdTipo);

        let tdArticulo = document.createElement("td");
        tdArticulo.setAttribute("onClick", "sweet(this)");
        tdArticulo.innerHTML = venta.ARTICULO;
        tr.appendChild(tdArticulo);

        let tdDescripcion = document.createElement("td");
        tdDescripcion.setAttribute("onClick", "sweet(this)");
        tdDescripcion.innerHTML = venta.DESCRIPCION;
        tr.appendChild(tdDescripcion);

        let tdCantVend = document.createElement("td");
        tdCantVend.setAttribute("onClick", "sweet(this)");
        tdCantVend.innerHTML = venta.CANT_VEND;
        tr.appendChild(tdCantVend);

        let tdRubro = document.createElement("td");
        tdRubro.setAttribute("onClick", "sweet(this)");
        tdRubro.innerHTML = venta.RUBRO;
        tr.appendChild(tdRubro);

        let tdCategoriaPadre = document.createElement("td");
        tdCategoriaPadre.setAttribute("onClick", "sweet(this)");
        tdCategoriaPadre.innerHTML = venta.CATEGORIA_PADRE;
        tr.appendChild(tdCategoriaPadre);

        let tdCategoria = document.createElement("td");
        tdCategoria.setAttribute("onClick", "sweet(this)");
        tdCategoria.innerHTML = venta.CATEGORIA;
        tr.appendChild(tdCategoria);

        let tdTemporada = document.createElement("td");
        tdTemporada.setAttribute("onClick", "sweet(this)");
        tdTemporada.innerHTML = venta.TEMPORADA;
        tr.appendChild(tdTemporada);

        let tdDestino = document.createElement("td");
        tdDestino.setAttribute("onClick", "sweet(this)");
        tdDestino.innerHTML = venta.DESTINO;
        tr.appendChild(tdDestino);

        let tdLiquidacion = document.createElement("td");
        tdLiquidacion.setAttribute("onClick", "sweet(this)");
        tdLiquidacion.innerHTML = venta.LIQUIDACION ? venta.LIQUIDACION : '';
        tr.appendChild(tdLiquidacion);

        let tdPrecio = document.createElement("td");
        tdPrecio.setAttribute("onClick", "sweet(this)");
        tdPrecio.innerHTML = "$" + new Intl.NumberFormat().format(venta.PRECIO);
        tr.appendChild(tdPrecio);

        tbody.appendChild(tr);

        

      });
      let cantidad = document.querySelector("#cantidad");

      cantidad.innerHTML = new Intl.NumberFormat().format(sum);

      spinner.classList.remove('loading')
      $('#mytable').DataTable( {
        dom: 'Bfrtip',
        ordering: true,
        orderClasses: false,
        buttons: [
            
      {
        extend: 'copy',
        footer: true,
        title: 'Venta locales',
        filename: 'Ventas',
        text: '<button class="btn btn-secondary ">Copiar <i class="fa fa-copy"></i></button>'
      }
            ,
          
      {
        //Botón para Excel
        extend: 'csv',
        footer: true,
        title: 'Venta locales',
        filename: 'Ventas',
        text: '<button class="btn btn-success ">CSV <i class="fa fa-file-excel-o"></i></button>'
      }
            ,
      
      {
        //Botón para Excel
        extend: 'excel',
        footer: true,
        title: 'Venta locales',
        filename: 'Ventas',
        text: '<button class="btn btn-success ">Excel <i class="fa fa-file-excel-o"></i></button>'
      }
            
            ,

      {
        //Botón para Excel Día x Día
        text: '<button class="btn btn-success ">Excel Dia x Dia <i class="fa fa-file-excel-o"></i></button>',
        action: function (e, dt) {
          exportarExcelDiaPorDia(dt);
        }
      }
            
            , 
            
      {
        extend: 'pdf',
        footer: true,
        title: 'Venta locales',
        filename: 'Ventas',
        text: '<button class="btn btn-danger eh">PDF <i class="fa fa-file-pdf-o"></i></button>'
      }
            
            , 
            
      // {
      //   extend: 'print',
      //   footer: true,
      //   title: 'Venta locales',
      //   filename: 'Ventas',
      //   text: '<button class="btn btn-info ">Imprimir <i class="fa fa-print"></i></button>'
      // }


        ]
      } );

    },
    error: function(xhr, status, error) {
      console.error('Error en AJAX:', error);
      console.error('Respuesta:', xhr.responseText);
      spinner.classList.remove('loading');
      alert('Error al cargar las ventas. Ver consola para detalles.');
    }
  });

}