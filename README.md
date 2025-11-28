# 🎓 PSICOLE - Sistema de Gestión Escolar

PSICOLE es un sistema completo de gestión escolar desarrollado con **Vue.js 3** en el frontend y **Node.js + Express** en el backend, utilizando **MySQL** como base de datos.

## ✨ Características Principales

### 🔐 Gestión de Usuarios
- **Administradores**: Control total del sistema
- **Profesores**: Gestión de asignaturas y calificaciones
- **Alumnos**: Acceso a calificaciones y asistencia

### 📚 Gestión Académica
- **Alumnos**: Registro completo con información personal y familiar
- **Cursos**: Organización por colegios y grados
- **Asignaturas**: Asignación de profesores y cursos
- **Profesores**: Perfiles con especialidades y títulos

### 🚨 Departamento de Asuntos Internos (DAI)
- Registro de incidentes disciplinarios, académicos y conductuales
- Sistema de severidad y seguimiento de casos
- Estados de resolución (Abierto, En Proceso, Resuelto, Cerrado)

### 📊 Reportes y Seguimiento
- Calificaciones por asignatura
- Control de asistencia
- Matrículas por curso
- Historial de incidentes DAI

## 🚀 Instalación y Configuración

### Prerrequisitos
- **Node.js** (versión 16 o superior)
- **MySQL** (versión 8.0 o superior)
- **npm** o **yarn**

### 1. Clonar el Repositorio
```bash
git clone <url-del-repositorio>
cd tesispsicole
```

### 2. Instalar Dependencias
```bash
# Instalar dependencias del backend
npm install

# Instalar dependencias del frontend
cd src
npm install
cd ..
```

### 3. Configurar Base de Datos
1. Crear una base de datos MySQL llamada `psicole`
2. Importar el archivo `psicole.sql`:
```bash
mysql -u root -p psicole < psicole.sql
```

### 4. Configurar Variables de Entorno
Editar `server.js` y ajustar la configuración de la base de datos:
```javascript
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'tu-contraseña',
  database: 'psicole',
  port: 3306, // o el puerto que uses
  charset: 'utf8mb4'
});
```

### 5. Iniciar el Sistema
```bash
# Terminal 1: Iniciar backend
npm start

# Terminal 2: Iniciar frontend (desde la carpeta src)
cd src
npm run dev
```

## 🌐 Acceso al Sistema

- **URL Backend**: http://localhost:3000
- **URL Frontend**: http://localhost:5173 (o el puerto que asigne Vite)
- **Credenciales por defecto**:
  - Email: `admin@psicole.com`
  - Contraseña: `admin123`

## 📱 Funcionalidades por Módulo

### 👥 Gestión de Usuarios
- ✅ Crear usuarios (Admin, Profesor, Alumno)
- ✅ Editar información de usuarios
- ✅ Eliminar usuarios (marcar como inactivo)
- ✅ Listado con filtros y búsqueda

### 👨‍🎓 Gestión de Alumnos
- ✅ Registro completo con datos personales
- ✅ Información familiar (padres, tutores)
- ✅ Asignación a colegios
- ✅ Edición y eliminación de registros

### 👨‍🏫 Gestión de Profesores
- ✅ Registro con especialidades y títulos
- ✅ Fechas de contratación y salarios
- ✅ Asignación a colegios
- ✅ Gestión completa de perfiles

### 📚 Gestión de Cursos
- ✅ Crear cursos por colegio
- ✅ Descripciones detalladas
- ✅ Edición y eliminación
- ✅ Relación con asignaturas

### 📖 Gestión de Asignaturas
- ✅ Crear asignaturas por curso
- ✅ Asignar profesores
- ✅ Descripciones y contenido
- ✅ Gestión completa del catálogo

### 🚨 Departamento DAI
- ✅ Registro de incidentes
- ✅ Clasificación por tipo y severidad
- ✅ Seguimiento de estados
- ✅ Acciones tomadas y resoluciones

## 🗄️ Estructura de la Base de Datos

