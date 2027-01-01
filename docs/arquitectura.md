# Arquitectura

Un servidor y sus clientes. El servidor ofrece la API y también las pantallas; solo necesita aparte PostgreSQL. El cliente es un navegador o la aplicación de escritorio, que abre esas mismas pantallas.

```text
frontend/src/app
  core/     sesión, llamadas a la API, fechas, dinero, traducciones
  ui/       piezas compartidas: calendario, diálogos, iconos
  site/     web pública del hotel, opcional
  staff/    aplicación de gestión
backend/src/main/java/…/reservashotel
  auth/          usuarios, puestos y sesiones
  property/      hoteles
  room/ rate/ extra/   lo que se vende y a qué precio
  booking/ guest/ billing/   reservas, cuentas y facturas
  intake/        reservas que llegan de otros programas y de archivos
  publicapi/     lo que puede usar quien no ha entrado
  channel/       calendarios iCal
  report/        panel del día, planning e informes
  media/         fotos del hotel y de las habitaciones
  notification/  correos a los huéspedes
  demo/          primer usuario y hotel de ejemplo
  config/ common/   seguridad, ajustes y utilidades compartidas
desktop/         cliente de escritorio (Electron)
```

## Decisiones que conviene conocer

**La base de datos impide la doble venta.** La tabla de reservas tiene una restricción de exclusión sobre habitación y rango de fechas. El servicio busca una habitación libre y, si dos personas piden la última a la vez, PostgreSQL acepta solo una. La salida y la llegada pueden coincidir el mismo día porque el rango no incluye la noche de salida.

**Una reserva externa se reconoce por canal y referencia.** La base de datos los hace únicos en cada hotel, así que la API y los archivos se pueden repetir sin duplicar nada. Si no cabe, se rechaza entera: el programa nunca guarda una reserva sin habitación.

**El cliente de escritorio no guarda datos del hotel.** Solo las direcciones del servidor y la sesión. Las pantallas vienen del servidor, de modo que ambos están siempre en la misma versión. Las páginas del servidor no pueden leer ni cambiar esas direcciones.

**El precio de cada noche se guarda con la reserva.** Cambiar una tarifa no toca lo ya vendido. Al alargar una estancia solo se calculan las noches nuevas; al cambiar a otro tipo de habitación se recalcula todo.

**Una noche, una tarifa.** Las tarifas no se acumulan: gana la específica del tipo de habitación y después la de mayor prioridad. Así el precio siempre se puede explicar.

**Las facturas no se editan.** Guardan una copia de los datos del emisor y del cliente, se numeran sin huecos por hotel y año, y se corrigen con una rectificativa. Una reserva facturada no admite cambios de importe hasta rectificarla.

**Los hoteles están separados en cada petición.** Las rutas `/properties/{id}/…` comprueban que el usuario trabaja allí, y cada consulta filtra además por hotel. `SecurityTest` recorre los permisos de cada puesto.

**Sesiones.** El acceso dura 15 minutos y vive solo en memoria del navegador. La renovación va en una cookie `HttpOnly` de un solo uso, guardada con hash en la base de datos, así que se puede cortar al momento.

**Las fechas son del hotel.** «Hoy» se calcula con la zona horaria de cada hotel, no con la del servidor ni la del navegador.

## Aspecto

Sigue el manual de marca: un libro de planta impreso. Tintas planas, filetes de 1 px y esquinas rectas, sin sombras ni degradados. Las variables están al principio de `frontend/src/styles.css`.

- Títulos en Gelasio (equivalente libre de Georgia), interfaz en Inter, y códigos, fechas, importes y habitaciones en Fragment Mono. Van incluidas, así que se ven igual sin internet.
- Terracota para quien está alojado y lo que requiere atención; cobalto para lo confirmado y las acciones de verificación; arena para salidas y limpieza. El resto, hueso, piedra y carbón.
- En el planning solo van rellenas las estancias en curso. Las futuras llevan contorno, para que el color no domine la pantalla.
- Los textos tratan de usted y dicen la acción: «Asignar habitación».

## Añadir un texto

Se escribe en español dentro del código, `{{ 'Guardar' | t }}` o `t('Guardar')`, y su traducción va en `core/en.ts`. `npm run i18n` avisa si falta alguna o si sobra.
