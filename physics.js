class PhysicsEngine {
    constructor() {
        this.gravity = 9.81;
        this.timeStep = 1 / 60;
        this.maxAngularVelocity = 5;
        this.minAngularVelocity = 0.001;
    }

    calculateTorque(force, distance, angle) {
        return force * distance * Math.sin(angle * Math.PI / 180);
    }

    calculateAngularAcceleration(torque, momentOfInertia) {
        return torque / momentOfInertia;
    }

    calculateMomentOfInertia(mass, width) {
        return (1 / 3) * mass * width * width;
    }

    applyFriction(velocity, frictionCoefficient) {
        const frictionForce = -velocity * frictionCoefficient;
        return frictionForce;
    }

    applyAirResistance(velocity, area, dragCoefficient, airDensity = 1.225) {
        const force = -0.5 * dragCoefficient * airDensity * area * velocity * Math.abs(velocity);
        return force;
    }

    applySpringForce(displacement, springConstant) {
        return -springConstant * displacement;
    }

    calculateWindForce(pressure, area, angle) {
        return pressure * area * Math.cos(angle * Math.PI / 180);
    }

    checkCollision(angle, minAngle, maxAngle) {
        if (angle <= minAngle) {
            return { collided: true, newAngle: minAngle, dampening: 0.5 };
        }
        if (angle >= maxAngle) {
            return { collided: true, newAngle: maxAngle, dampening: 0.5 };
        }
        return { collided: false };
    }

    updateDoorPhysics(door, forces, deltaTime) {
        const totalTorque = forces.reduce((sum, force) => {
            return sum + this.calculateTorque(force.magnitude, force.distance, force.angle);
        }, 0);

        const momentOfInertia = this.calculateMomentOfInertia(door.mass, door.width);
        const angularAcceleration = this.calculateAngularAcceleration(totalTorque, momentOfInertia);

        door.angularVelocity += angularAcceleration * deltaTime;

        const frictionTorque = this.applyFriction(door.angularVelocity, door.frictionCoefficient);
        door.angularVelocity += (frictionTorque / momentOfInertia) * deltaTime;

        if (door.airResistance > 0) {
            const airResistanceTorque = this.applyAirResistance(
                door.angularVelocity,
                door.area,
                door.airResistance
            );
            door.angularVelocity += (airResistanceTorque / momentOfInertia) * deltaTime;
        }

        if (door.springConstant > 0) {
            const springTorque = this.applySpringForce(door.angle - door.restAngle, door.springConstant);
            door.angularVelocity += (springTorque / momentOfInertia) * deltaTime;
        }

        if (Math.abs(door.angularVelocity) > this.maxAngularVelocity) {
            door.angularVelocity = Math.sign(door.angularVelocity) * this.maxAngularVelocity;
        }

        if (Math.abs(door.angularVelocity) < this.minAngularVelocity) {
            door.angularVelocity = 0;
        }

        door.angle += door.angularVelocity * (180 / Math.PI) * deltaTime;

        const collision = this.checkCollision(door.angle, door.minAngle, door.maxAngle);
        if (collision.collided) {
            door.angle = collision.newAngle;
            door.angularVelocity *= -collision.dampening;
        }

        return door;
    }

    calculateDoorPosition(door, baseX, baseY) {
        const angleRad = door.angle * Math.PI / 180;

        switch (door.type) {
            case 'single-swing':
                return {
                    x: baseX + door.width * Math.cos(angleRad),
                    y: baseY + door.width * Math.sin(angleRad),
                    rotation: door.angle
                };

            case 'double-swing':
                return {
                    x: baseX,
                    y: baseY,
                    rotation: door.angle
                };

            case 'sliding':
                const slideDistance = (door.angle / door.maxAngle) * door.width;
                return {
                    x: baseX + slideDistance,
                    y: baseY,
                    rotation: 0
                };

            case 'pocket':
                const pocketDistance = (door.angle / door.maxAngle) * door.width;
                return {
                    x: baseX + pocketDistance,
                    y: baseY,
                    rotation: 0,
                    opacity: 1 - (door.angle / door.maxAngle) * 0.8
                };

            case 'revolving':
                return {
                    x: baseX,
                    y: baseY,
                    rotation: door.angle,
                    panels: 4
                };

            case 'french':
                return {
                    leftRotation: -door.angle,
                    rightRotation: door.angle,
                    x: baseX,
                    y: baseY
                };

            default:
                return { x: baseX, y: baseY, rotation: door.angle };
        }
    }

    calculateHandleForce(mouseX, mouseY, doorX, doorY, doorAngle, handleDistance) {
        const dx = mouseX - doorX;
        const dy = mouseY - doorY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance === 0) return { magnitude: 0, angle: 0, distance: handleDistance };

        const forceAngle = Math.atan2(dy, dx) * 180 / Math.PI;
        const relativeFangle = forceAngle - doorAngle;

        const forceMagnitude = Math.min(distance / 10, 50);

        return {
            magnitude: forceMagnitude,
            angle: relativeFangle,
            distance: handleDistance
        };
    }

    calculateImpactForce(velocity, mass) {
        return 0.5 * mass * velocity * velocity;
    }

    predictTrajectory(door, forces, steps = 60) {
        const trajectory = [];
        let tempDoor = { ...door };

        for (let i = 0; i < steps; i++) {
            tempDoor = this.updateDoorPhysics(tempDoor, forces, this.timeStep);
            trajectory.push({
                angle: tempDoor.angle,
                velocity: tempDoor.angularVelocity,
                time: i * this.timeStep
            });
        }

        return trajectory;
    }

    calculateEnergy(door) {
        const kineticEnergy = 0.5 * this.calculateMomentOfInertia(door.mass, door.width) *
                             door.angularVelocity * door.angularVelocity;

        const potentialEnergy = door.springConstant > 0 ?
            0.5 * door.springConstant * Math.pow(door.angle - door.restAngle, 2) : 0;

        return {
            kinetic: kineticEnergy,
            potential: potentialEnergy,
            total: kineticEnergy + potentialEnergy
        };
    }
}