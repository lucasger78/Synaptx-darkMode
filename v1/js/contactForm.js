function initializeContactForm() {
    console.log('Initializing contact form');
    
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        const inputs = contactForm.querySelectorAll('input, textarea');
        inputs.forEach(input => {
            input.addEventListener('blur', validateField);
        });

        contactForm.addEventListener("submit", async function (e) {
            e.preventDefault();
            console.log("Form submitted");
        
            if (validateForm(contactForm)) {
                console.log("Form is valid");
                const submitBtn = contactForm.querySelector(".submit-btn");
                submitBtn.disabled = true;
                submitBtn.textContent = "Enviando...";
        
                try {
                    const formData = new FormData(contactForm);
                    const formObject = {
                        name: formData.get("name"),
                        email: formData.get("email"),
                        company: formData.get("company"),
                        message: formData.get("message"),
                    };
        
                    console.log("Datos del formulario:", formObject);
        
                    const result = await handleContactFormSubmission(formObject);
                    console.log("Formulario guardado con éxito:", result);
        
                    showMessage("success");
                    contactForm.reset();
                } catch (error) {
                    console.error("Error al enviar el formulario:", error);
                    showMessage("error");
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Enviar Mensaje";
                }
            }
        });
        
    }
}
window.initializeContactForm = initializeContactForm;
function validateForm(form) {
    let isValid = true;
    const inputs = form.querySelectorAll('input[required], textarea[required]');
    
    inputs.forEach(input => {
        if (!validateField({ target: input })) {
            isValid = false;
        }
    });
    
    return isValid;
}

function validateField(e) {
    const field = e.target;
    const value = field.value.trim();
    const errorDiv = getOrCreateErrorDiv(field);

    if (field.required && !value) {
        showError(errorDiv, 'Este campo es requerido');
        return false;
    }

    if (field.type === 'email' && !validateEmail(value)) {
        showError(errorDiv, 'Email inválido');
        return false;
    }

    errorDiv.textContent = '';
    return true;
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getOrCreateErrorDiv(field) {
    let errorDiv = field.nextElementSibling;
    if (!errorDiv || !errorDiv.classList.contains('error-message')) {
        errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        field.parentNode.insertBefore(errorDiv, field.nextSibling);
    }
    return errorDiv;
}

function showError(errorDiv, message) {
    errorDiv.textContent = message;
}

function showMessage(type) {
    // Remover mensajes anteriores si existen
    const existingMessages = document.querySelectorAll('.form-message');
    existingMessages.forEach(msg => msg.remove());

    const messageDiv = document.createElement('div');
    messageDiv.className = `form-message ${type}`;
    messageDiv.textContent = type === 'success' ? 
        'Mensaje enviado correctamente' : 
        'Error al enviar el mensaje. Por favor, intenta nuevamente.';

    const form = document.getElementById('contactForm');
    form.insertAdjacentElement('beforebegin', messageDiv);

    setTimeout(() => messageDiv.remove(), 5000);
}

async function handleContactForm(formData) {
    // Por ahora solo simulamos el envío
    console.log('Handling form submission:', {
        name: formData.get('name'),
        email: formData.get('email'),
        company: formData.get('company'),
        message: formData.get('message')
    });
    
    // Simulamos una demora de red
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return true; // Simulamos éxito
}

async function handleContactFormSubmission(formObject) {
    try {
        const response = await fetch("https://gvo7b87c1m.execute-api.us-east-1.amazonaws.com/prodv1/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                action: "saveForm",
                name: formObject.name,
                email: formObject.email,
                company: formObject.company,
                message: formObject.message,
            }),
        });

        const result = await response.json();
        console.log("Resultado de la solicitud:", result);

        if (response.ok) {
            return result;
        } else {
            throw new Error(result.error || "Error al guardar el formulario.");
        }
    } catch (error) {
        console.error("Error en el envío del formulario:", error);
        throw error;
    }
}
