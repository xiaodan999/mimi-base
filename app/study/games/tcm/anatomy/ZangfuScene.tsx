import { Billboard, OrbitControls, useCursor } from "@react-three/drei";
import { Canvas, type ThreeEvent, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { DoubleSide, Quaternion, Vector3 } from "three";

import {
    ORGAN_BY_ID,
    type OrganId,
    ORGANS,
    type Vec3,
    type ZangfuOrgan,
} from "./data";
import { getCameraPose, type SceneView, ZANGFU_CAMERA_TARGET } from "./logic";

export type ZangfuSceneProps = {
    selectedOrganId: OrganId | null;
    view: SceneView;
    viewNonce: number;
    onSelectOrgan: (organId: OrganId) => void;
};

const SHELL_COLOR = "#cbd5e1";

const DPR: [number, number] = [1, 1.7];
const GL = {
    antialias: true,
    powerPreference: "high-performance" as const,
};

const ORGAN_RINGS: Record<OrganId, { center: Vec3; radius: number }> = {
    heart: { center: [0.075, 2.43, 0.085], radius: 0.165 },
    lung: { center: [0, 2.5, 0.015], radius: 0.3 },
    liver: { center: [-0.12, 2.16, 0.045], radius: 0.225 },
    spleen: { center: [0.215, 2.17, -0.015], radius: 0.115 },
    kidney: { center: [0, 2.04, -0.08], radius: 0.255 },
    stomach: { center: [0.02, 2.1, 0.06], radius: 0.155 },
    smallIntestine: { center: [0, 1.9, 0.045], radius: 0.16 },
    largeIntestine: { center: [0, 1.92, 0.015], radius: 0.23 },
    bladder: { center: [0, 1.74, 0.06], radius: 0.11 },
    gallbladder: { center: [-0.07, 2.15, 0.105], radius: 0.08 },
};

export default function ZangfuScene({
    selectedOrganId,
    view,
    viewNonce,
    onSelectOrgan,
}: ZangfuSceneProps) {
    const initialPose = getCameraPose(view, "zangfu");
    return (
        <Canvas
            dpr={DPR}
            camera={{
                position: initialPose.position,
                fov: 38,
                near: 0.1,
                far: 45,
            }}
            gl={GL}
            className="tcm-anat-canvas"
        >
            <color attach="background" args={["#0b1220"]} />
            <fog attach="fog" args={["#0b1220", 10, 24]} />
            <SceneContent
                selectedOrganId={selectedOrganId}
                view={view}
                viewNonce={viewNonce}
                onSelectOrgan={onSelectOrgan}
            />
        </Canvas>
    );
}

function SceneContent({
    selectedOrganId,
    view,
    viewNonce,
    onSelectOrgan,
}: ZangfuSceneProps) {
    const [hoveredId, setHoveredId] = useState<OrganId | null>(null);
    useCursor(Boolean(hoveredId));
    const selectedOrgan = selectedOrganId
        ? (ORGAN_BY_ID.get(selectedOrganId) ?? null)
        : null;

    return (
        <>
            <ambientLight intensity={0.74} />
            <hemisphereLight args={["#e0f2fe", "#0b1220", 0.75]} />
            <directionalLight
                position={[3.5, 6.5, 5]}
                intensity={1.45}
                color="#fff7ed"
            />
            <directionalLight
                position={[-4, 3.4, -3.2]}
                intensity={0.5}
                color="#38bdf8"
            />
            <pointLight
                position={[-2.8, 2.6, 2.4]}
                intensity={12}
                distance={10}
                color="#38bdf8"
            />
            <pointLight
                position={[2.6, 2.2, 2.8]}
                intensity={10}
                distance={9}
                color="#f472b6"
            />

            <CameraRig view={view} viewNonce={viewNonce} />

            <BodyShell />

            <ZangfuOrgans
                selectedOrganId={selectedOrganId}
                hoveredId={hoveredId}
                onHover={setHoveredId}
                onSelectOrgan={onSelectOrgan}
            />

            {selectedOrgan && <SelectedOrganMarker organ={selectedOrgan} />}

            <OrbitControls
                key={`${view}-${viewNonce}`}
                makeDefault
                enablePan
                minDistance={2.2}
                maxDistance={9.5}
                minPolarAngle={0.3}
                maxPolarAngle={1.74}
                target={ZANGFU_CAMERA_TARGET}
                rotateSpeed={0.75}
                zoomSpeed={0.8}
                panSpeed={0.7}
                enableDamping
                dampingFactor={0.08}
            />
        </>
    );
}

type OrbitLike = {
    target?: { set: (x: number, y: number, z: number) => void };
    update?: () => void;
};

function CameraRig({
    view,
    viewNonce,
}: {
    view: SceneView;
    viewNonce: number;
}) {
    const camera = useThree((state) => state.camera);
    const controls = useThree(
        (state) => state.controls,
    ) as unknown as OrbitLike | null;

    useEffect(() => {
        const pose = getCameraPose(view, "zangfu");
        camera.position.set(
            pose.position[0],
            pose.position[1],
            pose.position[2],
        );
        camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
        camera.updateProjectionMatrix();
        controls?.target?.set(pose.target[0], pose.target[1], pose.target[2]);
        controls?.update?.();
    }, [camera, controls, view, viewNonce]);

    return null;
}

function capsuleTransform(from: Vec3, to: Vec3, radius: number) {
    const start = new Vector3(from[0], from[1], from[2]);
    const end = new Vector3(to[0], to[1], to[2]);
    const direction = end.clone().sub(start);
    const distance = direction.length();
    const position = start.clone().add(end).multiplyScalar(0.5);
    const quaternion = new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        direction.normalize(),
    );
    return {
        position,
        quaternion,
        length: Math.max(0.001, distance - radius * 2),
    };
}

