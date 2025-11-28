const mysql = require('mysql2/promise'); // Usar mysql2/promise para async/await

// Configuración de la conexión a la base de datos
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'admin123', // Contraseña correcta
  database: 'psicole',
  port: 3308,
  charset: 'utf8mb4'
};

// Datos de ejemplo
const insertSampleData = async () => {
  let connection;
  try {
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conectado a la base de datos MySQL - PSICOLE');

    // Insertar colegio si no existe
    console.log('Insertando colegio...');
    await connection.query(`
      INSERT IGNORE INTO colegios (id, nombre, direccion, telefono, email) VALUES 
      (1, 'Colegio San José', 'Av. Principal 123', '123-456-789', 'info@colegiosanjose.edu')
    `);

    // Insertar cursos si no existen
    console.log('Insertando cursos...');
    await connection.query(`
      INSERT IGNORE INTO cursos (id, nombre, descripcion, colegio_id) VALUES 
      (1, 'Sala de 3 años', 'Sala de 3 años - Nivel Inicial', 1),
      (2, 'Sala de 4 años', 'Sala de 4 años - Nivel Inicial', 1),
      (3, 'Sala de 5 años', 'Sala de 5 años - Nivel Inicial', 1),
      (4, '1er Grado', 'Primer año de educación primaria', 1),
      (5, '2do Grado', 'Segundo año de educación primaria', 1),
      (6, '3er Grado', 'Tercer año de educación primaria', 1),
      (7, '4to Grado', 'Cuarto año de educación primaria', 1),
      (8, '5to Grado', 'Quinto año de educación primaria', 1),
      (9, '6to Grado', 'Sexto año de educación primaria', 1),
      (10, '1er Año', 'Primer año de educación secundaria', 1),
      (11, '2do Año', 'Segundo año de educación secundaria', 1),
      (12, '3er Año', 'Tercer año de educación secundaria', 1),
      (13, '4to Año', 'Cuarto año de educación secundaria', 1),
      (14, '5to Año', 'Quinto año de educación secundaria', 1),
      (15, '6to Año', 'Sexto año de educación secundaria', 1)
    `);

    // Insertar profesores si no existen
    console.log('Insertando profesores...');
    await connection.query(`
      INSERT IGNORE INTO usuarios_new (id, nombre, apellido, email, password, tipo_usuario) VALUES 
      (2, 'María', 'González', 'maria.gonzalez@colegio.edu', 'profesor123', 'profesor'),
      (3, 'Juan', 'Pérez', 'juan.perez@colegio.edu', 'profesor123', 'profesor'),
      (4, 'Ana', 'López', 'ana.lopez@colegio.edu', 'profesor123', 'profesor'),
      (5, 'Carlos', 'Rodríguez', 'carlos.rodriguez@colegio.edu', 'profesor123', 'profesor'),
      (6, 'Laura', 'Martínez', 'laura.martinez@colegio.edu', 'profesor123', 'profesor'),
      (7, 'Roberto', 'Fernández', 'roberto.fernandez@colegio.edu', 'profesor123', 'profesor')
    `);

    // Insertar registros de profesores
    console.log('Insertando registros de profesores...');
    await connection.query(`
      INSERT IGNORE INTO profesores (id, usuario_id, especialidad, titulo, colegio_id) VALUES 
      (1, 2, 'Matemáticas', 'Profesor de Matemáticas', 1),
      (2, 3, 'Lenguaje', 'Profesor de Lenguaje', 1),
      (3, 4, 'Ciencias', 'Profesor de Ciencias', 1),
      (4, 5, 'Historia', 'Profesor de Historia', 1),
      (5, 6, 'Educación Física', 'Profesor de Educación Física', 1),
      (6, 7, 'Arte', 'Profesor de Arte', 1)
    `);

    console.log('✅ Datos de ejemplo insertados correctamente');
    
  } catch (error) {
    console.error('❌ Error al insertar datos de ejemplo:', error);
  } finally {
    if (connection) await connection.end();
  }
};

// Ejecutar el script
insertSampleData();
