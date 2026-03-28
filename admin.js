document.addEventListener('DOMContentLoaded', () => {
    // Auth Check
    const checkAuth = async () => {
        const session = JSON.parse(localStorage.getItem('grami_admin_session'));
        if (session && session.username === 'Pradeep') {
            document.getElementById('admin-login-view').style.display = 'none';
            document.getElementById('admin-dashboard-view').style.display = 'flex';
            await renderAdminTable();
        } else {
            document.getElementById('admin-login-view').style.display = 'flex';
            document.getElementById('admin-dashboard-view').style.display = 'none';
        }
    };
    document.getElementById('admin-login-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = document.getElementById('admin-username').value;
        const pass = document.getElementById('admin-password').value;
        if (user === 'Pradeep' && pass === 'Pradeep@1917') {
            localStorage.setItem('grami_admin_session', JSON.stringify({ username: 'Pradeep', role: 'admin' }));
            document.getElementById('admin-login-error').style.display = 'none';
            checkAuth();
        } else {
            document.getElementById('admin-login-error').style.display = 'block';
        }
    });

    const modal = document.getElementById('add-driver-modal');
    const openBtn = document.getElementById('open-add-driver');
    const closeBtn = document.getElementById('close-modal');

    // --- Modal Logic ---
    openBtn.onclick = () => {
        modal.style.display = 'flex';
        populateAdminLocations();
    };
    closeBtn.onclick = () => modal.style.display = 'none';
    window.onclick = (e) => { if (e.target == modal) modal.style.display = 'none'; };

    // --- UI Tab Switching ---
    const navItems = document.querySelectorAll('.nav-menu .nav-item');
    const adminTabs = document.querySelectorAll('.admin-tab');
    
    navItems.forEach(item => {
        item.addEventListener('click', async () => {
            if (item.id === 'admin-logout') return;
            
            navItems.forEach(n => n.classList.remove('active'));
            adminTabs.forEach(t => t.style.display = 'none');
            
            item.classList.add('active');
            
            const newTitle = item.getAttribute('data-title');
            if (newTitle) {
                document.getElementById('main-title').textContent = newTitle;
            }

            const targetId = item.getAttribute('data-target');
            if (targetId) {
                document.getElementById(targetId).style.display = 'block';
                
                if (targetId === 'tab-drivers' || targetId === 'tab-buses') await renderAdminTable();
                if (targetId === 'tab-users') await renderUsersTable();
                
                const addDriverBtn = document.getElementById('open-add-driver');
                if (targetId === 'tab-drivers' || targetId === 'tab-buses') {
                    addDriverBtn.style.display = 'block';
                    addDriverBtn.innerHTML = targetId === 'tab-drivers' ? '<i class="fas fa-plus"></i> Add New Auto' : '<i class="fas fa-plus"></i> Add New Bus';
                } else {
                    addDriverBtn.style.display = 'none';
                }
            }
        });
    });

    // --- Dynamic Form Controls ---
    document.getElementById('driver-type').addEventListener('change', (e) => {
        const isBus = e.target.value === 'bus';
        document.getElementById('location-container').style.display = isBus ? 'none' : 'block';
        document.getElementById('route-builder-container').style.display = isBus ? 'block' : 'none';
    });
    document.getElementById('add-stop-btn').addEventListener('click', () => {
        const row = document.createElement('div');
        row.className = 'route-stop-input form-group-row';
        row.style.marginBottom = '10px';
        row.innerHTML = `
            <input type="text" class="simple-input stop-name" placeholder="Stop Name (e.g. Kozhikode)" style="flex: 2;" required>
            <input type="time" class="simple-input stop-time" style="flex: 1;" required>
            <button type="button" class="btn-action btn-delete" onclick="this.parentElement.remove()" style="margin-left: 10px; flex-shrink: 0; align-self: center;">
                <i class="fas fa-times"></i>
            </button>
        `;
        document.getElementById('stop-list').appendChild(row);
    });


    // --- Location Logic ---
    const populateAdminLocations = () => {
        const stateSelect = document.getElementById('driver-state');
        const districtSelect = document.getElementById('driver-district');
        const states = Object.keys(window.LOCATION_DATA);
        
        stateSelect.innerHTML = states.map(s => `<option value="${s}">${s}</option>`).join('');
        stateSelect.onchange = () => updateAdminDistricts(stateSelect.value);
        
        updateAdminDistricts(states[0]);
    };

    const updateAdminDistricts = (state) => {
        const districtSelect = document.getElementById('driver-district');
        districtSelect.innerHTML = window.LOCATION_DATA[state].map(d => `<option value="${d}">${d}</option>`).join('');
    };

    // --- Driver Management ---
    const renderAdminTable = async () => {
        try {
            const autoTbody = document.getElementById('drivers-tbody');
            const busTbody = document.getElementById('buses-tbody');
            const rawDrivers = await (window.getDrivers ? window.getDrivers() : getDrivers());
            const drivers = Array.isArray(rawDrivers) ? rawDrivers.filter(d => d && typeof d === 'object') : [];
            
            // Update Stats
            document.getElementById('stat-autos').textContent = drivers.filter(d => d.type === 'auto').length;
            document.getElementById('stat-buses-mini').textContent = drivers.filter(d => d.type === 'bus').length;

            // Render Autos
            autoTbody.innerHTML = drivers.filter(d => d.type === 'auto').map(d => `
                <tr>
                    <td>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div class="avatar-sm" style="background: var(--light-bg); color: var(--dark);">${d.name[0]}</div>
                            <div style="font-weight: 700;">${d.name}</div>
                        </div>
                    </td>
                    <td>
                        <div style="font-size: 13px; font-weight: 500;">${d.district || 'Unassigned'}</div>
                        <div style="font-size: 11px; color: var(--gray-400);">${d.area || ''}</div>
                    </td>
                    <td><code style="font-weight: 600;">${d.vehicle}</code></td>
                    <td><div style="font-weight: 600; color: var(--primary);">${d.phone}</div></td>
                    <td>
                        <div style="display: flex; gap: 5px;">
                            <button class="btn-action" style="background: #e0f2fe; color: #0ea5e9;" onclick="openEditModal(${d.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-action btn-delete" onclick="removeDriver(${d.id})">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `).reverse().join('');

            // Render Buses
            busTbody.innerHTML = drivers.filter(d => d.type === 'bus').map(d => `
                <tr>
                    <td>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div class="avatar-sm" style="background: #e0e7ff; color: #5b4cf5;"><i class="fas fa-bus"></i></div>
                            <div style="font-weight: 700;">${d.name}</div>
                        </div>
                    </td>
                    <td>
                        <div style="font-size: 13px; font-weight: 500; color: #5b4cf5;">${d.routes ? d.routes.length : 0} Stops</div>
                        <div style="font-size: 11px; color: var(--gray-400);">${d.routes && d.routes.length > 0 ? d.routes[0].stop + '...' : 'No route'}</div>
                    </td>
                    <td><code style="font-weight: 600;">${d.vehicle}</code></td>
                    <td><div style="font-weight: 600; color: var(--primary);">${d.phone || 'No Contact'}</div></td>
                    <td>
                        <div style="display: flex; gap: 5px;">
                            <button class="btn-action" style="background: #e0f2fe; color: #0ea5e9;" onclick="openEditModal(${d.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-action btn-delete" onclick="removeDriver(${d.id})">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `).reverse().join('');

        } catch (error) {
            console.error("Error rendering table:", error);
        }
    };

    window.removeDriver = async (id) => {
        if(confirm("Are you sure you want to remove this driver?")) {
            const rawDrivers = await getDrivers();
            const drivers = rawDrivers.filter(d => d.id !== id);
            await db.ref('drivers').set(drivers);
            await renderAdminTable();
            showToast("Driver removed from database.");
        }
    };


    document.getElementById('add-driver-form-portal').onsubmit = async (e) => {
        e.preventDefault();
        const drivers = await getDrivers();
        const t = document.getElementById('driver-type').value;
        const vehicleNo = document.getElementById('driver-vehicle').value.trim().toUpperCase();
        
        // Uniqueness Check
        let existingIndex = drivers.findIndex(d => d.vehicle.toUpperCase() === vehicleNo);
        
        const newDriver = {
            id: existingIndex >= 0 ? drivers[existingIndex].id : Date.now(),
            name: document.getElementById('driver-name').value,
            type: t,
            vehicle: vehicleNo,
            phone: document.getElementById('driver-phone').value
        };

        if (t === 'auto') {
            newDriver.state = document.getElementById('driver-state').value;
            newDriver.district = document.getElementById('driver-district').value;
            newDriver.area = document.getElementById('driver-area-manual').value;
            newDriver.capacity = 3;
        } else if (t === 'bus') {
            const routes = [];
            document.querySelectorAll('.route-stop-input').forEach(row => {
                const stop = row.querySelector('.stop-name').value;
                const time = row.querySelector('.stop-time').value;
                if (!stop || !time) return;
                
                // Convert 24h to 12h for consistency
                let [hours, minutes] = time.split(':');
                let h = parseInt(hours, 10);
                const ampm = h >= 12 ? 'PM' : 'AM';
                h = h % 12 || 12;
                routes.push({ stop: stop, time: `${h}:${minutes} ${ampm}` });
            });
            newDriver.routes = routes;
            newDriver.capacity = 50;
        }
        
        if (existingIndex >= 0) {
            drivers[existingIndex] = newDriver;
            showToast(`${vehicleNo} updated successfully!`);
        } else {
            drivers.push(newDriver);
            showToast(`${newDriver.name} added successfully!`);
        }
        
        await db.ref('drivers').set(drivers);
        
        document.getElementById('add-driver-modal').style.display = 'none';
        document.getElementById('add-driver-form-portal').reset();
        await renderAdminTable();
    };


    document.getElementById('admin-logout').onclick = () => {
        localStorage.removeItem('grami_admin_session');
        checkAuth();
    };

    const renderUsersTable = async () => {
        try {
            const tbody = document.getElementById('users-tbody');
            if (!tbody) return;
            const rawUsers = await (window.getUsers ? window.getUsers() : getUsers());
            const users = Array.isArray(rawUsers) ? rawUsers.filter(u => u && typeof u === 'object') : [];
            
            if (users.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--gray-400); padding: 30px;">No users registered yet.</td></tr>`;
                return;
            }

            tbody.innerHTML = users.map((u, i) => {
                const initial = (u.username && u.username.length > 0) ? u.username[0].toUpperCase() : 'U';
                const name = u.username || 'Unknown User';
                const phone = u.phone || 'N/A';
                // Mock metrics for visual depth
                const fakeSearches = Math.floor(Math.random() * 20) + 1;
                
                return `
                <tr>
                    <td>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div class="avatar-sm" style="background: #e0f2fe; color: #0ea5e9;">${initial}</div>
                            <div style="font-weight: 700;">${name}</div>
                        </div>
                    </td>
                    <td><code style="font-weight: 600;">${phone}</code></td>
                    <td><div style="font-size: 13px; color: var(--gray-400);">Recent</div></td>
                    <td><div style="font-weight: 600;">${fakeSearches}</div></td>
                    <td><span class="badge" style="background: #dcfce7; color: #16a34a;">Active</span></td>
                </tr>
                `;
            }).reverse().join('');
        } catch (error) {
            console.error("Error rendering users table:", error);
        }
    };

    // Initialize Auth state after all functions are defined
    checkAuth();
});

