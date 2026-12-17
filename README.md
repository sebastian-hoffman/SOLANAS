# Solanas · Gestión de alquileres

Plataforma para gestionar las casas del complejo Solanas (Uruguay).

## Módulos

- **Casas**: ABM, fotos (la primera es la portada), info para huéspedes, calendarios iCal.
- **Gastos**: mantenimiento, servicios, impuestos, etc. por casa o comunes; UYU · USD · ARS
  convertidos a USD con la cotización del día (o una manual). Subida de facturas (foto o PDF) con
  lectura automática por IA (Claude) y revisión antes de guardar. Gastos recurrentes con aviso de vencimiento.
- **Calendario**: reservas de Airbnb y Booking importadas por iCal (cada 30 min o con "Sincronizar ahora"),
  reservas directas y bloqueos, aviso de superposiciones, calendario exportado para que Airbnb/Booking
  bloqueen lo cargado acá.
- **Portal del huésped** (`/huesped/<código>`): link privado por reserva con fechas, Wi-Fi, cómo llegar, reglas y WhatsApp.
- **Página pública de cada casa** (`/casas/<slug>`): fotos, descripción y botón de consulta.
- **Dashboard**: ocupación, ingresos vs gastos por mes, resultado por casa, gastos por categoría.
- **Usuarios y roles**.

## Stack

- **Next.js 16** (App Router, Server Actions) + **TypeScript**
- **PostgreSQL** con **Prisma 7** (driver `pg`)
- Login propio con usuario (email) y contraseña: contraseñas con bcrypt, sesión firmada (JWT) en cookie httpOnly
- **Tailwind CSS 4**
- Deploy en **Railway** (app + Postgres)

## Roles

| Rol | Puede |
| --- | --- |
| Administrador | Todo, incluida la gestión de usuarios |
| Gestión de gastos | Ver casas, cargar y revisar gastos |
| Operaciones | Ver casas, calendario, check-in/out, tareas (sin finanzas) |
| Inversor | Ver solo las casas que tiene asignadas (lectura) |
| Huésped | Su reserva y la información de la casa |

Los permisos están en `src/lib/roles.ts`.

## Desarrollo local

```bash
cp .env.example .env        # completar DATABASE_URL, SESSION_SECRET, ADMIN_*
npm install
npm run db:migrate          # crea las tablas
npm run db:seed             # crea el administrador inicial
npm run dev
```

## Deploy en Railway

1. En Railway: **New Project → Deploy from GitHub repo** y elegir este repositorio.
2. En el mismo proyecto: **New → Database → PostgreSQL**.
3. En el servicio de la app, pestaña **Variables**:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `SESSION_SECRET` = un texto aleatorio de 32+ caracteres
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8+ caracteres), `ADMIN_NAME`
4. **Settings → Networking → Generate Domain** para tener la URL pública.
5. **Fotos y facturas:** en el proyecto, **New → Bucket**. En el servicio de la app agregar
   `S3_ENDPOINT=${{<bucket>.ENDPOINT}}`, `S3_BUCKET=${{<bucket>.BUCKET}}`,
   `S3_ACCESS_KEY_ID=${{<bucket>.ACCESS_KEY_ID}}`, `S3_SECRET_ACCESS_KEY=${{<bucket>.SECRET_ACCESS_KEY}}`,
   `S3_REGION=${{<bucket>.REGION}}` (reemplazar `<bucket>` por el nombre del bucket).
6. **Lectura de facturas:** `ANTHROPIC_API_KEY` con una clave de https://console.anthropic.com.

En cada arranque se aplican las migraciones pendientes y, si no existe, se crea el administrador
(`npm start`). Configuración en `railway.json`.
