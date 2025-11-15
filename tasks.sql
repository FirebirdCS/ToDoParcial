-- SQL Server Tasks Table Creation Script
-- Database: dbFormulario

USE dbFormulario;
GO

-- Create Tasks table if it doesn't exist
IF OBJECT_ID('dbo.Tareas', 'U') IS NOT NULL
    DROP TABLE dbo.Tareas;
GO

CREATE TABLE Tareas (
    Id INT IDENTITY(1,1) PRIMARY KEY,
    Titulo NVARCHAR(200) NOT NULL,
    Descripcion NTEXT NULL,
    Estado NVARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (Estado IN ('todo', 'done')),
    Orden INT DEFAULT 0,
    FechaCreacion DATETIME DEFAULT GETDATE() NOT NULL,
    FechaActualizacion DATETIME DEFAULT GETDATE() NOT NULL
);
GO

-- Create index on Estado for faster queries
CREATE INDEX IX_Tareas_Estado ON Tareas(Estado);
GO

-- Create index on Orden for sorting
CREATE INDEX IX_Tareas_Orden ON Tareas(Orden);
GO

-- Stored Procedure: Get all tasks
CREATE OR ALTER PROCEDURE sp_GetAllTasks
AS
BEGIN
    SET NOCOUNT ON;
    
    SELECT 
        Id,
        Titulo,
        Descripcion,
        Estado,
        Orden,
        FechaCreacion,
        FechaActualizacion
    FROM Tareas
    ORDER BY Estado, Orden, FechaCreacion;
END
GO

-- Stored Procedure: Create new task
CREATE OR ALTER PROCEDURE sp_CreateTask
    @Titulo NVARCHAR(200),
    @Descripcion NTEXT = NULL,
    @Estado NVARCHAR(20) = 'todo'
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @MaxOrden INT;
    SELECT @MaxOrden = ISNULL(MAX(Orden), 0) FROM Tareas WHERE Estado = @Estado;
    
    INSERT INTO Tareas (Titulo, Descripcion, Estado, Orden, FechaCreacion, FechaActualizacion)
    VALUES (@Titulo, @Descripcion, @Estado, @MaxOrden + 1, GETDATE(), GETDATE());
    
    SELECT SCOPE_IDENTITY() AS Id;
END
GO

-- Stored Procedure: Update task status and order
CREATE OR ALTER PROCEDURE sp_UpdateTaskStatus
    @Id INT,
    @Estado NVARCHAR(20),
    @Orden INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @CurrentOrden INT;
    SELECT @CurrentOrden = Orden FROM Tareas WHERE Id = @Id;
    
    IF @Orden IS NULL
    BEGIN
        SELECT @Orden = ISNULL(MAX(Orden), 0) + 1 FROM Tareas WHERE Estado = @Estado;
    END
    
    UPDATE Tareas
    SET 
        Estado = @Estado,
        Orden = @Orden,
        FechaActualizacion = GETDATE()
    WHERE Id = @Id;
    
    SELECT @Id AS Id;
END
GO

-- Stored Procedure: Update task
CREATE OR ALTER PROCEDURE sp_UpdateTask
    @Id INT,
    @Titulo NVARCHAR(200) = NULL,
    @Descripcion NTEXT = NULL,
    @Estado NVARCHAR(20) = NULL,
    @Orden INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    
    UPDATE Tareas
    SET 
        Titulo = ISNULL(@Titulo, Titulo),
        Descripcion = ISNULL(@Descripcion, Descripcion),
        Estado = ISNULL(@Estado, Estado),
        Orden = ISNULL(@Orden, Orden),
        FechaActualizacion = GETDATE()
    WHERE Id = @Id;
    
    SELECT @Id AS Id;
END
GO

-- Stored Procedure: Delete task
CREATE OR ALTER PROCEDURE sp_DeleteTask
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    
    DELETE FROM Tareas WHERE Id = @Id;
    
    SELECT @Id AS Id;
END
GO

-- Insert some sample tasks
INSERT INTO Tareas (Titulo, Descripcion, Estado, Orden) VALUES
('Completar proyecto React', 'Crear aplicación de tareas con drag and drop', 'todo', 1),
('Revisar documentación', 'Leer la documentación de React y SQL Server', 'todo', 2),
('Implementar API', 'Crear endpoints para gestión de tareas', 'todo', 3),
('Probar la aplicación', 'Realizar pruebas de funcionalidad', 'done', 1),
('Configurar base de datos', 'Crear tablas y procedimientos almacenados', 'done', 2);
GO

