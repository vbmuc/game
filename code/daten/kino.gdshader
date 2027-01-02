shader_type canvas_item;
// Vignette und feines Filmkorn
void fragment() {
	float d = distance(UV, vec2(0.5));
	float v = smoothstep(0.35, 0.8, d) * 0.45;
	float k = fract(sin(dot(FRAGCOORD.xy + fract(TIME) * 100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
	COLOR = vec4(vec3(step(0.0, k)), abs(k) * 0.05);
	COLOR = vec4(mix(COLOR.rgb, vec3(0.0), v / (v + COLOR.a + 0.0001)), v + COLOR.a);
}
