# HU25 — Banco de Formatos y Plantillas

## Persistencia y almacenamiento

Aplicar `database/migrations/hu25_banco_formatos.sql` antes de usar los endpoints. Los archivos se guardan en un bucket privado de Supabase Storage cuando están configurados `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; en desarrollo local se guardan fuera de `public/`, bajo `.storage/document-templates/`. La descarga siempre pasa por la ruta autenticada/segmentada por rol, salvo formatos marcados como públicos.

## API

- `GET /api/v1/plantillas?category=&stage=`: versiones vigentes permitidas al rol o públicas.
- `GET /api/v1/plantillas?includeInactive=true`: histórico completo, solo ADMIN.
- `POST /api/v1/plantillas`: publicación multipart; requiere archivo y metadatos.
- `PUT /api/v1/plantillas/[id]`: edita metadatos o publica una versión superior con archivo.
- `DELETE /api/v1/plantillas/[id]`: desactivación lógica.
- `GET /api/v1/plantillas/[id]/download`: entrega el archivo solo si está vigente y permitido.

Se admiten PDF, DOC, DOCX y XLSX de hasta 15 MB. La publicación de una versión superior archiva la anterior y mantiene su archivo en el histórico; las versiones archivadas ya no son descargables.
