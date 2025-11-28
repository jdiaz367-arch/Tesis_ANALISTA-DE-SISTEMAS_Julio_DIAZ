const mysql = require('mysql');
const fs = require('fs');
const path = require('path');

// Configuración de la base de datos
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'psicole',
  port: 3308
};

// Crear directorio de backup si no existe
const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir);
}

// Función para crear backup de la base de datos
const backupDatabase = async () => {
  const connection = mysql.createConnection(dbConfig);
  
  try {
    console.log('🔄 Conectando a la base de datos...');
    await new Promise((resolve, reject) => {
      connection.connect((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    
    console.log('✅ Conectado a la base de datos');
    
    // Generar timestamp para el nombre del archivo
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `psicole_backup_${timestamp}.sql`;
    const backupPath = path.join(backupDir, backupFileName);
    
    console.log(`📁 Creando backup: ${backupFileName}`);
    
    // Obtener todas las tablas
    const tables = await new Promise((resolve, reject) => {
      connection.query('SHOW TABLES', (err, results) => {
        if (err) reject(err);
        else resolve(results.map(row => Object.values(row)[0]));
      });
    });
    
    console.log(`📊 Tablas encontradas: ${tables.length}`);
    
    let backupContent = '';
    
    // Agregar headers del backup
    backupContent += `-- =============================================\n`;
    backupContent += `-- BACKUP DE LA BASE DE DATOS PSICOLE\n`;
    backupContent += `-- Fecha: ${new Date().toLocaleString('es-ES')}\n`;
    backupContent += `-- Generado automáticamente\n`;
    backupContent += `-- =============================================\n\n`;
    
    backupContent += `-- Crear base de datos si no existe\n`;
    backupContent += `CREATE DATABASE IF NOT EXISTS psicole;\n`;
    backupContent += `USE psicole;\n\n`;
    
    // Para cada tabla, generar estructura y datos
    for (const table of tables) {
      console.log(`   📊 Procesando tabla: ${table}`);
      
      // Obtener estructura de la tabla
      const structure = await new Promise((resolve, reject) => {
        connection.query(`SHOW CREATE TABLE ${table}`, (err, results) => {
          if (err) reject(err);
          else resolve(results[0]['Create Table']);
        });
      });
      
      backupContent += `-- =============================================\n`;
      backupContent += `-- TABLA: ${table}\n`;
      backupContent += `-- =============================================\n\n`;
      
      // Agregar estructura
      backupContent += `-- Eliminar tabla si existe\n`;
      backupContent += `DROP TABLE IF EXISTS ${table};\n\n`;
      
      // Agregar CREATE TABLE
      backupContent += `${structure};\n\n`;
      
      // Obtener datos de la tabla
      const data = await new Promise((resolve, reject) => {
        connection.query(`SELECT * FROM ${table}`, (err, results) => {
          if (err) reject(err);
          else resolve(results);
        });
      });
      
      // Agregar datos si existen
      if (data.length > 0) {
        backupContent += `-- Insertar datos\n`;
        
        // Obtener nombres de columnas
        const columns = Object.keys(data[0]);
        backupContent += `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n`;
        
        // Agregar cada fila de datos
        const rows = data.map(row => {
          const values = columns.map(col => {
            const value = row[col];
            if (value === null) return 'NULL';
            if (typeof value === 'string') return `'${value.replace(/'/g, "''")}'`;
            return value;
          });
          return `(${values.join(', ')})`;
        });
        
        backupContent += rows.join(',\n') + ';\n\n';
        console.log(`      ✅ ${data.length} registros respaldados`);
      } else {
        backupContent += `-- Tabla vacía\n\n`;
        console.log(`      ℹ️ Tabla vacía`);
      }
    }
    
    // Agregar información final
    backupContent += `-- =============================================\n`;
    backupContent += `-- BACKUP COMPLETADO EXITOSAMENTE\n`;
    backupContent += `-- Archivo: ${backupFileName}\n`;
    backupContent += `-- Tamaño: ${(backupContent.length / 1024).toFixed(2)} KB\n`;
    backupContent += `-- Tablas: ${tables.length}\n`;
    backupContent += `-- =============================================\n`;
    
    // Escribir archivo de backup
    fs.writeFileSync(backupPath, backupContent, 'utf8');
    
    console.log('\n🎉 ¡Backup de la base de datos completado!');
    console.log(`📁 Archivo: ${backupFileName}`);
    console.log(`📊 Tamaño: ${(backupContent.length / 1024).toFixed(2)} KB`);
    console.log(`📋 Tablas: ${tables.length}`);
    
    // Crear backup de archivos importantes
    await backupImportantFiles(timestamp);
    
  } catch (error) {
    console.error('❌ Error durante el backup:', error.message);
  } finally {
    connection.end();
  }
};

// Función para crear backup de archivos importantes
const backupImportantFiles = async (timestamp) => {
  const filesToBackup = [
    'server.js',
    'package.json',
    'package-lock.json',
    'psicole.sql',
    'README.md',
    'vite.config.js'
  ];
  
  const configBackupDir = path.join(backupDir, `config_${timestamp}`);
  if (!fs.existsSync(configBackupDir)) {
    fs.mkdirSync(configBackupDir);
  }
  
  console.log('\n🔄 Creando backup de archivos de configuración...');
  
  let filesBackedUp = 0;
  
  filesToBackup.forEach(file => {
    const sourcePath = path.join(__dirname, file);
    const destPath = path.join(configBackupDir, file);
    
    if (fs.existsSync(sourcePath)) {
      try {
        fs.copyFileSync(sourcePath, destPath);
        console.log(`✅ ${file} - Backup creado`);
        filesBackedUp++;
      } catch (err) {
        console.error(`❌ Error al hacer backup de ${file}:`, err.message);
      }
    } else {
      console.log(`⚠️ ${file} - Archivo no encontrado`);
    }
  });
  
  // Crear backup del directorio src
  const srcBackupDir = path.join(configBackupDir, 'src');
  if (!fs.existsSync(srcBackupDir)) {
    fs.mkdirSync(srcBackupDir);
  }
  
  console.log('🔄 Creando backup del código fuente...');
  const totalFiles = copyDirectoryRecursive(path.join(__dirname, 'src'), srcBackupDir);
  
  // Crear archivo de información del backup
  const backupInfo = {
    timestamp: timestamp,
    date: new Date().toISOString(),
    database: dbConfig.database,
    files_backed_up: filesBackedUp,
    total_source_files: totalFiles,
    backup_type: 'complete'
  };
  
  const infoPath = path.join(configBackupDir, 'backup-info.json');
  fs.writeFileSync(infoPath, JSON.stringify(backupInfo, null, 2));
  
  console.log('✅ Backup de archivos completado');
  console.log(`📂 Ubicación: ${configBackupDir}`);
  console.log(`📊 Archivos de configuración: ${filesBackedUp}`);
  console.log(`📊 Archivos de código fuente: ${totalFiles}`);
  
  // Crear archivo de resumen
  const summaryPath = path.join(backupDir, `backup_summary_${timestamp}.txt`);
  const summaryContent = `RESUMEN DEL BACKUP PSICOLE
================================
Fecha: ${new Date().toLocaleString('es-ES')}
Timestamp: ${timestamp}

BASE DE DATOS:
- Archivo: psicole_backup_${timestamp}.sql
- Tablas respaldadas: ${tables.length}

ARCHIVOS:
- Configuración: ${filesBackedUp} archivos
- Código fuente: ${totalFiles} archivos
- Ubicación: config_${timestamp}/

ESTADO: COMPLETADO EXITOSAMENTE
================================`;

  fs.writeFileSync(summaryPath, summaryContent, 'utf8');
  console.log(`📝 Resumen del backup: backup_summary_${timestamp}.txt`);
  
  console.log('\n🎉 ¡Backup completo finalizado!');
  console.log(`📂 Ubicación: ${backupDir}`);
};

// Función para copiar directorio recursivamente
const copyDirectoryRecursive = (source, destination) => {
  if (!fs.existsSync(destination)) {
    fs.mkdirSync(destination, { recursive: true });
  }
  
  let fileCount = 0;
  
  const copyRecursive = (src, dest) => {
    const items = fs.readdirSync(src);
    
    items.forEach(item => {
      const sourcePath = path.join(src, item);
      const destPath = path.join(dest, item);
      
      if (fs.statSync(sourcePath).isDirectory()) {
        copyRecursive(sourcePath, destPath);
      } else {
        fs.copyFileSync(sourcePath, destPath);
        fileCount++;
      }
    });
  };
  
  copyRecursive(source, destination);
  return fileCount;
};

// Función para restaurar backup
const restoreBackup = async (backupFile) => {
  if (!backupFile) {
    console.log('❌ Debes especificar el archivo de backup a restaurar');
    console.log('💡 Uso: node backup-simple.js restore <archivo_backup>');
    return;
  }
  
  const backupPath = path.join(backupDir, backupFile);
  
  if (!fs.existsSync(backupPath)) {
    console.log(`❌ Archivo de backup no encontrado: ${backupFile}`);
    return;
  }
  
  console.log(`🔄 Restaurando backup desde: ${backupFile}`);
  console.log('⚠️  ADVERTENCIA: Esto sobrescribirá la base de datos actual');
  
  const connection = mysql.createConnection({
    ...dbConfig,
    multipleStatements: true
  });
  
  try {
    await new Promise((resolve, reject) => {
      connection.connect((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    
    const backupContent = fs.readFileSync(backupPath, 'utf8');
    
    console.log('📖 Leyendo archivo de backup...');
    console.log('🚀 Ejecutando restauración...');
    
    await new Promise((resolve, reject) => {
      connection.query(backupContent, (err, results) => {
        if (err) reject(err);
        else resolve(results);
      });
    });
    
    console.log('✅ Base de datos restaurada exitosamente');
    
  } catch (error) {
    console.error('❌ Error durante la restauración:', error.message);
  } finally {
    connection.end();
  }
};

// Función para listar backups disponibles
const listBackups = () => {
  if (!fs.existsSync(backupDir)) {
    console.log('📁 No hay directorio de backups');
    return;
  }
  
  const backups = fs.readdirSync(backupDir)
    .filter(file => file.endsWith('.sql'))
    .sort()
    .reverse();
  
  if (backups.length === 0) {
    console.log('📁 No hay backups disponibles');
    return;
  }
  
  console.log('📋 Backups disponibles:');
  backups.forEach((backup, index) => {
    const backupPath = path.join(backupDir, backup);
    const stats = fs.statSync(backupPath);
    const size = (stats.size / 1024 / 1024).toFixed(2);
    const date = stats.mtime.toLocaleString();
    
    console.log(`  ${index + 1}. 📁 ${backup}`);
    console.log(`     📊 Tamaño: ${size} MB`);
    console.log(`     📅 Fecha: ${date}`);
    console.log('');
  });
};

// Función principal
const main = () => {
  const args = process.argv.slice(2);
  const command = args[0];
  
  console.log('🚀 Sistema de Backup Simple - PSICOLE');
  console.log('=====================================');
  
  switch (command) {
    case 'restore':
      const backupFile = args[1];
      restoreBackup(backupFile);
      break;
      
    case 'list':
      listBackups();
      break;
      
    case 'help':
      console.log('\n📖 Comandos disponibles:');
      console.log('  node backup-simple.js          - Crear backup completo');
      console.log('  node backup-simple.js list     - Listar backups disponibles');
      console.log('  node backup-simple.js restore <archivo> - Restaurar backup');
      console.log('  node backup-simple.js help     - Mostrar esta ayuda');
      console.log('\n💡 Este script crea backups completos de:');
      console.log('   - Base de datos MySQL');
      console.log('   - Archivos de configuración');
      console.log('   - Código fuente completo');
      break;
      
    default:
      backupDatabase();
      break;
  }
};

// Ejecutar si es el archivo principal
if (require.main === module) {
  main();
}

module.exports = {
  backupDatabase,
  restoreBackup,
  listBackups
};
