class DoorSimulator {
    constructor() {
        this.canvas = document.getElementById('doorCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.setupCanvas();

        this.physics = new PhysicsEngine();
        this.soundManager = new SoundManager();
        this.door = null;
        this.viewMode = 'top';
        this.showForces = true;
        this.showGrid = false;
        this.educationMode = false;

        this.mouse = {
            x: 0,
            y: 0,
            isDown: false,
            startX: 0,
            startY: 0,
            dragStartAngle: 0
        };

        this.forces = [];
        this.windPressure = 0;
        this.lastSoundTime = 0;
        this.animationId = null;
        this.lastTime = performance.now();
        this.frameCount = 0;

        this.doorBaseX = this.canvas.width / 2;
        this.doorBaseY = this.canvas.height / 2;

        this.viewRotationX = 0;
        this.viewRotationY = 0;
        this.viewScale = 1;

        this.init();
    }

    init() {
        this.door = new Door('single-swing', 'wood');
        this.setupEventListeners();
        this.soundManager.init();
        this.animate();
    }

    setupCanvas() {
        const dpr = window.devicePixelRatio || 1;
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();

        // Set canvas size to fit container
        const width = Math.min(rect.width - 40, 800);
        const height = Math.min(width * 0.75, 600);

        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        this.ctx.scale(dpr, dpr);

        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';

        // Update door base position
        this.doorBaseX = width / 2;
        this.doorBaseY = height / 2;
    }

    setupEventListeners() {
        this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
        this.canvas.addEventListener('touchstart', this.handleTouchStart.bind(this));
        this.canvas.addEventListener('touchmove', this.handleTouchMove.bind(this));
        this.canvas.addEventListener('touchend', this.handleTouchEnd.bind(this));

        document.getElementById('doorType').addEventListener('change', (e) => {
            this.door = new Door(e.target.value, this.door.material);
            this.applyCurrentSettings();
        });

        document.querySelectorAll('.material-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.material-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.door = new Door(this.door.type, e.target.dataset.material);
                this.applyCurrentSettings();
            });
        });

        document.getElementById('doorWeight').addEventListener('input', (e) => {
            this.door.mass = parseFloat(e.target.value);
            document.getElementById('weightValue').textContent = `${e.target.value} kg`;
        });

        document.getElementById('hingeFriction').addEventListener('input', (e) => {
            this.door.frictionCoefficient = parseFloat(e.target.value) / 100;
            document.getElementById('frictionValue').textContent = `${e.target.value}%`;
        });

        document.getElementById('springTension').addEventListener('input', (e) => {
            this.door.springConstant = parseFloat(e.target.value) / 10;
            document.getElementById('tensionValue').textContent = `${e.target.value}%`;
        });

        document.getElementById('windPressure').addEventListener('input', (e) => {
            this.windPressure = parseFloat(e.target.value);
            document.getElementById('windValue').textContent = `${e.target.value} Pa`;
        });

        document.getElementById('airResistance').addEventListener('input', (e) => {
            this.door.airResistance = parseFloat(e.target.value) / 100;
            document.getElementById('airValue').textContent = `${e.target.value}%`;
        });

        document.getElementById('lockToggle').addEventListener('click', (e) => {
            if (this.door.locked) {
                this.door.unlock();
                e.target.innerHTML = '<span class="icon">🔓</span> Unlocked';
                this.soundManager.playDoorSound(this.door, 'click');
            } else {
                this.door.lock();
                e.target.innerHTML = '<span class="icon">🔒</span> Locked';
                this.soundManager.playDoorSound(this.door, 'latch');
            }
        });

        document.getElementById('autoToggle').addEventListener('click', (e) => {
            this.door.automatic = !this.door.automatic;
            e.target.innerHTML = this.door.automatic ?
                '<span class="icon">🤖</span> Automatic' :
                '<span class="icon">🤚</span> Manual';
            this.soundManager.playDoorSound(this.door, 'click');
        });

        document.getElementById('resetBtn').addEventListener('click', () => {
            this.door.reset();
            this.forces = [];
            this.soundManager.playDoorSound(this.door, 'click');
        });

        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.viewMode = e.target.dataset.view;

                // Set view parameters based on mode
                switch(this.viewMode) {
                    case 'top':
                        this.viewRotationX = 0;
                        this.viewRotationY = 0;
                        this.viewScale = 1;
                        break;
                    case '3d':
                        this.viewRotationX = -30;
                        this.viewRotationY = 30;
                        this.viewScale = 0.8;
                        break;
                    case 'side':
                        this.viewRotationX = 0;
                        this.viewRotationY = 90;
                        this.viewScale = 1.2;
                        break;
                }
            });
        });

        document.getElementById('scenario').addEventListener('change', (e) => {
            const scenario = e.target.value;
            this.door = DoorFactory.createPreset(scenario);
            this.updateControlsFromDoor();

            // Apply scenario-specific settings
            switch(scenario) {
                case 'windy':
                    this.windPressure = 30;
                    document.getElementById('windPressure').value = 30;
                    document.getElementById('windValue').textContent = '30 Pa';
                    break;
                case 'sticky':
                    this.soundManager.playDoorSound(this.door, 'creak', 0.8);
                    break;
                case 'broken':
                    this.door.angle = 15;
                    break;
                case 'emergency':
                    this.door.maxAngle = 180;
                    break;
                default:
                    this.windPressure = 0;
                    document.getElementById('windPressure').value = 0;
                    document.getElementById('windValue').textContent = '0 Pa';
            }
        });

        document.getElementById('showForces').addEventListener('change', (e) => {
            this.showForces = e.target.checked;
        });

        document.getElementById('showGrid').addEventListener('change', (e) => {
            this.showGrid = e.target.checked;
        });

        document.getElementById('enableSound').addEventListener('change', (e) => {
            this.soundManager.setEnabled(e.target.checked);
        });

        document.getElementById('volumeControl').addEventListener('input', (e) => {
            const volume = parseFloat(e.target.value) / 100;
            this.soundManager.setMasterVolume(volume);
            document.getElementById('volumeValue').textContent = `${e.target.value}%`;
        });

        document.getElementById('educationMode').addEventListener('change', (e) => {
            this.educationMode = e.target.checked;
            document.getElementById('infoPanel').style.display = e.target.checked ? 'block' : 'none';
        });
    }

    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
        this.mouse.isDown = true;
        this.mouse.startX = this.mouse.x;
        this.mouse.startY = this.mouse.y;
        this.mouse.dragStartAngle = this.door.angle;

        if (this.door.type === 'revolving' || this.door.automatic) {
            this.soundManager.playDoorSound(this.door, 'footstep');
        }

        // Play click sound when grabbing door
        if (!this.door.locked) {
            this.soundManager.playDoorSound(this.door, 'click');
        }
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;

        if (this.mouse.isDown && !this.door.locked) {
            // Calculate drag force based on mouse movement
            const dx = this.mouse.x - this.doorBaseX;
            const dy = this.mouse.y - this.doorBaseY;

            // Calculate angle from door hinge to mouse
            const mouseAngle = Math.atan2(dy, dx) * 180 / Math.PI;
            const deltaAngle = mouseAngle - this.mouse.dragStartAngle;

            // Apply force proportional to angle difference
            const forceMagnitude = Math.min(Math.abs(deltaAngle) * 2, 100);
            const forceDirection = deltaAngle > 0 ? 90 : -90;

            this.forces = [{
                magnitude: forceMagnitude,
                angle: forceDirection,
                distance: this.door.handleDistance
            }];

            // Play creak sound based on movement speed
            const movementSpeed = Math.abs(this.door.angularVelocity);
            if (movementSpeed > 0.5 && performance.now() - this.lastSoundTime > 300) {
                this.soundManager.playDoorSound(this.door, 'creak', Math.min(movementSpeed / 3, 1));
                this.lastSoundTime = performance.now();
            }

            // Whoosh sound for fast movements
            if (movementSpeed > 3) {
                this.soundManager.playDoorSound(this.door, 'whoosh', movementSpeed / 5);
            }
        }
    }

    handleMouseUp(e) {
        this.mouse.isDown = false;

        // Check for slam conditions
        const velocity = Math.abs(this.door.angularVelocity);
        if (velocity > 2) {
            // Predict where door will end up
            const predictedAngle = this.door.angle + this.door.angularVelocity * 10;

            setTimeout(() => {
                if ((Math.abs(this.door.angle) >= this.door.maxAngle - 5) ||
                    (Math.abs(this.door.angle) <= 5 && this.door.angle !== 0)) {
                    this.soundManager.playDoorSound(this.door, 'slam', Math.min(velocity / 3, 1));
                }
            }, 200);
        } else if (velocity < 0.5 && Math.abs(this.door.angle) < 5) {
            // Latch sound when door closes gently
            this.soundManager.playDoorSound(this.door, 'latch');
        }

        this.forces = [];
    }

    handleTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        this.handleMouseDown({
            clientX: touch.clientX,
            clientY: touch.clientY
        });
    }

    handleTouchMove(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.handleMouseMove({
            clientX: touch.clientX,
            clientY: touch.clientY
        });
    }

    handleTouchEnd(e) {
        e.preventDefault();
        this.handleMouseUp({});
    }

    applyCurrentSettings() {
        const weight = document.getElementById('doorWeight').value;
        const friction = document.getElementById('hingeFriction').value;
        const tension = document.getElementById('springTension').value;
        const airResistance = document.getElementById('airResistance').value;

        this.door.mass = parseFloat(weight);
        this.door.frictionCoefficient = parseFloat(friction) / 100;
        this.door.springConstant = parseFloat(tension) / 10;
        this.door.airResistance = parseFloat(airResistance) / 100;
    }

    updateControlsFromDoor() {
        document.getElementById('doorWeight').value = this.door.mass;
        document.getElementById('weightValue').textContent = `${this.door.mass} kg`;

        document.getElementById('hingeFriction').value = this.door.frictionCoefficient * 100;
        document.getElementById('frictionValue').textContent = `${Math.round(this.door.frictionCoefficient * 100)}%`;

        document.getElementById('springTension').value = this.door.springConstant * 10;
        document.getElementById('tensionValue').textContent = `${Math.round(this.door.springConstant * 10)}%`;

        document.getElementById('airResistance').value = this.door.airResistance * 100;
        document.getElementById('airValue').textContent = `${Math.round(this.door.airResistance * 100)}%`;
    }

    update(deltaTime) {
        // Limit deltaTime to prevent physics explosion
        deltaTime = Math.min(deltaTime, 0.05);

        const allForces = [...this.forces];

        // Apply wind force if present
        if (this.windPressure !== 0) {
            const windForce = this.physics.calculateWindForce(
                this.windPressure,
                this.door.area / 10000,
                this.door.angle
            );
            allForces.push({
                magnitude: Math.abs(windForce),
                angle: windForce > 0 ? 90 : -90,
                distance: this.door.width / 2
            });

            // Wind sound effect
            if (Math.abs(windForce) > 10 && this.frameCount % 60 === 0) {
                this.soundManager.playDoorSound(this.door, 'whoosh', Math.abs(windForce) / 50);
            }
        }

        // Update door physics
        this.door.update(deltaTime, this.physics, allForces);

        // Update UI stats
        this.updateStats();

        if (this.educationMode) {
            this.updateEducationalInfo();
        }

        this.frameCount++;
    }

    updateStats() {
        document.getElementById('angleDisplay').textContent = `${Math.round(this.door.angle)}°`;
        document.getElementById('forceDisplay').textContent = `${Math.round(this.forces.reduce((sum, f) => sum + f.magnitude, 0))} N`;
        document.getElementById('speedDisplay').textContent = `${(Math.abs(this.door.angularVelocity) * 0.1).toFixed(1)} m/s`;
        document.getElementById('statusDisplay').textContent = this.door.getStatus();
    }

    updateEducationalInfo() {
        const energy = this.physics.calculateEnergy(this.door);
        const infoContent = document.getElementById('infoContent');

        infoContent.innerHTML = `
            <div class="info-item">
                <strong>Kinetic Energy:</strong> ${energy.kinetic.toFixed(2)} J
            </div>
            <div class="info-item">
                <strong>Potential Energy:</strong> ${energy.potential.toFixed(2)} J
            </div>
            <div class="info-item">
                <strong>Total Energy:</strong> ${energy.total.toFixed(2)} J
            </div>
            <div class="info-item">
                <strong>Moment of Inertia:</strong> ${this.physics.calculateMomentOfInertia(this.door.mass, this.door.width).toFixed(2)} kg⋅m²
            </div>
            <div class="info-item">
                <strong>Angular Velocity:</strong> ${this.door.angularVelocity.toFixed(3)} rad/s
            </div>
        `;
    }

    render() {
        // Clear canvas
        this.ctx.fillStyle = '#f0f0f0';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.save();

        // Apply view transformations
        if (this.viewMode === '3d') {
            this.apply3DView();
        } else if (this.viewMode === 'side') {
            this.applySideView();
        }

        if (this.showGrid) {
            this.drawGrid();
        }

        this.drawRoom();
        this.drawDoor();

        if (this.showForces && this.forces.length > 0) {
            this.drawForceVectors();
        }

        if (this.mouse.isDown) {
            this.drawInteraction();
        }

        this.ctx.restore();
    }

    apply3DView() {
        // Simple 3D transformation
        this.ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
        this.ctx.scale(this.viewScale, this.viewScale * 0.7);
        this.ctx.translate(-this.canvas.width / 2, -this.canvas.height / 2);
    }

    applySideView() {
        // Side view transformation
        this.ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
        this.ctx.scale(0.3, 1.2);
        this.ctx.translate(-this.canvas.width / 2, -this.canvas.height / 2);
    }

    drawGrid() {
        this.ctx.strokeStyle = '#e0e0e0';
        this.ctx.lineWidth = 0.5;

        for (let x = 0; x < this.canvas.width; x += 20) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.canvas.height);
            this.ctx.stroke();
        }

        for (let y = 0; y < this.canvas.height; y += 20) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.canvas.width, y);
            this.ctx.stroke();
        }
    }

    drawRoom() {
        const wallThickness = 10;
        const doorSpace = 120;

        // Floor pattern
        if (this.viewMode !== 'side') {
            const tileSize = 40;
            this.ctx.fillStyle = '#e8e8e8';
            for (let x = 0; x < this.canvas.width; x += tileSize) {
                for (let y = 0; y < this.canvas.height; y += tileSize) {
                    if ((x / tileSize + y / tileSize) % 2 === 0) {
                        this.ctx.fillRect(x, y, tileSize, tileSize);
                    }
                }
            }
        }

        // Draw walls with better colors
        this.ctx.fillStyle = '#4a4a4a';
        this.ctx.fillRect(0, 0, this.canvas.width, wallThickness);
        this.ctx.fillRect(0, this.canvas.height - wallThickness, this.canvas.width, wallThickness);
        this.ctx.fillRect(0, 0, wallThickness, this.canvas.height);
        this.ctx.fillRect(this.canvas.width - wallThickness, 0, wallThickness, this.canvas.height);

        // Door frame area
        const doorY = this.doorBaseY;
        this.ctx.fillStyle = '#5a5a5a';

        // Top frame
        this.ctx.fillRect(wallThickness, doorY - doorSpace/2 - wallThickness,
                         this.doorBaseX - 150, wallThickness);
        this.ctx.fillRect(this.doorBaseX + 150, doorY - doorSpace/2 - wallThickness,
                         this.canvas.width - this.doorBaseX - 150 - wallThickness, wallThickness);

        // Bottom frame
        this.ctx.fillRect(wallThickness, doorY + doorSpace/2,
                         this.doorBaseX - 150, wallThickness);
        this.ctx.fillRect(this.doorBaseX + 150, doorY + doorSpace/2,
                         this.canvas.width - this.doorBaseX - 150 - wallThickness, wallThickness);

        // Door frame highlight
        this.ctx.strokeStyle = '#888';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(this.doorBaseX - 150, doorY - doorSpace/2, 300, doorSpace);
    }

    drawDoor() {
        this.ctx.save();

        const position = this.physics.calculateDoorPosition(
            this.door,
            this.doorBaseX,
            this.doorBaseY
        );

        switch (this.door.type) {
            case 'single-swing':
                this.drawSingleSwingDoor(position);
                break;
            case 'double-swing':
                this.drawDoubleSwingDoor(position);
                break;
            case 'sliding':
                this.drawSlidingDoor(position);
                break;
            case 'pocket':
                this.drawPocketDoor(position);
                break;
            case 'revolving':
                this.drawRevolvingDoor(position);
                break;
            case 'french':
                this.drawFrenchDoors(position);
                break;
        }

        this.ctx.restore();
    }

    drawSingleSwingDoor(position) {
        this.ctx.translate(this.doorBaseX, this.doorBaseY);
        this.ctx.rotate(position.rotation * Math.PI / 180);

        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = this.door.opacity;
        this.ctx.fillRect(0, -5, this.door.width, 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(0, -5, this.door.width, 10);

        this.ctx.fillStyle = '#888';
        this.ctx.beginPath();
        this.ctx.arc(this.door.width * 0.8, 0, 4, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.fillStyle = '#666';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 6, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawDoubleSwingDoor(position) {
        this.ctx.translate(this.doorBaseX, this.doorBaseY);
        this.ctx.rotate(position.rotation * Math.PI / 180);

        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = this.door.opacity;
        this.ctx.fillRect(-this.door.width/2, -5, this.door.width, 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(-this.door.width/2, -5, this.door.width, 10);

        this.ctx.fillStyle = '#666';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 6, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawSlidingDoor(position) {
        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = this.door.opacity;
        this.ctx.fillRect(position.x, this.doorBaseY - 5, this.door.width, 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(position.x, this.doorBaseY - 5, this.door.width, 10);

        this.ctx.fillStyle = '#888';
        this.ctx.fillRect(position.x + this.door.width/2 - 10, this.doorBaseY - 3, 20, 6);

        this.ctx.strokeStyle = '#999';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(this.doorBaseX - 20, this.doorBaseY + 8);
        this.ctx.lineTo(this.doorBaseX + this.door.width + 20, this.doorBaseY + 8);
        this.ctx.stroke();
    }

    drawPocketDoor(position) {
        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = position.opacity * this.door.opacity;
        this.ctx.fillRect(position.x, this.doorBaseY - 5, this.door.width * (1 - this.door.angle / this.door.maxAngle), 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.globalAlpha = position.opacity;
        this.ctx.strokeRect(position.x, this.doorBaseY - 5, this.door.width * (1 - this.door.angle / this.door.maxAngle), 10);

        this.ctx.fillStyle = '#999';
        this.ctx.globalAlpha = 0.3;
        this.ctx.fillRect(this.doorBaseX + this.door.width, this.doorBaseY - 10, 30, 20);
    }

    drawRevolvingDoor(position) {
        this.ctx.translate(position.x, position.y);

        for (let i = 0; i < position.panels; i++) {
            this.ctx.save();
            this.ctx.rotate((position.rotation + (360 / position.panels) * i) * Math.PI / 180);

            this.ctx.fillStyle = this.door.color;
            this.ctx.globalAlpha = this.door.opacity;
            this.ctx.fillRect(0, -5, this.door.width / 2, 10);

            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(0, -5, this.door.width / 2, 10);

            this.ctx.restore();
        }

        this.ctx.strokeStyle = '#666';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, this.door.width / 2 + 10, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.fillStyle = '#888';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 8, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawFrenchDoors(position) {
        this.ctx.save();
        this.ctx.translate(this.doorBaseX - this.door.width/2, this.doorBaseY);
        this.ctx.rotate(position.leftRotation * Math.PI / 180);

        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = this.door.opacity;
        this.ctx.fillRect(0, -5, this.door.width/2, 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(0, -5, this.door.width/2, 10);

        this.ctx.fillStyle = '#888';
        this.ctx.beginPath();
        this.ctx.arc(this.door.width/2 * 0.8, 0, 3, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        this.ctx.save();
        this.ctx.translate(this.doorBaseX + this.door.width/2, this.doorBaseY);
        this.ctx.rotate(position.rightRotation * Math.PI / 180);

        this.ctx.fillStyle = this.door.color;
        this.ctx.globalAlpha = this.door.opacity;
        this.ctx.fillRect(-this.door.width/2, -5, this.door.width/2, 10);

        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(-this.door.width/2, -5, this.door.width/2, 10);

        this.ctx.fillStyle = '#888';
        this.ctx.beginPath();
        this.ctx.arc(-this.door.width/2 * 0.8, 0, 3, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();
    }

    drawForceVectors() {
        this.forces.forEach(force => {
            if (force.magnitude > 0) {
                const scale = 2;
                const startX = this.doorBaseX + Math.cos(this.door.angle * Math.PI / 180) * force.distance;
                const startY = this.doorBaseY + Math.sin(this.door.angle * Math.PI / 180) * force.distance;
                const endX = startX + Math.cos((this.door.angle + force.angle) * Math.PI / 180) * force.magnitude * scale;
                const endY = startY + Math.sin((this.door.angle + force.angle) * Math.PI / 180) * force.magnitude * scale;

                this.ctx.strokeStyle = '#ff0000';
                this.ctx.lineWidth = 3;
                this.ctx.beginPath();
                this.ctx.moveTo(startX, startY);
                this.ctx.lineTo(endX, endY);
                this.ctx.stroke();

                const headLength = 10;
                const angle = Math.atan2(endY - startY, endX - startX);
                this.ctx.beginPath();
                this.ctx.moveTo(endX, endY);
                this.ctx.lineTo(endX - headLength * Math.cos(angle - Math.PI / 6),
                               endY - headLength * Math.sin(angle - Math.PI / 6));
                this.ctx.moveTo(endX, endY);
                this.ctx.lineTo(endX - headLength * Math.cos(angle + Math.PI / 6),
                               endY - headLength * Math.sin(angle + Math.PI / 6));
                this.ctx.stroke();
            }
        });
    }

    drawInteraction() {
        this.ctx.strokeStyle = '#00ff00';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(this.mouse.startX, this.mouse.startY);
        this.ctx.lineTo(this.mouse.x, this.mouse.y);
        this.ctx.stroke();
        this.ctx.setLineDash([]);

        this.ctx.fillStyle = '#00ff00';
        this.ctx.beginPath();
        this.ctx.arc(this.mouse.x, this.mouse.y, 8, 0, Math.PI * 2);
        this.ctx.fill();
    }

    animate() {
        const currentTime = performance.now();
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;

        // Only update if not paused
        if (deltaTime < 0.1) {
            this.update(deltaTime);
        }

        this.render();

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const simulator = new DoorSimulator();
});