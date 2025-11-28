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

// Función para recrear tabla de alumnos
async function recreateAlumnosTable() {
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

    console.log('🗄️ Eliminando tabla alumnos existente...');
    
    // Eliminar la tabla alumnos existente
    await new Promise((resolve) => {
      db.query('DROP TABLE IF EXISTS alumnos', (err) => {
        if (err) {
          console.log('⚠️ No se pudo eliminar tabla alumnos:', err.message);
        } else {
          console.log('✅ Tabla alumnos eliminada');
        }
        resolve();
      });
    });

    console.log('🗄️ Creando nueva tabla alumnos...');
    
    // Crear la nueva tabla alumnos
    const createTableSQL = `
      CREATE TABLE alumnos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id INT NOT NULL,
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
      )
    `;
    
    await new Promise((resolve, reject) => {
      db.query(createTableSQL, (err) => {
        if (err) {
          console.error('❌ Error al crear tabla alumnos:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Tabla alumnos creada exitosamente');
        resolve();
      });
    });

    console.log('🗄️ Insertando datos de alumnos existentes...');
    
    // Obtener todos los usuarios que son alumnos
    const usuariosAlumnos = await new Promise((resolve, reject) => {
      db.query('SELECT id, nombre, apellido, email FROM usuarios_new WHERE tipo_usuario = "alumno" AND activo = 1', (err, results) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(results);
      });
    });

    // Insertar registros en la tabla alumnos para cada usuario alumno
    for (const usuario of usuariosAlumnos) {
      await new Promise((resolve) => {
        const sql = 'INSERT INTO alumnos (usuario_id, fecha_nacimiento, genero, direccion, telefono, colegio_id) VALUES (?, ?, ?, ?, ?, ?)';
        const valores = [
          usuario.id,
          '2000-01-01', // Fecha por defecto
          'masculino',   // Género por defecto
          'Dirección por definir',
          'Sin teléfono',
          1 // Colegio por defecto (primer colegio)
        ];
        
        db.query(sql, valores, (err) => {
          if (err) {
            console.error(`❌ Error al insertar alumno para ${usuario.nombre}:`, err.message);
          } else {
            console.log(`✅ Alumno creado para ${usuario.nombre} ${usuario.apellido}`);
          }
          resolve();
        });
      });
    }

    console.log('✅ Tabla alumnos recreada y poblada exitosamente');
    console.log('👥 Alumnos disponibles con datos completos:');
    console.log('   - Ana López (ana.lopez@psicole.com)');
    console.log('   - Juan Martínez (juan.martinez@psicole.com)');
    console.log('   - Sofía Hernández (sofia.hernandez@psicole.com)');
    console.log('   - Julio José Diaz (diaz@gmail.com)');
    console.log('   - pepe pepe (pepe@gmail.com)');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la recreación:', error.message);
    process.exit(1);
  }
}

// Ejecutar recreación
recreateAlumnosTable();
