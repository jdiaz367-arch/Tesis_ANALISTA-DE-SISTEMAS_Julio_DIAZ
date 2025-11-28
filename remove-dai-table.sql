-- Script para eliminar la tabla DAI de la base de datos psicole

-- Eliminar índices relacionados con la tabla DAI
DROP INDEX IF EXISTS idx_usuario_id ON dai;
DROP INDEX IF EXISTS idx_colegio_id ON dai;

-- Eliminar la tabla DAI
DROP TABLE IF EXISTS dai;

-- Opcional: Eliminar cualquier procedimiento almacenado o trigger relacionado con DAI
-- DROP PROCEDURE IF EXISTS sp_crear_dai;
-- DROP TRIGGER IF EXISTS trg_before_insert_dai;

-- Mensaje de confirmación
SELECT 'Tabla DAI eliminada exitosamente' AS mensaje;



























