# Cómo contribuir

Las contribuciones son bienvenidas. Para un cambio grande, abra antes una [propuesta](https://github.com/cesarAlameda/reservashotel/issues/new/choose) para acordar el enfoque.

## Preparar el entorno

Requiere Java 21, Maven 3.9, Node 22 y PostgreSQL 14 o posterior. Los pasos están en la [guía de instalación](docs/instalacion.md#desarrollo).

## Antes de enviar un cambio

Ejecute las comprobaciones de las partes que haya tocado, desde la raíz del repositorio. Son las mismas que hace la integración continua.

Servidor:

```bash
cd backend && mvn verify
```

Interfaz, tras instalar las dependencias con `npm ci`:

```bash
cd frontend && npm run i18n && npm test && npm run build
```

Cliente de escritorio:

```bash
cd desktop && npm test
```

Las pruebas del servidor descargan y arrancan su propio PostgreSQL; no necesitan Docker ni una base de datos instalada.

## Reglas del código

- El código, las tablas y la API van en inglés. La interfaz se escribe en español y se traduce en `frontend/src/app/core/en.ts`.
- Todo lo que pertenece a un hotel se busca por identificador **y** por hotel. Una consulta solo por identificador abre los datos de otro cliente.
- El dinero es `BigDecimal` en el servidor. El total de una reserva siempre se calcula allí; nunca se acepta del navegador.
- Las migraciones publicadas no se editan: se añade otra.
- Un permiso nuevo se añade también a la tabla de `SecurityTest`.

## Licencia

Al contribuir, acepta que su aportación se publique con la licencia [Apache 2.0](LICENSE) del proyecto.
