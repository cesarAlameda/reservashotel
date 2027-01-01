# Cómo contribuir

Gracias por echar una mano. Para un cambio grande, abre antes una propuesta y lo hablamos.

## Preparar el entorno

Necesitas Java 21, Maven 3.9, Node 22 y PostgreSQL 14 o posterior. Los pasos están en [docs/instalacion.md](docs/instalacion.md#desarrollo).

## Antes de enviar un cambio

```bash
cd backend && mvn verify
```

```bash
cd frontend && npm run i18n && npm test && npm run build
```

```bash
cd desktop && npm test
```

Las pruebas del servidor usan un PostgreSQL real que se descarga y arranca solo; no hace falta Docker.

## Reglas del código

- El código, las tablas y la API van en inglés. La interfaz se escribe en español y se traduce en `frontend/src/app/core/en.ts`.
- Todo lo que pertenece a un hotel se busca por identificador **y** por hotel. Una consulta solo por identificador abre los datos de otro cliente.
- El dinero es `BigDecimal` en el servidor. El total de una reserva siempre se calcula allí; nunca se acepta del navegador.
- Las migraciones publicadas no se editan: se añade otra.
- Un permiso nuevo se añade también a la tabla de `SecurityTest`.

Al contribuir aceptas que tu aportación se publique con la licencia Apache 2.0 del proyecto.
