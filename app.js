const API_BASE = "https://todoapitest.juansegaliz.com";
const API_URL  = `${API_BASE}/todos`;

let todos = [];
let editingId = null;
let currentFilter = "all";

const form              = document.getElementById('todo-form');
const titleInput        = document.getElementById('title');
const descriptionInput  = document.getElementById('description');
const isCompletedInput  = document.getElementById('isCompleted');
const submitBtn         = document.getElementById('submit-btn');
const cancelBtn         = document.getElementById('cancel-btn');
const formTitle         = document.getElementById('form-title');
const todosList         = document.getElementById('todos-list');
const loading           = document.getElementById('loading');
const errorAlert        = document.getElementById('error-alert');
const errorMessage      = document.getElementById('error-message');

let detailsModal; 

console.debug("APP_BOOTSTRAP_VERSION=2025-10-06-1");

async function parseJSONSafe(res) {
  const text = await res.text().catch(()=>"");
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

function normalizeList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  const keys = ["data","items","result","results","value","todos"];
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  for (const v of Object.values(data)) if (Array.isArray(v)) return v;
  return [];
}

function normalizeTodo(data) {
  if (!data) return null;
  if (data.data && typeof data.data === "object") return data.data;
  return data;
}

function getAny(obj, keys, fallback = undefined) {
  for (const k of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, k) && obj[k] != null) return obj[k];
  }
  return fallback;
}

function getId(t) {
  return getAny(t, ["id","todoId","ID","_id","taskId","todoID"]);
}

const isDone = (t) => !!(t?.isCompleted ?? t?.completed ?? t?.done ?? t?.status ?? false);

function escapeHtml(txt) {
  const div = document.createElement("div");
  div.textContent = String(txt ?? "");
  return div.innerHTML;
}

function showLoading(show){ loading.classList.toggle('d-none', !show); }
function showError(msg){ errorMessage.textContent = msg ?? "Error"; errorAlert.classList.remove('d-none'); }
function hideError(){ errorAlert.classList.add('d-none'); }

document.addEventListener('DOMContentLoaded', () => {
  const modalEl = document.getElementById('detailsModal');
  if (modalEl) detailsModal = new bootstrap.Modal(modalEl);

  setupEventListeners();
  loadTodos();
});

function setupEventListeners() {
  form.addEventListener('submit', handleSubmit);
  cancelBtn.addEventListener('click', cancelEdit);

  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      currentFilter = e.currentTarget.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
      e.currentTarget.classList.add('active');
      renderTodos();
    });
  });
}

async function listTodos() {
  const res = await fetch(API_URL, {
    cache: "no-store",
    mode: "cors",
    headers: { "Accept": "application/json" }
  });
  if (!res.ok) {
    const txt = await res.text().catch(()=> "");
    throw new Error(`GET /todos: ${res.status} ${res.statusText} ${txt?.slice(0,120)}`);
  }
  const raw = await parseJSONSafe(res);
  return normalizeList(raw);
}

async function loadTodos() {
  try {
    showLoading(true); hideError();
    const list = await listTodos();
    todos = Array.isArray(list) ? list : [];
    renderTodos();
  } catch (err) {
    console.error(err);
    todos = [];
    showError(err.message || "Error al cargar las tareas");
    renderTodos();
  } finally {
    showLoading(false);
  }
}


function renderTodos() {
  let arr = Array.isArray(todos) ? todos : normalizeList(todos);
  if (!Array.isArray(arr)) arr = [];

  let filtered = arr;
  if (currentFilter === 'completed')  filtered = arr.filter(isDone);
  else if (currentFilter === 'pending') filtered = arr.filter(t => !isDone(t));

  if (!Array.isArray(filtered) || filtered.length === 0) {
    todosList.innerHTML = `
      <div class="col-12">
        <div class="alert alert-info text-center">
          <i class="bi bi-inbox"></i> No hay tareas para mostrar
        </div>
      </div>`;
    return;
  }

  todosList.innerHTML = filtered.map(createTodoCard).join('');
}

function createTodoCard(raw) {
  const todo = {
    id: getId(raw),
    title: getAny(raw, ["title","name","text","task","todo","titulo"], ""),
    description: getAny(raw, ["description","details","descripcion","desc"], ""),
    isCompleted: isDone(raw),
  };

  return `
    <div class="col-md-6 col-lg-4 mb-3">
      <div class="card h-100 todo-card ${todo.isCompleted ? 'completed' : ''}">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <h5 class="card-title">${escapeHtml(todo.title)}</h5>
            <span class="badge ${todo.isCompleted ? 'bg-success' : 'bg-warning text-dark'}">
              ${todo.isCompleted ? 'Completada' : 'Pendiente'}
            </span>
          </div>
          <p class="card-text text-muted">${escapeHtml(todo.description || 'Sin descripción')}</p>
          <p class="card-text"><small class="text-muted">ID: ${todo.id ?? ""}</small></p>
        </div>
        <div class="card-footer bg-transparent">
          <div class="btn-group w-100" role="group">
            <button class="btn btn-sm btn-info" onclick="viewTodo('${todo.id ?? ""}')">
              <i class="bi bi-eye"></i>
            </button>
            <button class="btn btn-sm btn-warning" onclick="editTodo('${todo.id ?? ""}')">
              <i class="bi bi-pencil"></i>
            </button>
            <button class="btn btn-sm btn-danger" onclick="deleteTodo('${todo.id ?? ""}')">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </div>
      </div>
    </div>`;
}


