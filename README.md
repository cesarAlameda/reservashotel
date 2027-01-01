# ReservaHotel

Programa de gestión interna para hoteles, de código abierto. Las reservas se hacen en otros sitios (Booking.com, Airbnb, una agencia, el teléfono o la web del hotel); ReservaHotel las registra, les asigna habitación y las gestiona hasta la salida y la factura.

![Panel del día: estado de cada habitación, por plantas](docs/img/hoy.png)

[Funcionalidades](#funcionalidades) · [Entrada de reservas](#entrada-de-reservas) · [Inicio rápido](#inicio-rápido) · [Limitaciones](#limitaciones) · [Arquitectura](#arquitectura) · [Documentación](#documentación) · [In English](#in-english)

## Funcionalidades

| Área | Qué permite |
| --- | --- |
| **Hoy** | Ver el estado de cada habitación, las llegadas, las salidas, los pagos pendientes y la limpieza |
| **Planning** | Consultar todas las habitaciones y días, y arrastrar una reserva para cambiarla de fecha o de habitación |
| **Reservas** | Llevar la cuenta de cada estancia: noches, extras, cobros, devoluciones y factura en PDF |
| **Huéspedes** | Guardar historial, documento y preferencias, y exportar o borrar sus datos |
| **Limpieza** | Actualizar el estado de las habitaciones desde el móvil, sin acceso a nada más |
| **Dirección** | Gestionar tarifas y varios hoteles, con permisos por puesto, y consultar ocupación, ADR, RevPAR y ventas por canal |

La base de datos impide asignar dos veces la misma habitación, aunque lleguen varias reservas a la vez. La interfaz está en español e inglés y tiene un modo oscuro para el turno de noche.

| Planning | Cuenta de una reserva |
| --- | --- |
| ![Planning de habitaciones por días](docs/img/planning.png) | ![Cuenta de una reserva con noches, extras y cobros](docs/img/reserva.png) |

Incluye también una web de reservas para huéspedes, opcional y desactivada por defecto. Se activa en Ajustes.

## Entrada de reservas

| Vía | Qué aporta |
| --- | --- |
| **Alta manual** | Lo que anota recepción por teléfono, correo o en el mostrador |
| **API** | La reserva completa, al momento, desde otro programa |
| **Archivo CSV o Excel** | Los listados que exportan los canales u otro programa, con vista previa |
| **Calendario iCal** | Solo las fechas; el nombre y el precio se completan a mano |

Cada reserva recibida conserva su canal y su referencia de origen, así que enviarla dos veces no la duplica. Si no queda habitación, se rechaza y quien la envía recibe el error. Los detalles están en [Recibir reservas de otros sitios](docs/integraciones.md).

![Vista previa de una importación, con las reservas que entrarían y las que no](docs/img/entradas.png)

## Inicio rápido

Requiere Docker con Compose.

1. Cree el archivo de configuración:

   ```bash
   cp .env.example .env
   ```

2. En `.env`, asigne un valor a `DATABASE_PASSWORD` y a `ADMIN_PASSWORD`, esta última de 10 caracteres o más. Cambie `DEMO_DATA` a `true` para cargar un hotel ficticio.

3. Construya y arranque la aplicación:

   ```bash
   docker compose up --build
   ```

| Dirección | Contenido |
| --- | --- |
| <http://localhost:9525/app> | Gestión. Usuario `admin@example.com` y la contraseña elegida |
| <http://localhost:9525/swagger-ui.html> | Documentación interactiva de la API |

Para usarlo en un hotel real, siga la [guía de instalación](docs/instalacion.md).

## Limitaciones

Conviene conocerlas antes de elegirlo:

- **Pagos.** No cobra con tarjeta en línea. El huésped paga en el hotel y los cobros se anotan a mano.
- **Partes de viajeros.** No los envía a SES.HOSPEDAJES, Mossos ni Ertzaintza. Sí guarda el documento de quien reserva.
- **Facturación en España.** No está adaptado a VeriFactu ni a TicketBAI. Las facturas se numeran sin huecos y se corrigen con rectificativas, pero no se registran en Hacienda. Consulte con una asesoría antes de facturar con él.
- **Canales.** No se conecta directamente con las API de Booking.com, Expedia o Airbnb, que exigen ser socio certificado. Sus reservas entran por iCal, por archivo o mediante un gestor de canales que llame a la API de ReservaHotel.
- **Reservas rechazadas por la API.** No aparecen en el programa. Solo ve el error quien las envió.
- **Instaladores de escritorio.** No están firmados, por lo que Windows y macOS muestran un aviso al abrirlos.
- **Textos del hotel.** La descripción, las habitaciones y los extras se escriben en un solo idioma.

## Arquitectura

- **Servidor.** Guarda los datos y sirve la API y la interfaz. Puede estar en un ordenador del hotel, y entonces funciona sin internet, o en un servidor remoto.
- **Cliente.** Un navegador en cualquier ordenador, tableta o móvil, o la [aplicación de escritorio](docs/instalacion.md#aplicación-de-escritorio) para Windows, macOS y Linux. Esta admite una segunda dirección, que usa cuando la primera no responde.

| Carpeta | Contenido | Tecnologías |
| --- | --- | --- |
| `backend/` | API, reglas de negocio y base de datos | Java 21, Spring Boot 4, PostgreSQL, Flyway |
| `frontend/` | Aplicación de gestión y web para huéspedes | Angular 22, TypeScript |
| `desktop/` | Cliente de escritorio | Electron |
| `docs/` | Guías y capturas | |

## Documentación

| Documento | Contenido |
| --- | --- |
| [Instalación](docs/instalacion.md) | Puesta en marcha, variables, copias de seguridad, permisos y entorno de desarrollo |
| [Integraciones](docs/integraciones.md) | API de entrada, archivos CSV y Excel, y calendarios iCal |
| [Arquitectura](docs/arquitectura.md) | Organización del código y decisiones de diseño |
| [Cambios](CHANGELOG.md) | Novedades de cada versión |
| [Contribuir](CONTRIBUTING.md) | Entorno, comprobaciones y reglas del código |
| [Seguridad](SECURITY.md) | Cómo comunicar una vulnerabilidad en privado |

## Licencia

[Apache 2.0](LICENSE).

## In English

ReservaHotel is an open-source property management system for hotels. Bookings are made elsewhere and arrive by API, CSV or Excel file, iCal or by hand; staff then manage them from arrival to invoice. The server can run on the hotel's own network and work without internet, and staff use a browser or the desktop client. The interface is available in English; the documentation is in Spanish.

To try it, copy `.env.example` to `.env`, set `DATABASE_PASSWORD` and `ADMIN_PASSWORD`, set `DEMO_DATA=true` to load sample data, and run `docker compose up --build`. Then open <http://localhost:9525/app>.
