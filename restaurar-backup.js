const mysql = require('mysql');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Configuración de la conexión a MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  port: 3308,
  charset: 'utf8mb4'
});

// Función para listar backups disponibles
function listBackups() {
  const backupsDir = path.join(__dirname, 'backups');
  
  if (!fs.existsSync(backupsDir)) {
    console.log('❌ No se encontró la carpeta de backups');
    return [];
  }
  
  const backups = fs.readdirSync(backupsDir)
    .filter(item => {
      const itemPath = path.join(backupsDir, item);
      return fs.statSync(itemPath).isDirectory() && item.startsWith('backup_');
    })
    .map(item => {
      const itemPath = path.join(backupsDir, item);
      const infoPath = path.join(itemPath, 'backup-info.json');
      let info = {};
      
      if (fs.existsSync(infoPath)) {
        try {
          info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
        } catch (error) {
          console.log(`⚠️ Error al leer info de ${item}:`, error.message);
        }
      }
      
      return {
        name: item,
        path: itemPath,
        date: info.fecha || 'Fecha desconocida',
        description: info.descripcion || 'Sin descripción'
      };
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  
  return backups;
}

// Función para restaurar la base de datos
async function restoreDatabase(backupPath) {
  return new Promise((resolve, reject) => {
    console.log('🗄️ Restaurando base de datos...');
    
    // Buscar archivo SQL en el backup
    const files = fs.readdirSync(backupPath);
    const sqlFile = files.find(file => file.endsWith('.sql'));
    
    if (!sqlFile) {
      reject(new Error('No se encontró archivo SQL en el backup'));
      return;
    }
    
    const sqlFilePath = path.join(backupPath, sqlFile);
    console.log('📄 Archivo SQL encontrado:', sqlFile);
    
    // Leer contenido del archivo SQL
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');
    
    // Conectar a MySQL
    db.connect((err) => {
      if (err) {
        reject(err);
        return;
      }
      
      console.log('✅ Conectado a MySQL');
      
      // Crear base de datos si no existe
      db.query('CREATE DATABASE IF NOT EXISTS psicole', (err) => {
        if (err) {
          reject(err);
          return;
        }
        
        console.log('✅ Base de datos psicole creada/verificada');
        
        // Usar la base de datos
        db.query('USE psicole', (err) => {
          if (err) {
            reject(err);
            return;
          }
          
          console.log('✅ Usando base de datos psicole');
          
          // Ejecutar queries SQL
          const queries = sqlContent
            .split(';')
            .map(query => query.trim())
            .filter(query => query && !query.startsWith('--') && !query.startsWith('/*'));
          
          let completedQueries = 0;
          
          queries.forEach((query, index) => {
            if (!query) {
              completedQueries++;
              if (completedQueries === queries.length) {
                console.log('✅ Base de datos restaurada exitosamente');
                resolve();
              }
              return;
            }
            
            db.query(query, (err) => {
              if (err) {
                console.log(`⚠️ Error en query ${index + 1}:`, err.message);
              }
              
              completedQueries++;
              if (completedQueries === queries.length) {
                console.log('✅ Base de datos restaurada exitosamente');
                resolve();
              }
            });
          });
        });
      });
    });
  });
}

// Función para restaurar archivos
function restoreFiles(backupPath) {
  console.log('📁 Restaurando archivos...');
  
  const importantFiles = [
    'server.js',
    'package.json',
    'vite.config.js',
    'index.html',
    'README.md'
  ];
  
  const importantDirs = [
    'src',
    'public',
    'config'
  ];
  
  // Restaurar archivos importantes
  importantFiles.forEach(file => {
    const sourcePath = path.join(backupPath, file);
    const destPath = path.join(__dirname, file);
    
    if (fs.existsSync(sourcePath)) {
      fs.copyFileSync(sourcePath, destPath);
      console.log(`✅ Restaurado: ${file}`);
    } else {
      console.log(`⚠️ No encontrado en backup: ${file}`);
    }
  });
  
  // Restaurar directorios importantes
  importantDirs.forEach(dir => {
    const sourcePath = path.join(backupPath, dir);
    const destPath = path.join(__dirname, dir);
    
    if (fs.existsSync(sourcePath)) {
      // Eliminar directorio destino si existe
      if (fs.existsSync(destPath)) {
        fs.rmSync(destPath, { recursive: true, force: true });
      }
      
      // Copiar directorio
      copyDirectoryRecursive(sourcePath, destPath);
      console.log(`✅ Restaurado directorio: ${dir}`);
    } else {
      console.log(`⚠️ No encontrado en backup: ${dir}`);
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

// Función para instalar dependencias
function installDependencies() {
  return new Promise((resolve, reject) => {
    console.log('📦 Instalando dependencias...');
    
    exec('npm install', (error, stdout, stderr) => {
      if (error) {
        console.log('⚠️ Error al instalar dependencias:', error.message);
        console.log('💡 Ejecuta manualmente: npm install');
        resolve(); // Continuar aunque falle
        return;
      }
      
      console.log('✅ Dependencias instaladas exitosamente');
      resolve();
    });
  });
}

// Función principal
async function restoreBackup(backupName = null) {
  try {
    console.log('🔄 Iniciando restauración del sistema PSICOLE...');
    
    // Listar backups disponibles
    const backups = listBackups();
    
    if (backups.length === 0) {
      console.log('❌ No se encontraron backups disponibles');
      console.log('💡 Ejecuta primero: node backup-automatico.js');
      process.exit(1);
    }
    
    // Seleccionar backup
    let selectedBackup;
    
    if (backupName) {
      // Si se especifica un nombre de backup, buscarlo
      selectedBackup = backups.find(b => b.name === backupName);
      if (!selectedBackup) {
        console.log(`❌ No se encontró el backup: ${backupName}`);
        console.log('📋 Backups disponibles:');
        backups.forEach((backup, index) => {
          console.log(`   ${index + 1}. ${backup.name}`);
        });
        process.exit(1);
      }
    } else {
      // Si no se especifica un nombre, usar el más reciente por defecto
      selectedBackup = backups[0];
      console.log('ℹ️  No se especificó un backup, se usará el más reciente.');
    }
    
    console.log(`📋 Backup seleccionado: ${selectedBackup.name}`);
    console.log(`📅 Fecha: ${selectedBackup.date}`);
    console.log(`📝 Descripción: ${selectedBackup.description}`);
    
    // Confirmar restauración
    console.log('\n⚠️  ADVERTENCIA: Esta operación sobrescribirá los archivos actuales');
    console.log('💡 Para continuar, ejecuta: node restaurar-backup.js [nombre_backup] confirm');
    if (process.argv[process.argv.length - 1] !== 'confirm') {
      console.log('\n📋 Backups disponibles:');
      backups.forEach((backup, index) => {
        console.log(`   ${index + 1}. ${backup.name}`);
      });
      console.log('\n💡 Para restaurar un backup específico:');
      console.log('   node restaurar-backup.js <nombre_backup> confirm');
      process.exit(0);
    }
    
    // Restaurar base de datos
    await restoreDatabase(selectedBackup.path);
    
    // Restaurar archivos
    restoreFiles(selectedBackup.path);
    
    // Instalar dependencias
    await installDependencies();
    
    console.log('\n🎉 ¡Restauración completada exitosamente!');
    console.log('📋 Próximos pasos:');
    console.log('   1. Verificar que MySQL esté ejecutándose');
    console.log('   2. Ejecutar: node server.js');
    console.log('   3. Abrir: http://localhost:3000');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
    process.exit(1);
  }
}

// Ejecutar restauración
let backupName = null;
if (process.argv.length > 2 && process.argv[2] !== 'confirm') {
  backupName = process.argv[2];
}

restoreBackup(backupName);
