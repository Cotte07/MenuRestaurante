"""
Casa Mostaza - Backend (Prototipo 2: menú y pedidos).

Que hace este archivo:
  - Expone una API REST con FastAPI.
  - Guarda el menu en un archivo JSON (backend/data/menu.json).
  - Guarda los pedidos en backend/data/orders.json.
  - Guarda las imagenes subidas en backend/uploads/.
  - Protege las rutas del administrador y del personal con usuario y contrasena.

Ejecutar (desde la carpeta backend, con el venv activo):
    uvicorn app.main:app --host 0.0.0.0 --reload
"""
import hmac
import json
import os
import secrets
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# --------------------------------------------------------------------------
# Configuracion
# --------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = BASE_DIR / "data" / "menu.json"
ORDERS_FILE = BASE_DIR / "data" / "orders.json"
UPLOADS_DIR = BASE_DIR / "uploads"
DATA_FILE.parent.mkdir(exist_ok=True)
UPLOADS_DIR.mkdir(exist_ok=True)

# Credenciales del administrador. CAMBIAR en produccion mediante variables de entorno.
ADMIN_USER = os.getenv("ADMIN_USER", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "mostaza123")
PERSONAL_CREDENCIALES = {
    "cocinero": (
        os.getenv("COCINERO_USER", "cocinero"),
        os.getenv("COCINERO_PASSWORD", "mostaza123"),
    ),
    "mesero": (
        os.getenv("MESERO_USER", "mesero"),
        os.getenv("MESERO_PASSWORD", "mostaza123"),
    ),
}

TOKEN_DURACION_SEG = 8 * 60 * 60          # La sesion dura 8 horas
MAX_IMAGEN_BYTES = 3 * 1024 * 1024        # Maximo 3 MB por imagen
TIPOS_IMAGEN = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

Categoria = Literal["proteina", "acompanante", "jugo", "sopa", "bebida", "adicional"]
MetodoPago = Literal["efectivo", "transferencia", "nequi"]

