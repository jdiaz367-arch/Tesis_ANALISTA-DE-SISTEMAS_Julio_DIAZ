import mysql from 'mysql2/promise';

// Configuración de la conexión a MySQL
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '123psicole',
  database: 'psicole_db',
  port: 3308,
  charset: 'utf8mb4'
};

async function checkTableStructure() {
  let connection;
  try {
    console.log('🔌 Conectando a MySQL...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conectado a MySQL exitosamente');

    console.log('📋 Verificando estructura de tabla usuarios...');
    const [usuariosFields] = await connection.query('DESCRIBE usuarios');
    console.log('✅ Estructura de tabla usuarios:');
    console.table(usuariosFields);

    console.log('📋 Verificando estructura de tabla profesores...');
    const [profesoresFields] = await connection.query('DESCRIBE profesores');
    console.log('✅ Estructura de tabla profesores:');
    console.table(profesoresFields);

  } catch (error) {
    console.error('❌ Error durante la verificación:', error.message);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Conexión a MySQL cerrada.');
    }
    process.exit(0);
  }
}

checkTableStructure();
