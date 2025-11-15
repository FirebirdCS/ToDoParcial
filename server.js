const express = require("express");
const sql = require("mssql");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// SQL Server configuration
const config = {
  user: "sa",
  password: "contrasenia",
  server: "localhost",
  database: "dbFormulario",
  options: {
    encrypt: true,
    trustServerCertificate: true,
  },
};

// Test database connection
async function testConnection() {
  try {
    const pool = await sql.connect(config);
    console.log("✅ Connected to SQL Server database");
    return pool;
  } catch (err) {
    console.error("❌ Database connection error:", err);
    throw err;
  }
}

// Initialize connection
let pool;
testConnection()
  .then((p) => {
    pool = p;
  })
  .catch((err) => {
    console.error("Failed to connect to database:", err);
  });

// API endpoint to submit form data
app.post("/api/submit", async (req, res) => {
  try {
    const { nombre, email, telefono, direccion, fechaNacimiento, mensaje } =
      req.body;

    // Validation
    if (!nombre || !email) {
      return res
        .status(400)
        .json({ error: "Nombre y correo electrónico son campos requeridos" });
    }

    // Create request
    const request = pool.request();

    // Add parameters
    request.input("Nombre", sql.NVarChar(100), nombre);
    request.input("Email", sql.NVarChar(100), email);
    request.input("Telefono", sql.NVarChar(20), telefono || null);
    request.input("Direccion", sql.NVarChar(200), direccion || null);
    request.input("FechaNacimiento", sql.Date, fechaNacimiento || null);
    request.input("Mensaje", sql.NText, mensaje || null);

    // Execute stored procedure or direct INSERT
    const query = `
            INSERT INTO Usuarios (Nombre, Email, Telefono, Direccion, FechaNacimiento, Mensaje)
            OUTPUT INSERTED.Id
            VALUES (@Nombre, @Email, @Telefono, @Direccion, @FechaNacimiento, @Mensaje)
        `;

    const result = await request.query(query);

    res.json({
      success: true,
      message: "Usuario registrado exitosamente",
      id: result.recordset[0].Id,
    });
  } catch (err) {
    console.error("Error inserting data:", err);

    // Handle specific SQL errors
    if (err.number === 2627) {
      // Unique constraint violation
      res
        .status(400)
        .json({ error: "El correo electrónico ya está registrado" });
    } else {
      res
        .status(500)
        .json({ error: "Error al registrar el usuario: " + err.message });
    }
  }
});

// API endpoint to get all tasks
app.get("/api/tasks", async (req, res) => {
  try {
    if (!pool) {
      return res
        .status(503)
        .json({ error: "Database connection not available" });
    }

    const request = pool.request();
    const result = await request.execute("sp_GetAllTasks");

    res.json({
      success: true,
      tasks: result.recordset,
    });
  } catch (err) {
    console.error("Error fetching tasks:", err);
    res
      .status(500)
      .json({ error: "Error al obtener las tareas: " + err.message });
  }
});

// API endpoint to create a new task
app.post("/api/tasks", async (req, res) => {
  try {
    if (!pool) {
      return res
        .status(503)
        .json({ error: "Database connection not available" });
    }

    const { titulo, descripcion, estado } = req.body;

    if (!titulo || !titulo.trim()) {
      return res.status(400).json({ error: "El título es requerido" });
    }

    const request = pool.request();
    request.input("Titulo", sql.NVarChar(200), titulo.trim());
    request.input("Descripcion", sql.NText, descripcion || null);
    request.input("Estado", sql.NVarChar(20), estado || "todo");

    const result = await request.execute("sp_CreateTask");

    res.json({
      success: true,
      message: "Tarea creada exitosamente",
      id: result.recordset[0].Id,
    });
  } catch (err) {
    console.error("Error creating task:", err);
    res.status(500).json({ error: "Error al crear la tarea: " + err.message });
  }
});