function ShellMaterial() {
    return (
        <meshStandardMaterial
            color={SHELL_COLOR}
            transparent
            opacity={0.07}
            roughness={0.35}
            metalness={0.05}
            depthWrite={false}
            side={DoubleSide}
        />
    );
}

function ShellSphere({
    position,
    scale,
    rotation,
}: {
    position: Vec3;
    scale: Vec3;
    rotation?: Vec3;
}) {
    return (
        <mesh
            position={position}
            scale={scale}
            rotation={rotation ?? [0, 0, 0]}
            renderOrder={4}
        >
            <sphereGeometry args={[1, 28, 20]} />
            <ShellMaterial />
        </mesh>
    );
}

function ShellCapsule({
    from,
    to,
    radius,
}: {
    from: Vec3;
    to: Vec3;
    radius: number;
}) {
    const { position, quaternion, length } = capsuleTransform(from, to, radius);
    return (
        <mesh position={position} quaternion={quaternion} renderOrder={4}>
            <capsuleGeometry args={[radius, length, 8, 18]} />
            <ShellMaterial />
        </mesh>
    );
}

function BodyShell() {
    const sides = [-1, 1];
    return (
        <group>
            <mesh position={[0, -0.055, 0]}>
                <cylinderGeometry args={[0.92, 1.02, 0.11, 48]} />
                <meshStandardMaterial
                    color="#0f1a2b"
                    roughness={0.9}
                    metalness={0.08}
                />
            </mesh>
            <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.78, 0.92, 48]} />
                <meshBasicMaterial
                    color="#22405d"
                    transparent
                    opacity={0.7}
                    side={DoubleSide}
                />
            </mesh>

            {/* 半透明躯干与四肢轮廓 */}
            <ShellCapsule from={[0, 2.03, 0]} to={[0, 2.86, 0]} radius={0.32} />
            <ShellSphere position={[0, 2.08, 0.005]} scale={[0.3, 0.3, 0.16]} />
            <ShellSphere
                position={[0, 1.78, -0.005]}
                scale={[0.29, 0.24, 0.155]}
            />
            <ShellCapsule
                from={[0, 2.8, 0.005]}
                to={[0, 3.06, 0.01]}
                radius={0.07}
            />
            <ShellSphere
                position={[0, 3.26, 0.02]}
                scale={[0.15, 0.19, 0.17]}
            />

            {sides.map((side) => (
                <group key={side}>
                    <ShellSphere
                        position={[side * 0.345, 2.68, 0]}
                        scale={[0.125, 0.12, 0.12]}
                    />
                    <ShellCapsule
                        from={[side * 0.35, 2.67, 0.005]}
                        to={[side * 0.57, 2.2, 0.04]}
                        radius={0.062}
                    />
                    <ShellCapsule
                        from={[side * 0.57, 2.2, 0.04]}
                        to={[side * 0.625, 1.76, 0.075]}
                        radius={0.051}
                    />
                    <ShellSphere
                        position={[side * 0.665, 1.58, 0.08]}
                        scale={[0.042, 0.095, 0.04]}
                    />
                    <ShellCapsule
                        from={[side * 0.16, 1.66, -0.025]}
                        to={[side * 0.17, 0.95, -0.03]}
                        radius={0.105}
                    />
                    <ShellCapsule
                        from={[side * 0.17, 0.95, -0.03]}
                        to={[side * 0.16, 0.15, -0.02]}
                        radius={0.07}
                    />
                    <ShellSphere
                        position={[side * 0.17, 0.055, 0.06]}
                        scale={[0.08, 0.035, 0.15]}
                    />
                </group>
            ))}

            {/* 诊疗扫描环 */}
            {[
                { y: 1.78, rx: 0.3, rz: 0.16 },
                { y: 2.14, rx: 0.31, rz: 0.165 },
                { y: 2.48, rx: 0.35, rz: 0.17 },
                { y: 2.74, rx: 0.34, rz: 0.15 },
            ].map((ring) => (
                <mesh
                    key={ring.y}
                    position={[0, ring.y, 0]}
                    rotation={[-Math.PI / 2, 0, 0]}
                    scale={[ring.rx, ring.rz, 1]}
                    renderOrder={5}
                >
                    <ringGeometry args={[0.985, 1, 64]} />
                    <meshBasicMaterial
                        color="#38bdf8"
                        transparent
                        opacity={0.14}
                        depthWrite={false}
                        side={DoubleSide}
                    />
                </mesh>
            ))}
        </group>
    );
}