# --------------------------------------------------------------------------
# Aplicacion y CORS
# --------------------------------------------------------------------------
app = FastAPI(title="Casa Mostaza API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://192.168.1.16:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Las imagenes se sirven como archivos estaticos en /uploads/<archivo>
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")


@app.get("/")
def raiz():
    """Ruta de comprobacion: confirma que el servidor esta activo."""
    return {"mensaje": "API de Casa Mostaza funcionando"}


# --------------------------------------------------------------------------
# Modelos de datos
# --------------------------------------------------------------------------
class ItemEntrada(BaseModel):
    """Datos que envia el administrador para crear o actualizar un elemento."""
    nombre: str = Field(min_length=1, max_length=80)
    categoria: Categoria
    precio: Optional[int] = Field(default=None, ge=0)
    gramos: Optional[int] = Field(default=None, ge=0)   # Solo para proteinas (opcional)
    disponible: bool = True                              # False = agotado, se oculta al cliente


class LoginEntrada(BaseModel):
    usuario: str
    clave: str


class LoginPersonalEntrada(LoginEntrada):
    rol: Literal["cocinero", "mesero"]


class AdicionalEntrada(BaseModel):
    item_id: str = Field(min_length=1, max_length=80)
    cantidad: int = Field(default=1, ge=1, le=20)


class AlmuerzoEntrada(BaseModel):
    proteina_id: str = Field(min_length=1, max_length=80)
    acompanantes_ids: list[str] = Field(default_factory=list, max_length=20)
    sopa_id: Optional[str] = None
    bebida_id: Optional[str] = None
    adicionales: list[AdicionalEntrada] = Field(default_factory=list, max_length=20)
    indicaciones: str = Field(default="", max_length=500)


class PedidoEntrada(BaseModel):
    mesa: str = Field(min_length=1, max_length=40)
    almuerzos: list[AlmuerzoEntrada] = Field(min_length=1, max_length=30)


class PagoEntrada(BaseModel):
    metodo: MetodoPago
    valor_recibido: Optional[int] = Field(default=None, ge=0)


# --------------------------------------------------------------------------
# Almacenamiento en JSON (con candado para evitar escrituras simultaneas)
# --------------------------------------------------------------------------
_lock = Lock()

MENU_INICIAL = [
    {"nombre": "Patacón burguer", "categoria": "proteina", "precio": 16000},
    {"nombre": "Churrasco", "categoria": "proteina", "precio": 16000, "gramos": 150},
    {"nombre": "Carne en bistec", "categoria": "proteina", "precio": 17000},
    {"nombre": "Steak al chimichurri", "categoria": "proteina", "precio": 15000},
    {"nombre": "Pechuga con chimichurri", "categoria": "proteina", "precio": 15000},
    {"nombre": "Arroz o pasta", "categoria": "acompanante"},
    {"nombre": "Bechamel", "categoria": "acompanante"},
    {"nombre": "Frijol rojo", "categoria": "acompanante"},
    {"nombre": "Patacón", "categoria": "acompanante"},
    {"nombre": "Ensalada coleslaw", "categoria": "acompanante"},
    {"nombre": "Limonada de panela", "categoria": "jugo"},
    {"nombre": "Conchitas", "categoria": "sopa"},
]


def cargar_items() -> list[dict]:
    """Lee el menu desde el archivo. Si no existe, lo crea con el menu de ejemplo."""
    if not DATA_FILE.exists():
        items = [
            {"id": uuid.uuid4().hex[:8], "gramos": None, "precio": None,
             "imagen": None, "disponible": True, **base}
            for base in MENU_INICIAL
        ]
        guardar_items(items)
        return items
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def guardar_items(items: list[dict]) -> None:
    """Escribe el menu en disco de forma segura (archivo temporal + reemplazo)."""
    tmp = DATA_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(DATA_FILE)


def cargar_pedidos() -> list[dict]:
    if not ORDERS_FILE.exists():
        return []
    return json.loads(ORDERS_FILE.read_text(encoding="utf-8"))


def guardar_pedidos(pedidos: list[dict]) -> None:
    tmp = ORDERS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(pedidos, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(ORDERS_FILE)


def validar_item(datos: ItemEntrada) -> dict:
    """Aplica las reglas de negocio y devuelve los campos limpios."""
    if datos.categoria in {"proteina", "bebida", "adicional"}:
        if datos.precio is None:
            raise HTTPException(422, "Este elemento necesita un precio")
        return {
            "precio": datos.precio,
            "gramos": datos.gramos if datos.categoria == "proteina" else None,
        }
    if datos.categoria == "jugo":
        return {"precio": datos.precio, "gramos": None}
    return {"precio": None, "gramos": None}


def borrar_archivo_imagen(ruta: Optional[str]) -> None:
    """Elimina del disco la imagen asociada a un elemento (si existe)."""
    if ruta:
        (UPLOADS_DIR / Path(ruta).name).unlink(missing_ok=True)


def buscar(items: list[dict], item_id: str) -> dict:
    for it in items:
        if it["id"] == item_id:
            return it
    raise HTTPException(404, "Elemento no encontrado")


def buscar_disponible(items: list[dict], item_id: str, categoria: str) -> dict:
    item = buscar(items, item_id)
    if not item.get("disponible", False):
        raise HTTPException(409, f'"{item["nombre"]}" ya no está disponible')
    if item["categoria"] != categoria:
        raise HTTPException(422, f'El elemento "{item["nombre"]}" no es de categoría {categoria}')
    return item


def crear_detalle_almuerzo(entrada: AlmuerzoEntrada, items: list[dict]) -> dict:
    proteina = buscar_disponible(items, entrada.proteina_id, "proteina")
    acompanantes = [
        buscar_disponible(items, item_id, "acompanante")
        for item_id in entrada.acompanantes_ids
    ]
    sopa = buscar_disponible(items, entrada.sopa_id, "sopa") if entrada.sopa_id else None
    bebida = None
    if entrada.bebida_id:
        bebida = buscar(items, entrada.bebida_id)
        if bebida["categoria"] not in {"jugo", "bebida"}:
            raise HTTPException(422, "La bebida seleccionada no es válida")
        if not bebida.get("disponible", False):
            raise HTTPException(409, f'"{bebida["nombre"]}" ya no está disponible')

    adicionales = []
    for adicional in entrada.adicionales:
        item = buscar_disponible(items, adicional.item_id, "adicional")
        precio = item.get("precio")
        if precio is None:
            raise HTTPException(422, f'El adicional "{item["nombre"]}" no tiene precio')
        adicionales.append({
            "id": item["id"],
            "nombre": item["nombre"],
            "cantidad": adicional.cantidad,
            "precio_unitario": precio,
            "subtotal": precio * adicional.cantidad,
        })

    if proteina.get("precio") is None:
        raise HTTPException(422, f'La proteína "{proteina["nombre"]}" no tiene precio')
    precio_bebida = bebida.get("precio") or 0 if bebida else 0
    total = proteina["precio"] + precio_bebida + sum(a["subtotal"] for a in adicionales)
    return {
        "id": uuid.uuid4().hex[:12],
        "listo": False,
        "proteina": {"id": proteina["id"], "nombre": proteina["nombre"], "precio": proteina["precio"]},
        "acompanantes": [{"id": a["id"], "nombre": a["nombre"]} for a in acompanantes],
        "sopa": {"id": sopa["id"], "nombre": sopa["nombre"]} if sopa else None,
        "bebida": {
            "id": bebida["id"], "nombre": bebida["nombre"], "precio": precio_bebida
        } if bebida else None,
        "adicionales": adicionales,
        "indicaciones": entrada.indicaciones.strip(),
        "total": total,
    }


def filtrar_pedidos(
    pedidos: list[dict],
    dia: Optional[str],
    mesa: Optional[str],
    mas_recientes_primero: bool = False,
) -> list[dict]:
    resultado = pedidos
    if dia:
        try:
            fecha = datetime.strptime(dia, "%Y-%m-%d").date()
        except ValueError as exc:
            raise HTTPException(422, "La fecha debe tener formato AAAA-MM-DD") from exc
        resultado = [
            p for p in resultado
            if datetime.fromisoformat(p["creado_en"]).astimezone(ZoneInfo("America/Bogota")).date() == fecha
        ]
    if mesa:
        resultado = [p for p in resultado if mesa.casefold() in p["mesa"].casefold()]
    return sorted(resultado, key=lambda p: p["creado_en"], reverse=mas_recientes_primero)


# --------------------------------------------------------------------------
# Autenticacion de usuarios (tokens en memoria)
# --------------------------------------------------------------------------
_sesiones: dict[str, tuple[str, float]] = {}   # token -> (rol, momento de expiracion)


def crear_sesion(rol: str) -> str:
    token = secrets.token_urlsafe(32)
    _sesiones[token] = (rol, time.time() + TOKEN_DURACION_SEG)
    return token


def requerir_rol(rol_requerido: str):
    def validar(authorization: Optional[str] = Header(default=None)) -> None:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(401, "Sesión no iniciada")
        token = authorization.removeprefix("Bearer ")
        sesion = _sesiones.get(token)
        if not sesion or sesion[1] < time.time():
            _sesiones.pop(token, None)
            raise HTTPException(401, "Sesión vencida")
        if sesion[0] != rol_requerido:
            raise HTTPException(403, "No tienes permiso para esta acción")

    return validar


requerir_admin = requerir_rol("admin")
requerir_cocinero = requerir_rol("cocinero")
requerir_mesero = requerir_rol("mesero")


@app.post("/api/login")
def login(datos: LoginEntrada):
    """Valida usuario y contrasena. Devuelve un token para las rutas de administrador."""
    # compare_digest evita ataques por medicion de tiempos
    usuario_ok = hmac.compare_digest(datos.usuario, ADMIN_USER)
    clave_ok = hmac.compare_digest(datos.clave, ADMIN_PASSWORD)
    if not (usuario_ok and clave_ok):
        raise HTTPException(401, "Usuario o contraseña incorrectos")
    return {"token": crear_sesion("admin")}


@app.post("/api/staff/login")
def login_personal(datos: LoginPersonalEntrada):
    """Valida las credenciales de cocina o mesero y crea una sesión de ese rol."""
    usuario_esperado, clave_esperada = PERSONAL_CREDENCIALES[datos.rol]
    usuario_ok = hmac.compare_digest(datos.usuario, usuario_esperado)
    clave_ok = hmac.compare_digest(datos.clave, clave_esperada)
    if not (usuario_ok and clave_ok):
        raise HTTPException(401, "Usuario o contraseña incorrectos")
    return {"token": crear_sesion(datos.rol), "rol": datos.rol}


# --------------------------------------------------------------------------
# Rutas publicas (cliente)
# --------------------------------------------------------------------------
@app.get("/api/menu")
def menu_cliente():
    """Menu visible para el cliente: oculta los elementos agotados."""
    with _lock:
        return [it for it in cargar_items() if it["disponible"]]


@app.post("/api/orders", status_code=201, dependencies=[Depends(requerir_mesero)])
def crear_pedido(datos: PedidoEntrada):
    """Registra uno o más almuerzos, guardando los precios del menú al momento del pedido."""
    mesa = datos.mesa.strip()
    if not mesa:
        raise HTTPException(422, "Indica el nombre o número de la mesa")
    with _lock:
        items = cargar_items()
        almuerzos = [crear_detalle_almuerzo(a, items) for a in datos.almuerzos]
        pedido = {
            "id": uuid.uuid4().hex[:12],
            "mesa": mesa,
            "creado_en": datetime.now(timezone.utc).isoformat(),
            "almuerzos": almuerzos,
            "total": sum(a["total"] for a in almuerzos),
        }
        pedidos = cargar_pedidos()
        pedidos.append(pedido)
        guardar_pedidos(pedidos)
    return pedido


@app.get("/api/kitchen/orders", dependencies=[Depends(requerir_cocinero)])
def pedidos_cocina(dia: Optional[str] = None):
    """Lista de pedidos para cocina, del más reciente al más antiguo."""
    with _lock:
        return filtrar_pedidos(cargar_pedidos(), dia, None, mas_recientes_primero=True)


@app.post("/api/kitchen/orders/{pedido_id}/lunches/{almuerzo_id}/ready",
          dependencies=[Depends(requerir_cocinero)])
def cambiar_almuerzo_listo(pedido_id: str, almuerzo_id: str):
    """Marca o desmarca un almuerzo como listo."""
    with _lock:
        pedidos = cargar_pedidos()
        pedido = next((p for p in pedidos if p["id"] == pedido_id), None)
        if pedido is None:
            raise HTTPException(404, "Pedido no encontrado")

        almuerzo = next((a for a in pedido["almuerzos"] if a["id"] == almuerzo_id), None)
        if almuerzo is None:
            raise HTTPException(404, "Almuerzo no encontrado")

        almuerzo["listo"] = not almuerzo.get("listo", False)
        guardar_pedidos(pedidos)
    return almuerzo


@app.get("/api/admin/orders", dependencies=[Depends(requerir_admin)])
def pedidos_admin(dia: Optional[str] = None, mesa: Optional[str] = None):
    """Historial administrativo filtrable por día y mesa."""
    with _lock:
        return filtrar_pedidos(cargar_pedidos(), dia, mesa, mas_recientes_primero=True)


@app.post("/api/admin/orders/{pedido_id}/payment", dependencies=[Depends(requerir_admin)])
def registrar_pago(pedido_id: str, datos: PagoEntrada):
    """Registra el pago de un pedido una sola vez."""
    with _lock:
        pedidos = cargar_pedidos()
        pedido = next((p for p in pedidos if p["id"] == pedido_id), None)
        if pedido is None:
            raise HTTPException(404, "Pedido no encontrado")
        if pedido.get("pago"):
            raise HTTPException(409, "Este pedido ya tiene un pago registrado")

        valor_recibido = datos.valor_recibido
        if datos.metodo == "efectivo":
            if valor_recibido is None:
                raise HTTPException(422, "Indica cuánto dinero recibió el cliente")
            if valor_recibido < pedido["total"]:
                raise HTTPException(422, "El valor recibido no cubre el total del pedido")
            vueltas = valor_recibido - pedido["total"]
        else:
            if valor_recibido is not None:
                raise HTTPException(422, "Solo se indica el valor recibido para pagos en efectivo")
            vueltas = None

        pedido["pago"] = {
            "fecha": datetime.now(timezone.utc).isoformat(),
            "metodo": datos.metodo,
            "valor_recibido": valor_recibido,
            "vueltas": vueltas,
        }
        guardar_pedidos(pedidos)
    return pedido


# --------------------------------------------------------------------------
# Rutas protegidas (administrador): CRUD del menu
# --------------------------------------------------------------------------
@app.get("/api/admin/menu", dependencies=[Depends(requerir_admin)])
def menu_admin():
    """Menu completo, incluyendo los elementos agotados."""
    with _lock:
        return cargar_items()


@app.post("/api/admin/menu", status_code=201, dependencies=[Depends(requerir_admin)])
def crear_item(datos: ItemEntrada):
    """Agrega un elemento al menu."""
    extra = validar_item(datos)
    with _lock:
        items = cargar_items()
        nuevo = {"id": uuid.uuid4().hex[:8], "nombre": datos.nombre.strip(),
                 "categoria": datos.categoria, "disponible": datos.disponible,
                 "imagen": None, **extra}
        items.append(nuevo)
        guardar_items(items)
    return nuevo


@app.put("/api/admin/menu/{item_id}", dependencies=[Depends(requerir_admin)])
def actualizar_item(item_id: str, datos: ItemEntrada):
    """Actualiza nombre, precio, gramos y disponibilidad de un elemento."""
    extra = validar_item(datos)
    with _lock:
        items = cargar_items()
        it = buscar(items, item_id)
        it.update(nombre=datos.nombre.strip(), categoria=datos.categoria,
                  disponible=datos.disponible, **extra)
        guardar_items(items)
    return it


@app.delete("/api/admin/menu/{item_id}", status_code=204, dependencies=[Depends(requerir_admin)])
def eliminar_item(item_id: str):
    """Elimina un elemento del menu y su imagen."""
    with _lock:
        items = cargar_items()
        it = buscar(items, item_id)
        borrar_archivo_imagen(it.get("imagen"))
        items.remove(it)
        guardar_items(items)


# --------------------------------------------------------------------------
# Imagen opcional de cada elemento
# --------------------------------------------------------------------------
@app.post("/api/admin/menu/{item_id}/imagen", dependencies=[Depends(requerir_admin)])
async def subir_imagen(item_id: str, archivo: UploadFile = File(...)):
    """Agrega o reemplaza la imagen de un elemento (JPG, PNG o WEBP, maximo 3 MB)."""
    extension = TIPOS_IMAGEN.get(archivo.content_type or "")
    if not extension:
        raise HTTPException(415, "Formato no permitido. Use JPG, PNG o WEBP")
    contenido = await archivo.read()
    if len(contenido) > MAX_IMAGEN_BYTES:
        raise HTTPException(413, "La imagen supera los 3 MB")

    with _lock:
        items = cargar_items()
        it = buscar(items, item_id)
        borrar_archivo_imagen(it.get("imagen"))          # Elimina la imagen anterior
        nombre = f"{item_id}-{uuid.uuid4().hex[:6]}{extension}"
        (UPLOADS_DIR / nombre).write_bytes(contenido)
        it["imagen"] = f"/uploads/{nombre}"
        guardar_items(items)
    return it


@app.delete("/api/admin/menu/{item_id}/imagen", dependencies=[Depends(requerir_admin)])
def quitar_imagen(item_id: str):
    """Quita la imagen de un elemento."""
    with _lock:
        items = cargar_items()
        it = buscar(items, item_id)
        borrar_archivo_imagen(it.get("imagen"))
        it["imagen"] = None
        guardar_items(items)
    return it