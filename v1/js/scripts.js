document.addEventListener("DOMContentLoaded", () => { 
    const loadComponent = (componentName, elementId) => {
        console.log(`Cargando componente: ${componentName}`);
        return fetch(`components/${componentName}.html`)
            .then(response => {
                console.log(`Respuesta del componente ${componentName}:`, response.status);
                return response.text();
            })
            .then(data => {
                document.getElementById(elementId).innerHTML = data;
                console.log(`Componente ${componentName} cargado exitosamente`);
                if (componentName === 'header') {
                    initializeMobileMenu();
                }
            })
            .catch(error => console.error(`Error cargando ${componentName}:`, error));
    };

    const initializeMobileMenu = () => {
        const hamburgerMenu = document.querySelector('.hamburger-menu');
        const mobileSidebarMenu = document.querySelector('.mobile-sidebar-menu');
        const mobileMenuLinks = document.querySelectorAll('.mobile-sidebar-menu .menu-link');

        function toggleMobileMenu() {
            mobileSidebarMenu.classList.toggle('open');
            hamburgerMenu.classList.toggle('active');
        }

        if (hamburgerMenu) {
            hamburgerMenu.addEventListener('click', toggleMobileMenu);
        }

        mobileMenuLinks.forEach(link => {
            link.addEventListener('click', async (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                mobileSidebarMenu.classList.remove('open');
                hamburgerMenu.classList.remove('active');
                loadSection(section);
            });
        });

        document.addEventListener('click', (event) => {
            if (mobileSidebarMenu && hamburgerMenu) {
                if (!mobileSidebarMenu.contains(event.target) && 
                    !hamburgerMenu.contains(event.target) && 
                    mobileSidebarMenu.classList.contains('open')) {
                    mobileSidebarMenu.classList.remove('open');
                    hamburgerMenu.classList.remove('active');
                }
            }
        });
    };

    const loadSection = (section) => {
        console.log(`Intentando cargar sección: ${section}`);
        fetch(`components/${section}.html`)
            .then((response) => {
                console.log(`Respuesta de sección ${section}:`, response.status);
                if (!response.ok) {
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                return response.text();
            })
            .then((data) => {
                document.getElementById("main-content").innerHTML = data;
                setActiveLink(section);
                initializeInternalLinks();
                window.scrollTo(0, 0);
                
                if (section === 'contact') {
                    initializeContactForm();
                }
                if (section === 'applications') {
                    initializeAccordion();
                }
                console.log(`Sección ${section} cargada exitosamente`);
            })
            .catch((error) => console.error(`Error cargando sección ${section}:`, error));
    };

    const setActiveLink = (section) => {
        document.querySelectorAll(".menu-link").forEach((link) => {
            link.classList.remove("active");
            if (link.dataset.section === section) {
                link.classList.add("active");
            }
        });
    };

    const initializeInternalLinks = () => {
        document.querySelectorAll("a.link, a.link-darkeado").forEach((link) => {
            link.addEventListener("click", async (e) => {
                e.preventDefault();
                const href = link.getAttribute("href");
                const section = href.replace(".html", "");
                loadSection(section);
            });
        });
    };

    function initializeAccordion() {
        const accordion = document.querySelector('.accordion');
        if (!accordion) return;
        accordion.addEventListener('click', (e) => {
            const header = e.target.closest('.accordion-header');
            if (!header) return;
            const item = header.closest('.accordion-item');
            if (!item) return;
            document.querySelectorAll('.accordion-item').forEach(accItem => {
                if (accItem !== item) {
                    accItem.classList.remove('active');
                    const toggle = accItem.querySelector('.accordion-toggle');
                    if (toggle) toggle.textContent = '+';
                }
            });
            const isActive = item.classList.contains('active');
            item.classList.toggle('active');
            const toggle = item.querySelector('.accordion-toggle');
            if (toggle) {
                toggle.textContent = isActive ? '+' : '−';
            }
        });
    }

    const initializeNavigation = () => {
        document.querySelectorAll(".menu-link").forEach((link) => {
            link.addEventListener("click", async (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                loadSection(section);
            });
        });
    };

    Promise.all([
        loadComponent('header', 'header'),
        loadComponent('footer', 'footer')
    ]).then(() => {
        initializeNavigation();
        loadSection("inicio");
    });
    initializeChatBot();
});