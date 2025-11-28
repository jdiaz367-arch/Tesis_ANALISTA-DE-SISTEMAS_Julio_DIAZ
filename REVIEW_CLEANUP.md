## Archivos marcados para revisión (no se eliminan aún)

Revisión para limpieza del proyecto. Nada se ha borrado; esta lista sirve como checklist.

### Eliminar ahora (seguros)
- `src/package.json`: Duplicado del `package.json` raíz; el build usa el del root.
- `src/index.js`: No es importado por ningún archivo.
- `src/node.js`: Servidor Express alterno no utilizado; el proyecto usa `server.js` en la raíz.
- `src/components/reportes.vue`: Duplicado de `src/views/Reportes.vue` (vista en uso).
- `public/fondopsicole.png`: No referenciado en el código.
- `public/vite.svg`: No referenciado en el código.

### Probablemente sin uso (confirmar antes de borrar)
- `src/components/Admin.vue`, `src/components/Layout.vue`, `src/components/Sidebar.vue`, `src/components/SidebarGroup.vue`, `src/components/Usuarios.vue`: No hay referencias/imports en el código actual.
- `src/assets/vue.svg`: No referenciado.
- `src/assets/tailwind.css`: No se importa en el proyecto.
- `src/tailwind.config.js`: Archivo de configuración inválido (contiene comando) y no utilizado.
- Carpeta `imagenes/` completa: No hay referencias desde el app (los assets en uso están en `src/assets` o `public`).

### Mantener (en uso)
- `src/assets/logo.png`: Usado en `src/views/login.vue`.
- `src/assets/oficina.jpg`: Usado como fondo en `src/views/Menu.vue`.
- `public/logopsicole.png`: Usado como favicon en `index.html`.
- `index.html`, `vite.config.js`, `src/main.js`, `src/router.js`, `src/views/**`, `server.js`.

### Notas
- Si en el futuro se decide usar Tailwind, crear un `tailwind.config.js` válido y asegurar que `src/assets/tailwind.css` se importe en `main.js` o en la raíz de estilos.
- Si alguno de los componentes en `src/components` se reactivará, agregar sus imports explícitos donde se vayan a usar.



































