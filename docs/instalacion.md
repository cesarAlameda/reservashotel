# Instalación

## Con Docker

1. Copia `.env.example` a `.env`. Solo `DATABASE_PASSWORD` es obligatoria.
2. Deja `DEMO_DATA=false` si vas a trabajar con un hotel real.
3. Arranca:

```bash
docker compose up --build --detach
```

4. Si no pusiste `ADMIN_PASSWORD`, la contraseña generada está en el registro del primer arranque:

```bash
docker compose logs app | grep "Created administrator"
```

5. Entra en `/app`. Te pedirá los datos del hotel; después crea los tipos de habitación, las habitaciones y las tarifas.

## Variables

| Variable | Por defecto | Para qué sirve |
| --- | --- | --- |
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | base local | PostgreSQL 14 o posterior. La base debe estar vacía la primera vez |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@example.com`, generada | Primer usuario. Solo se usan si no hay ninguno |
| `JWT_SECRET` | aleatorio | Firma de las sesiones, 32 caracteres o más. Obligatoria con varias copias de la aplicación |
| `PUBLIC_URL` | `http://localhost:9525` | Dirección que aparece en los correos |
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_AUTH`, `MAIL_STARTTLS`, `MAIL_FROM` | desactivado | Correo de confirmación y cancelación |
| `DEMO_DATA` | `false` | Hotel inventado, solo si no hay ninguno |
| `CORS_ORIGINS` | vacío | Otros orígenes que pueden llamar a la API, separados por comas |
| `PORT` | `9525` | Puerto de la aplicación fuera de Docker |

Para ver los correos sin enviarlos, pon `MAIL_ENABLED=true`, arranca con `docker compose --profile mail up` y abre <http://localhost:8025>.

## Antes de abrirlo al público

- [ ] **HTTPS.** Pon delante un proxy que termine TLS (Caddy, Nginx o Traefik) y envíe `X-Forwarded-For` y `X-Forwarded-Proto`. Con HTTPS, la cookie de sesión se marca como segura.
- [ ] `PUBLIC_URL` con la dirección definitiva y `JWT_SECRET` con un valor propio.
- [ ] `DEMO_DATA=false`.
- [ ] Un usuario por persona, con el puesto más limitado que le sirva.
- [ ] Copias de seguridad automáticas, y una restauración probada.
- [ ] Política de privacidad del hotel. La aplicación guarda datos personales: quien la instala es responsable de ellos.

Ejemplo con Caddy, que obtiene el certificado solo:

```
reservas.mihotel.es {
    reverse_proxy localhost:9525
}
```

## Copias de seguridad

Todo, fotos incluidas, está en PostgreSQL.

```bash
docker compose exec -T db pg_dump -U reservahotel -Fc reservahotel > copia.dump
```

Para restaurar sobre una base vacía:

```bash
docker compose exec -T db pg_restore -U reservahotel -d reservahotel --clean --if-exists < copia.dump
```

## Actualizar

Haz una copia, descarga la versión nueva y vuelve a construir. El esquema se actualiza solo al arrancar.

```bash
docker compose up --build --detach
```

Desde la versión anterior a la 1.0 no hay conversión: usa una base de datos nueva.

## Permisos

| | Limpieza | Recepción | Gerencia | Administración |
| --- | :-: | :-: | :-: | :-: |
| Estado de limpieza | ✓ | ✓ | ✓ | ✓ |
| Reservas, huéspedes, cobros, emitir facturas | | ✓ | ✓ | ✓ |
| Tarifas, informes, habitaciones, ajustes | | | ✓ | ✓ |
| Rectificar facturas, borrar datos personales | | | ✓ | ✓ |
| Crear hoteles y usuarios | | | | ✓ |

Salvo administración, cada usuario solo ve los hoteles que tiene asignados.

## Conectar Booking.com, Airbnb y otros

En **Habitaciones**, abre una habitación:

1. Copia «Calendario para dar al canal» y pégalo en la opción de importar calendario del canal.
2. Copia el calendario que exporta el canal y pégalo en «Calendario iCal que te da el canal».

La aplicación lee cada 15 minutos; cada canal decide cuándo lee el tuyo, a veces varias horas después. Para reducir el riesgo de reservas dobles, no pongas la última habitación en todos los canales a la vez.

## Desarrollo

Crea una base de datos `reservashotel` con usuario y contraseña `reservashotel`, y arranca el servidor:

```bash
cd backend && DEMO_DATA=true ADMIN_PASSWORD=una-clave-larga mvn spring-boot:run
```

En otra terminal, la web, que recarga al guardar:

```bash
cd frontend && npm ci && npm start
```

Abre <http://localhost:4200>.