// API endpoint to update task status (for drag and drop)
app.put("/api/tasks/:id/status", async (req, res) => {
  try {
    if (!pool) {
      return res
        .status(503)
        .json({ error: "Database connection not available" });
    }

    const { id } = req.params;
    const { estado, orden } = req.body;

    if (!estado || !["todo", "done"].includes(estado)) {
      return res
        .status(400)
        .json({ error: "Estado inválido. Debe ser 'todo' o 'done'" });
    }

    const request = pool.request();
    request.input("Id", sql.Int, parseInt(id));
    request.input("Estado", sql.NVarChar(20), estado);
    request.input("Orden", sql.Int, orden || null);

    await request.execute("sp_UpdateTaskStatus");

    res.json({
      success: true,
      message: "Estado de tarea actualizado exitosamente",
    });
  } catch (err) {
    console.error("Error updating task status:", err);
    res
      .status(500)
      .json({ error: "Error al actualizar el estado: " + err.message });
  }
});

// API endpoint to update a task
app.put("/api/tasks/:id", async (req, res) => {
  try {
    if (!pool) {
      return res
        .status(503)
        .json({ error: "Database connection not available" });
    }

    const { id } = req.params;
    const { titulo, descripcion, estado, orden } = req.body;

    const request = pool.request();
    request.input("Id", sql.Int, parseInt(id));
    if (titulo !== undefined)
      request.input("Titulo", sql.NVarChar(200), titulo);
    if (descripcion !== undefined)
      request.input("Descripcion", sql.NText, descripcion);
    if (estado !== undefined) request.input("Estado", sql.NVarChar(20), estado);
    if (orden !== undefined) request.input("Orden", sql.Int, orden);

    await request.execute("sp_UpdateTask");

    res.json({
      success: true,
      message: "Tarea actualizada exitosamente",
    });
  } catch (err) {
    console.error("Error updating task:", err);
    res
      .status(500)
      .json({ error: "Error al actualizar la tarea: " + err.message });
  }
});

// API endpoint to delete a task
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    if (!pool) {
      return res
        .status(503)
        .json({ error: "Database connection not available" });
    }

    const { id } = req.params;

    const request = pool.request();
    request.input("Id", sql.Int, parseInt(id));

    await request.execute("sp_DeleteTask");

    res.json({
      success: true,
      message: "Tarea eliminada exitosamente",
    });
  } catch (err) {
    console.error("Error deleting task:", err);
    res
      .status(500)
      .json({ error: "Error al eliminar la tarea: " + err.message });
  }
});

// Serve the React app
app.get("/", (req, res) => {
  const indexPath = path.join(__dirname, "public", "index.html");

  // Check if the built app exists
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    // Return a helpful message if the app hasn't been built yet
    res.send(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>App no construida</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 0;
            padding: 20px;
          }
          .container {
            background: white;
            border-radius: 15px;
            padding: 40px;
            max-width: 600px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            text-align: center;
          }
          h1 {
            color: #333;
            margin-bottom: 20px;
          }
          p {
            color: #666;
            line-height: 1.6;
            margin-bottom: 20px;
          }
          .code {
            background: #f5f5f5;
            padding: 15px;
            border-radius: 8px;
            font-family: 'Courier New', monospace;
            color: #333;
            margin: 20px 0;
            border-left: 4px solid #667eea;
          }
          .warning {
            background: #fff3cd;
            border: 1px solid #ffc107;
            color: #856404;
            padding: 15px;
            border-radius: 8px;
            margin: 20px 0;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>⚠️ Aplicación no construida</h1>
          <p>La aplicación React aún no ha sido construida. Por favor, ejecuta los siguientes comandos:</p>
          <div class="code">
            npm install<br>
            npm run build<br>
            npm start
          </div>
          <div class="warning">
            <strong>Nota:</strong> Asegúrate de que las dependencias estén instaladas antes de construir la aplicación.
          </div>
          <p>O para desarrollo con hot-reload:</p>
          <div class="code">
            npm run client
          </div>
          <p>Esto iniciará el servidor de desarrollo de Vite en <strong>http://localhost:5173</strong></p>
        </div>
      </body>
      </html>
    `);
  }
});

// Start server
app.listen(PORT, () => {});

// Graceful shutdown
process.on("SIGINT", async () => {
  if (pool) {
    await pool.close();
    console.log("Database connection closed");
  }
  process.exit(0);
});
