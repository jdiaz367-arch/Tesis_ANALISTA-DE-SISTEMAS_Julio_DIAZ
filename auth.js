/**
 * Middleware para verificar si el usuario tiene el rol de 'admin'.
 * 
 * NOTA DE SEGURIDAD: Este middleware asume que el ID del usuario se pasa en una
 * cabecera 'x-user-id'. En una aplicación real, deberías usar un sistema más
 * seguro como JSON Web Tokens (JWT) para verificar la identidad y los roles
 * del usuario en cada petición.
 * 
 * @param {object} db - Conexión a la base de datos.
 */
const isAdmin = (db) => (req, res, next) => {
  const userId = req.headers['x-user-id'];

  if (!userId) {
    return res.status(401).json({ error: 'No autorizado: Falta el ID de usuario en las cabeceras.' });
  }

  const sql = 'SELECT tipo_usuario FROM usuarios_new WHERE id = ? AND activo = TRUE';
  db.query(sql, [userId], (err, results) => {
    if (err) {
      console.error('Error al verificar el rol del usuario:', err);
      return res.status(500).json({ error: 'Error interno del servidor al verificar permisos.' });
    }

    if (results.length === 0 || results[0].tipo_usuario !== 'admin') {
      return res.status(403).json({ error: 'Acceso prohibido: Se requiere rol de administrador.' });
    }

    next(); // El usuario es admin, puede continuar.
  });
};

module.exports = { isAdmin };