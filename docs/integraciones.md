# Recibir reservas de otros sitios

Todo se configura en **Entrada de reservas**, con puesto de gerencia o administración.

Reglas comunes a todas las vías:

- La reserva se identifica por su canal y su referencia. Recibirla otra vez la actualiza, no la duplica.
- Se asigna la primera habitación libre del tipo pedido; recepción puede cambiarla.
- Si no queda ninguna libre, se rechaza y no se guarda nada.
- El precio recibido se respeta. Si no llega precio, se aplican las tarifas del hotel.

## API

Cree una clave en **Otros programas** y envíela en la cabecera `X-Api-Key`. La clave determina el hotel y el canal. Trátela como una contraseña: permite registrar y cancelar reservas.

Registrar o actualizar una reserva:

```bash
curl -X POST https://reservas.mihotel.es/api/v1/intake/bookings \
  -H "X-Api-Key: $CLAVE" -H "Content-Type: application/json" \
  -d '{"reference":"A-1042","firstName":"Ana","lastName":"Ejemplo","checkIn":"2027-05-10","checkOut":"2027-05-12","adults":2,"roomType":"Doble","total":180.00}'
```

| Campo | Uso |
| --- | --- |
| `reference`, `firstName`, `lastName`, `checkIn`, `checkOut` | Obligatorios. Fechas `AAAA-MM-DD` |
| `roomType` o `roomTypeId` | Uno de los dos. El nombre, tal como está en el hotel |
| `adults`, `children` | 1 y 0 si faltan |
| `total` | Toda la estancia, con impuestos y sin extras |
| `paid` | Lo ya cobrado. Solo se lee la primera vez |
| `email`, `phone`, `country`, `language`, `specialRequests` | Opcionales |

La respuesta es `201` si es nueva y `200` si ya existía, con el código, la habitación y el total. Los errores llevan un campo `code` y no guardan nada: sin habitación libre devuelve `409`; una clave incorrecta, `401`.

Otras operaciones:

| Petición | Resultado |
| --- | --- |
| `GET /api/v1/intake/room-types` | Tipos de habitación |
| `GET /api/v1/intake/availability?checkIn=…&checkOut=…&people=2` | Habitaciones libres y precio |
| `GET /api/v1/intake/bookings/{referencia}` | Una reserva |
| `DELETE /api/v1/intake/bookings/{referencia}` | Cancelarla |

Cada clave admite 300 peticiones por minuto. El detalle completo está en `/swagger-ui.html`.

## Archivo CSV o Excel

Sirven las listas que exportan Booking.com y Airbnb, en español o en inglés, o una hoja propia. Antes de guardar se muestra qué entraría y qué no, y se empareja cada tipo de habitación desconocido con uno del hotel.

La primera fila debe llevar los nombres de las columnas. Hacen falta el huésped, la entrada, la salida y el tipo de habitación; se leen también la referencia, el precio, lo pagado, las personas, el correo, el teléfono, el estado y las observaciones. **Descargar plantilla** da un ejemplo. Máximo, 5000 filas.

## Calendario iCal

Los canales ofrecen un calendario por habitación. En **Habitaciones**, abra una y:

1. Pegue el calendario del canal en «Calendario iCal que facilita el canal». Se lee cada 15 minutos.
2. Copie «Calendario para dar al canal» en la opción de importar calendario del canal. El canal solo puede leerlo si el servidor es accesible desde internet.

Un calendario solo trae fechas: la reserva queda marcada con **Faltan datos** hasta que se completan el nombre y el precio. Cuando el canal la quita, se cancela sola, salvo si el huésped llega ese día o ya está alojado.

Cada canal decide cuándo lee el calendario del hotel, a veces varias horas después. Entre dos lecturas puede venderse dos veces la misma noche: no ponga la última habitación en todos los canales a la vez.