type HitHandlers = {
    onClick: (event: ThreeEvent<MouseEvent>) => void;
    onPointerOver: (event: ThreeEvent<PointerEvent>) => void;
    onPointerOut: (event: ThreeEvent<PointerEvent>) => void;
};

function OrganSurface({ color, glow }: { color: string; glow: number }) {
    return (
        <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={glow}
            roughness={0.42}
            metalness={0.05}
        />
    );
}

function OrganSphere({
    position = [0, 0, 0],
    scale,
    rotation = [0, 0, 0],
    color,
    glow,
}: {
    position?: Vec3;
    scale: Vec3;
    rotation?: Vec3;
    color: string;
    glow: number;
}) {
    return (
        <mesh position={position} scale={scale} rotation={rotation}>
            <sphereGeometry args={[1, 24, 18]} />
            <OrganSurface color={color} glow={glow} />
        </mesh>
    );
}

function OrganCapsule({
    from,
    to,
    radius,
    color,
    glow,
}: {
    from: Vec3;
    to: Vec3;
    radius: number;
    color: string;
    glow: number;
}) {
    const { position, quaternion, length } = capsuleTransform(from, to, radius);
    return (
        <mesh position={position} quaternion={quaternion}>
            <capsuleGeometry args={[radius, length, 6, 14]} />
            <OrganSurface color={color} glow={glow} />
        </mesh>
    );
}

