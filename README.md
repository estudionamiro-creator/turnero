# HoraLibre! 🗓️

**HoraLibre!** es un SaaS simple de gestion de turnos para consultorios medicos
(pensado para el mercado argentino, en espanol). Cada profesional tiene su
propia pagina publica (`horalibre.app/tu-consultorio`) donde sus pacientes
pueden reservar, cancelar y reprogramar turnos sin llamar ni escribir por
WhatsApp.

## Como esta armado

- **Next.js 14 (App Router) + JavaScript + Tailwind CSS** para todo el
  frontend.
- **Supabase** (Postgres + Auth + Row Level Security) para la base de datos,
  el login de los profesionales y toda la logica de negocio.
- **Sin backend propio.** No hay ningun servidor Node que mantener ni ninguna
  `service_role key` en el codigo. Toda la logica sensible (generar el codigo
  de turno, validar disponibilidad, evitar dobles reservas, vencer senas
  impagas) vive en **funciones SQL `SECURITY DEFINER`** dentro de Supabase
  (ver `supabase/schema.sql`). El frontend solo llama a esas funciones con la
  clave publica (`anon key`).

Esto significa que se puede desplegar **gratis**: Vercel (frontend) +
Supabase (base de datos), sin pagar hosting de servidor.

## Modelo de datos y seguridad (resumen)

- `professionals`, `weekly_availability`, `schedule_exceptions`: lectura
  publica (para mostrar la pagina del consultorio), escritura solo para el
  profesional dueno (protegido con RLS usando `auth.uid()`).
- `appointments`: **sin acceso publico directo**, ni de lectura ni de
  escritura. El profesional dueno si puede leer/escribir sus propios turnos
  (para armar su calendario). Los pacientes (usuarios anonimos) reservan,
  buscan por codigo, cancelan y reprograman turnos **exclusivamente** a
  traves de funciones RPC (`book_appointment`, `get_appointment_by_code`,
  `cancel_appointment_by_code`, `reschedule_appointment_by_code`,
  `get_public_availability`), que corren con privilegios elevados dentro de
  Postgres y validan todo del lado del servidor. Asi ningun paciente puede
  listar turnos ajenos ni reservar un horario ocupado.
- El codigo de turno de 6 caracteres se genera **dentro de Postgres**, con
  reintento automatico ante colisiones, usando un alfabeto sin caracteres
  ambiguos (sin `0`, `O`, `1`, `I`).
- Si un turno particular requiere sena y no se paga dentro de la ventana de
  horas configurada, el turno se libera automaticamente la proxima vez que
  alguien lo consulta (expiracion "perezosa" en `get_appointment_by_code`).
  Ademas dejamos comentado en `schema.sql` un job de `pg_cron` opcional que
  hace lo mismo cada 10 minutos aunque nadie consulte el turno (ver esa
  seccion del archivo si tu plan de Supabase tiene `pg_cron` disponible).

## Correrlo en tu computadora

### 1. Instalar dependencias

```bash
npm install
```

### 2. Variables de entorno

Copia `.env.example` a `.env.local` y completa con los datos de tu proyecto
de Supabase (ver seccion de despliegue mas abajo para crearlo):

```bash
cp .env.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=TU-ANON-KEY-PUBLICA
```

### 3. Correr en desarrollo

```bash
npm run dev
```

Abri [http://localhost:3000](http://localhost:3000).

### 4. Compilar para produccion (opcional, para probar el build)

```bash
npm run build
npm run start
```

## Como desplegarlo GRATIS (paso a paso)

Todo esto se hace con planes **Free / Hobby**, sin cargar tarjeta ni pagar
nada mientras el uso se mantenga dentro de los limites gratuitos (mas que
suficientes para un consultorio chico o mediano).

### Paso 1 - Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com) y crea una cuenta (plan
   **Free**).
2. Crea un **New Project**. Elegi una contrasena para la base y una region
   cercana (por ejemplo, `South America (São Paulo)`).
3. Una vez creado, anda a **SQL Editor** (menu izquierdo) > **New query**.
4. Abri el archivo `supabase/schema.sql` de este repo, copia **todo** su
   contenido, pegalo en el editor y apreta **Run**. Esto crea las tablas, los
   tipos, los indices, las politicas de RLS y las funciones RPC.
