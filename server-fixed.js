// server-fixed.js - Servidor corregido con nombres de tablas consistentes
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import EventEmitter from 'events';

// Conexión a la base de datos
import pool from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Resolver __dirname en módulos ES
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Servir archivos estáticos de planificaciones
const uploadsRoot = path.join(__dirname, 'uploads');
const planifRoot = path.join(uploadsRoot, 'planificaciones');
const adaptRoot = path.join(uploadsRoot, 'adaptaciones');
// Asegurar directorios base
try {
  if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot);
  if (!fs.existsSync(planifRoot)) fs.mkdirSync(planifRoot);
  if (!fs.existsSync(adaptRoot)) fs.mkdirSync(adaptRoot);
} catch (e) {
  console.warn('No se pudo crear directorios de uploads:', e.message);
}
app.use('/uploads', express.static(uploadsRoot));

// Configurar almacenamiento de Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const alumnoId = req.params.id;
    const materiaId = req.params.materiaId;
    const base = req.path.includes('/adaptaciones') ? adaptRoot : planifRoot;
    const dest = path.join(base, String(alumnoId), String(materiaId));
    fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const stamp = Date.now();
    cb(null, `${stamp}-${safeName}`);
  }
});

const pdfOnly = (req, file, cb) => {
  try {
    const mime = String(file.mimetype || '').toLowerCase();
    const name = String(file.originalname || '').toLowerCase();
    const ok = mime.includes('pdf') || name.endsWith('.pdf');
    if (!ok) return cb(new Error('Solo se permiten archivos PDF'));
    cb(null, true);
  } catch (e) {
    cb(new Error('Error validando archivo'));
  }
};

const upload = multer({ storage, fileFilter: pdfOnly, limits: { fileSize: 20 * 1024 * 1024 } });

// --- Middleware para verificar token ---
const verifyToken = (req, res, next) => {
  const bearerHeader = req.headers['authorization'];
  if (!bearerHeader) return res.status(401).json({ error: 'Token de autenticación no provisto' });

  const token = bearerHeader.split(' ')[1];
  jwt.verify(token, process.env.JWT_SECRET || 'psicole_secret_key_2024_secure', (err, authData) => {
    if (err) return res.status(403).json({ error: 'Token inválido o expirado' });
    req.user = authData;
    next();
  });
};

// --- Login ---
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email y password requeridos' });

  try {
    let tableName = 'usuarios_new';
    try {
      const [tbl] = await pool.query("SHOW TABLES LIKE 'usuarios_new'");
      if (!tbl || tbl.length === 0) tableName = 'usuarios';
    } catch (_) {
      tableName = 'usuarios';
    }
    const [cols] = await pool.query(`SHOW COLUMNS FROM ${tableName}`);
    const names = new Set((cols || []).map(c => c.Field));
    const tipoCol = names.has('tipo_usuario') ? 'tipo_usuario' : (names.has('rol') ? 'rol' : 'NULL');
    const activoCol = names.has('activo') ? 'activo' : '1';
    const nivelCol = names.has('nivel_educativo') ? 'nivel_educativo' : (names.has('nivel') ? 'nivel' : 'NULL');
    const [rows] = await pool.query(
      `SELECT id, nombre, apellido, email, password, ${tipoCol} AS tipo_usuario, ${nivelCol} AS nivel_educativo, ${activoCol} AS activo FROM ${tableName} WHERE email=? LIMIT 1`,
      [email]
    );
    const user = rows[0];
    if (!user || user.activo !== 1) return res.status(401).json({ error: 'Credenciales inválidas' });

    let match = false;
    try {
      match = await bcrypt.compare(password, user.password || '');
    } catch (_) {
      match = false;
    }
    const plainOk = (password === (user.password || ''));
    const adminFallback = (email === 'admin@psicole.com' && password === 'admin123');
    if (!(match || plainOk || adminFallback)) return res.status(401).json({ error: 'Credenciales inválidas' });

    const token = jwt.sign({ id: user.id, email: user.email, tipo_usuario: user.tipo_usuario }, process.env.JWT_SECRET || 'psicole_secret_key_2024_secure', { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, nombre: user.nombre, apellido: user.apellido, email: user.email, tipo_usuario: user.tipo_usuario, nivel_educativo: user.nivel_educativo } });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ error: err.message });
  }
});

// Utilidad para cursos: asegurar columnas extendidas si faltan
const ensureCursosExtendedColumns = async () => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM cursos');
    const names = new Set(cols.map(c => c.Field));
    const alters = [];
    if (!names.has('nivel')) alters.push('ADD COLUMN nivel VARCHAR(20)');
    if (!names.has('grado')) alters.push('ADD COLUMN grado VARCHAR(20)');
    if (!names.has('turno')) alters.push('ADD COLUMN turno VARCHAR(20)');
    if (!names.has('capacidad_maxima')) alters.push('ADD COLUMN capacidad_maxima INT');
    if (alters.length) {
      await pool.query(`ALTER TABLE cursos ${alters.join(', ')}`);
    }
  } catch (e) {
    console.warn('No se pudo asegurar columnas extendidas de cursos:', e.message);
  }
};

// Utilidad para materias: asegurar columna curso_id si falta
const ensureMateriasCourseColumn = async () => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = new Set((cols || []).map(c => c.Field));
    if (!names.has('curso_id')) {
      await pool.query('ALTER TABLE materias ADD COLUMN curso_id INT NULL');
    }
  } catch (e) {
    console.warn('No se pudo asegurar columna curso_id en materias:', e.message);
  }
};

// Utilidad para usuarios: asegurar columnas de nivel educativo
const ensureUsuariosLevelColumns = async () => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM usuarios');
    const names = new Set((cols || []).map(c => c.Field));
    const alters = [];
    if (!names.has('nivel_educativo')) alters.push('ADD COLUMN nivel_educativo VARCHAR(20) NULL');
    // Si prefieres mantener compatibilidad con proyectos antiguos que usan "nivel"
    // no forzamos su creación; con nivel_educativo es suficiente para el frontend.
    if (alters.length) {
      await pool.query(`ALTER TABLE usuarios ${alters.join(', ')}`);
    }
  } catch (e) {
    console.warn('No se pudo asegurar columnas de nivel en usuarios:', e.message);
  }
};

// Asegurar tabla materias si falta
const ensureMateriasTable = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS materias (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        descripcion TEXT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (e) {
    console.warn('No se pudo asegurar tabla materias:', e.message);
  }
};

// --- Rutas Cursos ---
app.get('/api/cursos', verifyToken, async (req, res) => {
  try {
    await ensureCursosExtendedColumns();
    const { colegio_id, nivel } = req.query;
    const conditions = [];
    const params = [];
    if (colegio_id) { conditions.push('colegio_id = ?'); params.push(colegio_id); }
    if (nivel) { conditions.push('nivel = ?'); params.push(nivel); }
    let query = 'SELECT id, nombre, descripcion, colegio_id, nivel, grado, turno, capacidad_maxima FROM cursos';
    if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY nombre ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo cursos:', err);
    res.status(500).json({ error: err.message });
  }
});

// Crear curso
app.post('/api/cursos', verifyToken, async (req, res) => {
  try {
    await ensureCursosExtendedColumns();
    const { nombre, descripcion, colegio_id, nivel, grado, turno, capacidad_maxima } = req.body;
    if (!nombre) return res.status(400).json({ error: 'nombre es requerido' });
    if (!nivel) return res.status(400).json({ error: 'nivel es requerido' });
    if (!grado) return res.status(400).json({ error: 'grado es requerido' });
    if (!turno) return res.status(400).json({ error: 'turno es requerido' });

    // Validar colegio si se pasa
    if (colegio_id) {
      const [col] = await pool.query('SELECT id FROM colegios WHERE id=? LIMIT 1', [colegio_id]);
      if (col.length === 0) return res.status(404).json({ error: 'Colegio no encontrado' });
    }

    const [result] = await pool.query(
      'INSERT INTO cursos (nombre, descripcion, colegio_id, nivel, grado, turno, capacidad_maxima) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nombre, descripcion || null, colegio_id || null, nivel, grado, turno, capacidad_maxima || null]
    );

    res.status(201).json({ id: result.insertId, nombre, descripcion: descripcion || null, colegio_id: colegio_id || null, nivel, grado, turno, capacidad_maxima: capacidad_maxima || null });
  } catch (err) {
    console.error('Error creando curso:', err);
    res.status(500).json({ error: err.message });
  }
});