async function viewTodo(id) {
  try {
    showLoading(true); hideError();
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      headers: { "Accept": "application/json" },
      cache: "no-store"
    });
    if (!res.ok) throw new Error('Error al obtener la tarea');
    const raw = await parseJSONSafe(res);
    const todo = normalizeTodo(raw) || {};

    document.getElementById('modal-body').innerHTML = `
      <div class="mb-3"><strong>ID:</strong> ${todo.id ?? ""}</div>
      <div class="mb-3"><strong>Título:</strong> ${escapeHtml(todo.title ?? "")}</div>
      <div class="mb-3"><strong>Descripción:</strong> ${escapeHtml(todo.description ?? "Sin descripción")}</div>
      <div class="mb-3"><strong>Estado:</strong>
        <span class="badge ${isDone(todo) ? 'bg-success' : 'bg-warning text-dark'}">
          ${isDone(todo) ? 'Completada' : 'Pendiente'}
        </span>
      </div>`;
    detailsModal?.show();
  } catch (err) {
    console.error(err);
    showError(err.message || "Error al obtener la tarea");
  } finally {
    showLoading(false);
  }
}

async function editTodo(id) {
  try {
    showLoading(true); hideError();
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      headers: { "Accept": "application/json" },
      cache: "no-store"
    });
    if (!res.ok) throw new Error('Error al obtener la tarea');
    const raw = await parseJSONSafe(res);
    const todo = normalizeTodo(raw) || {};

    editingId = id;
    titleInput.value = todo.title ?? "";
    descriptionInput.value = todo.description ?? "";
    isCompletedInput.checked = isDone(todo);

    formTitle.innerHTML = '<i class="bi bi-pencil"></i> Editar Tarea';
    submitBtn.innerHTML = '<i class="bi bi-save"></i> Actualizar Tarea';
    cancelBtn.classList.remove('d-none');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error(err);
    showError(err.message || "Error al obtener la tarea");
  } finally {
    showLoading(false);
  }
}

function cancelEdit() {
  editingId = null;
  form.reset();
  formTitle.innerHTML = '<i class="bi bi-plus-circle"></i> Crear Nueva Tarea';
  submitBtn.innerHTML = '<i class="bi bi-save"></i> Crear Tarea';
  cancelBtn.classList.add('d-none');
}


async function handleSubmit(e) {
  e.preventDefault();
  const title = (titleInput.value || "").trim();
  if (!title) return showError('El título es obligatorio');

  const payload = {
    title,
    description: (descriptionInput.value || "").trim(),
    isCompleted: !!isCompletedInput.checked,
    completed: !!isCompletedInput.checked,
    status: !!isCompletedInput.checked,
  };

  try {
    showLoading(true); hideError();
    if (editingId != null) {
      await updateTodo(editingId, payload);
    } else {
      await createTodo(payload);
    }
    cancelEdit();
    await loadTodos();
  } catch (err) {
    console.error(err);
    showError(err.message || "No se pudo guardar la tarea");
  } finally {
    showLoading(false);
  }
}

async function createTodo(todoData) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept':'application/json' },
    body: JSON.stringify(todoData)
  });
  if (!res.ok) {
    const txt = await res.text().catch(()=> "");
    throw new Error(`Error al crear la tarea (${res.status}) ${txt?.slice(0,120)}`);
  }
  return await parseJSONSafe(res);
}

async function updateTodo(id, todoData) {
  const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Accept':'application/json' },
    body: JSON.stringify(todoData)
  });
  if (!res.ok) {
    const txt = await res.text().catch(()=> "");
    throw new Error(`Error al actualizar (${res.status}) ${txt?.slice(0,120)}`);
  }
  return await parseJSONSafe(res);
}

async function deleteTodo(id) {
  if (!confirm('¿Estás seguro de eliminar esta tarea?')) return;
  try {
    showLoading(true); hideError();
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { "Accept": "application/json" },
      cache: "no-store"
    });
    if (!res.ok) throw new Error(`Error al eliminar (${res.status})`);

    todos = Array.isArray(todos) ? todos.filter(t => String(getId(t)) !== String(id)) : [];
    renderTodos();
    await loadTodos();
  } catch (err) {
    console.error(err);
    showError(err.message || "No se pudo eliminar");
  } finally {
    showLoading(false);
  }
}
