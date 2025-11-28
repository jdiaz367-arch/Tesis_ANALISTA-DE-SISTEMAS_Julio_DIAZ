# Configuración de MySQL para PSICOLE

## Opción 1: Docker (Recomendado - Más fácil)

Si tienes Docker instalado:

1. **Ejecutar MySQL con Docker:**
   ```bash
   docker-compose up -d
   ```

2. **Configurar la base de datos:**
   ```bash
   node setup-database.js
   ```

3. **Iniciar el servidor:**
   ```bash
   node server.js
   ```

## Opción 2: XAMPP (Fácil)

1. **Descargar e instalar XAMPP:**
   - Ve a: https://www.apachefriends.org/download.html
   - Descarga XAMPP para Windows
   - Instálalo

2. **Configurar MySQL:**
   - Abre XAMPP Control Panel
   - Haz clic en "Config" junto a MySQL
   - Selecciona "my.ini"
   - Cambia la línea `port=3306` por `port=3308`
   - Guarda el archivo

3. **Iniciar MySQL:**
   - En XAMPP Control Panel, haz clic en "Start" junto a MySQL

4. **Configurar la base de datos:**
   ```bash
   node setup-database.js
   ```

5. **Iniciar el servidor:**
   ```bash
   node server.js
   ```

## Opción 3: MySQL Server (Avanzado)

1. **Descargar MySQL Server:**
   - Ve a: https://dev.mysql.com/downloads/mysql/
   - Descarga "MySQL Installer for Windows"

2. **Instalar MySQL:**
   - Ejecuta el instalador
   - Selecciona "Server only" o "Custom"
   - Configura el puerto como 3308
   - Establece la contraseña del usuario root (o déjala vacía)

3. **Configurar la base de datos:**
   ```bash
   node setup-database.js
   ```

4. **Iniciar el servidor:**
   ```bash
   node server.js
   ```

## Verificar que todo funciona

1. **Verificar que MySQL esté ejecutándose:**
   ```bash
   netstat -ano | findstr :3308
   ```

2. **Probar la API:**
   ```bash
   curl http://localhost:3000/api/alumnos
   ```

3. **Abrir la aplicación:**
   - Ve a: http://localhost:3000
   - O ejecuta: `npm run dev` para el frontend

## Solución de problemas

### Error: "ECONNREFUSED"
- MySQL no está ejecutándose
- Verifica que el puerto 3308 esté disponible
- Asegúrate de que MySQL esté iniciado

### Error: "Access denied"
- Verifica las credenciales en `server.js`
- Asegúrate de que el usuario root no tenga contraseña

### Error: "Database doesn't exist"
- Ejecuta: `node setup-database.js`

## Estructura de archivos

- `server.js` - Servidor principal con MySQL
- `setup-database.js` - Script para configurar la base de datos
- `docker-compose.yml` - Configuración de Docker (opcional)
- `psicole.sql` - Esquema de la base de datos