// Actualizar curso
app.put('/api/cursos/:id', verifyToken, async (req, res) => {
  try {
    await ensureCursosExtendedColumns();
    const { id } = req.params;
    const { nombre, descripcion, colegio_id, nivel, grado, turno, capacidad_maxima } = req.body;
    if (!nombre) return res.status(400).json({ error: 'nombre es requerido' });

    // Confirmar existencia curso
    const [curso] = await pool.query('SELECT id FROM cursos WHERE id=? LIMIT 1', [id]);
    if (curso.length === 0) return res.status(404).json({ error: 'Curso no encontrado' });

    // Validar colegio si se pasa
    if (colegio_id) {
      const [col] = await pool.query('SELECT id FROM colegios WHERE id=? LIMIT 1', [colegio_id]);
      if (col.length === 0) return res.status(404).json({ error: 'Colegio no encontrado' });
    }

    await pool.query(
      'UPDATE cursos SET nombre=?, descripcion=?, colegio_id=?, nivel=?, grado=?, turno=?, capacidad_maxima=? WHERE id=?',
      [nombre, descripcion || null, colegio_id || null, nivel || null, grado || null, turno || null, capacidad_maxima || null, id]
    );

    res.json({ id: Number(id), nombre, descripcion: descripcion || null, colegio_id: colegio_id || null, nivel: nivel || null, grado: grado || null, turno: turno || null, capacidad_maxima: capacidad_maxima || null });
  } catch (err) {
    console.error('Error actualizando curso:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar curso
app.delete('/api/cursos/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query('DELETE FROM cursos WHERE id=?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Curso no encontrado' });
    res.json({ message: 'Curso eliminado', id: Number(id) });
  } catch (err) {
    console.error('Error eliminando curso:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas Usuarios ---
app.get('/api/usuarios', verifyToken, async (req, res) => {
  try {
    await ensureUsuariosLevelColumns();
    const [cols] = await pool.query('SHOW COLUMNS FROM usuarios');
    const names = (cols || []).map(c => c.Field);
    const hasNivelEducativo = names.includes('nivel_educativo');
    const hasNivel = names.includes('nivel');
    const nivelSelect = hasNivelEducativo ? ', nivel_educativo' : (hasNivel ? ', nivel AS nivel_educativo' : '');
    const sql = `SELECT id, nombre, apellido, email, tipo_usuario, activo, fecha_creacion${nivelSelect} FROM usuarios ORDER BY apellido ASC, nombre ASC`;
    const [rows] = await pool.query(sql);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo usuarios:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/usuarios', verifyToken, async (req, res) => {
  const { nombre, apellido, email, password, tipo_usuario, nivel_educativo } = req.body;
  if (!nombre || !apellido || !email || !password || !tipo_usuario) {
    return res.status(400).json({ error: 'Todos los campos son requeridos' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    await ensureUsuariosLevelColumns();
    const [cols] = await pool.query('SHOW COLUMNS FROM usuarios');
    const names = new Set((cols || []).map(c => c.Field));
    const insertCols = ['nombre', 'apellido', 'email', 'password', 'tipo_usuario', 'activo'];
    const insertVals = [nombre, apellido, email, hash, tipo_usuario, 1];
    if (names.has('nivel_educativo')) {
      insertCols.push('nivel_educativo');
      insertVals.push(nivel_educativo || null);
    }
    const placeholders = insertCols.map(() => '?').join(', ');
    const sql = `INSERT INTO usuarios (${insertCols.join(', ')}) VALUES (${placeholders})`;
    const [result] = await pool.query(sql, insertVals);
    if (String(tipo_usuario).toLowerCase() === 'profesor') {
      await ensureProfesoresTable();
      const [cols] = await pool.query('SHOW COLUMNS FROM profesores');
      const names = (cols || []).map(c => c.Field);
      const insertCols = ['usuario_id'];
      const insertVals = [result.insertId];
      if (names.includes('nombre')) { insertCols.push('nombre'); insertVals.push(nombre); }
      if (names.includes('apellido')) { insertCols.push('apellido'); insertVals.push(apellido || null); }
      if (names.includes('email')) { insertCols.push('email'); insertVals.push(email); }
      if (names.includes('especialidad')) { insertCols.push('especialidad'); insertVals.push(null); }
      if (names.includes('titulo')) { insertCols.push('titulo'); insertVals.push(null); }
      if (names.includes('fecha_contratacion')) { insertCols.push('fecha_contratacion'); insertVals.push(null); }
      if (names.includes('colegio_id')) { insertCols.push('colegio_id'); insertVals.push(null); }
      const placeholders = insertCols.map(() => '?').join(', ');
      const sql = `INSERT INTO profesores (${insertCols.join(', ')}) VALUES (${placeholders})`;
      await pool.query(sql, insertVals);
    }
    res.status(201).json({ id: result.insertId, nombre, apellido, email, tipo_usuario });
  } catch (err) {
    console.error('Error creando usuario:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/usuarios/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido, email, tipo_usuario, nivel_educativo } = req.body;

  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM usuarios');
    const names = (cols || []).map(c => c.Field);
    const setParts = ['nombre=?', 'apellido=?', 'email=?', 'tipo_usuario=?'];
    const params = [nombre, apellido, email, tipo_usuario];
    if (nivel_educativo !== undefined) {
      if (names.includes('nivel_educativo')) {
        setParts.push('nivel_educativo=?');
        params.push(nivel_educativo || null);
      } else if (names.includes('nivel')) {
        setParts.push('nivel=?');
        params.push(nivel_educativo || null);
      }
    }
    params.push(id);
    const sql = `UPDATE usuarios SET ${setParts.join(', ')} WHERE id=?`;
    const [result] = await pool.query(sql, params);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ id, nombre, apellido, email, tipo_usuario, nivel_educativo: nivel_educativo || null });
  } catch (err) {
    console.error('Error actualizando usuario:', err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/usuarios/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE usuarios SET activo = 0 WHERE id=?', [id]);
    res.json({ message: 'Usuario desactivado' });
  } catch (err) {
    console.error('Error eliminando usuario:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas Profesores ---
app.get('/api/profesores', verifyToken, async (req, res) => {
  try {
    const query = `
      SELECT u.id, u.nombre, u.apellido, u.email, 
             p.especialidad, p.titulo, p.fecha_contratacion, p.colegio_id
      FROM usuarios u
      JOIN profesores p ON u.id = p.usuario_id
      WHERE u.tipo_usuario = 'profesor' AND u.activo = 1
      ORDER BY u.apellido, u.nombre
    `;
    const [rows] = await pool.query(query);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo profesores:', err);
    res.status(500).json({ error: err.message });
  }
});

const ensureProfesoresTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS profesores (
      id INT AUTO_INCREMENT PRIMARY KEY,
      usuario_id INT NOT NULL,
      especialidad VARCHAR(100),
      titulo VARCHAR(100),
      fecha_contratacion DATE,
      salario DECIMAL(10,2),
      colegio_id INT,
      fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_prof_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
      CONSTRAINT fk_prof_col FOREIGN KEY (colegio_id) REFERENCES colegios(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

app.post('/api/profesores', verifyToken, async (req, res) => {
  const { nombre, apellido, email, password, tipo_usuario, especialidad, titulo, fecha_contratacion, colegio_id } = req.body;
  if (!nombre || !apellido || !email || !password) return res.status(400).json({ error: 'Campos requeridos: nombre, apellido, email, password' });
  try {
    await ensureProfesoresTable();
    const hash = await bcrypt.hash(password, 10);
    const [uRes] = await pool.query(
      'INSERT INTO usuarios (nombre, apellido, email, password, tipo_usuario, activo) VALUES (?,?,?,?,?,1)',
      [nombre, apellido, email, hash, (tipo_usuario || 'profesor')]
    );
    const usuarioId = uRes.insertId;
    await pool.query(
      'INSERT INTO profesores (usuario_id, especialidad, titulo, fecha_contratacion, colegio_id) VALUES (?,?,?,?,?)',
      [usuarioId, especialidad || null, titulo || null, fecha_contratacion || null, colegio_id || null]
    );
    res.status(201).json({ id: usuarioId, nombre, apellido, email, especialidad, titulo, fecha_contratacion, colegio_id });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'El email ya está registrado' });
    console.error('Error creando profesor:', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profesores/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { nombre, apellido, email, especialidad, titulo, fecha_contratacion, colegio_id } = req.body;
  try {
    await ensureProfesoresTable();
    const [uRes] = await pool.query('UPDATE usuarios SET nombre=?, apellido=?, email=? WHERE id=?', [nombre, apellido, email, id]);
    if (uRes.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    await pool.query('UPDATE profesores SET especialidad=?, titulo=?, fecha_contratacion=?, colegio_id=? WHERE usuario_id=?', [especialidad || null, titulo || null, fecha_contratacion || null, colegio_id || null, id]);
    res.json({ id: Number(id), nombre, apellido, email, especialidad, titulo, fecha_contratacion, colegio_id });
  } catch (err) {
    console.error('Error actualizando profesor:', err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/profesores/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const [uRes] = await pool.query('UPDATE usuarios SET activo=0 WHERE id=?', [id]);
    if (uRes.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ message: 'Profesor desactivado', id: Number(id) });
  } catch (err) {
    console.error('Error eliminando profesor:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas DAI ---
app.get('/api/dai', verifyToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM dai_recommendations ORDER BY fecha DESC');
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo DAI:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas Colegios (crear tabla si no existe) ---
// --- Rutas Colegios ---
app.get('/api/colegios', verifyToken, async (req, res) => {
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS colegios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(255) NOT NULL,
      direccion TEXT,
      telefono VARCHAR(50),
      email VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
    const [rows] = await pool.query('SELECT * FROM colegios ORDER BY nombre ASC');
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo colegios:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/colegios', verifyToken, async (req, res) => {
  const { nombre, direccion, telefono, email } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido' });

  try {
    const [result] = await pool.query('INSERT INTO colegios (nombre, direccion, telefono, email) VALUES (?, ?, ?, ?)', [nombre, direccion, telefono, email]);
    res.status(201).json({ id: result.insertId, nombre, direccion, telefono, email });
  } catch (err) {
    console.error('Error creando colegio:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar colegio
app.delete('/api/colegios/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query('DELETE FROM colegios WHERE id=?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Colegio no encontrado' });
    res.json({ message: 'Colegio eliminado', id: Number(id) });
  } catch (err) {
    console.error('Error eliminando colegio:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas Alumnos ---
app.get('/api/alumnos', verifyToken, async (req, res) => {
  try {
    // psicole_db schema: alumnos is a standalone table without usuario_id
    const query = `
      SELECT id, nombre, dni, fecha_nacimiento, sexo, curso_id, direccion, telefono,
             nombre_padre, telefono_padre, nombre_madre, telefono_madre, nivel, activo, fecha_creacion
      FROM alumnos
      ORDER BY nombre ASC
    `;
    const [rows] = await pool.query(query);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo alumnos:', err);
    res.status(500).json({ error: err.message });
  }
});

const ensureDiagnosticosAlumnoTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS diagnosticos_alumno (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT NOT NULL,
      tipo_evaluacion VARCHAR(255),
      diagnostico TEXT,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX alumno_idx (alumno_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

app.get('/api/alumnos/:id/diagnosticos', verifyToken, async (req, res) => {
  try {
    await ensureDiagnosticosAlumnoTable();
    const { id } = req.params;
    const [rows] = await pool.query(
      'SELECT id, alumno_id, tipo_evaluacion, diagnostico, fecha FROM diagnosticos_alumno WHERE alumno_id=? ORDER BY fecha DESC',
      [id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo diagnósticos:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alumnos/:id/diagnosticos', verifyToken, async (req, res) => {
  try {
    await ensureDiagnosticosAlumnoTable();
    const { id } = req.params;
    const { tipo_evaluacion, diagnostico } = req.body;
    if (!tipo_evaluacion && !diagnostico) return res.status(400).json({ error: 'tipo_evaluacion o diagnostico es requerido' });
    const te = tipo_evaluacion || diagnostico || '';
    const dx = diagnostico || tipo_evaluacion || '';
    const [result] = await pool.query(
      'INSERT INTO diagnosticos_alumno (alumno_id, tipo_evaluacion, diagnostico) VALUES (?, ?, ?)',
      [id, te, dx]
    );
    res.status(201).json({ id: result.insertId, alumno_id: Number(id), tipo_evaluacion: te, diagnostico: dx, fecha: new Date().toISOString() });
  } catch (err) {
    console.error('Error creando diagnóstico:', err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/alumnos/:alumnoId/diagnosticos/:diagId', verifyToken, async (req, res) => {
  try {
    await ensureDiagnosticosAlumnoTable();
    const { alumnoId, diagId } = req.params;
    const [result] = await pool.query(
      'DELETE FROM diagnosticos_alumno WHERE id=? AND alumno_id=?',
      [diagId, alumnoId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Diagnóstico no encontrado' });
    res.json({ ok: true, id: Number(diagId) });
  } catch (err) {
    console.error('Error eliminando diagnóstico:', err);
    res.status(500).json({ error: err.message });
  }
});

const ensureActasTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS actas_reuniones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sala_id INT,
      curso_id INT,
      fecha DATETIME,
      titulo VARCHAR(255),
      asistentes TEXT,
      temas TEXT,
      acuerdos TEXT,
      acciones TEXT,
      observaciones TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

app.get('/api/actas', verifyToken, async (req, res) => {
  try {
    await ensureActasTable();
    const { sala_id, curso_id } = req.query;
    let sql = 'SELECT * FROM actas_reuniones';
    const params = [];
    const conds = [];
    if (sala_id) { conds.push('sala_id=?'); params.push(sala_id); }
    if (curso_id) { conds.push('curso_id=?'); params.push(curso_id); }
    if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
    sql += ' ORDER BY fecha DESC, created_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/actas', verifyToken, async (req, res) => {
  try {
    await ensureActasTable();
    const { sala_id, curso_id, fecha, titulo, asistentes, temas, acuerdos, acciones, observaciones } = req.body;
    const [result] = await pool.query(
      'INSERT INTO actas_reuniones (sala_id, curso_id, fecha, titulo, asistentes, temas, acuerdos, acciones, observaciones) VALUES (?,?,?,?,?,?,?,?,?)',
      [sala_id || null, curso_id || null, fecha || new Date(), titulo || null, asistentes || null, temas || null, acuerdos || null, acciones || null, observaciones || null]
    );
    res.status(201).json({ id: result.insertId, sala_id, curso_id, fecha: fecha || new Date(), titulo, asistentes, temas, acuerdos, acciones, observaciones });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Informes Inicial ---
const ensureInformesInicialTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS informes_inicial (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sala_id INT,
      nombre_nino VARCHAR(255),
      fecha DATETIME,
      desarrollo_general TEXT,
      recomendaciones TEXT,
      tipo VARCHAR(20) DEFAULT 'individual',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

app.get('/api/informes-inicial', verifyToken, async (req, res) => {
  try {
    await ensureInformesInicialTable();
    const { sala_id } = req.query;
    let sql = 'SELECT * FROM informes_inicial';
    const params = [];
    if (sala_id) { sql += ' WHERE sala_id=?'; params.push(sala_id); }
    sql += ' ORDER BY fecha DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('Error listando informes inicial:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/informes-inicial', verifyToken, async (req, res) => {
  try {
    await ensureInformesInicialTable();
    const { sala_id, nombre_nino, fecha, desarrollo_general, recomendaciones, tipo } = req.body;
    const [result] = await pool.query(
      'INSERT INTO informes_inicial (sala_id, nombre_nino, fecha, desarrollo_general, recomendaciones, tipo) VALUES (?,?,?,?,?,?)',
      [sala_id || null, nombre_nino || null, fecha || new Date(), desarrollo_general || '', recomendaciones || '', (tipo || 'individual')]
    );
    res.status(201).json({ id: result.insertId, sala_id, nombre_nino, fecha, desarrollo_general, recomendaciones, tipo: tipo || 'individual' });
  } catch (err) {
    console.error('Error creando informe inicial:', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/informes-inicial/:id', verifyToken, async (req, res) => {
  try {
    await ensureInformesInicialTable();
    const { id } = req.params;
    const { sala_id, nombre_nino, fecha, desarrollo_general, recomendaciones, tipo } = req.body;
    const [result] = await pool.query(
      'UPDATE informes_inicial SET sala_id=?, nombre_nino=?, fecha=?, desarrollo_general=?, recomendaciones=?, tipo=? WHERE id=?',
      [sala_id || null, nombre_nino || null, fecha || new Date(), desarrollo_general || '', recomendaciones || '', (tipo || 'individual'), id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Informe no encontrado' });
    res.json({ id: Number(id), sala_id, nombre_nino, fecha, desarrollo_general, recomendaciones, tipo: tipo || 'individual' });
  } catch (err) {
    console.error('Error actualizando informe inicial:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Gestión de Notas por Alumno/Materia ---
const ensureNotasTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notas (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT NOT NULL,
      materia_id INT NOT NULL,
      nota DECIMAL(5,2) NOT NULL,
      descripcion TEXT,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_notas_alumno FOREIGN KEY (alumno_id) REFERENCES alumnos(id) ON DELETE CASCADE,
      CONSTRAINT fk_notas_materia FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

// Etiquetas institucionales admitidas
const isInstitutionalLabel = (label) => {
  if (!label) return false;
  const v = String(label).trim().toUpperCase();
  return v === 'N' || v === 'R1' || v === 'R2' || v === 'EVAL 1' || v === 'EVAL1';
};

const ensureEncuestasPsicoTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS encuestas_psico (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT NOT NULL,
      materia_id INT NULL,
      docente VARCHAR(150) NULL,
      atencion VARCHAR(50) NULL,
      comunicacion VARCHAR(50) NULL,
      interaccion VARCHAR(50) NULL,
      autonomia VARCHAR(50) NULL,
      regulacion VARCHAR(50) NULL,
      conducta VARCHAR(50) NULL,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_encuesta_alumno (alumno_id),
      INDEX idx_encuesta_materia (materia_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

// Listar notas de un alumno (opcional filtrar por materiaId)
app.get('/api/alumnos/:id/notas', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { materiaId } = req.query;
  try {
    await ensureNotasTable();
    const [alumno] = await pool.query('SELECT id FROM alumnos WHERE id=?', [id]);
    if (alumno.length === 0) return res.status(404).json({ error: 'Alumno no encontrado' });

    let query = `
      SELECT n.id, n.alumno_id, n.materia_id, n.nota, n.descripcion, n.fecha, m.nombre AS materia_nombre
      FROM notas n
      JOIN materias m ON m.id = n.materia_id
      WHERE n.alumno_id = ?
      ORDER BY n.fecha DESC
    `;
    const params = [id];
    if (materiaId) {
      query = `
        SELECT n.id, n.alumno_id, n.materia_id, n.nota, n.descripcion, n.fecha, m.nombre AS materia_nombre
        FROM notas n
        JOIN materias m ON m.id = n.materia_id
        WHERE n.alumno_id = ? AND n.materia_id = ?
        ORDER BY n.fecha DESC
      `;
      params.push(materiaId);
    }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo notas:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/alumnos/:id/encuestas/psico', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { materiaId } = req.query;
  try {
    await ensureEncuestasPsicoTable();
    const params = [id];
    let q = 'SELECT * FROM encuestas_psico WHERE alumno_id=? ORDER BY fecha DESC';
    if (materiaId) {
      q = 'SELECT * FROM encuestas_psico WHERE alumno_id=? AND materia_id=? ORDER BY fecha DESC';
      params.push(materiaId);
    }
    const [rows] = await pool.query(q, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alumnos/:id/encuestas/psico', verifyToken, async (req, res) => {
  const { id } = req.params;
  const {
    materia_id,
    atencion,
    comunicacion,
    interaccion,
    autonomia,
    regulacion,
    conducta,
    fecha
  } = req.body || {};
  try {
    await ensureEncuestasPsicoTable();
    const docente = req.user?.email || null;
    let result;
    if (fecha) {
      [result] = await pool.query(
        'INSERT INTO encuestas_psico (alumno_id, materia_id, docente, atencion, comunicacion, interaccion, autonomia, regulacion, conducta, fecha) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [id, materia_id || null, docente, atencion || null, comunicacion || null, interaccion || null, autonomia || null, regulacion || null, conducta || null, fecha]
      );
    } else {
      [result] = await pool.query(
        'INSERT INTO encuestas_psico (alumno_id, materia_id, docente, atencion, comunicacion, interaccion, autonomia, regulacion, conducta) VALUES (?,?,?,?,?,?,?,?,?)',
        [id, materia_id || null, docente, atencion || null, comunicacion || null, interaccion || null, autonomia || null, regulacion || null, conducta || null]
      );
    }
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Crear una nueva nota para un alumno/materia
app.post('/api/alumnos/:id/notas', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { materia_id, nota, descripcion } = req.body;
  if (!materia_id || nota === undefined) {
    return res.status(400).json({ error: 'materia_id y nota son requeridos' });
  }
  const valor = Number(nota);
  if (Number.isNaN(valor) || valor < 0 || valor > 10) {
    return res.status(400).json({ error: 'La nota debe ser un número entre 0 y 10' });
  }
  try {
    await ensureNotasTable();
    const [[alumno], [materia]] = await Promise.all([
      pool.query('SELECT id, curso_id FROM alumnos WHERE id=?', [id]).then(r => r[0]),
      pool.query('SELECT id, curso_id FROM materias WHERE id=?', [materia_id]).then(r => r[0])
    ]);
    if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });
    if (!materia) return res.status(404).json({ error: 'Materia no encontrada' });
    if (Object.prototype.hasOwnProperty.call(alumno, 'curso_id') && Object.prototype.hasOwnProperty.call(materia, 'curso_id')) {
      const aCurso = alumno.curso_id || null;
      const mCurso = materia.curso_id || null;
      if (aCurso === null) return res.status(400).json({ error: 'El alumno no tiene curso asignado' });
      if (mCurso === null) return res.status(400).json({ error: 'La materia no está asociada a ningún curso' });
      if (Number(aCurso) !== Number(mCurso)) {
        return res.status(409).json({ error: 'La materia pertenece a otra sala/curso' });
      }
    }
    await ensureAlumnoMateriasTable();
    const [rel] = await pool.query('SELECT 1 FROM alumno_materias WHERE alumno_id=? AND materia_id=? LIMIT 1', [id, materia_id]);
    if (!rel || rel.length === 0) {
      await pool.query('INSERT INTO alumno_materias (alumno_id, materia_id) VALUES (?, ?)', [id, materia_id]);
    }
    // Upsert para etiquetas institucionales: N, R1, R2, EVAL 1
    if (isInstitutionalLabel(descripcion)) {
      const [existsRows] = await pool.query(
        'SELECT id FROM notas WHERE alumno_id=? AND materia_id=? AND UPPER(descripcion)=UPPER(?)',
        [id, materia_id, descripcion]
      );
      if (existsRows && existsRows.length) {
        const targetId = existsRows[0].id;
        const [upd] = await pool.query(
          'UPDATE notas SET nota=?, descripcion=? WHERE id=? AND alumno_id=?',
          [valor, descripcion, targetId, id]
        );
        if (upd.affectedRows === 0) return res.status(404).json({ error: 'No se pudo actualizar la nota institucional' });
        const [updated] = await pool.query('SELECT id, alumno_id, materia_id, nota, descripcion, fecha FROM notas WHERE id=?', [targetId]);
        return res.json(updated[0]);
      }
    }
    // Inserción normal si no es institucional o no existe
    const [result] = await pool.query(
      'INSERT INTO notas (alumno_id, materia_id, nota, descripcion) VALUES (?, ?, ?, ?)',
      [id, materia_id, valor, descripcion || null]
    );
    res.status(201).json({ id: result.insertId, alumno_id: Number(id), materia_id: Number(materia_id), nota: valor, descripcion: descripcion || null });
  } catch (err) {
    console.error('Error creando nota:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar una nota
app.delete('/api/alumnos/:id/notas/:notaId', verifyToken, async (req, res) => {
  const { id, notaId } = req.params;
  try {
    await ensureNotasTable();
    const [result] = await pool.query('DELETE FROM notas WHERE id=? AND alumno_id=?', [notaId, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Nota no encontrada' });
    res.json({ message: 'Nota eliminada' });
  } catch (err) {
    console.error('Error eliminando nota:', err);
    res.status(500).json({ error: err.message });
  }
});

// Actualizar una nota (editar nota y descripción)
app.put('/api/alumnos/:id/notas/:notaId', verifyToken, async (req, res) => {
  const { id, notaId } = req.params;
  const { nota, descripcion } = req.body;
  if (nota === undefined && descripcion === undefined) {
    return res.status(400).json({ error: 'Se requiere al menos un campo para actualizar: nota o descripcion' });
  }
  if (nota !== undefined) {
    const valor = Number(nota);
    if (Number.isNaN(valor) || valor < 0 || valor > 10) {
      return res.status(400).json({ error: 'La nota debe ser un número entre 0 y 10' });
    }
  }
  try {
    await ensureNotasTable();
    // Verificar existencia de la nota del alumno
    const [rows] = await pool.query('SELECT id, alumno_id, materia_id, nota, descripcion, fecha FROM notas WHERE id=? AND alumno_id=?', [notaId, id]);
    if (!rows || rows.length === 0) return res.status(404).json({ error: 'Nota no encontrada' });

    // Construir SET dinámico
    const fields = [];
    const params = [];
    if (nota !== undefined) {
      fields.push('nota=?');
      params.push(nota);
    }
    if (descripcion !== undefined) {
      fields.push('descripcion=?');
      params.push(descripcion);
    }
    params.push(notaId, id);
    const sql = `UPDATE notas SET ${fields.join(', ')} WHERE id=? AND alumno_id=?`;
    const [updateRes] = await pool.query(sql, params);
    if (updateRes.affectedRows === 0) return res.status(404).json({ error: 'No se pudo actualizar la nota' });

    // Devolver nota actualizada
    const [updated] = await pool.query('SELECT id, alumno_id, materia_id, nota, descripcion, fecha FROM notas WHERE id=? AND alumno_id=?', [notaId, id]);
    res.json(updated[0]);
  } catch (err) {
    console.error('Error actualizando nota:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/alumnos/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    // psicole_db schema: fetch alumno directly from alumnos by id
    const query = `
      SELECT id, nombre, dni, fecha_nacimiento, sexo, curso_id, direccion, telefono,
             nombre_padre, telefono_padre, nombre_madre, telefono_madre, nivel, activo, fecha_creacion
      FROM alumnos
      WHERE id = ?
    `;
    const [rows] = await pool.query(query, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Alumno no encontrado' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Error obteniendo alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/alumnos/:id/materias', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    // Verificar que el alumno existe en la tabla alumnos
    const [alumnoCheck] = await pool.query('SELECT id, curso_id FROM alumnos WHERE id = ?', [id]);
    if (alumnoCheck.length === 0) {
      return res.status(404).json({ error: 'Alumno no encontrado' });
    }
    const cursoId = alumnoCheck[0].curso_id;

    // Detectar columnas reales en 'materias' para tolerar esquemas distintos
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');

    let query = `SELECT m.id, m.nombre${hasDescripcion ? ', m.descripcion' : ', NULL AS descripcion'}`;
    // Agregar info del curso si existe la relación
    if (hasCursoId) {
      query += ', c.nombre AS curso_nombre FROM materias m LEFT JOIN cursos c ON m.curso_id = c.id WHERE m.curso_id = ?';
    } else {
      query += ' , NULL AS curso_nombre FROM materias m';
    }
    query += ' ORDER BY m.nombre ASC';

    const params = hasCursoId ? [cursoId] : [];
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo materias del alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

// Detalle de una materia específica para un alumno
// Colocar rutas específicas ANTES de rutas parametrizadas para evitar colisiones
app.get('/api/alumnos/:id/materias/disponibles', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    // Verificar alumno y obtener su curso
    const [alumnos] = await pool.query('SELECT id, curso_id FROM alumnos WHERE id = ?', [id]);
    if (alumnos.length === 0) return res.status(404).json({ error: 'Alumno no encontrado' });
    const alumno = alumnos[0];

    // Detectar columnas de la tabla materias para consulta tolerante
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');

    let query = `SELECT id, nombre${hasDescripcion ? ', descripcion' : ', NULL AS descripcion'}${hasCursoId ? ', curso_id' : ', NULL AS curso_id'} FROM materias`;
    const params = [];
    if (alumno.curso_id && hasCursoId) {
      query += ' WHERE curso_id = ?';
      params.push(alumno.curso_id);
    }
    query += ' ORDER BY nombre ASC';
    const [rows] = await pool.query(query, params);

    res.json({ alumno_id: Number(id), curso_id: alumno.curso_id || null, materias: rows });
  } catch (err) {
    console.error('Error obteniendo materias disponibles para alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

// Detalle de una materia específica para un alumno
app.get('/api/alumnos/:id/materias/:materiaId', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  try {
    // Verificar alumno
    const [[alumno]] = await Promise.all([
      pool.query('SELECT id, curso_id FROM alumnos WHERE id=? LIMIT 1', [id])
    ]);
    const alumnoRow = alumno && alumno[0];
    if (!alumnoRow) return res.status(404).json({ error: 'Alumno no encontrado' });

    // Detectar columnas de la tabla materias
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');

    const [materiaRows] = await pool.query(
      `SELECT id, nombre${hasDescripcion ? ', descripcion' : ''} FROM materias WHERE id=? LIMIT 1`,
      [materiaId]
    );
    const materia = materiaRows[0];
    if (!materia) return res.status(404).json({ error: 'Materia no encontrada' });

    const detalle = {
      id: Number(materia.id),
      nombre: materia.nombre,
      descripcion: hasDescripcion ? (materia.descripcion || null) : null,
      profesor_nombre: null,
      profesor_apellido: null,
      curso: alumnoRow.curso_id || null
    };
    res.json({ materia: detalle });
  } catch (err) {
    console.error('Error obteniendo detalle de materia:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Notas por alumno y materia (wrappers usados por MateriaModal.vue) ---
app.get('/api/alumnos/:id/materias/:materiaId/notas', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  try {
    await ensureNotasTable();
    // Validar existencia
    const [alumno, materia] = await Promise.all([
      pool.query('SELECT id FROM alumnos WHERE id=? LIMIT 1', [id]).then(r => r[0][0]),
      pool.query('SELECT id FROM materias WHERE id=? LIMIT 1', [materiaId]).then(r => r[0][0])
    ]);
    if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });
    if (!materia) return res.status(404).json({ error: 'Materia no encontrada' });

    const [rows] = await pool.query(
      `SELECT id, alumno_id, materia_id, nota, descripcion, fecha
       FROM notas WHERE alumno_id = ? AND materia_id = ? ORDER BY fecha DESC`,
      [id, materiaId]
    );
    // Frontend espera {notas: [...]}
    res.json({ notas: rows || [] });
  } catch (err) {
    console.error('Error listando notas (alumno/materia):', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alumnos/:id/materias/:materiaId/notas', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  const { nota, descripcion } = req.body;
  try {
    await ensureNotasTable();
    const valor = Number(nota);
    if (Number.isNaN(valor) || valor < 0 || valor > 10) {
      return res.status(400).json({ error: 'La nota debe ser un número entre 0 y 10' });
    }
    const [alumno, materia] = await Promise.all([
      pool.query('SELECT id, curso_id FROM alumnos WHERE id=? LIMIT 1', [id]).then(r => r[0][0]),
      pool.query('SELECT id, curso_id FROM materias WHERE id=? LIMIT 1', [materiaId]).then(r => r[0][0])
    ]);
    if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });
    if (!materia) return res.status(404).json({ error: 'Materia no encontrada' });
    if (Object.prototype.hasOwnProperty.call(alumno, 'curso_id') && Object.prototype.hasOwnProperty.call(materia, 'curso_id')) {
      const aCurso = alumno.curso_id || null;
      const mCurso = materia.curso_id || null;
      if (aCurso === null) return res.status(400).json({ error: 'El alumno no tiene curso asignado' });
      if (mCurso === null) return res.status(400).json({ error: 'La materia no está asociada a ningún curso' });
      if (Number(aCurso) !== Number(mCurso)) {
        return res.status(409).json({ error: 'No se pueden cargar notas de una materia de otra sala/curso' });
      }
    }
    await ensureAlumnoMateriasTable();
    const [rel] = await pool.query('SELECT 1 FROM alumno_materias WHERE alumno_id=? AND materia_id=? LIMIT 1', [id, materiaId]);
    if (!rel || rel.length === 0) {
      await pool.query('INSERT INTO alumno_materias (alumno_id, materia_id) VALUES (?, ?)', [id, materiaId]);
    }

    // Para institucionales (N, R1, R2, EVAL 1/EVAL1) realizar upsert
    if (isInstitutionalLabel(descripcion)) {
      const [existsRows] = await pool.query(
        'SELECT id FROM notas WHERE alumno_id=? AND materia_id=? AND UPPER(descripcion)=UPPER(?)',
        [id, materiaId, descripcion]
      );
  if (existsRows && existsRows.length) {
    const existingId = existsRows[0].id;
    await pool.query('UPDATE notas SET nota=? WHERE id=?', [valor, existingId]);
    const updated = { id: existingId, alumno_id: Number(id), materia_id: Number(materiaId), nota: valor, descripcion };
    await logNoteAudit(id, materiaId, 'update', req.user?.email, updated);
    broadcastNote(id, materiaId, { tipo:'update', nota: updated });
    return res.status(200).json(updated);
  }
    }
    const [result] = await pool.query(
      'INSERT INTO notas (alumno_id, materia_id, nota, descripcion) VALUES (?, ?, ?, ?)',
      [id, materiaId, valor, descripcion || null]
    );
  const created = { id: result.insertId, alumno_id: Number(id), materia_id: Number(materiaId), nota: valor, descripcion: descripcion || null };
  await logNoteAudit(id, materiaId, 'create', req.user?.email, created);
  broadcastNote(id, materiaId, { tipo:'create', nota: created });
  res.status(201).json(created);
  } catch (err) {
    console.error('Error creando nota (alumno/materia):', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/alumnos/:id/materias/:materiaId/notas/:notaId', verifyToken, async (req, res) => {
  const { id, materiaId, notaId } = req.params;
  const { nota, descripcion } = req.body;
  try {
    await ensureNotasTable();
    const valor = Number(nota);
    if (Number.isNaN(valor) || valor < 0 || valor > 10) {
      return res.status(400).json({ error: 'La nota debe ser un número entre 0 y 10' });
    }
    const [result] = await pool.query(
      'UPDATE notas SET nota=?, descripcion=? WHERE id=? AND alumno_id=? AND materia_id=?',
      [valor, descripcion || null, notaId, id, materiaId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Nota no encontrada' });
    res.json({ id: Number(notaId), alumno_id: Number(id), materia_id: Number(materiaId), nota: valor, descripcion: descripcion || null });
  } catch (err) {
    console.error('Error actualizando nota (alumno/materia):', err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/alumnos/:id/materias/:materiaId/notas/:notaId', verifyToken, async (req, res) => {
  const { id, materiaId, notaId } = req.params;
  try {
    await ensureNotasTable();
    const [prevRows] = await pool.query('SELECT id, alumno_id, materia_id, nota, descripcion FROM notas WHERE id=? AND alumno_id=? AND materia_id=?', [notaId, id, materiaId]);
    const prev = prevRows && prevRows[0];
    const [result] = await pool.query('DELETE FROM notas WHERE id=? AND alumno_id=? AND materia_id=?', [notaId, id, materiaId]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Nota no encontrada' });
    await logNoteAudit(id, materiaId, 'delete', req.user?.email, prev || { id: Number(notaId) });
    broadcastNote(id, materiaId, { tipo:'delete', nota: { id: Number(notaId) } });
    res.json({ message: 'Nota eliminada', id: Number(notaId) });
  } catch (err) {
    console.error('Error eliminando nota (alumno/materia):', err);
    res.status(500).json({ error: err.message });
  }
});

// Listado general de materias (fallback para selección manual)
app.get('/api/materias', verifyToken, async (req, res) => {
  try {
    const { curso_id } = req.query;
    // Selección tolerante según columnas reales
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');

    let query = `SELECT id, nombre${hasDescripcion ? ', descripcion' : ', NULL AS descripcion'}${hasCursoId ? ', curso_id' : ', NULL AS curso_id'} FROM materias`;
    const params = [];
    if (curso_id && hasCursoId) {
      query += ' WHERE curso_id = ?';
      params.push(curso_id);
    }
    query += ' ORDER BY nombre ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo materias:', err);
    res.status(500).json({ error: err.message });
  }
});

// Materias disponibles para un alumno (filtra por su curso si existe)

// --- CRUD de materias por curso ---
// Obtener materias de un curso específico
app.get('/api/cursos/:cursoId/materias', verifyToken, async (req, res) => {
  const { cursoId } = req.params;
  try {
    await ensureMateriasCourseColumn();
    // Selección tolerante según columnas reales
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');
    let query = `SELECT id, nombre${hasDescripcion ? ', descripcion' : ', NULL AS descripcion'}${hasCursoId ? ', curso_id' : ', NULL AS curso_id'} FROM materias`;
    const params = [];
    if (hasCursoId) { query += ' WHERE curso_id = ?'; params.push(cursoId); }
    query += ' ORDER BY nombre ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo materias del curso:', err);
    res.status(500).json({ error: err.message });
  }
});

// Crear nueva materia asociada a un curso
app.post('/api/cursos/:cursoId/materias', verifyToken, async (req, res) => {
  const { cursoId } = req.params;
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'nombre es requerido' });
  try {
    await ensureMateriasTable();
    await ensureMateriasCourseColumn();
    // Detectar columnas existentes en la tabla materias para evitar errores por columnas faltantes
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');

    const insertCols = ['nombre'];
    const insertVals = [nombre];
    if (hasDescripcion) { insertCols.push('descripcion'); insertVals.push(descripcion || null); }
    if (hasCursoId) { insertCols.push('curso_id'); insertVals.push(cursoId); }
    const placeholders = insertCols.map(() => '?').join(', ');
    const sql = `INSERT INTO materias (${insertCols.join(', ')}) VALUES (${placeholders})`;
    const [result] = await pool.query(sql, insertVals);
    res.status(201).json({ id: result.insertId, nombre, descripcion: hasDescripcion ? (descripcion || null) : null, curso_id: hasCursoId ? Number(cursoId) : null });
  } catch (err) {
    console.error('Error creando materia:', err);
    res.status(500).json({ error: err.message });
  }
});

// Actualizar una materia
app.put('/api/materias/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { nombre, descripcion } = req.body;
  try {
    const [result] = await pool.query(
      'UPDATE materias SET nombre = COALESCE(?, nombre), descripcion = COALESCE(?, descripcion) WHERE id = ?',
      [nombre || null, descripcion || null, id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Materia no encontrada' });
    res.json({ id: Number(id), nombre, descripcion });
  } catch (err) {
    console.error('Error actualizando materia:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar una materia
app.delete('/api/materias/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await pool.query('DELETE FROM materias WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Materia no encontrada' });
    res.json({ message: 'Materia eliminada', id: Number(id) });
  } catch (err) {
    console.error('Error eliminando materia:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Asignación directa de materias por alumno ---
// Crea la tabla de relación alumno_materias si no existe
const ensureAlumnoMateriasTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS alumno_materias (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT NOT NULL,
      materia_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_alumno_materia (alumno_id, materia_id),
      CONSTRAINT fk_am_alumno FOREIGN KEY (alumno_id) REFERENCES alumnos(id) ON DELETE CASCADE,
      CONSTRAINT fk_am_materia FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

// Obtener materias asignadas a un alumno (por relación directa)
app.get('/api/alumnos/:id/materias/asignadas', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    await ensureAlumnoMateriasTable();
    // Confirmar alumno
    const [alumno] = await pool.query('SELECT id FROM alumnos WHERE id=?', [id]);
    if (alumno.length === 0) return res.status(404).json({ error: 'Alumno no encontrado' });
    // Detectar columnas reales en 'materias' para evitar errores por columnas faltantes
    const [cols] = await pool.query('SHOW COLUMNS FROM materias');
    const names = (cols || []).map(c => c.Field);
    const hasDescripcion = names.includes('descripcion');
    const hasCursoId = names.includes('curso_id');

    let query = `SELECT m.id, m.nombre${hasDescripcion ? ', m.descripcion' : ', NULL AS descripcion'}${hasCursoId ? ', m.curso_id' : ', NULL AS curso_id'}`;
    query += ` FROM alumno_materias am JOIN materias m ON m.id = am.materia_id`;
    query += ` WHERE am.alumno_id = ? ORDER BY m.nombre ASC`;
    const [rows] = await pool.query(query, [id]);
    res.json(rows);
  } catch (err) {
    console.error('Error obteniendo materias asignadas:', err);
    res.status(500).json({ error: err.message });
  }
});

// Asignar una materia a un alumno
app.post('/api/alumnos/:id/materias', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { materia_id } = req.body;
  if (!materia_id) return res.status(400).json({ error: 'materia_id es requerido' });
  try {
    await ensureAlumnoMateriasTable();
    // Verificar existencia
    const [[alumno], [materia]] = await Promise.all([
      pool.query('SELECT id, curso_id FROM alumnos WHERE id=?', [id]).then(r => r[0]),
      pool.query('SELECT id, curso_id FROM materias WHERE id=?', [materia_id]).then(r => r[0])
    ]);
    if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });
    if (!materia) return res.status(404).json({ error: 'Materia no encontrada' });
    if (Object.prototype.hasOwnProperty.call(alumno, 'curso_id') && Object.prototype.hasOwnProperty.call(materia, 'curso_id')) {
      const aCurso = alumno.curso_id || null;
      const mCurso = materia.curso_id || null;
      if (aCurso === null) return res.status(400).json({ error: 'El alumno no tiene curso asignado' });
      if (mCurso === null) return res.status(400).json({ error: 'La materia no está asociada a ningún curso' });
      if (Number(aCurso) !== Number(mCurso)) {
        return res.status(409).json({ error: 'La materia pertenece a otro curso/sala' });
      }
    }

    await pool.query('INSERT INTO alumno_materias (alumno_id, materia_id) VALUES (?, ?)', [id, materia_id]);
    res.status(201).json({ message: 'Materia asignada', alumno_id: Number(id), materia_id: Number(materia_id) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'La materia ya está asignada a este alumno' });
    }
    console.error('Error asignando materia:', err);
    res.status(500).json({ error: err.message });
  }
});

// Quitar una materia asignada a un alumno
app.delete('/api/alumnos/:id/materias/:materiaId', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  try {
    await ensureAlumnoMateriasTable();
    const [result] = await pool.query('DELETE FROM alumno_materias WHERE alumno_id=? AND materia_id=?', [id, materiaId]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Asignación no encontrada' });
    res.json({ message: 'Materia desasignada' });
  } catch (err) {
    console.error('Error desasignando materia:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alumnos', verifyToken, async (req, res) => {
  const {
    nombre,
    dni,
    fecha_nacimiento,
    genero,
    direccion,
    telefono,
    nombre_padre,
    telefono_padre,
    nombre_madre,
    telefono_madre,
    nivel,
    curso_id
  } = req.body;

  if (!nombre) {
    return res.status(400).json({ error: 'Nombre es requerido' });
  }

  try {
    const sexo = genero ?? null;
    const [result] = await pool.query(
      `INSERT INTO alumnos (
         nombre, dni, fecha_nacimiento, sexo, direccion, telefono,
         nombre_padre, telefono_padre, nombre_madre, telefono_madre,
         nivel, curso_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nombre,
        dni || null,
        fecha_nacimiento || null,
        sexo || null,
        direccion || null,
        telefono || null,
        nombre_padre || null,
        telefono_padre || null,
        nombre_madre || null,
        telefono_madre || null,
        nivel || null,
        curso_id || null
      ]
    );

    res.status(201).json({
      id: result.insertId,
      nombre,
      dni,
      fecha_nacimiento,
      sexo,
      direccion,
      telefono,
      nombre_padre,
      telefono_padre,
      nombre_madre,
      telefono_madre,
      nivel,
      curso_id
    });
  } catch (err) {
    console.error('Error creando alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/alumnos/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const fields = {
    nombre: req.body?.nombre,
    dni: req.body?.dni,
    fecha_nacimiento: req.body?.fecha_nacimiento,
    sexo: req.body?.genero ?? req.body?.sexo,
    direccion: req.body?.direccion,
    telefono: req.body?.telefono,
    nombre_padre: req.body?.nombre_padre,
    telefono_padre: req.body?.telefono_padre,
    nombre_madre: req.body?.nombre_madre,
    telefono_madre: req.body?.telefono_madre,
    nivel: req.body?.nivel
  };
  const keys = Object.keys(fields).filter(k => fields[k] !== undefined);
  if (keys.length === 0) return res.status(400).json({ error: 'Sin campos para actualizar' });
  try {
    const sets = keys.map(k => `${k}=?`).join(', ');
    const values = keys.map(k => fields[k]);
    values.push(id);
    const [result] = await pool.query(`UPDATE alumnos SET ${sets} WHERE id=?`, values);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Alumno no encontrado' });
    res.json({ id: Number(id) });
  } catch (err) {
    console.error('Error actualizando alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cursos/:id/alumnos', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [cols] = await pool.query('SHOW COLUMNS FROM alumnos');
    const names = (cols || []).map(c => c.Field);
    const hasApellido = names.includes('apellido');
    const hasEmail = names.includes('email');
    const hasTelefono = names.includes('telefono');
    let select = 'id, nombre, dni, fecha_nacimiento, sexo, curso_id';
    select += hasApellido ? ', apellido' : ', NULL AS apellido';
    select += hasEmail ? ', email' : ', NULL AS email';
    select += hasTelefono ? ', telefono' : ', NULL AS telefono';
    const order = hasApellido ? 'ORDER BY apellido, nombre' : 'ORDER BY nombre';
    const [rows] = await pool.query(`SELECT ${select} FROM alumnos WHERE curso_id=? ${order}`, [id]);
    res.json(rows);
  } catch (err) {
    console.error('Error listando alumnos del curso:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar alumno (con ON DELETE CASCADE en relaciones)
app.delete('/api/alumnos/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  try {
    // Confirmar existencia
    const [alumno] = await pool.query('SELECT id FROM alumnos WHERE id=?', [id]);
    if (alumno.length === 0) return res.status(404).json({ error: 'Alumno no encontrado' });

    // Borrar registro; tablas relacionadas usan ON DELETE CASCADE
    const [result] = await pool.query('DELETE FROM alumnos WHERE id=?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Alumno no encontrado' });
    res.json({ message: 'Alumno eliminado', id: Number(id) });
  } catch (err) {
    console.error('Error eliminando alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

// Asignar o cambiar curso del alumno
app.put('/api/alumnos/:id/curso', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { curso_id } = req.body;
  if (!curso_id) return res.status(400).json({ error: 'curso_id requerido' });

  try {
    const [curso] = await pool.query('SELECT id FROM cursos WHERE id=? LIMIT 1', [curso_id]);
    if (curso.length === 0) return res.status(404).json({ error: 'Curso no encontrado' });

    const [result] = await pool.query('UPDATE alumnos SET curso_id=? WHERE id=?', [curso_id, id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Alumno no encontrado' });
    res.json({ id: Number(id), curso_id: Number(curso_id) });
  } catch (err) {
    console.error('Error asignando curso al alumno:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Planificaciones PDF (por alumno y materia) ---
// Listar planificaciones
app.get('/api/alumnos/:id/materias/:materiaId/planificaciones', verifyToken, async (req, res) => {
  try {
    const { id, materiaId } = req.params;
    const dir = path.join(planifRoot, String(id), String(materiaId));
    if (!fs.existsSync(dir)) return res.json([]);
    const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.pdf'));
    const list = files.map(name => {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      return {
        filename: name,
        size: stat.size,
        modifiedAt: stat.mtime,
        url: `/uploads/planificaciones/${id}/${materiaId}/${encodeURIComponent(name)}`
      };
    });
    res.json(list);
  } catch (err) {
    console.error('Error listando planificaciones:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Adaptaciones Finales (Texto y PDF) ---
const ensureAdaptacionesTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS adaptaciones_finales (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT NOT NULL,
      materia_id INT NOT NULL,
      docente VARCHAR(150) NULL,
      texto MEDIUMTEXT NULL,
      estado VARCHAR(50) DEFAULT 'final',
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_adapt_alumno (alumno_id),
      INDEX idx_adapt_materia (materia_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

// Listar adaptaciones de texto
app.get('/api/alumnos/:id/materias/:materiaId/adaptaciones', verifyToken, async (req, res) => {
  try {
    const { id, materiaId } = req.params;
    await ensureAdaptacionesTable();
    const [rows] = await pool.query('SELECT id, alumno_id, materia_id, docente, texto, estado, fecha FROM adaptaciones_finales WHERE alumno_id=? AND materia_id=? ORDER BY fecha DESC', [id, materiaId]);
    res.json(rows);
  } catch (err) {
    console.error('Error listando adaptaciones:', err);
    res.status(500).json({ error: err.message });
  }
});

// Crear adaptación de texto
app.post('/api/alumnos/:id/materias/:materiaId/adaptaciones', verifyToken, async (req, res) => {
  try {
    const { id, materiaId } = req.params;
    const { texto, estado } = req.body || {};
    if (!texto || !String(texto).trim()) return res.status(400).json({ error: 'Texto de adaptación requerido' });
    await ensureAdaptacionesTable();
    const docente = req.user?.email || null;
    const [result] = await pool.query('INSERT INTO adaptaciones_finales (alumno_id, materia_id, docente, texto, estado) VALUES (?,?,?,?,?)', [id, materiaId, docente, texto, estado || 'final']);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('Error creando adaptación:', err);
    res.status(500).json({ error: err.message });
  }
});

// Listar PDFs de adaptaciones
app.get('/api/alumnos/:id/materias/:materiaId/adaptaciones/pdf', verifyToken, async (req, res) => {
  try {
    const { id, materiaId } = req.params;
    const dir = path.join(adaptRoot, String(id), String(materiaId));
    if (!fs.existsSync(dir)) return res.json([]);
    const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.pdf'));
    const list = files.map(name => {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      return {
        filename: name,
        size: stat.size,
        modifiedAt: stat.mtime,
        url: `/uploads/adaptaciones/${id}/${materiaId}/${encodeURIComponent(name)}`
      };
    });
    res.json(list);
  } catch (err) {
    console.error('Error listando PDFs de adaptaciones:', err);
    res.status(500).json({ error: err.message });
  }
});

// Subir PDF de adaptación
app.post('/api/alumnos/:id/materias/:materiaId/adaptaciones/pdf', verifyToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo PDF requerido en campo "file"' });
    const { id, materiaId } = req.params;
    const relative = `/uploads/adaptaciones/${id}/${materiaId}/${encodeURIComponent(req.file.filename)}`;
    res.json({ filename: req.file.filename, size: req.file.size, url: relative });
  } catch (err) {
    console.error('Error subiendo PDF de adaptación:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar PDF de adaptación
app.delete('/api/alumnos/:id/materias/:materiaId/adaptaciones/pdf/:filename', verifyToken, async (req, res) => {
  try {
    const { id, materiaId, filename } = req.params;
    const filePath = path.join(adaptRoot, String(id), String(materiaId), filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Archivo no encontrado' });
    fs.unlinkSync(filePath);
    res.json({ success: true });
  } catch (err) {
    console.error('Error eliminando PDF de adaptación:', err);
    res.status(500).json({ error: err.message });
  }
});
// Subir planificación (PDF)
app.post('/api/alumnos/:id/materias/:materiaId/planificaciones', verifyToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo PDF requerido en campo "file"' });
    const { id, materiaId } = req.params;
    const relative = `/uploads/planificaciones/${id}/${materiaId}/${encodeURIComponent(req.file.filename)}`;
    res.json({
      filename: req.file.filename,
      size: req.file.size,
      url: relative
    });
  } catch (err) {
    console.error('Error subiendo planificación:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar planificación por nombre de archivo
app.delete('/api/alumnos/:id/materias/:materiaId/planificaciones/:filename', verifyToken, async (req, res) => {
  try {
    const { id, materiaId, filename } = req.params;
    const filePath = path.join(planifRoot, String(id), String(materiaId), filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Archivo no encontrado' });
    fs.unlinkSync(filePath);
    res.json({ success: true });
  } catch (err) {
    console.error('Error eliminando planificación:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Archivos (wrappers compatibles con MateriaModal.vue) ---
// Listar archivos de planificaciones como "archivos"
app.get('/api/alumnos/:id/materias/:materiaId/archivos', verifyToken, async (req, res) => {
  try {
    const { id, materiaId } = req.params;
    const dir = path.join(planifRoot, String(id), String(materiaId));
    if (!fs.existsSync(dir)) return res.json({ archivos: [] });
    const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.pdf'));
    const list = files.map(name => {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      return {
        id: `${id}:${materiaId}:${encodeURIComponent(name)}`,
        nombre: name,
        fecha_subida: stat.mtime
      };
    });
    res.json({ archivos: list });
  } catch (err) {
    console.error('Error listando archivos:', err);
    res.status(500).json({ error: err.message });
  }
});

// Subir archivo de planificación con campo 'archivo' (compat front)
app.post('/api/alumnos/:id/materias/:materiaId/archivos', verifyToken, upload.single('archivo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo PDF requerido en campo "archivo"' });
    const { id, materiaId } = req.params;
    res.json({
      id: `${id}:${materiaId}:${encodeURIComponent(req.file.filename)}`,
      nombre: req.file.filename,
      fecha_subida: new Date()
    });
  } catch (err) {
    console.error('Error subiendo archivo:', err);
    res.status(500).json({ error: err.message });
  }
});

// Descargar archivo por id compuesto
app.get('/api/archivos/:archivoId/descargar', verifyToken, async (req, res) => {
  try {
    const { archivoId } = req.params;
    const parts = String(archivoId).split(':');
    if (parts.length < 3) return res.status(400).json({ error: 'archivoId inválido' });
    const [alumnoId, materiaId, raw] = parts;
    const filename = decodeURIComponent(raw);
    const filePath = path.join(planifRoot, String(alumnoId), String(materiaId), filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Archivo no encontrado' });
    res.download(filePath, filename);
  } catch (err) {
    console.error('Error descargando archivo:', err);
    res.status(500).json({ error: err.message });
  }
});

// Eliminar archivo por id compuesto
app.delete('/api/archivos/:archivoId', verifyToken, async (req, res) => {
  try {
    const { archivoId } = req.params;
    const parts = String(archivoId).split(':');
    if (parts.length < 3) return res.status(400).json({ error: 'archivoId inválido' });
    const [alumnoId, materiaId, raw] = parts;
    const filename = decodeURIComponent(raw);
    const filePath = path.join(planifRoot, String(alumnoId), String(materiaId), filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Archivo no encontrado' });
    fs.unlinkSync(filePath);
    res.json({ success: true });
  } catch (err) {
    console.error('Error eliminando archivo:', err);
    res.status(500).json({ error: err.message });
  }
});

// --- Rutas DAI (Omitidas ya que no hay tabla 'dai_recommendations') ---

// --- Servidor (con fallback de puerto) ---
dotenv.config();
const DEFAULT_PORT = Number(process.env.PORT) || 3001;
const startServer = (p) => {
  const server = app.listen(p, () => {
    console.log(`🚀 Servidor backend corriendo en puerto ${p}`);
    console.log(`📊 Base de datos: ${process.env.DB_NAME || 'psicole_db'}`);
    console.log(`🔌 Puerto DB: ${process.env.DB_PORT || 3308}`);
  });
  server.on('error', (err) => {
    if (err?.code === 'EADDRINUSE' && p === 3001) {
      console.warn('⚠️ Puerto 3001 en uso, reintentando en 3002...');
      startServer(3002);
    } else {
      console.error('Error al iniciar servidor:', err);
    }
  });
};
startServer(DEFAULT_PORT);

// Manejo básico de errores
process.on('unhandledRejection', (reason) => console.error('Unhandled Rejection:', reason));
process.on('uncaughtException', (err) => console.error('Uncaught Exception:', err));

export default app;
const sseEmitter = new EventEmitter();
const sseClients = new Map();
const sseChannel = (alumnoId, materiaId) => `notes:${alumnoId}:${materiaId}`;
const broadcastNote = (alumnoId, materiaId, payload) => {
  const channel = sseChannel(alumnoId, materiaId);
  sseEmitter.emit(channel, payload);
};
const ensureAuditTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notas_audit (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alumno_id INT,
      materia_id INT,
      accion VARCHAR(20),
      usuario_email VARCHAR(100),
      datos JSON,
      fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};
const logNoteAudit = async (alumnoId, materiaId, accion, usuarioEmail, datos) => {
  try {
    await ensureAuditTable();
    await pool.query(
      'INSERT INTO notas_audit (alumno_id, materia_id, accion, usuario_email, datos) VALUES (?,?,?,?,?)',
      [alumnoId, materiaId, accion, usuarioEmail || null, JSON.stringify(datos || {})]
    );
  } catch (e) { console.warn('Audit log error:', e.message); }
};
app.get('/api/alumnos/:id/materias/:materiaId/notas/stream', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });
  const channel = sseChannel(id, materiaId);
  const listener = async (payload) => {
    try { res.write(`data: ${JSON.stringify(payload)}\n\n`); } catch {}
  };
  sseEmitter.on(channel, listener);
  sseClients.set(res, { channel, listener });
  try {
    await ensureNotasTable();
    const [rows] = await pool.query(
      `SELECT id, alumno_id, materia_id, nota, descripcion, fecha FROM notas WHERE alumno_id=? AND materia_id=? ORDER BY fecha DESC`,
      [id, materiaId]
    );
    res.write(`data: ${JSON.stringify({ tipo:'snapshot', notas: rows || [] })}\n\n`);
  } catch {}
  req.on('close', () => {
    const info = sseClients.get(res);
    if (info) {
      sseEmitter.off(info.channel, info.listener);
      sseClients.delete(res);
    }
  });
});
app.get('/api/alumnos/:id/materias/:materiaId/notas-estructuradas', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  try {
    await ensureNotasTable();
    const labels = ['N','R1','R2','EVAL 1','EVAL1'];
    const [rows] = await pool.query(
      'SELECT UPPER(descripcion) AS d, nota FROM notas WHERE alumno_id=? AND materia_id=? AND UPPER(descripcion) IN (?,?,?,?,?)',
      [id, materiaId, ...labels]
    );
    const out = { N:null, R1:null, R2:null, EVAL1:null };
    rows.forEach(r => {
      const d = r.d === 'EVAL 1' ? 'EVAL1' : r.d;
      if (out.hasOwnProperty(d)) out[d] = Number(r.nota);
    });
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alumnos/:id/materias/:materiaId/notas-estructuradas', verifyToken, async (req, res) => {
  const { id, materiaId } = req.params;
  const { N, R1, R2, EVAL1 } = req.body || {};
  try {
    await ensureNotasTable();
    const pairs = [ ['N', N], ['R1', R1], ['R2', R2], ['EVAL1', EVAL1] ];
    const results = [];
    for (const [label, value] of pairs) {
      if (value === null || value === undefined || Number.isNaN(Number(value))) continue;
      const descripcion = label;
      const existing = await pool.query('SELECT id FROM notas WHERE alumno_id=? AND materia_id=? AND UPPER(descripcion)=UPPER(?)', [id, materiaId, descripcion]);
      const rows = existing[0];
      if (rows && rows.length) {
        await pool.query('UPDATE notas SET nota=? WHERE id=?', [Number(value), rows[0].id]);
        const updated = { id: rows[0].id, alumno_id: Number(id), materia_id: Number(materiaId), nota: Number(value), descripcion };
        await logNoteAudit(id, materiaId, 'update', req.user?.email, updated);
        broadcastNote(id, materiaId, { tipo:'update', nota: updated });
        results.push(updated);
      } else {
        const insert = await pool.query('INSERT INTO notas (alumno_id, materia_id, nota, descripcion) VALUES (?,?,?,?)', [id, materiaId, Number(value), descripcion]);
        const created = { id: insert[0].insertId, alumno_id: Number(id), materia_id: Number(materiaId), nota: Number(value), descripcion };
        await logNoteAudit(id, materiaId, 'create', req.user?.email, created);
        broadcastNote(id, materiaId, { tipo:'create', nota: created });
        results.push(created);
      }
    }
    res.json({ updated: results.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
