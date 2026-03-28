document.addEventListener('DOMContentLoaded', () => {
    // --- Configuration & Elements ---
    const screens = {
        splash: document.getElementById('splash-screen'),
        login: document.getElementById('login-screen'),
        register: document.getElementById('register-screen'),
        home: document.getElementById('home-dashboard'),
        booking: document.getElementById('booking-screen'),
        admin: document.getElementById('admin-screen'),
        history: document.getElementById('history-screen'),
        partnerReg: document.getElementById('partner-reg-screen')
    };

    let currentUser = JSON.parse(localStorage.getItem('grami_session')) || null;
    let currentPartnerType = 'auto'; // 'auto' or 'bus'
    let currentSearchType = 'auto'; 
    let currentArea = 'Nagarbhavi'; 
    let map = null;
    let busMonitorInterval = null;
    let currentFilteredBuses = [];

    const populateLocations = () => {
        const stateSelect = document.getElementById('state-select-v2');
        const districtSelect = document.getElementById('district-select-v2');
        const areaSelect = document.getElementById('area-select-v2');
        
        if (!stateSelect || !districtSelect || !areaSelect) return;
        
        const states = Object.keys(window.LOCATION_DATA || {});
        stateSelect.innerHTML = states.map(s => `<option value="${s}">${s}</option>`).join('');
        
        const updateDistricts = () => {
            const selectedState = stateSelect.value;
            const districts = window.LOCATION_DATA[selectedState] || [];
            districtSelect.innerHTML = districts.map(d => `<option value="${d}">${d}</option>`).join('');
            updateAreas();
        };
        
        const updateAreas = () => {
            const selectedDistrict = districtSelect.value;
            const areas = selectedDistrict === 'Bangalore Urban' 
                ? ["Nagarbhavi", "Indiranagar", "Vijayanagar", "Majestic", "Whitefield"]
                : ["Main Market", "Sector 1", "Railway Station", "Bus Stand"];
            areaSelect.innerHTML = areas.map(a => `<option value="${a}">${a}</option>`).join('');
        };
        
        // Initial population
        updateDistricts();
    };


    // --- Navigation Logic ---
    const switchScreen = (screenId) => {
        Object.values(screens).forEach(s => s?.classList.remove('active'));
        screens[screenId]?.classList.add('active');
        
        if (screenId === 'booking') initMap();
        if (screenId === 'history') renderHistory();
        if (screenId === 'home') {
            updateUserInfo();
            renderDashboardPopular();
        }
    };

    const updateUserInfo = () => {
        const session = JSON.parse(localStorage.getItem('grami_session'));
        if (!session) return;
        const name = (session.name || session.username || 'User');
        
        // Update both main greeting and dropdown header
        document.querySelectorAll('.dashboard-user-greeting-v11').forEach(el => {
            if (el.tagName === 'H2') {
                el.textContent = 'Hello, ' + name;
            } else {
                el.textContent = name;
            }
        });
    };

    const logout = () => {
        localStorage.removeItem('grami_session');
        currentUser = null;
        switchScreen('login');
    };

    const updateClock = () => {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
        const clockEl = document.getElementById('real-time-clock-v2');
        if (clockEl) clockEl.textContent = timeStr;
    };
    setInterval(updateClock, 1000);

    const timeToMinutes = (timeStr) => {
        if (!timeStr) return -1;
        const [time, period] = (timeStr || "").split(' ');
        if (!time || !period) return -1;
        let [hours, minutes] = time.split(':').map(Number);
        if (period === 'PM' && hours < 12) hours += 12;
        if (period === 'AM' && hours === 12) hours = 0;
        return hours * 60 + minutes;
    };

    const checkUpcomingBuses = () => {
        if (currentSearchType !== 'bus' || currentFilteredBuses.length === 0) return;

        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();
        const alertContainer = document.getElementById('upcoming-alert-container-v2');
        if (!alertContainer) return;
        
        let alertsHtml = '';
        currentFilteredBuses.forEach(bus => {
            if (!bus.routes) return;
            
            bus.routes.forEach(route => {
                const stopMins = timeToMinutes(route.time);
                const diff = stopMins - currentMins;
                
                // If stop is within next 10 minutes
                if (diff > 0 && diff <= 10) {
                    alertsHtml += `
                        <div class="upcoming-alert">
                            <div style="background: #22c55e; width: 45px; height: 45px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px;">
                                <i class="fas fa-bus"></i>
                            </div>
                            <div>
                                <div style="font-weight: 800; font-size: 15px;">Upcoming: ${bus.name}</div>
                                <div style="font-size: 13px; opacity: 0.9;">Arriving at <b style="color: #22c55e;">${route.stop}</b> in ${diff} mins (${route.time})</div>
                            </div>
                        </div>
                    `;
                }
            });
        });
        
        alertContainer.innerHTML = alertsHtml;
    };
    setInterval(checkUpcomingBuses, 15000);

    // Initial Screen
    // Initialize App
    const users = getUsers();
    if (users.length === 0) {
        saveUser({ name: 'John Doe', username: 'john', password: 'pass123', phone: '9876543210' });
    }

    populateLocations();
    // Routing is now handled purely by the splash screen finalize logic below.

    // --- Auth Event Listeners ---
    document.getElementById('go-to-register').addEventListener('click', (e) => {
        e.preventDefault();
        switchScreen('register');
    });

    document.getElementById('go-to-login').addEventListener('click', (e) => {
        e.preventDefault();
        switchScreen('login');
    });

    const partnerBtn = document.getElementById('go-to-partner-reg');
    const partnerBackBtn = document.getElementById('back-to-login-from-partner');
    if (partnerBtn) partnerBtn.addEventListener('click', () => {
        switchScreen('partnerReg');
        // Initial state
        setPartnerType('auto');
    });
    if (partnerBackBtn) partnerBackBtn.addEventListener('click', () => switchScreen('login'));


    const initMap = () => {
        if (map) map.remove();
        map = L.map('map-container').setView([12.9716, 77.5946], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
        L.marker([12.9716, 77.5946]).addTo(map).bindPopup('Your Location').openPopup();
    };

    // Password Visibility Toggle
    document.querySelectorAll('.toggle-password').forEach(eye => {
        eye.addEventListener('click', () => {
            const input = eye.parentElement.querySelector('input');
            const isPassword = input.type === 'password';
            input.type = isPassword ? 'text' : 'password';
            eye.classList.toggle('fa-eye');
            eye.classList.toggle('fa-eye-slash');
        });
    });

    // --- Partner Portal Logic [NEW] ---
    const setPartnerType = (type) => {
        currentPartnerType = type;
        document.querySelectorAll('.partner-type-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById(`partner-type-${type}`).classList.add('active');
        
        document.getElementById('partner-auto-fields').style.display = type === 'auto' ? 'block' : 'none';
        document.getElementById('partner-bus-fields').style.display = type === 'bus' ? 'block' : 'none';
        
        document.getElementById('partner-label-name').textContent = type === 'auto' ? 'Driver Name' : 'Company/Bus Name';
        document.getElementById('partner-submit-btn').textContent = type === 'auto' ? 'Register Auto' : 'Register Bus';
        
        if (type === 'bus') {
            const list = document.getElementById('bus-route-list');
            if (list.children.length === 0) addRouteStop(); // Initial stop
        }
    };

    document.getElementById('partner-type-auto').addEventListener('click', () => setPartnerType('auto'));
    document.getElementById('partner-type-bus').addEventListener('click', () => setPartnerType('bus'));

    const addRouteStop = (stop = '', time = '') => {
        const list = document.getElementById('bus-route-list');
        const item = document.createElement('div');
        item.className = 'route-stop-item';
        item.innerHTML = `
            <input type="text" placeholder="Stop Name" value="${stop}" required>
            <input type="text" class="stop-time" placeholder="Time" value="${time}" required>
            <button type="button" class="remove-stop-btn"><i class="fas fa-trash"></i></button>
        `;
        item.querySelector('.remove-stop-btn').onclick = () => item.remove();
        list.appendChild(item);
    };

    document.getElementById('add-route-stop-btn').onclick = () => addRouteStop();

    document.getElementById('partner-reg-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const vehicleNo = document.getElementById('partner-vehicle').value.trim().toUpperCase();
        const driverName = document.getElementById('partner-name').value.trim();
        const phone = document.getElementById('partner-phone').value.trim();
        const drivers = await getDrivers(); // From shared.js

        // Check for Duplicates / Editing mode
        let existingIndex = drivers.findIndex(d => d.vehicle.toUpperCase() === vehicleNo);
        
        const partnerData = {
            id: existingIndex >= 0 ? drivers[existingIndex].id : Date.now(),
            name: driverName,
            type: currentPartnerType,
            vehicle: vehicleNo,
            phone: phone
        };

        if (currentPartnerType === 'auto') {
            partnerData.area = document.getElementById('partner-area').value.trim();
            partnerData.state = 'Karnataka'; // Default
            partnerData.district = 'Bangalore Urban'; // Default
            partnerData.capacity = 3;
        } else {
            const routes = [];
            document.querySelectorAll('.route-stop-item').forEach(item => {
                const inputs = item.querySelectorAll('input');
                routes.push({ stop: inputs[0].value.trim(), time: inputs[1].value.trim() });
            });
            partnerData.routes = routes;
            partnerData.capacity = 50;
        }

        if (existingIndex >= 0) {
            drivers[existingIndex] = partnerData;
            showToast(`<i class="fas fa-check-circle"></i> ${vehicleNo} updated successfully!`);
        } else {
            drivers.push(partnerData);
            showToast(`<i class="fas fa-check-circle"></i> ${vehicleNo} registered as Partner!`);
        }

        await db.ref('drivers').set(drivers);
        setTimeout(() => switchScreen('login'), 1500);
    });

    // Login Form
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const userVal = document.getElementById('login-username').value;
        const passVal = document.getElementById('login-password').value;

        const users = await window.getUsers();
        const user = users.find(u => u.username === userVal && u.password === passVal);

        if (user) {
            currentUser = { ...user, role: 'user' };
            localStorage.setItem('grami_session', JSON.stringify(currentUser));
            switchScreen('home');
            detectLocation(); 
        } else {
            document.getElementById('login-error').style.display = 'block';
        }
    });

    // Register Form
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newUser = {
            name: document.getElementById('reg-name').value,
            username: document.getElementById('reg-username').value,
            phone: document.getElementById('reg-phone').value,
            password: document.getElementById('reg-password').value
        };
        
        const users = await getUsers();
        if (users.find(u => u.username === newUser.username)) {
            showToast('Username already exists!');
            return;
        }

        await saveUser(newUser);
        showToast('Registration successful! Please login.');
        switchScreen('login');
    });

    // Login Tabs Logic Removed per user request

    // --- Dashboard Search Fix ---
    // --- Dashboard Search ---
    const searchInput = document.getElementById('dashboard-search-v9');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase().trim();
            const serviceCards = document.querySelectorAll('.service-card');
            serviceCards.forEach(card => {
                const text = card.querySelector('span').textContent.toLowerCase();
                card.style.display = text.includes(term) ? 'flex' : 'none';
            });
        });
    }

    // --- User UI Logic (Toggling Layouts) ---
    const toggleBookingLayout = async (type) => {
        const isBus = type === 'bus';
        document.getElementById('map-container').style.display = isBus ? 'none' : 'block';
        document.getElementById('auto-filters-v2').style.display = isBus ? 'none' : 'block';
        document.getElementById('search-results-list').style.display = isBus ? 'none' : 'block';
        
        document.getElementById('bus-filters-v2').style.display = isBus ? 'block' : 'none';
        document.getElementById('bus-results-tbody').style.display = isBus ? 'grid' : 'none';
        document.getElementById('real-time-clock-v2').style.display = isBus ? 'block' : 'none';
        document.getElementById('booking-title-v2').textContent = isBus ? 'Check Your Bus Time' : 'Book Auto';
        
        if (!isBus) await renderSearch(); 
    };

    document.getElementById('nav-book-auto-v2').addEventListener('click', () => {
        currentSearchType = 'auto';
        switchScreen('booking');
        toggleBookingLayout('auto');
    });

    document.getElementById('nav-find-bus-v2').addEventListener('click', () => {
        currentSearchType = 'bus';
        switchScreen('booking');
        toggleBookingLayout('bus');
        document.getElementById('bus-results-tbody').innerHTML = ''; 
        document.getElementById('upcoming-alert-container-v2').innerHTML = '';
        currentFilteredBuses = []; 
    });

    // Auto Search Action
    document.getElementById('search-action-v2').addEventListener('click', async () => {
        await renderSearch();
    });

    async function renderSearch() {
        if (currentSearchType !== 'auto') return; 
        
        const state = document.getElementById('state-select-v2')?.value || '';
        const district = document.getElementById('district-select-v2')?.value || '';
        const area = document.getElementById('area-select-v2')?.value || '';
        
        const list = document.getElementById('search-results-list');
        const rawDrivers = await getDrivers();
        const drivers = rawDrivers.filter(d => {
            const matchType = d.type === 'auto';
            const matchState = !state || d.state === state;
            const matchDistrict = !district || d.district === district;
            const matchArea = !area || (d.area && d.area.toLowerCase().includes(area.toLowerCase()));
            return matchType && matchState && matchDistrict && matchArea;
        });

        list.innerHTML = drivers.length ? drivers.map(d => `
            <div class="worker-card">
                <div class="worker-top">
                    <div class="worker-avatar"><i class="fas fa-taxi"></i></div>
                    <div class="worker-info">
                        <h3>${d.name}</h3>
                        <p>${d.vehicle}</p>
                    </div>
                </div>
                <div class="worker-actions-v2">
                    <button class="btn-action-v2 btn-call-v2" onclick="window.logBooking(${d.id}, 'Call')">
                        <i class="fas fa-phone-alt"></i> Call Now
                    </button>
                    <button class="btn-action-v2 btn-whatsapp-v2" onclick="window.logBooking(${d.id}, 'WhatsApp')">
                        <i class="fab fa-whatsapp"></i> WhatsApp
                    </button>
                </div>
            </div>
        `).join('') : `<p style="text-align:center; padding: 20px; color: var(--gray-400);">No autos found in this area.</p>`;
    }

    // Bus Search Action
    document.getElementById('bus-search-action-v2').addEventListener('click', async () => {
        const fromCity = document.getElementById('bus-from-v2').value.trim().toLowerCase();
        const toCity = document.getElementById('bus-to-v2').value.trim().toLowerCase();
        const busNumSearch = document.getElementById('bus-number-search-v2').value.trim().toLowerCase();
        
        if (!fromCity && !toCity && !busNumSearch) {
            showToast("Please enter city or bus number");
            return;
        }

        const tbody = document.getElementById('bus-results-tbody');
        const rawDrivers = await getDrivers();
        const buses = rawDrivers.filter(d => {
            if (d.type !== 'bus') return false;
            
            // Search by Bus Number if provided
            if (busNumSearch && d.vehicle.toLowerCase().includes(busNumSearch)) return true;
            
            // Search by City Routes if provided
            if (d.routes && d.routes.length > 0) {
                const routesLower = d.routes.map(r => r.stop.toLowerCase());
                if (fromCity && toCity) {
                    const fromIdx = routesLower.findIndex(r => r.includes(fromCity));
                    const toIdx = routesLower.findIndex(r => r.includes(toCity));
                    return fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx;
                } else if (fromCity) {
                    return routesLower.some(r => r.includes(fromCity));
                } else if (toCity) {
                    return routesLower.some(r => r.includes(toCity));
                }
            }
            return false;
        });

        currentFilteredBuses = buses;
        checkUpcomingBuses(); // Immediate check after search

        if (buses.length === 0) {
            tbody.innerHTML = `<div style="padding: 20px; text-align: center; color: var(--gray-400);">No buses found for this route.</div>`;
            return;
        }

        tbody.innerHTML = buses.map(d => `
            <div class="worker-card bus-card">
                <div class="worker-avatar" style="background: #e0e7ff; color: #5b4cf5;"><i class="fas fa-bus"></i></div>
                <div class="worker-details">
                    <h4 style="font-size: 16px;">${d.name}</h4>
                    <p style="font-size: 12px; color: var(--gray-400); margin-bottom: 5px;">🚌 Vehicle: <code style="font-weight: 700; color: var(--dark);">${d.vehicle}</code></p>
                    
                    <button class="bus-route-btn" onclick="document.getElementById('bus-acc-${d.id}').classList.toggle('expanded')">
                        <i class="fas fa-clock" style="margin-right: 5px;"></i> View Timings & Stops
                    </button>

                    <div class="bus-subroutes" id="bus-acc-${d.id}">
                        ${d.routes ? d.routes.map(r => `
                            <div class="bus-stop-row">
                                <span>${r.stop}</span>
                                <span class="time">${r.time}</span>
                            </div>
                        `).join('') : '<p style="padding: 10px; font-size: 11px; color: var(--gray-400);">No timings available.</p>'}
                    </div>
                </div>
                <div class="worker-actions-v2">
                    ${d.phone ? `
                        <button class="btn-action-v2 btn-call-v2" onclick="window.logBooking(${d.id}, 'Bus Enquiry')">
                            <i class="fas fa-phone-alt"></i> Contact Driver
                        </button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    });

    const renderDashboardPopular = () => {
        const list = document.getElementById('dashboard-popular-list');
        if (!list) return;
        
        // Safety check to prevent crash on inter-city buses without area
        const drivers = getDrivers().filter(d => (d.area || "").toLowerCase().includes(currentArea.toLowerCase())).slice(0, 3);
        list.innerHTML = drivers.length ? drivers.map(d => `
            <div class="worker-card">
                <div class="worker-top">
                    <div class="worker-avatar"><i class="fas fa-${d.type === 'auto' ? 'taxi' : 'bus'}"></i></div>
                    <div class="worker-info">
                        <h3>${d.name}</h3>
                        <p>${d.type.toUpperCase()} • ${d.vehicle}</p>
                    </div>
                </div>
                <div class="worker-actions-v2">
                    <button class="btn-action-v2 btn-call-v2" onclick="window.logBooking(${d.id}, 'Call')">
                        <i class="fas fa-phone-alt"></i> Call
                    </button>
                    ${d.type === 'auto' ? `
                        <button class="btn-action-v2 btn-chat-v2" onclick="window.logBooking(${d.id}, 'Chat')">
                            <i class="fas fa-comment-dots"></i> Chat
                        </button>
                    ` : ''}
                </div>
            </div>
        `).join('') : '<p style="text-align:center; padding: 20px; color: #999; font-size: 13px;">No drivers live in your area yet.</p>';
    }

    window.logBooking = (driverId, action) => {
        const driver = getDrivers().find(d => d.id === driverId);
        const history = getHistory();
        history.unshift({ id: Date.now(), driverName: driver.name, vehicle: driver.vehicle, type: driver.type, action: action, date: new Date().toLocaleString() });
        saveHistory(history);
    };

    window.reSearch = (state, district, area) => {
        currentSearchType = 'auto'; // Default to auto
        document.getElementById('booking-title-v2').textContent = 'Book Auto';
        switchScreen('booking');
        
        document.getElementById('district-select-v2').value = district;
        document.getElementById('area-select-v2').value = area;
        
        renderSearch();
    };

    function renderHistory() {
        if (currentUser?.role === 'admin') {
            showToast('Admins do not have ride history.');
            switchScreen('home');
            return;
        }
        
        const list = document.getElementById('user-history-list');
        const history = getHistory();
        const searchHistory = getSearchHistory();
        
        let html = '<h3 style="margin-bottom: 15px; font-size: 16px; color: var(--dark);"><i class="fas fa-search" style="margin-right: 8px; color: var(--primary);"></i> Recent Searches</h3>';
        html += searchHistory.length ? searchHistory.map(s => `
            <div class="worker-card" style="padding: 12px; margin-bottom: 8px; cursor: pointer; border: 1px dashed var(--primary); background: var(--light-bg);" onclick="window.reSearch('${s.state}', '${s.district}', '${s.area}')">
                <div style="flex: 1;">
                    <div style="font-weight: 700; font-size: 14px;">📍 ${s.area}</div>
                    <div style="font-size: 10px; color: var(--gray-600);">${s.district}, ${s.state} • ${s.date}</div>
                </div>
                <i class="fas fa-chevron-right" style="color: var(--primary); font-size: 12px;"></i>
            </div>
        `).join('') : '<p style="font-size: 13px; color: var(--gray-400); margin-bottom: 20px; text-align:center;">No recent searches.</p>';
        
        html += '<h3 style="margin: 25px 0 15px; font-size: 16px; color: var(--dark);"><i class="fas fa-history" style="margin-right: 8px; color: var(--primary);"></i> Ride History</h3>';
        html += history.length ? history.map(h => `
            <div class="worker-card" style="border-left: 4px solid var(--primary); padding-left: 15px;">
                <div class="worker-avatar" style="background: #f8fafc; border: 1px solid var(--gray-200);">
                    <i class="fas fa-${h.type === 'auto' ? 'taxi' : 'bus'}" style="color: var(--dark);"></i>
                </div>
                <div class="worker-details" style="flex: 1;">
                    <h4 style="font-size: 14px; margin-bottom: 2px;">${h.driverName}</h4>
                    <p style="font-size: 11px; color: var(--gray-400);">${h.type.toUpperCase()} • ${h.vehicle}</p>
                    <p style="font-size: 10px; color: var(--primary); font-weight: 700; margin-top: 5px;">${h.action} on ${h.date}</p>
                </div>
                <div style="font-size: 18px; color: var(--primary);">
                    <i class="fas fa-${h.action === 'Call' ? 'phone-alt' : 'comment-dots'}"></i>
                </div>
            </div>
        `).join('') : '<p style="font-size: 13px; color: var(--gray-400); text-align:center;">No ride history recorded yet.</p>';
        
        list.innerHTML = html;
    }

    // --- Map & Location ---
    const detectLocation = () => {
        const btn = document.getElementById('loc-bar-v4');
        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition((position) => {
                const { latitude, longitude } = position.coords;
                let detectedArea = 'Nagarbhavi';
                if (latitude > 12.97) detectedArea = 'Indiranagar';
                else if (latitude < 12.96) detectedArea = 'Vijayanagar';
                currentArea = detectedArea;
                const locText = document.getElementById('loc-text-v4');
                if (locText) locText.textContent = detectedArea + ', Bengaluru';
                renderDashboardPopular();
            });
        }
    };
    
    const locBtn = document.getElementById('loc-bar-v4');
    if (locBtn) locBtn.addEventListener('click', detectLocation);

    // Shared showToast from shared.js used globally

    document.querySelectorAll('.nav-back, .header-back-v5').forEach(btn => btn.addEventListener('click', () => switchScreen('home')));
    
    // Dropdown Toggle for User Profile V9
    const profileIcon = document.getElementById('user-profile-icon');
    const userDropdown = document.getElementById('user-dropdown-menu');
    const logoutBtn = document.getElementById('btn-logout-dropdown');

    if (profileIcon && userDropdown) {
        profileIcon.addEventListener('click', (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle('active');
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            logout();
            userDropdown.classList.remove('active');
        });
    }

    window.addEventListener('click', () => {
        if (userDropdown && userDropdown.classList.contains('active')) {
            userDropdown.classList.remove('active');
        }
    });

    ['home-nav-v3', 'history-nav-v3', 'home-nav', 'history-nav'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('click', () => {
                const screenId = id.includes('home') ? 'home' : 'history';
                switchScreen(screenId);
                // Update active state
                document.querySelectorAll('.nav-pill, .nav-btn').forEach(btn => btn.classList.remove('active'));
                el.classList.add('active');
            });
        }
    });

    // --- Splash Screen & Audio Logic ---
    const splashScreen = document.getElementById('splash-screen');
    const startupSound = document.getElementById('startup-sound');
    
    let splashTimeout;

    const finalizeSplash = () => {
        if (splashTimeout) clearTimeout(splashTimeout);
        // Play sound securely on user interaction
        if (startupSound && startupSound.paused) {
            startupSound.play().catch(e => console.log("Audio prevented:", e));
        }
        
        if (currentUser) {
            switchScreen('home');
        } else {
            switchScreen('login');
        }
    };

    if (splashScreen) {
        // Automatically switch after 4 seconds
        splashTimeout = setTimeout(() => {
            if (startupSound) {
                startupSound.play().catch(e => console.log("Auto-play prevented without interaction"));
            }
            if (currentUser) {
                switchScreen('home');
            } else {
                switchScreen('login');
            }
        }, 4000);

        // Allow clicking anywhere on splash to skip and play sound
        splashScreen.addEventListener('click', finalizeSplash);
    }
});
