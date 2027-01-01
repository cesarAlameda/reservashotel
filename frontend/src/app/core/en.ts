/** English texts. The key is the Spanish text as written in the code; `npm run i18n` checks that none is missing. */
export const en: Record<string, string> = {
  // Errors
  'El correo o la contraseña no son correctos.': 'The email or password is wrong.',
  'Demasiados intentos. Espere unos minutos y vuelva a probar.': 'Too many attempts. Wait a few minutes and try again.',
  'Tu usuario no tiene permiso para hacer esto.': 'Your account is not allowed to do this.',
  'No quedan habitaciones libres para esas fechas. Indique otras fechas u otra habitación.': 'There are no rooms left for those dates. Try other dates or another room.',
  'Estas fechas no cumplen la estancia mínima o están cerradas a la venta.': 'These dates are shorter than the minimum stay or closed for sale.',
  'La fecha de fin debe ser posterior a la de inicio.': 'The end date must be after the start date.',
  'La fecha de llegada ya ha pasado.': 'The arrival date has already passed.',
  'Las reservas solo están abiertas para los próximos 18 meses.': 'Bookings are only open for the next 18 months.',
  'La estancia es demasiado larga.': 'The stay is too long.',
  'No cabe tanta gente en ese tipo de habitación.': 'That room type does not sleep that many people.',
  'Todavía no es la fecha de llegada. Cambie antes las fechas de la reserva.': 'It is not the arrival date yet. Change the booking dates first.',
  'Las fechas de la estancia ya han pasado.': 'The dates of the stay have already passed.',
  'El huésped anterior aún no ha hecho la salida de esta habitación.': 'The previous guest has not checked out of this room yet.',
  'Queda importe pendiente. Registre el cobro o permita la salida con saldo.': 'There is an outstanding balance. Take the payment or allow check-out with a balance.',
  'La reserva está facturada. Emita una rectificativa antes de cambiarla.': 'The booking has been invoiced. Issue a credit note before changing it.',
  'La reserva no tiene importe que facturar.': 'The booking has nothing to invoice.',
  'Esta factura ya está rectificada.': 'This invoice already has a credit note.',
  'No se puede devolver más de lo cobrado.': 'You cannot refund more than was paid.',
  'Ya no se puede cancelar en línea. Contacte con el hotel.': 'It can no longer be cancelled online. Please contact the hotel.',
  'Ya existe otro registro con ese valor.': 'Another record already uses that value.',
  'Está en uso y no se puede eliminar. Puede desactivarlo.': 'It is in use and cannot be deleted. You can deactivate it.',
  'Otra persona ha cambiado este registro. Vuelva a abrirlo.': 'Someone else has changed this record. Open it again.',
  'El huésped todavía tiene reservas activas.': 'The guest still has active bookings.',
  'Debe quedar al menos un administrador activo.': 'At least one administrator must stay active.',
  'La contraseña actual no es correcta.': 'The current password is wrong.',
  'Un usuario nuevo necesita una contraseña.': 'A new user needs a password.',
  'Suba una imagen JPEG, PNG o WebP de hasta 5 MB.': 'Upload a JPEG, PNG or WebP image of up to 5 MB.',
  'La fecha de llegada no se puede cambiar después del check-in.': 'The arrival date cannot be changed after check-in.',
  'La reserva está cerrada y no se puede cambiar.': 'The booking is closed and cannot be changed.',
  'La zona horaria o la moneda no existen.': 'The time zone or currency does not exist.',
  'Revise los campos del formulario: hay datos que no son válidos.': 'Check the form: some of the details are not valid.',
  'No se ha encontrado.': 'Not found.',
  'No hay conexión con el servidor. Compruebe la red y vuelva a intentarlo.': 'The server cannot be reached. Check your connection and try again.',
  'El servidor no ha podido completar la operación. Vuelva a intentarlo.': 'The server could not finish the operation. Try again.',

  // Common
  '1 persona': '1 person', '{0} personas': '{0} people', 'Sí': 'Yes', 'No': 'No', '1': '1', 'Cerrar': 'Close', 'Volver': 'Go back', 'Cambiar': 'Change', 'Quitar': 'Remove', 'Quitar {0}': 'Remove {0}', 'Descartar': 'Discard',
  'Eliminar': 'Delete', 'Eliminar {0}': 'Delete {0}', 'Eliminado': 'Deleted', 'Editar {0}': 'Edit {0}', 'Copiar': 'Copy', 'Copiado': 'Copied', 'Guardar cambios': 'Save changes', 'Cambios guardados': 'Changes saved',
  'Activo': 'Active', 'Desactivado': 'Inactive', 'Todos': 'All', 'Ninguno': 'None', 'Ninguna': 'None', 'Desde': 'From', 'Hasta': 'Until', 'Del': 'From', 'al': 'to', 'Hoy': 'Today', 'Fecha': 'Date', 'Nombre': 'Name', 'Apellidos': 'Surname',
  'Correo': 'Email', 'Teléfono': 'Phone', 'Dirección': 'Address', 'Ciudad': 'City', 'País': 'Country', 'Número': 'Number', 'Notas': 'Notes', 'Descripción': 'Description', 'Precio': 'Price', 'Importe': 'Amount', 'Estado': 'Status', 'Tipo': 'Type',
  'Resultados: {0}': 'Results: {0}', 'Página anterior': 'Previous page', 'Página siguiente': 'Next page', 'Subiendo…': 'Uploading…', 'Cambiar foto': 'Change photo', 'Subir foto': 'Upload photo', 'Foto': 'Photo', 'Mes anterior': 'Previous month', 'Mes siguiente': 'Next month',
  'Cambiar idioma': 'Change language', 'Menú': 'Menu', 'Hotel': 'Hotel',

  // Names of states, channels and modes
  'Pendiente': 'Pending', 'Confirmada': 'Confirmed', 'Finalizada': 'Checked out', 'Cancelada': 'Cancelled', 'No presentado': 'No-show',
  'Directa': 'Direct', 'Web propia': 'Own website', 'Sin reserva previa': 'Walk-in', 'Agencia': 'Agency', 'Otro': 'Other',
  'Limpia': 'Clean', 'Sucia': 'Dirty', 'Limpiando': 'Cleaning', 'por estancia': 'per stay', 'por noche': 'per night', 'por persona': 'per person', 'por persona y noche': 'per person per night',
  'Tarjeta': 'Card', 'Efectivo': 'Cash', 'Transferencia': 'Bank transfer', 'Pago en línea': 'Online payment',
  'Administración': 'Administration', 'Gerencia': 'Management', 'Recepción': 'Front desk', 'Limpieza': 'Housekeeping',
  'Libre': 'Free', 'Llega hoy': 'Arriving today', 'Ocupada': 'Occupied', 'Sale hoy': 'Leaving today', 
  'Reserva creada': 'Booking created', 'Datos modificados': 'Details changed', 'Cambio de fechas o habitación': 'Dates or room changed', 'Reserva confirmada': 'Booking confirmed', 'Check-in': 'Check in', 'Check-out': 'Check out', 'Reserva cancelada': 'Booking cancelled',
  'Cargo añadido': 'Charge added', 'Cargo eliminado': 'Charge removed', 'Cobro': 'Payment', 'Devolución': 'Refund', 'Factura emitida': 'Invoice issued', 'Rectificativa emitida': 'Credit note issued',

  // Hotel website
  'Seleccionar hotel': 'Select a hotel',
  
  
  
  
  'Este hotel no acepta reservas en línea.': 'This hotel does not take online bookings.', 'Volver al inicio': 'Back to the start', 'Indicar día': 'Set date',
  'Adultos': 'Adults', 'Quitar un adulto': 'One adult fewer', 'Añadir un adulto': 'One more adult', 'Niños': 'Children', 'Quitar un niño': 'One child fewer', 'Añadir un niño': 'One more child',
  'Ver habitaciones': 'See rooms', 'Del {0} al {1}, {2}': '{0} to {1}, {2}', 'Las habitaciones': 'The rooms', 'Para {0}': 'Sleeps {0}', '{0} por noche, impuestos incluidos': '{0} per night, taxes included', 'Reservar': 'Book',
  'En estas fechas, mínimo {0}.': 'Minimum {0} on these dates.', 'Cambiar fechas': 'Change dates', 'Completo en estas fechas.': 'Full on these dates.', 'No admite tantas personas.': 'Too small for this many people.', 'Elegir fechas': 'Choose dates',
  'Queda la última': 'Only one left', 'Quedan {0}': 'Only {0} left', 'Entrada': 'Check-in', 'Cancelación': 'Cancellation', 'gratis hasta {0} horas antes': 'free until {0} hours before', 'Dónde': 'Where', 'Acceso del personal': 'Staff sign-in',
  'Servicios adicionales': 'Additional services', 'Datos del huésped': 'Guest details', 'Observaciones para el hotel': 'Notes for the hotel', 'Hora de llegada, alergias, una cuna…': 'Arrival time, allergies, a cot…',
  'Acepto que el hotel use estos datos para gestionar mi reserva.': 'I agree to the hotel using these details to manage my booking.', 'Se paga en el hotel': 'Pay at the hotel', 'Reservando…': 'Booking…', 'Confirmar reserva': 'Confirm booking',
  'Reserva registrada': 'Booking registered', 'Reserva': 'Your booking',
  'El hotel confirmará la reserva en breve. Guarde este código para consultarla.': 'The hotel will confirm your booking shortly. Keep this code to look it up.',
  'La reserva está confirmada. Guarde este código para consultarla o cancelarla.': 'Your booking is confirmed. Keep this code to look it up or cancel it.',
  'No hay ninguna reserva con ese código y ese correo. Revise los dos.': 'There is no booking with that code and email. Check both.',
  'Cancelar reserva': 'Cancel booking', 'Para cualquier cambio, contacte con el hotel: {0}.': 'For any changes, contact {0}.', 'Consultar otra reserva': 'Look up another booking', 'Consultar reserva': 'Find a booking',
  'Código de reserva': 'Booking code', 'Correo de la reserva': 'Booking email', 'Ver mi reserva': 'See my booking', '¿Cancelar la reserva?': 'Cancel the booking?',
  'La cancelación es gratuita y no se puede deshacer.': 'Cancelling is free and cannot be undone.', 'Conservar la reserva': 'Keep the booking', 'Mi reserva': 'My booking',
  'Código': 'Code', 'A nombre de': 'In the name of', 'Habitación': 'Room', 'Llegada': 'Arrival', 'desde las {0}': 'from {0}', 'Salida': 'Departure', 'hasta las {0}': 'until {0}', 'Alojamiento, {0}': 'Room, {0}', 'Pendiente de pago': 'Left to pay',
  'Cancelación gratuita hasta el {0}.': 'You can cancel free of charge until {0}.',

  // Front desk actions
  'Check-in hecho: habitación {0}': 'Checked in: room {0}', 'Check-out hecho: habitación {0}': 'Checked out: room {0}', 'Salida anticipada': 'Early departure',
  'Quedan {0} sin utilizar. La habitación volverá a estar a la venta.': '{0} will go unused. The room will go back on sale.', 'Cobrar igualmente las noches que no va a usar': 'Charge the unused nights anyway', 'Hacer el check-out': 'Check out',
  'Hay saldo sin cuadrar': 'The account is not settled', 'La reserva tiene un saldo de {0}. Puede abrirla para cobrarlo o permitir la salida con saldo.': 'The booking has a balance of {0}. Open it to settle the account, or let the guest leave as it is.', 'Dejar salir con saldo': 'Check out with a balance',
  'Marcar como no presentado': 'Mark as no-show', 'Marcada como no presentado': 'Marked as no-show', 'Cancelar la reserva': 'Cancel the booking',
  'La habitación {0} quedará libre y se quitarán los cargos de la reserva de {1}.': 'Room {0} will be freed and the charges on {1}’s booking removed.', 'Cargo por no presentarse, si lo hay': 'No-show fee, if any', 'Gastos de cancelación, si los hay': 'Cancellation fee, if any',

  // Booking card
  'Reserva modificada': 'Booking changed', 'Devolución registrada': 'Refund recorded', 'Cobro registrado': 'Payment recorded', 'Adultos: {0}': 'Adults: {0}', 'niños: {0}': 'children: {0}', 'Modificar': 'Change', 'No se ha presentado': 'Did not show up',
  'La habitación {0} aún no está limpia.': 'Room {0} is not clean yet.', 'Modificar la reserva': 'Change the booking', 'Precio por noche': 'Price per night', 'El acordado': 'As agreed', 'Canal': 'Channel', 'Peticiones del huésped': 'Guest requests', 'Notas internas': 'Internal notes',
  'Volver a calcular todas las noches con las tarifas actuales': 'Recalculate every night at current rates', 'Petición:': 'Request:', 'Cuenta': 'Account', 'Añadir cargo': 'Add charge', 'Emitir factura': 'Issue invoice', 'Forma de pago': 'Payment method', 'Referencia': 'Reference',
  'Opcional, por ejemplo el número de operación': 'Optional, for example the transaction number', 'Es una devolución al huésped': 'This is a refund to the guest', 'Concepto': 'Item', 'Otro concepto': 'Something else', 'Cantidad': 'Quantity',
  'En blanco, se factura al huésped con los datos de su ficha.': 'Leave blank to invoice the guest with the details on file.', 'Nombre o razón social': 'Name or company', 'NIF': 'Tax ID', 'Emitir factura de {0}': 'Issue invoice for {0}',
  'Huésped': 'Guest', 'Documento': 'ID document', 'Sin registrar': 'Not recorded', 'Historial': 'History', 'A favor del huésped': 'Owed to the guest', 'Devolver': 'Refund', 'Cobrar': 'Take payment', 'Registrar devolución': 'Record refund', 'Registrar cobro': 'Record payment', 'Según la estancia': 'By length of stay',

  'Abrir ficha': 'Open profile',

  // New booking and list
  'Reserva creada: {0}': 'Booking created: {0}', 'Nueva reserva': 'New booking', 'Completo': 'Full', 'Libres: {0}': 'Free: {0}', 'Cerrado a la venta en la web': 'Closed for sale online', 'Mínimo {0}': 'Minimum {0}', 'Número de habitación': 'Room number', 'La primera libre': 'First free room',
  'No hay habitaciones para tantas personas.': 'No room sleeps that many people.', 'Buscar un huésped registrado': 'Search for a returning guest', 'Extras': 'Extras', 'Según tarifa': 'By rate', 'Idioma del huésped': 'Guest’s language', 'Dejar pendiente de confirmar': 'Leave pending confirmation', 'Crear reserva': 'Create booking',
  'Reservas': 'Bookings', 'Buscar reservas': 'Search bookings', 'Todos los estados': 'Any status', 'Ninguna reserva coincide con la búsqueda.': 'No booking matches the search.',

  // Today
  '{0} de {1} habitaciones con huéspedes, {2} en el hotel.': '{0} of {1} rooms with guests, {2} in the hotel.', 'Aún ocupada': 'Still occupied', 'Sin limpiar': 'Not clean yet', 'Por confirmar: {0}': 'To confirm: {0}', 'Habitaciones esta noche': 'Rooms tonight',
  'Todavía no hay habitaciones': 'No rooms yet', 'Añadir habitaciones': 'Add rooms', 'Llegadas': 'Arrivals', 'Sin llegadas pendientes.': 'No arrivals pending.', 'Salidas': 'Departures', 'Debía salir el {0}': 'Was due to leave on {0}', 'Debe {0}': 'Owes {0}', 'Todo pagado': 'All paid', 'Sin salidas pendientes.': 'No departures pending.',
  'Ocupación de las próximas dos semanas': 'Occupancy over the next two weeks', 'Abrir el planning': 'Open the planner',

  // Extras
  'Extra guardado': 'Extra saved', 'Los cargos ya hechos en las reservas se conservan.': 'Charges already on bookings are kept.', 'Desayuno, aparcamiento, traslados: lo que se puede añadir a una reserva.': 'Breakfast, parking, transfers: anything that can be added to a booking.', 'Añadir extra': 'Add extra', 'Editar extra': 'Edit extra', 'Guardar extra': 'Save extra',
  'En la web': 'Online', 'Añada el primero, por ejemplo el desayuno.': 'Add the first one, such as breakfast.', 'Descripción para la web': 'Description for the website', 'Se cobra': 'Charged', 'Ofrecerlo al reservar en la web': 'Offer it when booking online',

  // Guests
  'Huésped guardado': 'Guest saved', 'Borrar los datos personales': 'Erase personal data', 'Se eliminarán el nombre, el contacto y el documento de {0}. Las estancias y las facturas se conservan. No se puede deshacer.': 'The name, contact details and ID of {0} will be erased. Stays and invoices are kept. This cannot be undone.',
  'Borrar los datos': 'Erase data', 'Datos personales borrados': 'Personal data erased', 'Huéspedes': 'Guests', 'Añadir huésped': 'Add guest', 'Nombre, correo, teléfono o documento': 'Name, email, phone or ID', 'Buscar huéspedes': 'Search guests', 'No hay huéspedes con esos datos.': 'No guests match.', 'Estancias': 'Stays',
  'Tipo de documento': 'ID type', 'Pasaporte': 'Passport', 'Nacionalidad': 'Nationality', 'Fecha de nacimiento': 'Date of birth', 'NIF para facturas': 'Tax ID for invoices', 'Cliente VIP': 'VIP guest', 'Alergias, preferencias de habitación…': 'Allergies, room preferences…',
  'Protección de datos': 'Data protection', 'Descargar sus datos': 'Download their data', 'Borrar sus datos personales': 'Erase their personal data', 'Guardar huésped': 'Save guest',

  // Housekeeping
  'Primero, las habitaciones con llegada hoy.': 'Rooms with someone arriving today come first.', 'Llegada hoy': 'Arrival today', 'Vacía': 'Empty', 'Empezar': 'Start', 'Marcar limpia': 'Mark as clean', 'Terminada': 'Done', 'Marcar como sucia': 'Mark as dirty',

  // Invoices
  'Rectificar la factura {0}': 'Credit invoice {0}', 'Se emitirá una factura rectificativa por el importe total. Después podrás modificar la reserva y volver a facturarla.': 'A credit note for the full amount will be issued. You can then change the booking and invoice it again.', 'Emitir rectificativa': 'Issue credit note', 'Facturas': 'Invoices',
  'Se emiten desde la cuenta de cada reserva. Una factura no se edita: si hay un error, se rectifica y se emite otra.': 'They are issued from the account of each booking. An invoice is never edited: if there is a mistake, credit it and issue another.',
  'Cliente': 'Customer', 'Base': 'Net', 'Rectificativa': 'Credit note', 'Ver reserva': 'See booking', 'Rectificar': 'Credit', 'Todavía no se ha emitido ninguna factura.': 'You have not issued any invoices yet.',

  // Sign-in
  'Use la cuenta facilitada por la dirección del hotel.': 'Use the account provided by the hotel management.', 'Contraseña': 'Password', 'Entrando…': 'Signing in…', 'Entrar': 'Sign in',
  'Contraseña cambiada': 'Password changed', 'Cambiar contraseña': 'Change password', 'Contraseña actual': 'Current password', 'Contraseña nueva': 'New password', 'Al menos 10 caracteres. Se cerrará la sesión en los demás dispositivos.': 'At least 10 characters. Other devices will be signed out.', 'Cerrar sesión': 'Sign out',

  // Planner
  'Planning': 'Planner', 'Mover la reserva de {0}': 'Move {0}’s booking', 'Pasará a la habitación {0}, del {1} al {2}.': 'It will move to room {0}, {1} to {2}.', 'Cambia a {0}, así que el precio se recalcula.': 'The room type changes to {0}, so the price is recalculated.', 'Mover la reserva': 'Move booking', 'Reserva movida': 'Booking moved',
  'Habitación bloqueada': 'Room blocked', 'Vendida en otro canal': 'Sold on another channel', 'Este bloqueo viene del calendario importado ({0}). Se quitará solo cuando desaparezca de ese canal.': 'This block comes from the imported calendar ({0}). It will go away when it disappears from that channel.', 'Entendido': 'Got it',
  'Quitar el bloqueo': 'Remove block', '{0}, del {1} al {2}. La habitación volverá a estar a la venta.': '{0}, {1} to {2}. The room will go back on sale.', 'Bloqueo quitado': 'Block removed',
  'Arrastre una reserva para cambiarla de día o de habitación. Arrastre sobre días libres para crear una nueva.': 'Drag a booking to change its dates or room. Drag across free days to create a new one.', 'Bloquear habitación': 'Block room', 'Semana anterior': 'Previous week', 'Semana siguiente': 'Next week', 'Ver desde': 'Show from', 'Días visibles': 'Days shown', '{0} días': '{0} days',
  'Con importe pendiente': 'Balance due', 'La habitación no se podrá reservar en esas fechas.': 'The room cannot be booked on those dates.', 'Disponible de nuevo el': 'Available again on', 'Motivo': 'Reason', 'Por ejemplo, arreglo del baño': 'For example, bathroom repair',

  // Rates
  'Todas las habitaciones': 'All rooms', 'Todos los días': 'Every day', 'Tarifa guardada': 'Rate saved', 'Eliminar la tarifa {0}': 'Delete the rate {0}', 'Las reservas ya hechas conservan su precio.': 'Existing bookings keep their price.', 'Eliminar tarifa': 'Delete rate', 'Tarifa eliminada': 'Rate deleted', 'Tarifas': 'Rates',
  'Cada noche la decide una sola tarifa: gana la específica del tipo de habitación y, entre iguales, la de mayor prioridad. Sin tarifa se aplica el precio base.': 'Each night follows a single rate: one for the room type wins over a general one and, between equals, the highest priority wins. With no rate, the base price applies.',
  'Añadir tarifa': 'Add rate', 'Precio de cada noche': 'Price of each night', 'Dos semanas antes': 'Two weeks earlier', 'Dos semanas después': 'Two weeks later', 'Noches': 'Nights', 'Se aplica a': 'Applies to', 'Estancia mínima': 'Minimum stay', 'Prioridad': 'Priority', 'Cerrado a la venta': 'Closed for sale',
  'Aún no hay tarifas. Ahora se vende todo al precio base de cada tipo de habitación.': 'No rates yet. Everything sells at the base price of each room type.', 'Por ejemplo, Semana Santa': 'For example, Easter', 'Primera noche': 'First night', 'Última noche': 'Last night', 'Noches de la semana': 'Nights of the week',
  'Variación sobre el precio base': 'Change to the base price', 'Precio fijo por noche': 'Fixed price per night', 'Mínimo de noches': 'Minimum nights', 'Cerrar estas noches a la venta en la web': 'Close these nights for sale online', 'Guardar tarifa': 'Save rate', 'Editar tarifa': 'Edit rate', 'Porcentaje, negativo para rebajar': 'Percentage, negative to discount',

  // Reports
  'Por canal': 'By channel', 'Por tipo de habitación': 'By room type', 'Informes': 'Reports', 'Periodo': 'Period', 'Este mes': 'This month', 'Mes pasado': 'Last month', 'Próximo mes': 'Next month', 'Últimos 30 días': 'Last 30 days', 'Otras fechas': 'Other dates', 'Ocupación': 'Occupancy', '{0} de {1} noches vendidas': '{0} of {1} nights sold',
  'Ingresos por alojamiento': 'Room revenue', 'Más {0} en extras': 'Plus {0} in extras', 'Precio medio por noche': 'Average nightly price', 'De las noches vendidas': 'Across nights sold', 'Ingreso por habitación': 'Revenue per room', 'Contando las vacías': 'Counting empty ones', 'Reservas con llegada': 'Bookings arriving', 'Canceladas o no presentadas: {0}': 'Cancelled or no-show: {0}',
  'Ingresos por alojamiento de cada noche': 'Room revenue for each night', 'Habitaciones vendidas: {0}': 'Rooms sold: {0}', 'Ver como tabla': 'See as a table', 'Noche': 'Night', 'Vendidas': 'Sold', 'Ingresos': 'Revenue', 'Noches: {0}': 'Nights: {0}', 'Sin ventas en este periodo.': 'No sales in this period.',

  // Rooms
  'Tipo de habitación guardado': 'Room type saved', 'Habitación guardada': 'Room saved', 'Calendario leído': 'Calendar read', 'Si ya tiene reservas no se podrá eliminar, pero sí desactivar.': 'If it already has bookings it cannot be deleted, but you can deactivate it.', 'Habitaciones': 'Rooms',
  'Primero los tipos, que fijan el precio y la capacidad. Después, cada habitación con su número.': 'First the types, which set the price and how many people fit. Then each room with its number.', 'Añadir tipo': 'Add type', 'Añadir habitación': 'Add room', 'para {0}': 'for {0}', 'Editar la habitación {0}': 'Edit room {0}',
  'Añada primero un tipo de habitación': 'Start with a room type', 'Por ejemplo, Doble, a 90 € la noche y para 2 personas.': 'For example, Double, at €90 a night for 2 people.', 'Precio base por noche': 'Base price per night', 'Personas': 'People', 'Camas': 'Beds', 'Superficie en m²': 'Size in m²', 'Servicios de la habitación': 'Room amenities',
  'Separados por comas: Wifi, Balcón, Bañera': 'Separated by commas: Wi-Fi, Balcony, Bath', 'A la venta': 'On sale', 'Guardar tipo': 'Save type', 'Habitación {0}': 'Room {0}', 'Planta': 'Floor', 'Notas para el equipo': 'Notes for the team', 'En servicio': 'In service', 'Booking.com, Airbnb y otros canales': 'Booking.com, Airbnb and other channels',
  'Calendario para dar al canal': 'Calendar to give the channel', 'Calendario iCal que facilita el canal': 'iCal calendar the channel gives you',
  'Última lectura: {0}': 'Last read: {0}', 'Aún no se ha leído': 'Not read yet', 'Guardar y leer ahora': 'Save and read now', 'Guardar habitación': 'Save room', 'Editar tipo de habitación': 'Edit room type',

  // Settings
  'Hotel creado. Ahora añade las habitaciones': 'Hotel created. Now add the rooms', 'Ver la web': 'See the website', 'Añadir otro hotel': 'Add another hotel', 'El hotel': 'The hotel', 'Dirección web': 'Web address', 'Frase de presentación': 'Headline', 'Foto de portada': 'Cover photo', 'Entrada desde': 'Check-in from', 'Salida hasta': 'Check-out until',
  'Cancelación gratis, horas antes de la entrada': 'Free cancellation, hours before check-in', 'Confirmarlas automáticamente': 'Confirm them automatically', 'Zona horaria': 'Time zone', 'Moneda': 'Currency', 'Facturación': 'Invoicing',
  'Todos los precios incluyen el impuesto. En la factura se desglosa.': 'All prices include tax. The invoice shows it separately.', 'Razón social': 'Company name', 'Impuesto': 'Tax', 'Porcentaje': 'Percentage', 'Serie de las facturas': 'Invoice series', 'Ajustes del hotel': 'Hotel settings', 'Nuevo hotel': 'New hotel', 'Crear hotel': 'Create hotel',
  'Ajustes': 'Settings', 'Usuarios': 'Users', 'Registrar el primer hotel': 'Register the first hotel', 'Indique los datos del hotel. Después podrá añadir las habitaciones y las tarifas.': 'Start with the hotel’s details. You will add rooms and rates next.', 'Sin hotel asignado': 'No hotel assigned', 'Solicite a administración el acceso a un hotel.': 'Ask an administrator to give you access to one.',

  // Users
  'Reservas, huéspedes, cobros y facturas': 'Bookings, guests, payments and invoices', 'Solo el estado de limpieza de las habitaciones': 'Only the cleaning status of rooms', 'Lo anterior, más tarifas, informes y ajustes del hotel': 'All of the above, plus rates, reports and hotel settings', 'Todo, en todos los hoteles, incluidos los usuarios': 'Everything in every hotel, users included',
  'Usuario guardado': 'User saved', 'Añadir usuario': 'Add user', 'Puesto': 'Role', 'Hoteles': 'Hotels', 'Hoteles en los que trabaja': 'Hotels they work at', 'Puede entrar': 'Can sign in', 'Guardar usuario': 'Save user', 'Editar usuario': 'Edit user', 'En blanco, no cambia.': 'Leave blank to keep the current one.', 'Al menos 10 caracteres.': 'At least 10 characters.',
  // Bookings from elsewhere
  'Datos completados': 'Details completed', 'Nueva': 'New', 'Cambia': 'Changes', 'Ya estaba': 'Already here', 'Se cancela': 'Cancels', 'Cancelada en origen': 'Cancelled at the source', 'No entra': 'Rejected',
  'Esta reserva está cancelada en el hotel.': 'This booking is cancelled in the hotel.', 'El hotel no tiene ese tipo de habitación.': 'The hotel has no such room type.', 'Son varias habitaciones: escriba una fila por cada una.': 'It covers several rooms: write one row for each.', 'Falta el nombre del huésped.': "The guest's name is missing.",
  'La fecha falta o no se entiende. Escríbala como 31/12/2027.': 'The date is missing or unclear. Write it as 31/12/2027.', 'El precio no se entiende.': 'The price is unclear.', 'El importe pagado no se entiende.': 'The amount paid is unclear.', 'El número de personas no es válido.': 'The number of people is not valid.', 'El número de niños no es válido.': 'The number of children is not valid.', 'El correo no es válido.': 'The email is not valid.',
  'No se puede leer el archivo. Guárdelo como CSV o Excel y vuelva a probar.': 'The file cannot be read. Save it as CSV or Excel and try again.', 'El archivo no tiene reservas.': 'The file has no bookings.', 'El archivo es demasiado largo. Divídalo en partes de 5000 reservas.': 'The file is too long. Split it into parts of 5000 bookings.', 'En la primera fila faltan columnas: hacen falta al menos Huésped, Llegada y Salida.': 'The first row is missing columns: at least Guest, Arrival and Departure are needed.',
  'El canal ya no la incluye y el huésped llega hoy. Compruébelo con el canal.': 'The channel no longer lists it and the guest arrives today. Check with the channel.', 'Cancelada aquí, pero el canal aún la mantiene. Cancélela también allí.': 'Cancelled here, but the channel still lists it. Cancel it there too.', 'Hay un dato que no es válido en esta fila.': 'Something in this row is not valid.',
  'Entrada de reservas': 'Incoming bookings', 'Faltan datos: {0}': 'Missing details: {0}', 'Faltan datos': 'Missing details', 'Todos los canales': 'All channels', 'Nombre, correo, código, referencia o habitación': 'Name, email, code, reference or room', 'Referencia en el canal': 'Channel reference', 'Precio de la estancia': 'Price of the stay',
  'Los calendarios solo traen las fechas. Copie el resto de la página del canal.': "Calendars only bring the dates. Copy the rest from the channel's page.", 'Guardar datos': 'Save details', 'Completar datos': 'Add details', 'Datos guardados': 'Details saved',
  'Contiene las fechas ocupadas, sin datos de huéspedes. El canal solo puede leerlo si el servidor está en internet.': 'It has the taken dates and no guest details. The channel can only read it if your server is on the internet.', 'Sus reservas se registran en esta habitación. Se lee cada 15 minutos.': 'Its bookings are registered in this room. Read every 15 minutes.',
  'Horarios y moneda': 'Times and currency', 'Web de reservas, opcional': 'Booking website, optional', 'Una página pública donde el huésped reserva directamente con el hotel. Apagada, nadie de fuera lo ve.': 'A public page where guests book directly with you. While off, nobody outside sees the hotel.', 'Publicar la web y aceptar reservas': 'Publish the website and take bookings',
  'Las reservas hechas en otros sitios llegan aquí por tres vías. Las de teléfono o mostrador se apuntan con Nueva reserva.': 'Bookings made elsewhere arrive in three ways. Add phone and walk-in ones with New booking.',
  'Archivo CSV o Excel': 'CSV or Excel file', 'La lista que exporta Booking.com, el programa anterior o una hoja de cálculo. Repetir un archivo no duplica reservas.': 'The list exported by Booking.com, your previous program or your own spreadsheet. Sending a file again does not duplicate bookings.',
  'Canal de las reservas': 'Channel of the bookings', 'Elegir archivo': 'Choose file', 'Revisando…': 'Checking…', 'Descargar plantilla': 'Download template', 'Así quedaría {0}': 'What {0} would do', 'Resultado de {0}': 'Result of {0}', 'nuevas: {0}': 'new: {0}', 'cambian: {0}': 'changed: {0}', 'canceladas: {0}': 'cancelled: {0}', 'sin cambios: {0}': 'unchanged: {0}', 'no entran: {0}': 'rejected: {0}',
  'Estos tipos de habitación no se llaman igual en el hotel. Indique a cuál corresponden.': 'These room types have another name in your hotel. Choose the matching ones.', 'Seleccionar tipo': 'Choose a type', 'Importar {0}': 'Import {0}', 'Otro archivo': 'Another file', 'Fila': 'Row', 'Fechas': 'Dates', 'Importación terminada': 'Import finished',
  'Otros programas': 'Other programs', 'La web del hotel, una agencia o un gestor de canales pueden enviar cada reserva al momento con una clave.': "The hotel's website, an agency or a channel manager can send each booking right away with a key.", 'Crear clave': 'Create key', 'Nueva clave': 'New key', 'Para qué programa es': 'Which program it is for', 'Sus reservas se registran como': 'Its bookings are registered as', 'Usada por última vez: {0}': 'Last used: {0}', 'Sin usar': 'Never used', 'Aún no hay ninguna clave.': 'There are no keys yet.', 'Borrar la clave {0}': 'Delete the key {0}', 'El programa que la usa dejará de enviar reservas.': 'The program that uses it will stop sending bookings.', 'Borrar': 'Delete', 'Clave borrada': 'Key deleted',
  'Copie la clave ahora: no se volverá a mostrar.': 'Copy the key now: it will not be shown again.', 'Clave copiada': 'Key copied', 'Ver cómo se usa': 'See how to use it',
  'Calendarios': 'Calendars', 'Booking.com, Airbnb y otros dan un enlace iCal por habitación. Trae las fechas; el nombre y el precio se completan a mano.': 'Booking.com, Airbnb and others give an iCal link per room. It brings the dates; add the name and price by hand.', 'Ninguna habitación lee un calendario todavía.': 'No room reads a calendar yet.', 'Conectar una habitación': 'Connect a room', 'Opcional': 'Optional',
  'Salida pend.': 'Departing', 'Mantenimiento': 'Maintenance', 'Indique las fechas para ver las habitaciones libres.': 'Enter your dates to see the free rooms.', 'No quedan habitaciones libres en esas fechas.': 'No rooms are free on those dates.', 'Queda una habitación libre en esas fechas.': 'One room is free on those dates.', '{0} habitaciones libres en esas fechas.': '{0} rooms are free on those dates.', 'Planta {0}': 'Floor {0}', 'Hab.': 'Room', 'Acceso al registro': 'Sign in to the register', 'Turno de día': 'Day shift', 'Turno de noche': 'Night shift',
};
