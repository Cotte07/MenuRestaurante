import { Pedido } from './models';

export interface DatosClienteFactura {
  nombre: string;
  identificacion: string;
}

interface LineaFactura {
  nombre: string;
  cantidad: number;
  valorUnitario: number;
  subtotal: number;
}

function escaparXml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function camposFechaHora(valor: string): { fecha: string; hora: string } {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(valor));
  const valores = Object.fromEntries(partes.map(parte => [parte.type, parte.value]));
  return {
    fecha: `${valores['year']}-${valores['month']}-${valores['day']}`,
    hora: `${valores['hour']}:${valores['minute']}:${valores['second']}`,
  };
}

function obtenerLineasFactura(pedido: Pedido): LineaFactura[] {
  return pedido.almuerzos.flatMap(almuerzo => {
    const lineasAlmuerzo: LineaFactura[] = [{
      nombre: almuerzo.proteina.nombre,
      cantidad: 1,
      valorUnitario: almuerzo.proteina.precio ?? 0,
      subtotal: almuerzo.proteina.precio ?? 0,
    }];
    if (almuerzo.bebida) {
      const precio = almuerzo.bebida.precio ?? 0;
      lineasAlmuerzo.push({
        nombre: almuerzo.bebida.nombre,
        cantidad: 1,
        valorUnitario: precio,
        subtotal: precio,
      });
    }
    for (const adicional of almuerzo.adicionales) {
      const cantidad = adicional.cantidad ?? 1;
      const subtotal = adicional.subtotal ?? (adicional.precio_unitario ?? adicional.precio ?? 0) * cantidad;
      lineasAlmuerzo.push({
        nombre: adicional.nombre,
        cantidad,
        valorUnitario: cantidad ? subtotal / cantidad : 0,
        subtotal,
      });
    }
    return lineasAlmuerzo;
  });
}

function validarPedidoPagado(pedido: Pedido): asserts pedido is Pedido & { pago: NonNullable<Pedido['pago']> } {
  if (!pedido.pago) throw new Error('El pedido debe tener un pago registrado para exportar la factura.');
}