function HitSphere({
    position = [0, 0, 0],
    radius,
    handlers,
}: {
    position?: Vec3;
    radius: number;
    handlers: HitHandlers;
}) {
    return (
        <mesh
            position={position}
            onClick={handlers.onClick}
            onPointerOver={handlers.onPointerOver}
            onPointerOut={handlers.onPointerOut}
        >
            <sphereGeometry args={[radius, 10, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
    );
}

function ZangfuOrgans({
    selectedOrganId,
    hoveredId,
    onHover,
    onSelectOrgan,
}: {
    selectedOrganId: OrganId | null;
    hoveredId: OrganId | null;
    onHover: (organId: OrganId | null) => void;
    onSelectOrgan: (organId: OrganId) => void;
}) {
    return (
        <group>
            {ORGANS.map((organ) => (
                <OrganNode
                    key={organ.id}
                    organ={organ}
                    selected={organ.id === selectedOrganId}
                    hovered={organ.id === hoveredId}
                    onHover={onHover}
                    onSelect={onSelectOrgan}
                />
            ))}
        </group>
    );
}

function OrganNode({
    organ,
    selected,
    hovered,
    onHover,
    onSelect,
}: {
    organ: ZangfuOrgan;
    selected: boolean;
    hovered: boolean;
    onHover: (organId: OrganId | null) => void;
    onSelect: (organId: OrganId) => void;
}) {
    const color = organ.color;
    const glow = selected ? 0.52 : hovered ? 0.34 : 0.12;
    const scale = selected ? 1.055 : hovered ? 1.025 : 1;
    const surface = { color, glow };
    const handlers: HitHandlers = {
        onClick: (event) => {
            event.stopPropagation();
            onSelect(organ.id);
        },
        onPointerOver: (event) => {
            event.stopPropagation();
            onHover(organ.id);
        },
        onPointerOut: (event) => {
            event.stopPropagation();
            onHover(null);
        },
    };

    switch (organ.id) {
        case "heart":
            return (
                <group position={[0.075, 2.43, 0.085]} scale={scale}>
                    <OrganSphere
                        scale={[0.105, 0.125, 0.1]}
                        rotation={[0, 0, -0.25]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.045, -0.085, 0.005]}
                        scale={[0.06, 0.075, 0.058]}
                        rotation={[0, 0, -0.5]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.06, 0.065, 0]}
                        scale={[0.055, 0.055, 0.05]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.045, 0.075, -0.01]}
                        scale={[0.05, 0.05, 0.045]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0.01, 0.1, -0.01]}
                        to={[0.025, 0.17, -0.015]}
                        radius={0.022}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[-0.025, 0.1, -0.012]}
                        to={[-0.04, 0.155, -0.02]}
                        radius={0.018}
                        {...surface}
                    />
                    <HitSphere radius={0.16} handlers={handlers} />
                </group>
            );
        case "lung":
            return (
                <group position={[0, 2.5, 0.015]} scale={scale}>
                    <OrganSphere
                        position={[-0.165, 0.02, 0]}
                        scale={[0.105, 0.185, 0.085]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.15, 0.115, -0.005]}
                        scale={[0.085, 0.095, 0.08]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.18, -0.115, 0]}
                        scale={[0.08, 0.085, 0.075]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.16, 0.025, 0]}
                        scale={[0.095, 0.175, 0.08]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.145, 0.115, -0.005]}
                        scale={[0.078, 0.09, 0.075]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.175, -0.105, 0]}
                        scale={[0.072, 0.08, 0.07]}
                        {...surface}
                    />
                    <HitSphere
                        position={[-0.165, 0, 0]}
                        radius={0.14}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0.16, 0.01, 0]}
                        radius={0.13}
                        handlers={handlers}
                    />
                </group>
            );
        case "liver":
            return (
                <group position={[-0.09, 2.16, 0.045]} scale={scale}>
                    <OrganSphere
                        position={[-0.1, 0, 0]}
                        scale={[0.15, 0.1, 0.1]}
                        rotation={[0, 0, 0.12]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.1, 0.015, 0.005]}
                        scale={[0.115, 0.065, 0.082]}
                        rotation={[0, 0, -0.12]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.075, -0.065, 0.01]}
                        scale={[0.115, 0.055, 0.075]}
                        {...surface}
                    />
                    <HitSphere
                        position={[-0.11, 0, 0]}
                        radius={0.115}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0.1, 0.015, 0.005]}
                        radius={0.095}
                        handlers={handlers}
                    />
                </group>
            );
        case "spleen":
            return (
                <group position={[0.21, 2.17, -0.015]} scale={scale}>
                    <OrganSphere
                        scale={[0.07, 0.085, 0.055]}
                        rotation={[0, 0, 0.25]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.03, -0.03, 0.015]}
                        scale={[0.045, 0.052, 0.04]}
                        rotation={[0, 0, 0.35]}
                        {...surface}
                    />
                    <HitSphere
                        position={[0.01, 0, 0]}
                        radius={0.095}
                        handlers={handlers}
                    />
                </group>
            );
        case "stomach":
            return (
                <group position={[0.02, 2.1, 0.06]} scale={scale}>
                    <OrganSphere
                        position={[0.02, 0.01, 0]}
                        scale={[0.1, 0.082, 0.068]}
                        rotation={[0, 0, -0.35]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.075, 0.055, -0.005]}
                        scale={[0.062, 0.072, 0.058]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0, -0.03, 0.01]}
                        to={[-0.11, -0.055, 0.015]}
                        radius={0.032}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.12, -0.058, 0.015]}
                        scale={[0.03, 0.03, 0.028]}
                        {...surface}
                    />
                    <HitSphere radius={0.12} handlers={handlers} />
                    <HitSphere
                        position={[-0.08, -0.045, 0.01]}
                        radius={0.06}
                        handlers={handlers}
                    />
                </group>
            );
        case "kidney":
            return (
                <group position={[0, 2.04, -0.08]} scale={scale}>
                    <OrganSphere
                        position={[-0.175, -0.01, 0]}
                        scale={[0.052, 0.082, 0.042]}
                        rotation={[0, 0, -0.15]}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.175, 0.01, 0]}
                        scale={[0.052, 0.082, 0.042]}
                        rotation={[0, 0, 0.15]}
                        {...surface}
                    />
                    <HitSphere
                        position={[-0.175, -0.01, 0]}
                        radius={0.085}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0.175, 0.01, 0]}
                        radius={0.085}
                        handlers={handlers}
                    />
                </group>
            );
        case "smallIntestine":
            return (
                <group position={[0, 1.9, 0.045]} scale={scale}>
                    {[
                        {
                            position: [-0.055, 0.032, 0] as Vec3,
                            rotation: [0.15, 0.15, 0] as Vec3,
                            radius: 0.05,
                            tube: 0.021,
                        },
                        {
                            position: [0.045, 0.01, 0.006] as Vec3,
                            rotation: [0.1, -0.2, 0.45] as Vec3,
                            radius: 0.048,
                            tube: 0.02,
                        },
                        {
                            position: [-0.01, -0.045, 0] as Vec3,
                            rotation: [0.2, 0.1, 0.2] as Vec3,
                            radius: 0.055,
                            tube: 0.02,
                        },
                        {
                            position: [0.075, -0.045, -0.005] as Vec3,
                            rotation: [0.1, 0.2, 0.3] as Vec3,
                            radius: 0.038,
                            tube: 0.018,
                        },
                        {
                            position: [-0.085, -0.025, 0.004] as Vec3,
                            rotation: [0.18, -0.1, 0.5] as Vec3,
                            radius: 0.038,
                            tube: 0.018,
                        },
                    ].map((loop, index) => (
                        <mesh
                            key={index}
                            position={loop.position}
                            rotation={loop.rotation}
                        >
                            <torusGeometry
                                args={[loop.radius, loop.tube, 8, 20]}
                            />
                            <OrganSurface color={color} glow={glow} />
                        </mesh>
                    ))}
                    <HitSphere
                        position={[0, 0, 0.005]}
                        radius={0.135}
                        handlers={handlers}
                    />
                </group>
            );
        case "largeIntestine":
            return (
                <group position={[0, 1.92, 0.015]} scale={scale}>
                    <OrganSphere
                        position={[-0.16, -0.16, 0]}
                        scale={[0.045, 0.05, 0.04]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[-0.16, -0.16, 0]}
                        to={[-0.16, 0.06, 0]}
                        radius={0.034}
                        {...surface}
                    />
                    <OrganSphere
                        position={[-0.15, 0.075, 0]}
                        scale={[0.042, 0.042, 0.036]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[-0.15, 0.075, 0]}
                        to={[0.15, 0.085, 0.005]}
                        radius={0.034}
                        {...surface}
                    />
                    <OrganSphere
                        position={[0.15, 0.085, 0.005]}
                        scale={[0.042, 0.042, 0.036]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0.15, 0.085, 0.005]}
                        to={[0.16, -0.14, 0]}
                        radius={0.034}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0.16, -0.14, 0]}
                        to={[0.06, -0.2, 0.01]}
                        radius={0.03}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0.06, -0.2, 0.01]}
                        to={[0.025, -0.27, 0.005]}
                        radius={0.026}
                        {...surface}
                    />
                    <HitSphere
                        position={[-0.16, -0.06, 0]}
                        radius={0.075}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0, 0.08, 0]}
                        radius={0.08}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0.16, -0.03, 0]}
                        radius={0.075}
                        handlers={handlers}
                    />
                    <HitSphere
                        position={[0.07, -0.21, 0.005]}
                        radius={0.055}
                        handlers={handlers}
                    />
                </group>
            );
        case "bladder":
            return (
                <group position={[0, 1.74, 0.06]} scale={scale}>
                    <OrganSphere scale={[0.075, 0.065, 0.06]} {...surface} />
                    <OrganCapsule
                        from={[0, -0.055, 0]}
                        to={[0, -0.1, 0]}
                        radius={0.018}
                        {...surface}
                    />
                    <HitSphere radius={0.085} handlers={handlers} />
                </group>
            );
        case "gallbladder":
            return (
                <group position={[-0.07, 2.15, 0.105]} scale={scale}>
                    <OrganSphere
                        scale={[0.034, 0.052, 0.032]}
                        rotation={[0, 0, -0.2]}
                        {...surface}
                    />
                    <OrganCapsule
                        from={[0.008, -0.035, 0]}
                        to={[0.045, -0.065, -0.012]}
                        radius={0.012}
                        {...surface}
                    />
                    <HitSphere radius={0.068} handlers={handlers} />
                </group>
            );
        default:
            return null;
    }
}

function SelectedOrganMarker({ organ }: { organ: ZangfuOrgan }) {
    const ring = ORGAN_RINGS[organ.id];
    return (
        <Billboard position={ring.center}>
            <mesh renderOrder={11}>
                <circleGeometry args={[ring.radius * 0.94, 40]} />
                <meshBasicMaterial
                    color={organ.color}
                    transparent
                    opacity={0.08}
                    depthWrite={false}
                    depthTest={false}
                    side={DoubleSide}
                />
            </mesh>
            <mesh renderOrder={12}>
                <ringGeometry args={[ring.radius, ring.radius + 0.014, 44]} />
                <meshBasicMaterial
                    color="#ffffff"
                    transparent
                    opacity={0.85}
                    depthWrite={false}
                    depthTest={false}
                    side={DoubleSide}
                />
            </mesh>
            <mesh renderOrder={12}>
                <ringGeometry
                    args={[ring.radius + 0.03, ring.radius + 0.038, 44]}
                />
                <meshBasicMaterial
                    color={organ.color}
                    transparent
                    opacity={0.72}
                    depthWrite={false}
                    depthTest={false}
                    side={DoubleSide}
                />
            </mesh>
        </Billboard>
    );
}
