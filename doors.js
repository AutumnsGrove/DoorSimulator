class Door {
    constructor(type, material = 'wood') {
        this.type = type;
        this.material = material;
        this.angle = 0;
        this.angularVelocity = 0;
        this.locked = false;
        this.automatic = false;

        this.setMaterialProperties(material);
        this.setTypeProperties(type);

        this.restAngle = 0;
        this.handleDistance = this.width * 0.8;
        this.area = this.width * this.height;
    }

    setMaterialProperties(material) {
        const materials = {
            wood: {
                mass: 30,
                color: '#8B4513',
                texture: 'wood',
                soundType: 'wood',
                opacity: 1,
                reflectivity: 0.1
            },
            glass: {
                mass: 50,
                color: '#87CEEB',
                texture: 'glass',
                soundType: 'glass',
                opacity: 0.3,
                reflectivity: 0.8
            },
            metal: {
                mass: 70,
                color: '#708090',
                texture: 'metal',
                soundType: 'metal',
                opacity: 1,
                reflectivity: 0.6
            }
        };

        const props = materials[material] || materials.wood;
        Object.assign(this, props);
    }

    setTypeProperties(type) {
        const types = {
            'single-swing': {
                width: 80,
                height: 200,
                minAngle: 0,
                maxAngle: 120,
                frictionCoefficient: 0.2,
                airResistance: 0.1,
                springConstant: 0,
                hingeX: 0,
                hingeY: 0
            },
            'double-swing': {
                width: 80,
                height: 200,
                minAngle: -90,
                maxAngle: 90,
                frictionCoefficient: 0.15,
                airResistance: 0.1,
                springConstant: 2,
                hingeX: 40,
                hingeY: 0
            },
            'sliding': {
                width: 100,
                height: 200,
                minAngle: 0,
                maxAngle: 100,
                frictionCoefficient: 0.3,
                airResistance: 0.05,
                springConstant: 0,
                slideTrack: true
            },
            'pocket': {
                width: 80,
                height: 200,
                minAngle: 0,
                maxAngle: 100,
                frictionCoefficient: 0.25,
                airResistance: 0.02,
                springConstant: 0,
                disappears: true
            },
            'revolving': {
                width: 120,
                height: 200,
                minAngle: -Infinity,
                maxAngle: Infinity,
                frictionCoefficient: 0.1,
                airResistance: 0.15,
                springConstant: 0,
                panels: 4,
                continuous: true
            },
            'french': {
                width: 60,
                height: 200,
                minAngle: 0,
                maxAngle: 90,
                frictionCoefficient: 0.2,
                airResistance: 0.1,
                springConstant: 0,
                doubleDoor: true
            }
        };

        const props = types[type] || types['single-swing'];
        Object.assign(this, props);
    }

    reset() {
        this.angle = 0;
        this.angularVelocity = 0;
    }

    lock() {
        this.locked = true;
        this.angularVelocity = 0;
    }

    unlock() {
        this.locked = false;
    }

    isOpen() {
        return Math.abs(this.angle) > 5;
    }

    getOpenPercentage() {
        if (this.type === 'revolving') {
            return ((this.angle % 90) / 90) * 100;
        }
        return Math.abs(this.angle / this.maxAngle) * 100;
    }

    getStatus() {
        if (this.locked) return 'Locked';
        const openPercent = this.getOpenPercentage();
        if (openPercent < 5) return 'Closed';
        if (openPercent > 95) return 'Fully Open';
        if (openPercent > 50) return 'Open';
        return 'Ajar';
    }

    applyForce(force) {
        if (this.locked) return false;
        return true;
    }

    update(deltaTime, physics, forces = []) {
        if (this.locked) return;

        if (this.automatic && this.shouldOpen()) {
            forces.push(this.getAutomaticForce());
        }

        physics.updateDoorPhysics(this, forces, deltaTime);
    }

    shouldOpen() {
        return false;
    }

    getAutomaticForce() {
        const targetAngle = this.automatic ? this.maxAngle * 0.9 : 0;
        const angleError = targetAngle - this.angle;
        const force = angleError * 0.5;

        return {
            magnitude: force,
            angle: 90,
            distance: this.handleDistance
        };
    }

    getBoundingBox() {
        const angleRad = this.angle * Math.PI / 180;

        switch(this.type) {
            case 'single-swing':
                return {
                    x1: Math.min(0, this.width * Math.cos(angleRad)),
                    y1: Math.min(0, this.width * Math.sin(angleRad)),
                    x2: Math.max(0, this.width * Math.cos(angleRad)),
                    y2: Math.max(0, this.width * Math.sin(angleRad))
                };
            case 'sliding':
            case 'pocket':
                const slideX = (this.angle / this.maxAngle) * this.width;
                return {
                    x1: slideX,
                    y1: 0,
                    x2: slideX + this.width,
                    y2: 10
                };
            default:
                return {
                    x1: -this.width / 2,
                    y1: -this.height / 2,
                    x2: this.width / 2,
                    y2: this.height / 2
                };
        }
    }
}

class DoorFactory {
    static createDoor(type, material) {
        return new Door(type, material);
    }

    static createPreset(scenario) {
        const presets = {
            normal: {
                type: 'single-swing',
                material: 'wood',
                properties: {}
            },
            windy: {
                type: 'single-swing',
                material: 'wood',
                properties: {
                    windPressure: 30,
                    airResistance: 0.3
                }
            },
            heavy: {
                type: 'single-swing',
                material: 'metal',
                properties: {
                    mass: 100,
                    frictionCoefficient: 0.4
                }
            },
            broken: {
                type: 'single-swing',
                material: 'wood',
                properties: {
                    springConstant: 0,
                    frictionCoefficient: 0.05
                }
            },
            sticky: {
                type: 'single-swing',
                material: 'wood',
                properties: {
                    frictionCoefficient: 0.8,
                    airResistance: 0.2
                }
            },
            emergency: {
                type: 'single-swing',
                material: 'metal',
                properties: {
                    springConstant: 5,
                    mass: 80,
                    maxAngle: 180
                }
            }
        };

        const preset = presets[scenario] || presets.normal;
        const door = new Door(preset.type, preset.material);
        Object.assign(door, preset.properties);
        return door;
    }
}