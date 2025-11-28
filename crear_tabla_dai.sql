-- Script para crear tabla DAI en la base de datos psicole

-- Usar la base de datos psicole
USE psicole;

-- Eliminar la tabla si ya existe (opcional, descomentar si se requiere)
-- DROP TABLE IF EXISTS dai;

-- Crear tabla DAI
CREATE TABLE IF NOT EXISTS dai (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    especialidad_inclusion VARCHAR(255) NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    area_especializacion TEXT,
    certificaciones TEXT,
    
    -- Campos adicionales de auditoría
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultima_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Campos opcionales para información adicional
    colegio_id INT,
    activo BOOLEAN DEFAULT TRUE,
    
    -- Índices para mejorar rendimiento
    INDEX idx_nombre (nombre),
    INDEX idx_apellido (apellido),
    INDEX idx_email (email),
    INDEX idx_especialidad (especialidad_inclusion)
);

-- Mensaje de confirmación
SELECT 'Tabla DAI creada exitosamente en la base de datos psicole' AS mensaje;
