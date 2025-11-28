-- Script para crear tablas adicionales para el sistema de asignaturas
USE psicole;

-- Tabla de materias
CREATE TABLE IF NOT EXISTS materias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    nivel_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (nivel_id) REFERENCES niveles(id) ON DELETE CASCADE
);

-- Tabla de horarios
CREATE TABLE IF NOT EXISTS horarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    asignatura_id INT NOT NULL,
    dia_semana ENUM('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado') NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (asignatura_id) REFERENCES asignaturas(id) ON DELETE CASCADE
);

-- Modificar tabla asignaturas para incluir materia_id
ALTER TABLE asignaturas 
ADD COLUMN materia_id INT AFTER nombre,
ADD FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE;

-- Insertar materias de ejemplo
INSERT INTO materias (nombre, descripcion, nivel_id) VALUES
('Matemáticas', 'Matemáticas básicas y avanzadas', 2),
('Lenguaje', 'Comunicación y lenguaje', 2),
('Ciencias Naturales', 'Ciencias naturales y experimentales', 2),
('Historia', 'Historia y ciencias sociales', 2),
('Educación Física', 'Actividad física y deportes', 2),
('Arte', 'Arte y expresión creativa', 2),
('Inglés', 'Idioma extranjero inglés', 2),
('Tecnología', 'Tecnología e informática', 2),
('Matemáticas Inicial', 'Matemáticas para nivel inicial', 1),
('Lenguaje Inicial', 'Comunicación para nivel inicial', 1),
('Matemáticas Secundaria', 'Matemáticas para nivel secundario', 3),
('Física', 'Física para nivel secundario', 3),
('Química', 'Química para nivel secundario', 3),
('Biología', 'Biología para nivel secundario', 3),
('Literatura', 'Literatura para nivel secundario', 3),
('Filosofía', 'Filosofía para nivel secundario', 3);

