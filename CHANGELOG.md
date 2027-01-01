# Cambios

## 1.0.0 (sin publicar)

Reescritura completa.

### Añadido
- Entrada de reservas hechas en otros sitios: API con clave, archivos CSV y Excel con vista previa, y calendarios iCal.
- Cliente de escritorio para Windows, macOS y Linux, con dirección local y remota.
- Web de reservas para huéspedes, opcional y apagada, con consulta y cancelación por código.
- Aplicación de gestión: panel del día, planning con arrastre, reservas, huéspedes, limpieza, facturas, tarifas, informes y ajustes.
- Varios hoteles en una instalación, con permisos por hotel y por puesto.
- Tarifas por fechas, días de la semana y tipo de habitación, con estancia mínima y cierre de ventas.
- Cuenta de cada reserva con extras, cobros y devoluciones; facturas y rectificativas numeradas, en PDF.
- Español e inglés, turno de día y de noche.
- Imagen de Docker, pruebas y comprobaciones automáticas.

### Incompatible con la versión anterior
- La API está ahora en `/api/v1` y los recursos tienen otra forma.
- El esquema de la base de datos es nuevo. Hace falta una base de datos vacía: las tablas antiguas no se convierten.
- Los clientes ya no tienen cuenta. Consultan su reserva con el código y el correo.
