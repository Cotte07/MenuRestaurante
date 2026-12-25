import { API_URL } from '../config';

export type Categoria = 'proteina' | 'acompanante' | 'jugo' | 'sopa' | 'bebida' | 'adicional';

/** Elemento del menu tal como lo devuelve la API. */
export interface ItemMenu {
  id: string;
  nombre: string;
  categoria: Categoria;
  precio: number | null;   // proteinas, bebidas y adicionales
  gramos: number | null;   // solo proteinas (opcional)
  imagen: string | null;   // ruta relativa, ej: /uploads/abc.jpg
  disponible: boolean;     // false = agotado
}

/** Datos que se envian al crear o actualizar un elemento. */
export type ItemEntrada = Pick<ItemMenu, 'nombre' | 'categoria' | 'precio' | 'gramos' | 'disponible'>;

export interface AdicionalPedidoEntrada {
  item_id: string;
  cantidad: number;
}

export interface AlmuerzoPedidoEntrada {
  proteina_id: string;
  acompanantes_ids: string[];
  sopa_id: string | null;
  bebida_id: string | null;
  adicionales: AdicionalPedidoEntrada[];
  indicaciones: string;
}

export interface PedidoEntrada {
  mesa: string;
  almuerzos: AlmuerzoPedidoEntrada[];
}

export interface ItemPedido {
  id: string;
  nombre: string;
  precio?: number;
  cantidad?: number;
  precio_unitario?: number;
  subtotal?: number;
}

export interface AlmuerzoPedido {
  id: string;
  listo?: boolean;
  proteina: ItemPedido;
  acompanantes: ItemPedido[];
  sopa: ItemPedido | null;
  bebida: ItemPedido | null;
  adicionales: ItemPedido[];
  indicaciones: string;
  total: number;
}

export type MetodoPago = 'efectivo' | 'transferencia' | 'nequi';

export interface PagoPedido {
  fecha: string;
  metodo: MetodoPago;
  valor_recibido: number | null;
  vueltas: number | null;
}

export interface PagoEntrada {
  metodo: MetodoPago;
  valor_recibido: number | null;
}

export interface Pedido {
  id: string;
  mesa: string;
  creado_en: string;
  almuerzos: AlmuerzoPedido[];
  total: number;
  pago?: PagoPedido;
}

/** Formato colombiano: 16000 -> "$ 16.000" */
export function formatoPrecio(valor: number | null): string {
  return valor === null ? '' : '$ ' + valor.toLocaleString('es-CO');
}

/** Convierte la ruta relativa de la imagen en una URL completa. */
export function urlImagen(ruta: string | null): string {
  return ruta ? API_URL + ruta : '';
}