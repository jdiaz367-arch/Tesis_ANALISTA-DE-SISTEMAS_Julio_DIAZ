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

// Función para migrar datos de profesores
async function migrateProfesoresData() {
  try {
    console.log('🔄 Iniciando migración de datos de profesores...');
    
    // Obtener todos los usuarios que son profesores
    const getProfesores = `
      SELECT id, nombre, apellido, email 
      FROM usuarios_new 
      WHERE tipo_usuario = 'profesor' AND activo = TRUE
    `;
    
    db.query(getProfesores, (err, profesores) => {
      if (err) {
        console.error('❌ Error al obtener profesores:', err);
        return;
      }
      
      console.log(`📊 Profesores encontrados: ${profesores.length}`);
      
      profesores.forEach((profesor, index) => {
        console.log(`\n🔄 Procesando profesor ${index + 1}/${profesores.length}: ${profesor.nombre} ${profesor.apellido}`);
        
        // Verificar si ya existe un registro en la tabla profesores
        const checkExists = 'SELECT id FROM profesores WHERE usuario_id = ?';
        
        db.query(checkExists, [profesor.id], (err, existing) => {
          if (err) {
            console.error(`❌ Error al verificar profesor ${profesor.id}:`, err);
            return;
          }
          
          if (existing.length === 0) {
            // Crear nuevo registro en tabla profesores
            const insertProfesor = `
              INSERT INTO profesores (usuario_id, especialidad, titulo, fecha_contratacion, colegio_id) 
              VALUES (?, ?, ?, ?, ?)
            `;
            
            // Datos por defecto para completar la información
            const especialidad = 'Por definir';
            const titulo = 'Por definir';
            const fechaContratacion = new Date().toISOString().split('T')[0]; // Fecha actual
            const colegioId = null; // Se puede asignar después
            
            db.query(insertProfesor, [profesor.id, especialidad, titulo, fechaContratacion, colegioId], (err) => {
              if (err) {
                console.error(`❌ Error al insertar profesor ${profesor.id}:`, err);
              } else {
                console.log(`✅ Profesor ${profesor.nombre} ${profesor.apellido} migrado exitosamente`);
              }
            });
          } else {
            console.log(`ℹ️  Profesor ${profesor.nombre} ${profesor.apellido} ya existe en tabla profesores`);
          }
        });
      });
      
      // Esperar un poco y luego verificar el resultado final
      setTimeout(() => {
        verifyFinalResult();
      }, 2000);
    });
    
  } catch (error) {
    console.error('❌ Error general:', error);
  }
}

// Función para verificar el resultado final
function verifyFinalResult() {
  console.log('\n🔍 Verificando resultado final...');
  
  const finalQuery = `
    SELECT 
      u.id,
      u.nombre,
      u.apellido,
      u.email,
      p.especialidad,
      p.titulo,
      p.fecha_contratacion,
      p.colegio_id
    FROM usuarios_new u 
    LEFT JOIN profesores p ON u.id = p.usuario_id 
    WHERE u.tipo_usuario = 'profesor' AND u.activo = TRUE
    ORDER BY u.nombre, u.apellido
  `;
  
  db.query(finalQuery, (err, results) => {
    if (err) {
      console.error('❌ Error en consulta final:', err);
      return;
    }
    
    console.log('✅ Consulta final ejecutada exitosamente');
    console.log(`📊 Total de profesores con datos completos: ${results.length}`);
    
    if (results.length > 0) {
      console.log('\n📋 Lista completa de profesores:');
      console.table(results);
    }
    
    // Verificar si hay profesores sin datos
    const profesoresSinDatos = results.filter(p => !p.especialidad || p.especialidad === 'Por definir');
    if (profesoresSinDatos.length > 0) {
      console.log(`\n⚠️  Profesores que necesitan completar información: ${profesoresSinDatos.length}`);
      console.table(profesoresSinDatos);
    }
    
    console.log('\n🎉 Migración completada. Ahora puedes usar la aplicación normalmente.');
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
  migrateProfesoresData();
});
