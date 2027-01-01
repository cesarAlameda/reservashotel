# Arquitectura

Una sola aplicación: el servidor ofrece la API y también los archivos de la web. Lo único que necesita aparte es PostgreSQL.

```
frontend/src/app
  core/     sesión, llamadas a la API, fechas, dinero, traducciones
  ui/       piezas compartidas: fachada, calendario, diálogos, iconos
  site/     web pública del hotel
  staff/    aplicación de gestión
backend/src/main/java/…/reservashotel
  auth/          usuarios, puestos y sesiones
  property/      hoteles
  room/ rate/ extra/   lo que se vende y a qué precio
  booking/ guest/ billing/   reservas, cuentas y facturas
  publicapi/     lo que puede usar quien no ha entrado
  channel/       calendarios iCal
  report/        panel del día, planning e informes
```

## Decisiones que conviene conocer

**La base de datos impide la doble venta.** La tabla de reservas tiene una restricción de exclusión sobre habitación y rango de fechas. El servicio busca una habitación libre y, si dos personas piden la última a la vez, PostgreSQL acepta solo una. La salida y la llegada pueden coincidir el mismo día porque el rango no incluye la noche de salida.

**El precio de cada noche se guarda con la reserva.** Cambiar una tarifa no toca lo ya vendido. Al alargar una estancia solo se calculan las noches nuevas; al cambiar a otro tipo de habitación se recalcula todo.

**Una noche, una tarifa.** Las tarifas no se acumulan: gana la específica del tipo de habitación y después la de mayor prioridad. Así el precio siempre se puede explicar.

**Las facturas no se editan.** Guardan una copia de los datos del emisor y del cliente, se numeran sin huecos por hotel y año, y se corrigen con una rectificativa. Una reserva facturada no admite cambios de importe hasta rectificarla.

**Los hoteles están separados en cada petición.** Las rutas `/properties/{id}/…` comprueban que el usuario trabaja allí, y cada consulta filtra además por hotel. `SecurityTest` recorre los permisos de cada puesto.

**Sesiones.** El acceso dura 15 minutos y vive solo en memoria del navegador. La renovación va en una cookie `HttpOnly` de un solo uso, guardada con hash en la base de datos, así que se puede cortar al momento.

**Las fechas son del hotel.** «Hoy» se calcula con la zona horaria de cada hotel, no con la del servidor ni la del navegador.

## Añadir un texto

Se escribe en español dentro del código, `{{ 'Guardar' | t }}` o `t('Guardar')`, y su traducción va en `core/en.ts`. `npm run i18n` avisa si falta alguna o si sobra.
