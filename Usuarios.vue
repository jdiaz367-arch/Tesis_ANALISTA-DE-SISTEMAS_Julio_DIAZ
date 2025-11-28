<template>
  <div class="usuarios-container">
    <header class="usuarios-header">
      <h1>Gestión de Usuarios</h1>
      <p>Crea, visualiza, edita y elimina usuarios del sistema.</p>
    </header>

    <!-- Formulario para crear/editar usuario -->
    <div class="form-card">
      <h3>{{ editMode ? 'Editar Usuario' : 'Crear Nuevo Usuario' }}</h3>
      <form @submit.prevent="handleSubmit" class="user-form">
        <div class="form-grid">
          <div class="form-group">
            <label for="nombre">Nombre</label>
            <input id="nombre" v-model="currentUser.nombre" type="text" placeholder="Ej: Juan" required />
          </div>
          <div class="form-group">
            <label for="apellido">Apellido</label>
            <input id="apellido" v-model="currentUser.apellido" type="text" placeholder="Ej: Pérez" required />
          </div>
          <div class="form-group">
            <label for="email">Email</label>
            <input id="email" v-model="currentUser.email" type="email" placeholder="Ej: juan.perez@correo.com" required />
          </div>
          <div class="form-group" v-if="!editMode">
            <label for="password">Contraseña</label>
            <input id="password" v-model="currentUser.password" type="password" placeholder="Contraseña segura" required />
          </div>
          <div class="form-group">
            <label for="tipo_usuario">Tipo de Usuario</label>
            <select id="tipo_usuario" v-model="currentUser.tipo_usuario" required>
              <option disabled value="">Seleccione un rol</option>
              <option value="admin">Administrador</option>
              <option value="profesor">Profesor</option>
              <option value="alumno">Alumno</option>
              <option value="apoderado">Apoderado</option>
              <option value="dai">DAI</option>
            </select>
          </div>
          <!-- Campos condicionales para Profesor -->
          <template v-if="currentUser.tipo_usuario === 'profesor'">
            <div class="form-group">
              <label for="especialidad">Especialidad</label>
              <input id="especialidad" v-model="currentUser.especialidad" type="text" placeholder="Ej: Psicopedagogía" required />
            </div>
            <div class="form-group">
              <label for="titulo">Título</label>
              <input id="titulo" v-model="currentUser.titulo" type="text" placeholder="Ej: Lic. en Psicopedagogía" />
            </div>
            <div class="form-group">
              <label for="fecha_contratacion">Fecha de Contratación</label>
              <input id="fecha_contratacion" v-model="currentUser.fecha_contratacion" type="date" />
            </div>
            <div class="form-group">
              <label for="colegio">Colegio</label>
              <select id="colegio" v-model="currentUser.colegio_id" required>
                <option disabled value="">Seleccione un colegio</option>
                <option v-for="colegio in colegios" :key="colegio.id" :value="colegio.id">
                  {{ colegio.nombre }}
                </option>
              </select>
              <button type="button" class="btn btn-secondary" style="margin-top:8px" @click="goToColegios">🏫 Cargar Colegio</button>
            </div>
          </template>
          <!-- Campos condicionales para Alumno -->
          <template v-if="currentUser.tipo_usuario === 'alumno'">
             <div class="form-group">
              <label for="nivel_educativo">Nivel Educativo</label>
              <input id="nivel_educativo" v-model="currentUser.nivel_educativo" type="text" placeholder="Ej: Primario" />
            </div>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" v-if="editMode" @click="cancelEdit" class="btn btn-secondary">Cancelar</button>
          <button type="submit" class="btn btn-primary">{{ editMode ? 'Actualizar Usuario' : 'Crear Usuario' }}</button>
        </div>
      </form>
    </div>

    <!-- Lista de usuarios -->
    <div class="list-card">
      <h3>Lista de Usuarios Registrados</h3>
      <div v-if="loading" class="loading-state">Cargando usuarios...</div>
      <div v-if="error" class="error-state">{{ error }}</div>
      <div v-if="!loading && !error && usuarios.length === 0" class="empty-state">No hay usuarios para mostrar.</div>
      
      <table v-if="!loading && usuarios.length > 0" class="users-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Nombre Completo</th>
            <th>Email</th>
            <th>Rol</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="usuario in usuarios" :key="usuario.id">
            <td>{{ usuario.id }}</td>
            <td>{{ usuario.nombre }} {{ usuario.apellido }}</td>
            <td>{{ usuario.email }}</td>
            <td><span :class="['badge', `badge-${usuario.tipo_usuario}`]">{{ usuario.tipo_usuario }}</span></td>
            <td class="actions">
              <button @click="startEdit(usuario)" class="btn-icon btn-edit" title="Editar">✏️</button>
              <button @click="deleteUser(usuario.id)" class="btn-icon btn-delete" title="Eliminar">🗑️</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios'; // Asegúrate de que axios esté configurado globalmente o importa una instancia

const API_URL = 'http://localhost:3000/api/usuarios';
const COLEGIOS_API_URL = 'http://localhost:3000/api/colegios';

const usuarios = ref([]);
const loading = ref(false);
const colegios = ref([]);
const error = ref('');
const editMode = ref(false);

const initialUserState = {
  id: null,
  nombre: '',
  apellido: '',
  email: '',
  password: '',
  tipo_usuario: '',
  especialidad: '',
  titulo: '',
  fecha_contratacion: '',
  colegio_id: '',
  nivel_educativo: ''
};

const currentUser = ref({ ...initialUserState });
const router = useRouter();

// Configuración global de Axios para incluir el token
const token = localStorage.getItem('token');
if (token) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
} else {
  console.warn('No se encontró token de autenticación. Las peticiones a la API pueden fallar.');
  // Opcional: redirigir al login si no hay token
}

