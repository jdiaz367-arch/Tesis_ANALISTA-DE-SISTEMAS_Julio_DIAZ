const mysql = require('mysql');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Configuración de la conexión a MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'psicole',
  port: 3308,
  charset: 'utf8mb4'
});

// Función para crear timestamp
function getTimestamp() {
  const now = new Date();
  return now.toISOString().replace(/[:.]/g, '-');
}

// Función para crear directorio de backup
function createBackupDirectory() {
  const timestamp = getTimestamp();
  const backupDir = path.join(__dirname, 'backups', `backup_${timestamp}`);
  
  if (!fs.existsSync(path.join(__dirname, 'backups'))) {
    fs.mkdirSync(path.join(__dirname, 'backups'));
  }
  
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
  }
  
  return backupDir;
}

// Función para hacer backup de la base de datos
async function backupDatabase(backupDir) {
  return new Promise((resolve, reject) => {
    console.log('🗄️ Haciendo backup de la base de datos...');
    
    const timestamp = getTimestamp();
    const sqlFile = path.join(backupDir, `psicole_backup_${timestamp}.sql`);
    
    // Comando para mysqldump
    const command = `mysqldump -h localhost -P 3308 -u root --password="" psicole > "${sqlFile}"`;
    
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.log('⚠️ No se pudo usar mysqldump, creando backup manual...');
        // Si mysqldump no está disponible, crear backup manual
        createManualBackup(backupDir, timestamp).then(resolve).catch(reject);
        return;
      }
      
      console.log('✅ Backup de base de datos creado:', sqlFile);
      resolve(sqlFile);
    });
  });
}

// Función para crear backup manual de la base de datos
async function createManualBackup(backupDir, timestamp) {
  return new Promise((resolve, reject) => {
    console.log('🗄️ Creando backup manual de la base de datos...');
    
    const sqlFile = path.join(backupDir, `psicole_backup_${timestamp}.sql`);
    let backupContent = '';
    
    // Obtener estructura y datos de todas las tablas
    const tables = ['usuarios_new', 'alumnos', 'colegios'];
    
    let completedTables = 0;
    
    tables.forEach(table => {
      // Obtener estructura de la tabla
      db.query(`SHOW CREATE TABLE ${table}`, (err, results) => {
        if (err) {
          console.log(`⚠️ No se pudo obtener estructura de ${table}:`, err.message);
        } else {
          backupContent += `\n-- Estructura de tabla ${table}\n`;
          backupContent += `DROP TABLE IF EXISTS \`${table}\`;\n`;
          backupContent += results[0]['Create Table'] + ';\n\n';
          
          // Obtener datos de la tabla
          db.query(`SELECT * FROM ${table}`, (err, dataResults) => {
            if (err) {
              console.log(`⚠️ No se pudo obtener datos de ${table}:`, err.message);
            } else if (dataResults.length > 0) {
              backupContent += `-- Datos de tabla ${table}\n`;
              backupContent += `INSERT INTO \`${table}\` VALUES\n`;
              
              const values = dataResults.map(row => {
                const rowValues = Object.values(row).map(value => {
                  if (value === null) return 'NULL';
                  if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
                  return value;
                });
                return `(${rowValues.join(', ')})`;
              });
              
              backupContent += values.join(',\n') + ';\n\n';
            }
            
            completedTables++;
            if (completedTables === tables.length) {
              // Escribir archivo de backup
              fs.writeFileSync(sqlFile, backupContent);
              console.log('✅ Backup manual de base de datos creado:', sqlFile);
              resolve(sqlFile);
            }
          });
        }
      });
    });
  });
}

// Función para copiar archivos importantes
function copyImportantFiles(backupDir) {
  console.log('📁 Copiando archivos importantes...');
  
  const importantFiles = [
    'server.js',
    'package.json',
    'package-lock.json',
    'vite.config.js',
    'index.html',
    'README.md'
  ];
  
  const importantDirs = [
    'src',
    'public',
    'config'
  ];
  
  // Copiar archivos importantes
  importantFiles.forEach(file => {
    const sourcePath = path.join(__dirname, file);
    const destPath = path.join(backupDir, file);
    
    if (fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, destPath);
      console.log(`✅ Copiado: ${file}`);
    } else {
      console.log(`⚠️ No encontrado: ${file}`);
    }
  });
  
  // Copiar directorios importantes
  importantDirs.forEach(dir => {
    const sourcePath = path.join(__dirname, dir);
    const destPath = path.join(backupDir, dir);
    
    if (fs.existsSync(sourcePath)) {
      copyDirectoryRecursive(sourcePath, destPath);
      console.log(`✅ Copiado directorio: ${dir}`);
    } else {
      console.log(`⚠️ No encontrado directorio: ${dir}`);
    }
  });
}

// Función para copiar directorios recursivamente
function copyDirectoryRecursive(source, destination) {
  if (!fs.existsSync(destination)) {
    fs.mkdirSync(destination, { recursive: true });
  }
  
  const items = fs.readdirSync(source);
  
  items.forEach(item => {
    const sourcePath = path.join(source, item);
    const destPath = path.join(destination, item);
    
    if (fs.statSync(sourcePath).isDirectory()) {
      copyDirectoryRecursive(sourcePath, destPath);
    } else {
      fs.copyFileSync(sourcePath, destPath);
    }
  });
}

// Función para crear archivo de información del backup
function createBackupInfo(backupDir) {
  const timestamp = getTimestamp();
  const info = {
    timestamp: timestamp,
    fecha: new Date().toLocaleString('es-ES'),
    version: '1.0.0',
    descripcion: 'Backup automático del sistema PSICOLE',
    archivos_incluidos: [
      'Base de datos MySQL (psicole)',
      'Código fuente (src/)',
      'Archivos de configuración',
      'Dependencias (package.json)'
    ],
    instrucciones_restauracion: [
      '1. Restaurar la base de datos desde el archivo .sql',
      '2. Instalar dependencias: npm install',
      '3. Configurar variables de entorno si es necesario',
      '4. Ejecutar: node server.js'
    ]
  };
  
  const infoFile = path.join(backupDir, 'backup-info.json');
  fs.writeFileSync(infoFile, JSON.stringify(info, null, 2));
  console.log('✅ Información de backup creada:', infoFile);
}

// Función principal
async function createBackup() {
  try {
    console.log('🚀 Iniciando backup automático del sistema PSICOLE...');
    
    // Crear directorio de backup
    const backupDir = createBackupDirectory();
    console.log('📁 Directorio de backup creado:', backupDir);
    
    // Conectar a la base de datos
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
    
    // Hacer backup de la base de datos
    await backupDatabase(backupDir);
    
    // Copiar archivos importantes
    copyImportantFiles(backupDir);
    
    // Crear archivo de información
    createBackupInfo(backupDir);
    
    console.log('\n🎉 ¡Backup completado exitosamente!');
    console.log('📁 Ubicación:', backupDir);
    console.log('📋 Archivos incluidos:');
    console.log('   - Base de datos MySQL');
    console.log('   - Código fuente completo');
    console.log('   - Archivos de configuración');
    console.log('   - Dependencias');
    console.log('   - Información de restauración');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante el backup:', error.message);
    process.exit(1);
  }
}

// Ejecutar backup
createBackup();
