const mysql = require('mysql');

// Configuración de la conexión a la base de datos
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  port: 3308,
  charset: 'utf8mb4'
});

// Scripts SQL para crear la base de datos y tablas
const createDatabaseSQL = `
CREATE DATABASE IF NOT EXISTS psicole_db;
USE psicole_db;

-- Tabla de usuarios (administradores, profesores, alumnos, apoderados, DAI)
CREATE TABLE IF NOT EXISTS usuarios_new (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    tipo_usuario ENUM('admin', 'profesor', 'alumno', 'apoderado', 'dai') NOT NULL,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT TRUE
);

-- Tabla de colegios
CREATE TABLE IF NOT EXISTS colegios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    direccion TEXT,
    telefono VARCHAR(20),
    email VARCHAR(150),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de cursos
CREATE TABLE IF NOT EXISTS cursos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    colegio_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE CASCADE
);

-- Tabla de asignaturas
CREATE TABLE IF NOT EXISTS asignaturas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    curso_id INT,
    profesor_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
    FOREIGN KEY (profesor_id) REFERENCES usuarios_new(id) ON DELETE CASCADE
);

-- Tabla de alumnos (extensión de usuarios)
CREATE TABLE IF NOT EXISTS alumnos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT UNIQUE,
    fecha_nacimiento DATE,
    genero ENUM('masculino', 'femenino', 'otro'),
    direccion TEXT,
    telefono VARCHAR(20),
    nombre_padre VARCHAR(100),
    nombre_madre VARCHAR(100),
    telefono_padre VARCHAR(20),
    telefono_madre VARCHAR(20),
    colegio_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
    FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE SET NULL
);

-- Tabla de profesores (extensión de usuarios)
CREATE TABLE IF NOT EXISTS profesores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT UNIQUE,
    especialidad VARCHAR(100),
    titulo VARCHAR(100),
    fecha_contratacion DATE,
    salario DECIMAL(10,2),
    colegio_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
    FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE SET NULL
);

-- Tabla de DAI (Docente de Apoyo a la Inclusión) -- REVERTIDA (se usará para informes)
-- CREATE TABLE IF NOT EXISTS dai (
--     id INT AUTO_INCREMENT PRIMARY KEY,
--     usuario_id INT UNIQUE,
--     especialidad_inclusion VARCHAR(100),
--     titulo VARCHAR(100),
--     fecha_contratacion DATE,
--     salario DECIMAL(10,2),
--     colegio_id INT,
--     area_especializacion ENUM('discapacidad_visual', 'discapacidad_auditiva', 'discapacidad_motora', 'discapacidad_intelectual', 'trastorno_espectro_autista', 'otro'),
--     certificaciones TEXT,
--     fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
--     FOREIGN KEY (usuario_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
--     FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE SET NULL
-- );

-- Tabla de registros DAI (informes de incidentes de alumnos)
CREATE TABLE IF NOT EXISTS registros_dai (
    id INT AUTO_INCREMENT PRIMARY KEY,
    alumno_id INT NOT NULL,
    tipo_incidente ENUM('disciplinario', 'academico', 'conductual', 'otro') NOT NULL,
    fech-incidente DATE NOT NULL,
    severidad ENUM('baja', 'media', 'alta', 'critica') NOT NULL,
    descripcion TEXT NOT NULL,
    accion_tomada TEXT,
    estado ENUM('abierto', 'en_proceso', 'resuelto', 'cerrado') DEFAULT 'abierto',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (alumno_id) REFERENCES alumnos(usuario_id) ON DELETE CASCADE
);

-- Tabla de matrículas (alumnos en cursos)
CREATE TABLE IF NOT EXISTS matriculas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    alumno_id INT,
    curso_id INT,
    fecha_matricula DATE NOT NULL,
    estado ENUM('activa', 'inactiva', 'graduado') DEFAULT 'activa',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (alumno_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
    FOREIGN KEY (curso_id) REFERENCES cursos(id) ON DELETE CASCADE,
    UNIQUE KEY unique_matricula (alumno_id, curso_id)
);

-- Tabla de calificaciones
CREATE TABLE IF NOT EXISTS calificaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    alumno_id INT,
    asignatura_id INT,
    nota DECIMAL(4,2) CHECK (nota >= 0 AND nota <= 10),
    fecha_calificacion DATE NOT NULL,
    tipo_evaluacion ENUM('prueba', 'trabajo', 'examen', 'otro') DEFAULT 'prueba',
    comentario TEXT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (alumno_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
    FOREIGN KEY (asignatura_id) REFERENCES asignaturas(id) ON DELETE CASCADE
);

-- Insertar datos de ejemplo
INSERT IGNORE INTO colegios (nombre, direccion, telefono, email) VALUES 
('Colegio San José', 'Av. Principal 123', '123-456-789', 'info@colegiosanjose.edu'),
('Instituto Santa María', 'Calle Secundaria 456', '987-654-321', 'contacto@ism.edu');

-- Insertar usuario administrador por defecto
INSERT IGNORE INTO usuarios_new (nombre, apellido, email, password, tipo_usuario) VALUES 
('Admin', 'Sistema', 'admin@psicole.com', 'admin123', 'admin');
`;

// Función para inicializar la base de datos
async function initDatabase() {
  try {
    // Conectar a MySQL sin especificar base de datos
    await new Promise((resolve, reject) => {
      db.connect((err) => {
        if (err) {
          console.error('Error al conectar a MySQL:', err);
          reject(err);
          return;
        }
        console.log('✅ Conectado a MySQL');
        resolve();
      });
    });

    // Ejecutar scripts SQL
    await new Promise((resolve, reject) => {
      db.query(createDatabaseSQL, (err, results) => {
        if (err) {
          console.error('Error al crear la base de datos:', err);
          reject(err);
          return;
        }
        console.log('✅ Base de datos y tablas creadas exitosamente');
        resolve(results);
      });
    });

    console.log('✅ Inicialización completada');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la inicialización:', error);
    process.exit(1);
  }
}

// Ejecutar inicialización
initDatabase();
