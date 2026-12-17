# Solanas · Gestión de alquileres

Plataforma para gestionar las casas del complejo Solanas (Uruguay): casas, gastos, reservas,
portal del huésped y dashboard. Esta es la **etapa 1**: base técnica, login, roles, ABM de casas y usuarios.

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

En cada arranque se aplican las migraciones pendientes y, si no existe, se crea el administrador
(`npm start`). Configuración en `railway.json`.

## Próximas etapas

1. Gastos por casa (mantenimiento / servicios), UYU · USD · ARS consolidados en USD, carga de facturas con lectura automática (Claude API), gastos recurrentes y vencimientos.
2. Calendario de reservas: importación iCal de Airbnb y Booking, reservas directas, alertas de superposición.
3. Portal del huésped y página pública de cada casa.
4. Dashboard de gestión.
