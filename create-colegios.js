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

// Función para crear tabla de colegios
async function createColegios() {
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

    console.log('🗄️ Creando tabla colegios...');
    
    // Crear la tabla colegios
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS colegios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(200) NOT NULL,
        direccion TEXT,
        telefono VARCHAR(20),
        email VARCHAR(150),
        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    
    await new Promise((resolve, reject) => {
      db.query(createTableSQL, (err) => {
        if (err) {
          console.error('❌ Error al crear tabla colegios:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Tabla colegios creada exitosamente');
        resolve();
      });
    });

    console.log('🗄️ Insertando datos de colegios...');
    
    // Datos de colegios de ejemplo
    const colegiosData = [
      { nombre: 'Colegio San José', direccion: 'Av. Principal 123', telefono: '123-456-789', email: 'info@colegiosanjose.edu' },
      { nombre: 'Instituto Santa María', direccion: 'Calle Secundaria 456', telefono: '987-654-321', email: 'contacto@ism.edu' },
      { nombre: 'Escuela Técnica N°1', direccion: 'Ruta Nacional 7, Km 45', telefono: '555-123-456', email: 'info@et1.edu.ar' },
      { nombre: 'Colegio San Martín', direccion: 'Belgrano 789', telefono: '444-789-123', email: 'admin@sanmartin.edu' }
    ];
    
    // Insertar los datos de colegios
    for (const colegio of colegiosData) {
      await new Promise((resolve) => {
        const sql = 'INSERT INTO colegios (nombre, direccion, telefono, email) VALUES (?, ?, ?, ?)';
        db.query(sql, [colegio.nombre, colegio.direccion, colegio.telefono, colegio.email], (err) => {
          if (err) {
            if (err.code === 'ER_DUP_ENTRY') {
              console.log(`⚠️ Colegio ${colegio.nombre} ya existe`);
            } else {
              console.error(`❌ Error al insertar colegio ${colegio.nombre}:`, err.message);
            }
          } else {
            console.log(`✅ Colegio ${colegio.nombre} insertado`);
          }
          resolve();
        });
      });
    }

    console.log('✅ Tabla colegios creada y poblada exitosamente');
    console.log('🏫 Colegios disponibles:');
    console.log('   - Colegio San José');
    console.log('   - Instituto Santa María');
    console.log('   - Escuela Técnica N°1');
    console.log('   - Colegio San Martín');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la creación:', error.message);
    process.exit(1);
  }
}

// Ejecutar creación
createColegios();
