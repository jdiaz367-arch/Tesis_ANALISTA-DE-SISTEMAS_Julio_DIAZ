-- Script para crear tabla de Docentes de Apoyo a la Inclusión (DAI)

-- Asegurarse de que la tabla no exista antes de crearla
DROP TABLE IF EXISTS dai;

-- Crear tabla DAI
CREATE TABLE dai (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    especialidad_inclusion VARCHAR(255) NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    area_especializacion VARCHAR(255),
    certificaciones TEXT,
    fecha_contratacion DATE,
    salario DECIMAL(10, 2),
    colegio_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (usuario_id) REFERENCES usuarios_new(id) ON DELETE CASCADE,
    FOREIGN KEY (colegio_id) REFERENCES colegios(id)
);

-- Índices para mejorar el rendimiento
CREATE INDEX idx_usuario_id ON dai(usuario_id);
CREATE INDEX idx_colegio_id ON dai(colegio_id);

-- Comentario descriptivo de la tabla
COMMENT ON TABLE dai IS 'Tabla para almacenar información de Docentes de Apoyo a la Inclusión (DAI)';



























