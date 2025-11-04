import { Component, OnInit, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

declare const bootstrap: any;

function getAny(obj: any, keys: string[], fallback: any = undefined) {
  for (const k of keys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, k) && obj[k] != null) return obj[k];
  }
  return fallback;
}

function getId(t: any) {
  return getAny(t, ['id','todoId','ID','_id','taskId','todoID']);
}

function isDone(t: any){
  return !!(t?.isCompleted ?? t?.completed ?? t?.done ?? t?.status ?? false);
}

function normalizeList(data: any){
  if (!data) return [];
  if (Array.isArray(data)) return data;
  const keys = ['data','items','result','results','value','todos'];
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  for (const v of Object.values(data)) if (Array.isArray(v)) return v;
  return [];
}

function normalizeTodo(data: any){
  if (!data) return null;
  if (data.data && typeof data.data === 'object') return data.data;
  return data;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],
  template: `
  <nav class="navbar navbar-dark bg-primary">
    <div class="container-fluid">
      <span class="navbar-brand mb-0 h1">
        <i class="bi bi-list-check"></i> Gestor de Tareas - Angular
      </span>
    </div>
  </nav>

  <div class="container my-4">
    <div *ngIf="errorMessage" class="alert alert-danger alert-dismissible fade show" role="alert">
      <strong>Error!</strong> <span>{{ errorMessage }}</span>
      <button type="button" class="btn-close" (click)="hideError()"></button>
    </div>

    <div class="row mb-4">
      <div class="col-12">
        <div class="card shadow">
          <div class="card-header bg-primary text-white">
            <h5 class="mb-0">
              <i class="bi" [ngClass]="editingId ? 'bi-pencil' : 'bi-plus-circle'"></i>
              {{ editingId ? 'Editar Tarea' : 'Crear Nueva Tarea' }}
            </h5>
          </div>
          <div class="card-body">
            <form (ngSubmit)="handleSubmit()">
              <div class="row">
                <div class="col-md-6 mb-3">
                  <label for="title" class="form-label">Título *</label>
                  <input name="title" [(ngModel)]="title" type="text" class="form-control" id="title" required>
                </div>
                <div class="col-md-6 mb-3">
                  <label for="description" class="form-label">Descripción</label>
                  <input name="description" [(ngModel)]="description" type="text" class="form-control" id="description">
                </div>
              </div>
              <div class="form-check mb-3">
                <input class="form-check-input" type="checkbox" id="isCompleted" name="isCompleted" [(ngModel)]="isCompleted">
                <label class="form-check-label" for="isCompleted">Marcar como completada</label>
              </div>
              <div class="d-flex gap-2">
                <button type="submit" class="btn btn-primary">
                  <i class="bi bi-save"></i> {{ editingId ? 'Actualizar Tarea' : 'Crear Tarea' }}
                </button>
                <button *ngIf="editingId" type="button" class="btn btn-secondary" (click)="cancelEdit()">
                  <i class="bi bi-x-circle"></i> Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>

    <div class="row mb-3">
      <div class="col-12">
        <div class="btn-group w-100" role="group">
          <button type="button" class="btn btn-outline-primary" [class.active]="currentFilter==='all'" (click)="currentFilter='all'">
            <i class="bi bi-list"></i> Todas
          </button>
          <button type="button" class="btn btn-outline-success" [class.active]="currentFilter==='completed'" (click)="currentFilter='completed'">
            <i class="bi bi-check-circle"></i> Completadas
          </button>
          <button type="button" class="btn btn-outline-warning" [class.active]="currentFilter==='pending'" (click)="currentFilter='pending'">
            <i class="bi bi-clock"></i> Pendientes
          </button>
        </div>
      </div>
    </div>

    <div class="text-center my-5" *ngIf="loading" id="loading">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      <p class="mt-2">Cargando tareas...</p>
    </div>

    <div class="row" id="todos-list">
      <ng-container *ngIf="filteredTodos().length; else emptyList">
        <div class="col-md-6 col-lg-4 mb-3" *ngFor="let raw of filteredTodos()">
          <div class="card h-100 todo-card" [class.completed]="isDone(raw)">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <h5 class="card-title">{{ getAny(raw, ['title','name','text','task','todo','titulo'], '') }}</h5>
                <span class="badge" [ngClass]="isDone(raw) ? 'bg-success' : 'bg-warning text-dark'">{{ isDone(raw) ? 'Completada' : 'Pendiente' }}</span>
              </div>
              <p class="card-text text-muted">{{ getAny(raw, ['description','details','descripcion','desc'], 'Sin descripción') }}</p>
              <p class="card-text"><small class="text-muted">ID: {{ getId(raw) ?? '' }}</small></p>
            </div>
            <div class="card-footer bg-transparent">
              <div class="btn-group w-100" role="group">
                <button class="btn btn-sm btn-info" (click)="viewTodo(getId(raw))"><i class="bi bi-eye"></i></button>
                <button class="btn btn-sm btn-warning" (click)="editTodo(getId(raw))"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-danger" (click)="deleteTodo(getId(raw))"><i class="bi bi-trash"></i></button>
              </div>
            </div>
          </div>
        </div>
      </ng-container>
    </div>

    <ng-template #emptyList>
      <div class="col-12">
        <div class="alert alert-info text-center">
          <i class="bi bi-inbox"></i> No hay tareas para mostrar
        </div>
      </div>
    </ng-template>
  </div>

  <!-- Details modal -->
  <div class="modal fade" id="detailsModal" tabindex="-1" #detailsModal>
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header bg-info text-white">
          <h5 class="modal-title"><i class="bi bi-info-circle"></i> Detalles de la Tarea</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body" id="modal-body"></div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
        </div>
      </div>
    </div>
  </div>
  `,
  styleUrls: ['./app.css']
})
export class App implements OnInit, AfterViewInit {
  readonly API_BASE = 'https://todoapitest.juansegaliz.com';
  readonly API_URL = `${this.API_BASE}/todos`;

