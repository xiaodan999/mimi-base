import { Billboard, Line, OrbitControls, useCursor } from "@react-three/drei";
import { Canvas, type ThreeEvent, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { DoubleSide, Quaternion, Vector3 } from "three";

import {
    type Acupoint,
    ACUPOINTS,
    MERIDIAN_BY_ID,
    MERIDIANS,
    type Vec3,
} from "./data";
import {
    CAMERA_TARGET,
    computeHitRadii,
    getCameraPose,
    type SceneView,
} from "./logic";

export type TcmBodySceneProps = {
    selectedPointId: string | null;
    selectedMeridianId: string | null;
    showMeridians: boolean;
    view: SceneView;
    /** 每次点击视角按钮递增，确保重复点击同一个视角也能复位相机 */
    viewNonce: number;
    onSelectPoint: (pointId: string) => void;
};

const SKIN = "#d8ad96";
const SKIN_DARK = "#a97862";

const DPR: [number, number] = [1, 1.7];
const GL = {
    antialias: true,
    powerPreference: "high-performance" as const,
};

export function supportsWebGL(): boolean {
    if (typeof document === "undefined") return false;
    try {
        const canvas = document.createElement("canvas");
        return Boolean(
            canvas.getContext("webgl2") || canvas.getContext("webgl"),
        );
    } catch {
        return false;
    }
}

export default function TcmBodyScene({
    selectedPointId,
    selectedMeridianId,
    showMeridians,
    view,
    viewNonce,
    onSelectPoint,
}: TcmBodySceneProps) {
    const initialPose = getCameraPose(view, "meridian");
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
                selectedPointId={selectedPointId}
                selectedMeridianId={selectedMeridianId}
                showMeridians={showMeridians}
                view={view}
                viewNonce={viewNonce}
                onSelectPoint={onSelectPoint}
            />
        </Canvas>
    );
}

