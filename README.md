# CRUD Productos (Backend + Frontend)

Proyecto simple de ejemplo: una API REST en Node.js/Express con Sequelize y MySQL (backend) y una aplicación cliente en Angular (frontend) para administrar productos (listar, crear, editar, eliminar).

## Estructura del repositorio

- backend/: servidor Node.js con TypeScript, Express, Sequelize y MySQL
  - src/
    - controllers/product.ts  -> lógica CRUD
    - db/conection_db.ts     -> conexión a la base de datos (Sequelize)
    - models/product.ts      -> modelo Sequelize `Producto`
    - models/server.ts       -> creación del servidor y rutas
    - routes/product.ts      -> rutas REST: /api/productos
    - index.ts               -> arranca el servidorservices/agent.service.ts
  - package.json             -> scripts y dependencias

- frontend/: aplicación Angular (standalone components)
  - src/
    - app/
      - components/..        -> componentes para listar y agregar/editar productos
      - services/product.service.ts -> cliente HTTP hacia la API
      - interfaces/product.ts -> definición TypeScript de Product
      - app.config.ts, app.routes.ts -> configuración y rutas del frontend
    - environments/environment.ts -> variable `endpoint` con la URL de la API
  - package.json             -> scripts y dependencias Angular

## Qué hace

- Backend: expone una API REST en `/api/productos` con los endpoints:
  - GET /api/productos        -> lista todos los productos
  - GET /api/productos/:id    -> obtiene un producto por id
  - POST /api/productos       -> crea un nuevo producto
  - PUT /api/productos/:id    -> actualiza un producto
  - DELETE /api/productos/:id -> elimina un producto

- Frontend: aplicación Angular que consume la API para mostrar la lista de productos y permitir agregar/editar/eliminar. Usa `ngx-toastr` para notificaciones.

## Esquema de datos (modelo)

El modelo Sequelize en backend define un `Producto` con los siguientes campos:
- name (string)
- description (string)
- price (double)
- stock (number)

La interfaz TypeScript usada en el frontend (`Product`) tiene campos:
- id?: number
- nombre: string
- descripcion: string
- price: number
- stock: number

Nota: hay una pequeña inconsistencia en los nombres de campos entre backend (name/description) y frontend (nombre/descripcion). Si usas las propiedades como aparecen, la aplicación puede necesitar un mapeo en llamadas o ajustar el modelo/backend para usar las mismas claves (recomendado: estandarizar a `nombre`/`descripcion` o `name`/`description`).

## Requisitos

- Node.js (v18+ recomendado)
- npm
- MySQL en local (o una instancia accesible)

## Configuración y ejecución del backend

1. Configura MySQL con una base de datos llamada `almacen` y las credenciales que aparecen en `backend/src/db/conection_db.ts` (por defecto en este proyecto):
   - usuario: `root`
   - contraseña: `1234`
   - host: `localhost`
   - base de datos: `almacen`

   Si deseas usar otras credenciales, modifica `backend/src/db/conection_db.ts` o carga variables de entorno y adapta la conexión.

2. Instala dependencias y ejecuta en modo desarrollo (desde la carpeta `backend`):

```powershell
cd backend;
npm install;
# modo desarrollo con recarga (usa ts-node-dev si está instalado como dependencia de dev):
npm run dev
```

3. Para compilar y ejecutar la versión de producción:

```powershell
cd backend;
npm run build;
npm start
```

El servidor, por defecto, se configura en `models/server.ts` para usar la variable `process.env.PORT` o el puerto `3001`.

## Configuración y ejecución del frontend

1. Abre `frontend/src/environments/environment.ts` y verifica la propiedad `endpoint`. Por defecto en este proyecto está:

```ts
export const environment = {
  production: false,
  endpoint: 'http://localhost:3000/'
};
```

Ajusta el puerto si tu backend no corre en `http://localhost:3000/`. El backend muestra por defecto puerto `3001` en `models/server.ts`; sincroniza ambos valores (por ejemplo, cambia el endpoint a `http://localhost:3001/`).

2. Instala y ejecuta la app Angular (desde `frontend`):

```powershell
cd frontend;
npm install;
npm start
```

La app se sirve por defecto en `http://localhost:4200/`.

## Notas y recomendaciones

- Asegura que la base de datos MySQL esté corriendo y que la base `almacen` exista. Puedes crearla con:

```sql
CREATE DATABASE almacen;
```

- Consistencia de campos: el backend define `name` y `description` mientras que el frontend espera `nombre` y `descripcion`. Para evitar problemas, armoniza los nombres en ambos lados. Opciones:
  - Cambiar la interfaz y componentes frontend para usar `name` y `description`.
  - Cambiar el modelo backend y controladores para usar `nombre`/`descripcion`.
  - Hacer un mapeo (transformar objetos) en el servicio Angular antes de enviar/mostrar.

- CORS: El backend ya usa `cors()` y debería aceptar peticiones desde el frontend, si el endpoint se configura correctamente.

- Variables de entorno: Para producción, es recomendable extraer las credenciales de la base de datos y el puerto a variables de entorno (dotenv ya está instalado).

## Endpoints (resumen)

Base URL: <endpoint> (configurable en `frontend/src/environments/environment.ts`)

- GET <endpoint>api/productos
- GET <endpoint>api/productos/:id
- POST <endpoint>api/productos
- PUT <endpoint>api/productos/:id
- DELETE <endpoint>api/productos/:id

Ejemplo: Si `endpoint` es `http://localhost:3001/`, la lista se obtiene en `http://localhost:3001/api/productos`.

## Posibles mejoras (next steps)

- Estandarizar nombres de campo entre frontend y backend.
- Añadir validaciones y manejo de errores más detallado en backend.
- Añadir scripts y documentación para crear/esquematizar la base de datos (migrations).
- Añadir tests unitarios para el backend y e2e para el frontend.

## Integración de Chat con LLM

Se añadió un endpoint proxy en el backend para permitir que el frontend envíe mensajes a un LLM (por ejemplo OpenAI) sin exponer la API key en el cliente.

- Endpoint: POST /api/chat
- Body: { "message": "texto del usuario" }
- Respuesta: { "reply": "respuesta del LLM" }

Configuración necesaria:
- Añade la variable de entorno `OPENAI_API_KEY` en el backend (por ejemplo en un archivo `.env` en la carpeta `backend`):

```env
OPENAI_API_KEY=sk_...tu_api_key...
```

Notas de seguridad:
- No guardes la API key en el frontend ni la subas a repositorios públicos.
- El backend actúa como proxy y debe validar y limitar uso según el caso (rate limiting, logging, coste).

Comandos rápidos:

```powershell
# arrancar backend en modo desarrollo
cd backend; npm install; npm run dev

# arrancar frontend
cd frontend; npm install; npm start
```


