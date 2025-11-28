require('dotenv').config(); // Añadimos esto para leer el archivo .env
const mysql = require('mysql2/promise'); // Usar la versión con promesas para async/await

// Configuración de la conexión a MySQL
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '', // CORREGIDO: Usar la contraseña del .env
  database: process.env.DB_NAME || 'psicole',
  port: parseInt(process.env.DB_PORT) || 3308,
  charset: 'utf8mb4',
  multipleStatements: true // Permitir múltiples sentencias SQL
};

// Datos de usuarios del backup
// CORREGIDO: Se eliminaron duplicados y se corrigieron datos inválidos.
const usuariosData = [
  { id: 1, nombre: 'Admin', apellido: 'Sistema', email: 'admin@psicole.com', password: 'admin123', tipo_usuario: 'admin', activo: 1 },
  { id: 2, nombre: 'María', apellido: 'González', email: 'maria.gonzalez@psicole.com', password: 'prof123', tipo_usuario: 'profesor', activo: 1 },
  { id: 3, nombre: 'Carlos', apellido: 'Rodríguez', email: 'carlos.rodriguez@psicole.com', password: 'prof456', tipo_usuario: 'profesor', activo: 1 },
  { id: 4, nombre: 'Ana', apellido: 'López', email: 'ana.lopez@psicole.com', password: 'alum123', tipo_usuario: 'alumno', activo: 1 },
  { id: 5, nombre: 'Juan', apellido: 'Martínez', email: 'juan.martinez@psicole.com', password: 'alum456', tipo_usuario: 'alumno', activo: 1 },
  { id: 6, nombre: 'Sofía', apellido: 'Hernández', email: 'sofia.hernandez@psicole.com', password: 'alum789', tipo_usuario: 'alumno', activo: 1 },
  { id: 7, nombre: 'julio', apellido: 'DIAZ', email: 'diazjuliojose367@gmail.com', password: '1234', tipo_usuario: 'profesor', activo: 1 },
  { id: 8, nombre: 'Jose', apellido: 'argento', email: 'jar@gmail.com', password: '1234', tipo_usuario: 'alumno', activo: 1 },
  { id: 9, nombre: 'qwert', apellido: 'weqrqwer', email: 'asdfgsd@gmail.com', password: '1212', tipo_usuario: 'alumno', activo: 1 },
  { id: 10, nombre: 'Julio José', apellido: 'Diaz', email: 'diaz@gmail.com', password: 'password123', tipo_usuario: 'alumno', activo: 1 },
  // CORREGIDO: Los siguientes usuarios tenían tipo_usuario vacío, lo que causa un error. Se asigna un rol válido.
  { id: 11, nombre: 'jujuju', apellido: 'dddddd', email: 'ddddd@gmail.com', password: '12321', tipo_usuario: 'alumno', activo: 0 },
  { id: 12, nombre: 'pepe', apellido: 'pepe', email: 'pepe@gmail.com', password: '11111', tipo_usuario: 'apoderado', activo: 1 }
];

// Función para crear tabla y restaurar datos
async function createTableAndRestore() {
  let connection;
  try {
    console.log('🔌 Conectando a MySQL...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conectado a MySQL exitosamente');

    console.log('🗄️ Creando tabla usuarios_new...');

    // Crear la tabla usuarios_new
    const createTableSQL = `
      DROP TABLE IF EXISTS usuarios_new;
      CREATE TABLE IF NOT EXISTS usuarios_new (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        apellido VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        tipo_usuario ENUM('admin', 'profesor', 'alumno', 'apoderado', 'dai') NOT NULL,
        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        activo BOOLEAN DEFAULT TRUE
      )
    `;

    await connection.query(createTableSQL);
    console.log('✅ Tabla usuarios_new creada exitosamente');

    console.log('🗄️ Limpiando tabla usuarios_new...');

    // TRUNCATE es más rápido que DELETE para vaciar una tabla
    await connection.query('TRUNCATE TABLE usuarios_new');
    console.log('✅ Tabla usuarios_new limpiada');

    console.log('🗄️ Insertando datos de usuarios...');

    // Insertar los datos de usuarios
    for (const usuario of usuariosData) {
      // Usamos un bloque try/catch dentro del bucle para que un usuario inválido no detenga todo el script
      try {
        const sql = 'INSERT INTO usuarios_new (id, nombre, apellido, email, password, tipo_usuario, activo) VALUES (?, ?, ?, ?, ?, ?, ?)';
        await connection.query(sql, [usuario.id, usuario.nombre, usuario.apellido, usuario.email, usuario.password, usuario.tipo_usuario, usuario.activo]);
        console.log(`✅ Usuario ${usuario.nombre} ${usuario.apellido} insertado`);
      } catch (err) {
        console.error(`❌ Error al insertar usuario ${usuario.nombre}:`, err.message);
      }
    }

    console.log('✅ Datos restaurados exitosamente');
    console.log('🚀 Ahora puedes ejecutar: node server.js');

  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Conexión a MySQL cerrada.');
    }
    process.exit(0);
  }
}

// Ejecutar restauración
createTableAndRestore();
