shader_type sky;
uniform vec3 oben : source_color;
uniform vec3 horizont : source_color;
uniform float wolken = 0.4;
uniform float nacht = 0.0;
uniform sampler2D rauschen : repeat_enable;

void sky() {
	float h = clamp(EYEDIR.y, 0.0, 1.0);
	vec3 c = mix(horizont, oben, pow(h, 0.55));
	vec2 uv = EYEDIR.xz / (EYEDIR.y + 0.22) * 0.22 + vec2(TIME * 0.003, 0.0);
	float w = texture(rauschen, uv).r * 0.65 + texture(rauschen, uv * 3.1).r * 0.35;
	float d = smoothstep(1.0 - wolken - 0.12, 1.0 - wolken + 0.22, w) * smoothstep(0.0, 0.15, EYEDIR.y);
	vec3 wf = mix(horizont * 1.25, horizont * 0.7, smoothstep(0.4, 0.8, w));
	c = mix(c, wf, d);
	if (LIGHT0_ENABLED) {
		float s = max(dot(EYEDIR, LIGHT0_DIRECTION), 0.0);
		c += LIGHT0_COLOR * (pow(s, 1500.0) * 8.0 + pow(s, 12.0) * 0.18) * (1.0 - d * 0.8) * (1.0 - nacht * 0.7);
	}
	vec2 st = floor(EYEDIR.xz / (EYEDIR.y + 0.4) * 260.0);
	float stern = step(0.997, fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453));
	c += vec3(stern) * nacht * (1.0 - d) * step(0.05, EYEDIR.y) * 0.6;
	COLOR = c;
}
