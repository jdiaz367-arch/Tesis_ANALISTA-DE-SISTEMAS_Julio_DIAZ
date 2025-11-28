const mysql = require('mysql');

// Configuración de la conexión a MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'psicole',
  port: 3308,
  charset: 'utf8mb4'
});

// Datos de usuarios del backup
const usuariosData = [
  { id: 1, nombre: 'Admin', apellido: 'Sistema', email: 'admin@psicole.com', password: 'admin123', tipo_usuario: 'admin', activo: 1 },
  { id: 2, nombre: 'María', apellido: 'González', email: 'maria.gonzalez@psicole.com', password: 'prof123', tipo_usuario: 'profesor', activo: 0 },
  { id: 3, nombre: 'Carlos', apellido: 'Rodríguez', email: 'carlos.rodriguez@psicole.com', password: 'prof456', tipo_usuario: 'profesor', activo: 0 },
  { id: 4, nombre: 'Ana', apellido: 'López', email: 'ana.lopez@psicole.com', password: 'alum123', tipo_usuario: 'alumno', activo: 1 },
  { id: 5, nombre: 'Juan', apellido: 'Martínez', email: 'juan.martinez@psicole.com', password: 'alum456', tipo_usuario: 'alumno', activo: 1 },
  { id: 6, nombre: 'Sofía', apellido: 'Hernández', email: 'sofia.hernandez@psicole.com', password: 'alum789', tipo_usuario: 'alumno', activo: 1 },
  { id: 7, nombre: 'julio', apellido: 'DIAZ', email: 'diazjuliojose367@gmail.com', password: '1234', tipo_usuario: 'profesor', activo: 1 },
  { id: 8, nombre: 'Jose', apellido: 'argento', email: 'jar@gmail.com', password: '1234', tipo_usuario: 'alumno', activo: 0 },
  { id: 9, nombre: 'qwert', apellido: 'weqrqwer', email: 'asdfgsd@gmail.com', password: '1212', tipo_usuario: 'alumno', activo: 0 },
  { id: 10, nombre: 'Julio José', apellido: 'Diaz', email: 'diaz@gmail.com', password: 'password123', tipo_usuario: 'alumno', activo: 1 },
  { id: 11, nombre: 'jujuju', apellido: 'dddddd', email: 'ddddd@gmail.com', password: '12321', tipo_usuario: '', activo: 0 },
  { id: 12, nombre: 'pepe', apellido: 'pepe', email: 'pepe@gmail.com', password: '11111', tipo_usuario: '', activo: 1 }
];

// Función para restaurar los datos
async function restoreData() {
  try {
    console.log('🔌 Conectando a MySQL...');
    
    // Conectar a MySQL
    await new Promise((resolve, reject) => {
      db.connect((err) => {
        if (err) {
          console.error('❌ Error al conectar a MySQL:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Conectado a MySQL exitosamente');
        resolve();
      });
    });

    console.log('🗄️ Limpiando tabla usuarios_new...');
    
    // Limpiar la tabla usuarios_new
    await new Promise((resolve, reject) => {
      db.query('DELETE FROM usuarios_new', (err) => {
        if (err) {
          console.log('⚠️ No se pudo limpiar la tabla (puede que no exista):', err.message);
        } else {
          console.log('✅ Tabla usuarios_new limpiada');
        }
        resolve();
      });
    });

    console.log('🗄️ Insertando datos de usuarios...');
    
    // Insertar los datos de usuarios
    for (const usuario of usuariosData) {
      await new Promise((resolve, reject) => {
        const sql = 'INSERT INTO usuarios_new (id, nombre, apellido, email, password, tipo_usuario, activo) VALUES (?, ?, ?, ?, ?, ?, ?)';
        db.query(sql, [usuario.id, usuario.nombre, usuario.apellido, usuario.email, usuario.password, usuario.tipo_usuario, usuario.activo], (err) => {
          if (err) {
            console.error(`❌ Error al insertar usuario ${usuario.nombre}:`, err.message);
          } else {
            console.log(`✅ Usuario ${usuario.nombre} ${usuario.apellido} insertado`);
          }
          resolve();
        });
      });
    }

    console.log('✅ Datos restaurados exitosamente');
    console.log('🚀 Ahora puedes ejecutar: node server.js');
    console.log('👥 Alumnos disponibles:');
    console.log('   - Ana López (ana.lopez@psicole.com)');
    console.log('   - Juan Martínez (juan.martinez@psicole.com)');
    console.log('   - Sofía Hernández (sofia.hernandez@psicole.com)');
    console.log('   - Julio José Diaz (diaz@gmail.com)');
    console.log('   - pepe pepe (pepe@gmail.com)');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
    process.exit(1);
  }
}

// Ejecutar restauración
restoreData();