export function crearXmlFactura(pedido: Pedido, cliente: DatosClienteFactura): string {
  validarPedidoPagado(pedido);
  const lineas = obtenerLineasFactura(pedido);
  const { fecha, hora } = camposFechaHora(pedido.pago.fecha);
  const recibido = pedido.pago.metodo === 'efectivo'
    ? pedido.pago.valor_recibido ?? pedido.total
    : pedido.total;
  const vueltas = pedido.pago.metodo === 'efectivo' ? pedido.pago.vueltas ?? 0 : 0;
  const xmlLineas = lineas.map(linea => `    <linea>
      <nombre>${escaparXml(linea.nombre)}</nombre>
      <cantidad>${linea.cantidad}</cantidad>
      <valor_unitario>${linea.valorUnitario}</valor_unitario>
      <subtotal>${linea.subtotal}</subtotal>
    </linea>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<factura moneda="COP">
  <restaurante>Casa Mostaza</restaurante>
  <pedido>${escaparXml(pedido.id)}</pedido>
  <fecha_pago>${fecha}</fecha_pago>
  <hora_pago>${hora}</hora_pago>
  <cliente>
    <nombre>${escaparXml(cliente.nombre)}</nombre>
    <identificacion>${escaparXml(cliente.identificacion)}</identificacion>
  </cliente>
  <mesa>${escaparXml(pedido.mesa)}</mesa>
  <productos>
${xmlLineas}
  </productos>
  <total>${pedido.total}</total>
  <metodo_pago>${pedido.pago.metodo}</metodo_pago>
  <dinero_recibido>${recibido}</dinero_recibido>
  <dinero_devuelto>${vueltas}</dinero_devuelto>
  <mensaje>Gracias por elegirnos.</mensaje>
</factura>
`;
}

export async function crearPdfFactura(pedido: Pedido, cliente: DatosClienteFactura): Promise<ArrayBuffer> {
  validarPedidoPagado(pedido);
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 14;
  const anchoContenido = ancho - margen * 2;
  const anchoColumna = anchoContenido / 2;
  const lineas = obtenerLineasFactura(pedido);
  const { fecha, hora } = camposFechaHora(pedido.pago.fecha);
  const recibido = pedido.pago.metodo === 'efectivo'
    ? pedido.pago.valor_recibido ?? pedido.total
    : pedido.total;
  const vueltas = pedido.pago.metodo === 'efectivo' ? pedido.pago.vueltas ?? 0 : 0;
  const metodosPago = { efectivo: 'Efectivo', transferencia: 'Transferencia bancaria', nequi: 'Nequi' };

  const encabezado = (): void => {
    doc.setFillColor(245, 190, 45);
    doc.rect(0, 0, ancho, 34, 'F');
    doc.setTextColor(25, 25, 25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.text('CASA MOSTAZA', margen, 15);
    doc.setFontSize(11);
    doc.text('FACTURA DE VENTA', margen, 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Pedido: ${pedido.id}`, ancho - margen, 24, { align: 'right' });
    doc.setTextColor(0, 0, 0);
  };

  const dibujarCampo = (etiqueta: string, valor: string, x: number, y: number, anchoMaximo: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(etiqueta.toUpperCase(), x, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const texto = doc.splitTextToSize(valor || '-', anchoMaximo);
    doc.text(texto, x, y + 5);
    return 7 + texto.length * 4.5;
  };

  encabezado();
  let y = 43;
  const filasDatos: [string, string, string, string][] = [
    ['Mesa', pedido.mesa, 'Fecha de pago', fecha],
    ['Hora de pago', hora, 'Método de pago', metodosPago[pedido.pago.metodo]],
    ['Cliente', cliente.nombre, 'Identificación', cliente.identificacion],
  ];
  for (const [etiquetaIzquierda, valorIzquierda, etiquetaDerecha, valorDerecha] of filasDatos) {
    const altura = Math.max(
      dibujarCampo(etiquetaIzquierda, valorIzquierda, margen, y, anchoColumna - 8),
      dibujarCampo(etiquetaDerecha, valorDerecha, margen + anchoColumna, y, anchoColumna - 8),
    );
    y += altura + 2;
  }

  const columnas = [
    { etiqueta: 'Descripción', x: margen, ancho: 83 },
    { etiqueta: 'Cant.', x: margen + 83, ancho: 18 },
    { etiqueta: 'Valor unit.', x: margen + 101, ancho: 39 },
    { etiqueta: 'Subtotal', x: margen + 140, ancho: anchoContenido - 140 },
  ];
  const encabezadoTabla = (): void => {
    doc.setFillColor(35, 35, 35);
    doc.rect(margen, y, anchoContenido, 9, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    for (const columna of columnas) {
      const alineadoDerecha = columna.etiqueta !== 'Descripción';
      doc.text(
        columna.etiqueta,
        alineadoDerecha ? columna.x + columna.ancho - 2 : columna.x + 2,
        y + 6,
        alineadoDerecha ? { align: 'right' } : {},
      );
    }
    doc.setTextColor(0, 0, 0);
    y += 9;
  };
  encabezadoTabla();

  for (const [indice, linea] of lineas.entries()) {
    const descripcion = doc.splitTextToSize(linea.nombre, columnas[0].ancho - 4);
    const altoFila = Math.max(9, descripcion.length * 4.5 + 3);
    if (y + altoFila > alto - 24) {
      doc.addPage();
      encabezado();
      y = 42;
      encabezadoTabla();
    }
    if (indice % 2 === 0) {
      doc.setFillColor(250, 247, 237);
      doc.rect(margen, y, anchoContenido, altoFila, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(descripcion, columnas[0].x + 2, y + 5);
    doc.text(String(linea.cantidad), columnas[1].x + columnas[1].ancho - 2, y + 5, { align: 'right' });
    doc.text(formatearPesos(linea.valorUnitario), columnas[2].x + columnas[2].ancho - 2, y + 5, { align: 'right' });
    doc.text(formatearPesos(linea.subtotal), columnas[3].x + columnas[3].ancho - 2, y + 5, { align: 'right' });
    y += altoFila;
  }

  if (y + 40 > alto - 12) {
    doc.addPage();
    encabezado();
    y = 42;
  }
  y += 7;
  doc.setDrawColor(180, 180, 180);
  doc.line(margen, y, ancho - margen, y);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setFillColor(245, 190, 45);
  doc.roundedRect(ancho - margen - 75, y - 6, 75, 12, 2, 2, 'F');
  doc.text('TOTAL', ancho - margen - 70, y + 2);
  doc.text(formatearPesos(pedido.total), ancho - margen - 4, y + 2, { align: 'right' });
  y += 17;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Dinero recibido: ${formatearPesos(recibido)}`, margen, y);
  doc.text(`Dinero devuelto: ${formatearPesos(vueltas)}`, margen, y + 6);
  doc.setFont('helvetica', 'italic');
  doc.text('Gracias por elegirnos.', margen, y + 16);

  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`Página ${pagina} de ${paginas}`, ancho - margen, alto - 8, { align: 'right' });
  }
  return doc.output('arraybuffer');
}

function formatearPesos(valor: number): string {
  return `$ ${valor.toLocaleString('es-CO')}`;
}
