document.getElementById('userForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const submitBtn = document.querySelector('.submit-btn');
    const messageDiv = document.getElementById('message');
    
    // Disable button and show loading state
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enviando...';
    messageDiv.style.display = 'none';
    
    // Get form data
    const formData = {
        nombre: document.getElementById('nombre').value.trim(),
        email: document.getElementById('email').value.trim(),
        telefono: document.getElementById('telefono').value.trim() || null,
        direccion: document.getElementById('direccion').value.trim() || null,
        fechaNacimiento: document.getElementById('fechaNacimiento').value || null,
        mensaje: document.getElementById('mensaje').value.trim() || null
    };
    
    try {
        const response = await fetch('http://localhost:3000/api/submit', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Success
            messageDiv.className = 'message success';
            messageDiv.textContent = '¡Formulario enviado exitosamente!';
            messageDiv.style.display = 'block';
            
            // Reset form
            document.getElementById('userForm').reset();
            
            // Scroll to message
            messageDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            // Error from server
            messageDiv.className = 'message error';
            messageDiv.textContent = result.error || 'Error al enviar el formulario';
            messageDiv.style.display = 'block';
        }
    } catch (error) {
        // Network or other error
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Error de conexión. Por favor, verifique que el servidor esté ejecutándose.';
        messageDiv.style.display = 'block';
        console.error('Error:', error);
    } finally {
        // Re-enable button
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar';
    }
});