function SceneContent({
    selectedPointId,
    selectedMeridianId,
    showMeridians,
    view,
    viewNonce,
    onSelectPoint,
}: TcmBodySceneProps) {
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    useCursor(Boolean(hoveredId));
    const hitRadii = useMemo(() => computeHitRadii(ACUPOINTS), []);

    return (
        <>
            <ambientLight intensity={0.62} />
            <hemisphereLight args={["#e0f2fe", "#0b1220", 0.72]} />
            <directionalLight
                position={[3.4, 6.5, 5.2]}
                intensity={1.55}
                color="#fff1e6"
            />
            <directionalLight
                position={[-4, 3.4, -3.2]}
                intensity={0.55}
                color="#38bdf8"
            />
            <pointLight
                position={[-2.8, 2.9, 2.6]}
                intensity={16}
                distance={10}
                color="#38bdf8"
            />
            <pointLight
                position={[2.6, 1.8, 3.2]}
                intensity={9}
                distance={9}
                color="#fbbf24"
            />

            <CameraRig view={view} viewNonce={viewNonce} />

            <HumanBody />

            <MeridianLines
                selectedMeridianId={selectedMeridianId}
                showMeridians={showMeridians}
            />

            <AcupointMarkers
                selectedPointId={selectedPointId}
                selectedMeridianId={selectedMeridianId}
                hoveredId={hoveredId}
                hitRadii={hitRadii}
                onHover={setHoveredId}
                onSelectPoint={onSelectPoint}
            />

            <OrbitControls
                key={`${view}-${viewNonce}`}
                makeDefault
                enablePan
                minDistance={2.4}
                maxDistance={11.5}
                minPolarAngle={0.3}
                maxPolarAngle={1.74}
                target={CAMERA_TARGET}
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
        const pose = getCameraPose(view, "meridian");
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

function SkinMaterial({
    color = SKIN,
    roughness = 0.76,
}: {
    color?: string;
    roughness?: number;
}) {
    return (
        <meshStandardMaterial
            color={color}
            roughness={roughness}
            metalness={0.02}
        />
    );
}

function CapsuleBetween({
    from,
    to,
    radius,
}: {
    from: Vec3;
    to: Vec3;
    radius: number;
}) {
    const start = new Vector3(from[0], from[1], from[2]);
    const end = new Vector3(to[0], to[1], to[2]);
    const direction = end.clone().sub(start);
    const distance = direction.length();
    const midpoint = start.clone().add(end).multiplyScalar(0.5);
    const quaternion = new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        direction.normalize(),
    );

    return (
        <mesh position={midpoint} quaternion={quaternion}>
            <capsuleGeometry
                args={[radius, Math.max(0.001, distance - radius * 2), 8, 18]}
            />
            <SkinMaterial />
        </mesh>
    );
}

function HumanBody() {
    const sides = [-1, 1];
    return (
        <group>
            {/* 展示底座与环形刻度 */}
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
            <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.56, 0.585, 48]} />
                <meshBasicMaterial
                    color="#38bdf8"
                    transparent
                    opacity={0.18}
                    side={DoubleSide}
                />
            </mesh>

            {/* 胸廓、腹部、骨盆 */}
            <mesh position={[0, 2.4, 0]} scale={[0.34, 0.3, 0.16]}>
                <capsuleGeometry args={[1, 1.1, 10, 28]} />
                <SkinMaterial />
            </mesh>
            <mesh position={[0, 2.08, 0.005]} scale={[0.3, 0.3, 0.16]}>
                <sphereGeometry args={[1, 32, 24]} />
                <SkinMaterial />
            </mesh>
            <mesh position={[0, 1.78, -0.005]} scale={[0.29, 0.24, 0.155]}>
                <sphereGeometry args={[1, 32, 24]} />
                <SkinMaterial />
            </mesh>

            {/* 颈部与头部 */}
            <mesh position={[0, 2.93, 0.005]}>
                <capsuleGeometry args={[0.07, 0.18, 8, 18]} />
                <SkinMaterial />
            </mesh>
            <mesh position={[0, 3.26, 0.02]} scale={[0.15, 0.19, 0.17]}>
                <sphereGeometry args={[1, 32, 24]} />
                <SkinMaterial />
            </mesh>
            <mesh position={[0, 3.25, 0.19]} scale={[0.024, 0.042, 0.045]}>
                <sphereGeometry args={[1, 16, 12]} />
                <SkinMaterial />
            </mesh>

            {/* 胸骨与脐部体表标志 */}
            <mesh position={[0, 2.46, 0.158]}>
                <boxGeometry args={[0.02, 0.34, 0.012]} />
                <SkinMaterial color={SKIN_DARK} roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.0, 0.16]} scale={[0.017, 0.02, 0.01]}>
                <sphereGeometry args={[1, 16, 12]} />
                <SkinMaterial color={SKIN_DARK} roughness={0.85} />
            </mesh>

            {/* 肩、手臂与手 */}
            {sides.map((side) => (
                <group key={side}>
                    <mesh
                        position={[side * 0.345, 2.68, 0]}
                        scale={[0.125, 0.12, 0.12]}
                    >
                        <sphereGeometry args={[1, 24, 18]} />
                        <SkinMaterial />
                    </mesh>
                    <CapsuleBetween
                        from={[side * 0.35, 2.67, 0.005]}
                        to={[side * 0.57, 2.2, 0.04]}
                        radius={0.062}
                    />
                    <mesh
                        position={[side * 0.57, 2.2, 0.04]}
                        scale={[0.062, 0.062, 0.062]}
                    >
                        <sphereGeometry args={[1, 20, 16]} />
                        <SkinMaterial />
                    </mesh>
                    <CapsuleBetween
                        from={[side * 0.57, 2.2, 0.04]}
                        to={[side * 0.625, 1.76, 0.075]}
                        radius={0.051}
                    />
                    <mesh
                        position={[side * 0.625, 1.76, 0.075]}
                        scale={[0.046, 0.046, 0.046]}
                    >
                        <sphereGeometry args={[1, 20, 16]} />
                        <SkinMaterial />
                    </mesh>
                    <CapsuleBetween
                        from={[side * 0.625, 1.76, 0.075]}
                        to={[side * 0.66, 1.6, 0.08]}
                        radius={0.043}
                    />
                    <mesh
                        position={[side * 0.665, 1.58, 0.08]}
                        scale={[0.042, 0.095, 0.04]}
                    >
                        <sphereGeometry args={[1, 24, 18]} />
                        <SkinMaterial />
                    </mesh>
                    <mesh
                        position={[side * 0.675, 1.47, 0.085]}
                        scale={[0.03, 0.055, 0.028]}
                    >
                        <sphereGeometry args={[1, 20, 16]} />
                        <SkinMaterial />
                    </mesh>
                </group>
            ))}

            {/* 腿与足 */}
            {sides.map((side) => (
                <group key={side}>
                    <mesh
                        position={[side * 0.16, 1.66, -0.025]}
                        scale={[0.108, 0.108, 0.103]}
                    >
                        <sphereGeometry args={[1, 24, 18]} />
                        <SkinMaterial />
                    </mesh>
                    <CapsuleBetween
                        from={[side * 0.16, 1.66, -0.025]}
                        to={[side * 0.17, 0.95, -0.03]}
                        radius={0.105}
                    />
                    <mesh
                        position={[side * 0.17, 0.95, -0.03]}
                        scale={[0.082, 0.082, 0.082]}
                    >
                        <sphereGeometry args={[1, 24, 18]} />
                        <SkinMaterial />
                    </mesh>
                    <CapsuleBetween
                        from={[side * 0.17, 0.95, -0.03]}
                        to={[side * 0.16, 0.15, -0.02]}
                        radius={0.07}
                    />
                    <mesh
                        position={[side * 0.16, 0.14, -0.01]}
                        scale={[0.058, 0.058, 0.058]}
                    >
                        <sphereGeometry args={[1, 20, 16]} />
                        <SkinMaterial />
                    </mesh>
                    <mesh
                        position={[side * 0.17, 0.055, 0.06]}
                        scale={[0.08, 0.035, 0.15]}
                    >
                        <sphereGeometry args={[1, 24, 16]} />
                        <SkinMaterial />
                    </mesh>
                </group>
            ))}
        </group>
    );
}

