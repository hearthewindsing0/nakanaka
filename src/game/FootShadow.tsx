// A tight contact core and a diffuse falloff. Works in building shade and
// on devices without screen-space occlusion, with no shadow map reads.
export function FootShadow({ height = 0.08 }: { height?: number }) {
  return (
    <mesh position-y={height} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[1.04, 0.8]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={`
          varying vec2 vOffset;
          void main() {
            vOffset = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`}
        fragmentShader={`
          varying vec2 vOffset;
          void main() {
            float r2 = dot(vOffset, vOffset);
            float f = max(0.0, 1.0 - r2);
            gl_FragColor = vec4(0.035, 0.021, 0.05, f * f * (0.22 + 0.23 * exp(-12.0 * r2)));
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
