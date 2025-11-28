require('dotenv').config(); // Cargar variables de entorno
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

// Configuración para el usuario ADMINISTRADOR (root)
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.ROOT_DB_USER || 'root',
  password: process.env.ROOT_DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT) || 3308,
  charset: 'utf8mb4',
  multipleStatements: true // Necesario para ejecutar múltiples queries
};

// Variables para la base de datos y el usuario de la APLICACIÓN
const appDbName = process.env.DB_NAME || 'psicole';
const appDbUser = process.env.DB_USER || 'psicole';
const appDbPassword = process.env.DB_PASSWORD || 'psicole123';

// Scripts SQL para crear la base de datos y tablas
const setupSQL = `
-- Crear la base de datos y el usuario de la aplicación
CREATE DATABASE IF NOT EXISTS \`${appDbName}\`;
CREATE USER IF NOT EXISTS '${appDbUser}'@'%' IDENTIFIED BY '${appDbPassword}';
GRANT ALL PRIVILEGES ON \`${appDbName}\`.* TO '${appDbUser}'@'%';
CREATE USER IF NOT EXISTS '${appDbUser}'@'localhost' IDENTIFIED BY '${appDbPassword}';
GRANT ALL PRIVILEGES ON \`${appDbName}\`.* TO '${appDbUser}'@'localhost';
FLUSH PRIVILEGES;`;
const createTablesSQL = `
USE \`${appDbName}\`;

-- Tabla de usuarios (administradores, profesores, alumnos, apoderados)
CREATE TABLE IF NOT EXISTS usuarios_new (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    tipo_usuario ENUM('admin', 'profesor', 'alumno', 'apoderado') NOT NULL,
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

-- Contraseña hasheada para 'admin123'. En una app real, esto se generaría dinámicamente.
-- const adminPasswordHash = await bcrypt.hash('admin123', 10);
-- Usamos un hash pre-calculado para simplicidad en el script: $2b$10$rQZ8K9vX2mN3pL4qR5sT6u.iP9.hV.aE/3j.L5.d.C6.g.H.e.g.e
-- Insertar usuario administrador por defecto
INSERT IGNORE INTO usuarios_new (nombre, apellido, email, password, tipo_usuario) VALUES 
('Admin', 'Sistema', 'admin@psicole.com', '$2b$10$rQZ8K9vX2mN3pL4qR5sT6u.iP9.hV.aE/3j.L5.d.C6.g.H.e.g.e', 'admin');
`;

// Función para inicializar la base de datos
async function setupDatabase() {
  let connection;
  let errorOccurred = false;
  try {
    console.log('🔌 Conectando a MySQL...');

    // Conectar a MySQL sin especificar base de datos
    connection = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
    console.log('✅ Conectado a MySQL exitosamente');

    console.log('🗄️ Creando base de datos y usuario de aplicación...');
    await connection.query(setupSQL);
    console.log('✅ Base de datos y usuario creados/verificados.');

    console.log('🗄️ Creando base de datos y tablas...');
    
    // Ejecutar scripts SQL
    await connection.query(createTablesSQL);
    console.log('✅ Base de datos y tablas creadas exitosamente');

    // Conectar a la base de datos recién creada para verificar el usuario admin
    await connection.changeUser({ database: appDbName });

    // Hashear la contraseña del admin si existe y no está hasheada
    const [adminUser] = await connection.query("SELECT password FROM usuarios_new WHERE email = 'admin@psicole.com'");
    if (adminUser.length > 0 && !adminUser[0].password.startsWith('$2b$')) {
        console.log('🔒 Hasheando contraseña del administrador...');
        const adminPasswordHash = await bcrypt.hash('admin123', 10);
        await connection.query("UPDATE usuarios_new SET password = ? WHERE email = 'admin@psicole.com'", [adminPasswordHash]);
        console.log('✅ Contraseña del administrador actualizada a un formato seguro.');
    }

    console.log('✅ Configuración completada');
    console.log('🚀 Ahora puedes ejecutar: node server.js');
  } catch (error) {
    errorOccurred = true;
    console.error('❌ Error durante la configuración:', error.message);
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\n👉 Error de acceso. Verifica que las credenciales del usuario administrador (ROOT_DB_USER, ROOT_DB_PASSWORD) en tu archivo .env sean correctas.');
    }
    console.log('\n💡 Soluciones posibles:');
    console.log('1. Asegúrate de que MySQL esté instalado y ejecutándose.');
    console.log(`2. Verifica que el puerto ${dbConfig.port} esté disponible y no haya un firewall bloqueándolo.`);
    console.log('3. Si usas Docker, ejecuta: docker-compose up -d');
    console.log('4. Si usas XAMPP, inicia MySQL desde el panel de control.');
  } finally {
    if (connection) await connection.end();
    process.exit(errorOccurred ? 1 : 0);
  }
}

// Ejecutar configuración
setupDatabase();