  todos: any[] = [];
  editingId: any = null;
  currentFilter = 'all';

  loading = false;
  errorMessage = '';

  // form fields
  title = '';
  description = '';
  isCompleted = false;

  detailsModalInstance: any;
  @ViewChild('detailsModal') detailsModalRef!: ElementRef;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadTodos();
  }

  ngAfterViewInit(): void {
    try {
      if ((window as any).bootstrap && this.detailsModalRef) {
        this.detailsModalInstance = new (window as any).bootstrap.Modal(this.detailsModalRef.nativeElement);
      }
    } catch (e) {
      // ignore
    }
  }

  showLoading(v = true){ this.loading = v; }
  showError(msg: string){ this.errorMessage = msg ?? 'Error'; }
  hideError(){ this.errorMessage = ''; }

  async listTodos(){
    const res$ = this.http.get(this.API_URL, {observe: 'body'} as any);
    const res = await firstValueFrom(res$).catch((e)=>{ throw e; });
    return normalizeList(res);
  }

  async loadTodos(){
    try {
      this.showLoading(true); this.hideError();
      const list = await this.listTodos();
      this.todos = Array.isArray(list) ? list : [];
    } catch (err: any) {
      console.error(err);
      this.todos = [];
      this.showError(err?.message || 'Error al cargar las tareas');
    } finally {
      this.showLoading(false);
    }
  }

  filteredTodos(){
    let arr = Array.isArray(this.todos) ? this.todos : normalizeList(this.todos);
    if (!Array.isArray(arr)) arr = [];
    if (this.currentFilter === 'completed') return arr.filter(isDone);
    if (this.currentFilter === 'pending') return arr.filter((t:any)=>!isDone(t));
    return arr;
  }

  // expose helpers to template
  getAny(obj: any, keys: string[], fallback: any = undefined){ return getAny(obj, keys, fallback); }
  getId(obj: any){ return getId(obj); }
  isDone(obj: any){ return isDone(obj); }

  createTodo(todoData: any){
    return firstValueFrom(this.http.post(this.API_URL, todoData));
  }

  updateTodo(id: any, todoData: any){
    return firstValueFrom(this.http.put(`${this.API_URL}/${encodeURIComponent(id)}`, todoData));
  }

  deleteTodoApi(id: any){
    return firstValueFrom(this.http.delete(`${this.API_URL}/${encodeURIComponent(id)}`));
  }

  async viewTodo(id: any){
    try {
      this.showLoading(true); this.hideError();
      const res = await firstValueFrom(this.http.get(`${this.API_URL}/${encodeURIComponent(id)}`));
      const todo = normalizeTodo(res) || {};
      const el = document.getElementById('modal-body');
      if (el) {
        el.innerHTML = `
          <div class="mb-3"><strong>ID:</strong> ${todo.id ?? ''}</div>
          <div class="mb-3"><strong>Título:</strong> ${this.escapeHtml(todo.title ?? '')}</div>
          <div class="mb-3"><strong>Descripción:</strong> ${this.escapeHtml(todo.description ?? 'Sin descripción')}</div>
          <div class="mb-3"><strong>Estado:</strong>
            <span class="badge ${isDone(todo) ? 'bg-success' : 'bg-warning text-dark'}">
              ${isDone(todo) ? 'Completada' : 'Pendiente'}
            </span>
          </div>`;
      }
      this.detailsModalInstance?.show();
    } catch (err: any) {
      console.error(err);
      this.showError(err?.message || 'Error al obtener la tarea');
    } finally {
      this.showLoading(false);
    }
  }

  escapeHtml(txt: any){
    const div = document.createElement('div');
    div.textContent = String(txt ?? '');
    return div.innerHTML;
  }

  async editTodo(id: any){
    try {
      this.showLoading(true); this.hideError();
      const res = await firstValueFrom(this.http.get(`${this.API_URL}/${encodeURIComponent(id)}`));
      const todo = normalizeTodo(res) || {};
      this.editingId = id;
      this.title = todo.title ?? '';
      this.description = todo.description ?? '';
      this.isCompleted = isDone(todo);
    } catch (err: any) {
      console.error(err);
      this.showError(err?.message || 'Error al obtener la tarea');
    } finally {
      this.showLoading(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  cancelEdit(){
    this.editingId = null;
    this.title = '';
    this.description = '';
    this.isCompleted = false;
  }

  async handleSubmit(e?: Event){
    if (e && e.preventDefault) e.preventDefault();
    const title = (this.title || '').trim();
    if (!title) return this.showError('El título es obligatorio');

    const payload = {
      title,
      description: (this.description || '').trim(),
      isCompleted: !!this.isCompleted,
      completed: !!this.isCompleted,
      status: !!this.isCompleted,
    };

    try {
      this.showLoading(true); this.hideError();
      if (this.editingId != null) {
        await this.updateTodo(this.editingId, payload);
      } else {
        await this.createTodo(payload);
      }
      this.cancelEdit();
      await this.loadTodos();
    } catch (err: any) {
      console.error(err);
      this.showError(err?.message || 'No se pudo guardar la tarea');
    } finally {
      this.showLoading(false);
    }
  }

  async deleteTodo(id: any){
    if (!confirm('¿Estás seguro de eliminar esta tarea?')) return;
    try {
      this.showLoading(true); this.hideError();
      await this.deleteTodoApi(id);
      this.todos = Array.isArray(this.todos) ? this.todos.filter(t => String(getId(t)) !== String(id)) : [];
      await this.loadTodos();
    } catch (err: any) {
      console.error(err);
      this.showError(err?.message || 'No se pudo eliminar');
    } finally {
      this.showLoading(false);
    }
  }
}
