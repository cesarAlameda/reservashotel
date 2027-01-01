# ReservaHotel

Gestión de reservas para hoteles, libre y sin comisiones: la web donde el huésped reserva y la aplicación con la que trabaja el equipo, en una sola instalación.

![Web del hotel: la fachada enciende una ventana por cada habitación libre](docs/img/web.png)

## Qué hace

**Para el huésped**
- Elige fechas y la fachada del hotel enciende las habitaciones libres.
- Reserva con extras en tres pasos, sin crear una cuenta.
- Consulta y cancela con su código y su correo, hasta el plazo que marque el hotel.

**Para recepción**
- **Hoy:** quién llega, quién sale, quién debe y qué habitación falta por limpiar.
- **Planning:** todas las habitaciones y días. Una reserva se arrastra para cambiarla de fecha o de habitación.
- **Cuenta de cada reserva:** noches, extras, cobros, devoluciones y factura en PDF.
- **Huéspedes:** historial, documento, preferencias, y exportación o borrado de sus datos.
- **Limpieza:** una pantalla para el móvil, sin acceso a nada más.

**Para la dirección**
- Tarifas por fechas, días de la semana y tipo de habitación, con estancia mínima y cierre de ventas.
- Ocupación, precio medio por noche (ADR), ingreso por habitación (RevPAR) y ventas por canal, con descarga en CSV.
- Varios hoteles, con permisos por hotel y por puesto.
- Calendarios iCal de ida y vuelta con Booking.com, Airbnb y otros canales.

La base de datos impide vender dos veces la misma habitación, aunque lleguen muchas reservas a la vez. Interfaz en español e inglés, con modo claro y oscuro.

| Panel del día | Planning |
| --- | --- |
| ![Panel del día](docs/img/hoy.png) | ![Planning](docs/img/planning.png) |
| **Cuenta de una reserva** | **Informes, modo oscuro** |
| ![Cuenta](docs/img/reserva.png) | ![Informes](docs/img/informes.png) |

## Probarlo

Necesitas Docker.

```bash
cp .env.example .env
```

En `.env`, pon valores a `DATABASE_PASSWORD` y `ADMIN_PASSWORD` (10 caracteres o más) y cambia `DEMO_DATA` a `true` para cargar un hotel inventado.

```bash
docker compose up --build
```

- Web del hotel: <http://localhost:9525>
- Gestión: <http://localhost:9525/app>, con `admin@example.com` y tu contraseña
- Documentación de la API: <http://localhost:9525/swagger-ui.html>

Para usarlo con un hotel real, sigue [la guía de instalación](docs/instalacion.md).

## Lo que aún no hace

Conviene saberlo antes de elegirlo:

- **No cobra con tarjeta en línea.** El huésped paga en el hotel; los cobros se apuntan a mano.
- **No envía los partes de viajeros** a SES.HOSPEDAJES ni a Mossos o Ertzaintza. Sí guarda el documento de quien reserva.
- **No está adaptado a VeriFactu ni a TicketBAI.** Las facturas van numeradas sin huecos y se corrigen con rectificativas, pero no se registran en Hacienda. Consulta con tu asesoría antes de usarlo para facturar en España.
- **No se conecta por API con los canales.** iCal solo lleva fechas ocupadas, no precios, y los canales lo leen cada cierto tiempo: entre dos lecturas puede entrar una reserva doble.
- Los textos del hotel (descripción, habitaciones, extras) se escriben en un solo idioma.

## Tecnología

Java 21, Spring Boot 4, PostgreSQL y Angular 22. [docs/arquitectura.md](docs/arquitectura.md) explica cómo está organizado y por qué.

## Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Las vulnerabilidades se comunican en privado: [SECURITY.md](SECURITY.md).

Licencia [Apache 2.0](LICENSE).

---

**In English:** ReservaHotel is an open-source hotel management system: a booking website for guests plus front desk, room planner, housekeeping, rates, invoicing and reports for staff. It runs several hotels from one installation, in English and Spanish. Copy `.env.example` to `.env`, set the passwords, and run `docker compose up --build`.