### Tablas Principales
- **usuarios_new**: Usuarios del sistema
- **colegios**: Instituciones educativas
- **cursos**: Grados y niveles
- **asignaturas**: Materias por curso
- **alumnos**: Datos extendidos de estudiantes
- **profesores**: Datos extendidos de docentes
- **dai**: Registros de asuntos internos
- **calificaciones**: Notas por asignatura
- **asistencia**: Control de presencia
- **matriculas**: Alumnos inscritos en cursos

## 🔧 Tecnologías Utilizadas

### Frontend
- **Vue.js 3** - Framework progresivo
- **Composition API** - API moderna de Vue
- **Vite** - Build tool rápido
- **Tailwind CSS** - Framework de utilidades CSS
- **Axios** - Cliente HTTP

### Backend
- **Node.js** - Runtime de JavaScript
- **Express.js** - Framework web
- **MySQL** - Base de datos relacional
- **CORS** - Middleware para CORS
- **Body Parser** - Parsing de requests

## 📁 Estructura del Proyecto

```
tesispsicole/
├── src/                    # Frontend Vue.js
│   ├── components/        # Componentes reutilizables
│   ├── views/            # Vistas de la aplicación
│   ├── router.js         # Configuración de rutas
│   └── main.js           # Punto de entrada
├── server.js              # Servidor Express
├── psicole.sql            # Script de base de datos
├── package.json           # Dependencias del proyecto
└── README.md             # Este archivo
```

## 🚀 API Endpoints

### Usuarios
- `GET /api/usuarios` - Obtener todos los usuarios
- `POST /api/usuarios` - Crear nuevo usuario
- `PUT /api/usuarios/:id` - Actualizar usuario
- `DELETE /api/usuarios/:id` - Eliminar usuario

### Alumnos
- `GET /api/alumnos` - Obtener todos los alumnos
- `POST /api/alumnos` - Crear nuevo alumno
- `PUT /api/alumnos/:id` - Actualizar alumno
- `DELETE /api/alumnos/:id` - Eliminar alumno

### Profesores
- `GET /api/profesores` - Obtener todos los profesores
- `POST /api/profesores` - Crear nuevo profesor
- `PUT /api/profesores/:id` - Actualizar profesor
- `DELETE /api/profesores/:id` - Eliminar profesor

### Cursos
- `GET /api/cursos` - Obtener todos los cursos
- `POST /api/cursos` - Crear nuevo curso
- `PUT /api/cursos/:id` - Actualizar curso
- `DELETE /api/cursos/:id` - Eliminar curso

### Asignaturas
- `GET /api/asignaturas` - Obtener todas las asignaturas
- `POST /api/asignaturas` - Crear nueva asignatura
- `PUT /api/asignaturas/:id` - Actualizar asignatura
- `DELETE /api/asignaturas/:id` - Eliminar asignatura

### DAI
- `GET /api/dai` - Obtener todos los registros DAI
- `POST /api/dai` - Crear nuevo registro DAI
- `PUT /api/dai/:id` - Actualizar registro DAI
- `DELETE /api/dai/:id` - Eliminar registro DAI

## 🎯 Próximas Funcionalidades

- [ ] Sistema de notificaciones
- [ ] Reportes avanzados con gráficos
- [ ] Módulo de comunicación padres-profesores
- [ ] Sistema de mensajería interna
- [ ] Módulo de horarios y calendario
- [ ] App móvil nativa

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 📞 Soporte

Si tienes alguna pregunta o necesitas ayuda:

- 📧 Email: soporte@psicole.com
- 💬 Issues: [GitHub Issues](https://github.com/tu-usuario/tesispsicole/issues)
- 📖 Documentación: [Wiki del Proyecto](https://github.com/tu-usuario/tesispsicole/wiki)

## 🙏 Agradecimientos

- **Vue.js Team** por el increíble framework
- **Express.js** por el servidor web robusto
- **MySQL** por la base de datos confiable
- **Cursor** por la excelente experiencia de desarrollo

---

**Desarrollado con ❤️ para la gestión educativa moderna**
