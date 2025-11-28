const mysql = require('mysql');

// Configuración de la conexión a la base de datos
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'psicole',
  port: 3308,
  charset: 'utf8mb4'
});

// Función para verificar y corregir la tabla profesores
async function fixProfesoresTable() {
  try {
    console.log('🔍 Verificando estructura de la tabla profesores...');
    
    // Verificar si la tabla existe y su estructura
    const checkTable = 'DESCRIBE profesores';
    
    db.query(checkTable, (err, results) => {
      if (err) {
        console.error('❌ Error al verificar tabla profesores:', err);
        return;
      }
      
      console.log('📋 Estructura actual de la tabla profesores:');
      console.table(results);
      
      // Verificar si tiene los campos necesarios
      const hasUsuarioId = results.some(col => col.Field === 'usuario_id');
      const hasEspecialidad = results.some(col => col.Field === 'especialidad');
      const hasTitulo = results.some(col => col.Field === 'titulo');
      
      if (!hasUsuarioId || !hasEspecialidad || !hasTitulo) {
        console.log('⚠️  La tabla profesores no tiene la estructura correcta. Recreando...');
        
        // Eliminar tabla existente
        db.query('DROP TABLE IF EXISTS profesores', (err) => {
          if (err) {
            console.error('❌ Error al eliminar tabla:', err);
            return;
          }
          
          // Crear tabla con estructura correcta
          const createTable = `
            CREATE TABLE profesores (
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
            )
          `;
          
          db.query(createTable, (err) => {
            if (err) {
              console.error('❌ Error al crear tabla profesores:', err);
              return;
            }
            
            console.log('✅ Tabla profesores recreada exitosamente');
            
            // Verificar estructura final
            db.query('DESCRIBE profesores', (err, finalResults) => {
              if (err) {
                console.error('❌ Error al verificar estructura final:', err);
                return;
              }
              
              console.log('📋 Estructura final de la tabla profesores:');
              console.table(finalResults);
              
              // Probar consulta de profesores
              testProfesoresQuery();
            });
          });
        });
      } else {
        console.log('✅ La tabla profesores tiene la estructura correcta');
        testProfesoresQuery();
      }
    });
    
  } catch (error) {
    console.error('❌ Error general:', error);
  }
}

// Función para probar la consulta de profesores
function testProfesoresQuery() {
  console.log('\n🧪 Probando consulta de profesores...');
  
  const sql = `
    SELECT u.*, p.especialidad, p.titulo, p.fecha_contratacion, p.salario, p.colegio_id
    FROM usuarios_new u 
    LEFT JOIN profesores p ON u.id = p.usuario_id 
    WHERE u.tipo_usuario = 'profesor' AND u.activo = TRUE
  `;
  
  db.query(sql, (err, results) => {
    if (err) {
      console.error('❌ Error en consulta de profesores:', err);
      return;
    }
    
    console.log('✅ Consulta de profesores ejecutada exitosamente');
    console.log(`📊 Profesores encontrados: ${results.length}`);
    
    if (results.length > 0) {
      console.log('📋 Primeros 3 profesores:');
      console.table(results.slice(0, 3));
    }
    
    db.end();
  });
}

// Conectar y ejecutar
db.connect((err) => {
  if (err) {
    console.error('❌ Error al conectar a la base de datos:', err);
    return;
  }
  console.log('✅ Conectado a la base de datos MySQL - PSICOLE');
  fixProfesoresTable();
});
