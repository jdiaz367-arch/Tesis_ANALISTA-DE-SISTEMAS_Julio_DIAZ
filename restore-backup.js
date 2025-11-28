require('dotenv').config(); // Cargar variables de entorno
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

// Configuración de la conexión a MySQL (sin especificar base de datos)
// AHORA USA LAS VARIABLES DE ENTORNO
const connectionConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  port: process.env.DB_PORT || 3308,
  charset: 'utf8mb4',
  multipleStatements: true // Necesario para ejecutar el script SQL completo
};

// Leer el archivo de backup
const backupPath = path.join(__dirname, 'backups', 'psicole_backup_2025-08-19T21-57-59-761Z.sql');
const backupSQL = fs.readFileSync(backupPath, 'utf8');

// Función para restaurar la base de datos
async function restoreBackup() {
  let connection;
  try {
    console.log('🔌 Conectando a MySQL...');
    connection = await mysql.createConnection(connectionConfig);
    console.log('✅ Conectado a MySQL exitosamente');

    console.log('🗄️ Restaurando base de datos desde el backup...');
    await connection.query(backupSQL);
    console.log('✅ Base de datos restaurada exitosamente desde el backup');

    console.log('✅ Restauración completada');
    console.log('🚀 Ahora puedes ejecutar: node server.js');
  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
    console.log('\n💡 Soluciones posibles:');
    console.log('1. Asegúrate de que MySQL esté instalado y ejecutándose.');
    console.log(`2. Verifica que el puerto ${connectionConfig.port} esté disponible y que las credenciales sean correctas.`);
    console.log('3. Si usas Docker: `docker-compose up -d`.');
    console.log('4. Si usas XAMPP: inicia MySQL desde el panel de control.');
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
    process.exit(0);
  }
}

// Ejecutar restauración
restoreBackup();
