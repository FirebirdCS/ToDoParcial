import React, { useState, useEffect } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

function TaskItem({ task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.Id });

  const style = {
    transform: CSS.Transform.toString(transform),
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`task-item ${isDragging ? "dragging" : ""}`}
    >
      <div className="task-content">
        <h3>{task.Titulo}</h3>
        {task.Descripcion && <p>{task.Descripcion}</p>}
        <div className="task-date">
          {new Date(task.FechaCreacion).toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>
    </div>
  );
}

function TaskColumn({ id, title, tasks }) {
  const { setNodeRef } = useDroppable({
    id: id,
  });

  return (
    <div className="task-column" ref={setNodeRef}>
      <div className="column-header">
        <h2>{title}</h2>
        <span className="task-count">{tasks.length}</span>
      </div>
      <SortableContext
        items={tasks.map((t) => t.Id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="task-list">
          {tasks.length === 0 ? (
            <div className="empty-state">
              <p>No hay tareas aquí</p>
              <p className="hint">Arrastra tareas desde otra columna</p>
            </div>
          ) : (
            tasks.map((task) => <TaskItem key={task.Id} task={task} />)
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function TaskForm({ task, onSave, onCancel }) {
  const [titulo, setTitulo] = useState(task?.Titulo || "");
  const [descripcion, setDescripcion] = useState(task?.Descripcion || "");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (titulo.trim()) {
      onSave({
        ...task,
        Titulo: titulo.trim(),
        Descripcion: descripcion.trim() || null,
      });
    }
  };

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>{task?.Id ? "Editar Tarea" : "Nueva Tarea"}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Título *</label>
            <input
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Descripción</label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows="4"
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn-primary">
              {task?.Id ? "Actualizar" : "Crear"}
            </button>
            <button type="button" onClick={onCancel} className="btn-secondary">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [error, setError] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_BASE}/tasks`);
      const data = await response.json();
      if (data.success) {
        setTasks(data.tasks);
      } else {
        setError(data.error || "Error al cargar las tareas");
      }
    } catch (err) {
      setError(
        "Error de conexión. Verifica que el servidor esté ejecutándose."
      );
      console.error("Error fetching tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  const createTask = async (taskData) => {
    try {
      const response = await fetch(`${API_BASE}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: taskData.Titulo,
          descripcion: taskData.Descripcion,
          estado: "todo",
        }),
      });
      const data = await response.json();
      if (data.success) {
        await fetchTasks();
        setShowForm(false);
        setEditingTask(null);
      } else {
        setError(data.error || "Error al crear la tarea");
      }
    } catch (err) {
      setError("Error al crear la tarea");
      console.error("Error creating task:", err);
    }
  };

  const updateTask = async (taskData) => {
    try {
      const response = await fetch(`${API_BASE}/tasks/${taskData.Id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: taskData.Titulo,
          descripcion: taskData.Descripcion,
        }),
      });
      const data = await response.json();
      if (data.success) {
        await fetchTasks();
        setShowForm(false);
        setEditingTask(null);
      } else {
        setError(data.error || "Error al actualizar la tarea");
      }
    } catch (err) {
      setError("Error al actualizar la tarea");
      console.error("Error updating task:", err);
    }
  };

  const deleteTask = async (id) => {
    if (!window.confirm("¿Estás seguro de que deseas eliminar esta tarea?")) {
      return;
    }
    try {
      const response = await fetch(`${API_BASE}/tasks/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (data.success) {
        await fetchTasks();
      } else {
        setError(data.error || "Error al eliminar la tarea");
      }
    } catch (err) {
      setError("Error al eliminar la tarea");
      console.error("Error deleting task:", err);
    }
  };

  const updateTaskStatus = async (taskId, newEstado) => {
    const activeTask = tasks.find((t) => t.Id === taskId);
    if (!activeTask || activeTask.Estado === newEstado) return;

    // Save previous state for rollback
    const previousTasks = [...tasks];

    // Optimistic update - update UI immediately
    const updatedTasks = tasks.map((task) =>
      task.Id === taskId
        ? {
            ...task,
            Estado: newEstado,
            FechaActualizacion: new Date().toISOString(),
          }
        : task
    );
    setTasks(updatedTasks);

    try {
      const todoTasks = updatedTasks.filter((t) => t.Estado === newEstado);
      const newOrden = todoTasks.length + 1;

      const response = await fetch(`${API_BASE}/tasks/${taskId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado: newEstado,
          orden: newOrden,
        }),
      });

      const data = await response.json();
      if (!data.success) {
        // Revert on error
        setTasks(previousTasks);
        setError(data.error || "Error al actualizar el estado");
      }
    } catch (err) {
      // Revert on error
      setTasks(previousTasks);
      setError("Error al actualizar el estado");
      console.error("Error updating task status:", err);
    }
  };

  const handleDragStart = (event) => {
    setActiveId(event.active.id);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    const activeTask = tasks.find((t) => t.Id === activeId);
    if (!activeTask) return;

    // Check if dropped on a column or on another task
    const isColumn = overId === "todo-column" || overId === "done-column";
    const overTask = tasks.find((t) => t.Id === overId);

    if (isColumn) {
      // Dropped on a column
      const newEstado = overId === "todo-column" ? "todo" : "done";
      if (activeTask.Estado !== newEstado) {
        updateTaskStatus(activeId, newEstado);
      }
    } else if (overTask) {
      // Dropped on another task - move to that task's column
      const newEstado = overTask.Estado;
      if (activeTask.Estado !== newEstado) {
        updateTaskStatus(activeId, newEstado);
      }
    }
  };

  const todoTasks = tasks.filter((t) => t.Estado === "todo");
  const doneTasks = tasks.filter((t) => t.Estado === "done");
  const activeTask = activeId ? tasks.find((t) => t.Id === activeId) : null;

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Cargando tareas...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Gestor de Tareas</h1>
        <button className="btn-new-task" onClick={() => setShowForm(true)}>
          + Nueva Tarea
        </button>
      </header>

      {error && (
        <div className="error-message">
          <span>{error}</span>
          <button onClick={() => setError(null)}>✕</button>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="task-board">
          <div id="todo-column">
            <TaskColumn id="todo-column" title="Por Hacer" tasks={todoTasks} />
          </div>

          <div id="done-column">
            <TaskColumn
              id="done-column"
              title="Completadas"
              tasks={doneTasks}
            />
          </div>
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="task-item dragging-overlay">
              <h3>{activeTask.Titulo}</h3>
              {activeTask.Descripcion && <p>{activeTask.Descripcion}</p>}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {showForm && (
        <TaskForm
          task={editingTask}
          onSave={(taskData) => {
            if (taskData.Id) {
              updateTask(taskData);
            } else {
              createTask(taskData);
            }
          }}
          onCancel={() => {
            setShowForm(false);
            setEditingTask(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
