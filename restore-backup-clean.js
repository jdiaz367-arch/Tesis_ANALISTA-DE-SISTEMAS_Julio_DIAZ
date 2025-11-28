const mysql = require('mysql');
const fs = require('fs');
const path = require('path');

// Configuración de la conexión a MySQL (sin especificar base de datos)
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  port: 3308,
  charset: 'utf8mb4'
});

// Leer el archivo de backup
const backupPath = path.join(__dirname, 'backups', 'psicole_backup_2025-08-19T21-57-59-761Z.sql');
const backupSQL = fs.readFileSync(backupPath, 'utf8');

// Función para ejecutar queries SQL de forma segura
function executeQueries(queries) {
  return new Promise((resolve, reject) => {
    let currentIndex = 0;
    
    function executeNext() {
      if (currentIndex >= queries.length) {
        resolve();
        return;
      }
      
      const query = queries[currentIndex].trim();
      if (!query || query.startsWith('--') || query.startsWith('/*')) {
        currentIndex++;
        executeNext();
        return;
      }
      
      console.log(`Ejecutando query ${currentIndex + 1}/${queries.length}: ${query.substring(0, 50)}...`);
      
      db.query(query, (err, results) => {
        if (err) {
          // Ignorar errores de tablas que no existen
          if (err.message.includes('doesn\'t exist') || err.message.includes('Unknown table')) {
            console.log(`⚠️ Ignorando error: ${err.message}`);
            currentIndex++;
            executeNext();
            return;
          }
          console.error(`Error en query ${currentIndex + 1}:`, err.message);
          console.error('Query problemática:', query);
          reject(err);
          return;
        }
        
        currentIndex++;
        executeNext();
      });
    }
    
    executeNext();
  });
}

// Función para restaurar la base de datos
async function restoreBackup() {
  try {
    console.log('🔌 Conectando a MySQL...');
    
    // Conectar a MySQL sin especificar base de datos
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

    console.log('🗄️ Creando base de datos...');
    
    // Crear la base de datos primero
    await new Promise((resolve, reject) => {
      db.query('CREATE DATABASE IF NOT EXISTS psicole', (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });

    console.log('🗄️ Usando base de datos psicole...');
    
    // Usar la base de datos
    await new Promise((resolve, reject) => {
      db.query('USE psicole', (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });

    console.log('🗄️ Limpiando tablas existentes...');
    
    // Lista de tablas a eliminar (en orden inverso para evitar problemas de foreign keys)
    const tablesToDrop = [
      'calificaciones',
      'asistencia', 
      'matriculas',
      'asignaturas',
      'cursos',
      'profesores',
      'alumnos',
      'usuarios_new',
      'usuarios',
      'informes',
      'colegios'
    ];
    
    for (const table of tablesToDrop) {
      try {
        await new Promise((resolve) => {
          db.query(`DROP TABLE IF EXISTS ${table}`, (err) => {
            if (err) {
              console.log(`⚠️ No se pudo eliminar tabla ${table}: ${err.message}`);
            } else {
              console.log(`✅ Tabla ${table} eliminada`);
            }
            resolve();
          });
        });
      } catch (error) {
        console.log(`⚠️ Error al eliminar tabla ${table}: ${error.message}`);
      }
    }

    console.log('🗄️ Restaurando tablas desde el backup...');
    
    // Dividir el SQL en queries individuales
    const queries = backupSQL
      .split(';')
      .map(query => query.trim())
      .filter(query => query && !query.startsWith('--') && !query.startsWith('/*'));
    
    // Ejecutar las queries
    await executeQueries(queries);

    console.log('✅ Base de datos restaurada exitosamente desde el backup');
    console.log('🚀 Ahora puedes ejecutar: node server.js');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
    process.exit(1);
  }
}

// Ejecutar restauración
restoreBackup();