const fetchUsers = async () => {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await axios.get(API_URL);
    usuarios.value = data;
  } catch (err) {
    console.error("Error al obtener usuarios:", err);
    error.value = 'No se pudieron cargar los usuarios. ' + (err.response?.data?.error || err.message);
  } finally {
    loading.value = false;
  }
};

const fetchColegios = async () => {
  try {
    const { data } = await axios.get(COLEGIOS_API_URL);
    colegios.value = data;
  } catch (err) {
    console.error("Error al obtener colegios:", err);
    // No mostramos un error crítico, el formulario puede funcionar sin ellos
    // pero la selección de colegio para profesor no estará disponible.
    error.value = 'No se pudieron cargar los colegios.';
  }
};

const handleSubmit = () => {
  if (editMode.value) {
    updateUser();
  } else {
    createUser();
  }
};

const goToColegios = () => {
  router.push('/menu/colegios');
};

const createUser = async () => {
  try {
    // Asegurarse de que los campos no enviados sean null y no undefined
    if (currentUser.value.tipo_usuario === 'profesor' && !currentUser.value.fecha_contratacion) {
      currentUser.value.fecha_contratacion = new Date().toISOString().split('T')[0];
    }
    await axios.post(API_URL, currentUser.value);
    alert('Usuario creado exitosamente.');
    resetForm();
    fetchUsers();
  } catch (err) {
    console.error("Error al crear usuario:", err);
    alert('Error al crear el usuario: ' + (err.response?.data?.error || err.message));
  }
};

const updateUser = async () => {
  try {
    const { id, ...userData } = currentUser.value;
    // No enviar la contraseña en la actualización
    delete userData.password;
    await axios.put(`${API_URL}/${id}`, userData);
    alert('Usuario actualizado exitosamente.');
    resetForm();
    fetchUsers();
  } catch (err) {
    console.error("Error al actualizar usuario:", err);
    alert('Error al actualizar el usuario: ' + (err.response?.data?.error || err.message));
  }
};

const deleteUser = async (id) => {
  if (confirm('¿Estás seguro de que quieres eliminar este usuario? Esta acción es irreversible.')) {
    try {
      await axios.delete(`${API_URL}/${id}`);
      alert('Usuario eliminado exitosamente.');
      fetchUsers();
    } catch (err) {
      console.error("Error al eliminar usuario:", err);
      alert('Error al eliminar el usuario: ' + (err.response?.data?.error || err.message));
    }
  }
};

const startEdit = (usuario) => {
  editMode.value = true;
  currentUser.value = { ...usuario, password: '' }; // Limpiar password en modo edición
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const cancelEdit = () => {
  resetForm();
};

const resetForm = () => {
  editMode.value = false;
  currentUser.value = { ...initialUserState };
};

onMounted(() => {
  fetchUsers();
  fetchColegios();
});
</script>

<style scoped>
.usuarios-container {
  padding: 2rem;
  max-width: 1000px;
  margin: 0 auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: #333;
}

.usuarios-header {
  text-align: center;
  margin-bottom: 2rem;
}

.usuarios-header h1 {
  font-size: 2.5rem;
  font-weight: 700;
  color: #2c3e50;
}

.usuarios-header p {
  font-size: 1.1rem;
  color: #7f8c8d;
}

.form-card, .list-card {
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  padding: 2rem;
  margin-bottom: 2rem;
}

.form-card h3, .list-card h3 {
  font-size: 1.5rem;
  margin-bottom: 1.5rem;
  border-bottom: 2px solid #3498db;
  padding-bottom: 0.5rem;
  color: #2980b9;
}

.user-form .form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-group label {
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: #555;
}

.form-group input,
.form-group select {
  padding: 0.75rem;
  border: 1px solid #bdc3c7;
  border-radius: 4px;
  font-size: 1rem;
  transition: border-color 0.3s;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.2);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 1.5rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s, transform 0.1s;
}

.btn:active {
    transform: translateY(1px);
}

.btn-primary {
  background-color: #3498db;
  color: white;
}

.btn-primary:hover {
  background-color: #2980b9;
}

.btn-secondary {
  background-color: #95a5a6;
  color: white;
}

.btn-secondary:hover {
  background-color: #7f8c8d;
}

.loading-state, .error-state, .empty-state {
  text-align: center;
  padding: 2rem;
  border-radius: 8px;
  margin-top: 1rem;
}

.loading-state {
  color: #3498db;
}

.error-state {
  background-color: #fbeae5;
  color: #c0392b;
  border: 1px solid #e74c3c;
}

.empty-state {
  background-color: #f4f6f7;
  color: #7f8c8d;
}

.users-table {
  width: 100%;
  border-collapse: collapse;
}

.users-table th,
.users-table td {
  padding: 1rem;
  text-align: left;
  border-bottom: 1px solid #ecf0f1;
}

.users-table th {
  background-color: #f8f9fa;
  font-weight: 600;
}

.badge {
  padding: 0.3rem 0.7rem;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  color: white;
}

.badge-admin { background-color: #e74c3c; }
.badge-profesor { background-color: #2ecc71; }
.badge-alumno { background-color: #3498db; }
.badge-apoderado { background-color: #f1c40f; color: #333; }
.badge-dai { background-color: #9b59b6; }

.actions {
  display: flex;
  gap: 0.5rem;
}

.btn-icon {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.2rem;
  padding: 0.5rem;
  border-radius: 50%;
  transition: background-color 0.2s;
}

.btn-edit:hover {
  background-color: rgba(46, 204, 113, 0.2);
  color: #27ae60;
}

.btn-delete:hover {
  background-color: rgba(231, 76, 60, 0.2);
  color: #c0392b;
}
</style>