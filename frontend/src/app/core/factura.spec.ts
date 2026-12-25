import { crearPdfFactura, crearXmlFactura } from './factura';
import { Pedido } from './models';

describe('crearXmlFactura', () => {
  const pedido: Pedido = {
    id: 'pedido-1',
    mesa: 'Terraza <2>',
    creado_en: '2026-12-21T20:00:00Z',
    almuerzos: [{
      id: 'almuerzo-1',
      proteina: { id: 'proteina-1', nombre: 'Pollo & chimichurri', precio: 15000 },
      acompanantes: [],
      sopa: null,
      bebida: { id: 'bebida-1', nombre: 'Limonada', precio: 3000 },
      adicionales: [{
        id: 'extra-1', nombre: 'Papas', cantidad: 2, precio_unitario: 2500, subtotal: 5000,
      }],
      indicaciones: '',
      total: 23000,
    }],
    total: 23000,
    pago: {
      fecha: '2026-12-21T20:30:00Z',
      metodo: 'transferencia',
      valor_recibido: null,
      vueltas: null,
    },
  };

  it('incluye el detalle de productos, escapa texto y registra el total como recibido en transferencia', () => {
    const xml = crearXmlFactura(pedido, { nombre: 'Ana & Luis', identificacion: '12345' });

    expect(xml).toContain('<restaurante>Casa Mostaza</restaurante>');
    expect(xml).toContain('<nombre>Pollo &amp; chimichurri</nombre>');
    expect(xml).toContain('<nombre>Limonada</nombre>');
    expect(xml).toContain('<nombre>Papas</nombre>');
    expect(xml).toContain('<identificacion>12345</identificacion>');
    expect(xml).toContain('<mesa>Terraza &lt;2&gt;</mesa>');
    expect(xml).toContain('<dinero_recibido>23000</dinero_recibido>');
    expect(xml).toContain('<dinero_devuelto>0</dinero_devuelto>');
    expect(xml).toContain('<mensaje>Gracias por elegirnos.</mensaje>');
  });

  it('usa el valor recibido y las vueltas guardadas para pagos en efectivo', () => {
    const pedidoEfectivo: Pedido = {
      ...pedido,
      pago: { fecha: pedido.pago!.fecha, metodo: 'efectivo', valor_recibido: 25000, vueltas: 2000 },
    };

    const xml = crearXmlFactura(pedidoEfectivo, { nombre: '', identificacion: '' });

    expect(xml).toContain('<dinero_recibido>25000</dinero_recibido>');
    expect(xml).toContain('<dinero_devuelto>2000</dinero_devuelto>');
  });

  it('genera un archivo PDF para el pedido pagado', async () => {
    const pdf = await crearPdfFactura(pedido, { nombre: 'Ana & Luis', identificacion: '12345' });
    const firma = new TextDecoder().decode(pdf.slice(0, 5));

    expect(firma).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(1000);
  });

  it('no genera una factura PDF si el pedido no tiene pago', async () => {
    const pedidoSinPago: Pedido = { ...pedido, pago: undefined };

    await expect(crearPdfFactura(pedidoSinPago, { nombre: '', identificacion: '' }))
      .rejects.toThrow('El pedido debe tener un pago registrado');
  });
});