5. Anda a **Project Settings > API**. Ahi vas a encontrar:
   - **Project URL** → es tu `NEXT_PUBLIC_SUPABASE_URL`.
   - **anon public key** → es tu `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

   Guardalos, los vas a necesitar en el Paso 3.

   Opcional: en **Authentication > Providers > Email** podes desactivar
   "Confirm email" si queres que los profesionales puedan usar la app
   inmediatamente despues de registrarse, sin confirmar el correo primero
   (la app funciona igual con la confirmacion activada: simplemente el
   profesional termina de configurar su consultorio la primera vez que
   inicia sesion).

### Paso 2 - Subir el codigo a GitHub

1. Crea un repositorio nuevo en [github.com](https://github.com) (puede ser
   privado).
2. Desde la carpeta del proyecto:

```bash
git init
git add .
git commit -m "HoraLibre! - primer commit"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
git push -u origin main
```

### Paso 3 - Desplegar en Vercel

1. Entra a [vercel.com](https://vercel.com) y crea una cuenta (plan **Hobby**,
   gratis) — podes entrar directamente con tu cuenta de GitHub.
2. Apreta **Add New... > Project** e importa el repositorio que subiste.
3. Vercel detecta automaticamente que es un proyecto Next.js. Antes de
   desplegar, abri **Environment Variables** y cargá:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   (los mismos valores del Paso 1).
4. Apreta **Deploy**. En un par de minutos vas a tener tu URL publica, algo
   como `https://tu-proyecto.vercel.app`.
5. Listo: entra a `/signup`, crea tu cuenta de profesional y empeza a usar
   HoraLibre!.

### Los dos planes free, ¿alcanzan?

Si. Para un consultorio chico o mediano:

- **Vercel Hobby**: incluye ancho de banda y builds mas que suficientes para
  un sitio de este tamano, sin costo.
- **Supabase Free**: incluye base de datos Postgres, autenticacion y hasta
  50.000 usuarios activos mensuales, sin costo mientras no superes esos
  limites (que para un consultorio son dificiles de alcanzar).

No hace falta cargar ningun medio de pago en ninguno de los dos servicios
para este uso.

## Estructura del proyecto

```
horalibre-app/
├── supabase/
│   └── schema.sql          # TODO el modelo de datos, RLS y funciones RPC
├── src/
│   ├── middleware.js        # Refresca la sesion de Supabase y protege /dashboard
│   ├── lib/
│   │   ├── supabase/client.js   # Cliente de Supabase para Client Components
│   │   ├── supabase/server.js   # Cliente de Supabase para Server Components
│   │   ├── dates.js              # Helpers de fecha/hora en espanol (AR)
│   │   ├── ics.js                # Generador de archivos .ics 100% client-side
│   │   └── utils.js              # Helpers varios (slug, whatsapp, moneda...)
│   ├── components/
│   │   ├── auth/             # Formularios de signup / login
│   │   ├── public/           # Pagina publica del consultorio y "Mis turnos"
│   │   └── dashboard/        # Panel del profesional (agenda + configuracion)
│   └── app/
│       ├── page.js                    # Landing
│       ├── signup/, login/            # Alta e ingreso de profesionales
│       ├── [slug]/                    # Pagina publica del consultorio
│       │   └── mis-turnos/            # Buscar / cancelar / reprogramar por codigo
│       └── dashboard/                 # Panel protegido (requiere sesion)
│           └── configuracion/         # Datos, disponibilidad, sena, formulario
└── .env.example
```

## Notas y limitaciones conocidas

- El envio de emails/WhatsApp de recordatorio **no** esta incluido (no hay
  backend propio para dispararlos). El paciente se lleva un `.ics` para
  agendarlo el mismo y un codigo para consultar el estado cuando quiera.
- La confirmacion del pago de la sena es manual: el profesional la marca como
  "pagada" desde el panel al ver la transferencia. No hay integracion con
  Mercado Pago ni pasarelas de pago en esta version.
- `pg_cron` para vencer senas esta comentado en `schema.sql` porque no todos
  los planes de Supabase lo tienen habilitado por defecto; la expiracion
  perezosa (al consultar el turno) ya cubre el caso de uso principal.
- El editor de disponibilidad semanal guarda reemplazando todos los bloques
  del profesional de una sola vez (borra e inserta de nuevo); es un enfoque
  simple, mas que suficiente para la cantidad de bloques tipica de un
  consultorio.