function MeridianLines({
    selectedMeridianId,
    showMeridians,
}: {
    selectedMeridianId: string | null;
    showMeridians: boolean;
}) {
    if (!showMeridians) return null;

    return (
        <group>
            {MERIDIANS.map((meridian) => {
                const selected = selectedMeridianId === meridian.id;
                const dimmed = Boolean(selectedMeridianId && !selected);
                return (
                    <group key={meridian.id}>
                        {selected && (
                            <Line
                                points={meridian.path}
                                color={meridian.color}
                                lineWidth={7}
                                transparent
                                opacity={0.18}
                                depthWrite={false}
                            />
                        )}
                        <Line
                            points={meridian.path}
                            color={meridian.color}
                            lineWidth={selected ? 3.8 : 2.2}
                            transparent
                            opacity={selected ? 1 : dimmed ? 0.12 : 0.78}
                            depthWrite={false}
                        />
                    </group>
                );
            })}
        </group>
    );
}

function AcupointMarkers({
    selectedPointId,
    selectedMeridianId,
    hoveredId,
    hitRadii,
    onHover,
    onSelectPoint,
}: {
    selectedPointId: string | null;
    selectedMeridianId: string | null;
    hoveredId: string | null;
    hitRadii: Record<string, number>;
    onHover: (pointId: string | null) => void;
    onSelectPoint: (pointId: string) => void;
}) {
    return (
        <group>
            {ACUPOINTS.map((point) => (
                <AcupointMarker
                    key={point.id}
                    point={point}
                    selected={point.id === selectedPointId}
                    hovered={point.id === hoveredId}
                    dimmed={Boolean(
                        selectedMeridianId &&
                        selectedMeridianId !== point.meridianId &&
                        point.id !== selectedPointId &&
                        point.id !== hoveredId,
                    )}
                    hitRadius={hitRadii[point.id] ?? 0.05}
                    onHover={onHover}
                    onSelectPoint={onSelectPoint}
                />
            ))}
        </group>
    );
}

function AcupointMarker({
    point,
    selected,
    hovered,
    dimmed,
    hitRadius,
    onHover,
    onSelectPoint,
}: {
    point: Acupoint;
    selected: boolean;
    hovered: boolean;
    dimmed: boolean;
    hitRadius: number;
    onHover: (pointId: string | null) => void;
    onSelectPoint: (pointId: string) => void;
}) {
    const color = MERIDIAN_BY_ID.get(point.meridianId)?.color ?? "#38bdf8";
    const radius = selected ? 0.04 : hovered ? 0.036 : 0.03;

    const handleClick = (event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onSelectPoint(point.id);
    };
    const handleOver = (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover(point.id);
    };
    const handleOut = (event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        onHover(null);
    };

    return (
        <group position={point.position}>
            <mesh>
                <sphereGeometry args={[radius, 16, 12]} />
                <meshStandardMaterial
                    color={color}
                    emissive={color}
                    emissiveIntensity={selected ? 0.95 : hovered ? 0.68 : 0.38}
                    roughness={0.32}
                    metalness={0.05}
                    transparent
                    opacity={dimmed ? 0.22 : 1}
                />
            </mesh>

            {selected && (
                <>
                    <mesh renderOrder={11}>
                        <sphereGeometry args={[0.072, 16, 12]} />
                        <meshBasicMaterial
                            color={color}
                            transparent
                            opacity={0.17}
                            depthWrite={false}
                            depthTest={false}
                        />
                    </mesh>
                    <Billboard>
                        <mesh renderOrder={12}>
                            <ringGeometry args={[0.064, 0.082, 36]} />
                            <meshBasicMaterial
                                color="#ffffff"
                                transparent
                                opacity={0.92}
                                side={DoubleSide}
                                depthWrite={false}
                                depthTest={false}
                            />
                        </mesh>
                        <mesh renderOrder={12}>
                            <ringGeometry args={[0.092, 0.1, 36]} />
                            <meshBasicMaterial
                                color={color}
                                transparent
                                opacity={0.78}
                                side={DoubleSide}
                                depthWrite={false}
                                depthTest={false}
                            />
                        </mesh>
                    </Billboard>
                </>
            )}

            <mesh
                onClick={handleClick}
                onPointerOver={handleOver}
                onPointerOut={handleOut}
            >
                <sphereGeometry
                    args={[Math.max(hitRadius, selected ? 0.05 : 0.04), 10, 8]}
                />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
        </group>
    );
}
