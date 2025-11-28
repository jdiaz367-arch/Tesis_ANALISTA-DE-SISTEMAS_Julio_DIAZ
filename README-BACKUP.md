# 🔄 Sistema de Backup - PSICOLE

## 📋 Descripción

Sistema completo de backup y restauración para el proyecto PSICOLE. Permite crear copias de seguridad automáticas de la base de datos y archivos del sistema, así como restaurar el sistema desde cualquier backup disponible.

## 🚀 Características

- ✅ **Backup completo**: Base de datos MySQL + código fuente
- ✅ **Backup automático**: Script fácil de ejecutar
- ✅ **Restauración simple**: Un comando para restaurar todo
- ✅ **Información detallada**: Metadatos de cada backup
- ✅ **Validación de integridad**: Verificación de archivos
- ✅ **Instalación automática**: Dependencias incluidas

## 📁 Estructura de Backups

```
backups/
├── backup_2025-08-23T01-28-47-879Z/
│   ├── backup-info.json          # Información del backup
│   ├── psicole_backup_*.sql      # Base de datos MySQL
│   ├── server.js                 # Servidor Node.js
│   ├── package.json              # Dependencias
│   ├── src/                      # Código fuente Vue.js
│   ├── public/                   # Archivos públicos
│   └── config/                   # Configuraciones
└── ...
```

## 🛠️ Comandos Disponibles

### Crear Backup

```bash
# Crear backup automático completo
node backup-automatico.js
```

**Incluye:**
- Base de datos MySQL (psicole)
- Código fuente completo (src/)
- Archivos de configuración
- Dependencias (package.json)
- Información de restauración

### Restaurar Backup

```bash
# Ver backups disponibles
node restaurar-backup.js

# Restaurar backup más reciente
node restaurar-backup.js confirm

# Restaurar backup específico
node restaurar-backup.js backup_2025-08-23T01-28-47-879Z confirm
```

## 📊 Información del Backup

Cada backup incluye un archivo `backup-info.json` con:

```json
{
  "timestamp": "2025-08-23T01-28-48-073Z",
  "fecha": "22/8/2025, 22:28:48",
  "version": "1.0.0",
  "descripcion": "Backup automático del sistema PSICOLE",
  "archivos_incluidos": [
    "Base de datos MySQL (psicole)",
    "Código fuente (src/)",
    "Archivos de configuración",
    "Dependencias (package.json)"
  ],
  "instrucciones_restauracion": [
    "1. Restaurar la base de datos desde el archivo .sql",
    "2. Instalar dependencias: npm install",
    "3. Configurar variables de entorno si es necesario",
    "4. Ejecutar: node server.js"
  ]
}
```

## 🔧 Proceso de Restauración

### 1. Listar Backups Disponibles
```bash
node restaurar-backup.js
```

### 2. Seleccionar Backup
- **Automático**: Usa el backup más reciente
- **Específico**: Especifica el nombre del backup

### 3. Confirmar Restauración
```bash
node restaurar-backup.js confirm
```

### 4. Proceso Automático
1. ✅ Restaurar base de datos MySQL
2. ✅ Restaurar archivos del sistema
3. ✅ Instalar dependencias (npm install)
4. ✅ Verificar integridad

## ⚠️ Consideraciones Importantes

### Antes de Restaurar
- **Hacer backup actual**: Crear backup antes de restaurar
- **Verificar MySQL**: Asegurar que MySQL esté ejecutándose
- **Puerto disponible**: Verificar que el puerto 3000 esté libre

### Durante la Restauración
- **Sobrescribe archivos**: Los archivos actuales se reemplazan
- **Base de datos**: Se restaura completamente
- **Dependencias**: Se reinstalan automáticamente

### Después de Restaurar
- **Verificar servidor**: `node server.js`
- **Probar aplicación**: http://localhost:3000
- **Verificar datos**: Comprobar que los datos estén correctos

## 🗄️ Base de Datos

### Tablas Incluidas
- `usuarios_new` - Usuarios del sistema
- `alumnos` - Información de estudiantes
- `colegios` - Instituciones educativas

### Estructura del Backup SQL
```sql
-- Estructura de tabla usuarios_new
DROP TABLE IF EXISTS `usuarios_new`;
CREATE TABLE `usuarios_new` (...);

-- Datos de tabla usuarios_new
INSERT INTO `usuarios_new` VALUES (...);

-- Estructura de tabla alumnos
DROP TABLE IF EXISTS `alumnos`;
CREATE TABLE `alumnos` (...);

-- Datos de tabla alumnos
INSERT INTO `alumnos` VALUES (...);
```

## 🔍 Solución de Problemas

### Error: "No se encontraron backups"
```bash
# Crear backup primero
node backup-automatico.js
```

### Error: "MySQL no está ejecutándose"
```bash
# Verificar MySQL
# En Windows: Servicios > MySQL
# En Linux: sudo systemctl status mysql
```

### Error: "Puerto 3000 en uso"
```bash
# Terminar proceso
taskkill /F /IM node.exe
# O cambiar puerto en server.js
```

### Error: "Dependencias no instaladas"
```bash
# Instalar manualmente
npm install
```

## 📈 Mantenimiento

### Limpieza de Backups Antiguos
```bash
# Eliminar backups de más de 30 días
# (Implementar script de limpieza automática)
```

### Backup Programado
```bash
# Crear tarea programada en Windows
# O cron job en Linux
```

## 🎯 Mejores Prácticas

1. **Backup regular**: Crear backup antes de cambios importantes
2. **Verificación**: Probar restauración en entorno de desarrollo
3. **Documentación**: Mantener registro de cambios importantes
4. **Seguridad**: Almacenar backups en ubicación segura
5. **Pruebas**: Verificar integridad de backups regularmente

## 📞 Soporte

Si encuentras problemas:

1. **Verificar logs**: Revisar mensajes de error
2. **Comprobar MySQL**: Asegurar conexión a base de datos
3. **Verificar permisos**: Comprobar permisos de archivos
4. **Revisar dependencias**: Verificar package.json

---

**Sistema de Backup PSICOLE v1.0.0**  
*Desarrollado para garantizar la seguridad y recuperación de datos*







