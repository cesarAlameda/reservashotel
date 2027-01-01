# ReservaHotel

El programa de gestión interna del hotel, libre y sin comisiones. Las reservas se hacen en otra parte (Booking.com, Airbnb, una agencia, el teléfono o la web del hotel); aquí se registran, se les asigna habitación y se gestionan hasta la salida y la factura.

![Panel del día: cada habitación, planta por planta](docs/img/hoy.png)

## Dos partes

- **Servidor.** Guarda los datos del hotel. Puede estar en un ordenador del propio hotel, y entonces funciona sin internet, o en un servidor remoto.
- **Cliente.** El navegador de cualquier ordenador, tableta o móvil, o la [aplicación de escritorio](docs/instalacion.md#aplicación-de-escritorio) para Windows, macOS y Linux. Admite dos direcciones: si la de la red local no responde, usa la otra.

## Cómo entran las reservas

| Vía | Qué trae |
| --- | --- |
| **Alta manual** | Lo que anote recepción: teléfono, mostrador o correo |
| **API** | La reserva completa, al momento, desde otro programa |
| **Archivo CSV o Excel** | Las listas que exportan los canales u otro programa, con vista previa |
| **Calendario iCal** | Solo las fechas; el nombre y el precio se completan a mano |

Cada reserva conserva su canal y su referencia de origen, así que enviarla dos veces no la duplica. Si no queda habitación, se rechaza y quien la envía recibe el error. Los detalles están en [docs/integraciones.md](docs/integraciones.md).

![Importar un archivo: qué entraría y qué no](docs/img/entradas.png)

## Qué se gestiona

- **Hoy:** el estado de cada habitación por plantas, quién llega, quién sale, quién debe y qué falta por limpiar.
- **Planning:** todas las habitaciones y días. Una reserva se arrastra para cambiarla de fecha o de habitación.
- **Cuenta de cada reserva:** noches, extras, cobros, devoluciones y factura en PDF.
- **Huéspedes:** historial, documento, preferencias, y exportación o borrado de sus datos.
- **Limpieza:** una pantalla para el móvil, sin acceso a nada más.
- **Dirección:** tarifas, ocupación, ADR, RevPAR, ventas por canal y varios hoteles con permisos por puesto.

La base de datos impide asignar dos veces la misma habitación, aunque lleguen muchas reservas a la vez. Interfaz en español e inglés, con turno de noche en oscuro.

| Planning | Cuenta de una reserva |
| --- | --- |
| ![Planning](docs/img/planning.png) | ![Cuenta](docs/img/reserva.png) |

Incluye una **web de reservas para huéspedes**, opcional y apagada. Se enciende en Ajustes.

## Probarlo

Necesitas Docker.

```bash
cp .env.example .env
```

En `.env`, pon valores a `DATABASE_PASSWORD` y `ADMIN_PASSWORD` (10 caracteres o más) y cambia `DEMO_DATA` a `true` para cargar un hotel inventado.

```bash
docker compose up --build
```

- Gestión: <http://localhost:9525/app>, con `admin@example.com` y tu contraseña
- Documentación de la API: <http://localhost:9525/swagger-ui.html>

Para usarlo con un hotel real, sigue [la guía de instalación](docs/instalacion.md).

## Lo que aún no hace

Conviene saberlo antes de elegirlo:

- **No cobra con tarjeta en línea.** El huésped paga en el hotel; los cobros se apuntan a mano.
- **No envía los partes de viajeros** a SES.HOSPEDAJES ni a Mossos o Ertzaintza. Sí guarda el documento de quien reserva.
- **No está adaptado a VeriFactu ni a TicketBAI.** Las facturas van numeradas sin huecos y se corrigen con rectificativas, pero no se registran en Hacienda. Consulta con tu asesoría antes de usarlo para facturar en España.
- **No se conecta directamente con la API de Booking.com, Expedia o Airbnb.** Esas conexiones exigen ser socio certificado de cada uno. Hoy sus reservas entran por iCal, por archivo o a través de un gestor de canales que llame a la API de ReservaHotel.
- **Una reserva rechazada por la API no aparece en el programa.** El error solo lo ve quien la envió.
- **Los instaladores de escritorio no están firmados.** Windows y macOS avisan al abrirlos.
- Los textos del hotel (descripción, habitaciones, extras) se escriben en un solo idioma.

## Tecnología

Java 21, Spring Boot 4, PostgreSQL y Angular 22. [docs/arquitectura.md](docs/arquitectura.md) explica cómo está organizado y por qué.

## Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Las vulnerabilidades se comunican en privado: [SECURITY.md](SECURITY.md).

Licencia [Apache 2.0](LICENSE).

---

**In English:** ReservaHotel is an open-source property management system for hotels. Bookings are made elsewhere and arrive by API, CSV or Excel file, iCal or by hand; staff then run them from arrival to invoice. The server can sit on the hotel's own network and work without internet, and staff use a browser or the desktop client. Copy `.env.example` to `.env`, set the passwords, and run `docker compose up --build`.
