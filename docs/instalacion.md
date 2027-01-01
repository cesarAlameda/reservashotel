# Instalación

ReservaHotel es un servidor al que se conectan los equipos del hotel.

- [Dónde instalar el servidor](#dónde-instalar-el-servidor)
- [El servidor, con Docker](#el-servidor-con-docker)
- [Conectar los equipos](#conectar-los-equipos)
- [Variables](#variables)
- [Antes de abrirlo a internet](#antes-de-abrirlo-a-internet)
- [Copias de seguridad](#copias-de-seguridad)
- [Actualizar](#actualizar)
- [Permisos](#permisos)
- [Desarrollo](#desarrollo)

## Dónde instalar el servidor

| | En la red del hotel | En un servidor remoto |
| --- | --- | --- |
| Sin internet | Funciona | No funciona |
| Desde fuera del hotel | Solo con VPN o similar | Sí |
| Canales que leen su calendario, API desde fuera | No llegan | Sí |
| HTTPS | Recomendable | Imprescindible |

Cada hotel tiene un solo servidor con sus datos. Dos servidores no se sincronizan entre sí.

## El servidor, con Docker

1. Copie `.env.example` a `.env`. Solo `DATABASE_PASSWORD` es obligatoria.
2. Deje `DEMO_DATA=false` si va a trabajar con un hotel real.
3. Arranque:

```bash
docker compose up --build --detach
```

4. Si no indicó `ADMIN_PASSWORD`, la contraseña generada está en el registro del primer arranque:

```bash
docker compose logs app | grep "Created administrator"
```

5. Entre en `/app`. Pedirá los datos del hotel; después cree los tipos de habitación, las habitaciones y las tarifas.

## Conectar los equipos

Averigüe la dirección del servidor en la red, por ejemplo `192.168.1.20`, y resérvela en el router para que no cambie. Desde cualquier equipo de la misma red, abra `http://192.168.1.20:9525/app`. Si no responde, permita el puerto 9525 en el cortafuegos del servidor.

Sin HTTPS, quien esté en la misma red podría leer el tráfico: use una red separada de la wifi de los huéspedes.

### Aplicación de escritorio

Muestra el mismo programa en su propia ventana. La primera vez pide la dirección del servidor y, si se quiere, una segunda que se usa cuando la primera no responde. Se cambian en el menú **Servidor**.

Para crear el instalador del sistema en el que se ejecuta, con Node 22:

```bash
cd desktop && npm ci && npm run dist
```

Queda en `desktop/dist`. En GitHub, el flujo «Desktop installers» crea los de Windows, macOS y Linux. No están firmados, así que Windows y macOS muestran un aviso al abrirlos.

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
| `HTTP_PORT` | `9525` | Puerto en el que se publica la aplicación con Docker Compose |
| `PORT` | `9525` | Puerto de la aplicación fuera de Docker |

`compose.yaml` no transmite `CORS_ORIGINS`: para usarla con Docker Compose, añádala a `environment` en el servicio `app`. `DATABASE_URL` y `DATABASE_USERNAME` ya están fijadas ahí.

Para ver los correos sin enviarlos, ponga `MAIL_ENABLED=true`, arranque con `docker compose --profile mail up` y abra <http://localhost:8025>.

## Antes de abrirlo a internet

- [ ] **HTTPS.** Ponga delante un proxy que termine TLS (Caddy, Nginx o Traefik) y envíe `X-Forwarded-For` y `X-Forwarded-Proto`. Con HTTPS, la cookie de sesión se marca como segura.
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

Haga una copia, descargue la versión nueva y vuelva a construir. El esquema se actualiza solo al arrancar.

```bash
docker compose up --build --detach
```

Desde la versión anterior a la 1.0 no hay conversión: use una base de datos nueva.

## Permisos

| Acción | Limpieza | Recepción | Gerencia | Administración |
| --- | :-: | :-: | :-: | :-: |
| Estado de limpieza | Sí | Sí | Sí | Sí |
| Reservas, huéspedes, cobros, emitir facturas | No | Sí | Sí | Sí |
| Tarifas, informes, habitaciones, ajustes | No | No | Sí | Sí |
| Importar archivos, claves de la API | No | No | Sí | Sí |
| Rectificar facturas, borrar datos personales | No | No | Sí | Sí |
| Crear hoteles y usuarios | No | No | No | Sí |

Salvo administración, cada usuario solo ve los hoteles que tiene asignados.

Para configurar la entrada de reservas, vea [Recibir reservas de otros sitios](integraciones.md).

## Desarrollo

Requiere Java 21, Maven 3.9, Node 22 y PostgreSQL 14 o posterior.

Cree una base de datos `reservashotel` con usuario y contraseña `reservashotel`, y arranque el servidor:

```bash
cd backend && DEMO_DATA=true ADMIN_PASSWORD=una-clave-larga mvn spring-boot:run
```

En otra terminal, la web, que recarga al guardar:

```bash
cd frontend && npm ci && npm start
```

Abra <http://localhost:4200>.
